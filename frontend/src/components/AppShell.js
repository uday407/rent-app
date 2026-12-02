import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { operationsAPI } from '../services/api';
import ProfileModal from './ProfileModal';
import AiAssistantWidget from './AiAssistantWidget';
import LanguageSelector from './LanguageSelector';
import { TricolorRibbon, IndiaPrideBadge, HyderabadSkyline } from './HeritageMotifs';

export const uiStyles = {
  page: { minHeight: '100vh', background: 'transparent', color: '#0f172a' },
  topbar: {
    background: 'rgba(255, 253, 249, 0.90)',
    backdropFilter: 'blur(14px)',
    borderBottom: '1px solid rgba(217, 119, 6, 0.22)',
    padding: '13px 28px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    position: 'sticky',
    top: 0,
    zIndex: 50,
    boxShadow: '0 4px 18px rgba(15, 23, 42, 0.04)',
  },
  brand: { display: 'flex', alignItems: 'center', gap: 10, fontWeight: 800, fontSize: 18, color: '#0f172a' },
  rolePill: { padding: '4px 11px', borderRadius: 20, fontSize: 11, fontWeight: 700, letterSpacing: 0.45 },
  shell: { maxWidth: 1220, margin: '0 auto', padding: '24px 20px' },
  tabs: { display: 'flex', gap: 8, marginBottom: 22, flexWrap: 'wrap', borderBottom: '1px solid #e2e8f0', paddingBottom: 12 },
  tab: {
    padding: '9px 16px',
    borderRadius: 10,
    border: '1px solid #e2e8f0',
    background: 'rgba(255, 255, 255, 0.9)',
    color: '#475569',
    fontWeight: 600,
    fontSize: 13.5,
    cursor: 'pointer',
  },
  activeTab: { background: 'linear-gradient(135deg, #1d4ed8, #312e81)', color: '#ffffff', borderColor: 'transparent', boxShadow: '0 4px 14px rgba(29,78,216,0.28)' },
  card: {
    background: 'rgba(255, 255, 255, 0.96)',
    border: '1px solid rgba(203, 213, 225, 0.85)',
    borderRadius: 14,
    padding: 20,
    boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)',
    marginBottom: 16,
  },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(295px, 100%), 1fr))', gap: 16 },
  statGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(155px, 100%), 1fr))', gap: 12, marginBottom: 20 },
  input: {
    width: '100%',
    padding: '10px 12px',
    border: '1px solid #cbd5e1',
    borderRadius: 9,
    fontSize: 14,
    marginBottom: 10,
    background: '#fff',
    color: '#0f172a',
  },
  btnPrimary: {
    padding: '9px 18px',
    background: 'linear-gradient(135deg, #1d4ed8, #1e40af)',
    color: '#fff',
    border: 'none',
    borderRadius: 9,
    fontWeight: 600,
    fontSize: 13.5,
    cursor: 'pointer',
  },
  btnSuccess: {
    padding: '8px 15px',
    background: '#16a34a',
    color: '#fff',
    border: 'none',
    borderRadius: 8,
    fontWeight: 600,
    fontSize: 13,
    cursor: 'pointer',
  },
  btnDanger: {
    padding: '8px 15px',
    background: '#dc2626',
    color: '#fff',
    border: 'none',
    borderRadius: 8,
    fontWeight: 600,
    fontSize: 13,
    cursor: 'pointer',
  },
  btnSecondary: {
    padding: '8px 15px',
    background: '#f1f5f9',
    color: '#334155',
    border: '1px solid #cbd5e1',
    borderRadius: 8,
    fontWeight: 600,
    fontSize: 13,
    cursor: 'pointer',
  },
  badge: { display: 'inline-block', padding: '3px 10px', borderRadius: 20, fontSize: 11.5, fontWeight: 700 },
  toast: {
    padding: '12px 16px',
    borderRadius: 10,
    marginBottom: 18,
    fontSize: 14,
    fontWeight: 500,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
};

