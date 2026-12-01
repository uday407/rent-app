import React, { useState, useEffect } from 'react';
import { maintenanceAPI, propertyAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const AgentDashboard = () => {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState('tickets');
  const [myTickets, setMyTickets] = useState([]);
  const [msg, setMsg] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState({});

  useEffect(() => { loadMyTickets(); }, []);

  const loadMyTickets = async () => {
    try {
      const res = await maintenanceAPI.all();
      // Filter tickets assigned to this agent
      setMyTickets(res.data.filter(t => t.assignedAgent?.email === user?.email));
    } catch (e) {}
  };

  const resolve = async (ticketId) => {
    const notes = resolutionNotes[ticketId] || '';
    if (!notes.trim()) return setMsg('Please enter resolution notes first');
    try {
      await maintenanceAPI.resolve(ticketId, notes);
      setMsg('✅ Ticket resolved!');
      loadMyTickets();
    } catch (e) {
      setMsg('❌ ' + (e.response?.data?.message || 'Failed to resolve'));
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h2 style={{ margin: 0 }}>🔍 Field Agent Dashboard</h2>
        <div>
          <span style={{ marginRight: 16 }}>👤 {user?.fullName}</span>
          <button onClick={logout} style={styles.logoutBtn}>Logout</button>
        </div>
      </div>

      {msg && <div style={styles.msg}>{msg} <span style={{ cursor: 'pointer', float: 'right' }} onClick={() => setMsg('')}>✕</span></div>}

      <h3>My Assigned Maintenance Tickets</h3>
      {myTickets.length === 0 && <p style={{ color: '#888' }}>No tickets assigned to you yet.</p>}
      {myTickets.map(t => (
        <div key={t.id} style={styles.card}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <strong>{t.title}</strong>
            <span style={{ background: t.status === 'RESOLVED' ? '#d1fae5' : '#fef3c7', padding: '2px 10px', borderRadius: 20, fontSize: 12 }}>{t.status}</span>
          </div>
          <div style={{ color: '#555', fontSize: 13, margin: '6px 0' }}>{t.description}</div>
          <div style={{ fontSize: 12, color: '#888' }}>Category: {t.category} | Priority: {t.priority}</div>
          {t.status !== 'RESOLVED' && (
            <div style={{ marginTop: 12 }}>
              <input
                placeholder="Resolution notes..."
                style={styles.input}
                value={resolutionNotes[t.id] || ''}
                onChange={e => setResolutionNotes({ ...resolutionNotes, [t.id]: e.target.value })}
              />
              <button style={styles.btn} onClick={() => resolve(t.id)}>Mark Resolved</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

const styles = {
  container: { maxWidth: 800, margin: '0 auto', padding: 24, fontFamily: 'sans-serif' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#d97706', color: '#fff', padding: '14px 20px', borderRadius: 10, marginBottom: 20 },
  logoutBtn: { background: 'rgba(255,255,255,0.2)', color: '#fff', border: '1px solid rgba(255,255,255,0.4)', borderRadius: 6, padding: '6px 14px', cursor: 'pointer' },
  msg: { background: '#eff6ff', border: '1px solid #93c5fd', padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: 14 },
  card: { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10, padding: 16, marginBottom: 14, boxShadow: '0 1px 4px rgba(0,0,0,0.05)' },
  input: { width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14, boxSizing: 'border-box', marginBottom: 8 },
  btn: { padding: '8px 18px', background: '#16a34a', color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 14 },
};

export default AgentDashboard;
