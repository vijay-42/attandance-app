import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Shield, AlertCircle, Loader2, Mail, User, Eye, EyeOff } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { adminLogin, adminRegister } from '../services/api';

export default function AdminLogin() {
  const [tab, setTab] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAdmin();
  const navigate = useNavigate();

  const resetForm = () => {
    setName('');
    setEmail('');
    setPassword('');
    setError('');
  };

  const switchTab = (t) => {
    setTab(t);
    resetForm();
  };

  const getErrorMsg = (err, fallback) => {
    console.error('Auth error:', err);
    if (err.response?.data?.error) return err.response.data.error;
    if (err.response?.status === 401) return 'Wrong email or password';
    if (err.response?.status === 409) return 'This email is already registered. Sign in instead.';
    if (err.response?.status) return `Server error (${err.response.status})`;
    if (err.code === 'ERR_NETWORK' || err.message?.toLowerCase().includes('network')) {
      return 'Cannot reach backend. Is the server running on port 5001?';
    }
    return err.message || fallback;
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please fill in all fields');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await adminLogin(email.trim().toLowerCase(), password);
      login(data.token, data.admin);
      navigate('/');
    } catch (err) {
      setError(getErrorMsg(err, 'Login failed'));
    }
    setLoading(false);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !password) {
      setError('Please fill in all fields');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await adminRegister(name.trim(), email.trim().toLowerCase(), password);
      login(data.token, data.admin);
      navigate('/');
    } catch (err) {
      setError(getErrorMsg(err, 'Registration failed'));
    }
    setLoading(false);
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <img src="/logo.png" alt="RRH" className="w-20 h-20 rounded-2xl object-cover shadow-lg shadow-purple-500/20 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white tracking-wide">RRH ATTENDANCE</h1>
          <p className="text-gray-400 text-sm mt-2">
            {tab === 'login' ? 'Sign in to manage the system' : 'Create a new admin account'}
          </p>
        </div>

        {/* Tabs */}
        <div className="flex mb-6 bg-white/5 rounded-xl p-1 border border-white/10">
          <button
            onClick={() => switchTab('login')}
            className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-all ${
              tab === 'login'
                ? 'bg-white/10 text-white shadow-sm'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            onClick={() => switchTab('register')}
            className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-all ${
              tab === 'register'
                ? 'bg-white/10 text-white shadow-sm'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Register
          </button>
        </div>

        {/* Form */}
        <form onSubmit={tab === 'login' ? handleLogin : handleRegister}>
          <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6 space-y-4">
            {/* Name - Register only */}
            {tab === 'register' && (
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                <input
                  type="text"
                  placeholder="Full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus={tab === 'register'}
                  className="w-full pl-11 pr-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-blue-400/50 focus:ring-1 focus:ring-blue-400/50 transition-all"
                />
              </div>
            )}

            {/* Email */}
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
              <input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus={tab === 'login'}
                className="w-full pl-11 pr-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-blue-400/50 focus:ring-1 focus:ring-blue-400/50 transition-all"
              />
            </div>

            {/* Password */}
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder={tab === 'register' ? 'Password (min 6 chars)' : 'Password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-11 pr-12 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-blue-400/50 focus:ring-1 focus:ring-blue-400/50 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition-colors"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 px-4 py-3.5 bg-gradient-to-r from-blue-500 to-purple-500 text-white font-medium rounded-xl hover:scale-[1.02] transition-all duration-200 disabled:opacity-50 disabled:hover:scale-100"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : tab === 'login' ? (
                <Lock className="w-5 h-5" />
              ) : (
                <Shield className="w-5 h-5" />
              )}
              {loading
                ? tab === 'login' ? 'Signing in...' : 'Creating account...'
                : tab === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </div>
        </form>

        <p className="text-center text-gray-600 text-xs mt-6">
          {tab === 'login'
            ? "Don't have an account? Click Register above."
            : 'Already have an account? Click Sign In above.'}
        </p>
      </div>
    </div>
  );
}
