import React from 'react';

export const TricolorRibbon = ({ height = 3.5, style }) => (
  <div
    className="rm-tricolor-bar"
    aria-hidden="true"
    style={{
      height,
      width: '100%',
      ...style,
    }}
  />
);

export const IndiaPrideBadge = ({ compact = false }) => (
  <span className="rm-heritage-pill" title="Built in Hyderabad for shared living across India">
    <span aria-hidden="true">🇮🇳</span>
    <span>{compact ? 'Hyderabad • India' : 'City of Pearls • Hyderabad & Pan-India'}</span>
  </span>
);

/**
 * Artistic vector silhouette depicting Charminar minarets & arches, Deccan domes,
 * Hussain Sagar waves, and HITEC City skyline. Pure SVG — crisp at every resolution.
 */
export const HyderabadSkyline = ({ color = '#ffffff', accent = '#fbbf24', opacity = 0.16, style }) => (
  <svg
    viewBox="0 0 600 130"
    preserveAspectRatio="xMidYMax slice"
    aria-hidden="true"
    style={{
      position: 'absolute',
      right: 0,
      bottom: 0,
      width: '100%',
      maxWidth: 620,
      height: 120,
      opacity,
      pointerEvents: 'none',
      ...style,
    }}
  >
    {/* HITEC City modern towers (left) */}
    <rect x="26" y="54" width="22" height="72" rx="2" fill={color} />
    <rect x="52" y="38" width="26" height="88" rx="2" fill={color} />
    <rect x="82" y="64" width="20" height="62" rx="2" fill={color} />
    {/* Cyber Towers / Pearl Curve */}
    <path d="M112 126 L112 52 Q132 34 152 52 L152 126 Z" fill={color} />
    <circle cx="132" cy="58" r="7" fill={accent} opacity="0.7" />

    {/* Golconda & Qutb Shahi domes (center-left) */}
    <path d="M174 126 L174 84 Q196 54 218 84 L218 126 Z" fill={color} />
    <line x1="196" y1="62" x2="196" y2="50" stroke={accent} strokeWidth="2" />
    <path d="M226 126 L226 94 Q242 74 258 94 L258 126 Z" fill={color} />

    {/* Iconic Charminar Silhouette (center-right hero focal point) */}
    <rect x="284" y="42" width="12" height="84" fill={color} />
    <path d="M282 42 Q290 24 298 42 Z" fill={color} />
    <line x1="290" y1="26" x2="290" y2="16" stroke={accent} strokeWidth="2.2" />

    <rect x="314" y="36" width="14" height="90" fill={color} />
    <path d="M312 36 Q321 16 330 36 Z" fill={color} />
    <line x1="321" y1="18" x2="321" y2="8" stroke={accent} strokeWidth="2.4" />

    <rect x="364" y="36" width="14" height="90" fill={color} />
    <path d="M362 36 Q371 16 380 36 Z" fill={color} />
    <line x1="371" y1="18" x2="371" y2="8" stroke={accent} strokeWidth="2.4" />

    <rect x="396" y="42" width="12" height="84" fill={color} />
    <path d="M394 42 Q402 24 410 42 Z" fill={color} />
    <line x1="402" y1="26" x2="402" y2="16" stroke={accent} strokeWidth="2.2" />

    {/* Central Charminar grand arch */}
    <rect x="296" y="64" width="100" height="62" fill={color} />
    <path d="M324 126 L324 94 Q346 72 368 94 L368 126 Z" fill="#0b1120" opacity="0.45" />
    <rect x="294" y="60" width="104" height="6" rx="2" fill={accent} opacity="0.85" />

    {/* Indian Heritage Monument & Metro skyline (right) */}
    <path d="M432 126 L432 82 Q456 60 480 82 L480 126 Z" fill={color} />
    <rect x="492" y="60" width="24" height="66" rx="2" fill={color} />
    <rect x="522" y="44" width="28" height="82" rx="2" fill={color} />
    <rect x="556" y="72" width="22" height="54" rx="2" fill={color} />

    {/* Hussain Sagar pearl horizon ripple */}
    <path d="M0 124 Q150 116 300 124 T600 122 L600 130 L0 130 Z" fill={accent} opacity="0.45" />
  </svg>
);

export const HYDERABAD_POPULAR_AREAS = [
  { label: 'Hitech City', area: 'Hitech City', icon: '💻' },
  { label: 'Gachibowli', area: 'Gachibowli', icon: '🏢' },
  { label: 'Madhapur', area: 'Madhapur', icon: '✨' },
  { label: 'Miyapur', area: 'Miyapur', icon: '🚇' },
  { label: 'Kondapur', area: 'Kondapur', icon: '🌳' },
  { label: 'Kukatpally', area: 'Kukatpally', icon: '🏡' },
  { label: 'Banjara Hills', area: 'Banjara Hills', icon: '🏛️' },
  { label: 'Ameerpet', area: 'Ameerpet', icon: '🎓' },
];

export const PropertyCoverStage = ({ coverUrl, name, area, city, minRent, totalBeds, availableBeds, height = 164 }) => {
  const isFull = totalBeds > 0 && availableBeds === 0;
  const openCount = availableBeds || 0;
  return (
    <div
      className="rm-photo-stage"
      style={!coverUrl ? {
        height,
        background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 58%, #9a3412 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#fff',
      } : undefined}
    >
      {coverUrl ? (
        <img className="pan-360-img" src={coverUrl} alt={name} style={{ width: '100%', height, objectFit: 'cover', display: 'block' }} />
      ) : (
        <>
          <HyderabadSkyline opacity={0.26} style={{ height: Math.round(height * 0.58) }} />
          <div style={{ position: 'relative', zIndex: 1, textAlign: 'center', padding: '0 12px' }}>
            <div style={{ fontSize: 28, marginBottom: 4 }}>🏡</div>
            <div style={{ fontWeight: 800, fontSize: 13.5, color: '#fde68a' }}>{area}, {city}</div>
          </div>
        </>
      )}
      {minRent && <span className="rm-photo-price">From ₹{minRent}/mo</span>}
      <span className="rm-photo-status" style={isFull ? { background: 'rgba(220, 38, 38, 0.92)' } : undefined}>
        {isFull ? 'FULL' : `${openCount} ${openCount === 1 ? 'BED' : 'BEDS'} OPEN`}
      </span>
    </div>
  );
};

export const PropertySkeletonGrid = ({ count = 3 }) => (
  <>
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        aria-hidden="true"
        style={{
          background: 'rgba(255, 255, 255, 0.96)',
          border: '1px solid #e2e8f0',
          borderTop: '3px solid #f59e0b',
          borderRadius: 14,
          padding: 18,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div className="rm-skeleton" style={{ height: 155, borderRadius: 10 }} />
        <div className="rm-skeleton" style={{ height: 20, width: '65%' }} />
        <div className="rm-skeleton" style={{ height: 14, width: '85%' }} />
        <div style={{ display: 'flex', gap: 6 }}>
          <div className="rm-skeleton" style={{ height: 20, width: 72, borderRadius: 20 }} />
          <div className="rm-skeleton" style={{ height: 20, width: 84, borderRadius: 20 }} />
        </div>
        <div className="rm-skeleton" style={{ height: 34, width: '100%', marginTop: 8 }} />
      </div>
    ))}
  </>
);
