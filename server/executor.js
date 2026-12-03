import fs from 'node:fs';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import {
  DOTNET_RUNNER_DIR,
  EXECUTION_MODE,
  LOCAL_COMPILE_TIMEOUT_MS,
  LOCAL_RUN_TIMEOUT_MS,
  MAX_OUTPUT_BYTES,
  PISTON_API_KEY,
  PISTON_API_URL,
  PISTON_LANGUAGE,
  PISTON_TIMEOUT_MS,
  PISTON_VERSION,
} from './config.js';

const execFileAsync = promisify(execFile);

const DOTNET_ENV = {
  ...process.env,
  DOTNET_NOLOGO: '1',
  DOTNET_CLI_TELEMETRY_OPTOUT: '1',
  DOTNET_SKIP_FIRST_TIME_EXPERIENCE: '1',
  DOTNET_CLI_UI_LANGUAGE: 'en',
};

let pistonBlockedUntil = 0;
let lastPistonReason = null;

// Очередь для последовательного запуска локального .NET раннера
let localRunQueue = Promise.resolve();
let dotnetReadyPromise = null;
let detectedTfm = null;

function spawnWithLimits(command, args, { cwd, env, timeoutMs }) {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let truncated = false;
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      if (stdoutBytes < MAX_OUTPUT_BYTES) {
        const remaining = MAX_OUTPUT_BYTES - stdoutBytes;
        stdout += chunk.subarray(0, remaining).toString('utf8');
        stdoutBytes += chunk.length;
      } else {
        truncated = true;
      }
    });

    child.stderr.on('data', (chunk) => {
      if (stderrBytes < MAX_OUTPUT_BYTES) {
        const remaining = MAX_OUTPUT_BYTES - stderrBytes;
        stderr += chunk.subarray(0, remaining).toString('utf8');
        stderrBytes += chunk.length;
      } else {
        truncated = true;
      }
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({
        exitCode: 1,
        stdout,
        stderr: stderr || err.message,
        timedOut,
        truncated,
      });
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({
        exitCode: code ?? (timedOut ? 124 : 1),
        stdout,
        stderr,
        timedOut,
        truncated,
      });
    });
  });
}

async function discoverDirectRoslyn() {
  const { stdout } = await execFileAsync('dotnet', ['--list-sdks'], {
    env: DOTNET_ENV,
    timeout: 5000,
  });

  const sdks = stdout
    .split('\n')
    .map((line) => line.trim().match(/^(\d+)\.(\d+)\.(\d+[^\s]*)\s+\[(.+)\]$/))
    .filter(Boolean)
    .map((m) => ({
      major: Number.parseInt(m[1], 10),
      version: `${m[1]}.${m[2]}.${m[3]}`,
      sdkBase: m[4],
    }))
    .filter((s) => Number.isFinite(s.major) && s.major >= 6)
    .sort((a, b) => b.major - a.major);

  for (const sdk of sdks) {
    const cscDll = path.join(sdk.sdkBase, sdk.version, 'Roslyn', 'bincore', 'csc.dll');
    if (!fs.existsSync(cscDll)) continue;

    const dotnetRoot = path.dirname(sdk.sdkBase);
    const refPackBase = path.join(dotnetRoot, 'packs', 'Microsoft.NETCore.App.Ref');
    if (!fs.existsSync(refPackBase)) continue;

    const refVersions = fs
      .readdirSync(refPackBase)
      .filter((v) => v.startsWith(`${sdk.major}.`))
      .sort()
      .reverse();

    for (const rv of refVersions) {
      const refDir = path.join(refPackBase, rv, 'ref', `net${sdk.major}.0`);
      if (!fs.existsSync(refDir)) continue;
      const dlls = fs
        .readdirSync(refDir)
        .filter((f) => f.endsWith('.dll'))
        .map((f) => path.join(refDir, f));
      if (dlls.length > 0) {
        return {
          major: sdk.major,
          tfm: `net${sdk.major}.0`,
          cscDll,
          refDlls: dlls,
        };
      }
    }
  }
  return null;
}

