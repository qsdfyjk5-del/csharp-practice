import fs from 'node:fs';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { DATA_DIR, DB_PATH, DEFAULT_STARTER_CODE } from './config.js';

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    starter_code TEXT NOT NULL,
    expected_output TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL,
    code TEXT NOT NULL,
    stdout TEXT NOT NULL DEFAULT '',
    stderr TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL CHECK(status IN ('passed', 'failed')),
    paste_count INTEGER NOT NULL DEFAULT 0,
    pasted_chars INTEGER NOT NULL DEFAULT 0,
    paste_events TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS admin_sessions (
    token TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_submissions_task_id ON submissions(task_id);
  CREATE INDEX IF NOT EXISTS idx_submissions_created_at ON submissions(created_at DESC);
`);

const SEED_TASKS = [
  {
    title: 'Привет, мир!',
    description: `Напишите программу на C#, которая выводит в консоль две строки:
- \`Привет, мир!\`
- \`Я изучаю C#!\`

Используйте метод \`Console.WriteLine(...)\` для вывода каждой строки.`,
    starter_code: `using System;

class Program
{
    static void Main()
    {
        // Выведите две строки приветствия
    }
}
`,
    expected_output: 'Привет, мир!\nЯ изучаю C#!',
  },
  {
    title: 'Сумма чисел от 1 до N',
    description: `Задайте переменную \`int n = 100;\`.

С помощью цикла \`for\` вычислите сумму всех целых чисел от \`1\` до \`n\` включительно и выведите результат в консоль в точном формате:
\`Сумма: 5050\``,
    starter_code: `using System;

class Program
{
    static void Main()
    {
        int n = 100;
        int sum = 0;

        // Посчитайте сумму чисел от 1 до n с помощью цикла for

        Console.WriteLine($"Сумма: {sum}");
    }
}
`,
    expected_output: 'Сумма: 5050',
  },
  {
    title: 'Переворот строки',
    description: `Дана строка \`string text = "CSharp";\`.

Напишите программу, которая переворачивает строку задом наперёд и выводит полученный результат в консоль.

**Подсказка:** можно пройти по символам строки в обратном порядке с помощью цикла \`for\`, либо преобразовать строку в массив символов через \`text.ToCharArray()\` и вызвать \`Array.Reverse(...)\`.`,
    starter_code: `using System;

class Program
{
    static void Main()
    {
        string text = "CSharp";

        // Переверните строку и выведите результат в консоль
    }
}
`,
    expected_output: 'prahSC',
  },
];

