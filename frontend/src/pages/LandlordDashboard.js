import React, { useState, useEffect } from 'react';
import { propertyAPI, roomBedAPI, bookingAPI, financeAPI, maintenanceAPI, operationsAPI, paymentGatewayAPI, aiAPI, resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { AppShell, uiStyles, statusStyle } from '../components/AppShell';
import { HyderabadSkyline } from '../components/HeritageMotifs';
import SupportChatPanel from '../components/SupportChatPanel';
import { printPaymentReceipt } from '../utils/receiptPrinter';

const HOUSE_ITEM_OPTIONS = ['Fridge', 'Washing Machine', 'Water Purifier', 'Gas Stove', 'Geyser', 'WiFi Router', 'Sofa', 'Dining Table', 'CCTV', 'Power Backup', 'TV', 'Microwave'];
const ROOM_ITEM_OPTIONS = ['AC', 'Attached Bathroom', 'Balcony', 'Wardrobe', 'Ceiling Fan', 'Study Table', 'Mirror', 'Curtains'];
const BED_ITEM_OPTIONS = ['Mattress', 'Pillow', 'Bedsheet', 'Locker/Cupboard', 'Study Lamp', 'Side Table', 'Charging Socket'];

const toggleCsvItem = (current, item) => {
  const list = (current || '').split(',').map((s) => s.trim()).filter(Boolean);
  const exists = list.some((x) => x.toLowerCase() === item.toLowerCase());
  return (exists ? list.filter((x) => x.toLowerCase() !== item.toLowerCase()) : [...list, item]).join(', ');
};

const TABS = [
  { key: 'properties', label: '🏢 Properties, Rooms & Beds' },
  { key: 'add-property', label: '+ Add Property' },
  { key: 'bookings', label: '📋 Bookings & Move-In/Out' },
  { key: 'rent', label: '💰 Rent Records & Invoices' },
  { key: 'maintenance', label: '🔧 Maintenance & Visits' },
  { key: 'support', label: '💬 Admin Support' },
];

const LandlordDashboard = () => {
  const { user } = useAuth();
  const [tab, setTab] = useState('properties');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const [properties, setProperties] = useState([]);
  const [selectedProp, setSelectedProp] = useState(null);
  const [propForm, setPropForm] = useState({
    name: '', addressLine: '', city: user?.city || '', area: user?.area || '', pincode: '', latitude: '', longitude: '',
    propertyType: 'SHARED_FLAT', furnishing: 'FULLY_FURNISHED', houseFacing: 'EAST', genderPreference: 'CO_ED', foodPolicy: 'SELF_COOKING',
    description: '', amenities: '', houseItems: '', houseRules: '', coverPhotoUrl: '', photoUrls: '',
  });
  const [roomForm, setRoomForm] = useState({ roomNumber: '', totalBeds: 2, roomType: 'SHARED', amenities: '', includedItems: '', photoUrls: '' });
  const [bedForm, setBedForm] = useState({ roomId: '', bedNumber: '', monthlyRent: '', depositAmount: '', description: '', includedItems: '', photoUrl: '', photoUrls: '' });
  const [locForm, setLocForm] = useState({ addressLine: '', area: '', city: '', pincode: '', latitude: '', longitude: '' });
  const [rentEstimate, setRentEstimate] = useState(null);

  const [bookings, setBookings] = useState([]);
  const [leases, setLeases] = useState([]);
  const [payments, setPayments] = useState([]);
  const [txHistory, setTxHistory] = useState([]);
  const [invoiceForm, setInvoiceForm] = useState({ leaseId: '', billingMonth: '', dueDate: '' });
  const [bulkInvoiceForm, setBulkInvoiceForm] = useState({ billingMonth: '', dueDate: '' });
  const [editingBedId, setEditingBedId] = useState(null);
  const [bedPriceForm, setBedPriceForm] = useState({ monthlyRent: '', depositAmount: '', updateActiveLease: true });
  const [bookingFilter, setBookingFilter] = useState('ALL');
  const [rentFilter, setRentFilter] = useState('ALL');
  const [leaseReviseMap, setLeaseReviseMap] = useState({});
  const [tickets, setTickets] = useState([]);
  const [visits, setVisits] = useState([]);

  useEffect(() => {
    loadProperties();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (tab === 'bookings') loadBookings();
    if (tab === 'rent') { loadLeases(); loadPayments(); loadTxHistory(); }
    if (tab === 'maintenance') { loadTickets(); loadVisits(); }
  }, [tab]);

  useEffect(() => {
    if (!selectedProp) return;
    setLocForm({
      addressLine: selectedProp.addressLine || '',
      area: selectedProp.area || '',
      city: selectedProp.city || '',
      pincode: selectedProp.pincode || '',
      latitude: selectedProp.latitude != null ? String(selectedProp.latitude) : '',
      longitude: selectedProp.longitude != null ? String(selectedProp.longitude) : '',
    });
  }, [selectedProp]);

  const loadProperties = async () => {
    try {
      const res = await propertyAPI.myProperties();
      setProperties(res.data);
      if (selectedProp) {
        const updated = res.data.find((p) => p.id === selectedProp.id);
        if (updated) setSelectedProp(updated);
      }
    } catch (e) {}
  };

  const loadBookings = async () => { try { setBookings((await bookingAPI.landlordBookings()).data); } catch (e) {} };
  const loadLeases = async () => { try { setLeases((await financeAPI.landlordLeases()).data); } catch (e) {} };
  const loadPayments = async () => { try { setPayments((await financeAPI.landlordRent()).data); } catch (e) {} };
  const loadTxHistory = async () => { try { setTxHistory((await paymentGatewayAPI.landlordHistory()).data); } catch (e) {} };
  const loadTickets = async () => { try { setTickets((await maintenanceAPI.landlordTickets()).data); } catch (e) {} };
  const loadVisits = async () => { try { setVisits((await operationsAPI.myVisits()).data); } catch (e) {} };

  const estimateBedRent = async () => {
    if (!selectedProp) return;
    const room = (selectedProp.rooms || []).find((r) => String(r.id) === String(bedForm.roomId));
    try {
      const res = await aiAPI.rentEstimate({
        city: selectedProp.city,
        area: selectedProp.area,
        propertyType: selectedProp.propertyType,
        furnishing: selectedProp.furnishing,
        roomType: room?.roomType || 'SHARED',
        amenities: (selectedProp.amenities || '') + ' ' + (room?.amenities || ''),
      });
      setRentEstimate(res.data);
      setBedForm((prev) => ({
        ...prev,
        monthlyRent: String(res.data.recommendedRent),
        depositAmount: String(res.data.recommendedDeposit),
      }));
      setMsg(`✨ AI recommended ₹${res.data.recommendedRent}/mo rent and ₹${res.data.recommendedDeposit} deposit`);
    } catch {
      setMsg('❌ Could not compute AI rent estimate');
    }
  };

  const uploadMultipleFiles = async (fileList, onUrls) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    setMsg(`⏳ Uploading ${files.length} photo(s)...`);
    try {
      const uploaded = [];
      for (const f of files) {
        const res = await operationsAPI.uploadFile(f);
        uploaded.push(res.data.url);
      }
      onUrls(uploaded);
      setMsg(`✅ Uploaded ${uploaded.length} photo(s)!`);
    } catch (err) {
      const detail = err.response?.data?.message || err.message || 'One or more photo uploads failed';
      setMsg('❌ ' + detail);
    }
  };

  const addProperty = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await propertyAPI.create({
        ...propForm,
        latitude: propForm.latitude ? Number(propForm.latitude) : null,
        longitude: propForm.longitude ? Number(propForm.longitude) : null,
      });
      setMsg('✅ Property created with photos & items! Now add rooms & beds.');
      setPropForm({
        name: '', addressLine: '', city: user?.city || '', area: user?.area || '', pincode: '', latitude: '', longitude: '',
        propertyType: 'SHARED_FLAT', furnishing: 'FULLY_FURNISHED', houseFacing: 'EAST', genderPreference: 'CO_ED', foodPolicy: 'SELF_COOKING',
        description: '', amenities: '', houseItems: '', houseRules: '', coverPhotoUrl: '', photoUrls: '',
      });
      await loadProperties();
      setTab('properties');
    } catch (e) { setMsg('❌ ' + (e.response?.data?.message || 'Failed to add property')); }
    setLoading(false);
  };

  const addRoom = async (e) => {
    e.preventDefault();
    if (!selectedProp) return;
    try {
      await roomBedAPI.createRoom({ propertyId: selectedProp.id, ...roomForm, totalBeds: Number(roomForm.totalBeds) });
      setMsg('✅ Room added with photos & items!');
      setRoomForm({ roomNumber: '', totalBeds: 2, roomType: 'SHARED', amenities: '', includedItems: '', photoUrls: '' });
      loadProperties();
    } catch (e) { setMsg('❌ ' + (e.response?.data?.message || 'Failed to add room')); }
  };

  const addBed = async (e) => {
    e.preventDefault();
    try {
      await roomBedAPI.createBed({
        roomId: Number(bedForm.roomId),
        bedNumber: bedForm.bedNumber,
        monthlyRent: Number(bedForm.monthlyRent),
        depositAmount: bedForm.depositAmount ? Number(bedForm.depositAmount) : Number(bedForm.monthlyRent),
        description: bedForm.description,
        includedItems: bedForm.includedItems,
        photoUrl: bedForm.photoUrl,
        photoUrls: bedForm.photoUrls,
      });
      setMsg('✅ Bed added with photo & items!');
      setBedForm({ roomId: '', bedNumber: '', monthlyRent: '', depositAmount: '', description: '', includedItems: '', photoUrl: '', photoUrls: '' });
      loadProperties();
    } catch (e) { setMsg('❌ ' + (e.response?.data?.message || 'Failed to add bed')); }
  };

  const detectGps = (onCoords) => {
    if (!navigator.geolocation) {
      return setMsg('❌ Browser geolocation is not supported');
    }
    setMsg('⏳ Detecting GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onCoords(pos.coords.latitude.toFixed(6), pos.coords.longitude.toFixed(6));
        setMsg('✅ GPS coordinates filled! Save to apply.');
      },
      (err) => setMsg('❌ Location access unavailable: ' + err.message),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const savePropertyLocation = async (e) => {
    e.preventDefault();
    if (!selectedProp) return;
    try {
      await propertyAPI.updateMediaItems(selectedProp.id, {
        addressLine: locForm.addressLine,
        area: locForm.area,
        city: locForm.city,
        pincode: locForm.pincode,
        latitude: locForm.latitude !== '' ? Number(locForm.latitude) : undefined,
        longitude: locForm.longitude !== '' ? Number(locForm.longitude) : undefined,
      });
      setMsg('✅ Address & Map Coordinates (Latitude/Longitude) updated!');
      await loadProperties();
    } catch (err) {
      setMsg('❌ ' + (err.response?.data?.message || 'Failed to update location'));
    }
  };

  const togglePropertyActive = async (prop, active) => {
    const label = active ? 'make live again' : 'temporarily pause & hide from tenants';
    if (!window.confirm(`Are you sure you want to ${label} "${prop.name}"?`)) return;
    try {
      await propertyAPI.toggleActive(prop.id, active);
      setMsg(active ? `✅ "${prop.name}" is now LIVE for tenants!` : `⏸️ "${prop.name}" paused and hidden from tenants.`);
      await loadProperties();
    } catch (err) {
      setMsg('❌ ' + (err.response?.data?.message || 'Failed to update listing status'));
    }
  };

  const deleteProperty = async (prop) => {
    if (!window.confirm(`Permanently delete "${prop.name}"? (Blocked automatically if bookings/leases exist; use Pause otherwise.)`)) return;
    try {
      await propertyAPI.deleteProperty(prop.id);
      setMsg(`🗑️ "${prop.name}" permanently deleted.`);
      if (selectedProp?.id === prop.id) setSelectedProp(null);
      await loadProperties();
    } catch (err) {
      setMsg('❌ ' + (err.response?.data?.message || 'Failed to delete property'));
    }
  };

  const generateInvoice = async (e) => {
    e.preventDefault();
    try {
      await financeAPI.generateInvoice({ ...invoiceForm, leaseId: Number(invoiceForm.leaseId) });
      setMsg('✅ Monthly rent invoice generated!');
      setInvoiceForm({ leaseId: '', billingMonth: '', dueDate: '' });
      loadPayments();
    } catch (e) { setMsg('❌ ' + (e.response?.data?.message || 'Failed to generate invoice')); }
  };

  const generateBulkInvoices = async (e) => {
    e.preventDefault();
    try {
      const res = await financeAPI.generateBulkInvoices(bulkInvoiceForm);
      const count = res.data?.createdCount ?? 0;
      setMsg('✅ ' + (res.data?.message || `Generated ${count} invoice(s) for active tenants!`));
      setBulkInvoiceForm({ billingMonth: '', dueDate: '' });
      loadPayments();
    } catch (err) {
      setMsg('❌ ' + (err.response?.data?.message || 'Bulk invoice generation failed'));
    }
  };

  const saveBedPricing = async (bedId) => {
    if (!bedPriceForm.monthlyRent || Number(bedPriceForm.monthlyRent) <= 0) {
      return setMsg('❌ Enter a valid positive Monthly Rent.');
    }
    try {
      await roomBedAPI.updateBedPricing(bedId, {
        monthlyRent: Number(bedPriceForm.monthlyRent),
        depositAmount: bedPriceForm.depositAmount !== '' ? Number(bedPriceForm.depositAmount) : undefined,
        updateActiveLease: !!bedPriceForm.updateActiveLease,
      });
      setMsg('✅ Bed rent updated!' + (bedPriceForm.updateActiveLease ? ' Active tenant lease also updated & notified.' : ''));
      setEditingBedId(null);
      loadProperties();
      loadLeases();
    } catch (err) {
      setMsg('❌ ' + (err.response?.data?.message || 'Failed to update bed rent'));
    }
  };

  const reviseLeaseRent = async (lease) => {
    const draft = leaseReviseMap[lease.id] || {};
    const nextRent = Number(draft.monthlyRent);
    if (!nextRent || nextRent <= 0) {
      return setMsg('❌ Enter new Monthly Rent for Lease #' + lease.id);
    }
    try {
      await financeAPI.reviseLeaseRent(lease.id, {
        monthlyRent: nextRent,
        depositAmount: draft.depositAmount !== '' && draft.depositAmount != null ? Number(draft.depositAmount) : undefined,
        syncBedPrice: true,
        reason: draft.reason || 'Annual rent revision',
      });
      setMsg(`✅ Rent revised to ₹${nextRent}/mo for ${lease.tenantName} (tenant notified).`);
      setLeaseReviseMap((prev) => ({ ...prev, [lease.id]: {} }));
      loadLeases();
      loadProperties();
    } catch (err) {
      setMsg('❌ ' + (err.response?.data?.message || 'Rent revision failed'));
    }
  };

  const totalBeds = properties.reduce((acc, p) => acc + (p.totalBeds || 0), 0);
  const availBeds = properties.reduce((acc, p) => acc + (p.availableBeds || 0), 0);
  const occupiedBeds = properties.reduce((acc, p) => acc + (p.occupiedBeds || 0), 0);

  return (
    <AppShell title="Landlord Portal" accentColor="#7c3aed" tabs={TABS} activeTab={tab} onTabChange={setTab} alertMsg={msg} onClearAlert={() => setMsg('')}>
      <div style={{ ...uiStyles.card, position: 'relative', overflow: 'hidden', background: 'linear-gradient(125deg, #1e1b4b 0%, #5b21b6 62%, #9a3412 100%)', color: '#fff', padding: '14px 20px', marginBottom: 16 }}>
        <HyderabadSkyline opacity={0.16} style={{ height: 70 }} />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: '#fde68a', textTransform: 'uppercase', letterSpacing: 0.6 }}>🇮🇳 Partner Owner Portal • 0% Direct UPI Rent &amp; Deposits</div>
          <div style={{ fontSize: 14, opacity: 0.94, marginTop: 2 }}>List verified PGs, hostels &amp; shared flats across Hyderabad and India — track beds, UTRs &amp; rent effortlessly.</div>
        </div>
      </div>

      <div className="rm-stagger" style={uiStyles.statGrid}>
        {[
          { label: 'Total Properties', val: properties.length, color: '#7c3aed' },
          { label: 'Total Beds', val: totalBeds, color: '#1d4ed8' },
          { label: 'Available Beds', val: availBeds, color: '#16a34a' },
          { label: 'Occupied Beds', val: occupiedBeds, color: '#d97706' },
        ].map((s) => (
          <div key={s.label} className="rm-stat-card" style={{ ...uiStyles.card, textAlign: 'center', marginBottom: 0, borderTop: `4px solid ${s.color}` }}>
            <div style={{ fontSize: 30, fontWeight: 800, color: s.color }}>{s.val}</div>
            <div style={{ fontSize: 13, color: '#64748b' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* TAB 1: PROPERTIES, ROOMS & BEDS */}
      {tab === 'properties' && (
        <div style={{ marginTop: 18 }}>
          <div className="rm-stagger" style={uiStyles.grid}>
            {properties.map((p) => (
              <div key={p.id} className="card-3d" style={uiStyles.card}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <h3 style={{ margin: 0 }}>{p.name}</h3>
                  <span style={statusStyle(p.status)}>{p.status?.replace('_', ' ')}</span>
                </div>
                <div style={{ fontSize: 13, color: '#64748b', margin: '6px 0' }}>
                  📍 {p.area}, {p.city} {p.houseFacing ? `• 🧭 ${p.houseFacing.replace('_', ' ')} Facing` : ''} {p.genderPreference ? `• ${p.genderPreference.replace('_', ' ')}` : ''}
                </div>
                <div style={{ fontSize: 13, marginBottom: 10 }}>
                  Total: <strong>{p.totalBeds}</strong> • Available: <strong style={{ color: '#16a34a' }}>{p.availableBeds}</strong> • Reserved: <strong>{p.reservedBeds}</strong> • Occupied: <strong>{p.occupiedBeds}</strong>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button style={uiStyles.btnPrimary} onClick={() => setSelectedProp(p)}>Manage Rooms &amp; Beds</button>
                  {p.status === 'APPROVED' && (
                    <button style={{ ...uiStyles.btnSecondary, color: '#92400e', borderColor: '#fcd34d', background: '#fffbeb' }} onClick={() => togglePropertyActive(p, false)}>
                      ⏸️ Pause (Maintenance)
                    </button>
                  )}
                  {p.status === 'INACTIVE' && (
                    <button style={uiStyles.btnSuccess} onClick={() => togglePropertyActive(p, true)}>
                      ▶️ Resume Listing
                    </button>
                  )}
                  <button style={{ ...uiStyles.btnDanger, padding: '8px 10px' }} onClick={() => deleteProperty(p)} title="Delete demolished/unused property">
                    🗑️
                  </button>
                </div>
              </div>
            ))}
          </div>

          {selectedProp && (
            <div style={{ ...uiStyles.card, border: '2px solid #7c3aed', marginTop: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ margin: 0 }}>🛏️ Manage Rooms & Beds: {selectedProp.name}</h2>
                <button style={uiStyles.btnSecondary} onClick={() => setSelectedProp(null)}>Close</button>
              </div>

              {/* House Photos & Items Quick Manager */}
              <div style={{ background: '#f8fafc', padding: 14, borderRadius: 10, marginTop: 12, border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <strong>📸 House Gallery & Appliances / Items</strong>
                    <div style={{ fontSize: 12, color: '#64748b' }}>
                      Items: {selectedProp.houseItems || 'None added yet'}
                    </div>
                  </div>
                  <label style={{ ...uiStyles.btnSecondary, cursor: 'pointer' }}>
                    + Upload House Photos
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      style={{ display: 'none' }}
                      onChange={(e) => uploadMultipleFiles(e.target.files, async (urls) => {
                        const existing = (selectedProp.photoUrls || '').split(',').map((s) => s.trim()).filter(Boolean);
                        const merged = [...existing, ...urls].join(', ');
                        await propertyAPI.updateMediaItems(selectedProp.id, {
                          coverPhotoUrl: selectedProp.coverPhotoUrl || urls[0],
                          photoUrls: merged,
                        });
                        loadProperties();
                      })}
                    />
                  </label>
                </div>
                {selectedProp.photoUrls && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                    {selectedProp.photoUrls.split(',').map((u) => u.trim()).filter(Boolean).map((u, idx) => (
                      <img key={idx} src={resolveMediaUrl(u)} alt="House" style={{ width: 92, height: 68, objectFit: 'cover', borderRadius: 6, border: '1px solid #cbd5e1' }} />
                    ))}
                  </div>
                )}
              </div>

              {/* Address & Google Maps Coordinates Editor */}
              <form onSubmit={savePropertyLocation} style={{ background: '#f8fafc', padding: 14, borderRadius: 10, marginTop: 12, border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                  <div>
                    <strong>📍 Address &amp; Google Maps Coordinates (Latitude / Longitude)</strong>
                    <div style={{ fontSize: 12, color: '#64748b' }}>
                      {selectedProp.latitude != null && selectedProp.longitude != null
                        ? `Current Pin: ${selectedProp.latitude}, ${selectedProp.longitude}`
                        : 'No exact Latitude/Longitude set yet — add coordinates below for exact Google Maps pin'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      style={{ ...uiStyles.btnSecondary, fontSize: 12 }}
                      onClick={() => detectGps((lat, lng) => setLocForm((prev) => ({ ...prev, latitude: lat, longitude: lng })))}
                    >
                      📡 Use My GPS
                    </button>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(locForm.latitude && locForm.longitude ? `${locForm.latitude},${locForm.longitude}` : `${locForm.addressLine} ${locForm.area} ${locForm.city}`)}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ ...uiStyles.btnSecondary, textDecoration: 'none', fontSize: 12 }}
                    >
                      🗺️ Pin on Maps
                    </a>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
                  <input required placeholder="Street Address" value={locForm.addressLine} onChange={(e) => setLocForm({ ...locForm, addressLine: e.target.value })} style={{ ...uiStyles.input, marginBottom: 0 }} />
                  <input required placeholder="Area" value={locForm.area} onChange={(e) => setLocForm({ ...locForm, area: e.target.value })} style={{ ...uiStyles.input, marginBottom: 0 }} />
                  <input required placeholder="City" value={locForm.city} onChange={(e) => setLocForm({ ...locForm, city: e.target.value })} style={{ ...uiStyles.input, marginBottom: 0 }} />
                  <input placeholder="Pincode" value={locForm.pincode} onChange={(e) => setLocForm({ ...locForm, pincode: e.target.value })} style={{ ...uiStyles.input, marginBottom: 0 }} />
                  <input type="number" step="any" placeholder="Latitude (e.g. 17.4948)" value={locForm.latitude} onChange={(e) => setLocForm({ ...locForm, latitude: e.target.value })} style={{ ...uiStyles.input, marginBottom: 0 }} />
                  <input type="number" step="any" placeholder="Longitude (e.g. 78.3996)" value={locForm.longitude} onChange={(e) => setLocForm({ ...locForm, longitude: e.target.value })} style={{ ...uiStyles.input, marginBottom: 0 }} />
                  <button type="submit" style={{ ...uiStyles.btnPrimary, background: '#7c3aed' }}>Save Location</button>
                </div>
              </form>

              <div className="rm-grid-2" style={{ gap: 16, marginTop: 16 }}>
                <form onSubmit={addRoom} style={{ background: '#f8fafc', padding: 14, borderRadius: 10 }}>
                  <h4 style={{ marginTop: 0 }}>+ Add Room (Photos & Items)</h4>
                  <input required placeholder="Room Number (e.g. 101)" value={roomForm.roomNumber} onChange={(e) => setRoomForm({ ...roomForm, roomNumber: e.target.value })} style={uiStyles.input} />
                  <div className="rm-grid-2" style={{ gap: 8 }}>
                    <input type="number" min="1" required placeholder="Total Beds" value={roomForm.totalBeds} onChange={(e) => setRoomForm({ ...roomForm, totalBeds: e.target.value })} style={uiStyles.input} />
                    <select value={roomForm.roomType} onChange={(e) => setRoomForm({ ...roomForm, roomType: e.target.value })} style={uiStyles.input}>
                      <option value="SHARED">Shared</option>
                      <option value="SINGLE">Single</option>
                      <option value="DORMITORY">Dormitory</option>
                    </select>
                  </div>
                  <label style={{ fontSize: 11.5, fontWeight: 600 }}>Items in this Room (Click to select)</label>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', margin: '4px 0 6px' }}>
                    {ROOM_ITEM_OPTIONS.map((item) => {
                      const active = roomForm.includedItems.toLowerCase().includes(item.toLowerCase());
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setRoomForm({ ...roomForm, includedItems: toggleCsvItem(roomForm.includedItems, item) })}
                          style={{
                            fontSize: 11, padding: '3px 8px', borderRadius: 12, cursor: 'pointer', fontWeight: 600,
                            border: active ? '1px solid #7c3aed' : '1px solid #cbd5e1',
                            background: active ? '#f3e8ff' : '#fff', color: active ? '#6b21a8' : '#334155',
                          }}
                        >
                          {active ? '✓ ' : '+ '}{item}
                        </button>
                      );
                    })}
                  </div>
                  <input placeholder="Room items / amenities (AC, Wardrobe...)" value={roomForm.includedItems} onChange={(e) => setRoomForm({ ...roomForm, includedItems: e.target.value, amenities: e.target.value })} style={uiStyles.input} />
                  <label style={{ fontSize: 11.5, fontWeight: 600 }}>Upload Room Photos</label>
                  <input type="file" accept="image/*" multiple onChange={(e) => uploadMultipleFiles(e.target.files, (urls) => setRoomForm((prev) => ({ ...prev, photoUrls: [...(prev.photoUrls ? prev.photoUrls.split(',').map((s) => s.trim()) : []), ...urls].join(', ') })))} style={uiStyles.input} />
                  {roomForm.photoUrls && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                      {roomForm.photoUrls.split(',').map((u) => u.trim()).filter(Boolean).map((u, i) => (
                        <img key={i} src={resolveMediaUrl(u)} alt="Room" style={{ width: 64, height: 48, objectFit: 'cover', borderRadius: 6 }} />
                      ))}
                    </div>
                  )}
                  <button type="submit" style={{ ...uiStyles.btnPrimary, background: '#7c3aed' }}>Create Room</button>
                </form>

                <form onSubmit={addBed} style={{ background: '#f8fafc', padding: 14, borderRadius: 10 }}>
                  <h4 style={{ marginTop: 0 }}>+ Add Bed to Room (Photos & Items)</h4>
                  <select required value={bedForm.roomId} onChange={(e) => setBedForm({ ...bedForm, roomId: e.target.value })} style={uiStyles.input}>
                    <option value="">Select Room...</option>
                    {(selectedProp.rooms || []).map((r) => <option key={r.id} value={r.id}>Room {r.roomNumber} ({r.roomType})</option>)}
                  </select>
                  <input required placeholder="Bed Number (e.g. B-101-A)" value={bedForm.bedNumber} onChange={(e) => setBedForm({ ...bedForm, bedNumber: e.target.value })} style={uiStyles.input} />
                  <div className="rm-grid-2" style={{ gap: 8 }}>
                    <input type="number" required placeholder="Monthly Rent ₹" value={bedForm.monthlyRent} onChange={(e) => setBedForm({ ...bedForm, monthlyRent: e.target.value })} style={uiStyles.input} />
                    <input type="number" placeholder="Deposit ₹" value={bedForm.depositAmount} onChange={(e) => setBedForm({ ...bedForm, depositAmount: e.target.value })} style={uiStyles.input} />
                  </div>
                  <label style={{ fontSize: 11.5, fontWeight: 600 }}>Items Provided with Bed</label>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', margin: '4px 0 6px' }}>
                    {BED_ITEM_OPTIONS.map((item) => {
                      const active = bedForm.includedItems.toLowerCase().includes(item.toLowerCase());
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setBedForm({ ...bedForm, includedItems: toggleCsvItem(bedForm.includedItems, item) })}
                          style={{
                            fontSize: 11, padding: '3px 8px', borderRadius: 12, cursor: 'pointer', fontWeight: 600,
                            border: active ? '1px solid #16a34a' : '1px solid #cbd5e1',
                            background: active ? '#dcfce7' : '#fff', color: active ? '#166534' : '#334155',
                          }}
                        >
                          {active ? '✓ ' : '+ '}{item}
                        </button>
                      );
                    })}
                  </div>
                  <input placeholder="Bed items (Mattress, Pillow, Locker...)" value={bedForm.includedItems} onChange={(e) => setBedForm({ ...bedForm, includedItems: e.target.value })} style={uiStyles.input} />
                  <input placeholder="Bed description (e.g. Window side cot)" value={bedForm.description} onChange={(e) => setBedForm({ ...bedForm, description: e.target.value })} style={uiStyles.input} />
                  <label style={{ fontSize: 11.5, fontWeight: 600 }}>Upload Bed Photos</label>
                  <input type="file" accept="image/*" multiple onChange={(e) => uploadMultipleFiles(e.target.files, (urls) => setBedForm((prev) => ({ ...prev, photoUrl: prev.photoUrl || urls[0], photoUrls: [...(prev.photoUrls ? prev.photoUrls.split(',').map((s) => s.trim()) : []), ...urls].join(', ') })))} style={uiStyles.input} />
                  {bedForm.photoUrls && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                      {bedForm.photoUrls.split(',').map((u) => u.trim()).filter(Boolean).map((u, i) => (
                        <img key={i} src={resolveMediaUrl(u)} alt="Bed" style={{ width: 64, height: 48, objectFit: 'cover', borderRadius: 6 }} />
                      ))}
                    </div>
                  )}
                  {rentEstimate && (
                    <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8, padding: 8, fontSize: 12, color: '#1e3a8a', marginBottom: 10 }}>
                      <strong>✨ AI Fair Range:</strong> ₹{rentEstimate.suggestedMinRent}–₹{rentEstimate.suggestedMaxRent}/mo • {rentEstimate.reasoning}
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button type="button" onClick={estimateBedRent} style={{ ...uiStyles.btnSecondary, background: '#eef2ff', color: '#4338ca', borderColor: '#c7d2fe' }}>
                      ✨ AI Fair Rent
                    </button>
                    <button type="submit" style={{ ...uiStyles.btnSuccess }}>Add Bed</button>
                  </div>
                </form>
              </div>

              <h4 style={{ marginTop: 18 }}>Current Rooms & Bed Occupancy</h4>
              <div style={uiStyles.grid}>
                {(selectedProp.rooms || []).map((r) => (
                  <div key={r.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>Room {r.roomNumber} ({r.roomType})</strong>
                      <label style={{ fontSize: 11, color: '#1d4ed8', cursor: 'pointer', fontWeight: 600 }}>
                        + Room Photo
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          style={{ display: 'none' }}
                          onChange={(e) => uploadMultipleFiles(e.target.files, async (urls) => {
                            const existing = (r.photoUrls || '').split(',').map((s) => s.trim()).filter(Boolean);
                            await roomBedAPI.updateRoomMediaItems(r.id, { photoUrls: [...existing, ...urls].join(', ') });
                            loadProperties();
                          })}
                        />
                      </label>
                    </div>
                    {r.includedItems && <div style={{ fontSize: 11.5, color: '#475569', marginTop: 4 }}>Items: {r.includedItems}</div>}
                    {r.photoUrls && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                        {r.photoUrls.split(',').map((u) => u.trim()).filter(Boolean).map((u, idx) => (
                          <img key={idx} src={resolveMediaUrl(u)} alt="Room" style={{ width: 64, height: 48, objectFit: 'cover', borderRadius: 6 }} />
                        ))}
                      </div>
                    )}
                    {(r.beds || []).length === 0 && <div style={{ fontSize: 12, color: '#64748b', marginTop: 6 }}>No beds added yet.</div>}
                    {(r.beds || []).map((b) => (
                      <div key={b.id} style={{ padding: '8px 0', borderTop: '1px solid #f1f5f9', marginTop: 6 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            {b.photoUrl && <img src={resolveMediaUrl(b.photoUrl)} alt={b.bedNumber} style={{ width: 48, height: 38, objectFit: 'cover', borderRadius: 6 }} />}
                            <div>
                              <strong>{b.bedNumber}</strong> — ₹{b.monthlyRent}/mo {b.depositAmount ? <span style={{ fontSize: 11, color: '#64748b' }}>(Deposit: ₹{b.depositAmount})</span> : null}
                              {b.includedItems && <div style={{ fontSize: 11, color: '#475569' }}>Items: {b.includedItems}</div>}
                              {b.availableFrom && <div style={{ fontSize: 11, color: '#c2410c' }}>Vacating: {b.availableFrom}</div>}
                            </div>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                            <span style={statusStyle(b.status)}>{b.status}</span>
                            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                              <button
                                type="button"
                                style={{ fontSize: 10.5, padding: '2px 7px', borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff', color: '#334155', cursor: 'pointer' }}
                                onClick={() => {
                                  if (editingBedId === b.id) {
                                    setEditingBedId(null);
                                  } else {
                                    setEditingBedId(b.id);
                                    setBedPriceForm({
                                      monthlyRent: String(b.monthlyRent || ''),
                                      depositAmount: b.depositAmount != null ? String(b.depositAmount) : '',
                                      updateActiveLease: true,
                                    });
                                  }
                                }}
                              >
                                {editingBedId === b.id ? 'Close' : '✏️ Edit Rent'}
                              </button>
                              <label style={{ fontSize: 10.5, color: '#1d4ed8', cursor: 'pointer' }}>
                                + Bed Photo
                                <input
                                  type="file"
                                  accept="image/*"
                                  style={{ display: 'none' }}
                                  onChange={(e) => uploadMultipleFiles(e.target.files, async (urls) => {
                                    const existing = (b.photoUrls || '').split(',').map((s) => s.trim()).filter(Boolean);
                                    await roomBedAPI.updateBedMediaItems(b.id, { photoUrl: b.photoUrl || urls[0], photoUrls: [...existing, ...urls].join(', ') });
                                    loadProperties();
                                  })}
                                />
                              </label>
                            </div>
                          </div>
                        </div>
                        {editingBedId === b.id && (
                          <div style={{ marginTop: 8, padding: 10, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                            <input
                              type="number"
                              min="1"
                              placeholder="New Monthly Rent ₹"
                              value={bedPriceForm.monthlyRent}
                              onChange={(e) => setBedPriceForm({ ...bedPriceForm, monthlyRent: e.target.value })}
                              style={{ ...uiStyles.input, width: 140, marginBottom: 0 }}
                            />
                            <input
                              type="number"
                              min="0"
                              placeholder="Deposit ₹"
                              value={bedPriceForm.depositAmount}
                              onChange={(e) => setBedPriceForm({ ...bedPriceForm, depositAmount: e.target.value })}
                              style={{ ...uiStyles.input, width: 120, marginBottom: 0 }}
                            />
                            <label style={{ fontSize: 11.5, color: '#334155', display: 'flex', alignItems: 'center', gap: 4 }}>
                              <input
                                type="checkbox"
                                checked={bedPriceForm.updateActiveLease}
                                onChange={(e) => setBedPriceForm({ ...bedPriceForm, updateActiveLease: e.target.checked })}
                              />
                              Also update active tenant lease
                            </label>
                            <button type="button" style={uiStyles.btnSuccess} onClick={() => saveBedPricing(b.id)}>Save Rent</button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ADD PROPERTY */}
      {tab === 'add-property' && (
        <div style={{ ...uiStyles.card, maxWidth: 640, marginTop: 18 }}>
          <h3 style={{ marginTop: 0 }}>Register New Rental Property</h3>
          <form onSubmit={addProperty}>
            <input required placeholder="Property Name" value={propForm.name} onChange={(e) => setPropForm({ ...propForm, name: e.target.value })} style={uiStyles.input} />
            <input required placeholder="Street Address" value={propForm.addressLine} onChange={(e) => setPropForm({ ...propForm, addressLine: e.target.value })} style={uiStyles.input} />
            <div className="rm-grid-3" style={{ gap: 8 }}>
              <input required placeholder="City" value={propForm.city} onChange={(e) => setPropForm({ ...propForm, city: e.target.value })} style={uiStyles.input} />
              <input required placeholder="Area" value={propForm.area} onChange={(e) => setPropForm({ ...propForm, area: e.target.value })} style={uiStyles.input} />
              <input placeholder="Pincode" value={propForm.pincode} onChange={(e) => setPropForm({ ...propForm, pincode: e.target.value })} style={uiStyles.input} />
            </div>
            <div className="rm-grid-coords">
              <input type="number" step="any" placeholder="Google Maps Latitude (Optional)" value={propForm.latitude} onChange={(e) => setPropForm({ ...propForm, latitude: e.target.value })} style={uiStyles.input} />
              <input type="number" step="any" placeholder="Google Maps Longitude (Optional)" value={propForm.longitude} onChange={(e) => setPropForm({ ...propForm, longitude: e.target.value })} style={uiStyles.input} />
              <button
                type="button"
                onClick={() => detectGps((lat, lng) => setPropForm((prev) => ({ ...prev, latitude: lat, longitude: lng })))}
                style={{ ...uiStyles.btnSecondary, fontSize: 12, marginBottom: 10 }}
              >
                📡 Use GPS
              </button>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(propForm.latitude && propForm.longitude ? `${propForm.latitude},${propForm.longitude}` : `${propForm.addressLine} ${propForm.area} ${propForm.city}`)}`}
                target="_blank"
                rel="noreferrer"
                style={{ ...uiStyles.btnSecondary, textDecoration: 'none', fontSize: 12, marginBottom: 10 }}
              >
                📍 Pin on Maps
              </a>
            </div>
            <div className="rm-grid-2" style={{ gap: 8 }}>
              <select value={propForm.propertyType} onChange={(e) => setPropForm({ ...propForm, propertyType: e.target.value })} style={uiStyles.input}>
                <option value="SHARED_FLAT">Shared Flat</option>
                <option value="CO_LIVING">Co-Living</option>
                <option value="PG_HOSTEL">PG / Hostel</option>
                <option value="STUDIO">Studio</option>
              </select>
              <select value={propForm.furnishing} onChange={(e) => setPropForm({ ...propForm, furnishing: e.target.value })} style={uiStyles.input}>
                <option value="FULLY_FURNISHED">Fully Furnished</option>
                <option value="SEMI_FURNISHED">Semi Furnished</option>
                <option value="UNFURNISHED">Unfurnished</option>
              </select>
            </div>
            <div className="rm-grid-3" style={{ gap: 8 }}>
              <div>
                <label style={{ fontSize: 11.5, fontWeight: 600 }}>House Facing (Vastu)</label>
                <select value={propForm.houseFacing} onChange={(e) => setPropForm({ ...propForm, houseFacing: e.target.value })} style={uiStyles.input}>
                  <option value="EAST">East Facing</option>
                  <option value="NORTH">North Facing</option>
                  <option value="NORTH_EAST">North-East Facing</option>
                  <option value="WEST">West Facing</option>
                  <option value="SOUTH">South Facing</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: 11.5, fontWeight: 600 }}>Allowed Residents</label>
                <select value={propForm.genderPreference} onChange={(e) => setPropForm({ ...propForm, genderPreference: e.target.value })} style={uiStyles.input}>
                  <option value="CO_ED">Co-Ed / Anyone</option>
                  <option value="BOYS_ONLY">Boys Only</option>
                  <option value="GIRLS_ONLY">Girls Only</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: 11.5, fontWeight: 600 }}>Food / Kitchen</label>
                <select value={propForm.foodPolicy} onChange={(e) => setPropForm({ ...propForm, foodPolicy: e.target.value })} style={uiStyles.input}>
                  <option value="SELF_COOKING">Self Cooking</option>
                  <option value="MEALS_INCLUDED">Meals Included</option>
                  <option value="BOTH">Both Available</option>
                </select>
              </div>
            </div>
            <textarea rows={3} placeholder="Description..." value={propForm.description} onChange={(e) => setPropForm({ ...propForm, description: e.target.value })} style={uiStyles.input} />
            <input placeholder="Amenities (WiFi, AC, Washing Machine...)" value={propForm.amenities} onChange={(e) => setPropForm({ ...propForm, amenities: e.target.value })} style={uiStyles.input} />
            <label style={{ fontSize: 12, fontWeight: 600 }}>House Appliances & Items Included (Tenants will see this)</label>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', margin: '4px 0 8px' }}>
              {HOUSE_ITEM_OPTIONS.map((item) => {
                const active = propForm.houseItems.toLowerCase().includes(item.toLowerCase());
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setPropForm({ ...propForm, houseItems: toggleCsvItem(propForm.houseItems, item) })}
                    style={{
                      fontSize: 11.5, padding: '4px 10px', borderRadius: 14, cursor: 'pointer', fontWeight: 600,
                      border: active ? '1px solid #7c3aed' : '1px solid #cbd5e1',
                      background: active ? '#f3e8ff' : '#fff', color: active ? '#6b21a8' : '#334155',
                    }}
                  >
                    {active ? '✓ ' : '+ '}{item}
                  </button>
                );
              })}
            </div>
            <input placeholder="Other house items (e.g. Dining table, Shoe rack...)" value={propForm.houseItems} onChange={(e) => setPropForm({ ...propForm, houseItems: e.target.value })} style={uiStyles.input} />
            <input placeholder="House Rules" value={propForm.houseRules} onChange={(e) => setPropForm({ ...propForm, houseRules: e.target.value })} style={uiStyles.input} />
            <label style={{ fontSize: 12, fontWeight: 600 }}>Upload House Photos (Multiple — Hall, Kitchen, Exterior, Rooms)</label>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => uploadMultipleFiles(e.target.files, (urls) => setPropForm((prev) => ({
                ...prev,
                coverPhotoUrl: prev.coverPhotoUrl || urls[0],
                photoUrls: [...(prev.photoUrls ? prev.photoUrls.split(',').map((s) => s.trim()) : []), ...urls].join(', '),
              })))}
              style={uiStyles.input}
            />
            {propForm.photoUrls && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                {propForm.photoUrls.split(',').map((u) => u.trim()).filter(Boolean).map((u, idx) => (
                  <img key={idx} src={resolveMediaUrl(u)} alt="House upload" style={{ width: 92, height: 68, objectFit: 'cover', borderRadius: 6, border: '1px solid #cbd5e1' }} />
                ))}
              </div>
            )}
            <button type="submit" style={{ ...uiStyles.btnPrimary, background: '#7c3aed' }} disabled={loading}>
              {loading ? 'Submitting...' : 'Submit for Field Verification'}
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: BOOKINGS & MOVE-IN/OUT */}
      {tab === 'bookings' && (() => {
        const oneYearAgo = new Date();
        oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
        const moveInsLastYear = bookings.filter((b) => b.moveInDate && new Date(b.moveInDate) >= oneYearAgo);
        const moveOutsLastYear = bookings.filter((b) => b.moveOutDate && new Date(b.moveOutDate) >= oneYearAgo);
        const activeResidents = bookings.filter((b) => b.status === 'ACTIVE' || b.status === 'NOTICE');
        const visibleBookings = bookings.filter((b) => {
          if (bookingFilter === 'MOVE_IN_1Y') return b.moveInDate && new Date(b.moveInDate) >= oneYearAgo;
          if (bookingFilter === 'MOVE_OUT_1Y') return b.moveOutDate && new Date(b.moveOutDate) >= oneYearAgo;
          if (bookingFilter === 'ACTIVE') return b.status === 'ACTIVE' || b.status === 'NOTICE';
          return true;
        });
        return (
          <div style={{ ...uiStyles.card, marginTop: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Property Bookings &amp; 1-Year Move-In / Move-Out Tracker</h3>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {[
                  { id: 'ALL', label: `All (${bookings.length})` },
                  { id: 'MOVE_IN_1Y', label: `📥 Moved In 1 Yr (${moveInsLastYear.length})` },
                  { id: 'MOVE_OUT_1Y', label: `📤 Moved Out 1 Yr (${moveOutsLastYear.length})` },
                  { id: 'ACTIVE', label: `🏠 Currently Staying (${activeResidents.length})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    style={bookingFilter === f.id ? uiStyles.btnPrimary : uiStyles.btnSecondary}
                    onClick={() => setBookingFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rm-stagger" style={{ ...uiStyles.statGrid, marginBottom: 14 }}>
              <div className="rm-stat-card" style={{ ...uiStyles.card, textAlign: 'center', marginBottom: 0, borderTop: '4px solid #16a34a' }}>
                <div style={{ fontSize: 12, color: '#64748b' }}>Move-Ins (Last 12 Months)</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: '#16a34a' }}>{moveInsLastYear.length}</div>
              </div>
              <div className="rm-stat-card" style={{ ...uiStyles.card, textAlign: 'center', marginBottom: 0, borderTop: '4px solid #dc2626' }}>
                <div style={{ fontSize: 12, color: '#64748b' }}>Move-Outs (Last 12 Months)</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: '#dc2626' }}>{moveOutsLastYear.length}</div>
              </div>
              <div className="rm-stat-card" style={{ ...uiStyles.card, textAlign: 'center', marginBottom: 0, borderTop: '4px solid #2563eb' }}>
                <div style={{ fontSize: 12, color: '#64748b' }}>Currently Active Stays</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: '#2563eb' }}>{activeResidents.length}</div>
              </div>
            </div>

            {visibleBookings.length === 0 && <p style={{ color: '#64748b' }}>No bookings match this filter yet.</p>}
            {visibleBookings.map((b) => (
              <div key={b.id} style={{ padding: 12, border: '1px solid #e2e8f0', borderRadius: 8, marginBottom: 10, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <strong>#{b.id} {b.propertyName} (Bed {b.bedNumber})</strong> — Tenant: {b.tenantName}
                  <div style={{ fontSize: 12.5, color: '#64748b' }}>
                    Rent: ₹{b.monthlyRent}/mo • Status: <span style={statusStyle(b.status)}>{b.status}</span>{' '}
                    {b.depositPaid && <span style={{ ...uiStyles.badge, background: '#dcfce7', color: '#166534' }}>✓ Deposit Paid</span>}
                  </div>
                  <div style={{ fontSize: 11.5, color: '#475569', marginTop: 3 }}>
                    Move-In: <strong>{b.moveInDate ? new Date(b.moveInDate).toLocaleDateString('en-IN') : 'Pending'}</strong>
                    {' '}• Move-Out: <strong>{b.moveOutDate ? new Date(b.moveOutDate).toLocaleDateString('en-IN') : 'Active / Not vacated'}</strong>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {(b.status === 'CONFIRMED') && (
                    <button
                      style={uiStyles.btnSuccess}
                      onClick={() => bookingAPI.moveIn(b.id)
                        .then(() => { setMsg('✅ Move-in completed & Lease created!'); loadBookings(); loadProperties(); })
                        .catch((err) => setMsg('❌ ' + (err.response?.data?.message || 'Move-in failed')))}
                    >
                      Complete Move-In
                    </button>
                  )}
                  {(b.status === 'ACTIVE' || b.status === 'NOTICE') && (
                    <button
                      style={uiStyles.btnDanger}
                      onClick={() => bookingAPI.moveOut(b.id)
                        .then(() => { setMsg('✅ Move-out completed & Bed freed!'); loadBookings(); loadProperties(); })
                        .catch((err) => setMsg('❌ ' + (err.response?.data?.message || 'Move-out failed')))}
                    >
                      Complete Move-Out
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        );
      })()}

      {/* TAB 4: RENT RECORDS */}
      {tab === 'rent' && (() => {
        const paidRows = payments.filter((p) => p.status === 'PAID');
        const unpaidRows = payments.filter((p) => p.status !== 'PAID');
        const critical3MoRows = unpaidRows.filter((p) => (p.leaseUnpaidCount || 0) >= 3);
        const totalCollected = payments.reduce((sum, p) => sum + Number(p.amountPaid || 0), 0);
        const totalPending = payments.reduce((sum, p) => sum + Number(p.pendingAmount || 0), 0);
        const activeLeasesList = leases.filter((l) => l.status === 'ACTIVE' || l.status === 'NOTICE_PERIOD');
        const visiblePayments = payments.filter((p) => {
          if (rentFilter === 'PAID') return p.status === 'PAID';
          if (rentFilter === 'UNPAID') return p.status !== 'PAID';
          if (rentFilter === 'CRITICAL_3M') return p.status !== 'PAID' && (p.leaseUnpaidCount || 0) >= 3;
          return true;
        });

        return (
          <div style={{ marginTop: 18 }}>
            <div className="rm-stagger" style={{ ...uiStyles.statGrid, marginBottom: 14 }}>
              <div className="rm-stat-card" style={{ ...uiStyles.card, textAlign: 'center', marginBottom: 0, borderTop: '4px solid #16a34a' }}>
                <div style={{ fontSize: 12, color: '#64748b' }}>Paid Invoices</div>
                <div style={{ fontSize: 21, fontWeight: 800, color: '#16a34a' }}>{paidRows.length} (₹{totalCollected.toLocaleString('en-IN')})</div>
              </div>
              <div className="rm-stat-card" style={{ ...uiStyles.card, textAlign: 'center', marginBottom: 0, borderTop: '4px solid #d97706' }}>
                <div style={{ fontSize: 12, color: '#64748b' }}>Unpaid Invoices</div>
                <div style={{ fontSize: 21, fontWeight: 800, color: '#d97706' }}>{unpaidRows.length} (₹{totalPending.toLocaleString('en-IN')})</div>
              </div>
              <div className="rm-stat-card" style={{ ...uiStyles.card, textAlign: 'center', marginBottom: 0, borderTop: '4px solid #dc2626' }}>
                <div style={{ fontSize: 12, color: '#64748b' }}>🚨 3+ Months Unpaid Alerts</div>
                <div style={{ fontSize: 21, fontWeight: 800, color: '#dc2626' }}>{critical3MoRows.length}</div>
              </div>
            </div>

            {critical3MoRows.length > 0 && (
              <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 10, padding: '10px 14px', marginBottom: 14, color: '#991b1b', fontSize: 13 }}>
                <strong>🚨 High Alert — 3+ Months Unpaid Tenants:</strong>{' '}
                {Array.from(new Set(critical3MoRows.map((p) => `${p.tenantName} (${p.propertyName} ${p.bedNumber}: ${p.leaseUnpaidCount} unpaid)`))).join(', ')}
              </div>
            )}

            <div className="rm-grid-2" style={{ gap: 14 }}>
              <div style={uiStyles.card}>
                <h3 style={{ marginTop: 0 }}>⚡ Generate Invoices for ALL Active Tenants</h3>
                <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 0 }}>
                  Automatically generates monthly rent bills for all {activeLeasesList.length} active lease(s) and notifies tenants (skips already-billed leases).
                </p>
                <form onSubmit={generateBulkInvoices} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    required
                    placeholder="Month (e.g. January 2027)"
                    value={bulkInvoiceForm.billingMonth}
                    onChange={(e) => setBulkInvoiceForm({ ...bulkInvoiceForm, billingMonth: e.target.value })}
                    style={{ ...uiStyles.input, flex: 1, minWidth: 160, marginBottom: 0 }}
                  />
                  <input
                    type="date"
                    required
                    value={bulkInvoiceForm.dueDate}
                    onChange={(e) => setBulkInvoiceForm({ ...bulkInvoiceForm, dueDate: e.target.value })}
                    style={{ ...uiStyles.input, width: 150, marginBottom: 0 }}
                  />
                  <button type="submit" style={uiStyles.btnSuccess} disabled={activeLeasesList.length === 0}>
                    Generate All ({activeLeasesList.length})
                  </button>
                </form>
              </div>

              <div style={uiStyles.card}>
                <h3 style={{ marginTop: 0 }}>Single Tenant Invoice</h3>
                <form onSubmit={generateInvoice} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <select required value={invoiceForm.leaseId} onChange={(e) => setInvoiceForm({ ...invoiceForm, leaseId: e.target.value })} style={{ ...uiStyles.input, flex: 1, minWidth: 200, marginBottom: 0 }}>
                    <option value="">Select Active Lease...</option>
                    {leases.map((l) => <option key={l.id} value={l.id}>Lease #{l.id} - {l.tenantName} ({l.propertyName} {l.bedNumber})</option>)}
                  </select>
                  <input required placeholder="Month (e.g. December 2026)" value={invoiceForm.billingMonth} onChange={(e) => setInvoiceForm({ ...invoiceForm, billingMonth: e.target.value })} style={{ ...uiStyles.input, width: 170, marginBottom: 0 }} />
                  <input type="date" required value={invoiceForm.dueDate} onChange={(e) => setInvoiceForm({ ...invoiceForm, dueDate: e.target.value })} style={{ ...uiStyles.input, width: 145, marginBottom: 0 }} />
                  <button type="submit" style={{ ...uiStyles.btnPrimary, background: '#7c3aed' }}>Generate</button>
                </form>
              </div>
            </div>

            {activeLeasesList.length > 0 && (
              <div style={uiStyles.card}>
                <h3 style={{ marginTop: 0 }}>📈 Active Leases &amp; Annual Rent Revision</h3>
                {activeLeasesList.map((l) => {
                  const draft = leaseReviseMap[l.id] || {};
                  return (
                    <div key={l.id} style={{ padding: '10px 0', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                      <div>
                        <strong>{l.tenantName}</strong> — {l.propertyName} ({l.bedNumber}) • Current Rent: <strong>₹{l.monthlyRent}/mo</strong>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        <input
                          type="number"
                          min="1"
                          placeholder={`New Rent (₹${l.monthlyRent})`}
                          value={draft.monthlyRent || ''}
                          onChange={(e) => setLeaseReviseMap((prev) => ({ ...prev, [l.id]: { ...draft, monthlyRent: e.target.value } }))}
                          style={{ ...uiStyles.input, width: 145, marginBottom: 0 }}
                        />
                        <input
                          placeholder="Reason (Annual hike)"
                          value={draft.reason || ''}
                          onChange={(e) => setLeaseReviseMap((prev) => ({ ...prev, [l.id]: { ...draft, reason: e.target.value } }))}
                          style={{ ...uiStyles.input, width: 140, marginBottom: 0 }}
                        />
                        <button type="button" style={uiStyles.btnPrimary} onClick={() => reviseLeaseRent(l)}>
                          Update Rent
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div style={uiStyles.card}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                <h3 style={{ margin: 0 }}>Tenant-Wise Rent Ledger</h3>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {[
                    { id: 'ALL', label: `All (${payments.length})` },
                    { id: 'PAID', label: `Paid (${paidRows.length})` },
                    { id: 'UNPAID', label: `Unpaid (${unpaidRows.length})` },
                    { id: 'CRITICAL_3M', label: `🚨 3+ Mo Unpaid (${critical3MoRows.length})` },
                  ].map((f) => (
                    <button key={f.id} type="button" style={rentFilter === f.id ? uiStyles.btnPrimary : uiStyles.btnSecondary} onClick={() => setRentFilter(f.id)}>
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
              {visiblePayments.length === 0 && <p style={{ color: '#64748b' }}>No rent records in this filter.</p>}
              {visiblePayments.map((p) => {
                const pendingUtr = txHistory.find((tx) => tx.status === 'PENDING_VERIFICATION' && tx.purpose === 'RENT_PAYMENT' && Number(tx.referenceId) === Number(p.id));
                return (
                  <div key={p.id} style={{ padding: 12, borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <div className="rm-wrap-anywhere" style={{ flex: '1 1 220px' }}>
                      <strong>{p.tenantName}</strong> — {p.propertyName} ({p.bedNumber}) • {p.billingMonth}
                      <div style={{ fontSize: 12.5, color: '#475569' }}>
                        Due: ₹{p.amountDue} | Paid: ₹{p.amountPaid} | Pending: ₹{p.pendingAmount} {p.dueDate ? `| Due Date: ${p.dueDate}` : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      {p.status !== 'PAID' && (p.leaseUnpaidCount || 0) >= 3 && (
                        <span style={{ ...uiStyles.badge, background: '#fee2e2', color: '#991b1b' }}>🚨 3+ Mo Unpaid ({p.leaseUnpaidCount})</span>
                      )}
                      {p.status !== 'PAID' && (p.overdueDays || 0) > 0 && (
                        <span style={{ ...uiStyles.badge, background: '#ffedd5', color: '#9a3412' }}>⚠️ Overdue {p.overdueDays}d</span>
                      )}
                      {pendingUtr && (
                        <span style={{ ...uiStyles.badge, background: '#fef9c3', color: '#854d0e' }}>⏳ UTR {pendingUtr.gatewayPaymentId} Verify Pending</span>
                      )}
                      <span style={statusStyle(p.status)}>{p.status}</span>
                    </div>
                  </div>
                );
              })}
            </div>

          <div style={uiStyles.card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h3 style={{ marginTop: 0, marginBottom: 4 }}>💳 Gateway &amp; Direct UPI Receipts</h3>
              {user?.upiId ? (
                <span style={{ ...uiStyles.badge, background: '#dcfce7', color: '#166534' }}>Receiving UPI: {user.upiId}</span>
              ) : (
                <span style={{ ...uiStyles.badge, background: '#fef3c7', color: '#92400e' }}>Set your UPI ID in 👤 Profile to receive 0% fee Direct PhonePe/GPay transfers</span>
              )}
            </div>
            {txHistory.filter((t) => t.status === 'PENDING_VERIFICATION').length > 0 && (
              <div style={{ background: '#fef9c3', border: '1px solid #facc15', borderRadius: 10, padding: '10px 12px', marginTop: 10, marginBottom: 10, fontSize: 13, color: '#854d0e' }}>
                <strong>⏳ Action Required:</strong> You have{' '}
                <strong>{txHistory.filter((t) => t.status === 'PENDING_VERIFICATION').length}</strong>{' '}
                Direct PhonePe/GPay UPI payment(s) waiting for your verification! Check your UPI app and click <strong>Verify &amp; Approve</strong>.
              </div>
            )}
            {txHistory.length === 0 && <p style={{ color: '#64748b' }}>No payments received yet.</p>}
            {[...txHistory].sort((a, b) => (a.status === 'PENDING_VERIFICATION' ? -1 : b.status === 'PENDING_VERIFICATION' ? 1 : 0)).map((tx) => (
              <div key={tx.id} style={{ padding: 12, borderBottom: '1px solid #f1f5f9', background: tx.status === 'PENDING_VERIFICATION' ? '#fffbeb' : 'transparent', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <strong>{tx.receiptNumber || tx.orderId}</strong> — ₹{tx.amount} from <strong>{tx.payerName}</strong>
                  <div style={{ fontSize: 12, color: '#64748b' }}>
                    {tx.description} • {tx.paymentMethod || tx.gatewayMode}
                    {tx.gatewayPaymentId ? ` • UTR/Ref: ${tx.gatewayPaymentId}` : ''}
                    {tx.payerDetail ? ` (${tx.payerDetail})` : ''}
                  </div>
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
                  {tx.status === 'PENDING_VERIFICATION' && (
                    <>
                      <button
                        style={uiStyles.btnSuccess}
                        onClick={async () => {
                          try {
                            await paymentGatewayAPI.approveDirectUpi(tx.id, true);
                            setMsg(`✅ Approved ₹${tx.amount} Direct UPI payment (UTR: ${tx.gatewayPaymentId})!`);
                            loadTxHistory();
                            loadPayments();
                            loadBookings();
                            loadProperties();
                          } catch (err) {
                            setMsg('❌ ' + (err.response?.data?.message || 'Approval failed'));
                          }
                        }}
                      >
                        ✓ Verify &amp; Approve
                      </button>
                      <button
                        style={uiStyles.btnDanger}
                        onClick={async () => {
                          try {
                            await paymentGatewayAPI.approveDirectUpi(tx.id, false);
                            setMsg(`Rejected UTR ${tx.gatewayPaymentId}.`);
                            loadTxHistory();
                          } catch (err) {
                            setMsg('❌ ' + (err.response?.data?.message || 'Rejection failed'));
                          }
                        }}
                      >
                        ✕ Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
        );
      })()}

      {/* TAB 5: MAINTENANCE & VISITS */}
      {tab === 'maintenance' && (
        <div className="rm-grid-2" style={{ gap: 18, marginTop: 18 }}>
          <div style={uiStyles.card}>
            <h3 style={{ marginTop: 0 }}>Maintenance Requests</h3>
            {tickets.length === 0 && <p style={{ color: '#64748b' }}>No tickets on your properties.</p>}
            {tickets.map((t) => (
              <div key={t.id} style={{ padding: 10, borderBottom: '1px solid #f1f5f9' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{t.title}</strong>
                  <span style={statusStyle(t.status)}>{t.status}</span>
                </div>
                <div style={{ fontSize: 12, color: '#64748b' }}>{t.propertyName} • {t.tenantName} • {t.category} • {t.priority}</div>
                {t.description && <div style={{ fontSize: 12.5, color: '#475569', marginTop: 3 }}>{t.description}</div>}
                {t.assignedAgentName && <div style={{ fontSize: 12, color: '#1d4ed8', marginTop: 3 }}>Assigned Agent: {t.assignedAgentName}</div>}
                {t.resolutionNotes && <div style={{ fontSize: 12, color: '#166534', marginTop: 3 }}>Resolution: {t.resolutionNotes}</div>}
                {t.photoUrl && (
                  <a href={resolveMediaUrl(t.photoUrl)} target="_blank" rel="noreferrer">
                    <img src={resolveMediaUrl(t.photoUrl)} alt={t.title} style={{ width: 140, height: 90, objectFit: 'cover', borderRadius: 6, marginTop: 6, border: '1px solid #cbd5e1' }} />
                  </a>
                )}
              </div>
            ))}
          </div>

          <div style={uiStyles.card}>
            <h3 style={{ marginTop: 0 }}>Property Visit Requests</h3>
            {visits.length === 0 && <p style={{ color: '#64748b' }}>No visit requests yet.</p>}
            {visits.map((v) => (
              <div key={v.id} style={{ padding: 10, borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong>{v.tenantName}</strong> → {v.propertyName}
                  <div style={{ fontSize: 12, color: '#64748b' }}>{v.preferredDate} • {v.preferredSlot}</div>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span style={statusStyle(v.status)}>{v.status}</span>
                  {v.status === 'REQUESTED' && (
                    <button
                      style={uiStyles.btnSuccess}
                      onClick={() => operationsAPI.updateVisitStatus(v.id, 'CONFIRMED')
                        .then(() => { setMsg('✅ Visit confirmed!'); loadVisits(); })
                        .catch((err) => setMsg('❌ ' + (err.response?.data?.message || 'Visit confirmation failed')))}
                    >
                      Confirm
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'support' && (
        <div style={{ marginTop: 18 }}>
          <SupportChatPanel roleLabel="Landlord" />
        </div>
      )}
    </AppShell>
  );
};

export default LandlordDashboard;