export const statusStyle = (status) => {
  const map = {
    AVAILABLE: { background: '#dcfce7', color: '#166534' },
    APPROVED: { background: '#dcfce7', color: '#166534' },
    CONFIRMED: { background: '#dcfce7', color: '#166534' },
    ACTIVE: { background: '#dcfce7', color: '#166534' },
    PAID: { background: '#dcfce7', color: '#166534' },
    ACCEPTED: { background: '#dcfce7', color: '#166534' },
    RESOLVED: { background: '#dcfce7', color: '#166534' },
    COMPLETED: { background: '#e0e7ff', color: '#3730a3' },
    VERIFIED: { background: '#dbeafe', color: '#1e40af' },
    IN_PROGRESS: { background: '#dbeafe', color: '#1e40af' },
    RESERVED: { background: '#fef3c7', color: '#92400e' },
    HOLD: { background: '#fef3c7', color: '#92400e' },
    PENDING: { background: '#fef3c7', color: '#92400e' },
    PENDING_VERIFICATION: { background: '#fef3c7', color: '#92400e' },
    NOTICE_PERIOD: { background: '#ffedd5', color: '#9a3412' },
    NOTICE: { background: '#ffedd5', color: '#9a3412' },
    PARTIAL: { background: '#fef3c7', color: '#92400e' },
    OCCUPIED: { background: '#e2e8f0', color: '#334155' },
    INACTIVE: { background: '#f1f5f9', color: '#475569' },
    REJECTED: { background: '#fee2e2', color: '#991b1b' },
    CANCELLED: { background: '#fee2e2', color: '#991b1b' },
    EXPIRED: { background: '#fee2e2', color: '#991b1b' },
    OPEN: { background: '#fee2e2', color: '#991b1b' },
  };
  return { ...uiStyles.badge, ...(map[status] || { background: '#f1f5f9', color: '#334155' }) };
};

