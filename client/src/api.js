// Small fetch wrapper: always JSON, sends the CSRF header on writes, throws typed errors.
export class ApiError extends Error {
  constructor(code, message, status) {
    super(message || code);
    this.code = code;
    this.status = status;
  }
}

function csrfToken() {
  const match = document.cookie.match(/(?:^|;\s*)qb_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') headers['X-CSRF'] = csrfToken();
  const res = await fetch(`/api${path}`, {
    method,
    headers,
    credentials: 'same-origin',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  if (!res.ok) throw new ApiError(data?.error || 'request_failed', data?.message, res.status);
  return data;
}

export const api = {
  me: () => request('/auth/me'),
  register: (email, name, password) => request('/auth/register', { method: 'POST', body: { email, name, password } }),
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  recover: (email, recoveryCode, newPassword) => request('/auth/recover', { method: 'POST', body: { email, recoveryCode, newPassword } }),
  surahs: () => request('/surahs'),
  ratePage: (page, score, note) => request(`/ratings/page/${page}`, { method: 'PUT', body: { score, note } }),
  rateSurah: (surah, score) => request(`/ratings/surah/${surah}`, { method: 'PUT', body: { score } }),
  setLog: (day, entry) => request(`/log/${day}`, { method: 'PUT', body: entry }),
  backup: () => request('/backup'),
  restore: (pages, surahs) => request('/backup', { method: 'POST', body: { pages, surahs } }),
  deleteAccount: (password) => request('/account', { method: 'DELETE', body: { password } }),
};
