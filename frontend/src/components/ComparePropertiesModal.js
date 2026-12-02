import React, { useEffect, useState } from 'react';
import { aiAPI } from '../services/api';
import { uiStyles } from './AppShell';
import { TricolorRibbon } from './HeritageMotifs';

const ComparePropertiesModal = ({ open, propertyIds, onClose }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !propertyIds || propertyIds.length === 0) return;
    setLoading(true);
    aiAPI.compareProperties(propertyIds)
      .then((res) => setData(res.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [open, propertyIds]);

  if (!open) return null;

  return (
    <div className="rm-modal-backdrop" style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.65)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 240, padding: 16
    }}>
      <div className="rm-modal-card" style={{
        background: '#fff', borderRadius: 18, width: 860, maxWidth: '100%', maxHeight: '90vh',
        overflowY: 'auto', boxShadow: '0 24px 70px rgba(15,23,42,0.35)'
      }}>
        <TricolorRibbon />
        <div style={{ padding: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20 }}>⚖️ Side-by-Side AI Property Comparison</h2>
            <div style={{ fontSize: 12.5, color: '#64748b' }}>Compare rent, facing, items, and beds before booking</div>
          </div>
          <button onClick={onClose} style={uiStyles.btnSecondary}>✕ Close</button>
        </div>

        {loading && <p style={{ color: '#64748b' }}>Analyzing properties with AI...</p>}

        {data && (
          <>
            <div style={{ background: 'linear-gradient(120deg, #eff6ff, #eef2ff)', border: '1px solid #bfdbfe', borderRadius: 12, padding: 14, marginBottom: 16 }}>
              <div style={{ fontSize: 13.5, color: '#1e3a8a' }}>
                <strong>✨ AI Best Pick: {data.bestValuePropertyName}</strong> — {data.aiVerdict}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, (data.properties || []).length)}, minmax(220px, 1fr))`, gap: 14 }}>
              {(data.properties || []).map((p) => {
                const isWinner = p.id === data.bestValuePropertyId;
                return (
                  <div key={p.id} style={{
                    border: isWinner ? '2px solid #16a34a' : '1px solid #e2e8f0',
                    borderRadius: 12, padding: 14, background: isWinner ? '#f0fdf4' : '#f8fafc'
                  }}>
                    {isWinner && <span style={{ ...uiStyles.badge, background: '#16a34a', color: '#fff', marginBottom: 6 }}>🏆 AI Recommended</span>}
                    <h3 style={{ margin: '4px 0', fontSize: 16 }}>{p.name}</h3>
                    <div style={{ fontSize: 12, color: '#64748b', marginBottom: 10 }}>📍 {p.area}, {p.city}</div>
                    <div style={{ fontSize: 13, lineHeight: 1.8 }}>
                      <div><strong>Min Rent:</strong> ₹{p.minRent || 'N/A'}/mo</div>
                      <div><strong>Available Beds:</strong> {p.availableBeds}/{p.totalBeds}</div>
                      <div><strong>Furnishing:</strong> {p.furnishing?.replace('_', ' ')}</div>
                      <div><strong>Facing:</strong> {p.houseFacing || 'Not specified'}</div>
                      <div><strong>Residents:</strong> {p.genderPreference?.replace('_', ' ') || 'Co-Ed'}</div>
                      <div><strong>Food:</strong> {p.foodPolicy?.replace('_', ' ') || 'Standard'}</div>
                      <div><strong>Items:</strong> {p.houseItems || p.amenities || 'Standard'}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
        </div>
      </div>
    </div>
  );
};

export default ComparePropertiesModal;
