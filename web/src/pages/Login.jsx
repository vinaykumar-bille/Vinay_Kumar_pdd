import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { Stethoscope, Key, Mail, ShieldAlert, ArrowLeft, CheckCircle } from 'lucide-react';

export const Login = () => {
  const [role, setRole] = useState('patient');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [mode, setMode] = useState('login'); // 'login' | 'forgot' | 'reset'
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const { login, isDemoModeEnabled } = useAuth();
  const navigate = useNavigate();

  const devDemoAccounts = {
    patient: { name: 'Vinay Kumar (Patient)', email: 'vinay@gmail.com' },
    doctor: { name: 'Dr. Amit Verma (Cardiology)', email: 'amit.verma@saveethamedicalcollege.com' },
    receptionist: { name: 'Front Desk Staff', email: 'reception@saveethahospital.com' },
    admin: { name: 'Administrator', email: 'admin@gmail.com' },
  };

  const handleLogin = async (e, devEmail = null, devPassword = null) => {
    if (e) e.preventDefault();
    setLocalError('');

    const loginEmail = (devEmail || email).trim();
    const loginPassword = devPassword || password;

    if (!loginEmail || !loginPassword) {
      setLocalError('Please enter both your email address and password.');
      return;
    }

    setLoading(true);
    try {
      const user = await login(loginEmail, role, loginPassword);
      const userRole = (user.role || role).toUpperCase();

      if (userRole === 'PATIENT') navigate('/patient-dashboard');
      else if (userRole === 'DOCTOR') navigate('/doctor-dashboard');
      else if (userRole === 'RECEPTIONIST') navigate('/receptionist-dashboard');
      else if (userRole === 'ADMIN') navigate('/admin-dashboard');
      else navigate('/');
    } catch (err) {
      setLocalError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setLocalError('');
    setStatusMessage('');
    if (!email.trim()) {
      setLocalError('Please enter your email address.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.auth.forgotPassword(email.trim());
      const deliveryNote = res.deliveryStatus === 'SMTP_NOT_CONFIGURED'
        ? ' Note: Outbound SMTP is not configured in this environment, so email delivery is disabled.'
        : '';
      setStatusMessage(`${res.message}${deliveryNote}`);
    } catch (err) {
      setLocalError(err?.response?.data?.error || err.message || 'Unable to process password reset request.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setLocalError('');
    setStatusMessage('');
    if (!email.trim() || !resetToken.trim() || newPassword.length < 8) {
      setLocalError('Email, reset token, and a new password (minimum 8 characters) are required.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.auth.resetPassword(email.trim(), resetToken.trim(), newPassword);
      setStatusMessage(res.message || 'Password updated. You can now sign in.');
      setResetToken('');
      setNewPassword('');
      setMode('login');
    } catch (err) {
      setLocalError(err?.response?.data?.error || err.message || 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7F9] flex flex-col justify-center items-center px-4 py-12">
      <Link
        to="/"
        className="self-start sm:self-auto sm:absolute top-8 left-8 mb-4 sm:mb-0 flex items-center gap-2 text-[#202B36] hover:text-[#087F8C] font-semibold text-sm transition"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Home
      </Link>

      <div className="w-full max-w-md bg-white border border-slate-200 shadow-sm rounded-lg p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 bg-[#15324F] text-white rounded-lg mx-auto flex items-center justify-center">
            <Stethoscope className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold text-[#15324F] tracking-tight">MediFlow AI</h2>
          <p className="text-slate-600 text-sm">Select your role and sign in securely</p>
        </div>

        <div className="grid grid-cols-4 gap-1 p-1 bg-[#F5F7F9] rounded-lg border border-slate-200">
          {['patient', 'doctor', 'receptionist', 'admin'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                setRole(r);
                setLocalError('');
              }}
              className={`py-2 rounded-md text-xs font-semibold uppercase tracking-wide transition ${
                role === r
                  ? 'bg-[#15324F] text-white'
                  : 'text-slate-600 hover:text-[#15324F]'
              }`}
            >
              {r === 'receptionist' ? 'Staff' : r}
            </button>
          ))}
        </div>

        {localError && (
          <div
            role="alert"
            className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2.5 text-xs text-red-700 font-medium"
          >
            <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600" />
            <span>{localError}</span>
          </div>
        )}

        {statusMessage && (
          <div
            role="status"
            className="p-3 bg-teal-50 border border-teal-200 rounded-lg flex items-start gap-2.5 text-xs text-[#15324F] font-medium"
          >
            <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-[#087F8C]" />
            <span>{statusMessage}</span>
          </div>
        )}

        {mode === 'login' && (
        <form onSubmit={(e) => handleLogin(e)} className="space-y-4 text-left">
          <div>
            <label htmlFor="login-email" className="block text-xs font-semibold text-[#202B36] uppercase tracking-wide mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#087F8C] focus:border-transparent text-sm text-[#202B36]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="login-password" className="block text-xs font-semibold text-[#202B36] uppercase tracking-wide">
                Password
              </label>
              <button
                type="button"
                onClick={() => {
                  setMode('forgot');
                  setLocalError('');
                  setStatusMessage('');
                }}
                className="text-xs font-semibold text-[#087F8C] hover:underline"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <Key className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#087F8C] focus:border-transparent text-sm text-[#202B36]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-[#087F8C] hover:bg-[#066a75] disabled:opacity-60 text-white font-semibold rounded-lg transition text-sm"
          >
            {loading ? 'Signing in...' : `Sign In as ${role.toUpperCase()}`}
          </button>
        </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgotPassword} className="space-y-4 text-left">
            <p className="text-xs text-slate-600">
              Enter your registered email address to generate a single-use password reset token.
            </p>
            <div>
              <label htmlFor="forgot-email" className="block text-xs font-semibold text-[#202B36] uppercase tracking-wide mb-1.5">
                Email Address
              </label>
              <input
                id="forgot-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#087F8C] text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-[#087F8C] hover:bg-[#066a75] disabled:opacity-60 text-white font-semibold rounded-lg transition text-sm"
            >
              {loading ? 'Submitting...' : 'Request Reset Instructions'}
            </button>
            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => { setMode('login'); setLocalError(''); setStatusMessage(''); }}
                className="text-slate-600 hover:underline font-medium"
              >
                Back to Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('reset'); setLocalError(''); setStatusMessage(''); }}
                className="text-[#087F8C] hover:underline font-semibold"
              >
                Have a reset token?
              </button>
            </div>
          </form>
        )}

        {mode === 'reset' && (
          <form onSubmit={handleResetPassword} className="space-y-4 text-left">
            <div>
              <label htmlFor="reset-email" className="block text-xs font-semibold text-[#202B36] uppercase tracking-wide mb-1.5">
                Email Address
              </label>
              <input
                id="reset-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#087F8C] text-sm"
              />
            </div>
            <div>
              <label htmlFor="reset-token" className="block text-xs font-semibold text-[#202B36] uppercase tracking-wide mb-1.5">
                Reset Token
              </label>
              <input
                id="reset-token"
                type="text"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder="Paste single-use token"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#087F8C] text-sm"
              />
            </div>
            <div>
              <label htmlFor="reset-new-password" className="block text-xs font-semibold text-[#202B36] uppercase tracking-wide mb-1.5">
                New Password (min 8 characters)
              </label>
              <input
                id="reset-new-password"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#087F8C] text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-[#087F8C] hover:bg-[#066a75] disabled:opacity-60 text-white font-semibold rounded-lg transition text-sm"
            >
              {loading ? 'Updating...' : 'Update Password'}
            </button>
            <button
              type="button"
              onClick={() => { setMode('login'); setLocalError(''); setStatusMessage(''); }}
              className="w-full text-xs text-slate-600 hover:underline font-medium"
            >
              Back to Sign In
            </button>
          </form>
        )}

        {isDemoModeEnabled && (
          <div className="border-t border-slate-200 pt-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                Development Demo Access
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 text-[10px] font-semibold border border-amber-200">
                VITE_DEMO_MODE=true
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setEmail(devDemoAccounts[role].email);
                handleLogin(null, devDemoAccounts[role].email, 'Password@123');
              }}
              className="w-full py-2.5 bg-[#F5F7F9] border border-slate-300 text-[#15324F] hover:bg-slate-100 font-semibold text-xs rounded-lg transition"
            >
              Sign in as {devDemoAccounts[role].name}
            </button>
          </div>
        )}

        <div className="text-center pt-2 border-t border-slate-200">
          <p className="text-xs text-slate-600">
            New to MediFlow AI?{' '}
            <Link to="/register" className="text-[#087F8C] hover:underline font-semibold">
              Register
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
