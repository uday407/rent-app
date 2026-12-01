import React from 'react';
import { uiStyles } from './AppShell';

const PropertyMapCard = ({ property }) => {
  if (!property) return null;
  const hasCoords = property.latitude != null && property.longitude != null;
  const query = hasCoords
    ? `${property.latitude},${property.longitude}`
    : [property.addressLine, property.area, property.city, property.pincode].filter(Boolean).join(', ');

  const encodedQuery = encodeURIComponent(query);
  const googleMapsKey = process.env.REACT_APP_GOOGLE_MAPS_API_KEY;
  const embedSrc = googleMapsKey
    ? `https://www.google.com/maps/embed/v1/place?key=${googleMapsKey}&q=${encodedQuery}`
    : `https://maps.google.com/maps?q=${encodedQuery}&t=&z=15&ie=UTF8&iwloc=&output=embed`;

  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${encodedQuery}`;
  const nearbyMetroUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`metro station near ${property.area} ${property.city}`)}`;
  const nearbyGroceryUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`supermarket hospital near ${property.area} ${property.city}`)}`;

  return (
    <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 12, padding: 14, marginTop: 14, marginBottom: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
        <div>
          <strong style={{ fontSize: 14 }}>🗺️ Google Maps Location &amp; Nearby Essentials</strong>
          <div style={{ fontSize: 12, color: '#64748b' }}>{query}</div>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <a href={directionsUrl} target="_blank" rel="noreferrer" style={{ ...uiStyles.btnPrimary, textDecoration: 'none', fontSize: 12, padding: '6px 12px' }}>
            📍 Open in Google Maps
          </a>
          <a href={nearbyMetroUrl} target="_blank" rel="noreferrer" style={{ ...uiStyles.btnSecondary, textDecoration: 'none', fontSize: 12, padding: '6px 10px' }}>
            🚇 Nearest Metro
          </a>
          <a href={nearbyGroceryUrl} target="_blank" rel="noreferrer" style={{ ...uiStyles.btnSecondary, textDecoration: 'none', fontSize: 12, padding: '6px 10px' }}>
            🛒 Stores &amp; Hospitals
          </a>
        </div>
      </div>
      <div style={{ borderRadius: 10, overflow: 'hidden', border: '1px solid #cbd5e1', background: '#e2e8f0', height: 240 }}>
        <iframe
          title={`Map of ${property.name}`}
          src={embedSrc}
          width="100%"
          height="240"
          style={{ border: 0 }}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    </div>
  );
};

export default PropertyMapCard;
