import React, { useState, useEffect, useRef } from 'react';
import { propertyAPI, bookingAPI, financeAPI, roommateAPI, maintenanceAPI, operationsAPI, paymentGatewayAPI, aiAPI, resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { AppShell, uiStyles, statusStyle } from '../components/AppShell';
import PaymentCheckoutModal from '../components/PaymentCheckoutModal';
import PropertyMapCard from '../components/PropertyMapCard';
import ComparePropertiesModal from '../components/ComparePropertiesModal';
import { HyderabadSkyline, PropertyCoverStage, PropertySkeletonGrid } from '../components/HeritageMotifs';
import SupportChatPanel from '../components/SupportChatPanel';
import { printPaymentReceipt } from '../utils/receiptPrinter';

const TenantDashboard = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [tab, setTab] = useState('search');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const tabs = [
    { key: 'search', label: `🔍 ${t('tabSearch')}` },
    { key: 'roommates', label: `🤝 ${t('tabRoommates')}` },
    { key: 'bookings', label: `🛏️ ${t('tabBookings')}` },
    { key: 'rent', label: `💰 ${t('tabRent')}` },
    { key: 'tickets', label: `🔧 ${t('tabTickets')}` },
    { key: 'visits', label: `📅 ${t('tabVisits')}` },
    { key: 'support', label: '💬 Admin Chat' },
  ];

  // Search & Property Passport + AI Search + Compare + Living Cost Estimator
  const [aiQuery, setAiQuery] = useState('');
  const [aiSearchMeta, setAiSearchMeta] = useState({ summary: '', engine: '', rankedMap: {} });
  const [filters, setFilters] = useState({ city: '', area: '', maxRent: '', furnishing: '', houseFacing: '', genderPreference: '', availableOnly: false });
  const [properties, setProperties] = useState([]);
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [visitForm, setVisitForm] = useState({ preferredDate: '', preferredSlot: '11:00 AM - 12:00 PM', notes: '' });
  const [savedIds, setSavedIds] = useState(() => {
    try { return JSON.parse(localStorage.getItem('savedProperties') || '[]'); } catch { return []; }
  });
  const [compareIds, setCompareIds] = useState([]);
  const [showCompare, setShowCompare] = useState(false);
  const [costFood, setCostFood] = useState(3500);
  const [costUtils, setCostUtils] = useState(1200);

  // Checkout Gateway Modal
  const [checkoutOrder, setCheckoutOrder] = useState(null);
  const [txHistory, setTxHistory] = useState([]);

  // 15-min Hold Timer
  const [activeHold, setActiveHold] = useState(null);
  const [holdSeconds, setHoldSeconds] = useState(0);
  const timerRef = useRef(null);

  // Bookings & Audit Media
  const [bookings, setBookings] = useState([]);
  const [selectedBookingMedia, setSelectedBookingMedia] = useState({ bookingId: null, items: [] });
  const [auditForm, setAuditForm] = useState({ bookingId: '', photoType: 'MOVE_IN', description: '', photoUrl: '' });

  // Leases & Rent & Notice
  const [leases, setLeases] = useState([]);
  const [payments, setPayments] = useState([]);
  const [payAmounts, setPayAmounts] = useState({});
  const [noticeDates, setNoticeDates] = useState({});

  // Roommate Matching & Chat + AI Insight
  const [prefs, setPrefs] = useState({
    budgetMin: '', budgetMax: '', preferredCity: user?.city || '', preferredArea: user?.preferredLocation || user?.area || '',
    occupationType: user?.occupationType || 'WORKING_PROFESSIONAL', workTiming: '',
    foodPreference: 'NO_PREFERENCE', sleepSchedule: 'NO_PREFERENCE', workFromHome: false,
    smoker: false, cleanlinessLevel: 'MODERATE', otherPreferences: '',
    languagesSpoken: user?.languagesSpoken || '', homeState: user?.homeState || '',
    roommateRegionPreference: 'ANYONE', preferredFacing: 'ANY',
  });
  const [matches, setMatches] = useState([]);
  const [aiInsights, setAiInsights] = useState({});
  const [connections, setConnections] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const [chatMsgs, setChatMsgs] = useState([]);
  const [chatInput, setChatInput] = useState('');

  // Maintenance & Visits & Disputes + AI Triage
  const [tickets, setTickets] = useState([]);
  const [ticketForm, setTicketForm] = useState({ propertyId: '', bedId: '', title: '', description: '', category: 'PLUMBING', priority: 'MEDIUM', photoUrl: '' });
  const [triageTip, setTriageTip] = useState(null);
  const [visits, setVisits] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [disputeForm, setDisputeForm] = useState({ bookingId: '', title: '', description: '', disputedAmount: '' });

  useEffect(() => {
    searchProperties();
    loadBookings();
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (tab === 'bookings') loadBookings();
    if (tab === 'rent') { loadLeases(); loadPayments(); loadTxHistory(); }
    if (tab === 'roommates') { loadPrefs(); loadConnections(); }
    if (tab === 'tickets') { loadTickets(); loadLeases(); }
    if (tab === 'visits') { loadVisits(); loadDisputes(); loadBookings(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const startHoldCountdown = (hold) => {
    if (timerRef.current) clearInterval(timerRef.current);
    setActiveHold(hold);
    const parsedExpiry = hold?.holdExpiresAt ? new Date(hold.holdExpiresAt).getTime() : NaN;
    const expiryMs = Number.isFinite(parsedExpiry) ? parsedExpiry : Date.now() + 15 * 60 * 1000;
    const calcLeft = () => Math.max(0, Math.floor((expiryMs - Date.now()) / 1000));
    setHoldSeconds(calcLeft() || 15 * 60);
    timerRef.current = setInterval(() => {
      const left = calcLeft();
      setHoldSeconds(left);
      if (left <= 0) {
        clearInterval(timerRef.current);
        setActiveHold(null);
        setMsg('⏰ Your 15-minute bed hold expired.');
        searchProperties();
        loadBookings();
      }
    }, 1000);
  };

  const toggleSave = (id) => {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem('savedProperties', JSON.stringify(next));
      return next;
    });
  };

  const toggleCompare = (id) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) {
        setMsg('ℹ️ You can compare up to 4 properties at once.');
        return prev;
      }
      return [...prev, id];
    });
  };

  const runAiSearch = async () => {
    setLoading(true);
    try {
      const res = await aiAPI.smartSearch({
        query: aiQuery,
        city: filters.city || undefined,
        maxRent: filters.maxRent ? Number(filters.maxRent) : undefined,
      });
      const ranked = res.data.results || [];
      const map = {};
      ranked.forEach((r) => { map[r.property.id] = r; });
      setProperties(ranked.map((r) => r.property));
      setAiSearchMeta({ summary: res.data.aiSummary, engine: res.data.engine, rankedMap: map });
    } catch {
      await searchProperties();
    }
    setLoading(false);
  };

  const searchProperties = async () => {
    setLoading(true);
    setAiSearchMeta({ summary: '', engine: '', rankedMap: {} });
    try {
      const res = await propertyAPI.search({
        city: filters.city || undefined,
        area: filters.area || undefined,
        maxRent: filters.maxRent || undefined,
        furnishing: filters.furnishing || undefined,
        houseFacing: filters.houseFacing || undefined,
        genderPreference: filters.genderPreference || undefined,
        availableOnly: filters.availableOnly || undefined,
      });
      setProperties(res.data);
    } catch (e) { setMsg('❌ Could not load properties'); }
    setLoading(false);
  };

  const openPassport = async (id) => {
    try {
      const res = await propertyAPI.getById(id);
      setSelectedProperty(res.data);
    } catch (e) { setMsg('❌ Failed to load property details'); }
  };

  const holdBed = async (bedId) => {
    try {
      const res = await bookingAPI.holdBed(bedId);
      startHoldCountdown(res.data);
      setMsg('✅ Bed held for 15 minutes! Please confirm booking before timer expires.');
      if (selectedProperty) openPassport(selectedProperty.id);
      loadBookings();
    } catch (e) {
      setMsg('❌ ' + (e.response?.data?.message || 'Unable to hold bed'));
    }
  };

  const confirmHold = async (bookingId = activeHold?.id) => {
    if (!bookingId) return;
    try {
      await bookingAPI.confirm(bookingId);
      if (timerRef.current) clearInterval(timerRef.current);
      setActiveHold(null);
      setHoldSeconds(0);
      setMsg('🎉 Booking CONFIRMED! Agent/Landlord will complete your move-in check.');
      loadBookings();
      searchProperties();
      if (selectedProperty) openPassport(selectedProperty.id);
      setTab('bookings');
    } catch (e) {
      setMsg('❌ ' + (e.response?.data?.message || 'Confirmation failed (hold may have expired)'));
      loadBookings();
      searchProperties();
    }
  };

  const cancelBooking = async (id) => {
    try {
      await bookingAPI.cancel(id);
      if (activeHold?.id === id) {
        if (timerRef.current) clearInterval(timerRef.current);
        setActiveHold(null);
      }
      setMsg('Booking cancelled and bed released.');
      loadBookings();
      searchProperties();
      if (selectedProperty) openPassport(selectedProperty.id);
    } catch (e) { setMsg('❌ ' + (e.response?.data?.message || 'Cancel failed')); }
  };

  const requestVisit = async (e) => {
    e.preventDefault();
    if (!selectedProperty) return;
    try {
      await operationsAPI.requestVisit({ propertyId: selectedProperty.id, ...visitForm });
      setMsg('✅ Visit request sent to landlord!');
      setVisitForm({ preferredDate: '', preferredSlot: '11:00 AM - 12:00 PM', notes: '' });
    } catch (e) { setMsg('❌ ' + (e.response?.data?.message || 'Visit request failed')); }
  };

  const loadBookings = async () => {
    try {
      const res = await bookingAPI.myBookings();
      const list = Array.isArray(res.data) ? res.data : [];
      setBookings(list);

      const holding = list.find((b) => {
        if (b.status !== 'HOLD' || !b.holdExpiresAt) return false;
        const ms = new Date(b.holdExpiresAt).getTime();
        return Number.isFinite(ms) && ms > Date.now();
      });
      if (holding) {
        if (!activeHold || activeHold.id !== holding.id) startHoldCountdown(holding);
      } else if (activeHold) {
        if (timerRef.current) clearInterval(timerRef.current);
        setActiveHold(null);
      }

      const defaultBooking =
        list.find((b) => ['ACTIVE', 'CONFIRMED', 'HOLD'].includes(b.status)) || list[0];
      if (defaultBooking) {
        const defaultId = String(defaultBooking.id);
        setAuditForm((prev) => (prev.bookingId ? prev : { ...prev, bookingId: defaultId }));
        setDisputeForm((prev) => (prev.bookingId ? prev : { ...prev, bookingId: defaultId }));
      }
    } catch (e) {
      setMsg('❌ ' + (e.response?.data?.message || 'Could not load your bookings'));
    }
  };

  const handleFileUpload = async (file, onUrl) => {
    setMsg('⏳ Uploading photo...');
    try {
      const res = await operationsAPI.uploadFile(file);
      onUrl(res.data.url);
      setMsg('✅ Photo uploaded successfully!');
    } catch (e) { setMsg('❌ ' + (e.response?.data?.message || e.message || 'Photo upload failed')); }
  };

  const submitAuditMedia = async (e) => {
    e.preventDefault();
    if (!auditForm.bookingId) {
      setMsg('❌ Please select a booking first (hold/confirm a bed in Find Rooms & Beds if none exist).');
      return;
    }
    try {
      const selectedId = Number(auditForm.bookingId);
      await operationsAPI.addAuditMedia({
        bookingId: selectedId,
        photoType: auditForm.photoType,
        photoUrl: auditForm.photoUrl,
        description: auditForm.description,
      });
      setMsg('✅ Audit photo recorded!');
      viewBookingMedia(selectedId);
      setAuditForm((prev) => ({ ...prev, photoType: 'MOVE_IN', description: '', photoUrl: '' }));
    } catch (e) { setMsg('❌ ' + (e.response?.data?.message || 'Failed to save audit media')); }
  };

  const viewBookingMedia = async (bookingId) => {
    setAuditForm((prev) => ({ ...prev, bookingId: String(bookingId) }));
    try {
      const res = await operationsAPI.getBookingMedia(bookingId);
      setSelectedBookingMedia({ bookingId, items: res.data });
    } catch (e) {
      setMsg('❌ ' + (e.response?.data?.message || 'Could not load audit photos'));
    }
  };

  const loadLeases = async () => { try { setLeases((await financeAPI.myLeases()).data); } catch (e) {} };
  const loadPayments = async () => { try { setPayments((await financeAPI.myRent()).data); } catch (e) {} };
  const loadTxHistory = async () => { try { setTxHistory((await paymentGatewayAPI.myHistory()).data); } catch (e) {} };

  const openRentCheckout = (paymentId, defaultAmt) => {
    const amt = Number(payAmounts[paymentId] || defaultAmt);
    setCheckoutOrder({ purpose: 'RENT_PAYMENT', referenceId: paymentId, amount: amt });
  };

  const openDepositCheckout = (booking) => {
    const amt = Number(booking.depositAmount || booking.monthlyRent || 5000);
    setCheckoutOrder({ purpose: 'BOOKING_DEPOSIT', referenceId: booking.id, amount: amt });
  };

  const submitNotice = async (leaseId) => {
    const dt = noticeDates[leaseId];
    if (!dt) return setMsg('❌ Select your expected move-out date');
    try {
      await financeAPI.submitNotice(leaseId, dt);
      setMsg('✅ Notice period submitted! Bed marked for future availability.');
      loadLeases();
    } catch (e) { setMsg('❌ ' + (e.response?.data?.message || 'Notice submission failed')); }
  };

  const loadPrefs = async () => {
    try {
      const res = await roommateAPI.getPreferences();
      if (res.data) {
        setPrefs((p) => ({
          ...p,
          ...Object.fromEntries(Object.entries(res.data).filter(([, v]) => v !== null && v !== undefined && v !== '')),
        }));
      }
    } catch (e) {}
  };

  const getAiRoommateInsight = async (userId) => {
    try {
      const res = await aiAPI.roommateInsight(userId);
      setAiInsights((prev) => ({ ...prev, [userId]: res.data }));
    } catch {}
  };

  const runAiTriage = async () => {
    if (!ticketForm.title && !ticketForm.description) {
      setMsg('❌ Enter an issue title or description first for AI triage.');
      return;
    }
    try {
      const res = await aiAPI.triageMaintenance({ title: ticketForm.title, description: ticketForm.description });
      setTicketForm((prev) => ({
        ...prev,
        category: res.data.recommendedCategory,
        priority: res.data.recommendedPriority,
      }));
      setTriageTip(res.data);
      setMsg(`✨ AI set Category to ${res.data.recommendedCategory} and Priority to ${res.data.recommendedPriority}`);
    } catch {}
  };

  const savePrefs = async (e) => {
    e.preventDefault();
    try {
      await roommateAPI.savePreferences(prefs);
      setMsg('✅ Preferences saved! Searching compatible roommates...');
      findMatches();
    } catch (e) { setMsg('❌ Could not save preferences'); }
  };

  const findMatches = async () => {
    try {
      const res = await roommateAPI.getMatches();
      setMatches(res.data);
    } catch (e) { setMsg('❌ ' + (e.response?.data?.message || 'Save preferences first')); }
  };

  const loadConnections = async () => { try { setConnections((await roommateAPI.myConnections()).data); } catch (e) {} };

  const sendConnect = async (receiverId) => {
    try {
      await roommateAPI.sendConnect({ receiverId, introMessage: 'Hi! Our living preferences match well. Would you like to connect?' });
      setMsg('✅ Connect request sent (phone/email stay private)!');
      findMatches();
      loadConnections();
    } catch (e) { setMsg('❌ ' + (e.response?.data?.message || 'Failed to send request')); }
  };

  const respondConnect = async (reqId, status) => {
    try {
      await roommateAPI.respondConnect(reqId, status);
      setMsg(`✅ Connection ${status.toLowerCase()}.`);
      loadConnections();
      findMatches();
    } catch (e) {
      setMsg('❌ ' + (e.response?.data?.message || 'Unable to respond to request'));
    }
  };

  const openChat = async (connId) => {
    setActiveChatId(connId);
    try { setChatMsgs((await roommateAPI.getChat(connId)).data); } catch (e) {}
  };

  const sendChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim() || !activeChatId) return;
    try {
      await roommateAPI.sendChat(activeChatId, chatInput);
      setChatInput('');
      openChat(activeChatId);
    } catch (e) {}
  };

  const loadTickets = async () => { try { setTickets((await maintenanceAPI.myTickets()).data); } catch (e) {} };
  const submitTicket = async (e) => {
    e.preventDefault();
    try {
      await maintenanceAPI.create({
        ...ticketForm,
        propertyId: Number(ticketForm.propertyId),
        bedId: ticketForm.bedId ? Number(ticketForm.bedId) : null,
      });
      setMsg('✅ Maintenance ticket raised!');
      setTicketForm({ propertyId: '', bedId: '', title: '', description: '', category: 'PLUMBING', priority: 'MEDIUM', photoUrl: '' });
      loadTickets();
    } catch (e) { setMsg('❌ ' + (e.response?.data?.message || 'Ticket creation failed')); }
  };

  const closeTicket = async (id) => {
    try { await maintenanceAPI.close(id); loadTickets(); setMsg('✅ Ticket closed.'); } catch (e) {}
  };

  const loadVisits = async () => { try { setVisits((await operationsAPI.myVisits()).data); } catch (e) {} };
  const loadDisputes = async () => { try { setDisputes((await operationsAPI.myDisputes()).data); } catch (e) {} };

  const submitDispute = async (e) => {
    e.preventDefault();
    if (!disputeForm.bookingId) {
      setMsg('❌ Please select a booking first (hold/confirm a bed in Find Rooms & Beds if none exist).');
      return;
    }
    try {
      await operationsAPI.raiseDispute({
        bookingId: Number(disputeForm.bookingId),
        title: disputeForm.title,
        description: disputeForm.description,
        disputedAmount: disputeForm.disputedAmount ? Number(disputeForm.disputedAmount) : null,
      });
      setMsg('✅ Dispute raised for Admin human review.');
      setDisputeForm((prev) => ({ ...prev, title: '', description: '', disputedAmount: '' }));
      loadDisputes();
    } catch (e) { setMsg('❌ ' + (e.response?.data?.message || 'Failed to raise dispute')); }
  };

  const formatTimer = (s) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  const readinessScore = [
    Boolean(user?.city && user?.preferredLocation),
    Boolean(user?.languagesSpoken || prefs?.languagesSpoken),
    user?.aadhaarStatus === 'VERIFIED',
    savedIds.length > 0 || bookings.length > 0,
  ].filter(Boolean).length * 25;

  return (
    <AppShell title="Tenant Portal" accentColor="#1d4ed8" tabs={tabs} activeTab={tab} onTabChange={setTab} alertMsg={msg} onClearAlert={() => setMsg('')}>
      {/* Interactive Tenant Trust & Readiness Bar */}
      <div style={{ ...uiStyles.card, padding: '10px 16px', marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, background: 'linear-gradient(120deg, #f8fafc, #eff6ff)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>🛡️ Tenant Trust &amp; Readiness: {readinessScore}%</span>
          <div style={{ width: 130, height: 8, background: '#e2e8f0', borderRadius: 99, overflow: 'hidden' }}>
            <div style={{ width: `${readinessScore}%`, height: '100%', background: readinessScore >= 75 ? '#16a34a' : '#2563eb', transition: 'width 0.35s ease' }} />
          </div>
          <span style={{ fontSize: 12, color: '#475569' }}>
            Saved: <strong>{savedIds.length}</strong> • Compare: <strong>{compareIds.length}/4</strong> • Aadhaar: <strong>{user?.aadhaarStatus || 'NOT_SUBMITTED'}</strong>
          </span>
        </div>
        {compareIds.length >= 2 && (
          <button className="btn-3d" style={{ ...uiStyles.btnPrimary, background: '#4338ca', padding: '6px 12px', fontSize: 12.5 }} onClick={() => setShowCompare(true)}>
            ⚖️ {t('compareNow')} ({compareIds.length})
          </button>
        )}
      </div>

      {activeHold && (
        <div style={{ ...uiStyles.card, background: '#fef9c3', border: '1px solid #f59e0b', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <strong>⏳ Bed {activeHold.bedNumber} at {activeHold.propertyName} is RESERVED for you!</strong>
            <div style={{ fontSize: 13 }}>Hold expires in: <strong style={{ fontSize: 16, color: '#b45309' }}>{formatTimer(holdSeconds)}</strong></div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button style={uiStyles.btnSuccess} onClick={confirmHold}>✅ Confirm Hold</button>
            <button style={{ ...uiStyles.btnPrimary, background: '#0f172a' }} onClick={() => openDepositCheckout(activeHold)}>💳 Pay Deposit & Confirm</button>
            <button style={uiStyles.btnDanger} onClick={() => cancelBooking(activeHold.id)}>Cancel Hold</button>
          </div>
        </div>
      )}

      {/* TAB 1: SEARCH & PROPERTY PASSPORT */}
      {tab === 'search' && (
        <div>
          <div className="rm-hero-animated" style={{ ...uiStyles.card, position: 'relative', overflow: 'hidden', background: 'linear-gradient(125deg, #0b1120 0%, #1d4ed8 58%, #9a3412 100%)', color: '#fff', padding: 20, border: '1px solid rgba(251,191,36,0.3)' }}>
            <HyderabadSkyline opacity={0.18} style={{ height: 84 }} />
            <div style={{ position: 'relative', zIndex: 1 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#fde68a', marginBottom: 6 }}>🇮🇳 HYDERABAD &amp; PAN-INDIA • ✨ AI NATURAL-LANGUAGE PROPERTY SEARCH</div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  placeholder="Ask AI: e.g. 'Furnished room in Hyderabad under 9500 with WiFi'"
                  value={aiQuery}
                  onChange={(e) => setAiQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && runAiSearch()}
                  style={{ ...uiStyles.input, flex: 2, minWidth: 220, marginBottom: 0 }}
                />
                <button className="btn-3d" style={{ ...uiStyles.btnSuccess, fontWeight: 700 }} onClick={runAiSearch} disabled={loading}>
                  {loading ? 'Searching...' : '✨ AI Smart Search'}
                </button>
              </div>
            </div>
          </div>

          <div style={{ ...uiStyles.card, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <input placeholder="City (e.g. Hyderabad)" value={filters.city} onChange={(e) => setFilters({ ...filters, city: e.target.value })} style={{ ...uiStyles.input, flex: 1, minWidth: 140, marginBottom: 0 }} />
            <input placeholder="Area (e.g. Madhapur)" value={filters.area} onChange={(e) => setFilters({ ...filters, area: e.target.value })} style={{ ...uiStyles.input, flex: 1, minWidth: 140, marginBottom: 0 }} />
            <input type="number" placeholder="Max Rent ₹" value={filters.maxRent} onChange={(e) => setFilters({ ...filters, maxRent: e.target.value })} style={{ ...uiStyles.input, width: 130, marginBottom: 0 }} />
            <select value={filters.furnishing} onChange={(e) => setFilters({ ...filters, furnishing: e.target.value })} style={{ ...uiStyles.input, width: 150, marginBottom: 0 }}>
              <option value="">All Furnishing</option>
              <option value="FULLY_FURNISHED">Fully Furnished</option>
              <option value="SEMI_FURNISHED">Semi Furnished</option>
              <option value="UNFURNISHED">Unfurnished</option>
            </select>
            <select value={filters.houseFacing} onChange={(e) => setFilters({ ...filters, houseFacing: e.target.value })} style={{ ...uiStyles.input, width: 140, marginBottom: 0 }}>
              <option value="">Any Facing</option>
              <option value="EAST">East Facing</option>
              <option value="NORTH">North Facing</option>
              <option value="NORTH_EAST">North-East</option>
              <option value="WEST">West Facing</option>
              <option value="SOUTH">South Facing</option>
            </select>
            <select value={filters.genderPreference} onChange={(e) => setFilters({ ...filters, genderPreference: e.target.value })} style={{ ...uiStyles.input, width: 135, marginBottom: 0 }}>
              <option value="">Any Residents</option>
              <option value="CO_ED">Co-Ed</option>
              <option value="BOYS_ONLY">Boys Only</option>
              <option value="GIRLS_ONLY">Girls Only</option>
            </select>
            <label style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 5 }}>
              <input type="checkbox" checked={filters.availableOnly} onChange={(e) => setFilters({ ...filters, availableOnly: e.target.checked })} />
              Available beds only
            </label>
            <button style={uiStyles.btnPrimary} onClick={searchProperties} disabled={loading}>{loading ? 'Searching...' : 'Filter'}</button>
          </div>

          {aiSearchMeta.summary && (
            <div style={{ ...uiStyles.card, background: '#eff6ff', border: '1px solid #bfdbfe', padding: '10px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 13, color: '#1e3a8a' }}><strong>✨ AI Ranking:</strong> {aiSearchMeta.summary}</span>
              {aiSearchMeta.engine && <span style={{ ...uiStyles.badge, background: '#dbeafe', color: '#1e40af' }}>{aiSearchMeta.engine}</span>}
            </div>
          )}

          <div className="rm-stagger" style={uiStyles.grid}>
            {loading && properties.length === 0 && <PropertySkeletonGrid count={3} />}
            {properties.length === 0 && !loading && (
              <div className="rm-empty-box" style={{ gridColumn: '1 / -1' }}>
                <div style={{ fontSize: 28, marginBottom: 6 }}>🏡</div>
                <strong>No approved properties match your filters</strong>
                <div style={{ marginTop: 4, fontSize: 12.5 }}>Try clearing City/Area/Rent filters to explore verified homes.</div>
              </div>
            )}
            {properties.map((p) => {
              const aiItem = aiSearchMeta.rankedMap[p.id];
              const isSaved = savedIds.includes(p.id);
              const isCompared = compareIds.includes(p.id);
              return (
                <div key={p.id} className="card-3d rm-prop-card" style={{ ...uiStyles.card, display: 'flex', flexDirection: 'column', marginBottom: 0 }}>
                  <PropertyCoverStage
                    coverUrl={p.coverPhotoUrl ? resolveMediaUrl(p.coverPhotoUrl) : ''}
                    name={p.name}
                    area={p.area}
                    city={p.city}
                    minRent={p.minRent}
                    totalBeds={p.totalBeds}
                    availableBeds={p.availableBeds}
                    height={162}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                    <h3 style={{ margin: 0, fontSize: 17 }}>{p.name}</h3>
                    <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                      <button
                        onClick={() => toggleCompare(p.id)}
                        style={{
                          background: isCompared ? '#4338ca' : '#f1f5f9',
                          color: isCompared ? '#fff' : '#334155',
                          border: '1px solid #cbd5e1', borderRadius: 8, padding: '3px 8px',
                          fontSize: 11.5, fontWeight: 600, cursor: 'pointer',
                        }}
                      >
                        {isCompared ? `✓ ${t('compared')}` : `⚖️ ${t('compare')}`}
                      </button>
                      <button onClick={() => toggleSave(p.id)} style={{ background: 'none', border: 'none', fontSize: 19, cursor: 'pointer' }} title="Save property">
                        {isSaved ? '❤️' : '🤍'}
                      </button>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                    <span style={statusStyle(p.status)}>✓ VERIFIED</span>
                    {aiItem && (
                      <span style={{ ...uiStyles.badge, background: '#eef2ff', color: '#4338ca' }}>✨ {aiItem.matchScore}% Match</span>
                    )}
                    {aiItem?.fairPriceTag === 'GREAT_DEAL' && (
                      <span style={{ ...uiStyles.badge, background: '#dcfce7', color: '#166534' }}>🔥 Great Deal</span>
                    )}
                    {p.houseFacing && <span style={{ ...uiStyles.badge, background: '#fef3c7', color: '#92400e' }}>🧭 {p.houseFacing.replace('_', ' ')}</span>}
                    {p.genderPreference && <span style={{ ...uiStyles.badge, background: '#f1f5f9', color: '#334155' }}>👥 {p.genderPreference.replace('_', ' ')}</span>}
                    {p.foodPolicy && <span style={{ ...uiStyles.badge, background: '#ecfeff', color: '#155e75' }}>🍽️ {p.foodPolicy.replace('_', ' ')}</span>}
                  </div>
                  <div style={{ fontSize: 13, color: '#64748b', margin: '6px 0' }}>📍 {p.area}, {p.city} • {p.propertyType?.replace('_', ' ')}</div>
                  <p style={{ fontSize: 13, color: '#475569' }}>{p.description}</p>
                  <div style={{ fontSize: 12, color: '#64748b', marginBottom: 10 }}>Amenities: {p.amenities || 'Standard'}</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 'auto', paddingTop: 10, borderTop: '1px solid #f1f5f9' }}>
                    <div>
                      <strong style={{ color: '#1d4ed8', fontSize: 16 }}>{p.minRent ? `₹${p.minRent}+ /mo` : 'Check beds'}</strong>
                      {p.totalBeds > 0 && p.availableBeds === 0 ? (
                        <div style={{ marginTop: 2 }}>
                          <span style={{ ...uiStyles.badge, background: '#fee2e2', color: '#991b1b', fontSize: 11 }}>🔴 FULLY OCCUPIED</span>
                        </div>
                      ) : (
                        <div style={{ fontSize: 12, color: '#166534' }}>🟢 {p.availableBeds} / {p.totalBeds} beds available</div>
                      )}
                    </div>
                    <button className="btn-3d" style={uiStyles.btnPrimary} onClick={() => openPassport(p.id)}>{t('openPassport')}</button>
                  </div>
                </div>
              );
            })}
          </div>

          {selectedProperty && (
            <div style={{ ...uiStyles.card, border: '2px solid #1d4ed8', marginTop: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <h2 style={{ margin: 0 }}>🏷️ Property Passport: {selectedProperty.name}</h2>
                <button style={uiStyles.btnSecondary} onClick={() => setSelectedProperty(null)}>Close</button>
              </div>
              <p style={{ fontSize: 13.5, color: '#475569' }}>
                📍 {selectedProperty.addressLine}, {selectedProperty.area}, {selectedProperty.city} ({selectedProperty.pincode})<br />
                🏠 {selectedProperty.furnishing}
                {selectedProperty.houseFacing ? ` • 🧭 ${selectedProperty.houseFacing.replace('_', ' ')} Facing` : ''}
                {selectedProperty.genderPreference ? ` • 👥 ${selectedProperty.genderPreference.replace('_', ' ')}` : ''}
                {selectedProperty.foodPolicy ? ` • 🍽️ ${selectedProperty.foodPolicy.replace('_', ' ')}` : ''}
                {' '}• Owner: {selectedProperty.landlordName}<br />
                📜 Rules: {selectedProperty.houseRules || 'Standard house rules'}
              </p>
              {selectedProperty.houseItems && (
                <div style={{ marginBottom: 12 }}>
                  <strong style={{ fontSize: 12.5 }}>📦 House Appliances & Items Included:</strong>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                    {selectedProperty.houseItems.split(',').map((i) => i.trim()).filter(Boolean).map((item, idx) => (
                      <span key={idx} style={{ ...uiStyles.badge, background: '#f1f5f9', color: '#0f172a', border: '1px solid #cbd5e1' }}>✓ {item}</span>
                    ))}
                  </div>
                </div>
              )}
              {selectedProperty.photoUrls && (
                <div style={{ marginBottom: 14 }}>
                  <strong style={{ fontSize: 12.5 }}>📸 House Photos (Hover for 3D Pan, Click to Enlarge):</strong>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                    {selectedProperty.photoUrls.split(',').map((u) => u.trim()).filter(Boolean).map((u, idx) => (
                      <a key={idx} href={resolveMediaUrl(u)} target="_blank" rel="noreferrer" style={{ overflow: 'hidden', borderRadius: 8, border: '1px solid #cbd5e1', display: 'inline-block' }}>
                        <img className="pan-360-img" src={resolveMediaUrl(u)} alt="House" style={{ width: 130, height: 90, objectFit: 'cover', display: 'block' }} />
                      </a>
                    ))}
                  </div>
                </div>
              )}
              {selectedProperty.verificationNotes && (
                <div style={{ background: '#eff6ff', padding: 10, borderRadius: 8, fontSize: 12.5, marginBottom: 14 }}>
                  <strong>Field Verification Report ({selectedProperty.verifiedByAgentName || 'Agent'}):</strong> {selectedProperty.verificationNotes}
                  <span style={{ color: '#64748b' }}> — Verification confirms listed details checked; not a risk-free guarantee.</span>
                </div>
              )}

              <PropertyMapCard property={selectedProperty} />

              {/* Interactive Monthly Living Cost Estimator */}
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 12, padding: 14, marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <strong style={{ fontSize: 13.5, color: '#166534' }}>🧮 Interactive Monthly Living Cost Estimator</strong>
                    <div style={{ fontSize: 12, color: '#15803d' }}>Plan your full monthly budget before holding a bed</div>
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: '#14532d' }}>
                    Est. Total: ₹{(Number(selectedProperty.minRent || 0) + Number(costFood) + Number(costUtils)).toLocaleString('en-IN')}/mo
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginTop: 10 }}>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 600 }}>Base Rent: ₹{selectedProperty.minRent || 0}</div>
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600 }}>Food / Tiffin: ₹{costFood}</label>
                    <input type="range" min={0} max={8000} step={500} value={costFood} onChange={(e) => setCostFood(Number(e.target.value))} style={{ width: '100%' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600 }}>Power, WiFi &amp; Maid: ₹{costUtils}</label>
                    <input type="range" min={0} max={4000} step={200} value={costUtils} onChange={(e) => setCostUtils(Number(e.target.value))} style={{ width: '100%' }} />
                  </div>
                </div>
              </div>

              <h4>Select an Individual Bed</h4>
              <div style={uiStyles.grid}>
                {(selectedProperty.rooms || []).map((r) => (
                  <div key={r.id} style={{ background: '#f8fafc', padding: 14, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                    <strong>Room {r.roomNumber} ({r.roomType})</strong>
                    <div style={{ fontSize: 12, color: '#64748b', marginBottom: 6 }}>{r.includedItems || r.amenities}</div>
                    {r.photoUrls && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                        {r.photoUrls.split(',').map((u) => u.trim()).filter(Boolean).map((u, idx) => (
                          <a key={idx} href={resolveMediaUrl(u)} target="_blank" rel="noreferrer">
                            <img src={resolveMediaUrl(u)} alt="Room" style={{ width: 82, height: 58, objectFit: 'cover', borderRadius: 6, border: '1px solid #cbd5e1' }} />
                          </a>
                        ))}
                      </div>
                    )}
                    {(r.beds || []).map((b) => (
                      <div key={b.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderTop: '1px solid #e2e8f0', gap: 8 }}>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          {b.photoUrl && (
                            <a href={resolveMediaUrl(b.photoUrl)} target="_blank" rel="noreferrer">
                              <img src={resolveMediaUrl(b.photoUrl)} alt={b.bedNumber} style={{ width: 58, height: 46, objectFit: 'cover', borderRadius: 6, border: '1px solid #cbd5e1' }} />
                            </a>
                          )}
                          <div>
                            <strong>{b.bedNumber}</strong> — ₹{b.monthlyRent}/mo (Dep: ₹{b.depositAmount})
                            {b.includedItems && <div style={{ fontSize: 11.5, color: '#1e40af' }}>Items: {b.includedItems}</div>}
                            {b.description && <div style={{ fontSize: 11.5, color: '#475569' }}>{b.description}</div>}
                            {b.occupantSummary && <div style={{ fontSize: 11.5, color: '#475569' }}>Roommate: {b.occupantSummary}</div>}
                            {b.availableFrom && <div style={{ fontSize: 11.5, color: '#c2410c' }}>Notice submitted • Available from {b.availableFrom}</div>}
                          </div>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                          <span style={statusStyle(b.status)}>{b.status}</span>
                          {b.status === 'AVAILABLE' && (
                            <button style={uiStyles.btnSuccess} onClick={() => holdBed(b.id)}>Hold Bed (15m)</button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              <form onSubmit={requestVisit} style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid #e2e8f0', display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <strong>Schedule Property Visit:</strong>
                <input type="date" required value={visitForm.preferredDate} onChange={(e) => setVisitForm({ ...visitForm, preferredDate: e.target.value })} style={{ ...uiStyles.input, width: 160, marginBottom: 0 }} />
                <select value={visitForm.preferredSlot} onChange={(e) => setVisitForm({ ...visitForm, preferredSlot: e.target.value })} style={{ ...uiStyles.input, width: 190, marginBottom: 0 }}>
                  <option>10:00 AM - 11:00 AM</option>
                  <option>11:00 AM - 12:00 PM</option>
                  <option>04:00 PM - 05:00 PM</option>
                  <option>06:00 PM - 07:00 PM</option>
                </select>
                <input placeholder="Notes (optional)" value={visitForm.notes} onChange={(e) => setVisitForm({ ...visitForm, notes: e.target.value })} style={{ ...uiStyles.input, flex: 1, minWidth: 160, marginBottom: 0 }} />
                <button type="submit" style={uiStyles.btnPrimary}>Request Visit</button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ROOMMATE MATCHING & IN-APP CHAT */}
      {tab === 'roommates' && (
        <div className="rm-grid-split">
          <div style={uiStyles.card}>
            <h3 style={{ marginTop: 0 }}>Your Living Preferences</h3>
            <form onSubmit={savePrefs}>
              <div className="rm-grid-2" style={{ gap: 8 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Min Budget ₹</label>
                  <input type="number" value={prefs.budgetMin || ''} onChange={(e) => setPrefs({ ...prefs, budgetMin: Number(e.target.value) })} style={uiStyles.input} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Max Budget ₹</label>
                  <input type="number" value={prefs.budgetMax || ''} onChange={(e) => setPrefs({ ...prefs, budgetMax: Number(e.target.value) })} style={uiStyles.input} />
                </div>
              </div>
              <div className="rm-grid-2" style={{ gap: 8 }}>
                <input placeholder="City" value={prefs.preferredCity || ''} onChange={(e) => setPrefs({ ...prefs, preferredCity: e.target.value })} style={uiStyles.input} />
                <input placeholder="Area" value={prefs.preferredArea || ''} onChange={(e) => setPrefs({ ...prefs, preferredArea: e.target.value })} style={uiStyles.input} />
              </div>
              <label style={{ fontSize: 12, fontWeight: 600 }}>Food Habit</label>
              <select value={prefs.foodPreference} onChange={(e) => setPrefs({ ...prefs, foodPreference: e.target.value })} style={uiStyles.input}>
                <option value="VEG">Vegetarian</option>
                <option value="NON_VEG">Non-Vegetarian</option>
                <option value="VEGAN">Vegan</option>
                <option value="NO_PREFERENCE">No Preference</option>
              </select>
              <label style={{ fontSize: 12, fontWeight: 600 }}>Sleep Schedule</label>
              <select value={prefs.sleepSchedule} onChange={(e) => setPrefs({ ...prefs, sleepSchedule: e.target.value })} style={uiStyles.input}>
                <option value="EARLY_RISER">Early Riser</option>
                <option value="NIGHT_OWL">Night Owl</option>
                <option value="NO_PREFERENCE">Flexible</option>
              </select>
              <label style={{ fontSize: 12, fontWeight: 600 }}>Cleanliness</label>
              <select value={prefs.cleanlinessLevel} onChange={(e) => setPrefs({ ...prefs, cleanlinessLevel: e.target.value })} style={uiStyles.input}>
                <option value="VERY_CLEAN">Very Clean</option>
                <option value="MODERATE">Moderate</option>
                <option value="RELAXED">Relaxed</option>
              </select>
              <div style={{ display: 'flex', gap: 16, marginBottom: 10, fontSize: 13 }}>
                <label><input type="checkbox" checked={!!prefs.workFromHome} onChange={(e) => setPrefs({ ...prefs, workFromHome: e.target.checked })} /> Work From Home</label>
                <label><input type="checkbox" checked={!!prefs.smoker} onChange={(e) => setPrefs({ ...prefs, smoker: e.target.checked })} /> Smoker</label>
              </div>
              <label style={{ fontSize: 12, fontWeight: 600 }}>Languages Spoken (Optional)</label>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', margin: '4px 0 6px' }}>
                {['Telugu', 'Hindi', 'English', 'Kannada', 'Tamil', 'Malayalam'].map((lang) => {
                  const cur = prefs.languagesSpoken || '';
                  const active = cur.toLowerCase().includes(lang.toLowerCase());
                  return (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => {
                        const list = cur.split(',').map((s) => s.trim()).filter(Boolean);
                        const next = active ? list.filter((x) => x.toLowerCase() !== lang.toLowerCase()) : [...list, lang];
                        setPrefs({ ...prefs, languagesSpoken: next.join(', ') });
                      }}
                      style={{
                        fontSize: 11, padding: '3px 9px', borderRadius: 14, cursor: 'pointer', fontWeight: 600,
                        border: active ? '1px solid #1d4ed8' : '1px solid #cbd5e1',
                        background: active ? '#dbeafe' : '#fff', color: active ? '#1e40af' : '#334155',
                      }}
                    >
                      {active ? '✓ ' : '+ '}{lang}
                    </button>
                  );
                })}
              </div>
              <input placeholder="Other languages (e.g. Marathi, Odia)" value={prefs.languagesSpoken || ''} onChange={(e) => setPrefs({ ...prefs, languagesSpoken: e.target.value })} style={uiStyles.input} />
              <div className="rm-grid-2" style={{ gap: 8 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Home State (Optional)</label>
                  <select value={prefs.homeState || ''} onChange={(e) => setPrefs({ ...prefs, homeState: e.target.value })} style={uiStyles.input}>
                    <option value="">Prefer not to say</option>
                    <option value="Andhra Pradesh">Andhra Pradesh</option>
                    <option value="Telangana">Telangana</option>
                    <option value="Karnataka">Karnataka</option>
                    <option value="Tamil Nadu">Tamil Nadu</option>
                    <option value="Kerala">Kerala</option>
                    <option value="Maharashtra">Maharashtra</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Region Preference (Optional)</label>
                  <select value={prefs.roommateRegionPreference || 'ANYONE'} onChange={(e) => setPrefs({ ...prefs, roommateRegionPreference: e.target.value })} style={uiStyles.input}>
                    <option value="ANYONE">Anyone / Open to All</option>
                    <option value="SAME_STATE">Same State Preferred</option>
                    <option value="Andhra Pradesh">Andhra Pradesh (AP) Preferred</option>
                    <option value="Telangana">Telangana Preferred</option>
                    <option value="Karnataka">Karnataka Preferred</option>
                    <option value="Tamil Nadu">Tamil Nadu Preferred</option>
                  </select>
                </div>
              </div>
              <label style={{ fontSize: 12, fontWeight: 600 }}>Preferred House Facing (Optional)</label>
              <select value={prefs.preferredFacing || 'ANY'} onChange={(e) => setPrefs({ ...prefs, preferredFacing: e.target.value })} style={uiStyles.input}>
                <option value="ANY">Any Facing</option>
                <option value="EAST">East Facing</option>
                <option value="NORTH">North Facing</option>
                <option value="NORTH_EAST">North-East Facing</option>
                <option value="WEST">West Facing</option>
                <option value="SOUTH">South Facing</option>
              </select>
              <button type="submit" style={{ ...uiStyles.btnPrimary, width: '100%' }}>Save & Find Compatible Roommates</button>
            </form>
          </div>

          <div>
            <div style={uiStyles.card}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <h3 style={{ margin: 0 }}>Recommended Roommates</h3>
                <button style={uiStyles.btnSecondary} onClick={findMatches}>Refresh Matches</button>
              </div>
              <p style={{ fontSize: 12, color: '#64748b' }}>Privacy protected: phone numbers & emails are never exposed publicly. Chat unlocks after mutual acceptance.</p>
              {matches.length === 0 && <p style={{ fontSize: 13, color: '#64748b' }}>Click "Save & Find Compatible Roommates" to view matches.</p>}
              {matches.map((m) => (
                <div key={m.userId} style={{ padding: 12, borderRadius: 10, border: '1px solid #e2e8f0', marginBottom: 10, background: '#f8fafc' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <strong>{m.fullName}</strong> <span style={{ fontSize: 12, color: '#64748b' }}>({m.occupationType?.replace('_', ' ')})</span>
                      {m.aadhaarStatus === 'VERIFIED' && (
                        <span style={{ ...uiStyles.badge, background: '#dcfce7', color: '#166534', marginLeft: 6 }}>🛡️ Aadhaar Verified</span>
                      )}
                      {m.aadhaarStatus === 'SUBMITTED' && (
                        <span style={{ ...uiStyles.badge, background: '#fef3c7', color: '#92400e', marginLeft: 6 }}>🪪 Aadhaar Submitted</span>
                      )}
                      <div style={{ fontSize: 12, color: '#475569' }}>
                        📍 {m.preferredArea}, {m.preferredCity} • ₹{m.budgetMin}–₹{m.budgetMax}
                        {m.homeState ? ` • From ${m.homeState}` : ''}
                        {m.languagesSpoken ? ` • 🗣️ ${m.languagesSpoken}` : ''}
                      </div>
                    </div>
                    <span style={{ ...uiStyles.badge, background: m.compatibilityScore >= 75 ? '#dcfce7' : '#fef3c7', color: '#0f172a', fontSize: 13 }}>
                      {m.compatibilityScore}% Match
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: '#1e40af', marginTop: 6 }}>✓ {(m.matchReasons || []).join(' • ')}</div>
                  {aiInsights[m.userId] && (
                    <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8, padding: 8, marginTop: 8, fontSize: 12 }}>
                      <div><strong>✨ AI Summary:</strong> {aiInsights[m.userId].summary}</div>
                      <div style={{ color: '#4338ca', marginTop: 3 }}><strong>Suggested Icebreaker:</strong> "{aiInsights[m.userId].icebreaker}"</div>
                    </div>
                  )}
                  <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {m.connectStatus === 'NONE' && (
                      <button style={uiStyles.btnPrimary} onClick={() => sendConnect(m.userId)}>Connect Privately</button>
                    )}
                    {m.connectStatus === 'PENDING' && <span style={statusStyle('PENDING')}>Request Pending</span>}
                    {m.connectStatus === 'ACCEPTED' && (
                      <button style={uiStyles.btnSuccess} onClick={() => openChat(m.connectRequestId)}>💬 Open Chat</button>
                    )}
                    <button style={uiStyles.btnSecondary} onClick={() => getAiRoommateInsight(m.userId)}>✨ AI Match Insight</button>
                  </div>
                </div>
              ))}
            </div>

            <div style={uiStyles.card}>
              <h3 style={{ marginTop: 0 }}>Connect Requests & In-App Chat</h3>
              {connections.map((c) => (
                <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid #f1f5f9' }}>
                  <div style={{ fontSize: 13 }}>
                    <strong>{c.senderName}</strong> ↔ <strong>{c.receiverName}</strong>
                    <span style={{ ...statusStyle(c.status), marginLeft: 8 }}>{c.status}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    {c.status === 'PENDING' && c.receiverId === (user?.userId ?? user?.id) && (
                      <>
                        <button style={uiStyles.btnSuccess} onClick={() => respondConnect(c.id, 'ACCEPTED')}>Accept</button>
                        <button style={uiStyles.btnDanger} onClick={() => respondConnect(c.id, 'REJECTED')}>Decline</button>
                      </>
                    )}
                    {c.status === 'PENDING' && c.receiverId !== (user?.userId ?? user?.id) && (
                      <span style={{ fontSize: 12, color: '#64748b' }}>⏳ Sent (awaiting reply)</span>
                    )}
                    {c.status === 'ACCEPTED' && (
                      <button style={uiStyles.btnPrimary} onClick={() => openChat(c.id)}>Chat</button>
                    )}
                  </div>
                </div>
              ))}

              {activeChatId && (
                <div style={{ marginTop: 14, padding: 12, background: '#f8fafc', borderRadius: 10, border: '1px solid #cbd5e1' }}>
                  <strong>💬 Conversation #{activeChatId}</strong>
                  <div style={{ maxHeight: 180, overflowY: 'auto', margin: '10px 0' }}>
                    {chatMsgs.map((cm) => (
                      <div key={cm.id} style={{ marginBottom: 6, fontSize: 13 }}>
                        <strong>{cm.senderName}:</strong> {cm.content}
                      </div>
                    ))}
                  </div>
                  <form onSubmit={sendChat} style={{ display: 'flex', gap: 8 }}>
                    <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="Type a message..." style={{ ...uiStyles.input, marginBottom: 0, flex: 1 }} />
                    <button type="submit" style={uiStyles.btnPrimary}>Send</button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: BOOKINGS & PHOTO AUDITS */}
      {tab === 'bookings' && (
        <div>
          <div style={uiStyles.card}>
            <h3 style={{ marginTop: 0 }}>My Bed Bookings</h3>
            {bookings.length === 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, background: '#f8fafc', padding: 12, borderRadius: 10, border: '1px dashed #cbd5e1' }}>
                <span style={{ color: '#64748b', fontSize: 13.5 }}>No bookings yet. Search a property and click "Hold Bed (15m)" on an available bed.</span>
                <button type="button" style={uiStyles.btnPrimary} onClick={() => setTab('search')}>🔍 Find Rooms &amp; Beds</button>
              </div>
            )}
            {bookings.map((b) => (
              <div key={b.id} style={{ padding: 14, border: '1px solid #e2e8f0', borderRadius: 10, marginBottom: 10, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <strong>Booking #{b.id} — {b.propertyName}</strong> (Room {b.roomNumber}, Bed {b.bedNumber})
                  <div style={{ fontSize: 13, color: '#475569', marginTop: 3 }}>
                    Rent: ₹{b.monthlyRent}/mo • Deposit: ₹{b.depositAmount} • Status: <span style={statusStyle(b.status)}>{b.status}</span>{' '}
                    {b.depositPaid && <span style={{ ...uiStyles.badge, background: '#dcfce7', color: '#166534' }}>✓ Deposit Paid</span>}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {b.status === 'HOLD' && <button style={uiStyles.btnSuccess} onClick={() => confirmHold(b.id)}>✅ Confirm</button>}
                  {!b.depositPaid && (b.status === 'HOLD' || b.status === 'CONFIRMED' || b.status === 'ACTIVE') && (
                    <button style={{ ...uiStyles.btnPrimary, background: '#0f172a' }} onClick={() => openDepositCheckout(b)}>💳 Pay Deposit (₹{b.depositAmount || b.monthlyRent})</button>
                  )}
                  {(b.status === 'HOLD' || b.status === 'CONFIRMED') && <button style={uiStyles.btnDanger} onClick={() => cancelBooking(b.id)}>Cancel</button>}
                  <button style={uiStyles.btnSecondary} onClick={() => viewBookingMedia(b.id)}>📸 Audit Photos</button>
                </div>
              </div>
            ))}
          </div>

          <div style={uiStyles.card}>
            <h3 style={{ marginTop: 0 }}>📸 Move-In / Move-Out Photo Audit</h3>
            <p style={{ fontSize: 12.5, color: '#64748b' }}>Upload room condition photos for transparent deposit settlement (human review + dispute protection).</p>
            {bookings.length === 0 ? (
              <div style={{ background: '#fef9c3', border: '1px solid #fde047', padding: 12, borderRadius: 10, fontSize: 13, color: '#854d0e', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <span>ℹ️ You need at least one booking before selecting a booking for photo audit.</span>
                <button type="button" style={uiStyles.btnPrimary} onClick={() => setTab('search')}>🔍 Hold / Book a Bed First</button>
              </div>
            ) : (
              <form onSubmit={submitAuditMedia} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                <select required value={auditForm.bookingId} onChange={(e) => setAuditForm({ ...auditForm, bookingId: e.target.value })} style={uiStyles.input}>
                  <option value="">Select Booking...</option>
                  {bookings.map((b) => <option key={b.id} value={String(b.id)}>#{b.id} - {b.propertyName} ({b.bedNumber}) [{b.status}]</option>)}
                </select>
                <select value={auditForm.photoType} onChange={(e) => setAuditForm({ ...auditForm, photoType: e.target.value })} style={uiStyles.input}>
                  <option value="MOVE_IN">Move-In Condition</option>
                  <option value="MOVE_OUT">Move-Out Condition</option>
                </select>
                <input placeholder="Condition notes" value={auditForm.description} onChange={(e) => setAuditForm({ ...auditForm, description: e.target.value })} style={uiStyles.input} />
                <input type="file" accept="image/*" onChange={(e) => e.target.files[0] && handleFileUpload(e.target.files[0], (url) => setAuditForm({ ...auditForm, photoUrl: url }))} style={uiStyles.input} />
                <input required placeholder="Photo URL (auto-filled on upload)" value={auditForm.photoUrl} onChange={(e) => setAuditForm({ ...auditForm, photoUrl: e.target.value })} style={uiStyles.input} />
                <button type="submit" style={uiStyles.btnPrimary}>Save Audit Photo</button>
              </form>
            )}

            {selectedBookingMedia.bookingId && (
              <div style={{ marginTop: 14 }}>
                <strong>Audit Photos for Booking #{selectedBookingMedia.bookingId}:</strong>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 8 }}>
                  {selectedBookingMedia.items.length === 0 && <span style={{ fontSize: 13, color: '#64748b' }}>No photos uploaded yet.</span>}
                  {selectedBookingMedia.items.map((m) => (
                    <div key={m.id} style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: 8, width: 210, background: '#f8fafc' }}>
                      <span style={statusStyle(m.photoType)}>{m.photoType}</span>
                      {m.photoUrl && (
                        <a href={resolveMediaUrl(m.photoUrl)} target="_blank" rel="noreferrer">
                          <img src={resolveMediaUrl(m.photoUrl)} alt={m.photoType} style={{ width: '100%', height: 110, objectFit: 'cover', borderRadius: 6, marginTop: 6 }} />
                        </a>
                      )}
                      <div style={{ fontSize: 12, marginTop: 4 }}>{m.description}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: LEASES, RENT & NOTICE */}
      {tab === 'rent' && (
        <div>
          <div style={uiStyles.card}>
            <h3 style={{ marginTop: 0 }}>Active & Past Leases + Notice Period</h3>
            {leases.length === 0 && <p style={{ color: '#64748b' }}>No active leases yet. Once move-in is completed, your lease appears here.</p>}
            {leases.map((l) => (
              <div key={l.id} style={{ padding: 14, border: '1px solid #e2e8f0', borderRadius: 10, marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <strong>Lease #{l.id} — {l.propertyName}</strong> (Room {l.roomNumber}, Bed {l.bedNumber})
                    <div style={{ fontSize: 13, color: '#475569' }}>
                      Rent: ₹{l.monthlyRent}/mo • Deposit: ₹{l.depositAmount} • Start: {l.startDate} • Notice Rule: {l.noticePeriodDays} days
                    </div>
                    {l.expectedMoveOutDate && <div style={{ fontSize: 12.5, color: '#c2410c' }}>Notice Submitted ({l.noticeSubmittedDate}) • Expected Move-Out: {l.expectedMoveOutDate}</div>}
                  </div>
                  <span style={statusStyle(l.status)}>{l.status}</span>
                </div>
                {l.status === 'ACTIVE' && (
                  <div style={{ marginTop: 10, display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input type="date" value={noticeDates[l.id] || ''} onChange={(e) => setNoticeDates({ ...noticeDates, [l.id]: e.target.value })} style={{ ...uiStyles.input, width: 170, marginBottom: 0 }} />
                    <button style={uiStyles.btnDanger} onClick={() => submitNotice(l.id)}>Submit Vacate Notice</button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div style={uiStyles.card}>
            <h3 style={{ marginTop: 0 }}>💰 Rent Tracking & Payment Records</h3>
            {payments.length === 0 && <p style={{ color: '#64748b' }}>No rent invoices yet.</p>}
            {payments.map((p) => {
              const pendingUtrTx = txHistory.find((tx) => tx.status === 'PENDING_VERIFICATION' && tx.purpose === 'RENT_PAYMENT' && Number(tx.referenceId) === Number(p.id));
              return (
                <div key={p.id} style={{ padding: 14, border: '1px solid #e2e8f0', borderRadius: 10, marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <strong>{p.billingMonth} — {p.propertyName} ({p.bedNumber})</strong>
                    <div style={{ fontSize: 13, color: '#475569' }}>
                      Due: ₹{p.amountDue} • Paid: ₹{p.amountPaid} • Pending: <strong>₹{p.pendingAmount}</strong> • Due Date: {p.dueDate}
                    </div>
                    {pendingUtrTx && (
                      <div style={{ fontSize: 11.5, color: '#854d0e', marginTop: 4 }}>
                        ⏳ Your UPI UTR <strong>{pendingUtrTx.gatewayPaymentId}</strong> (₹{pendingUtrTx.amount}) was submitted and is waiting Landlord verification. Status turns PAID once verified.
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {p.status !== 'PAID' && (p.leaseUnpaidCount || 0) >= 3 && (
                      <span style={{ ...uiStyles.badge, background: '#fee2e2', color: '#991b1b' }}>🚨 {p.leaseUnpaidCount} Months Unpaid</span>
                    )}
                    {p.status !== 'PAID' && (p.overdueDays || 0) > 0 && (
                      <span style={{ ...uiStyles.badge, background: '#ffedd5', color: '#9a3412' }}>⚠️ Overdue {p.overdueDays}d</span>
                    )}
                    {pendingUtrTx && (
                      <span style={{ ...uiStyles.badge, background: '#fef9c3', color: '#854d0e' }}>⏳ UTR Pending Verify</span>
                    )}
                    <span style={statusStyle(p.status)}>{p.status}</span>
                    {p.status !== 'PAID' && (
                      <>
                        <input type="number" min="1" max={p.pendingAmount} placeholder={`₹1 – ₹${p.pendingAmount}`} title="Enter partial/sample amount (min ₹1) or full pending amount" value={payAmounts[p.id] || ''} onChange={(e) => setPayAmounts({ ...payAmounts, [p.id]: e.target.value })} style={{ ...uiStyles.input, width: 130, marginBottom: 0 }} />
                        <button style={uiStyles.btnSuccess} onClick={() => openRentCheckout(p.id, p.pendingAmount)}>💳 Pay Now (UPI / Razorpay)</button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div style={uiStyles.card}>
            <h3 style={{ marginTop: 0 }}>🧾 Gateway Transactions & Digital Receipts</h3>
            {txHistory.length === 0 && <p style={{ color: '#64748b' }}>No gateway payments made yet.</p>}
            {txHistory.map((tx) => (
              <div key={tx.id} style={{ padding: 10, borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <strong>{tx.receiptNumber || tx.orderId}</strong> — ₹{tx.amount} ({tx.purpose.replace('_', ' ')})
                  <div style={{ fontSize: 12, color: '#64748b' }}>{tx.description} • {tx.paymentMethod || tx.gatewayMode} {tx.payerDetail ? `(${tx.payerDetail})` : ''}</div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={statusStyle(tx.status === 'SUCCESS' ? 'PAID' : tx.status)}>{tx.status.replace('_', ' ')}</span>
                  <button
                    type="button"
                    onClick={() => printPaymentReceipt(tx)}
                    style={{ ...uiStyles.btnSecondary, padding: '5px 10px', fontSize: 11.5 }}
                    title="Print or Save PDF Receipt"
                  >
                    🖨️ Receipt
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: MAINTENANCE */}
      {tab === 'tickets' && (
        <div className="rm-grid-split">
          <div style={uiStyles.card}>
            <h3 style={{ marginTop: 0 }}>🔧 Raise Maintenance Ticket</h3>
            <form onSubmit={submitTicket}>
              <label style={{ fontSize: 12, fontWeight: 600 }}>Property</label>
              <select required value={ticketForm.propertyId} onChange={(e) => setTicketForm({ ...ticketForm, propertyId: e.target.value })} style={uiStyles.input}>
                <option value="">Select Property...</option>
                {leases.map((l) => <option key={l.id} value={l.propertyId}>{l.propertyName} (Active Lease — Bed {l.bedNumber})</option>)}
                {properties
                  .filter((p) => !leases.some((l) => l.propertyId === p.id))
                  .map((p) => <option key={'p' + p.id} value={p.id}>{p.name} (ID #{p.id})</option>)}
              </select>
              <input required placeholder="Issue Title (e.g. Water Leakage)" value={ticketForm.title} onChange={(e) => setTicketForm({ ...ticketForm, title: e.target.value })} style={uiStyles.input} />
              <textarea required rows={3} placeholder="Describe the issue..." value={ticketForm.description} onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })} style={uiStyles.input} />
              <button type="button" onClick={runAiTriage} style={{ ...uiStyles.btnSecondary, width: '100%', marginBottom: 10, background: '#eef2ff', color: '#4338ca', borderColor: '#c7d2fe' }}>
                ✨ AI Auto-Detect Category & Priority
              </button>
              {triageTip && (
                <div style={{ background: '#eff6ff', padding: 10, borderRadius: 8, fontSize: 12, marginBottom: 10, color: '#1e3a8a' }}>
                  <strong>ETA:</strong> {triageTip.estimatedFixTime} • <strong>Tip:</strong> {triageTip.quickTip}
                </div>
              )}
              <div className="rm-grid-2" style={{ gap: 8 }}>
                <select value={ticketForm.category} onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })} style={uiStyles.input}>
                  {['PLUMBING', 'ELECTRICAL', 'FURNITURE', 'CLEANING', 'INTERNET', 'AC_COOLING', 'OTHER'].map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select value={ticketForm.priority} onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })} style={uiStyles.input}>
                  {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <label style={{ fontSize: 12, fontWeight: 600 }}>Upload Issue Photo (Optional)</label>
              <input type="file" accept="image/*" onChange={(e) => e.target.files[0] && handleFileUpload(e.target.files[0], (url) => setTicketForm({ ...ticketForm, photoUrl: url }))} style={uiStyles.input} />
              {ticketForm.photoUrl && (
                <img src={resolveMediaUrl(ticketForm.photoUrl)} alt="Issue preview" style={{ width: '100%', maxHeight: 140, objectFit: 'cover', borderRadius: 8, marginBottom: 10, border: '1px solid #cbd5e1' }} />
              )}
              <button type="submit" style={{ ...uiStyles.btnPrimary, width: '100%' }}>Submit Ticket</button>
            </form>
          </div>

          <div style={uiStyles.card}>
            <h3 style={{ marginTop: 0 }}>My Maintenance Tickets</h3>
            {tickets.length === 0 && <p style={{ color: '#64748b' }}>No maintenance tickets raised.</p>}
            {tickets.map((t) => (
              <div key={t.id} style={{ padding: 12, border: '1px solid #e2e8f0', borderRadius: 8, marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{t.title}</strong>
                  <span style={statusStyle(t.status)}>{t.status}</span>
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>{t.propertyName} • {t.category} • Priority: {t.priority}</div>
                {t.description && <div style={{ fontSize: 12.5, color: '#475569', marginTop: 4 }}>{t.description}</div>}
                {t.photoUrl && (
                  <a href={resolveMediaUrl(t.photoUrl)} target="_blank" rel="noreferrer">
                    <img src={resolveMediaUrl(t.photoUrl)} alt={t.title} style={{ width: 160, height: 100, objectFit: 'cover', borderRadius: 6, marginTop: 6, border: '1px solid #cbd5e1' }} />
                  </a>
                )}
                {t.assignedAgentName && <div style={{ fontSize: 12.5, color: '#1d4ed8', marginTop: 4 }}>Assigned to: {t.assignedAgentName}</div>}
                {t.resolutionNotes && <div style={{ fontSize: 12.5, color: '#166534', marginTop: 4 }}>Resolution: {t.resolutionNotes}</div>}
                {t.status === 'RESOLVED' && (
                  <button style={{ ...uiStyles.btnSuccess, marginTop: 8 }} onClick={() => closeTicket(t.id)}>Close Ticket</button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: VISITS & DISPUTES */}
      {tab === 'visits' && (
        <div className="rm-grid-2" style={{ gap: 18 }}>
          <div style={uiStyles.card}>
            <h3 style={{ marginTop: 0 }}>📅 My Property Visits</h3>
            {visits.length === 0 && <p style={{ color: '#64748b' }}>No visit requests yet.</p>}
            {visits.map((v) => (
              <div key={v.id} style={{ padding: 10, borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between' }}>
                <div>
                  <strong>{v.propertyName}</strong>
                  <div style={{ fontSize: 12, color: '#64748b' }}>{v.preferredDate} • {v.preferredSlot}</div>
                </div>
                <span style={statusStyle(v.status)}>{v.status}</span>
              </div>
            ))}
          </div>

          <div style={uiStyles.card}>
            <h3 style={{ marginTop: 0 }}>⚖️ Deposit &amp; Booking Disputes</h3>
            {bookings.length === 0 ? (
              <div style={{ background: '#fef9c3', border: '1px solid #fde047', padding: 12, borderRadius: 10, fontSize: 13, color: '#854d0e', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <span>ℹ️ You need at least one bed booking before raising a deposit or booking dispute.</span>
                <button type="button" style={uiStyles.btnPrimary} onClick={() => setTab('search')}>🔍 Find Rooms &amp; Beds</button>
              </div>
            ) : (
              <form onSubmit={submitDispute}>
                <select required value={disputeForm.bookingId} onChange={(e) => setDisputeForm({ ...disputeForm, bookingId: e.target.value })} style={uiStyles.input}>
                  <option value="">Select Booking...</option>
                  {bookings.map((b) => <option key={b.id} value={String(b.id)}>#{b.id} - {b.propertyName} ({b.bedNumber}) [{b.status}]</option>)}
                </select>
                <input required placeholder="Dispute Title (e.g. Unfair paint deduction)" value={disputeForm.title} onChange={(e) => setDisputeForm({ ...disputeForm, title: e.target.value })} style={uiStyles.input} />
                <textarea required rows={2} placeholder="Describe evidence..." value={disputeForm.description} onChange={(e) => setDisputeForm({ ...disputeForm, description: e.target.value })} style={uiStyles.input} />
                <input type="number" placeholder="Disputed Amount ₹" value={disputeForm.disputedAmount} onChange={(e) => setDisputeForm({ ...disputeForm, disputedAmount: e.target.value })} style={uiStyles.input} />
                <button type="submit" style={uiStyles.btnDanger}>Raise Dispute for Admin Review</button>
              </form>
            )}

            <div style={{ marginTop: 14 }}>
              {disputes.map((d) => (
                <div key={d.id} style={{ padding: 10, border: '1px solid #e2e8f0', borderRadius: 8, marginTop: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <strong>{d.title}</strong>
                    <span style={statusStyle(d.status)}>{d.status}</span>
                  </div>
                  <div style={{ fontSize: 12, color: '#475569' }}>{d.description}</div>
                  {d.adminResolutionNotes && <div style={{ fontSize: 12, color: '#1e40af', marginTop: 4 }}>Admin Decision: {d.adminResolutionNotes}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'support' && (
        <div style={{ marginTop: 14 }}>
          <SupportChatPanel roleLabel="Tenant" />
        </div>
      )}

      <PaymentCheckoutModal
        open={!!checkoutOrder}
        orderRequest={checkoutOrder}
        onClose={() => setCheckoutOrder(null)}
        onSuccess={(receipt) => {
          setMsg(`✅ Payment ₹${receipt.amount} successful! Receipt: ${receipt.receiptNumber}`);
          if (timerRef.current) clearInterval(timerRef.current);
          setActiveHold(null);
          loadBookings();
          loadPayments();
          loadLeases();
          loadTxHistory();
        }}
      />
      <ComparePropertiesModal
        open={showCompare}
        propertyIds={compareIds}
        onClose={() => setShowCompare(false)}
      />
    </AppShell>
  );
};

export default TenantDashboard;
