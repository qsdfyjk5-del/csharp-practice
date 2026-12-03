import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import {
  ADMIN_PASSWORD,
  DEFAULT_STARTER_CODE,
  EXECUTION_MODE,
  PISTON_API_URL,
  PORT,
} from './config.js';
import {
  createAdminSession,
  createSubmission,
  createTask,
  deleteSubmission,
  deleteTask,
  getTaskById,
  listSubmissions,
  listTasks,
  revokeAdminSession,
  updateTask,
  verifyAdminSession,
} from './db.js';
import { executeCSharpCode, warmupLocalDotnet } from './executor.js';
import { compareOutputs } from './utils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '..', 'dist');

const app = express();

app.use(cors());
app.use(express.json({ limit: '512kb' }));

function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return '';
}

function safePasswordEquals(input, expected) {
  const a = Buffer.from(String(input ?? ''), 'utf8');
  const b = Buffer.from(String(expected ?? ''), 'utf8');
  if (a.length !== b.length) {
    // Выполняем фиктивное сравнение для выравнивания времени ответа
    crypto.timingSafeEqual(b, b);
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

function requireAdmin(req, res, next) {
  const token = extractBearerToken(req);
  if (!verifyAdminSession(token)) {
    return res.status(401).json({ error: 'Требуется авторизация преподавателя.' });
  }
  req.adminToken = token;
  next();
}

function evaluateExecution(execResult, expectedOutput) {
  const hasCompileError = execResult.stage === 'compile' && execResult.exitCode !== 0;
  const hasRuntimeError =
    execResult.stage === 'run' &&
    (execResult.exitCode !== 0 || execResult.timedOut);

  let passed = false;
  let verdict = 'mismatch';

  if (hasCompileError) {
    verdict = 'compile_error';
  } else if (hasRuntimeError) {
    verdict = 'runtime_error';
  } else if (expectedOutput !== undefined) {
    passed = compareOutputs(execResult.stdout, expectedOutput);
    verdict = passed ? 'passed' : 'mismatch';
  } else {
    verdict = 'ran';
  }

  return {
    stage: execResult.stage,
    stdout: execResult.stdout,
    stderr: execResult.stderr,
    exitCode: execResult.exitCode,
    timedOut: execResult.timedOut,
    durationMs: execResult.durationMs,
    passed,
    verdict,
    expectedOutput,
  };
}

// ============================================================================
// Health & Public Student Endpoints
// ============================================================================

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    executionMode: EXECUTION_MODE,
    pistonApiUrl: PISTON_API_URL,
    defaultStarterCode: DEFAULT_STARTER_CODE,
  });
});

app.get('/api/tasks', (_req, res) => {
  const tasks = listTasks().map(
    ({ id, title, description, starterCode, expectedOutput, solved, createdAt, updatedAt }) => ({
      id,
      title,
      description,
      starterCode,
      expectedOutput,
      solved,
      createdAt,
      updatedAt,
    })
  );
  res.json({ tasks });
});

app.get('/api/tasks/:id', (req, res) => {
  const task = getTaskById(req.params.id);
  if (!task) {
    return res.status(404).json({ error: 'Задание не найдено.' });
  }
  res.json({
    task: {
      id: task.id,
      title: task.title,
      description: task.description,
      starterCode: task.starterCode,
      expectedOutput: task.expectedOutput,
      solved: task.solved,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
    },
  });
});

app.post('/api/execute', async (req, res) => {
  try {
    const { code, taskId } = req.body || {};
    if (typeof code !== 'string') {
      return res.status(400).json({ error: 'Поле code обязательно.' });
    }

    let expectedOutput;
    if (taskId !== undefined && taskId !== null) {
      const task = getTaskById(taskId);
      if (task) {
        expectedOutput = task.expectedOutput;
      }
    }

    const execResult = await executeCSharpCode(code);
    const evaluated = evaluateExecution(execResult, expectedOutput);
    res.json({ execution: evaluated });
  } catch (err) {
    console.error('[execute error]', err);
    res.status(500).json({ error: 'Внутренняя ошибка при запуске кода.' });
  }
});

