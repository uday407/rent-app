import React, { useState, useEffect } from 'react';
import { propertyAPI, maintenanceAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const LandlordDashboard = () => {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState('properties');
  const [properties, setProperties] = useState([]);
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState({ name: '', addressLine: '', city: '', area: '', pincode: '', description: '', amenities: '' });
  const [loading, setLoading] = useState(false);

  useEffect(() => { loadProperties(); }, []);

  const loadProperties = async () => {
    try {
      const res = await propertyAPI.myProperties();
      setProperties(res.data);
    } catch (e) {}
  };

  const addProperty = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await propertyAPI.create(form);
      setMsg('✅ Property submitted for verification!');
      setForm({ name: '', addressLine: '', city: '', area: '', pincode: '', description: '', amenities: '' });
      loadProperties();
    } catch (e) {
      setMsg('❌ ' + (e.response?.data?.message || 'Failed to add property'));
    }
    setLoading(false);
  };

  const statusColor = { PENDING_VERIFICATION: '#fef3c7', APPROVED: '#d1fae5', REJECTED: '#fee2e2', VERIFIED: '#dbeafe' };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h2 style={{ margin: 0 }}>🏢 Landlord Dashboard</h2>
        <div>
          <span style={{ marginRight: 16 }}>👤 {user?.fullName}</span>
          <button onClick={logout} style={styles.logoutBtn}>Logout</button>
        </div>
      </div>

      {msg && <div style={styles.msg}>{msg} <span style={{ cursor: 'pointer', float: 'right' }} onClick={() => setMsg('')}>✕</span></div>}

      {/* Stats */}
      <div style={styles.statRow}>
        <div style={styles.stat}><div style={styles.statNum}>{properties.length}</div><div>Total Properties</div></div>
        <div style={styles.stat}><div style={styles.statNum}>{properties.filter(p => p.status === 'APPROVED').length}</div><div>Approved</div></div>
        <div style={styles.stat}><div style={styles.statNum}>{properties.filter(p => p.status === 'PENDING_VERIFICATION').length}</div><div>Pending Review</div></div>
      </div>

      <div style={styles.tabs}>
        {['properties', 'add-property'].map(t => (
          <button key={t} style={{ ...styles.tab, ...(tab === t ? styles.activeTab : {}) }} onClick={() => setTab(t)}>
            {t === 'add-property' ? '+ Add Property' : 'My Properties'}
          </button>
        ))}
      </div>

      {tab === 'properties' && (
        <div>
          {properties.length === 0 && <p style={{ color: '#888' }}>No properties added yet. Click "Add Property".</p>}
          {properties.map(p => (
            <div key={p.id} style={{ ...styles.listItem, borderLeft: '4px solid #2563eb' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <strong style={{ fontSize: 16 }}>{p.name}</strong>
                  <div style={{ color: '#666', fontSize: 13, marginTop: 4 }}>📍 {p.area}, {p.city} {p.pincode}</div>
                  <div style={{ fontSize: 13, color: '#555', marginTop: 4 }}>{p.description}</div>
                </div>
                <span style={{ background: statusColor[p.status] || '#f3f4f6', padding: '3px 10px', borderRadius: 20, fontSize: 12, whiteSpace: 'nowrap' }}>
                  {p.status?.replace('_', ' ')}
                </span>
              </div>
              <div style={{ marginTop: 10, fontSize: 13, color: '#6b7280' }}>
                🛏️ {p.availableBeds} beds available
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'add-property' && (
        <div style={{ maxWidth: 500 }}>
          <h3>Add New Property</h3>
          <form onSubmit={addProperty}>
            {[
              { key: 'name', label: 'Property Name', placeholder: 'e.g. Green Residency' },
              { key: 'addressLine', label: 'Address', placeholder: 'Full street address' },
              { key: 'city', label: 'City', placeholder: 'e.g. Hyderabad' },
              { key: 'area', label: 'Area/Locality', placeholder: 'e.g. Hafeezpet' },
              { key: 'pincode', label: 'Pincode', placeholder: '500049' },
            ].map(({ key, label, placeholder }) => (
              <div key={key} style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 14, fontWeight: 600, display: 'block', marginBottom: 4 }}>{label}</label>
                <input
                  required={key !== 'pincode'}
                  value={form[key]}
                  onChange={e => setForm({ ...form, [key]: e.target.value })}
                  placeholder={placeholder}
                  style={styles.input}
                />
              </div>
            ))}
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 14, fontWeight: 600, display: 'block', marginBottom: 4 }}>Description</label>
              <textarea rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}
                placeholder="Describe the property..." style={{ ...styles.input, resize: 'vertical' }} />
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 14, fontWeight: 600, display: 'block', marginBottom: 4 }}>Amenities (comma separated)</label>
              <input value={form.amenities} onChange={e => setForm({ ...form, amenities: e.target.value })}
                placeholder="WiFi, AC, Kitchen, Parking" style={styles.input} />
            </div>
            <button type="submit" style={styles.btn} disabled={loading}>
              {loading ? 'Submitting...' : 'Submit Property for Verification'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

const styles = {
  container: { maxWidth: 900, margin: '0 auto', padding: 24, fontFamily: 'sans-serif' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#7c3aed', color: '#fff', padding: '14px 20px', borderRadius: 10, marginBottom: 20 },
  logoutBtn: { background: 'rgba(255,255,255,0.2)', color: '#fff', border: '1px solid rgba(255,255,255,0.4)', borderRadius: 6, padding: '6px 14px', cursor: 'pointer' },
  msg: { background: '#eff6ff', border: '1px solid #93c5fd', padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: 14 },
  statRow: { display: 'flex', gap: 16, marginBottom: 20 },
  stat: { flex: 1, background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10, padding: 16, textAlign: 'center' },
  statNum: { fontSize: 32, fontWeight: 700, color: '#7c3aed' },
  tabs: { display: 'flex', gap: 8, marginBottom: 20 },
  tab: { padding: '8px 18px', border: '1px solid #d1d5db', borderRadius: 8, cursor: 'pointer', background: '#f9fafb', fontSize: 14 },
  activeTab: { background: '#7c3aed', color: '#fff', borderColor: '#7c3aed' },
  listItem: { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 16, marginBottom: 12 },
  input: { width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14, boxSizing: 'border-box' },
  btn: { padding: '11px 24px', background: '#7c3aed', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 15 },
};

export default LandlordDashboard;
