const API_BASE =
  import.meta.env.MODE === 'development'
    ? 'http://localhost:5000'
    : 'http://99.99.99.124:5000';

export default API_BASE;
