const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

function getAuthHeaders() {
  const token = localStorage.getItem('task_token');

  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: getAuthHeaders()
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || 'Error en la solicitud');
  }

  return data;
}

export function setToken(token) {
  localStorage.setItem('task_token', token);
}

export function clearToken() {
  localStorage.removeItem('task_token');
}

export const authAPI = {
  register: (payload) => request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload)
  }),
  login: (payload) => request('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
};

export const tasksAPI = {
  list: () => request('/tasks'),
  create: (payload) => request('/tasks', {
    method: 'POST',
    body: JSON.stringify(payload)
  }),
  update: (id, payload) => request(`/tasks/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  }),
  remove: (id) => request(`/tasks/${id}`, {
    method: 'DELETE'
  })
};
