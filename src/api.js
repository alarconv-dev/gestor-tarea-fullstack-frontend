const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

function getAuthHeaders() {
  const token = localStorage.getItem('task_token');

  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: { ...getAuthHeaders(), ...options.headers }
    });
  } catch {
    throw new Error('No se pudo conectar con el servidor. Comprueba que el backend esté iniciado.');
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Tu sesión expiró o no es válida. Inicia sesión nuevamente.');
    }

    const message = data.message || data.error || `La solicitud falló (HTTP ${response.status}) en ${path}`;
    throw new Error(message);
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
  }),
  listNotes: (id) => request(`/tasks/${id}/notes`),
  addNote: (id, body) => request(`/tasks/${id}/notes`, {
    method: 'POST',
    body: JSON.stringify({ body })
  })
};

export const projectsAPI = {
  list: () => request('/projects'),
  create: (payload) => request('/projects', {
    method: 'POST',
    body: JSON.stringify(payload)
  }),
  update: (id, payload) => request(`/projects/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  }),
  remove: (id) => request(`/projects/${id}`, {
    method: 'DELETE'
  })
};
