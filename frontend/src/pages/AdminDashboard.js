import React, { useState, useEffect } from 'react';
import { adminAPI, propertyAPI, maintenanceAPI, bookingAPI, operationsAPI, financeAPI, supportAPI, resolveMediaUrl } from '../services/api';
import { AppShell, uiStyles, statusStyle } from '../components/AppShell';
import { HyderabadSkyline } from '../components/HeritageMotifs';

const TABS = [
  { key: 'dashboard', label: '📊 Overview' },
  { key: 'properties', label: '🏠 Property Approvals' },
  { key: 'photos', label: '📸 Photo Moderation' },
  { key: 'users', label: '👥 Users' },
  { key: 'bookings', label: '🛏️ Bookings & Rent' },
  { key: 'maintenance', label: '🔧 Maintenance Dispatch' },
  { key: 'disputes', label: '⚖️ Disputes & Audit Logs' },
  { key: 'support', label: '💬 Support Inbox' },
];

const AdminDashboard = () => {
  const [tab, setTab] = useState('dashboard');
  const [msg, setMsg] = useState('');
  const [stats, setStats] = useState({});
  const [users, setUsers] = useState([]);
  const [agents, setAgents] = useState([]);
  const [properties, setProperties] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [assignAgentMap, setAssignAgentMap] = useState({});
  const [disputes, setDisputes] = useState([]);
  const [disputeNotes, setDisputeNotes] = useState({});
  const [auditLogs, setAuditLogs] = useState([]);

  // Safe Photo Moderation state
  const [selectedPropId, setSelectedPropId] = useState('');
  const [selectedPropDetail, setSelectedPropDetail] = useState(null);
  const [photoAddForm, setPhotoAddForm] = useState({ targetType: 'PROPERTY_GALLERY', targetId: '', photoUrl: '', reason: '' });
  const [removeReason, setRemoveReason] = useState('');
  const [auditMediaList, setAuditMediaList] = useState([]);
  const [auditModReason, setAuditModReason] = useState({});

  // Direct Support Inbox state
  const [supportThreads, setSupportThreads] = useState([]);
  const [activeSupportUser, setActiveSupportUser] = useState(null);
  const [supportMessages, setSupportMessages] = useState([]);
  const [supportReply, setSupportReply] = useState('');
  const [newUserForm, setNewUserForm] = useState({ fullName: '', email: '', phone: '', password: '', role: 'LANDLORD' });

  useEffect(() => { loadDashboard(); }, []);
  useEffect(() => {
    if (tab === 'users') loadUsers();
    if (tab === 'properties') loadProperties();
    if (tab === 'photos') { loadProperties(); loadAuditMedia(); }
    if (tab === 'bookings') { loadBookings(); loadPayments(); }
    if (tab === 'maintenance') { loadTickets(); loadAgents(); }
    if (tab === 'disputes') { loadDisputes(); loadAuditLogs(); }
    if (tab === 'support') { loadSupportThreads(); loadUsers(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const loadDashboard = async () => { try { setStats((await adminAPI.dashboard()).data); } catch (e) {} };
  const loadUsers = async () => { try { setUsers((await adminAPI.users()).data); } catch (e) {} };
  const loadAgents = async () => { try { setAgents((await adminAPI.agents()).data); } catch (e) {} };
  const loadProperties = async () => { try { setProperties((await propertyAPI.allAdmin()).data); } catch (e) {} };
  const loadBookings = async () => { try { setBookings((await bookingAPI.allBookings()).data); } catch (e) {} };
  const loadPayments = async () => { try { setPayments((await financeAPI.allRent()).data); } catch (e) {} };
  const loadTickets = async () => { try { setTickets((await maintenanceAPI.all()).data); } catch (e) {} };
  const loadDisputes = async () => { try { setDisputes((await operationsAPI.myDisputes()).data); } catch (e) {} };
  const loadAuditLogs = async () => { try { setAuditLogs((await adminAPI.auditLogs()).data); } catch (e) {} };
  const loadAuditMedia = async () => { try { setAuditMediaList((await adminAPI.allAuditMedia()).data); } catch (e) {} };
  const loadSupportThreads = async () => { try { setSupportThreads((await supportAPI.threads()).data || []); } catch (e) {} };

  const openSupportThread = async (target) => {
    setActiveSupportUser(target);
    try {
      const res = await supportAPI.threadByUser(target.userId || target.id);
      setSupportMessages(res.data || []);
      loadSupportThreads();
    } catch (err) {
      setMsg('❌ ' + (err.response?.data?.message || 'Failed to load support thread'));
    }
  };

  const sendAdminReply = async (e) => {
    e.preventDefault();
    if (!activeSupportUser || !supportReply.trim()) return;
    const targetId = activeSupportUser.userId || activeSupportUser.id;
    try {
      const res = await supportAPI.replyToUser(targetId, supportReply.trim());
      setSupportMessages((prev) => [...prev, res.data]);
      setSupportReply('');
      loadSupportThreads();
    } catch (err) {
      setMsg('❌ ' + (err.response?.data?.message || 'Reply failed'));
    }
  };

  const loadPropDetail = async (id) => {
    setSelectedPropId(id);
    if (!id) {
      setSelectedPropDetail(null);
      return;
    }
    try {
      const res = await propertyAPI.getById(id);
      setSelectedPropDetail(res.data);
      setPhotoAddForm((prev) => ({ ...prev, targetType: 'PROPERTY_GALLERY', targetId: String(id) }));
    } catch {
      setMsg('❌ Failed to load property photos');
    }
  };

  const handleAdminPhotoUpload = async (file) => {
    setMsg('⏳ Uploading photo...');
    try {
      const res = await operationsAPI.uploadFile(file);
      setPhotoAddForm((prev) => ({ ...prev, photoUrl: res.data.url }));
      setMsg('✅ Photo uploaded! Click Add Photo to attach it.');
    } catch (err) {
      setMsg('❌ ' + (err.response?.data?.message || err.message || 'Photo upload failed'));
    }
  };

  const addListingPhoto = async (e) => {
    e.preventDefault();
    if (!photoAddForm.targetId || !photoAddForm.photoUrl) {
      return setMsg('❌ Select target and upload/enter a photo URL');
    }
    try {
      await adminAPI.addListingPhoto({
        targetType: photoAddForm.targetType,
        targetId: Number(photoAddForm.targetId),
        photoUrl: photoAddForm.photoUrl,
        reason: photoAddForm.reason || 'Admin added photo',
      });
      setMsg('✅ Listing photo added & logged in Audit Logs.');
      setPhotoAddForm((prev) => ({ ...prev, photoUrl: '', reason: '' }));
      loadPropDetail(selectedPropId);
    } catch (err) {
      setMsg('❌ ' + (err.response?.data?.message || 'Failed to add photo'));
    }
  };

  const removeListingPhoto = async (targetType, targetId, photoUrl) => {
    const reason = removeReason.trim();
    if (!reason) {
      return setMsg('❌ Enter a Moderation Reason before removing a photo (required for Audit Log & Owner Notification).');
    }
    try {
      await adminAPI.removeListingPhoto({ targetType, targetId, photoUrl, reason });
      setMsg('✅ Photo removed, Landlord notified, and logged in Audit Logs.');
      loadPropDetail(selectedPropId);
    } catch (err) {
      setMsg('❌ ' + (err.response?.data?.message || 'Failed to remove photo'));
    }
  };

  const toggleAuditMediaVisibility = async (media) => {
    const nextHidden = !media.hiddenByAdmin;
    const reason = (auditModReason[media.id] || '').trim();
    if (nextHidden && !reason) {
      return setMsg('❌ Enter a moderation reason before hiding evidence media.');
    }
    try {
      await adminAPI.moderateAuditMedia(media.id, { hidden: nextHidden, reason: reason || 'Restored by Admin' });
      setMsg(nextHidden ? '🙈 Audit photo hidden from public view (evidence preserved).' : '👁️ Audit photo restored.');
      loadAuditMedia();
    } catch (err) {
      setMsg('❌ ' + (err.response?.data?.message || 'Moderation failed'));
    }
  };

  const deleteAuditMedia = async (media) => {
    const reason = (auditModReason[media.id] || '').trim();
    if (!reason) {
      return setMsg('❌ Enter a reason before permanently deleting an audit photo.');
    }
    if (!window.confirm(`Permanently delete photo #${media.id}? This will be recorded in Audit Logs and blocked if a dispute is OPEN.`)) {
      return;
    }
    try {
      await adminAPI.deleteAuditMedia(media.id, reason);
      setMsg('🗑️ Audit photo permanently deleted & logged in Audit Logs.');
      loadAuditMedia();
    } catch (err) {
      setMsg('❌ ' + (err.response?.data?.message || 'Delete failed'));
    }
  };

  const updatePropStatus = async (id, status) => {
    try {
      await propertyAPI.updateStatus(id, status);
      setMsg(`✅ Property marked ${status}.`);
      loadProperties();
      loadDashboard();
    } catch (e) { setMsg('❌ ' + (e.response?.data?.message || 'Status update failed')); }
  };

  const deleteProp = async (p) => {
    if (!window.confirm(`Permanently remove "${p.name}"? (Blocked if bookings/leases exist — use Pause or Reject instead.)`)) return;
    try {
      await propertyAPI.deleteProperty(p.id);
      setMsg(`🗑️ "${p.name}" permanently deleted.`);
      loadProperties();
      loadDashboard();
    } catch (err) {
      setMsg('❌ ' + (err.response?.data?.message || 'Delete failed'));
    }
  };

  const toggleUserStatus = async (u) => {
    const next = u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await adminAPI.updateUserStatus(u.id, next);
      setMsg(`User ${u.fullName} is now ${next}.`);
      loadUsers();
    } catch (e) {}
  };

  const assignTicket = async (ticketId) => {
    const agentId = assignAgentMap[ticketId];
    if (!agentId) return setMsg('❌ Select a Field Agent first');
    try {
      await maintenanceAPI.assign(ticketId, Number(agentId));
      setMsg('✅ Field Agent assigned!');
      loadTickets();
    } catch (e) { setMsg('❌ Assignment failed'); }
  };

  const resolveDispute = async (id, status) => {
    const notes = disputeNotes[id] || '';
    if (!notes.trim()) return setMsg('❌ Enter human review decision notes first');
    try {
      await operationsAPI.resolveDispute(id, { status, adminResolutionNotes: notes });
      setMsg(`✅ Dispute resolved (${status})`);
      loadDisputes();
    } catch (e) {}
  };

  return (
    <AppShell title="Admin Control Center" accentColor="#0f172a" tabs={TABS} activeTab={tab} onTabChange={setTab} alertMsg={msg} onClearAlert={() => setMsg('')}>
      <div style={{ ...uiStyles.card, position: 'relative', overflow: 'hidden', background: 'linear-gradient(125deg, #0b1120 0%, #1e3a8a 60%, #9a3412 100%)', color: '#fff', padding: '14px 20px', marginBottom: 16 }}>
        <HyderabadSkyline opacity={0.16} style={{ height: 68 }} />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: '#fde68a', textTransform: 'uppercase', letterSpacing: 0.6 }}>🇮🇳 Platform Command &amp; Governance • Hyderabad HQ</div>
          <div style={{ fontSize: 13.8, opacity: 0.94, marginTop: 2 }}>Approve verified listings, safeguard Aadhaar KYC &amp; audit logs, moderate photos, and resolve disputes cleanly.</div>
        </div>
      </div>

      {tab === 'dashboard' && (
        <div className="rm-stagger" style={uiStyles.statGrid}>
          {[
            { label: 'Total Users', val: stats.totalUsers, color: '#1d4ed8' },
            { label: 'Tenants', val: stats.tenants, color: '#16a34a' },
            { label: 'Landlords', val: stats.landlords, color: '#7c3aed' },
            { label: 'Field Agents', val: stats.fieldAgents, color: '#d97706' },
            { label: 'Total Properties', val: stats.totalProperties, color: '#0f172a' },
            { label: 'Pending Approvals', val: stats.pendingApprovals, color: '#dc2626' },
            { label: 'Available Beds', val: `${stats.availableBeds ?? 0}/${stats.totalBeds ?? 0}`, color: '#0284c7' },
            { label: 'Open Disputes', val: stats.openDisputes, color: '#b91c1c' },
          ].map((s) => (
            <div key={s.label} className="rm-stat-card" style={{ ...uiStyles.card, textAlign: 'center', marginBottom: 0, borderTop: `4px solid ${s.color}` }}>
              <div style={{ fontSize: 30, fontWeight: 800, color: s.color }}>{s.val ?? '—'}</div>
              <div style={{ fontSize: 13, color: '#64748b' }}>{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'properties' && (
        <div className="rm-stagger">
          <h3>All Properties & Approval Queue</h3>
          {properties.map((p) => (
            <div key={p.id} className="card-3d" style={uiStyles.card}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <strong style={{ fontSize: 16 }}>{p.name}</strong> — {p.area}, {p.city}
                  <div style={{ fontSize: 13, color: '#64748b' }}>Owner: {p.landlordName} • Beds: {p.availableBeds}/{p.totalBeds}</div>
                  {p.verificationNotes && <div style={{ fontSize: 12.5, color: '#1e40af', marginTop: 4 }}>Agent Report: {p.verificationNotes}</div>}
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={statusStyle(p.status)}>{p.status}</span>
                  {p.status !== 'APPROVED' && (
                    <button style={uiStyles.btnSuccess} onClick={() => updatePropStatus(p.id, 'APPROVED')}>Approve & Publish</button>
                  )}
                  {p.status === 'APPROVED' && (
                    <button style={{ ...uiStyles.btnSecondary, color: '#92400e', borderColor: '#fcd34d', background: '#fffbeb' }} onClick={() => updatePropStatus(p.id, 'INACTIVE')}>
                      ⏸️ Pause (Maintenance)
                    </button>
                  )}
                  {p.status !== 'REJECTED' && (
                    <button style={uiStyles.btnDanger} onClick={() => updatePropStatus(p.id, 'REJECTED')}>Reject</button>
                  )}
                  <button style={{ ...uiStyles.btnDanger, background: '#7f1d1d' }} onClick={() => deleteProp(p)} title="Delete demolished or unused listing">
                    🗑️ Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'photos' && (
        <div>
          <div style={uiStyles.card}>
            <h3 style={{ marginTop: 0 }}>📸 Listing Photo Moderation (Property, Room &amp; Bed Photos)</h3>
            <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 0 }}>
              Add or remove listing photos safely. Every change records an <strong>Audit Log</strong> and notifies the Property Owner.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, marginBottom: 14 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>1. Select Property</label>
                <select value={selectedPropId} onChange={(e) => loadPropDetail(e.target.value)} style={uiStyles.input}>
                  <option value="">Choose Property...</option>
                  {properties.map((p) => (
                    <option key={p.id} value={String(p.id)}>#{p.id} - {p.name} ({p.area})</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Moderation Reason (Required to Remove)</label>
                <input
                  placeholder="e.g. Blurry photo / Wrong property / Replaced after visit"
                  value={removeReason}
                  onChange={(e) => setRemoveReason(e.target.value)}
                  style={uiStyles.input}
                />
              </div>
            </div>

            {selectedPropDetail && (
              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 14 }}>
                <form onSubmit={addListingPhoto} style={{ background: '#f8fafc', padding: 12, borderRadius: 10, border: '1px solid #e2e8f0', marginBottom: 16 }}>
                  <strong style={{ fontSize: 13.5 }}>➕ Add Photo to {selectedPropDetail.name}</strong>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 8, marginTop: 8 }}>
                    <select
                      value={`${photoAddForm.targetType}:${photoAddForm.targetId}`}
                      onChange={(e) => {
                        const [tt, tid] = e.target.value.split(':');
                        setPhotoAddForm({ ...photoAddForm, targetType: tt, targetId: tid });
                      }}
                      style={{ ...uiStyles.input, marginBottom: 0 }}
                    >
                      <option value={`PROPERTY_COVER:${selectedPropDetail.id}`}>House Cover Photo</option>
                      <option value={`PROPERTY_GALLERY:${selectedPropDetail.id}`}>House Gallery Photo</option>
                      {(selectedPropDetail.rooms || []).map((r) => (
                        <option key={`r-${r.id}`} value={`ROOM:${r.id}`}>Room {r.roomNumber} Gallery</option>
                      ))}
                      {(selectedPropDetail.rooms || []).flatMap((r) =>
                        (r.beds || []).map((b) => (
                          <option key={`b-${b.id}`} value={`BED:${b.id}`}>Room {r.roomNumber} → Bed {b.bedNumber}</option>
                        ))
                      )}
                    </select>
                    <input type="file" accept="image/*" onChange={(e) => e.target.files[0] && handleAdminPhotoUpload(e.target.files[0])} style={{ ...uiStyles.input, marginBottom: 0 }} />
                    <input
                      placeholder="Photo URL (auto-filled on upload)"
                      value={photoAddForm.photoUrl}
                      onChange={(e) => setPhotoAddForm({ ...photoAddForm, photoUrl: e.target.value })}
                      style={{ ...uiStyles.input, marginBottom: 0 }}
                    />
                    <input
                      placeholder="Note / Reason (optional)"
                      value={photoAddForm.reason}
                      onChange={(e) => setPhotoAddForm({ ...photoAddForm, reason: e.target.value })}
                      style={{ ...uiStyles.input, marginBottom: 0 }}
                    />
                    <button type="submit" style={uiStyles.btnPrimary}>➕ Add Photo</button>
                  </div>
                </form>

                <div style={{ marginBottom: 14 }}>
                  <strong style={{ fontSize: 13 }}>🏠 House Photos</strong>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 8 }}>
                    {selectedPropDetail.coverPhotoUrl && (
                      <div style={{ border: '2px solid #2563eb', borderRadius: 8, padding: 6, width: 150, background: '#eff6ff' }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: '#1d4ed8' }}>COVER PHOTO</span>
                        <img src={resolveMediaUrl(selectedPropDetail.coverPhotoUrl)} alt="Cover" style={{ width: '100%', height: 86, objectFit: 'cover', borderRadius: 6, margin: '4px 0' }} />
                        <button type="button" style={{ ...uiStyles.btnDanger, width: '100%', padding: '4px 8px', fontSize: 11.5 }} onClick={() => removeListingPhoto('PROPERTY_COVER', selectedPropDetail.id, selectedPropDetail.coverPhotoUrl)}>
                          🗑️ Remove Cover
                        </button>
                      </div>
                    )}
                    {(selectedPropDetail.photoUrls || '').split(',').map((u) => u.trim()).filter(Boolean).map((u, idx) => (
                      <div key={idx} style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: 6, width: 150, background: '#fff' }}>
                        <span style={{ fontSize: 11, color: '#475569' }}>Gallery #{idx + 1}</span>
                        <img src={resolveMediaUrl(u)} alt="House" style={{ width: '100%', height: 86, objectFit: 'cover', borderRadius: 6, margin: '4px 0' }} />
                        <button type="button" style={{ ...uiStyles.btnDanger, width: '100%', padding: '4px 8px', fontSize: 11.5 }} onClick={() => removeListingPhoto('PROPERTY_GALLERY', selectedPropDetail.id, u)}>
                          🗑️ Remove
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {(selectedPropDetail.rooms || []).map((r) => (
                  <div key={r.id} style={{ marginBottom: 12, padding: 10, background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                    <strong style={{ fontSize: 13 }}>🚪 Room {r.roomNumber} ({r.roomType})</strong>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                      {(r.photoUrls || '').split(',').map((u) => u.trim()).filter(Boolean).map((u, idx) => (
                        <div key={idx} style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: 6, width: 140, background: '#fff' }}>
                          <img src={resolveMediaUrl(u)} alt="Room" style={{ width: '100%', height: 74, objectFit: 'cover', borderRadius: 6, marginBottom: 4 }} />
                          <button type="button" style={{ ...uiStyles.btnDanger, width: '100%', padding: '4px 6px', fontSize: 11 }} onClick={() => removeListingPhoto('ROOM', r.id, u)}>
                            🗑️ Remove
                          </button>
                        </div>
                      ))}
                      {(r.beds || []).map((b) => (b.photoUrl || b.photoUrls) && (
                        <div key={b.id} style={{ border: '1px solid #93c5fd', borderRadius: 8, padding: 6, width: 150, background: '#eff6ff' }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: '#1e40af' }}>Bed {b.bedNumber}</span>
                          {b.photoUrl && (
                            <>
                              <img src={resolveMediaUrl(b.photoUrl)} alt={b.bedNumber} style={{ width: '100%', height: 74, objectFit: 'cover', borderRadius: 6, margin: '4px 0' }} />
                              <button type="button" style={{ ...uiStyles.btnDanger, width: '100%', padding: '4px 6px', fontSize: 11 }} onClick={() => removeListingPhoto('BED', b.id, b.photoUrl)}>
                                🗑️ Remove Bed Photo
                              </button>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={uiStyles.card}>
            <h3 style={{ marginTop: 0 }}>🛡️ Audit &amp; Dispute Evidence Photos (Hide or Delete with Reason)</h3>
            <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 0 }}>
              Hide inappropriate uploads anytime or permanently delete non-disputed photos with a logged reason. (Deletion is blocked automatically while a booking dispute is <strong>OPEN</strong>.)
            </p>
            {auditMediaList.length === 0 && <p style={{ color: '#64748b' }}>No audit media uploaded yet.</p>}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
              {auditMediaList.map((m) => (
                <div key={m.id} style={{ border: m.hiddenByAdmin ? '2px solid #dc2626' : '1px solid #cbd5e1', borderRadius: 10, padding: 10, background: m.hiddenByAdmin ? '#fef2f2' : '#fff' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span style={statusStyle(m.photoType)}>{m.photoType}</span>
                    <span style={statusStyle(m.hiddenByAdmin ? 'REJECTED' : 'APPROVED')}>
                      {m.hiddenByAdmin ? 'HIDDEN' : 'VISIBLE'}
                    </span>
                  </div>
                  {m.photoUrl && (
                    <a href={resolveMediaUrl(m.photoUrl)} target="_blank" rel="noreferrer">
                      <img src={resolveMediaUrl(m.photoUrl)} alt={m.photoType} style={{ width: '100%', height: 120, objectFit: 'cover', borderRadius: 6, opacity: m.hiddenByAdmin ? 0.5 : 1 }} />
                    </a>
                  )}
                  <div style={{ fontSize: 12, color: '#475569', marginTop: 6 }}>
                    By: <strong>{m.uploadedByName || 'User'}</strong> ({m.uploadedByRole || 'N/A'})
                    {m.bookingId ? ` • Booking #${m.bookingId}` : ''}
                    {m.propertyId ? ` • Prop #${m.propertyId}` : ''}
                  </div>
                  {m.description && <div style={{ fontSize: 12, marginTop: 2 }}>{m.description}</div>}
                  {m.hiddenByAdmin && m.moderationReason && (
                    <div style={{ fontSize: 11.5, color: '#b91c1c', marginTop: 4 }}>Reason: {m.moderationReason}</div>
                  )}
                  <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                    <input
                      placeholder="Reason (required for Hide/Delete)..."
                      value={auditModReason[m.id] || ''}
                      onChange={(e) => setAuditModReason({ ...auditModReason, [m.id]: e.target.value })}
                      style={{ ...uiStyles.input, marginBottom: 0, flex: '1 1 140px', fontSize: 12, padding: '6px 8px' }}
                    />
                    <button
                      type="button"
                      style={m.hiddenByAdmin ? uiStyles.btnSuccess : uiStyles.btnSecondary}
                      onClick={() => toggleAuditMediaVisibility(m)}
                    >
                      {m.hiddenByAdmin ? '👁️ Restore' : '🙈 Hide'}
                    </button>
                    <button
                      type="button"
                      style={uiStyles.btnDanger}
                      onClick={() => deleteAuditMedia(m)}
                    >
                      🗑️ Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div>
          <div style={uiStyles.card}>
            <h3 style={{ marginTop: 0 }}>➕ Create User (Tenant / Landlord / Field Agent)</h3>
            <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 0 }}>
              Create an account directly for users who need help signing up. Users can sign in using their Email OR 10-digit Phone Number.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const res = await adminAPI.createUser(newUserForm);
                  setMsg(`✅ Created ${res.data.role} account: ${res.data.fullName} (${res.data.email})`);
                  setNewUserForm({ fullName: '', email: '', phone: '', password: '', role: 'LANDLORD' });
                  loadUsers();
                } catch (err) {
                  setMsg('❌ ' + (err.response?.data?.message || 'Failed to create user'));
                }
              }}
              style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8, alignItems: 'center' }}
            >
              <input required placeholder="Full Name" value={newUserForm.fullName} onChange={(e) => setNewUserForm({ ...newUserForm, fullName: e.target.value })} style={{ ...uiStyles.input, marginBottom: 0 }} />
              <input type="email" required placeholder="Email ID" value={newUserForm.email} onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })} style={{ ...uiStyles.input, marginBottom: 0 }} />
              <input placeholder="Phone Number (10 digits)" value={newUserForm.phone} onChange={(e) => setNewUserForm({ ...newUserForm, phone: e.target.value })} style={{ ...uiStyles.input, marginBottom: 0 }} />
              <select value={newUserForm.role} onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value })} style={{ ...uiStyles.input, marginBottom: 0 }}>
                <option value="LANDLORD">Landlord</option>
                <option value="TENANT">Tenant</option>
                <option value="FIELD_AGENT">Field Agent</option>
              </select>
              <input type="password" required minLength={6} placeholder="Password (6+ chars)" value={newUserForm.password} onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })} style={{ ...uiStyles.input, marginBottom: 0 }} />
              <button type="submit" style={uiStyles.btnSuccess}>Create Account</button>
            </form>
          </div>

          <div style={uiStyles.card}>
            <h3 style={{ marginTop: 0 }}>Platform Users ({users.length})</h3>
            {users.map((u) => (
              <div key={u.id} style={{ padding: '12px 0', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div className="rm-wrap-anywhere" style={{ flex: '1 1 240px' }}>
                  <strong>{u.fullName}</strong> <span style={{ fontSize: 12.5, color: '#64748b' }}>({u.email}{u.phone ? ` • ${u.phone}` : ''})</span>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 4 }}>
                    <span style={statusStyle(u.role)}>{u.role}</span>
                    {u.aadhaarStatus && u.aadhaarStatus !== 'UNVERIFIED' && (
                      <span style={statusStyle(u.aadhaarStatus === 'VERIFIED' ? 'APPROVED' : 'PENDING')}>
                        Aadhaar: {u.aadhaarStatus}{u.aadhaarLast4 ? ` (••${u.aadhaarLast4})` : ''}
                      </span>
                    )}
                    {u.aadhaarDocUrl && (
                      <a href={resolveMediaUrl(u.aadhaarDocUrl)} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: '#1d4ed8' }}>
                        View Aadhaar Doc
                      </a>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  {u.role === 'TENANT' && u.aadhaarStatus === 'SUBMITTED' && (
                    <button
                      style={uiStyles.btnSuccess}
                      onClick={async () => {
                        await adminAPI.verifyAadhaar(u.id, 'VERIFIED');
                        setMsg(`✅ Verified Aadhaar for ${u.fullName}`);
                        loadUsers();
                      }}
                    >
                      Verify Aadhaar
                    </button>
                  )}
                  <span style={statusStyle(u.status)}>{u.status}</span>
                  {u.role !== 'ADMIN' && (
                    <>
                      <button
                        style={uiStyles.btnSecondary}
                        onClick={async () => {
                          const nextEmail = window.prompt(`Enter new Email ID for ${u.fullName} (current: ${u.email}):`, u.email);
                          if (!nextEmail || nextEmail.trim().toLowerCase() === u.email.toLowerCase()) return;
                          try {
                            await adminAPI.updateUserEmail(u.id, nextEmail.trim());
                            setMsg(`✉️ Updated email for ${u.fullName} to ${nextEmail.trim().toLowerCase()}`);
                            loadUsers();
                          } catch (err) {
                            setMsg('❌ ' + (err.response?.data?.message || 'Email update failed'));
                          }
                        }}
                      >
                        ✉️ Change Email
                      </button>
                      <button
                        style={uiStyles.btnSecondary}
                        onClick={async () => {
                          const pwd = window.prompt(`Enter a new temporary password (minimum 6 characters) for ${u.fullName} (${u.email}):`);
                          if (!pwd) return;
                          if (pwd.trim().length < 6) return setMsg('❌ Temporary password must be at least 6 characters.');
                          try {
                            await adminAPI.resetUserPassword(u.id, pwd.trim());
                            setMsg(`🔑 Password reset for ${u.fullName}! Share the temporary password securely.`);
                          } catch (err) {
                            setMsg('❌ ' + (err.response?.data?.message || 'Password reset failed'));
                          }
                        }}
                      >
                        🔑 Reset Password
                      </button>
                      <button style={uiStyles.btnSecondary} onClick={() => toggleUserStatus(u)}>
                        {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'bookings' && (
        <div className="rm-grid-2" style={{ gap: 18 }}>
          <div style={uiStyles.card}>
            <h3 style={{ marginTop: 0 }}>All Bookings ({bookings.length})</h3>
            {bookings.map((b) => (
              <div key={b.id} style={{ padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
                <strong>#{b.id} {b.propertyName} ({b.bedNumber})</strong> — {b.tenantName}
                <span style={{ ...statusStyle(b.status), marginLeft: 8 }}>{b.status}</span>
              </div>
            ))}
          </div>
          <div style={uiStyles.card}>
            <h3 style={{ marginTop: 0 }}>Rent Ledger ({payments.length})</h3>
            {payments.map((p) => (
              <div key={p.id} style={{ padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
                <strong>{p.tenantName}</strong> — {p.billingMonth} (₹{p.amountPaid}/₹{p.amountDue})
                <span style={{ ...statusStyle(p.status), marginLeft: 8 }}>{p.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'maintenance' && (
        <div style={uiStyles.card}>
          <h3 style={{ marginTop: 0 }}>Maintenance Tickets & Agent Assignment</h3>
          {tickets.map((t) => (
            <div key={t.id} style={{ padding: 12, borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <strong>#{t.id} {t.title}</strong> ({t.propertyName}) — {t.category} • Priority: {t.priority}
                <div style={{ fontSize: 12, color: '#64748b' }}>Tenant: {t.tenantName} • Assigned: {t.assignedAgentName || 'Unassigned'}</div>
                {t.photoUrl && (
                  <a href={resolveMediaUrl(t.photoUrl)} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: '#1d4ed8' }}>
                    📷 View Issue Photo
                  </a>
                )}
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span style={statusStyle(t.status)}>{t.status}</span>
                {t.status === 'OPEN' && (
                  <>
                    <select value={assignAgentMap[t.id] || ''} onChange={(e) => setAssignAgentMap({ ...assignAgentMap, [t.id]: e.target.value })} style={{ ...uiStyles.input, width: 170, marginBottom: 0 }}>
                      <option value="">Assign Agent...</option>
                      {agents.map((a) => <option key={a.id} value={a.id}>{a.fullName}</option>)}
                    </select>
                    <button style={uiStyles.btnPrimary} onClick={() => assignTicket(t.id)}>Assign</button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'disputes' && (
        <div className="rm-grid-2" style={{ gap: 18 }}>
          <div style={uiStyles.card}>
            <h3 style={{ marginTop: 0 }}>Deposit & Booking Disputes (Human Review)</h3>
            {disputes.length === 0 && <p style={{ color: '#64748b' }}>No disputes raised.</p>}
            {disputes.map((d) => (
              <div key={d.id} style={{ padding: 12, border: '1px solid #e2e8f0', borderRadius: 8, marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{d.title}</strong>
                  <span style={statusStyle(d.status)}>{d.status}</span>
                </div>
                <div style={{ fontSize: 12.5, color: '#475569', margin: '4px 0' }}>{d.description} (₹{d.disputedAmount || 0})</div>
                {d.status === 'OPEN' && (
                  <div style={{ marginTop: 8 }}>
                    <input placeholder="Human review decision notes..." value={disputeNotes[d.id] || ''} onChange={(e) => setDisputeNotes({ ...disputeNotes, [d.id]: e.target.value })} style={uiStyles.input} />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button style={uiStyles.btnSuccess} onClick={() => resolveDispute(d.id, 'RESOLVED_TENANT_FAVOR')}>Favor Tenant</button>
                      <button style={uiStyles.btnPrimary} onClick={() => resolveDispute(d.id, 'RESOLVED_LANDLORD_FAVOR')}>Favor Landlord</button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div style={uiStyles.card}>
            <h3 style={{ marginTop: 0 }}>System Audit Logs</h3>
            <div style={{ maxHeight: 420, overflowY: 'auto' }}>
              {auditLogs.map((l) => (
                <div key={l.id} style={{ padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: 12.5 }}>
                  <strong>{l.action}</strong> by {l.actorEmail} ({l.actorRole})
                  <div style={{ color: '#64748b' }}>{l.details}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'support' && (
        <div className="rm-grid-2" style={{ gap: 18 }}>
          <div style={uiStyles.card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h3 style={{ margin: 0 }}>💬 Direct Member Conversations ({supportThreads.length})</h3>
              <button type="button" style={uiStyles.btnSecondary} onClick={loadSupportThreads}>🔄 Refresh</button>
            </div>
            {supportThreads.length === 0 && (
              <p style={{ color: '#64748b', fontSize: 13 }}>No active support threads yet. Pick any member below to message directly.</p>
            )}
            {supportThreads.map((th) => {
              const isSelected = activeSupportUser && Number(activeSupportUser.userId || activeSupportUser.id) === Number(th.userId);
              return (
                <div
                  key={th.userId}
                  onClick={() => openSupportThread(th)}
                  style={{
                    padding: 10,
                    borderRadius: 8,
                    border: `1px solid ${isSelected ? '#2563eb' : '#e2e8f0'}`,
                    background: isSelected ? '#eff6ff' : '#fff',
                    marginBottom: 8,
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <strong>{th.userName} ({th.userRole})</strong>
                    {th.unreadCount > 0 && (
                      <span style={{ ...uiStyles.badge, background: '#fee2e2', color: '#991b1b' }}>{th.unreadCount} new</span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{th.lastMessage}</div>
                </div>
              );
            })}

            <div style={{ marginTop: 14, borderTop: '1px solid #e2e8f0', paddingTop: 12 }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Start Chat with Any User</div>
              <select
                style={{ ...uiStyles.input, marginBottom: 0 }}
                value=""
                onChange={(e) => {
                  const chosen = users.find((u) => String(u.id) === e.target.value);
                  if (chosen) openSupportThread({ userId: chosen.id, userName: chosen.fullName, userRole: chosen.role, userEmail: chosen.email });
                }}
              >
                <option value="">Select Tenant / Landlord / Field Agent...</option>
                {users.filter((u) => u.role !== 'ADMIN').map((u) => (
                  <option key={u.id} value={u.id}>{u.fullName} ({u.role}) — {u.email}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={uiStyles.card}>
            {!activeSupportUser ? (
              <div style={{ padding: '3rem 1rem', textAlign: 'center', color: '#64748b' }}>
                Select a conversation on the left to view messages and reply directly.
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <div>
                    <h3 style={{ margin: 0 }}>{activeSupportUser.userName}</h3>
                    <div style={{ fontSize: 12, color: '#64748b' }}>{activeSupportUser.userRole} {activeSupportUser.userEmail ? `• ${activeSupportUser.userEmail}` : ''}</div>
                  </div>
                  <button type="button" style={uiStyles.btnSecondary} onClick={() => openSupportThread(activeSupportUser)}>↻ Reload</button>
                </div>

                <div style={{ maxHeight: 360, minHeight: 220, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 8, padding: 10, background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
                  {supportMessages.length === 0 && (
                    <div style={{ textAlign: 'center', color: '#64748b', fontSize: 13, marginTop: 40 }}>No messages yet. Send the first message!</div>
                  )}
                  {supportMessages.map((m) => {
                    const isAdmin = m.senderRole === 'ADMIN';
                    return (
                      <div
                        key={m.id}
                        style={{
                          alignSelf: isAdmin ? 'flex-end' : 'flex-start',
                          maxWidth: '82%',
                          background: isAdmin ? '#dbeafe' : '#fff',
                          border: '1px solid #cbd5e1',
                          borderRadius: 8,
                          padding: '7px 10px',
                        }}
                      >
                        <div style={{ fontSize: 11, fontWeight: 700, color: isAdmin ? '#1d4ed8' : '#334155' }}>
                          {isAdmin ? 'Admin (You)' : `${m.senderName} (${m.senderRole})`}
                        </div>
                        <div style={{ fontSize: 13, whiteSpace: 'pre-wrap' }}>{m.message}</div>
                        <div style={{ fontSize: 10.5, color: '#64748b', textAlign: 'right', marginTop: 2 }}>
                          {m.createdAt ? new Date(m.createdAt).toLocaleString('en-IN') : ''}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <form onSubmit={sendAdminReply} style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="form-control"
                    style={{ ...uiStyles.input, flex: 1, marginBottom: 0 }}
                    placeholder={`Reply to ${activeSupportUser.userName}...`}
                    value={supportReply}
                    onChange={(e) => setSupportReply(e.target.value)}
                    maxLength={2000}
                  />
                  <button type="submit" style={uiStyles.btnPrimary} disabled={!supportReply.trim()}>Send Reply</button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
};

export default AdminDashboard;
