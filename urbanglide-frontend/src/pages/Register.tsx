import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import AuthBackdrop from '@/components/auth/AuthBackdrop';
import axios from 'axios';
import { authService } from '@/services/auth.service';
import { FiZap, FiEye, FiEyeOff, FiUserPlus, FiAlertCircle, FiCheckCircle } from 'react-icons/fi';
import toast from 'react-hot-toast';

const Register: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    username: '',
    password: '',
    confirmPassword: '',
    role: (location.state?.role as 'USER' | 'DRIVER') ?? 'USER',
  });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setError('');
  };

  const validate = () => {
    if (!form.fullName.trim()) return 'Full name is required';
    if (!form.email.trim()) return 'Email is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return 'Enter a valid email address';
    if (!form.phone.trim()) return 'Mobile number is required';
    if (!/^\+?[0-9\s()-]{8,16}$/.test(form.phone.trim())) return 'Enter a valid mobile number';
    if (!form.username.trim()) return 'Username is required';
    if (form.username.length < 3) return 'Username must be at least 3 characters';
    if (!form.password) return 'Password is required';
    if (form.password.length < 4) return 'Password must be at least 4 characters';
    if (form.password !== form.confirmPassword) return 'Passwords do not match';
    return '';
  };

  const getRegistrationError = (err: unknown): string => {
    if (!axios.isAxiosError(err)) {
      return err instanceof Error ? err.message : 'Registration failed. Please try again.';
    }

    if (!err.response) {
      return 'Could not reach the UrbanGlide API. Check that the API gateway is running and that this frontend origin is allowed.';
    }

    if (err.response.status === 502) {
      return 'The UrbanGlide backend is unavailable. Start Eureka Server, Auth Service, and API Gateway, then try again.';
    }

    const response = err.response.data;
    if (err.response.status === 409) {
      return 'That username, email, or mobile number is already registered. Try signing in instead.';
    }
    if (response && typeof response === 'object') {
      if ('message' in response && typeof response.message === 'string') return response.message;
      if ('error' in response && typeof response.error === 'string') {
        return response.error;
      }
    }
    if (typeof response === 'string' && response.trim()) return response;
    return `Registration failed (HTTP ${err.response.status}). Please try again.`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validate();
    if (validationError) { setError(validationError); return; }
    setLoading(true);
    setError('');
    try {
      await authService.register({
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        username: form.username.trim(),
        password: form.password,
        role: form.role,
      });
      setSuccess(true);
      toast.success('Account created! Please sign in.');
      setTimeout(() => navigate('/login'), 1500);
    } catch (err: unknown) {
      setError(getRegistrationError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--bg-primary)' }}>
      <AuthBackdrop />

      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
        className="relative z-10 w-full max-w-md">
        <div className="flex items-center justify-center gap-2 mb-8">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, #00d4ff, #7c3aed)' }}>
              <FiZap className="w-5 h-5 text-white" />
            </div>
            <span className="text-2xl font-bold" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
              Urban<span className="text-gradient-cyan">Glide</span>
            </span>
          </Link>
        </div>

        <div className="glass rounded-3xl p-8">
          <h2 className="text-2xl font-bold mb-1 text-center" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>Create account</h2>
          <p className="text-sm text-center mb-8" style={{ color: 'var(--text-secondary)' }}>Join UrbanGlide Mobility today</p>

          {error && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="flex items-center gap-2 mb-6 p-4 rounded-xl text-sm"
              style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444' }}>
              <FiAlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </motion.div>
          )}

          {success && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="flex items-center gap-2 mb-6 p-4 rounded-xl text-sm"
              style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', color: '#10b981' }}>
              <FiCheckCircle className="w-4 h-4 flex-shrink-0" />
              Account created! Redirecting to login...
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>FULL NAME</label>
              <input id="register-full-name" type="text" name="fullName" autoComplete="name"
                placeholder="Enter your full name" value={form.fullName} onChange={handleChange}
                className="input-field" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>EMAIL ADDRESS</label>
              <input id="register-email" type="email" name="email" autoComplete="email"
                placeholder="you@example.com" value={form.email} onChange={handleChange}
                className="input-field" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>MOBILE NUMBER</label>
              <input id="register-phone" type="tel" name="phone" autoComplete="tel"
                placeholder="+91 98765 43210" value={form.phone} onChange={handleChange}
                className="input-field" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>USERNAME</label>
              <input id="register-username" type="text" name="username" autoComplete="username"
                placeholder="Choose a username" value={form.username} onChange={handleChange}
                className="input-field" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>ROLE</label>
              <select id="register-role" name="role" value={form.role} onChange={handleChange}
                className="input-field">
                <option value="USER">User (Rider)</option>
                <option value="DRIVER">Driver</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>PASSWORD</label>
              <div className="relative">
                <input id="register-password" type={showPass ? 'text' : 'password'} name="password"
                  autoComplete="new-password" placeholder="Create a password"
                  value={form.password} onChange={handleChange} className="input-field pr-12" />
                <button type="button" onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded"
                  style={{ color: 'var(--text-muted)' }}>
                  {showPass ? <FiEyeOff className="w-4 h-4" /> : <FiEye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>CONFIRM PASSWORD</label>
              <input id="register-confirm-password" type="password" name="confirmPassword"
                autoComplete="new-password" placeholder="Confirm your password"
                value={form.confirmPassword} onChange={handleChange} className="input-field" />
            </div>

            <button type="submit" id="register-submit" disabled={loading || success}
              className="btn-primary w-full py-3 mt-2" style={{ opacity: loading ? 0.7 : 1 }}>
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  Creating account...
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <FiUserPlus className="w-4 h-4" />
                  Create Account
                </span>
              )}
            </button>
          </form>

          <p className="text-sm text-center mt-6" style={{ color: 'var(--text-secondary)' }}>
            Already have an account?{' '}
            <Link to="/login" className="font-semibold" style={{ color: '#00d4ff' }}>Sign in</Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
};

export default Register;
