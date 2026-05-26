import { useEffect, useMemo, useState } from 'react';
import { tasksAPI } from '../api';

const emptyForm = { title: '', description: '' };

export default function TasksPage({ onLogout }) {
  const [tasks, setTasks] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadTasks = async () => {
    setLoading(true);
    try {
      const data = await tasksAPI.list();
      setTasks(data);
    } catch (apiError) {
      setError(apiError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

  const pendingCount = useMemo(() => tasks.filter((task) => !task.completed).length, [tasks]);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.title.trim()) {
      setError('El título es obligatorio');
      return;
    }

    setError('');

    try {
      if (editingId) {
        const updatedTask = await tasksAPI.update(editingId, {
          title: form.title,
          description: form.description,
          completed: tasks.find((task) => task._id === editingId)?.completed || false
        });

        setTasks((current) => current.map((task) => task._id === updatedTask._id ? updatedTask : task));
        setEditingId(null);
      } else {
        const createdTask = await tasksAPI.create(form);
        setTasks((current) => [createdTask, ...current]);
      }

      setForm(emptyForm);
    } catch (apiError) {
      setError(apiError.message);
    }
  };

  const startEdit = (task) => {
    setEditingId(task._id);
    setForm({ title: task.title, description: task.description || '' });
  };

  const handleToggle = async (task) => {
    try {
      const updatedTask = await tasksAPI.update(task._id, {
        title: task.title,
        description: task.description || '',
        completed: !task.completed
      });

      setTasks((current) => current.map((item) => item._id === updatedTask._id ? updatedTask : item));
    } catch (apiError) {
      setError(apiError.message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await tasksAPI.remove(id);
      setTasks((current) => current.filter((task) => task._id !== id));
    } catch (apiError) {
      setError(apiError.message);
    }
  };

  return (
    <div className="dashboard-container">
      <div className="dashboard-header">
        <div>
          <p className="eyebrow">Resumen</p>
          <h1>Mis tareas</h1>
          <p>{pendingCount} pendientes</p>
        </div>
        <button type="button" className="secondary-btn" onClick={onLogout}>Cerrar sesión</button>
      </div>

      <div className="dashboard-grid">
        <form className="task-form" onSubmit={handleSubmit}>
          <h2>{editingId ? 'Editar tarea' : 'Nueva tarea'}</h2>
          <label>
            Título
            <input
              type="text"
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              placeholder="Ej. Revisar diseño"
            />
          </label>

          <label>
            Descripción
            <textarea
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              placeholder="Añade detalles opcionales"
              rows="4"
            />
          </label>

          {error && <p className="error">{error}</p>}

          <div className="form-actions">
            <button type="submit" className="primary-btn">
              {editingId ? 'Actualizar tarea' : 'Crear tarea'}
            </button>
            {editingId && (
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  setEditingId(null);
                  setForm(emptyForm);
                  setError('');
                }}
              >
                Cancelar
              </button>
            )}
          </div>
        </form>

        <div className="task-list-panel">
          <div className="task-list-header">
            <h2>Lista de tareas</h2>
            {loading && <span>Actualizando...</span>}
          </div>

          <div className="task-list">
            {tasks.length === 0 && !loading ? (
              <div className="empty-state">No tienes tareas todavía. Crea la primera.</div>
            ) : (
              tasks.map((task) => (
                <article key={task._id} className={task.completed ? 'task-card completed' : 'task-card'}>
                  <div>
                    <p className="task-title">{task.title}</p>
                    <p className="task-description">{task.description || 'Sin descripción'}</p>
                  </div>
                  <div className="task-actions">
                    <button type="button" className="toggle-status" onClick={() => handleToggle(task)}>
                      {task.completed ? 'Marcar pendiente' : 'Completar'}
                    </button>
                    <button type="button" className="secondary-btn" onClick={() => startEdit(task)}>Editar</button>
                    <button type="button" className="danger-btn" onClick={() => handleDelete(task._id)}>Eliminar</button>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
