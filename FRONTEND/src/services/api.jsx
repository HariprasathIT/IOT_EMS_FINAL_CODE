import axios from 'axios';
import API_BASE from '../config';

const API = axios.create({
  baseURL: `${API_BASE}/api`,
});

/*
========================================
REQUEST INTERCEPTOR
Attach JWT Token Automatically
========================================
*/
API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('authToken');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

/*
========================================
RESPONSE INTERCEPTOR
Auto logout if token invalid/expired
========================================
*/
API.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('authToken');
      localStorage.removeItem('token_expiry');
      localStorage.removeItem('userRole');
      localStorage.removeItem('username');

      window.location.href = '/login';
    }

    return Promise.reject(error);
  }
);

export default API;
