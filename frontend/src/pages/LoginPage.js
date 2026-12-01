import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useNavigate, Link } from 'react-router-dom';
import { uiStyles } from '../components/AppShell';
import LanguageSelector from '../components/LanguageSelector';

const LoginPage = () => {
  const { login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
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

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #eff6ff 0%, #eef2ff 50%, #f8fafc 100%)', padding: 20 }}>
      <div className="card-3d" style={{ background: '#fff', padding: 36, borderRadius: 18, boxShadow: '0 18px 50px rgba(15,23,42,0.1)', width: 440, maxWidth: '100%', border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
          <LanguageSelector />
        </div>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{ fontSize: 38 }}>🏠</div>
          <h1 style={{ margin: '6px 0 4px', fontSize: 24, fontWeight: 800, color: '#0f172a' }}>{t('brand')}</h1>
          <p style={{ margin: 0, color: '#64748b', fontSize: 13.5 }}>{t('loginSubtitle')}</p>
        </div>

        {error && (
          <div style={{ background: '#fef2f2', color: '#991b1b', padding: '10px 14px', borderRadius: 8, marginBottom: 16, fontSize: 13.5, border: '1px solid #fecaca' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Email Address</label>
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            style={uiStyles.input}
            placeholder="you@example.com"
          />

          <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Password</label>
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
  );
};

export default LoginPage;
