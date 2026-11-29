import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import AuthBackdrop from '@/components/auth/AuthBackdrop';
import { useAuth } from '@/context/useAuth';
import { authService } from '@/services/auth.service';
import { FiZap, FiEye, FiEyeOff, FiLogIn, FiAlertCircle, FiCheckCircle } from 'react-icons/fi';
import toast from 'react-hot-toast';

function getAuthErrorMessage(error: unknown, fallback: string): string {
  if (typeof error !== 'object' || error === null) return fallback;

  if ('response' in error && typeof error.response === 'object' && error.response !== null && 'data' in error.response) {
    const data = error.response.data;
    if (typeof data === 'object' && data !== null) {
      if ('detail' in data && typeof data.detail === 'string') return data.detail;
      if ('message' in data && typeof data.message === 'string') return data.message;
    }
  }

  return 'message' in error && typeof error.message === 'string' ? error.message : fallback;
}

const Login: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ identity: '', password: '', otp: '' });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [pendingIdentity, setPendingIdentity] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!otpSent) {
      if (!form.identity.trim() || !form.password.trim()) {
        setError('Please enter your Gmail or mobile number and password.');
        return;
      }

      setLoading(true);
      setError('');
      try {
        const challenge = await authService.requestLoginOtp({ username: form.identity.trim(), password: form.password });
        setChallengeId(challenge.challengeId);
        setPendingIdentity(form.identity.trim());
        setOtpSent(true);
        toast.success(challenge.message);
      } catch (err: unknown) {
        setError(getAuthErrorMessage(err, 'Login failed. Please try again.'));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!form.otp.trim()) {
      setError('Please enter the 6-digit OTP sent to your registered email address.');
      return;
    }

    if (form.otp.trim().length !== 6) {
      setError('OTP must be a 6-digit code.');
      return;
    }

    if (!challengeId || !pendingIdentity) {
      setError('Your login session expired. Please try again.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await authService.verifyLoginOtp(challengeId, form.otp.trim());
      const userInfo = await authService.getUserByIdentity(pendingIdentity, res.token);
      const authenticatedUser = { id: userInfo.id, username: userInfo.username, role: userInfo.role };
      login(res.token, authenticatedUser);
      toast.success('Welcome back, ' + authenticatedUser.username + '!');
      const from = location.state?.from;
      navigate(
        from?.pathname
          ? { pathname: from.pathname, search: from.search, hash: from.hash }
          : '/dashboard',
        { replace: true, state: from?.state },
      );
    } catch (err: unknown) {
      setError(getAuthErrorMessage(err, 'OTP verification failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!challengeId) {
      setError('Your verification session expired. Please sign in again.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await authService.resendLoginOtp(challengeId);
      setForm(prev => ({ ...prev, otp: '' }));
      toast.success('A new verification code was sent to your registered email.');
    } catch (err: unknown) {
      setError(getAuthErrorMessage(err, 'Could not resend the verification code.'));
    } finally {
      setLoading(false);
    }
  };

  const handleBackToLogin = () => {
    setOtpSent(false);
    setChallengeId(null);
    setPendingIdentity(null);
    setForm(prev => ({ ...prev, password: '', otp: '' }));
    setError('');
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--bg-primary)' }}>
      <AuthBackdrop />

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 w-full max-w-md"
      >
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
          <h2 className="text-2xl font-bold mb-1 text-center" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
            {otpSent ? 'Verify OTP' : 'Welcome back'}
          </h2>
          <p className="text-sm text-center mb-8" style={{ color: 'var(--text-secondary)' }}>
            {otpSent ? 'Enter the 6-digit code sent to your registered email. The code expires in 5 minutes.' : 'Sign in to your UrbanGlide account'}
          </p>

          {error && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="flex items-center gap-2 mb-6 p-4 rounded-xl text-sm"
              style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444' }}>
              <FiAlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {!otpSent ? (
              <>
                <div>
                  <label className="block text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>GMAIL OR MOBILE NUMBER</label>
                  <input
                    id="login-identity"
                    type="text"
                    name="identity"
                    autoComplete="username"
                    placeholder="Enter your Gmail or mobile number"
                    value={form.identity}
                    onChange={handleChange}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>PASSWORD</label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPass ? 'text' : 'password'}
                      name="password"
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={form.password}
                      onChange={handleChange}
                      className="input-field pr-12"
                    />
                    <button type="button" onClick={() => setShowPass(!showPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded"
                      style={{ color: 'var(--text-muted)' }}>
                      {showPass ? <FiEyeOff className="w-4 h-4" /> : <FiEye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div>
                <label className="block text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>OTP VERIFICATION</label>
                <input
                  id="login-otp"
                  type="text"
                  name="otp"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="one-time-code"
                  placeholder="Enter 6-digit OTP"
                  value={form.otp}
                  onChange={handleChange}
                  className="input-field text-center tracking-[0.5em]"
                />
              </div>
            )}

            <button type="submit" id="login-submit" disabled={loading}
              className="btn-primary w-full py-3 mt-2" style={{ opacity: loading ? 0.7 : 1 }}>
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  {otpSent ? 'Verifying OTP...' : 'Signing in...'}
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  {otpSent ? <FiCheckCircle className="w-4 h-4" /> : <FiLogIn className="w-4 h-4" />}
                  {otpSent ? 'Verify OTP' : 'Sign In'}
                </span>
              )}
            </button>
          </form>

          {otpSent && (
            <div className="mt-4 flex items-center justify-between gap-4">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleResendOtp()}
                className="text-sm font-medium disabled:opacity-50"
                style={{ color: '#00d4ff' }}
              >
                Resend OTP
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleBackToLogin}
                className="text-sm disabled:opacity-50"
                style={{ color: 'var(--text-secondary)' }}
              >
                Back to sign in
              </button>
            </div>
          )}

          {!otpSent && (
            <p className="text-sm text-center mt-6" style={{ color: 'var(--text-secondary)' }}>
              Don&apos;t have an account?{' '}
              <Link to="/register" className="font-semibold" style={{ color: '#00d4ff' }}>Create one</Link>
            </p>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default Login;