async function ensureDotnetRunnerReady() {
  if (dotnetReadyPromise) return dotnetReadyPromise;

  dotnetReadyPromise = (async () => {
    fs.mkdirSync(DOTNET_RUNNER_DIR, { recursive: true });

    // Быстрый путь: прямой вызов Roslyn csc.dll без тяжёлого MSBuild
    const roslyn = await discoverDirectRoslyn().catch(() => null);
    if (roslyn) {
      detectedTfm = roslyn.tfm;
      const refsRsp = path.join(DOTNET_RUNNER_DIR, 'refs.rsp');
      const outDll = path.join(DOTNET_RUNNER_DIR, 'Runner.dll');
      const runtimeConfigPath = path.join(
        DOTNET_RUNNER_DIR,
        'Runner.runtimeconfig.json'
      );

      const rspContent = roslyn.refDlls.map((d) => `-r:"${d}"`).join('\n') + '\n';
      fs.writeFileSync(refsRsp, rspContent, 'utf8');

      const runtimeConfig = JSON.stringify(
        {
          runtimeOptions: {
            tfm: roslyn.tfm,
            framework: {
              name: 'Microsoft.NETCore.App',
              version: `${roslyn.major}.0.0`,
            },
          },
        },
        null,
        2
      );
      fs.writeFileSync(runtimeConfigPath, runtimeConfig, 'utf8');

      return {
        mode: 'csc',
        tfm: roslyn.tfm,
        cscDll: roslyn.cscDll,
        refsRsp,
        outDll,
      };
    }

    // Резервный путь через dotnet build + Runner.csproj
    const { stdout } = await execFileAsync('dotnet', ['--version'], {
      env: DOTNET_ENV,
      timeout: 5000,
    });
    const major = Number.parseInt(stdout.trim().split('.')[0], 10);
    if (!Number.isFinite(major) || major < 6) {
      throw new Error(`Unsupported .NET SDK version: ${stdout.trim()}`);
    }

    detectedTfm = `net${major}.0`;

    const csprojPath = path.join(DOTNET_RUNNER_DIR, 'Runner.csproj');
    const csprojContent = `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>${detectedTfm}</TargetFramework>
    <ImplicitUsings>disable</ImplicitUsings>
    <Nullable>disable</Nullable>
    <EnableDefaultCompileItems>false</EnableDefaultCompileItems>
    <ProduceReferenceAssembly>false</ProduceReferenceAssembly>
  </PropertyGroup>
  <ItemGroup>
    <Compile Include="Program.cs" />
  </ItemGroup>
</Project>
`;

    const programPath = path.join(DOTNET_RUNNER_DIR, 'Program.cs');
    const needsRestore =
      !fs.existsSync(csprojPath) ||
      fs.readFileSync(csprojPath, 'utf8') !== csprojContent ||
      !fs.existsSync(path.join(DOTNET_RUNNER_DIR, 'obj', 'project.assets.json'));

    if (needsRestore) {
      fs.writeFileSync(csprojPath, csprojContent, 'utf8');
      if (!fs.existsSync(programPath)) {
        fs.writeFileSync(
          programPath,
          'using System; class Program { static void Main() {} }\n',
          'utf8'
        );
      }
      const restoreRes = await spawnWithLimits(
        'dotnet',
        ['restore', csprojPath, '--verbosity', 'quiet'],
        {
          cwd: DOTNET_RUNNER_DIR,
          env: DOTNET_ENV,
          timeoutMs: 30000,
        }
      );
      if (restoreRes.exitCode !== 0) {
        throw new Error(
          restoreRes.stderr || restoreRes.stdout || 'dotnet restore failed'
        );
      }
    }

    return {
      mode: 'msbuild',
      tfm: detectedTfm,
      csprojPath,
      outDll: path.join(DOTNET_RUNNER_DIR, 'bin', 'Debug', detectedTfm, 'Runner.dll'),
    };
  })().catch((err) => {
    dotnetReadyPromise = null;
    throw err;
  });

  return dotnetReadyPromise;
}

function cleanCompilerOutput(rawText) {
  const escapedDir = DOTNET_RUNNER_DIR.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const dirRegex = new RegExp(`${escapedDir}[\\\\/]?`, 'g');

  return rawText
    .replace(/\r\n/g, '\n')
    .replace(dirRegex, '')
    .replace(/\s*\[[^\]]*Runner\.csproj\]/g, '')
    .split('\n')
    .filter((line) => {
      const trimmed = line.trim();
      if (!trimmed) return false;
      if (/^Build FAILED\.?$/i.test(trimmed)) return false;
      if (/^\d+\s+Warning\(s\)$/i.test(trimmed)) return false;
      if (/^\d+\s+Error\(s\)$/i.test(trimmed)) return false;
      if (/^Time Elapsed /i.test(trimmed)) return false;
      return true;
    })
    .join('\n')
    .trim();
}

