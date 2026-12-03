const ADMIN_TOKEN_KEY = 'cs_trainer_admin_token';

export function getStoredAdminToken() {
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredAdminToken(token) {
  try {
    if (token) {
      localStorage.setItem(ADMIN_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function request(url, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Ошибка запроса (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

// ============================================================================
// Student API
// ============================================================================

export function fetchTasks() {
  return request('/api/tasks');
}

export function executeCode({ code, taskId }) {
  return request('/api/execute', {
    method: 'POST',
    body: { code, taskId },
  });
}

export function submitSolution({ taskId, code, telemetry }) {
  return request('/api/submissions', {
    method: 'POST',
    body: { taskId, code, telemetry },
  });
}

// ============================================================================
// Admin API
// ============================================================================

export function adminLogin(password) {
  return request('/api/admin/login', {
    method: 'POST',
    body: { password },
  });
}

export function adminLogout(token) {
  return request('/api/admin/logout', {
    method: 'POST',
    token,
  });
}

export function checkAdminSession(token) {
  return request('/api/admin/session', { token });
}

export function fetchAdminTasks(token) {
  return request('/api/admin/tasks', { token });
}

export function createAdminTask(token, payload) {
  return request('/api/admin/tasks', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function updateAdminTask(token, id, payload) {
  return request(`/api/admin/tasks/${id}`, {
    method: 'PUT',
    token,
    body: payload,
  });
}

export function deleteAdminTask(token, id) {
  return request(`/api/admin/tasks/${id}`, {
    method: 'DELETE',
    token,
  });
}

export function fetchAdminSubmissions(token) {
  return request('/api/admin/submissions', { token });
}

export function deleteAdminSubmission(token, id) {
  return request(`/api/admin/submissions/${id}`, {
    method: 'DELETE',
    token,
  });
}
