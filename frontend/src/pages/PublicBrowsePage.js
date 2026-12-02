import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { propertyAPI, aiAPI, resolveMediaUrl } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { uiStyles, statusStyle } from '../components/AppShell';
import AiAssistantWidget from '../components/AiAssistantWidget';
import LanguageSelector from '../components/LanguageSelector';
import PropertyMapCard from '../components/PropertyMapCard';
import ComparePropertiesModal from '../components/ComparePropertiesModal';
import { TricolorRibbon, IndiaPrideBadge, HyderabadSkyline, HYDERABAD_POPULAR_AREAS } from '../components/HeritageMotifs';

const fairPriceBadge = (tag) => {
  if (tag === 'GREAT_DEAL') return { background: '#dcfce7', color: '#166534', label: '🔥 Great Deal' };
  if (tag === 'PREMIUM') return { background: '#f3e8ff', color: '#6b21a8', label: '⭐ Premium' };
  return { background: '#dbeafe', color: '#1e40af', label: '✓ Fair Price' };
};

const PublicBrowsePage = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [aiQuery, setAiQuery] = useState('');
  const [aiSummary, setAiSummary] = useState('');
  const [aiEngine, setAiEngine] = useState('');
  const [city, setCity] = useState('');
  const [area, setArea] = useState('');
  const [maxRent, setMaxRent] = useState('');
  const [houseFacing, setHouseFacing] = useState('');
  const [genderPreference, setGenderPreference] = useState('');
  const [rankedItems, setRankedItems] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const [compareIds, setCompareIds] = useState([]);
  const [showCompare, setShowCompare] = useState(false);
  const [savedIds, setSavedIds] = useState(() => {
    try { return JSON.parse(localStorage.getItem('savedProperties') || '[]'); } catch { return []; }
  });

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
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const runClassicSearch = async (overrideCity, overrideArea) => {
    const searchCity = overrideCity !== undefined ? overrideCity : city;
    const searchArea = overrideArea !== undefined ? overrideArea : area;
    setLoading(true);
    setAiSummary('');
    try {
      const res = await propertyAPI.search({
        city: searchCity || undefined,
        area: searchArea || undefined,
        maxRent: maxRent || undefined,
        houseFacing: houseFacing || undefined,
        genderPreference: genderPreference || undefined,
      });
      setRankedItems(res.data.map((p) => ({ property: p, matchScore: null, fairPriceTag: 'FAIR_PRICE', matchReasons: [] })));
    } catch (e) {}
    setLoading(false);
  };

  const quickHyderabadFilter = (chosenArea) => {
    const isSame = area.toLowerCase() === chosenArea.toLowerCase() && city.toLowerCase() === 'hyderabad';
    const nextCity = isSame ? '' : 'Hyderabad';
    const nextArea = isSame ? '' : chosenArea;
    setCity(nextCity);
    setArea(nextArea);
    runClassicSearch(nextCity, nextArea);
  };

  const runAiSearch = async (customQuery) => {
    const q = (customQuery !== undefined ? customQuery : aiQuery).trim();
    setLoading(true);
    try {
      const res = await aiAPI.smartSearch({
        query: q,
        city: city || undefined,
        maxRent: maxRent ? Number(maxRent) : undefined,
      });
      setRankedItems(res.data.results || []);
      setAiSummary(res.data.aiSummary || '');
      setAiEngine(res.data.engine || '');
    } catch {
      await runClassicSearch();
    }
    setLoading(false);
  };

  useEffect(() => {
    runAiSearch('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const topPreview = rankedItems[0]?.property;

  return (
    <div style={uiStyles.page}>
      <TricolorRibbon />
      <header className="rm-topbar" style={uiStyles.topbar}>
        <div style={{ ...uiStyles.brand, flexWrap: 'wrap' }}>
          <img src="/app-icon.svg" alt="Roommate Match" style={{ width: 28, height: 28, borderRadius: 7 }} />
          <span>{t('brand')}</span>
          <span style={{ ...uiStyles.rolePill, background: '#dbeafe', color: '#1e40af' }}>{t('tagline')}</span>
          <IndiaPrideBadge compact />
        </div>
        <div className="rm-topbar-actions">
          <LanguageSelector />
          <Link to="/login" className="btn-3d" style={{ ...uiStyles.btnPrimary, textDecoration: 'none' }}>{t('signIn')}</Link>
          <Link to="/register" className="btn-3d" style={{ ...uiStyles.btnSecondary, textDecoration: 'none' }}>{t('register')}</Link>
        </div>
      </header>

      <div className="rm-shell rm-tab-stage">
        {/* Deccan & Indian Heritage Animated Hero Section */}
        <div className="rm-hero-animated" style={{
          ...uiStyles.card,
          position: 'relative',
          overflow: 'hidden',
          background: 'linear-gradient(128deg, #0b1120 0%, #1e3a8a 42%, #312e81 70%, #9a3412 100%)',
          border: '1px solid rgba(251, 191, 36, 0.35)',
          boxShadow: '0 18px 42px rgba(15, 23, 42, 0.2)',
          color: '#fff',
          marginBottom: 22,
          padding: 28,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
          gap: 24,
          alignItems: 'center',
        }}>
          <HyderabadSkyline opacity={0.20} />
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 10px',
              borderRadius: 999,
              background: 'rgba(255, 153, 51, 0.2)',
              border: '1px solid rgba(251, 191, 36, 0.45)',
              fontSize: 11.5,
              fontWeight: 700,
              letterSpacing: 0.7,
              textTransform: 'uppercase',
              color: '#fde68a',
              marginBottom: 8,
            }}>
              🇮🇳 Built in Hyderabad • Charminar to HITEC City &amp; All India
            </div>
            <h1 style={{ margin: '0 0 8px', fontSize: 28, lineHeight: 1.2 }}>{t('heroTitle')}</h1>
            <p style={{ margin: '0 0 16px', opacity: 0.94, fontSize: 13.8 }}>{t('heroSubtitle')}</p>

            {/* AI Natural Language Search */}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
              <input
                placeholder={t('aiSearchPlaceholder')}
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && runAiSearch()}
                style={{ ...uiStyles.input, flex: 2, minWidth: 220, marginBottom: 0 }}
              />
              <button onClick={() => runAiSearch()} className="btn-3d" style={{ ...uiStyles.btnSuccess, padding: '10px 22px', fontWeight: 700 }} disabled={loading}>
                {loading ? '...' : `✨ ${t('aiSearchBtn')}`}
              </button>
            </div>

            <div className="rm-filter-bar" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <input placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} style={{ ...uiStyles.input, width: 120, height: 38, marginBottom: 0, padding: '7px 10px' }} />
              <input placeholder="Area" value={area} onChange={(e) => setArea(e.target.value)} style={{ ...uiStyles.input, width: 120, height: 38, marginBottom: 0, padding: '7px 10px' }} />
              <input type="number" placeholder="Max ₹" value={maxRent} onChange={(e) => setMaxRent(e.target.value)} style={{ ...uiStyles.input, width: 105, height: 38, marginBottom: 0, padding: '7px 10px' }} />
              <select value={houseFacing} onChange={(e) => setHouseFacing(e.target.value)} style={{ ...uiStyles.input, width: 136, height: 38, marginBottom: 0, padding: '7px 10px', color: '#0f172a' }}>
                <option value="">Any Facing</option>
                <option value="EAST">East Facing</option>
                <option value="NORTH">North Facing</option>
                <option value="NORTH_EAST">North-East</option>
                <option value="WEST">West Facing</option>
                <option value="SOUTH">South Facing</option>
              </select>
              <select value={genderPreference} onChange={(e) => setGenderPreference(e.target.value)} style={{ ...uiStyles.input, width: 144, height: 38, marginBottom: 0, padding: '7px 10px', color: '#0f172a' }}>
                <option value="">Residents</option>
                <option value="CO_ED">Co-Ed</option>
                <option value="BOYS_ONLY">Boys Only</option>
                <option value="GIRLS_ONLY">Girls Only</option>
              </select>
              <button onClick={() => runClassicSearch()} style={{ ...uiStyles.btnSecondary, height: 38, padding: '7px 16px' }}>Filter</button>
            </div>

            {/* Hyderabad Popular Tech & Student Hubs Quick Filter */}
            <div style={{ marginTop: 12, display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: '#fde68a', marginRight: 2 }}>Explore Hyderabad:</span>
              {HYDERABAD_POPULAR_AREAS.map((hub) => {
                const isSelected = area.toLowerCase() === hub.area.toLowerCase() && city.toLowerCase() === 'hyderabad';
                return (
                  <button
                    key={hub.area}
                    type="button"
                    className={`rm-area-chip ${isSelected ? 'active' : ''}`}
                    onClick={() => quickHyderabadFilter(hub.area)}
                  >
                    <span>{hub.icon}</span>
                    <span>{hub.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3D Floating Spotlight Card */}
          <div className="hero-3d-stage" style={{ display: 'flex', justifyContent: 'center', position: 'relative', zIndex: 1 }}>
            <div className="hero-3d-card" style={{
              background: 'rgba(255,255,255,0.12)',
              backdropFilter: 'blur(14px)',
              border: '1px solid rgba(255,255,255,0.28)',
              borderRadius: 18,
              padding: 18,
              width: '100%',
              maxWidth: 340,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#bfdbfe', marginBottom: 8 }}>
                <span>🛡️ FIELD VERIFIED LIVE</span>
                <span>❤️ Saved: {savedIds.length}</span>
              </div>
              <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 4 }}>
                {topPreview ? topPreview.name : 'Verified Co-Living & PGs'}
              </div>
              <div style={{ fontSize: 12.5, opacity: 0.9, marginBottom: 10 }}>
                {topPreview ? `📍 ${topPreview.area}, ${topPreview.city} • From ₹${topPreview.minRent || '—'}/mo` : 'Search verified rooms across Indian cities'}
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ ...uiStyles.badge, background: 'rgba(22,163,74,0.25)', color: '#bbf7d0' }}>✓ 15m Bed Lock</span>
                <span style={{ ...uiStyles.badge, background: 'rgba(255,255,255,0.18)', color: '#fff' }}>🗺️ Google Maps</span>
                <span style={{ ...uiStyles.badge, background: 'rgba(255,255,255,0.18)', color: '#fff' }}>📱 0% Direct UPI</span>
              </div>
            </div>
          </div>
        </div>

        {/* 4-Card Interactive Trust Showcase */}
        <div className="rm-highlight-grid rm-stagger">
          {[
            { icon: '🛡️', title: '100% Field Verified', desc: 'Checked in person by Field Agents + Admin approved', color: '#1d4ed8', bg: '#eff6ff' },
            { icon: '⚡', title: '15-Min Bed Lock', desc: 'Database-locked individual beds prevent double booking', color: '#d97706', bg: '#fffbeb' },
            { icon: '📱', title: '0% Direct UPI QR', desc: 'Pay Landlord UPI directly + 24h UTR verification lock', color: '#16a34a', bg: '#ecfdf5' },
            { icon: '🤝', title: 'Privacy-First Match', desc: 'Compatibility score first; contacts stay hidden until accept', color: '#7c3aed', bg: '#f5f3ff' },
          ].map((item) => (
            <div key={item.title} className="rm-highlight-card" style={{ borderLeft: `4px solid ${item.color}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ width: 36, height: 36, borderRadius: 10, background: item.bg, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 }}>
                  {item.icon}
                </span>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 13.5, color: '#0f172a' }}>{item.title}</div>
                  <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>{item.desc}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {aiSummary && (
          <div style={{ ...uiStyles.card, background: '#eff6ff', border: '1px solid #bfdbfe', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '12px 18px' }}>
            <div style={{ fontSize: 13.5, color: '#1e3a8a' }}>
              <strong>✨ AI Insights:</strong> {aiSummary}
            </div>
            {aiEngine && <span style={{ ...uiStyles.badge, background: '#dbeafe', color: '#1e40af', flexShrink: 0 }}>{aiEngine}</span>}
          </div>
        )}

        {compareIds.length >= 2 && (
          <div style={{ ...uiStyles.card, background: '#ecfdf5', border: '1px solid #86efac', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, padding: '10px 16px' }}>
            <span style={{ fontSize: 13.5, color: '#166534', fontWeight: 700 }}>
              ⚖️ {compareIds.length} properties selected for side-by-side AI comparison
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn-3d" style={uiStyles.btnSuccess} onClick={() => setShowCompare(true)}>{t('compareNow')}</button>
              <button style={uiStyles.btnSecondary} onClick={() => setCompareIds([])}>Clear</button>
            </div>
          </div>
        )}

        <div className="rm-stagger" style={uiStyles.grid}>
          {rankedItems.length === 0 && !loading && (
            <div className="rm-empty-box" style={{ gridColumn: '1 / -1' }}>
              <div style={{ fontSize: 30, marginBottom: 6 }}>🏡</div>
              <strong>No approved properties match this filter yet</strong>
              <div style={{ marginTop: 4, fontSize: 12.5 }}>Try clearing filters or selecting a popular Hyderabad hub above.</div>
            </div>
          )}
          {rankedItems.map(({ property: p, matchScore, fairPriceTag, matchReasons }) => {
            const fp = fairPriceBadge(fairPriceTag);
            const isSaved = savedIds.includes(p.id);
            const inCompare = compareIds.includes(p.id);
            return (
              <div key={p.id} className="card-3d rm-prop-card" style={{ ...uiStyles.card, display: 'flex', flexDirection: 'column', marginBottom: 0 }}>
                {p.coverPhotoUrl && (
                  <div className="rm-photo-stage">
                    <img className="pan-360-img" src={resolveMediaUrl(p.coverPhotoUrl)} alt={p.name} style={{ width: '100%', height: 165, objectFit: 'cover', display: 'block' }} />
                    {p.minRent && <span className="rm-photo-price">From ₹{p.minRent}/mo</span>}
                    <span className="rm-photo-status" style={p.totalBeds > 0 && p.availableBeds === 0 ? { background: 'rgba(220, 38, 38, 0.92)' } : undefined}>
                      {p.totalBeds > 0 && p.availableBeds === 0 ? 'FULL' : `${p.availableBeds || 0} BEDS OPEN`}
                    </span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: 17 }}>{p.name}</h3>
                    <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 3 }}>📍 {p.area}, {p.city} • {p.furnishing?.replace('_', ' ')}</div>
                  </div>
                  <button
                    onClick={() => toggleSave(p.id)}
                    style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}
                    title="Save to Wishlist"
                  >
                    {isSaved ? '❤️' : '🤍'}
                  </button>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                  <span style={statusStyle(p.status)}>✓ VERIFIED</span>
                  {matchScore !== null && (
                    <span style={{ ...uiStyles.badge, background: '#eef2ff', color: '#4338ca' }}>✨ {matchScore}% AI Match</span>
                  )}
                  <span style={{ ...uiStyles.badge, background: fp.background, color: fp.color }}>{fp.label}</span>
                  {p.houseFacing && <span style={{ ...uiStyles.badge, background: '#fef3c7', color: '#92400e' }}>🧭 {p.houseFacing.replace('_', ' ')}</span>}
                  {p.genderPreference && <span style={{ ...uiStyles.badge, background: '#f1f5f9', color: '#334155' }}>👥 {p.genderPreference.replace('_', ' ')}</span>}
                </div>

                <p style={{ fontSize: 13, color: '#475569', minHeight: 36, margin: '10px 0 8px' }}>{p.description}</p>

                {matchReasons && matchReasons.length > 0 && (
                  <div style={{ fontSize: 11.5, color: '#1e40af', marginBottom: 10 }}>
                    {matchReasons.map((r) => `• ${r}`).join('  ')}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', marginTop: 'auto', paddingTop: 10, borderTop: '1px solid #f1f5f9', gap: 8 }}>
                  <div>
                    <strong style={{ fontSize: 16, color: '#1d4ed8' }}>{p.minRent ? `From ₹${p.minRent}/mo` : 'Rent N/A'}</strong>
                    {p.totalBeds > 0 && p.availableBeds === 0 ? (
                      <div style={{ marginTop: 2 }}>
                        <span style={{ ...uiStyles.badge, background: '#fee2e2', color: '#991b1b', fontSize: 11 }}>🔴 FULLY OCCUPIED</span>
                      </div>
                    ) : (
                      <div style={{ fontSize: 12, color: '#166534' }}>🟢 {p.availableBeds} of {p.totalBeds} beds available</div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      onClick={() => toggleCompare(p.id)}
                      style={{ ...uiStyles.btnSecondary, padding: '8px 10px', fontSize: 12, background: inCompare ? '#dcfce7' : '#f1f5f9', color: inCompare ? '#166534' : '#334155' }}
                    >
                      {inCompare ? `✓ ${t('compared')}` : `⚖️ ${t('compare')}`}
                    </button>
                    <button className="btn-3d" style={uiStyles.btnPrimary} onClick={() => setSelected(p)}>{t('viewPassport')}</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {selected && (
          <div className="card-3d" style={{ ...uiStyles.card, border: '2px solid #1d4ed8', marginTop: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <h2 style={{ margin: 0 }}>🏷️ Verified Property Passport: {selected.name}</h2>
              <button style={uiStyles.btnSecondary} onClick={() => setSelected(null)}>Close</button>
            </div>
            <p style={{ fontSize: 13.5, color: '#475569' }}>
              {selected.addressLine}, {selected.area}, {selected.city} {selected.pincode} • Amenities: {selected.amenities}
              {selected.houseFacing && <> • 🧭 {selected.houseFacing.replace('_', ' ')} Facing</>}
              {selected.genderPreference && <> • 👥 {selected.genderPreference.replace('_', ' ')}</>}
              {selected.foodPolicy && <> • 🍽️ {selected.foodPolicy.replace('_', ' ')}</>}
            </p>
            <PropertyMapCard property={selected} />
            {selected.houseItems && (
              <div style={{ marginBottom: 12 }}>
                <strong style={{ fontSize: 12.5 }}>📦 House Appliances &amp; Items Included:</strong>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                  {selected.houseItems.split(',').map((i) => i.trim()).filter(Boolean).map((item, idx) => (
                    <span key={idx} style={{ ...uiStyles.badge, background: '#f1f5f9', color: '#0f172a', border: '1px solid #cbd5e1' }}>✓ {item}</span>
                  ))}
                </div>
              </div>
            )}
            {selected.photoUrls && (
              <div style={{ marginBottom: 14 }}>
                <strong style={{ fontSize: 12.5 }}>📸 House Photos (Click to enlarge):</strong>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                  {selected.photoUrls.split(',').map((u) => u.trim()).filter(Boolean).map((u, idx) => (
                    <a key={idx} href={resolveMediaUrl(u)} target="_blank" rel="noreferrer">
                      <img className="pan-360-img" src={resolveMediaUrl(u)} alt="House" style={{ width: 120, height: 85, objectFit: 'cover', borderRadius: 8, border: '1px solid #cbd5e1' }} />
                    </a>
                  ))}
                </div>
              </div>
            )}
            {selected.verificationNotes && (
              <div style={{ background: '#eff6ff', padding: 10, borderRadius: 8, fontSize: 12.5, marginBottom: 12 }}>
                <strong>Field Verification:</strong> {selected.verificationNotes}
              </div>
            )}
            <div className="rm-stagger" style={uiStyles.grid}>
              {(selected.rooms || []).map((r) => (
                <div key={r.id} style={{ background: '#f8fafc', padding: 14, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                  <strong>Room {r.roomNumber} ({r.roomType})</strong>
                  <div style={{ fontSize: 12, color: '#64748b', marginBottom: 6 }}>{r.includedItems || r.amenities}</div>
                  {r.photoUrls && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                      {r.photoUrls.split(',').map((u) => u.trim()).filter(Boolean).map((u, idx) => (
                        <a key={idx} href={resolveMediaUrl(u)} target="_blank" rel="noreferrer">
                          <img className="pan-360-img" src={resolveMediaUrl(u)} alt="Room" style={{ width: 78, height: 56, objectFit: 'cover', borderRadius: 6, border: '1px solid #cbd5e1' }} />
                        </a>
                      ))}
                    </div>
                  )}
                  {(r.beds || []).map((b) => (
                    <div key={b.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderTop: '1px solid #e2e8f0', gap: 8 }}>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        {b.photoUrl && (
                          <a href={resolveMediaUrl(b.photoUrl)} target="_blank" rel="noreferrer">
                            <img src={resolveMediaUrl(b.photoUrl)} alt={b.bedNumber} style={{ width: 52, height: 42, objectFit: 'cover', borderRadius: 6, border: '1px solid #cbd5e1' }} />
                          </a>
                        )}
                        <div>
                          <strong>{b.bedNumber}</strong> — ₹{b.monthlyRent}/mo
                          {b.includedItems && <div style={{ fontSize: 11, color: '#1e40af' }}>Items: {b.includedItems}</div>}
                          {b.occupantSummary && <div style={{ fontSize: 11, color: '#64748b' }}>Roommate: {b.occupantSummary}</div>}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={statusStyle(b.status)}>{b.status}</span>
                        {b.status === 'AVAILABLE' && (
                          <button className="btn-3d" style={uiStyles.btnSuccess} onClick={() => navigate('/login')}>Sign In to Book</button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <footer style={{ position: 'relative', overflow: 'hidden', textAlign: 'center', padding: '24px 20px 34px', borderTop: '1px solid rgba(217,119,6,0.22)', color: '#475569', fontSize: 12.5, background: 'linear-gradient(180deg, rgba(255,253,249,0.85), rgba(254,243,199,0.34))' }}>
        <HyderabadSkyline color="#1e3a8a" accent="#d97706" opacity={0.07} style={{ height: 70, maxWidth: 460, left: '50%', transform: 'translateX(-50%)' }} />
        <div style={{ position: 'relative', zIndex: 1, fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>
          🇮🇳 Built with Pride in Hyderabad — City of Pearls • Serving Shared Living Across India
        </div>
        <div style={{ position: 'relative', zIndex: 1 }}>
          <Link to="/terms" style={{ color: '#475569', textDecoration: 'none', fontWeight: 600 }}>Terms &amp; Conditions</Link>
          {' • '}
          <Link to="/privacy" style={{ color: '#475569', textDecoration: 'none', fontWeight: 600 }}>Privacy &amp; Aadhaar Policy</Link>
          {' • '}
          <Link to="/refund-policy" style={{ color: '#475569', textDecoration: 'none', fontWeight: 600 }}>Deposit &amp; Refund Policy</Link>
        </div>
      </footer>

      <ComparePropertiesModal open={showCompare} propertyIds={compareIds} onClose={() => setShowCompare(false)} />
      <AiAssistantWidget />
    </div>
  );
};

export default PublicBrowsePage;