async function executeViaPiston(code) {
  const startedAt = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PISTON_TIMEOUT_MS);

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (PISTON_API_KEY) {
      headers.Authorization = PISTON_API_KEY;
    }

    const response = await fetch(PISTON_API_URL, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        language: PISTON_LANGUAGE,
        version: PISTON_VERSION,
        files: [{ name: 'Program.cs', content: code }],
        stdin: '',
        compile_timeout: 10000,
        run_timeout: 5000,
      }),
    });

    const rawBody = await response.text();
    let data = null;
    try {
      data = JSON.parse(rawBody);
    } catch {
      data = null;
    }

    if (!response.ok) {
      const errMessage =
        data?.message || `Piston HTTP ${response.status}: ${rawBody.slice(0, 200)}`;
      const err = new Error(errMessage);
      err.status = response.status;
      err.isPistonUnavailable = true;
      throw err;
    }

    if (data?.message && !data?.run && !data?.compile) {
      const err = new Error(data.message);
      err.isPistonUnavailable = true;
      throw err;
    }

    const durationMs = Date.now() - startedAt;
    const compile = data?.compile;
    const run = data?.run || {};

    if (compile && compile.code !== 0) {
      return {
        stage: 'compile',
        stdout: '',
        stderr: (compile.stderr || compile.output || 'Ошибка компиляции').trim(),
        exitCode: compile.code ?? 1,
        timedOut: false,
        durationMs,
        engine: 'piston',
      };
    }

    return {
      stage: 'run',
      stdout: run.stdout ?? '',
      stderr: run.stderr ?? '',
      exitCode: run.code ?? 0,
      timedOut: run.signal === 'SIGKILL',
      durationMs,
      engine: 'piston',
    };
  } catch (err) {
    if (err.name === 'AbortError') {
      const timeoutErr = new Error('Превышено время ожидания ответа от Piston API');
      timeoutErr.isPistonUnavailable = true;
      throw timeoutErr;
    }
    if (err.isPistonUnavailable) throw err;
    const netErr = new Error(`Не удалось подключиться к Piston API: ${err.message}`);
    netErr.isPistonUnavailable = true;
    throw netErr;
  } finally {
    clearTimeout(timeout);
  }
}

async function executeViaLocalDotnet(code) {
  const runTask = async () => {
    const startedAt = Date.now();
    const runner = await ensureDotnetRunnerReady();

    const programPath = path.join(DOTNET_RUNNER_DIR, 'Program.cs');
    fs.writeFileSync(programPath, code, 'utf8');

    let buildRes;
    if (runner.mode === 'csc') {
      buildRes = await spawnWithLimits(
        'dotnet',
        [
          runner.cscDll,
          '-nologo',
          '-utf8output',
          '-langversion:latest',
          '-target:exe',
          '-nowarn:CS1701,CS1702',
          `-out:${runner.outDll}`,
          `@${runner.refsRsp}`,
          programPath,
        ],
        {
          cwd: DOTNET_RUNNER_DIR,
          env: DOTNET_ENV,
          timeoutMs: LOCAL_COMPILE_TIMEOUT_MS,
        }
      );
    } else {
      buildRes = await spawnWithLimits(
        'dotnet',
        [
          'build',
          runner.csprojPath,
          '--no-restore',
          '--nologo',
          '--disable-build-servers',
          '-m:1',
          '/nr:false',
          '-v',
          'quiet',
          '-clp:NoSummary;ErrorsOnly',
        ],
        {
          cwd: DOTNET_RUNNER_DIR,
          env: {
            ...DOTNET_ENV,
            DOTNET_CLI_DO_NOT_USE_MSBUILD_SERVER: '1',
            UseSharedCompilation: 'false',
          },
          timeoutMs: LOCAL_COMPILE_TIMEOUT_MS,
        }
      );
    }

    if (buildRes.timedOut) {
      return {
        stage: 'compile',
        stdout: '',
        stderr: 'Превышено время компиляции программы.',
        exitCode: 124,
        timedOut: true,
        durationMs: Date.now() - startedAt,
        engine: 'dotnet-local',
      };
    }

    if (buildRes.exitCode !== 0) {
      const rawErrors = [buildRes.stderr, buildRes.stdout].filter(Boolean).join('\n');
      return {
        stage: 'compile',
        stdout: '',
        stderr: cleanCompilerOutput(rawErrors) || 'Ошибка компиляции C#.',
        exitCode: buildRes.exitCode,
        timedOut: false,
        durationMs: Date.now() - startedAt,
        engine: 'dotnet-local',
      };
    }

    const execRes = await spawnWithLimits('dotnet', [runner.outDll], {
      cwd: DOTNET_RUNNER_DIR,
      env: DOTNET_ENV,
      timeoutMs: LOCAL_RUN_TIMEOUT_MS,
    });

    let stderr = execRes.stderr;
    if (execRes.timedOut) {
      stderr =
        (stderr ? `${stderr}\n` : '') +
        `Превышено время выполнения (${LOCAL_RUN_TIMEOUT_MS / 1000} сек). Проверьте, нет ли бесконечного цикла.`;
    } else if (execRes.truncated) {
      stderr =
        (stderr ? `${stderr}\n` : '') +
        'Вывод программы был обрезан (превышен лимит 128 КБ).';
    }

    return {
      stage: 'run',
      stdout: execRes.stdout,
      stderr: stderr.trim(),
      exitCode: execRes.exitCode,
      timedOut: execRes.timedOut,
      durationMs: Date.now() - startedAt,
      engine: 'dotnet-local',
    };
  };

  const resultPromise = localRunQueue.then(runTask, runTask);
  localRunQueue = resultPromise.catch(() => {});
  return resultPromise;
}