export const AppShell = ({ title, accentColor = '#1d4ed8', tabs, activeTab, onTabChange, alertMsg, onClearAlert, children }) => {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const [unread, setUnread] = useState(0);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [notifs, setNotifs] = useState([]);

  const refreshNotifs = async () => {
    try {
      const res = await operationsAPI.unreadCount();
      setUnread(res.data.count || 0);
    } catch (e) {}
  };

  useEffect(() => {
    refreshNotifs();
    const timer = setInterval(refreshNotifs, 25000);
    return () => clearInterval(timer);
  }, []);

  const openNotifs = async () => {
    const next = !showNotifs;
    setShowNotifs(next);
    if (next) {
      try {
        const res = await operationsAPI.myNotifications();
        setNotifs(res.data);
      } catch (e) {}
    }
  };

  const markAllRead = async () => {
    try {
      await operationsAPI.markAllRead();
      setUnread(0);
      setNotifs((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (e) {}
  };

  const roleGlow = accentColor === '#7c3aed'
    ? 'radial-gradient(circle at 12% 8%, rgba(124, 58, 237, 0.11) 0%, transparent 36%), radial-gradient(circle at 88% 18%, rgba(245, 158, 11, 0.09) 0%, transparent 34%)'
    : accentColor === '#d97706'
      ? 'radial-gradient(circle at 12% 8%, rgba(217, 119, 6, 0.12) 0%, transparent 36%), radial-gradient(circle at 88% 18%, rgba(29, 78, 216, 0.08) 0%, transparent 34%)'
      : accentColor === '#0f172a'
        ? 'radial-gradient(circle at 12% 8%, rgba(15, 23, 42, 0.08) 0%, transparent 36%), radial-gradient(circle at 88% 18%, rgba(245, 158, 11, 0.10) 0%, transparent 34%)'
        : 'radial-gradient(circle at 12% 8%, rgba(29, 78, 216, 0.10) 0%, transparent 36%), radial-gradient(circle at 88% 18%, rgba(255, 153, 51, 0.09) 0%, transparent 34%)';

  return (
    <div style={{ ...uiStyles.page, backgroundImage: roleGlow }}>
      <TricolorRibbon />
      <header className="rm-topbar" style={uiStyles.topbar}>
        <div style={{ ...uiStyles.brand, flexWrap: 'wrap' }}>
          <img src="/app-icon.svg" alt="Roommate Match" style={{ width: 28, height: 28, borderRadius: 7 }} />
          <span>{t('brand')}</span>
          <span style={{ ...uiStyles.rolePill, background: `${accentColor}15`, color: accentColor }}>
            {title}
          </span>
          <IndiaPrideBadge compact />
        </div>

        <div className="rm-topbar-actions">
          <LanguageSelector />
          <button
            onClick={openNotifs}
            style={{ ...uiStyles.btnSecondary, position: 'relative', padding: '7px 12px' }}
            title="Notifications"
          >
            🔔 {unread > 0 && <span style={{ background: '#dc2626', color: '#fff', borderRadius: 12, padding: '1px 6px', fontSize: 11, marginLeft: 4 }}>{unread}</span>}
          </button>

          {showNotifs && (
            <div className="rm-notifs-pop">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <strong>Notifications</strong>
                <button onClick={markAllRead} style={{ background: 'none', border: 'none', color: '#1d4ed8', cursor: 'pointer', fontSize: 12 }}>
                  Mark all read
                </button>
              </div>
              {notifs.length === 0 && <p style={{ fontSize: 13, color: '#64748b' }}>No notifications yet.</p>}
              {notifs.map((n) => (
                <div key={n.id} style={{
                  padding: 10, borderRadius: 8, marginBottom: 8,
                  background: n.isRead ? '#f8fafc' : '#eff6ff', border: '1px solid #e2e8f0'
                }}>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{n.title}</div>
                  <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>{n.message}</div>
                </div>
              ))}
            </div>
          )}

          <div className="rm-user-meta" style={{ textAlign: 'right', fontSize: 13 }}>
            <div style={{ fontWeight: 600 }}>{user?.fullName}</div>
            <div style={{ fontSize: 11, color: '#64748b' }}>
              {user?.city ? `${user.city}${user.area ? ` • ${user.area}` : ''}` : user?.email}
            </div>
          </div>

          <button onClick={() => setShowProfile(true)} style={{ ...uiStyles.btnSecondary, padding: '7px 12px' }} title="Customize Profile">
            👤 {t('profile')}
          </button>

          <button onClick={logout} style={{ ...uiStyles.btnSecondary, padding: '7px 14px' }}>
            {t('logout')}
          </button>
        </div>
      </header>

      <ProfileModal open={showProfile} onClose={() => setShowProfile(false)} />
      <AiAssistantWidget />

      <main className="rm-shell">
        {alertMsg && (
          <div style={{
            ...uiStyles.toast,
            position: 'sticky',
            top: 74,
            zIndex: 45,
            boxShadow: '0 8px 24px rgba(15,23,42,0.1)',
            background: alertMsg.startsWith('❌') ? '#fef2f2' : '#eff6ff',
            border: `1px solid ${alertMsg.startsWith('❌') ? '#fecaca' : '#bfdbfe'}`,
            color: alertMsg.startsWith('❌') ? '#991b1b' : '#1e40af',
          }}>
            <span>{alertMsg}</span>
            <button onClick={onClearAlert} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}>✕</button>
          </div>
        )}

        {tabs && (
          <div className="rm-tabs">
            {tabs.map((tabItem) => (
              <button
                key={tabItem.key}
                onClick={() => onTabChange(tabItem.key)}
                style={{
                  ...uiStyles.tab,
                  ...(activeTab === tabItem.key ? { ...uiStyles.activeTab, background: accentColor } : {}),
                }}
              >
                {tabItem.label}
              </button>
            ))}
          </div>
        )}

        <div key={activeTab} className="rm-tab-stage">
          {children}
        </div>
      </main>

      {tabs && (
        <nav className="rm-bottom-nav" aria-label="Mobile Navigation">
          {tabs.map((tabItem) => {
            const parts = String(tabItem.label || '').trim().split(' ');
            const icon = parts[0] || '•';
            const shortText = parts.slice(1).join(' ').split(/[&,]/)[0].trim() || tabItem.key;
            const isActive = activeTab === tabItem.key;
            return (
              <button
                key={tabItem.key}
                type="button"
                className="rm-bottom-btn"
                onClick={() => onTabChange(tabItem.key)}
                style={isActive ? { color: accentColor, background: `${accentColor}14` } : undefined}
              >
                <span className="rm-bottom-btn-icon">{icon}</span>
                <span className="rm-bottom-btn-label">{shortText}</span>
              </button>
            );
          })}
        </nav>
      )}
      <footer style={{ position: 'relative', overflow: 'hidden', textAlign: 'center', padding: '22px 20px 32px', borderTop: '1px solid rgba(217,119,6,0.2)', background: 'linear-gradient(180deg, rgba(255,253,249,0.7), rgba(254,243,199,0.28))', color: '#475569', fontSize: 12.5 }}>
        <HyderabadSkyline color="#1e3a8a" accent="#d97706" opacity={0.07} style={{ height: 68, maxWidth: 460, left: '50%', transform: 'translateX(-50%)' }} />
        <div style={{ position: 'relative', zIndex: 1, fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>
          🇮🇳 Proudly Crafted in Hyderabad • City of Pearls • Serving Verified Shared Living Across India
        </div>
        <div style={{ position: 'relative', zIndex: 1 }}>
          <Link to="/terms" style={{ color: '#475569', textDecoration: 'none', fontWeight: 600 }}>Terms &amp; Conditions</Link>
          {' • '}
          <Link to="/privacy" style={{ color: '#475569', textDecoration: 'none', fontWeight: 600 }}>Privacy &amp; Aadhaar Policy</Link>
          {' • '}
          <Link to="/refund-policy" style={{ color: '#475569', textDecoration: 'none', fontWeight: 600 }}>Refund Policy</Link>
        </div>
      </footer>
    </div>
  );
};
