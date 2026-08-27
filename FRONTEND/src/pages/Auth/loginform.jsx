import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';
import toast from 'react-hot-toast';
import { Eye, EyeOff } from 'lucide-react';
import WhiteLogo from '../../assets/LOGOS/nyslogo_half_login.png';
import bgImage from '../../assets/IMAGES/iotbg-login-img.jpg';

function Loginform() {
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();

    if (!username.trim() || !password.trim()) {
      setError('Username and password required');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await API.post('/auth/login', {
        username: username.trim(),
        password: password.trim(),
      });

      console.log(res.data); // debug

      const { token, user } = res.data;

      if (!token) {
        throw new Error('No token received');
      }

      localStorage.setItem('authToken', token);
      localStorage.setItem(
        'token_expiry',
        Date.now() + 24 * 60 * 60 * 1000
      );
      localStorage.setItem('userRole', user.role);
      localStorage.setItem('username', user.username);

      // ✅ ADD THIS
      localStorage.setItem('permissions', JSON.stringify(user.permissions || []));

      toast.success('Login successful');

      navigate('/Overview', { replace: true });

    } catch (err) {
      const message =
        err.response?.data?.error || 'Invalid username or password';

      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="h-screen w-full flex items-center justify-center bg-cover bg-center relative"
      style={{
        backgroundImage: `url(${bgImage})`,
      }}
    >
      {/* DARK OVERLAY */}
      <div className="absolute inset-0 bg-black/60"></div>

      {/* CENTER FORM */}
      <form
        onSubmit={handleLogin}
        className="relative z-10 w-full max-w-md mx-4 p-8 rounded-2xl
               bg-white/10 backdrop-blur-xl
               border border-white/20
               shadow-[0_8px_32px_rgba(0,0,0,0.5)]"
      >
        {/* LOGO + TITLE */}
        <div className="mb-8 text-center">
          <img src={WhiteLogo} alt="Logo" className="h-[60px] mx-auto mb-3" />

          <h1 className="font-semibold text-[18px] text-white leading-snug">
            Temperature & Humidity Alarm <br />
            Monitoring System
          </h1>
        </div>

        {/* INPUTS */}
        <div className="space-y-5">

          {/* Username */}
          <div>
            <label className="text-white/80 text-sm mb-2 block">
              Username
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={e => setUsername(e.target.value)}
              className="w-full px-4 py-3 rounded-lg
                     bg-white/20 text-white placeholder-gray-300
                     border border-white/30
                     backdrop-blur-md
                     focus:outline-none focus:ring-2 focus:ring-white/40"
              placeholder="Enter username"
            />
          </div>

          {/* Password */}
          <div>
            <label className="text-white/80 text-sm mb-2 block">
              Password
            </label>

            <div className="relative">
              <input
                type={show ? 'text' : 'password'}
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-lg
                       bg-white/20 text-white placeholder-gray-300
                       border border-white/30
                       backdrop-blur-md
                       focus:outline-none focus:ring-2 focus:ring-white/40"
                placeholder="Enter password"
              />

              <button
                type="button"
                onClick={() => setShow(!show)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white"
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {/* ERROR */}
          {error && (
            <p className="text-red-400 text-sm text-center">{error}</p>
          )}
        </div>

        {/* BUTTON */}
        <button
          type="submit"
          disabled={loading}
          className={`w-full mt-8 py-3 rounded-lg font-semibold transition ${loading
            ? 'bg-gray-400'
            : 'bg-[#F2BA00] hover:bg-yellow-500 text-black'
            }`}
        >
          {loading ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}

export default Loginform;
