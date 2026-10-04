# Taskflow

Interfaz React para organizar proyectos como carpetas y gestionar las tareas, prioridades, fechas límite, estados y anotaciones de cada usuario.

## Requisitos

- Node.js 20 o superior
- API Taskflow iniciada en `http://localhost:4000`

## Ejecución

```bash
npm install
npm run dev
```

Vite inicia la aplicación en `http://localhost:3000`.

## Flujo principal

- Crea un proyecto para agrupar tareas o crea una tarea independiente.
- Cada tarea conserva su estado (Pendiente, En proceso o Completado), prioridad y fecha límite.
- Añade anotaciones cronológicas para registrar avances, incidencias y aclaraciones.

Los datos se guardan en el backend y las rutas privadas requieren iniciar sesión.