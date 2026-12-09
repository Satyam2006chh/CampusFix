// Always use relative /api so Vite proxy handles it in dev,
// and the same origin works in production.
export const BASE_URL = import.meta.env.VITE_API_URL || '/api';

export async function publicPost(endpoint, body) {
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await response.json();
  return { ok: response.ok, status: response.status, data };
}

export async function apiFetch(endpoint, options = {}) {
  const token = sessionStorage.getItem('cf_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json();
  if (response.status === 401) {
    sessionStorage.clear();
    window.location.href = '/login';
    return null;
  }

  if (!response.ok) {
    throw new Error(data.message || 'API request failed');
  }

  return data;
}

export function logoutRequest(token) {
  return fetch(`${BASE_URL}/auth/logout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` }
  }).catch(() => {});
}
