import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ClipboardList,
  Code2,
  FileCode2,
  Loader2,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import AdminLogin from '../components/AdminLogin';
import AdminSubmissionsTab from '../components/AdminSubmissionsTab';
import AdminTasksTab from '../components/AdminTasksTab';
import {
  adminLogout,
  checkAdminSession,
  fetchAdminSubmissions,
  fetchAdminTasks,
  getStoredAdminToken,
  setStoredAdminToken,
} from '../lib/api';

export default function AdminPage() {
  const [token, setToken] = useState(() => getStoredAdminToken());
  const [authChecking, setAuthChecking] = useState(Boolean(getStoredAdminToken()));
  const [authenticated, setAuthenticated] = useState(false);

  const [activeTab, setActiveTab] = useState('tasks'); // 'tasks' | 'submissions'
  const [tasks, setTasks] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');

  useEffect(() => {
    document.title = 'Админ-панель — C# Practice';
  }, []);

  // Проверяем сохранённую сессию при открытии /admin
  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    checkAdminSession(token)
      .then(() => {
        if (!cancelled) setAuthenticated(true);
      })
      .catch(() => {
        if (!cancelled) {
          setStoredAdminToken('');
          setToken('');
          setAuthenticated(false);
        }
      })
      .finally(() => {
        if (!cancelled) setAuthChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const loadAdminData = useCallback(async () => {
    if (!token || !authenticated) return;
    setLoadingData(true);
    setDataError('');
    try {
      const [tasksRes, subsRes] = await Promise.all([
        fetchAdminTasks(token),
        fetchAdminSubmissions(token),
      ]);
      setTasks(tasksRes.tasks || []);
      setSubmissions(subsRes.submissions || []);
    } catch (err) {
      if (err.status === 401) {
        setStoredAdminToken('');
        setToken('');
        setAuthenticated(false);
      } else {
        setDataError(err.message || 'Не удалось загрузить данные.');
      }
    } finally {
      setLoadingData(false);
    }
  }, [token, authenticated]);

  useEffect(() => {
    if (!token || !authenticated) return;
    let cancelled = false;

    Promise.all([fetchAdminTasks(token), fetchAdminSubmissions(token)])
      .then(([tasksRes, subsRes]) => {
        if (cancelled) return;
        setTasks(tasksRes.tasks || []);
        setSubmissions(subsRes.submissions || []);
        setDataError('');
      })
      .catch((err) => {
        if (cancelled) return;
        if (err.status === 401) {
          setStoredAdminToken('');
          setToken('');
          setAuthenticated(false);
        } else {
          setDataError(err.message || 'Не удалось загрузить данные.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token, authenticated]);

  const handleAuthenticated = (newToken) => {
    setStoredAdminToken(newToken);
    setToken(newToken);
    setAuthenticated(true);
  };

  const handleLogout = async () => {
    if (token) {
      await adminLogout(token).catch(() => {});
    }
    setStoredAdminToken('');
    setToken('');
    setAuthenticated(false);
    setTasks([]);
    setSubmissions([]);
  };

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2.5 bg-[#0d1016] text-sm text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
        Проверка сессии...
      </div>
    );
  }

  if (!authenticated) {
    return <AdminLogin onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="min-h-screen bg-[#0d1016] text-slate-100">
      {/* Шапка админ-панели */}
      <header className="sticky top-0 z-30 border-b border-[#232b3a] bg-[#12161f]/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-md border border-sky-500/35 bg-sky-500/12 text-sky-400">
              <Code2 className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-tight text-slate-100">
                C# Practice{' '}
                <span className="font-normal text-slate-500">/</span>{' '}
                <span className="text-sky-400">Панель преподавателя</span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadAdminData}
              disabled={loadingData}
              title="Обновить данные"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#283246] bg-[#171d29] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-[#1e2636] hover:text-slate-100 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Обновить</span>
            </button>

            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#283246] bg-[#171d29] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-[#1e2636] hover:text-slate-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">К заданиям</span>
            </Link>

            <button
              id="admin-logout-btn"
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#283246] bg-[#171d29] px-3 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:border-rose-500/40 hover:bg-rose-950/30 hover:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Выйти</span>
            </button>
          </div>
        </div>
      </header>

      {/* Вкладки и контент */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="mb-6 flex items-center gap-1 border-b border-[#232b3a]">
          <button
            id="tab-admin-tasks"
            type="button"
            onClick={() => setActiveTab('tasks')}
            className={`relative inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              activeTab === 'tasks'
                ? 'text-sky-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileCode2 className="h-4 w-4" />
            Задания
            <span className="rounded bg-[#1a2130] px-1.5 py-0.5 font-mono text-[11px] text-slate-300">
              {tasks.length}
            </span>
            {activeTab === 'tasks' && (
              <span className="absolute right-0 bottom-0 left-0 h-[2px] bg-sky-400" />
            )}
          </button>

          <button
            id="tab-admin-submissions"
            type="button"
            onClick={() => setActiveTab('submissions')}
            className={`relative inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              activeTab === 'submissions'
                ? 'text-sky-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            Решения ученика
            <span className="rounded bg-[#1a2130] px-1.5 py-0.5 font-mono text-[11px] text-slate-300">
              {submissions.length}
            </span>
            {activeTab === 'submissions' && (
              <span className="absolute right-0 bottom-0 left-0 h-[2px] bg-sky-400" />
            )}
          </button>
        </div>

        {dataError && (
          <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-950/30 px-4 py-3 text-xs text-rose-300">
            {dataError}
          </div>
        )}

        {activeTab === 'tasks' ? (
          <AdminTasksTab
            token={token}
            tasks={tasks}
            onRefresh={loadAdminData}
          />
        ) : (
          <AdminSubmissionsTab
            token={token}
            tasks={tasks}
            submissions={submissions}
            onRefresh={loadAdminData}
          />
        )}
      </main>
    </div>
  );
}
