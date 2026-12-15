// Where the backend lives. Set VITE_API_URL (for example https://your-domain/api) when building.
export const API_ORIGIN = new URL(import.meta.env.VITE_API_URL || 'http://localhost:6100/api', window.location.href).origin;
