import React, { useState, useEffect } from 'react';
import { propertyAPI, bookingAPI, maintenanceAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const TenantDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('search');
  const [properties, setProperties] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [searchCity, setSearchCity] = useState('');
  const [searchArea, setSearchArea] = useState('');
  const [loading, setLoading] = useState(false);
  const [holdTimer, setHoldTimer] = useState(null);
  const [activeHold, setActiveHold] = useState(null);
  const [ticketForm, setTicketForm] = useState({ propertyId: '', title: '', description: '', category: 'OTHER' });
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (tab === 'bookings') loadBookings();
    if (tab === 'tickets') loadTickets();
  }, [tab]);

  const searchProperties = async () => {
    setLoading(true);
    try {
      const res = await propertyAPI.search(searchCity, searchArea);
      setProperties(res.data);
    } catch (e) { setMsg('Search failed. Please try again.'); }
    setLoading(false);
  };

  const loadBookings = async () => {
    try {
      const res = await bookingAPI.myBookings();
      setBookings(res.data);
    } catch (e) {}
  };

  const loadTickets = async () => {
    try {
      const res = await maintenanceAPI.myTickets();
      setTickets(res.data);
    } catch (e) {}
  };

  const holdBed = async (bedId) => {
    try {
      const res = await bookingAPI.holdBed(bedId);
      setActiveHold(res.data);
      setMsg('✅ Bed held for 15 minutes! Confirm your booking below.');
      // Start countdown
      let seconds = 15 * 60;
      const timer = setInterval(() => {
        seconds--;
        setHoldTimer(seconds);
        if (seconds <= 0) {
          clearInterval(timer);
          setActiveHold(null);
          setHoldTimer(null);
          setMsg('⏰ Hold expired. Please try again.');
        }
      }, 1000);
    } catch (e) {
      setMsg('❌ ' + (e.response?.data?.message || 'Could not hold bed'));
    }
  };

  const confirmBooking = async () => {
    if (!activeHold) return;
    try {
      await bookingAPI.confirm(activeHold.id);
      setMsg('🎉 Booking confirmed! Awaiting move-in.');
      setActiveHold(null);
      setHoldTimer(null);
      setTab('bookings');
    } catch (e) {
      setMsg('❌ ' + (e.response?.data?.message || 'Confirmation failed'));
    }
  };

  const submitTicket = async (e) => {
    e.preventDefault();
    try {
      await maintenanceAPI.create(ticketForm);
      setMsg('✅ Maintenance ticket submitted!');
      setTicketForm({ propertyId: '', title: '', description: '', category: 'OTHER' });
      loadTickets();
    } catch (e) {
      setMsg('❌ ' + (e.response?.data?.message || 'Failed to submit ticket'));
    }
  };

  const formatTimer = (s) => {
    if (!s) return '';
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <h2 style={{ margin: 0 }}>🏠 Tenant Dashboard</h2>
        <div>
          <span style={{ marginRight: 16 }}>👤 {user?.fullName}</span>
          <button onClick={logout} style={styles.logoutBtn}>Logout</button>
        </div>
      </div>

      {msg && <div style={styles.msg}>{msg} <span style={{ cursor: 'pointer', float: 'right' }} onClick={() => setMsg('')}>✕</span></div>}

      {/* Active Hold Banner */}
      {activeHold && (
        <div style={styles.holdBanner}>
          ⏳ Bed held! Time remaining: <strong>{formatTimer(holdTimer)}</strong>
          <button onClick={confirmBooking} style={styles.confirmBtn}>✅ Confirm Booking Now</button>
        </div>
      )}

      {/* Tabs */}
      <div style={styles.tabs}>
        {['search', 'bookings', 'tickets', 'maintenance'].map(t => (
          <button key={t} style={{ ...styles.tab, ...(tab === t ? styles.activeTab : {}) }} onClick={() => setTab(t)}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* Search Tab */}
      {tab === 'search' && (
        <div>
          <div style={styles.searchBar}>
            <input placeholder="City (e.g. Hyderabad)" value={searchCity} onChange={e => setSearchCity(e.target.value)} style={styles.searchInput} />
            <input placeholder="Area (e.g. Hafeezpet)" value={searchArea} onChange={e => setSearchArea(e.target.value)} style={styles.searchInput} />
            <button onClick={searchProperties} style={styles.searchBtn} disabled={loading}>
              {loading ? 'Searching...' : '🔍 Search'}
            </button>
          </div>
          <div style={styles.grid}>
            {properties.length === 0 && <p style={{ color: '#888' }}>Search for verified properties above.</p>}
            {properties.map(p => (
              <div key={p.id} style={styles.card}>
                <div style={styles.cardHeader}>{p.name}</div>
                <p style={styles.cardSub}>📍 {p.area}, {p.city}</p>
                <p style={{ fontSize: 13, color: '#555' }}>{p.description || 'No description'}</p>
                <div style={styles.badge}>{p.availableBeds} beds available</div>
                <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
                  <button style={styles.smallBtn} onClick={() => setMsg(`Property: ${p.name} | Amenities: ${p.amenities || 'N/A'}`)}>Details</button>
                  {p.availableBeds > 0 && (
                    <button style={{ ...styles.smallBtn, background: '#16a34a', color: '#fff' }}
                      onClick={() => setMsg('Select a specific bed from property details to book.')}>
                      Book Bed
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bookings Tab */}
      {tab === 'bookings' && (
        <div>
          <h3>My Bookings</h3>
          {bookings.length === 0 && <p style={{ color: '#888' }}>No bookings yet.</p>}
          {bookings.map(b => (
            <div key={b.id} style={styles.listItem}>
              <strong>Booking #{b.id}</strong> — Bed ID: {b.bed?.id}
              <span style={{ ...styles.statusBadge, background: b.status === 'CONFIRMED' ? '#d1fae5' : '#fef3c7' }}>
                {b.status}
              </span>
              {b.holdExpiresAt && <div style={{ fontSize: 12, color: '#888' }}>Hold expires: {new Date(b.holdExpiresAt).toLocaleString()}</div>}
            </div>
          ))}
        </div>
      )}

      {/* Raise Ticket Tab */}
      {tab === 'tickets' && (
        <div style={{ maxWidth: 500 }}>
          <h3>🔧 Raise Maintenance Ticket</h3>
          <form onSubmit={submitTicket}>
            <input style={styles.formInput} placeholder="Property ID" required value={ticketForm.propertyId}
              onChange={e => setTicketForm({ ...ticketForm, propertyId: e.target.value })} />
            <input style={styles.formInput} placeholder="Issue Title (e.g. Water Leakage)" required value={ticketForm.title}
              onChange={e => setTicketForm({ ...ticketForm, title: e.target.value })} />
            <textarea style={{ ...styles.formInput, height: 80 }} placeholder="Describe the issue..." required value={ticketForm.description}
              onChange={e => setTicketForm({ ...ticketForm, description: e.target.value })} />
            <select style={styles.formInput} value={ticketForm.category}
              onChange={e => setTicketForm({ ...ticketForm, category: e.target.value })}>
              {['PLUMBING', 'ELECTRICAL', 'FURNITURE', 'CLEANING', 'INTERNET', 'AC_COOLING', 'OTHER'].map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <button type="submit" style={styles.submitBtn}>Submit Ticket</button>
          </form>

          <h3 style={{ marginTop: 32 }}>My Tickets</h3>
          {tickets.length === 0 && <p style={{ color: '#888' }}>No maintenance tickets.</p>}
          {tickets.map(t => (
            <div key={t.id} style={styles.listItem}>
              <strong>{t.title}</strong> — {t.category}
              <span style={{ ...styles.statusBadge, background: t.status === 'RESOLVED' ? '#d1fae5' : '#fef3c7' }}>
                {t.status}
              </span>
              {t.resolutionNotes && <div style={{ fontSize: 12, color: '#555' }}>Resolution: {t.resolutionNotes}</div>}
            </div>
          ))}
        </div>
      )}

      {/* Maintenance/Notice Tab */}
      {tab === 'maintenance' && (
        <div>
          <h3>📋 Rent & Notice</h3>
          <div style={styles.card}>
            <h4>Notice Period</h4>
            <p>To vacate your room, submit 30-day notice via admin or contact your landlord.</p>
            <p style={{ color: '#888', fontSize: 13 }}>This feature will be fully automated in next version.</p>
          </div>
        </div>
      )}
    </div>
  );
};

const styles = {
  container: { maxWidth: 900, margin: '0 auto', padding: 24, fontFamily: 'sans-serif' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#2563eb', color: '#fff', padding: '14px 20px', borderRadius: 10, marginBottom: 20 },
  logoutBtn: { background: 'rgba(255,255,255,0.2)', color: '#fff', border: '1px solid rgba(255,255,255,0.4)', borderRadius: 6, padding: '6px 14px', cursor: 'pointer' },
  msg: { background: '#eff6ff', border: '1px solid #93c5fd', padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: 14 },
  holdBanner: { background: '#fef9c3', border: '1px solid #fbbf24', padding: '12px 16px', borderRadius: 8, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 16 },
  confirmBtn: { background: '#16a34a', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: 6, cursor: 'pointer' },
  tabs: { display: 'flex', gap: 8, marginBottom: 20 },
  tab: { padding: '8px 18px', border: '1px solid #d1d5db', borderRadius: 8, cursor: 'pointer', background: '#f9fafb', fontSize: 14 },
  activeTab: { background: '#2563eb', color: '#fff', borderColor: '#2563eb' },
  searchBar: { display: 'flex', gap: 10, marginBottom: 20 },
  searchInput: { flex: 1, padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14 },
  searchBtn: { padding: '10px 20px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 14 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 },
  card: { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10, padding: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.05)' },
  cardHeader: { fontWeight: 700, fontSize: 16, marginBottom: 4 },
  cardSub: { color: '#6b7280', fontSize: 13, margin: '4px 0' },
  badge: { display: 'inline-block', background: '#d1fae5', color: '#065f46', padding: '3px 10px', borderRadius: 20, fontSize: 12, marginTop: 8 },
  smallBtn: { padding: '6px 12px', background: '#eff6ff', color: '#2563eb', border: '1px solid #93c5fd', borderRadius: 6, cursor: 'pointer', fontSize: 13 },
  listItem: { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 14, marginBottom: 10 },
  statusBadge: { marginLeft: 10, padding: '2px 10px', borderRadius: 20, fontSize: 12 },
  formInput: { width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14, marginBottom: 12, boxSizing: 'border-box' },
  submitBtn: { padding: '10px 24px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 15 },
};

export default TenantDashboard;