function seedInitialTasks() {
  const alreadySeeded = db
    .prepare("SELECT value FROM app_meta WHERE key = 'initial_seed_done'")
    .get();

  if (alreadySeeded) return;

  const { count } = db.prepare('SELECT COUNT(*) AS count FROM tasks').get();
  if (count === 0) {
    const now = new Date().toISOString();
    const insert = db.prepare(`
      INSERT INTO tasks (title, description, starter_code, expected_output, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    for (const task of SEED_TASKS) {
      insert.run(
        task.title,
        task.description,
        task.starter_code,
        task.expected_output,
        now,
        now
      );
    }
  }

  db.prepare(
    "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('initial_seed_done', '1')"
  ).run();
}

seedInitialTasks();

function mapTaskRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    title: row.title,
    description: row.description,
    starterCode: row.starter_code,
    expectedOutput: row.expected_output,
    solved: Boolean(row.solved_count && Number(row.solved_count) > 0),
    submissionsCount: Number(row.submissions_count || 0),
    solvedCount: Number(row.solved_count || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listTasks() {
  const rows = db
    .prepare(`
      SELECT
        t.*,
        (SELECT COUNT(*) FROM submissions s WHERE s.task_id = t.id) AS submissions_count,
        (SELECT COUNT(*) FROM submissions s WHERE s.task_id = t.id AND s.status = 'passed') AS solved_count
      FROM tasks t
      ORDER BY t.id ASC
    `)
    .all();

  return rows.map(mapTaskRow);
}

export function getTaskById(id) {
  const row = db
    .prepare(`
      SELECT
        t.*,
        (SELECT COUNT(*) FROM submissions s WHERE s.task_id = t.id) AS submissions_count,
        (SELECT COUNT(*) FROM submissions s WHERE s.task_id = t.id AND s.status = 'passed') AS solved_count
      FROM tasks t
      WHERE t.id = ?
    `)
    .get(Number(id));

  return mapTaskRow(row);
}

export function createTask({ title, description, starterCode, expectedOutput }) {
  const now = new Date().toISOString();
  const resolvedStarter =
    starterCode && starterCode.trim().length > 0
      ? starterCode
      : DEFAULT_STARTER_CODE;

  const result = db
    .prepare(`
      INSERT INTO tasks (title, description, starter_code, expected_output, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(
      title.trim(),
      description.trim(),
      resolvedStarter,
      String(expectedOutput ?? ''),
      now,
      now
    );

  return getTaskById(result.lastInsertRowid);
}

export function updateTask(id, { title, description, starterCode, expectedOutput }) {
  const existing = getTaskById(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const resolvedStarter =
    starterCode && starterCode.trim().length > 0
      ? starterCode
      : DEFAULT_STARTER_CODE;

  db.prepare(`
    UPDATE tasks
    SET title = ?, description = ?, starter_code = ?, expected_output = ?, updated_at = ?
    WHERE id = ?
  `).run(
    title.trim(),
    description.trim(),
    resolvedStarter,
    String(expectedOutput ?? ''),
    now,
    Number(id)
  );

  return getTaskById(id);
}

export function deleteTask(id) {
  const result = db.prepare('DELETE FROM tasks WHERE id = ?').run(Number(id));
  return result.changes > 0;
}

function sanitizePasteEvents(rawEvents) {
  if (!Array.isArray(rawEvents)) return [];
  return rawEvents
    .slice(0, 500)
    .map((ev) => ({
      timestamp:
        typeof ev?.timestamp === 'string' && !Number.isNaN(Date.parse(ev.timestamp))
          ? ev.timestamp
          : new Date().toISOString(),
      length: Math.max(0, Math.min(1000000, Math.floor(Number(ev?.length) || 0))),
    }))
    .filter((ev) => ev.length > 0);
}

export function createSubmission({
  taskId,
  code,
  stdout,
  stderr,
  status,
  pasteCount,
  pastedChars,
  pasteEvents,
}) {
  const now = new Date().toISOString();
  const events = sanitizePasteEvents(pasteEvents);

  const computedCount = Math.max(
    events.length,
    Math.max(0, Math.floor(Number(pasteCount) || 0))
  );
  const eventsChars = events.reduce((acc, ev) => acc + ev.length, 0);
  const computedChars = Math.max(
    eventsChars,
    Math.max(0, Math.floor(Number(pastedChars) || 0))
  );

  const result = db
    .prepare(`
      INSERT INTO submissions (
        task_id, code, stdout, stderr, status,
        paste_count, pasted_chars, paste_events, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      Number(taskId),
      String(code ?? ''),
      String(stdout ?? ''),
      String(stderr ?? ''),
      status === 'passed' ? 'passed' : 'failed',
      computedCount,
      computedChars,
      JSON.stringify(events),
      now
    );

  return getSubmissionById(result.lastInsertRowid);
}

function mapSubmissionRow(row) {
  if (!row) return null;
  let parsedEvents = [];
  try {
    const parsed = JSON.parse(row.paste_events || '[]');
    if (Array.isArray(parsed)) parsedEvents = parsed;
  } catch {
    parsedEvents = [];
  }

  return {
    id: Number(row.id),
    taskId: Number(row.task_id),
    taskTitle: row.task_title || `Задание #${row.task_id}`,
    expectedOutput: row.expected_output ?? '',
    code: row.code,
    stdout: row.stdout,
    stderr: row.stderr,
    status: row.status,
    pasteCount: Number(row.paste_count || 0),
    pastedChars: Number(row.pasted_chars || 0),
    pasteEvents: parsedEvents,
    createdAt: row.created_at,
  };
}

export function getSubmissionById(id) {
  const row = db
    .prepare(`
      SELECT s.*, t.title AS task_title, t.expected_output AS expected_output
      FROM submissions s
      LEFT JOIN tasks t ON t.id = s.task_id
      WHERE s.id = ?
    `)
    .get(Number(id));

  return mapSubmissionRow(row);
}

export function listSubmissions() {
  const rows = db
    .prepare(`
      SELECT s.*, t.title AS task_title, t.expected_output AS expected_output
      FROM submissions s
      LEFT JOIN tasks t ON t.id = s.task_id
      ORDER BY s.created_at DESC, s.id DESC
    `)
    .all();

  return rows.map(mapSubmissionRow);
}

export function deleteSubmission(id) {
  const result = db
    .prepare('DELETE FROM submissions WHERE id = ?')
    .run(Number(id));
  return result.changes > 0;
}

// ============================================================================
// Сессии администратора
// ============================================================================
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 дней

export function createAdminSession() {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

  db.prepare(
    'DELETE FROM admin_sessions WHERE expires_at <= ?'
  ).run(now.toISOString());

  db.prepare(`
    INSERT INTO admin_sessions (token, created_at, expires_at)
    VALUES (?, ?, ?)
  `).run(token, now.toISOString(), expiresAt.toISOString());

  return { token, expiresAt: expiresAt.toISOString() };
}

export function verifyAdminSession(token) {
  if (!token || typeof token !== 'string') return false;
  const now = new Date().toISOString();
  const row = db
    .prepare('SELECT token, expires_at FROM admin_sessions WHERE token = ?')
    .get(token);

  if (!row) return false;
  if (row.expires_at <= now) {
    db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(token);
    return false;
  }
  return true;
}

export function revokeAdminSession(token) {
  if (!token) return;
  db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(token);
}
