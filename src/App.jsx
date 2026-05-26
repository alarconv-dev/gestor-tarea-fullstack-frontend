import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AuthPage from './pages/AuthPage';
import TasksPage from './pages/TasksPage';

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('task_token'));

  useEffect(() => {
    const syncToken = () => setToken(localStorage.getItem('task_token'));

    window.addEventListener('storage', syncToken);
    return () => window.removeEventListener('storage', syncToken);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('task_token');
    setToken(null);
  };

  return (
    <div className="app-shell">
      <Routes>
        <Route
          path="/"
          element={token ? <TasksPage token={token} onLogout={handleLogout} /> : <Navigate to="/auth" replace />}
        />
        <Route
          path="/auth"
          element={!token ? <AuthPage onLogin={setToken} /> : <Navigate to="/" replace />}
        />
      </Routes>
    </div>
  );
}

export default App;