app.post('/api/submissions', async (req, res) => {
  try {
    const { taskId, code, telemetry } = req.body || {};
    const task = getTaskById(taskId);
    if (!task) {
      return res.status(404).json({ error: 'Задание не найдено.' });
    }
    if (typeof code !== 'string' || code.trim().length === 0) {
      return res.status(400).json({ error: 'Введите код решения перед отправкой.' });
    }

    const execResult = await executeCSharpCode(code);
    const evaluated = evaluateExecution(execResult, task.expectedOutput);
    const status = evaluated.passed ? 'passed' : 'failed';

    const saved = createSubmission({
      taskId: task.id,
      code,
      stdout: evaluated.stdout,
      stderr: evaluated.stderr,
      status,
      pasteCount: telemetry?.pasteCount ?? 0,
      pastedChars: telemetry?.pastedChars ?? 0,
      pasteEvents: telemetry?.pasteEvents ?? [],
    });

    res.status(201).json({
      submission: {
        id: saved.id,
        taskId: saved.taskId,
        status: saved.status,
        createdAt: saved.createdAt,
      },
      execution: evaluated,
    });
  } catch (err) {
    console.error('[submission error]', err);
    res.status(500).json({ error: 'Не удалось сохранить решение.' });
  }
});

// ============================================================================
// Admin Auth Endpoints
// ============================================================================

app.post('/api/admin/login', (req, res) => {
  const { password } = req.body || {};
  if (!safePasswordEquals(password, ADMIN_PASSWORD)) {
    return res.status(401).json({ error: 'Неверный пароль.' });
  }
  const session = createAdminSession();
  res.json(session);
});

app.post('/api/admin/logout', (req, res) => {
  const token = extractBearerToken(req);
  revokeAdminSession(token);
  res.json({ ok: true });
});

app.get('/api/admin/session', requireAdmin, (_req, res) => {
  res.json({ authenticated: true });
});

// ============================================================================
// Admin Tasks CRUD
// ============================================================================

app.get('/api/admin/tasks', requireAdmin, (_req, res) => {
  res.json({ tasks: listTasks() });
});

app.post('/api/admin/tasks', requireAdmin, (req, res) => {
  const { title, description, starterCode, expectedOutput } = req.body || {};
  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'Укажите название задания.' });
  }
  if (!description || !description.trim()) {
    return res.status(400).json({ error: 'Укажите описание задания.' });
  }
  if (expectedOutput === undefined || expectedOutput === null) {
    return res.status(400).json({ error: 'Укажите ожидаемый вывод консоли.' });
  }

  const task = createTask({
    title,
    description,
    starterCode,
    expectedOutput,
  });
  res.status(201).json({ task });
});

app.put('/api/admin/tasks/:id', requireAdmin, (req, res) => {
  const { title, description, starterCode, expectedOutput } = req.body || {};
  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'Укажите название задания.' });
  }
  if (!description || !description.trim()) {
    return res.status(400).json({ error: 'Укажите описание задания.' });
  }
  if (expectedOutput === undefined || expectedOutput === null) {
    return res.status(400).json({ error: 'Укажите ожидаемый вывод консоли.' });
  }

  const updated = updateTask(req.params.id, {
    title,
    description,
    starterCode,
    expectedOutput,
  });

  if (!updated) {
    return res.status(404).json({ error: 'Задание не найдено.' });
  }

  res.json({ task: updated });
});

app.delete('/api/admin/tasks/:id', requireAdmin, (req, res) => {
  const deleted = deleteTask(req.params.id);
  if (!deleted) {
    return res.status(404).json({ error: 'Задание не найдено.' });
  }
  res.json({ ok: true });
});

// ============================================================================
// Admin Submissions & Anti-Cheat Logs
// ============================================================================

app.get('/api/admin/submissions', requireAdmin, (_req, res) => {
  res.json({ submissions: listSubmissions() });
});

app.delete('/api/admin/submissions/:id', requireAdmin, (req, res) => {
  const deleted = deleteSubmission(req.params.id);
  if (!deleted) {
    return res.status(404).json({ error: 'Решение не найдено.' });
  }
  res.json({ ok: true });
});

// ============================================================================
// Раздача собранного React-фронтенда (production / единый порт)
// ============================================================================
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get(/^\/(?!api\/).*/, (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`C# Trainer server listening on http://localhost:${PORT}`);
  warmupLocalDotnet();
});
