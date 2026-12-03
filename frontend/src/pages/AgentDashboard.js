import React, { useState, useEffect, useRef } from 'react';
import { propertyAPI, maintenanceAPI, bookingAPI, operationsAPI, resolveMediaUrl } from '../services/api';
import { AppShell, uiStyles, statusStyle } from '../components/AppShell';
import { HyderabadSkyline } from '../components/HeritageMotifs';
import SupportChatPanel from '../components/SupportChatPanel';

const TABS = [
  { key: 'verify', label: '🔍 Property Verification Queue' },
  { key: 'tickets', label: '🔧 Assigned Maintenance' },
  { key: 'inspections', label: '📸 Move-In / Move-Out Inspections' },
  { key: 'support', label: '💬 Admin Support' },
];

const AgentDashboard = () => {
  const [tab, setTab] = useState('verify');
  const [msg, setMsg] = useState('');
  const [queue, setQueue] = useState([]);
  const [verifyNotes, setVerifyNotes] = useState({});
  const [verifyPhotos, setVerifyPhotos] = useState({});
  const [tickets, setTickets] = useState([]);
  const [resNotes, setResNotes] = useState({});
  const [bookings, setBookings] = useState([]);
  const [bookingAuditMedia, setBookingAuditMedia] = useState({ bookingId: null, booking: null, items: [] });
  const [auditUpload, setAuditUpload] = useState({ photoType: 'MOVE_IN', description: '', photoUrl: '' });
  const auditPanelRef = useRef(null);

  useEffect(() => {
    loadQueue();
    loadTickets();
    loadBookings();
  }, []);

  const loadQueue = async () => { try { setQueue((await propertyAPI.verificationQueue()).data); } catch (e) {} };
  const loadTickets = async () => { try { setTickets((await maintenanceAPI.assignedTickets()).data); } catch (e) {} };
  const loadBookings = async () => { try { setBookings((await bookingAPI.allBookings()).data); } catch (e) {} };

  const submitVerification = async (propId) => {
    const note = verifyNotes[propId] || '';
    if (!note.trim()) return setMsg('❌ Enter physical verification notes first.');
    try {
      await propertyAPI.verify(propId, {
        addressVerified: true,
        amenitiesVerified: true,
        roomCountVerified: true,
        verificationNotes: note,
        photoUrl: verifyPhotos[propId] || undefined,
      });
      setMsg('✅ Verification report submitted! Property marked VERIFIED for Admin approval.');
      loadQueue();
    } catch (e) { setMsg('❌ Verification failed'); }
  };

  const resolveTicket = async (ticketId) => {
    const notes = resNotes[ticketId] || '';
    if (!notes.trim()) return setMsg('❌ Enter resolution notes first');
    try {
      await maintenanceAPI.resolve(ticketId, notes);
      setMsg('✅ Ticket marked RESOLVED!');
      loadTickets();
    } catch (e) { setMsg('❌ Failed to resolve ticket'); }
  };

  const openBookingAudit = async (booking) => {
    try {
      const res = await operationsAPI.getBookingMedia(booking.id);
      setBookingAuditMedia({ bookingId: booking.id, booking, items: res.data });
      setAuditUpload({
        photoType: booking.status === 'ACTIVE' || booking.status === 'NOTICE' ? 'MOVE_OUT' : 'MOVE_IN',
        description: '',
        photoUrl: '',
      });
      setTimeout(() => auditPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    } catch (e) {
      setMsg('❌ ' + (e.response?.data?.message || 'Could not load audit photos'));
    }
  };

  const uploadAuditFile = async (file) => {
    setMsg('⏳ Uploading inspection photo...');
    try {
      const res = await operationsAPI.uploadFile(file);
      setAuditUpload((prev) => ({ ...prev, photoUrl: res.data.url }));
      setMsg('✅ Inspection photo uploaded! Click Save Inspection Photo to attach.');
    } catch (err) {
      setMsg('❌ ' + (err.response?.data?.message || err.message || 'Photo upload failed'));
    }
  };

  const submitAgentAuditPhoto = async (e) => {
    e.preventDefault();
    if (!bookingAuditMedia.bookingId || !auditUpload.photoUrl) {
      return setMsg('❌ Upload or enter a photo URL first.');
    }
    try {
      await operationsAPI.addAuditMedia({
        bookingId: bookingAuditMedia.bookingId,
        photoType: auditUpload.photoType,
        photoUrl: auditUpload.photoUrl,
        description: auditUpload.description,
      });
      setMsg('✅ Field Agent inspection photo saved!');
      const res = await operationsAPI.getBookingMedia(bookingAuditMedia.bookingId);
      setBookingAuditMedia((prev) => ({ ...prev, items: res.data }));
      setAuditUpload((prev) => ({ ...prev, description: '', photoUrl: '' }));
    } catch (err) {
      setMsg('❌ ' + (err.response?.data?.message || 'Failed to save inspection photo'));
    }
  };

  const handleMoveIn = async (bookingId) => {
    try {
      await bookingAPI.moveIn(bookingId);
      setMsg('✅ Move-in inspection complete!');
      loadBookings();
    } catch (err) {
      setMsg('❌ ' + (err.response?.data?.message || 'Move-in inspection failed'));
    }
  };

  const handleMoveOut = async (bookingId) => {
    try {
      await bookingAPI.moveOut(bookingId);
      setMsg('✅ Move-out inspection complete!');
      loadBookings();
    } catch (err) {
      setMsg('❌ ' + (err.response?.data?.message || 'Move-out inspection failed'));
    }
  };

  return (
    <AppShell title="Field Agent Portal" accentColor="#d97706" tabs={TABS} activeTab={tab} onTabChange={setTab} alertMsg={msg} onClearAlert={() => setMsg('')}>
      <div style={{ ...uiStyles.card, position: 'relative', overflow: 'hidden', background: 'linear-gradient(125deg, #78350f 0%, #b45309 55%, #1e3a8a 100%)', color: '#fff', padding: '14px 20px', marginBottom: 16 }}>
        <HyderabadSkyline opacity={0.16} style={{ height: 68 }} />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: '#fde68a', textTransform: 'uppercase', letterSpacing: 0.6 }}>🛡️ Physical Trust &amp; Audit Force • Hyderabad &amp; Pan-India</div>
          <div style={{ fontSize: 13.8, opacity: 0.94, marginTop: 2 }}>On-ground inspection keeps listings 100% genuine and security deposits fair for every resident.</div>
        </div>
      </div>

      {tab === 'verify' && (
        <div className="rm-stagger">
          <h3>Properties Pending Physical Verification</h3>
          {queue.length === 0 && <p style={{ color: '#64748b' }}>No properties awaiting verification.</p>}
          {queue.map((p) => (
            <div key={p.id} className="card-3d" style={uiStyles.card}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <strong style={{ fontSize: 17 }}>{p.name}</strong>
                  <div style={{ fontSize: 13, color: '#64748b' }}>📍 {p.addressLine}, {p.area}, {p.city} • Landlord: {p.landlordName}</div>
                  <div style={{ fontSize: 13, color: '#475569', marginTop: 4 }}>Rooms: {(p.rooms || []).length} | Beds: {p.totalBeds} | Amenities: {p.amenities}</div>
                </div>
                <span style={statusStyle(p.status)}>{p.status?.replace('_', ' ')}</span>
              </div>
              {p.status === 'PENDING_VERIFICATION' && (
                <div style={{ marginTop: 12, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    placeholder="Inspection checklist notes (Address, rooms, beds, amenities verified)..."
                    value={verifyNotes[p.id] || ''}
                    onChange={(e) => setVerifyNotes({ ...verifyNotes, [p.id]: e.target.value })}
                    style={{ ...uiStyles.input, flex: 1, minWidth: 260, marginBottom: 0 }}
                  />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files[0];
                      if (!file) return;
                      setMsg('⏳ Uploading verification photo...');
                      try {
                        const res = await operationsAPI.uploadFile(file);
                        setVerifyPhotos((prev) => ({ ...prev, [p.id]: res.data.url }));
                        setMsg('✅ Verification photo uploaded!');
                      } catch (err) {
                        setMsg('❌ ' + (err.response?.data?.message || err.message || 'Photo upload failed'));
                      }
                    }}
                    style={{ ...uiStyles.input, width: 200, marginBottom: 0 }}
                    title="Upload Verification Photo (Optional)"
                  />
                  <button style={uiStyles.btnSuccess} onClick={() => submitVerification(p.id)}>Submit Verification Report</button>
                </div>
              )}
              {p.verificationNotes && <div style={{ fontSize: 12.5, color: '#1e40af', marginTop: 8 }}>Report: {p.verificationNotes}</div>}
            </div>
          ))}
        </div>
      )}

      {tab === 'tickets' && (
        <div>
          <h3>My Assigned Maintenance Tickets</h3>
          {tickets.length === 0 && <p style={{ color: '#64748b' }}>No maintenance tickets assigned to you yet.</p>}
          {tickets.map((t) => (
            <div key={t.id} style={uiStyles.card}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <strong>#{t.id} {t.title}</strong>
                <span style={statusStyle(t.status)}>{t.status}</span>
              </div>
              <div style={{ fontSize: 13, color: '#475569', margin: '6px 0' }}>{t.description}</div>
              <div style={{ fontSize: 12, color: '#64748b' }}>{t.propertyName} • {t.category} • Priority: {t.priority}</div>
              {t.photoUrl && (
                <a href={resolveMediaUrl(t.photoUrl)} target="_blank" rel="noreferrer">
                  <img src={resolveMediaUrl(t.photoUrl)} alt={t.title} style={{ width: 160, height: 100, objectFit: 'cover', borderRadius: 6, marginTop: 6, border: '1px solid #cbd5e1' }} />
                </a>
              )}
              {t.status !== 'RESOLVED' && t.status !== 'CLOSED' && (
                <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
                  <input placeholder="Resolution notes..." value={resNotes[t.id] || ''} onChange={(e) => setResNotes({ ...resNotes, [t.id]: e.target.value })} style={{ ...uiStyles.input, flex: 1, marginBottom: 0 }} />
                  <button style={uiStyles.btnSuccess} onClick={() => resolveTicket(t.id)}>Mark Resolved</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'inspections' && (
        <div>
          <h3>Move-In / Move-Out Inspections &amp; Key Handover</h3>

          {bookingAuditMedia.bookingId && (
            <div ref={auditPanelRef} style={{ ...uiStyles.card, border: '2px solid #d97706', background: '#fffbeb', marginBottom: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                <div>
                  <strong style={{ fontSize: 15 }}>
                    📸 Audit &amp; Inspection Photos — Booking #{bookingAuditMedia.bookingId}
                    {bookingAuditMedia.booking ? ` (${bookingAuditMedia.booking.propertyName} • Bed ${bookingAuditMedia.booking.bedNumber})` : ''}
                  </strong>
                  <div style={{ fontSize: 12, color: '#92400e' }}>
                    Neutral third-party inspection photos help protect security deposits fairly.
                  </div>
                </div>
                <button
                  type="button"
                  style={uiStyles.btnSecondary}
                  onClick={() => setBookingAuditMedia({ bookingId: null, booking: null, items: [] })}
                >
                  ✕ Close
                </button>
              </div>

              <form onSubmit={submitAgentAuditPhoto} style={{ background: '#fff', padding: 12, borderRadius: 10, border: '1px solid #fde68a', marginBottom: 14 }}>
                <strong style={{ fontSize: 12.5 }}>➕ Upload Field Agent Inspection Photo</strong>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 8, marginTop: 8 }}>
                  <select
                    value={auditUpload.photoType}
                    onChange={(e) => setAuditUpload({ ...auditUpload, photoType: e.target.value })}
                    style={{ ...uiStyles.input, marginBottom: 0 }}
                  >
                    <option value="MOVE_IN">Move-In Inspection</option>
                    <option value="MOVE_OUT">Move-Out Inspection</option>
                    <option value="VERIFICATION">Verification Check</option>
                  </select>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => e.target.files[0] && uploadAuditFile(e.target.files[0])}
                    style={{ ...uiStyles.input, marginBottom: 0 }}
                  />
                  <input
                    required
                    placeholder="Photo URL (auto-filled on upload)"
                    value={auditUpload.photoUrl}
                    onChange={(e) => setAuditUpload({ ...auditUpload, photoUrl: e.target.value })}
                    style={{ ...uiStyles.input, marginBottom: 0 }}
                  />
                  <input
                    placeholder="Inspection condition notes..."
                    value={auditUpload.description}
                    onChange={(e) => setAuditUpload({ ...auditUpload, description: e.target.value })}
                    style={{ ...uiStyles.input, marginBottom: 0 }}
                  />
                  <button type="submit" style={uiStyles.btnSuccess}>Save Inspection Photo</button>
                </div>
              </form>

              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                {bookingAuditMedia.items.length === 0 && (
                  <span style={{ fontSize: 13, color: '#64748b' }}>No audit photos uploaded yet. Use the form above to capture the first inspection photo.</span>
                )}
                {bookingAuditMedia.items.map((m) => (
                  <div key={m.id} style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: 8, width: 215, background: '#fff' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                      <span style={statusStyle(m.photoType)}>{m.photoType}</span>
                      {m.uploadedByRole && (
                        <span style={{ ...uiStyles.badge, background: m.uploadedByRole === 'FIELD_AGENT' ? '#fef3c7' : '#eff6ff', color: m.uploadedByRole === 'FIELD_AGENT' ? '#92400e' : '#1e40af' }}>
                          {m.uploadedByRole}
                        </span>
                      )}
                    </div>
                    {m.photoUrl && (
                      <a href={resolveMediaUrl(m.photoUrl)} target="_blank" rel="noreferrer">
                        <img src={resolveMediaUrl(m.photoUrl)} alt={m.photoType} style={{ width: '100%', height: 105, objectFit: 'cover', borderRadius: 6, marginTop: 6 }} />
                      </a>
                    )}
                    {m.uploadedByName && (
                      <div style={{ fontSize: 11.5, color: '#475569', marginTop: 4 }}>By: <strong>{m.uploadedByName}</strong></div>
                    )}
                    {m.description && <div style={{ fontSize: 12, marginTop: 2 }}>{m.description}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {bookings.map((b) => (
            <div key={b.id} style={{ ...uiStyles.card, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <strong>Booking #{b.id} — {b.propertyName} (Bed {b.bedNumber})</strong>
                <div style={{ fontSize: 13, color: '#64748b' }}>Tenant: {b.tenantName} • Status: <span style={statusStyle(b.status)}>{b.status}</span></div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {b.status === 'CONFIRMED' && (
                  <button style={uiStyles.btnSuccess} onClick={() => handleMoveIn(b.id)}>
                    Verify Key Handover &amp; Move-In
                  </button>
                )}
                {(b.status === 'ACTIVE' || b.status === 'NOTICE') && (
                  <button style={uiStyles.btnDanger} onClick={() => handleMoveOut(b.id)}>
                    Complete Move-Out Inspection
                  </button>
                )}
                <button
                  style={bookingAuditMedia.bookingId === b.id ? uiStyles.btnPrimary : uiStyles.btnSecondary}
                  onClick={() => openBookingAudit(b)}
                >
                  📸 Audit Photos
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'support' && <SupportChatPanel roleLabel="Field Agent" />}
    </AppShell>
  );
};

export default AgentDashboard;
