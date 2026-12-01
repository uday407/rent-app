import React, { useState, useEffect } from 'react';
import { adminAPI, propertyAPI, maintenanceAPI, bookingAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const AdminDashboard = () => {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState('dashboard');
  const [stats, setStats] = useState({});
  const [users, setUsers] = useState([]);
  const [pendingProperties, setPendingProperties] = useState([]);
  const [allTickets, setAllTickets] = useState([]);
  const [allBookings, setAllBookings] = useState([]);
  const [msg, setMsg] = useState('');

  useEffect(() => { loadDashboard(); }, []);
  useEffect(() => {
    if (tab === 'users') loadUsers();
    if (tab === 'properties') loadPendingProperties();
    if (tab === 'maintenance') loadTickets();
    if (tab === 'bookings') loadBookings();
  }, [tab]);

  const loadDashboard = async () => {
    try { const res = await adminAPI.dashboard(); setStats(res.data); } catch (e) {}
  };
  const loadUsers = async () => {
    try { const res = await adminAPI.users(); setUsers(res.data); } catch (e) {}
  };
  const loadPendingProperties = async () => {
    try { const res = await propertyAPI.pending(); setPendingProperties(res.data); } catch (e) {}
  };
  const loadTickets = async () => {
    try { const res = await maintenanceAPI.all(); setAllTickets(res.data); } catch (e) {}
  };
  const loadBookings = async () => {
    try { const res = await bookingAPI.allBookings(); setAllBookings(res.data); } catch (e) {}
  };

  const approveProperty = async (id, status) => {
    try {
      await propertyAPI.updateStatus(id, status);
      setMsg(`✅ Property ${status.toLowerCase()}.`);
      loadPendingProperties();
    } catch (e) { setMsg('❌ Failed to update property'); }
  };

  const roleColor = { TENANT: '#d1fae5', LANDLORD: '#dbeafe', FIELD_AGENT: '#fef3c7', ADMIN: '#fee2e2' };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h2 style={{ margin: 0 }}>⚙️ Admin Dashboard</h2>
        <div>
          <span style={{ marginRight: 16 }}>👤 {user?.fullName}</span>
          <button onClick={logout} style={styles.logoutBtn}>Logout</button>
        </div>
      </div>

      {msg && <div style={styles.msg}>{msg} <span style={{ cursor: 'pointer', float: 'right' }} onClick={() => setMsg('')}>✕</span></div>}

      <div style={styles.tabs}>
        {['dashboard', 'users', 'properties', 'bookings', 'maintenance'].map(t => (
          <button key={t} style={{ ...styles.tab, ...(tab === t ? styles.activeTab : {}) }} onClick={() => setTab(t)}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {tab === 'dashboard' && (
        <div>
          <div style={styles.statGrid}>
            {[
              { label: 'Total Users', val: stats.totalUsers, color: '#2563eb' },
              { label: 'Tenants', val: stats.tenants, color: '#16a34a' },
              { label: 'Landlords', val: stats.landlords, color: '#7c3aed' },
              { label: 'Field Agents', val: stats.fieldAgents, color: '#d97706' },
            ].map(({ label, val, color }) => (
              <div key={label} style={{ ...styles.statCard, borderTop: `4px solid ${color}` }}>
                <div style={{ fontSize: 36, fontWeight: 700, color }}>{val ?? '—'}</div>
                <div style={{ color: '#555', marginTop: 4 }}>{label}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div>
          <h3>All Users ({users.length})</h3>
          {users.map(u => (
            <div key={u.id} style={styles.listItem}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong>{u.fullName}</strong> <span style={{ color: '#888', fontSize: 13 }}>({u.email})</span>
                  <span style={{ ...styles.badge, background: roleColor[u.role] || '#f3f4f6' }}>{u.role}</span>
                </div>
                <span style={{ fontSize: 13, color: u.status === 'ACTIVE' ? '#16a34a' : '#dc2626' }}>{u.status}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'properties' && (
        <div>
          <h3>Pending Property Approvals ({pendingProperties.length})</h3>
          {pendingProperties.length === 0 && <p style={{ color: '#888' }}>No pending properties.</p>}
          {pendingProperties.map(p => (
            <div key={p.id} style={styles.listItem}>
              <strong>{p.name}</strong> — {p.area}, {p.city}
              <div style={{ fontSize: 13, color: '#666', marginTop: 4 }}>Landlord: {p.landlordName}</div>
              <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
                <button style={{ ...styles.actionBtn, background: '#16a34a' }} onClick={() => approveProperty(p.id, 'APPROVED')}>
                  ✅ Approve
                </button>
                <button style={{ ...styles.actionBtn, background: '#dc2626' }} onClick={() => approveProperty(p.id, 'REJECTED')}>
                  ❌ Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'bookings' && (
        <div>
          <h3>All Bookings ({allBookings.length})</h3>
          {allBookings.map(b => (
            <div key={b.id} style={styles.listItem}>
              <strong>Booking #{b.id}</strong> — Tenant: {b.tenant?.fullName}
              <span style={{ ...styles.badge, background: '#fef3c7' }}>{b.status}</span>
              <div style={{ fontSize: 12, color: '#888', marginTop: 4 }}>Bed ID: {b.bed?.id}</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'maintenance' && (
        <div>
          <h3>All Maintenance Tickets ({allTickets.length})</h3>
          {allTickets.map(t => (
            <div key={t.id} style={styles.listItem}>
              <strong>{t.title}</strong> — {t.category} | Priority: {t.priority}
              <span style={{ ...styles.badge, background: t.status === 'RESOLVED' ? '#d1fae5' : '#fef3c7' }}>{t.status}</span>
              <div style={{ fontSize: 12, color: '#888', marginTop: 4 }}>Tenant: {t.tenant?.fullName}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const styles = {
  container: { maxWidth: 1000, margin: '0 auto', padding: 24, fontFamily: 'sans-serif' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#1e293b', color: '#fff', padding: '14px 20px', borderRadius: 10, marginBottom: 20 },
  logoutBtn: { background: 'rgba(255,255,255,0.2)', color: '#fff', border: '1px solid rgba(255,255,255,0.4)', borderRadius: 6, padding: '6px 14px', cursor: 'pointer' },
  msg: { background: '#eff6ff', border: '1px solid #93c5fd', padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: 14 },
  tabs: { display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' },
  tab: { padding: '8px 18px', border: '1px solid #d1d5db', borderRadius: 8, cursor: 'pointer', background: '#f9fafb', fontSize: 14 },
  activeTab: { background: '#1e293b', color: '#fff', borderColor: '#1e293b' },
  statGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 16 },
  statCard: { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10, padding: 20, textAlign: 'center' },
  listItem: { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 14, marginBottom: 10 },
  badge: { display: 'inline-block', marginLeft: 8, padding: '2px 10px', borderRadius: 20, fontSize: 12 },
  actionBtn: { padding: '6px 14px', color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 13 },
};

export default AdminDashboard;
