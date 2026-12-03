import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ============================================================================
// ПАРОЛЬ АДМИНИСТРАТОРА (ПРЕПОДАВАТЕЛЯ)
// Измените строку ниже или задайте переменную окружения ADMIN_PASSWORD
// ============================================================================
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

// Порт сервера (API + статика фронтенда в production)
export const PORT = Number(process.env.PORT || 3001);

// ============================================================================
// НАСТРОЙКИ ЗАПУСКА C# КОДА (PISTON API + ЛОКАЛЬНЫЙ .NET FALLBACK)
// По умолчанию запросы идут в Piston API (https://emkc.org/api/v2/piston/execute).
// Если публичный Piston API недоступен (с 15.02.2026 emkc.org требует whitelist),
// вы можете указать URL собственного экземпляра Piston в PISTON_API_URL или
// использовать автоматический локальный fallback на установленный .NET SDK.
// ============================================================================
export const PISTON_API_URL =
  process.env.PISTON_API_URL || 'https://emkc.org/api/v2/piston/execute';
export const PISTON_API_KEY = process.env.PISTON_API_KEY || '';
export const PISTON_LANGUAGE = process.env.PISTON_LANGUAGE || 'csharp';
export const PISTON_VERSION = process.env.PISTON_VERSION || '*';

// Режим выполнения: 'auto' (сначала Piston, затем локальный .NET при ошибке доступа),
// 'piston' (только Piston API) или 'local' (только локальный .NET SDK).
export const EXECUTION_MODE = process.env.EXECUTION_MODE || 'auto';

// Таймауты выполнения кода
export const PISTON_TIMEOUT_MS = Number(process.env.PISTON_TIMEOUT_MS || 12000);
export const LOCAL_COMPILE_TIMEOUT_MS = Number(
  process.env.LOCAL_COMPILE_TIMEOUT_MS || 15000
);
export const LOCAL_RUN_TIMEOUT_MS = Number(
  process.env.LOCAL_RUN_TIMEOUT_MS || 5000
);
export const MAX_OUTPUT_BYTES = 128 * 1024; // 128 КБ

// Путь к базе данных SQLite и рабочей директории локального .NET раннера
export const DATA_DIR = path.join(__dirname, 'data');
export const DB_PATH = path.join(DATA_DIR, 'csharp_trainer.sqlite');
export const DOTNET_RUNNER_DIR = path.join(DATA_DIR, '.dotnet-runner');

// Базовый шаблон C# для новых заданий
export const DEFAULT_STARTER_CODE = `using System;

class Program
{
    static void Main()
    {
        // Напишите ваше решение здесь
    }
}
`;
