// Attaches the login token to every request to our API. The backend rejects requests without it,
// and most screens call fetch/axios directly instead of the `api` instance in utils/api.js.
import axios from "axios";

const { VITE_API_URL, VITE_API_BASE_URL } = import.meta.env;
const API_ORIGINS = [VITE_API_URL, VITE_API_BASE_URL, import.meta.env.DEV && "http://localhost:6100"]
  .filter(Boolean)
  .map((u) => new URL(u, window.location.href).origin);

const isApi = (url) => {
  const u = new URL(url, window.location.href);
  return API_ORIGINS.includes(u.origin) && (u.pathname.startsWith("/api/") || u.pathname.startsWith("/uploads/"));
};

const expired = (url) => {
  if (url.includes("/api/auth/") || !localStorage.getItem("token")) return;
  localStorage.removeItem("token");
  window.location.href = "/login";
};

const nativeFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  let request = new Request(input, init);
  const token = localStorage.getItem("token");
  if (!isApi(request.url)) return nativeFetch(request);
  request = new Request(request, { credentials: "include" }); // lets the file cookie be stored and sent
  if (token && !request.headers.has("Authorization")) request.headers.set("Authorization", `Bearer ${token}`);
  const response = await nativeFetch(request);
  if (response.status === 401) expired(request.url);
  return response;
};

// Default axios instance only; `api` in utils/api.js has its own interceptors.
axios.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (isApi(axios.getUri(config))) config.withCredentials = true;
  if (token && isApi(axios.getUri(config)) && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
axios.interceptors.response.use(undefined, (error) => {
  if (error.response?.status === 401 && isApi(axios.getUri(error.config))) expired(axios.getUri(error.config));
  return Promise.reject(error);
});
