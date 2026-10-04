import { useEffect, useMemo, useState } from 'react';
import { projectsAPI, tasksAPI } from '../api';

const emptyTask = { title: '', description: '', status: 'Pendiente', priority: 'Media', due_date: '', project_id: '' };
const emptyProject = { name: '', description: '' };
const statuses = ['Pendiente', 'En proceso', 'Completado'];

function formatDate(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' })
    .format(new Date(`${value}T12:00:00`));
}

function getTaskStatus(task) {
  if (task.status === 'Completado' || Number(task.completed) === 1) return 'Completado';
  return statuses.includes(task.status) ? task.status : 'Pendiente';
}

export default function TasksPage({ onLogout }) {
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selectedFolder, setSelectedFolder] = useState('all');
  const [composer, setComposer] = useState('');
  const [taskForm, setTaskForm] = useState(emptyTask);
  const [projectForm, setProjectForm] = useState(emptyProject);
  const [editingId, setEditingId] = useState(null);
  const [expandedNotes, setExpandedNotes] = useState(null);
  const [notesByTask, setNotesByTask] = useState({});
  const [noteDraft, setNoteDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatingTaskId, setUpdatingTaskId] = useState(null);
  const [error, setError] = useState('');

  const loadWorkspace = async () => {
    setLoading(true);
    try {
      const [taskData, projectData] = await Promise.all([tasksAPI.list(), projectsAPI.list()]);
      setTasks(taskData);
      setProjects(projectData);
      setError('');
    } catch (apiError) {
      setError(apiError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkspace();
  }, []);

  const visibleTasks = useMemo(() => {
    if (selectedFolder === 'all') return tasks;
    if (selectedFolder === 'unassigned') return tasks.filter((task) => !task.project_id);
    return tasks.filter((task) => String(task.project_id) === selectedFolder);
  }, [selectedFolder, tasks]);

  const selectedProject = projects.find((project) => String(project.id) === selectedFolder);
  const counts = statuses.map((status) => ({
    status,
    count: visibleTasks.filter((task) => getTaskStatus(task) === status).length
  }));
  const completedCount = counts.find((item) => item.status === 'Completado')?.count || 0;
  const completionPercent = visibleTasks.length ? Math.round(completedCount / visibleTasks.length * 100) : 0;

  const openTaskComposer = (task = null) => {
    setError('');
    setComposer('task');
    setEditingId(task?.id ?? null);
    setTaskForm(task ? {
      title: task.title,
      description: task.description || '',
      status: getTaskStatus(task),
      priority: task.priority || 'Media',
      due_date: task.due_date || '',
      project_id: task.project_id ? String(task.project_id) : ''
    } : {
      ...emptyTask,
      project_id: selectedProject ? String(selectedProject.id) : ''
    });
  };

  const closeComposer = () => {
    setComposer('');
    setEditingId(null);
    setTaskForm(emptyTask);
    setProjectForm(emptyProject);
    setError('');
  };

  const handleTaskSubmit = async (event) => {
    event.preventDefault();
    if (!taskForm.title.trim()) {
      setError('El título de la tarea es obligatorio.');
      return;
    }

    const payload = {
      ...taskForm,
      title: taskForm.title.trim(),
      project_id: taskForm.project_id ? Number(taskForm.project_id) : null,
      due_date: taskForm.due_date || null
    };

    try {
      if (editingId) {
        const updated = await tasksAPI.update(editingId, payload);
        setTasks((current) => current.map((task) => task.id === updated.id ? updated : task));
      } else {
        const created = await tasksAPI.create(payload);
        setTasks((current) => [created, ...current]);
        setSelectedFolder(payload.project_id ? String(payload.project_id) : 'unassigned');
      }
      closeComposer();
    } catch (apiError) {
      setError(apiError.message);
    }
  };

  const handleProjectSubmit = async (event) => {
    event.preventDefault();
    if (!projectForm.name.trim()) {
      setError('El nombre del proyecto es obligatorio.');
      return;
    }

    try {
      const created = await projectsAPI.create({ ...projectForm, name: projectForm.name.trim() });
      setProjects((current) => [created, ...current]);
      setSelectedFolder(String(created.id));
      closeComposer();
    } catch (apiError) {
      setError(apiError.message);
    }
  };

  const updateStatus = async (task, status) => {
    const previousStatus = getTaskStatus(task);
    setError('');
    setUpdatingTaskId(task.id);
    setTasks((current) => current.map((item) => item.id === task.id
      ? { ...item, status, completed: status === 'Completado' ? 1 : 0 }
      : item));

    try {
      const updated = await tasksAPI.update(task.id, { status });
      if (getTaskStatus(updated) !== status) {
        throw new Error('El servidor no guardó el nuevo estado. Reinicia el backend e inténtalo de nuevo.');
      }
      setTasks((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch (apiError) {
      setTasks((current) => current.map((item) => item.id === task.id
        ? { ...item, status: previousStatus, completed: previousStatus === 'Completado' ? 1 : 0 }
        : item));
      setError(apiError.message);
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const deleteTask = async (task) => {
    if (!window.confirm(`¿Eliminar “${task.title}” y sus anotaciones?`)) return;
    try {
      await tasksAPI.remove(task.id);
      setTasks((current) => current.filter((item) => item.id !== task.id));
      if (expandedNotes === task.id) setExpandedNotes(null);
    } catch (apiError) {
      setError(apiError.message);
    }
  };

  const deleteProject = async (project) => {
    if (!window.confirm(`¿Eliminar el proyecto “${project.name}”? Las tareas se conservarán sin carpeta.`)) return;
    try {
      await projectsAPI.remove(project.id);
      setProjects((current) => current.filter((item) => item.id !== project.id));
      setTasks((current) => current.map((task) => task.project_id === project.id ? { ...task, project_id: null } : task));
      if (selectedFolder === String(project.id)) setSelectedFolder('all');
    } catch (apiError) {
      setError(apiError.message);
    }
  };

  const toggleNotes = async (task) => {
    if (expandedNotes === task.id) {
      setExpandedNotes(null);
      setNoteDraft('');
      return;
    }
    setExpandedNotes(task.id);
    setNoteDraft('');
    try {
      const notes = await tasksAPI.listNotes(task.id);
      setNotesByTask((current) => ({ ...current, [task.id]: notes }));
    } catch (apiError) {
      setError(apiError.message);
    }
  };

  const addNote = async (event, task) => {
    event.preventDefault();
    if (!noteDraft.trim()) return;
    try {
      const note = await tasksAPI.addNote(task.id, noteDraft.trim());
      setNotesByTask((current) => ({
        ...current,
        [task.id]: [note, ...(current[task.id] || [])]
      }));
      setNoteDraft('');
    } catch (apiError) {
      setError(apiError.message);
    }
  };

  return (
    <div className="workspace-shell">
      <aside className="sidebar">
        <a className="brand" href="/" aria-label="Taskflow, inicio">
          <span className="brand-mark">t</span>
          <span>taskflow</span>
        </a>

        <button className="sidebar-create" type="button" onClick={() => openTaskComposer()}>
          <span aria-hidden="true">+</span> Nueva tarea
        </button>

        <div className="sidebar-section">
          <p className="sidebar-label">Espacio de trabajo</p>
          <button className={`nav-item ${selectedFolder === 'all' ? 'active' : ''}`} type="button" onClick={() => setSelectedFolder('all')}>
            <span className="nav-icon overview-icon" aria-hidden="true">◫</span>
            <span>Todas las tareas</span>
            <span className="nav-count">{tasks.length}</span>
          </button>
          <button className={`nav-item ${selectedFolder === 'unassigned' ? 'active' : ''}`} type="button" onClick={() => setSelectedFolder('unassigned')}>
            <span className="nav-icon unfiled-icon" aria-hidden="true">○</span>
            <span>Sin proyecto</span>
            <span className="nav-count">{tasks.filter((task) => !task.project_id).length}</span>
          </button>
        </div>

        <div className="sidebar-section project-section">
          <div className="sidebar-heading-row">
            <p className="sidebar-label">Proyectos</p>
            <button className="icon-button sidebar-add" type="button" title="Crear proyecto" aria-label="Crear proyecto" onClick={() => { setComposer('project'); setError(''); }}>
              +
            </button>
          </div>
          {projects.length === 0 ? (
            <p className="sidebar-empty">Tus carpetas aparecerán aquí.</p>
          ) : projects.map((project) => (
            <div className={`project-nav ${selectedFolder === String(project.id) ? 'active' : ''}`} key={project.id}>
              <button className="project-select" type="button" onClick={() => setSelectedFolder(String(project.id))}>
                <span className="folder-icon" aria-hidden="true">▰</span>
                <span className="project-nav-name">{project.name}</span>
                <span className="nav-count">{tasks.filter((task) => task.project_id === project.id).length}</span>
              </button>
              <button className="project-remove" type="button" title={`Eliminar ${project.name}`} aria-label={`Eliminar ${project.name}`} onClick={() => deleteProject(project)}>×</button>
            </div>
          ))}
        </div>

        <div className="sidebar-footer">
          <span className="avatar">TF</span>
          <span className="account-name">Mi cuenta</span>
          <button className="logout-icon" type="button" title="Cerrar sesión" aria-label="Cerrar sesión" onClick={onLogout}>↗</button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <span className="breadcrumb">Mi espacio <span>/</span> {selectedProject?.name || (selectedFolder === 'unassigned' ? 'Sin proyecto' : 'Todas las tareas')}</span>
          <button className="top-logout" type="button" onClick={onLogout}>Cerrar sesión <span aria-hidden="true">↗</span></button>
        </header>

        <div className="content-area">
          <section className="page-heading">
            <div>
              <p className="eyebrow">{selectedProject ? 'Proyecto' : 'Tu tablero de trabajo'}</p>
              <h1>{selectedProject?.name || (selectedFolder === 'unassigned' ? 'Sin proyecto' : 'Todas las tareas')}</h1>
              <p className="page-description">
                {selectedProject?.description || 'Organiza prioridades, fechas y avances en un solo lugar.'}
              </p>
            </div>
            <div className="heading-actions">
              <button className="secondary-btn" type="button" onClick={() => { setComposer('project'); setError(''); }}>
                <span aria-hidden="true">▰</span> Nuevo proyecto
              </button>
              <button className="primary-btn" type="button" onClick={() => openTaskComposer()}>
                <span aria-hidden="true">+</span> Nueva tarea
              </button>
            </div>
          </section>

          <section className="summary-strip" aria-label="Resumen de tareas">
            <div className="summary-total">
              <span className="summary-number">{visibleTasks.length}</span>
              <span className="summary-caption">tareas en esta vista</span>
            </div>
            {counts.map(({ status, count }) => (
              <div className="summary-stat" key={status}>
                <span className={`status-dot status-${status.toLowerCase().replace(' ', '-')}`} />
                <span>{status}</span>
                <strong>{count}</strong>
              </div>
            ))}
            <div className="completion-stat">
              <span>Completadas</span>
              <div className="progress-track" role="progressbar" aria-label="Progreso de tareas completadas" aria-valuemin="0" aria-valuemax={visibleTasks.length} aria-valuenow={completedCount}>
                <span style={{ width: `${completionPercent}%` }} />
              </div>
              <strong>{completionPercent}%</strong>
              <small className="completion-count">{completedCount}/{visibleTasks.length}</small>
            </div>
          </section>

          {error && <p className="error-banner" role="alert">{error}</p>}

          {composer && (
            <section className="composer-panel">
              <div className="composer-heading">
                <div>
                  <p className="eyebrow">Crear en Taskflow</p>
                  <h2>{composer === 'task' ? (editingId ? 'Editar tarea' : 'Nueva tarea') : 'Nuevo proyecto'}</h2>
                </div>
                <button className="icon-button close-composer" type="button" title="Cerrar formulario" aria-label="Cerrar formulario" onClick={closeComposer}>×</button>
              </div>
              <div className="composer-tabs" role="tablist" aria-label="Tipo de elemento">
                <button className={composer === 'task' ? 'composer-tab active' : 'composer-tab'} type="button" role="tab" aria-selected={composer === 'task'} onClick={() => { setComposer('task'); setError(''); }}>Tarea</button>
                <button className={composer === 'project' ? 'composer-tab active' : 'composer-tab'} type="button" role="tab" aria-selected={composer === 'project'} onClick={() => { setComposer('project'); setError(''); }}>Proyecto</button>
              </div>

              {composer === 'task' ? (
                <form className="composer-form" onSubmit={handleTaskSubmit}>
                  <label className="field-wide">Título<input autoFocus value={taskForm.title} onChange={(event) => setTaskForm({ ...taskForm, title: event.target.value })} placeholder="Ej. Preparar propuesta trimestral" required /></label>
                  <label className="field-wide">Descripción<textarea value={taskForm.description} onChange={(event) => setTaskForm({ ...taskForm, description: event.target.value })} placeholder="Contexto y resultado esperado" rows="2" /></label>
                  <label>Proyecto<select value={taskForm.project_id} onChange={(event) => setTaskForm({ ...taskForm, project_id: event.target.value })}><option value="">Sin proyecto</option>{projects.map((project) => <option value={project.id} key={project.id}>{project.name}</option>)}</select></label>
                  <label>Estado<select value={taskForm.status} onChange={(event) => setTaskForm({ ...taskForm, status: event.target.value })}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label>
                  <label>Prioridad<select value={taskForm.priority} onChange={(event) => setTaskForm({ ...taskForm, priority: event.target.value })}><option>Baja</option><option>Media</option><option>Alta</option></select></label>
                  <label>Fecha límite<input type="date" value={taskForm.due_date} onChange={(event) => setTaskForm({ ...taskForm, due_date: event.target.value })} /></label>
                  <div className="form-actions field-wide"><button type="button" className="secondary-btn" onClick={closeComposer}>Cancelar</button><button type="submit" className="primary-btn">{editingId ? 'Guardar cambios' : 'Crear tarea'}</button></div>
                </form>
              ) : (
                <form className="composer-form project-form" onSubmit={handleProjectSubmit}>
                  <label className="field-wide">Nombre del proyecto<input autoFocus value={projectForm.name} onChange={(event) => setProjectForm({ ...projectForm, name: event.target.value })} placeholder="Ej. Lanzamiento de producto" required /></label>
                  <label className="field-wide">Descripción<textarea value={projectForm.description} onChange={(event) => setProjectForm({ ...projectForm, description: event.target.value })} placeholder="Objetivo o alcance del proyecto" rows="3" /></label>
                  <div className="form-actions field-wide"><button type="button" className="secondary-btn" onClick={closeComposer}>Cancelar</button><button type="submit" className="primary-btn">Crear proyecto</button></div>
                </form>
              )}
            </section>
          )}

          <section className="task-section">
            <div className="section-title-row">
              <div><h2>Lista de tareas</h2><span>{visibleTasks.length} elementos</span></div>
              <label className="sort-control">Orden
                <select aria-label="Orden de tareas" onChange={(event) => {
                  const sort = event.target.value;
                  setTasks((current) => [...current].sort((a, b) => sort === 'due' ? (a.due_date || '9999').localeCompare(b.due_date || '9999') : b.created_at.localeCompare(a.created_at)));
                }}><option value="recent">Más recientes</option><option value="due">Fecha límite</option></select>
              </label>
            </div>

            {loading ? <div className="empty-state">Cargando tu espacio...</div> : visibleTasks.length === 0 ? (
              <div className="empty-state">
                <span className="empty-mark" aria-hidden="true">＋</span>
                <h3>Aquí empieza el progreso</h3>
                <p>{selectedFolder === 'all' ? 'Crea una tarea o prepara una carpeta para un nuevo proyecto.' : 'Todavía no hay tareas en esta carpeta.'}</p>
                <div className="empty-actions"><button className="primary-btn" type="button" onClick={() => openTaskComposer()}>Crear tarea</button><button className="secondary-btn" type="button" onClick={() => { setComposer('project'); setError(''); }}>Crear proyecto</button></div>
              </div>
            ) : (
              <div className="task-table">
                <div className="task-table-head"><span>Tarea</span><span>Estado</span><span>Prioridad</span><span>Fecha límite</span><span aria-label="Acciones" /></div>
                {visibleTasks.map((task) => (
                  <article className="task-row-wrap" key={task.id}>
                    <div className="task-row">
                      <div className="task-main-cell">
                        <span className={`task-check ${getTaskStatus(task) === 'Completado' ? 'checked' : ''}`} aria-hidden="true">{getTaskStatus(task) === 'Completado' ? '✓' : ''}</span>
                        <div className="task-copy"><h3 className={getTaskStatus(task) === 'Completado' ? 'task-done' : ''}>{task.title}</h3><p>{task.description || 'Sin descripción'}{task.project_id && <span className="task-project-label">{projects.find((project) => project.id === task.project_id)?.name}</span>}</p></div>
                      </div>
                      <div className="task-status-cell"><span className={`status-pill status-${getTaskStatus(task).toLowerCase().replace(' ', '-')}`}><span className="status-dot" />{updatingTaskId === task.id ? 'Guardando...' : getTaskStatus(task)}</span><select aria-label={`Cambiar estado de ${task.title}`} value={getTaskStatus(task)} disabled={updatingTaskId === task.id} onChange={(event) => updateStatus(task, event.target.value)}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></div>
                      <span className={`priority-label priority-${(task.priority || 'Media').toLowerCase()}`}><span />{task.priority || 'Media'}</span>
                      <span className={`due-date ${task.due_date && task.due_date < new Date().toISOString().slice(0, 10) && task.status !== 'Completado' ? 'overdue' : ''}`}>{task.due_date ? formatDate(task.due_date) : 'Sin fecha'}</span>
                      <div className="row-actions">
                        <button type="button" title="Anotaciones" aria-label={`Anotaciones de ${task.title}`} className={expandedNotes === task.id ? 'row-icon active' : 'row-icon'} onClick={() => toggleNotes(task)}>☷</button>
                        <button type="button" title="Editar" aria-label={`Editar ${task.title}`} className="row-icon" onClick={() => openTaskComposer(task)}>✎</button>
                        <button type="button" title="Eliminar" aria-label={`Eliminar ${task.title}`} className="row-icon delete-icon" onClick={() => deleteTask(task)}>×</button>
                      </div>
                    </div>
                    {expandedNotes === task.id && (
                      <div className="notes-panel">
                        <div className="notes-heading"><div><p className="eyebrow">Seguimiento</p><h4>Anotaciones</h4></div><span>{(notesByTask[task.id] || []).length} registros</span></div>
                        <form className="note-form" onSubmit={(event) => addNote(event, task)}><textarea value={noteDraft} onChange={(event) => setNoteDraft(event.target.value)} placeholder="Registra un avance, incidencia o aclaración..." rows="2" /><button className="primary-btn" type="submit" disabled={!noteDraft.trim()}>Añadir nota</button></form>
                        {(notesByTask[task.id] || []).length === 0 ? <p className="notes-empty">Todavía no hay anotaciones para esta tarea.</p> : <ol className="notes-list">{notesByTask[task.id].map((note) => <li key={note.id}><span className="note-marker" /><div><p>{note.body}</p><time>{new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(`${note.created_at.replace(' ', 'T')}Z`))}</time></div></li>)}</ol>}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
          <footer className="workspace-footer"><span>Taskflow</span><span>Un paso a la vez, con claridad.</span></footer>
        </div>
      </main>
    </div>
  );
}