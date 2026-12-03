import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { authAPI } from '../services/api';
import { useNavigate, Link } from 'react-router-dom';
import { uiStyles } from '../components/AppShell';
import LanguageSelector from '../components/LanguageSelector';
import { TricolorRibbon, IndiaPrideBadge, HyderabadSkyline } from '../components/HeritageMotifs';

const LoginPage = () => {
  const { login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Simple 2-step Forgot Password flow with 6-digit Email OTP
  const [forgotMode, setForgotMode] = useState(false);
  const [resetStep, setResetStep] = useState(1);
  const [resetForm, setResetForm] = useState({ email: '', otp: '', newPassword: '' });
  const [showNewPwd, setShowNewPwd] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccessMsg('');
    try {
      const user = await login(form.email, form.password);
      if (user.role === 'ADMIN') navigate('/admin');
      else if (user.role === 'LANDLORD') navigate('/landlord');
      else if (user.role === 'FIELD_AGENT') navigate('/agent');
      else navigate('/tenant');
    } catch (err) {
      if (!err.response) {
        setError('Unable to reach server. Please try again in a moment.');
      } else {
        setError(err.response?.data?.message || 'Invalid email or password.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await authAPI.forgotPassword(resetForm.email);
      setSuccessMsg('✅ ' + (res.data?.message || 'Verification code sent to your email.'));
      setResetStep(2);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send verification code. Please ask Admin to reset your password.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyReset = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await authAPI.resetPassword(resetForm);
      setSuccessMsg('✅ ' + (res.data?.message || 'Password updated! Please sign in now.'));
      setForm((prev) => ({ ...prev, email: resetForm.email, password: '' }));
      setForgotMode(false);
      setResetStep(1);
      setResetForm({ email: '', otp: '', newPassword: '' });
    } catch (err) {
      setError(err.response?.data?.message || 'Could not reset password. Please check your 6-digit code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rm-auth-bg">
      <div className="rm-auth-orb-left" aria-hidden="true" />
      <div className="rm-auth-orb-right" aria-hidden="true" />
      <div className="rm-auth-split card-3d">
        {/* Left Heritage Showcase Panel */}
        <div className="rm-auth-showcase rm-hero-animated">
          <HyderabadSkyline opacity={0.22} style={{ height: 115 }} />
          <div style={{ position: 'relative', zIndex: 1 }}>
            <IndiaPrideBadge />
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 18 }}>
              <img src="/app-icon.svg" alt="Roommate Match" style={{ width: 44, height: 44, borderRadius: 12, boxShadow: '0 8px 20px rgba(0,0,0,0.35)' }} />
              <div>
                <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: '#fff' }}>
                  {forgotMode ? 'Reset Password' : t('brand')}
                </h1>
                <div style={{ fontSize: 12.5, color: '#fde68a', fontWeight: 600 }}>
                  From Charminar to HITEC City &amp; Across India
                </div>
              </div>
            </div>
            <p style={{ margin: '14px 0 0', color: '#e2e8f0', fontSize: 13.5, lineHeight: 1.55 }}>
              Verified shared flats, PG beds, smart compatibility matching &amp; zero-fee Direct UPI — crafted with pride in Hyderabad.
            </p>
          </div>

          <div className="rm-showcase-list" style={{ position: 'relative', zIndex: 1, display: 'grid', gap: 9, marginTop: 20 }}>
            <div className="rm-showcase-item"><span>🛡️</span><span><strong>Dual-Verified Stays:</strong> Field Agent inspection + Admin approval</span></div>
            <div className="rm-showcase-item"><span>⚡</span><span><strong>15-Min Bed Hold + 0% Direct UPI:</strong> Instant QR &amp; 24h UTR lock</span></div>
            <div className="rm-showcase-item"><span>🌐</span><span><strong>5 Languages &amp; Privacy Lock:</strong> Aadhaar last-4 &amp; mutual chat</span></div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column' }}>
          <TricolorRibbon height={4} />
          <div style={{ padding: '24px 32px 30px', flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 8 }}>
              <div>
                <div style={{ fontSize: 19, fontWeight: 800, color: '#0f172a' }}>
                  {forgotMode ? '🔐 Recover Your Account' : '👋 Welcome Back'}
                </div>
                <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>
                  {forgotMode ? 'Verify your email with a 6-digit code' : t('loginSubtitle')}
                </div>
              </div>
              <LanguageSelector />
            </div>

        {error && (
          <div style={{ background: '#fef2f2', color: '#991b1b', padding: '10px 14px', borderRadius: 8, marginBottom: 16, fontSize: 13.5, border: '1px solid #fecaca' }}>
            {error}
          </div>
        )}
        {successMsg && (
          <div style={{ background: '#f0fdf4', color: '#166534', padding: '10px 14px', borderRadius: 8, marginBottom: 16, fontSize: 13.5, border: '1px solid #bbf7d0' }}>
            {successMsg}
          </div>
        )}

        {!forgotMode ? (
          <form onSubmit={handleSubmit}>
            <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Email Address or Phone Number</label>
            <input
              type="text"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              style={uiStyles.input}
              placeholder="you@example.com or 9848011223"
            />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <label style={{ fontSize: 13, fontWeight: 600 }}>Password</label>
              <button
                type="button"
                onClick={() => {
                  setForgotMode(true);
                  setResetStep(1);
                  setResetForm({ email: (form.email || '').includes('@') ? form.email : '', otp: '', newPassword: '' });
                  setError('');
                  setSuccessMsg('');
                }}
                style={{ background: 'none', border: 'none', color: '#1d4ed8', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', padding: 0 }}
              >
                🔑 Forgot Password?
              </button>
            </div>
            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                style={{ ...uiStyles.input, paddingRight: 64 }}
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                style={{ position: 'absolute', right: 10, top: 8, background: 'none', border: 'none', color: '#475569', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>

            <button type="submit" className="btn-3d" style={{ ...uiStyles.btnPrimary, width: '100%', padding: 12, fontSize: 15, marginTop: 6 }} disabled={loading}>
              {loading ? 'Signing in...' : t('signIn')}
            </button>
          </form>
        ) : resetStep === 1 ? (
          <form onSubmit={handleSendOtp}>
            <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Step 1: Enter Your Registered Email</label>
            <input
              type="email"
              required
              value={resetForm.email}
              onChange={(e) => setResetForm({ ...resetForm, email: e.target.value })}
              style={uiStyles.input}
              placeholder="you@example.com"
            />
            <button type="submit" className="btn-3d" style={{ ...uiStyles.btnPrimary, width: '100%', padding: 12, fontSize: 15, marginTop: 4 }} disabled={loading}>
              {loading ? 'Sending code...' : '📧 Send 6-Digit Verification OTP'}
            </button>
            <button
              type="button"
              onClick={() => { setForgotMode(false); setError(''); setSuccessMsg(''); }}
              style={{ ...uiStyles.btnSecondary, width: '100%', marginTop: 10 }}
            >
              ← Back to Sign In
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyReset}>
            <div className="rm-wrap-anywhere" style={{ fontSize: 12.5, color: '#475569', marginBottom: 10 }}>
              Email: <strong>{resetForm.email}</strong>
            </div>
            <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Step 2: Enter 6-Digit OTP from Email</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={resetForm.otp}
              onChange={(e) => setResetForm({ ...resetForm, otp: e.target.value.replace(/\D/g, '') })}
              style={{ ...uiStyles.input, letterSpacing: 4, fontWeight: 700, fontSize: 16 }}
              placeholder="123456"
            />
            <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>New Password (minimum 6 characters)</label>
            <div style={{ position: 'relative' }}>
              <input
                type={showNewPwd ? 'text' : 'password'}
                minLength={6}
                required
                value={resetForm.newPassword}
                onChange={(e) => setResetForm({ ...resetForm, newPassword: e.target.value })}
                style={{ ...uiStyles.input, paddingRight: 64 }}
                placeholder="Enter new password"
              />
              <button
                type="button"
                onClick={() => setShowNewPwd((s) => !s)}
                style={{ position: 'absolute', right: 10, top: 8, background: 'none', border: 'none', color: '#475569', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
              >
                {showNewPwd ? 'Hide' : 'Show'}
              </button>
            </div>
            <button type="submit" className="btn-3d" style={{ ...uiStyles.btnSuccess, width: '100%', padding: 12, fontSize: 15, marginTop: 4 }} disabled={loading}>
              {loading ? 'Updating...' : '✅ Verify OTP & Save New Password'}
            </button>
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <button type="button" onClick={() => setResetStep(1)} style={{ ...uiStyles.btnSecondary, flex: 1 }}>
                Resend Code
              </button>
              <button type="button" onClick={() => { setForgotMode(false); setError(''); setSuccessMsg(''); }} style={{ ...uiStyles.btnSecondary, flex: 1 }}>
                ← Back to Sign In
              </button>
            </div>
          </form>
        )}

        <div style={{ textAlign: 'center', marginTop: 20, fontSize: 13.5, color: '#475569' }}>
          New user? <Link to="/register" style={{ color: '#1d4ed8', fontWeight: 600 }}>{t('createAccount')}</Link>
          {' • '}
          <Link to="/explore" style={{ color: '#0f172a', fontWeight: 600 }}>{t('browseProperties')}</Link>
        </div>
        <div style={{ textAlign: 'center', marginTop: 14, fontSize: 11.5, color: '#64748b' }}>
          <Link to="/terms" style={{ color: '#64748b' }}>Terms</Link>
          {' • '}
          <Link to="/privacy" style={{ color: '#64748b' }}>Privacy &amp; Aadhaar</Link>
          {' • '}
          <Link to="/refund-policy" style={{ color: '#64748b' }}>Refund Policy</Link>
        </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
