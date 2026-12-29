import axios from 'axios';

const api = axios.create({ baseURL: (import.meta.env.VITE_API_URL || '') + '/api' });

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

api.interceptors.request.use((cfg) => {
  const token = localStorage.getItem('rg_token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

// The backend wraps everything as { success, message, data }. Callers just read res.data.
api.interceptors.response.use(
  (res) => {
    if (res.data && typeof res.data === 'object' && 'success' in res.data) {
      res.message = res.data.message;
      res.data = res.data.data;
    }
    return res;
  },
  (err) => {
    if (err.response?.status === 401 && localStorage.getItem('rg_token')) onUnauthorized();
    return Promise.reject(err);
  }
);

export const errMsg = (e) =>
  e.response?.data?.message || (e.request ? 'Cannot reach the server. Is the backend running?' : e.message) || 'Something went wrong';

export default api;