/**
 * Выполняет C# код через Piston API (с автоматическим fallback на локальный .NET SDK,
 * если публичный Piston API недоступен или требует whitelist).
 */
export async function executeCSharpCode(code) {
  if (typeof code !== 'string' || code.trim().length === 0) {
    return {
      stage: 'compile',
      stdout: '',
      stderr: 'Код не может быть пустым.',
      exitCode: 1,
      timedOut: false,
      durationMs: 0,
      engine: 'validation',
    };
  }

  if (code.length > 64 * 1024) {
    return {
      stage: 'compile',
      stdout: '',
      stderr: 'Размер кода превышает допустимый лимит (64 КБ).',
      exitCode: 1,
      timedOut: false,
      durationMs: 0,
      engine: 'validation',
    };
  }

  if (EXECUTION_MODE === 'local') {
    return executeViaLocalDotnet(code);
  }

  const now = Date.now();
  const shouldTryPiston =
    EXECUTION_MODE === 'piston' || now >= pistonBlockedUntil;

  if (shouldTryPiston) {
    try {
      const result = await executeViaPiston(code);
      pistonBlockedUntil = 0;
      lastPistonReason = null;
      return result;
    } catch (pistonErr) {
      if (EXECUTION_MODE === 'piston') {
        return {
          stage: 'compile',
          stdout: '',
          stderr: `Ошибка Piston API: ${pistonErr.message}`,
          exitCode: 1,
          timedOut: false,
          durationMs: 0,
          engine: 'piston',
        };
      }

      // При 401/403 (например, whitelist-only на emkc.org) кешируем fallback на 10 минут
      if (pistonErr.status === 401 || pistonErr.status === 403) {
        pistonBlockedUntil = Date.now() + 10 * 60 * 1000;
        lastPistonReason = pistonErr.message;
      }

      try {
        const localRes = await executeViaLocalDotnet(code);
        return {
          ...localRes,
          fallbackReason: pistonErr.message,
        };
      } catch (localErr) {
        return {
          stage: 'compile',
          stdout: '',
          stderr: `Piston API недоступен (${pistonErr.message}), локальный .NET SDK также не запущен (${localErr.message}).`,
          exitCode: 1,
          timedOut: false,
          durationMs: 0,
          engine: 'error',
        };
      }
    }
  }

  // Piston временно недоступен — используем локальный .NET раннер
  try {
    const localRes = await executeViaLocalDotnet(code);
    return {
      ...localRes,
      fallbackReason: lastPistonReason,
    };
  } catch (localErr) {
    return {
      stage: 'compile',
      stdout: '',
      stderr: `Не удалось выполнить код: ${localErr.message}`,
      exitCode: 1,
      timedOut: false,
      durationMs: 0,
      engine: 'error',
    };
  }
}

// Прогреваем локальный .NET раннер в фоне при старте сервера (если SDK установлен)
export function warmupLocalDotnet() {
  if (EXECUTION_MODE === 'piston') return;
  ensureDotnetRunnerReady().catch(() => {
    // Игнорируем, если локальный dotnet SDK не установлен
  });
}
