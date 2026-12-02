import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { uiStyles } from '../components/AppShell';
import LanguageSelector from '../components/LanguageSelector';
import { useLanguage } from '../context/LanguageContext';
import { TricolorRibbon, IndiaPrideBadge, HyderabadSkyline } from '../components/HeritageMotifs';

const LegalPoliciesPage = ({ defaultSection }) => {
  const location = useLocation();
  const { t } = useLanguage();

  const detectSection = () => {
    if (defaultSection) return defaultSection;
    if (location.pathname.includes('privacy')) return 'privacy';
    if (location.pathname.includes('refund')) return 'refund';
    return 'terms';
  };

  const [section, setSection] = useState(detectSection);

  useEffect(() => {
    setSection(detectSection());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, defaultSection]);

  return (
    <div style={{ minHeight: '100vh', background: 'transparent', color: '#0f172a' }}>
      <TricolorRibbon />
      <header className="rm-topbar" style={uiStyles.topbar}>
        <Link to="/explore" style={{ display: 'flex', alignItems: 'center', gap: 8, textDecoration: 'none', color: '#0f172a', fontWeight: 800, fontSize: 18, flexWrap: 'wrap' }}>
          <img src="/app-icon.svg" alt="Roommate Match" style={{ width: 26, height: 26, borderRadius: 6 }} />
          <span>{t('brand')}</span>
          <span style={{ ...uiStyles.badge, background: '#eff6ff', color: '#1d4ed8' }}>Legal &amp; Compliance</span>
          <IndiaPrideBadge compact />
        </Link>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <LanguageSelector />
          <Link to="/explore" className="btn-3d" style={{ ...uiStyles.btnSecondary, textDecoration: 'none' }}>{t('browseProperties')}</Link>
          <Link to="/login" className="btn-3d" style={{ ...uiStyles.btnPrimary, textDecoration: 'none' }}>{t('signIn')}</Link>
        </div>
      </header>

      <div style={{ maxWidth: 920, margin: '24px auto', padding: '0 20px 48px' }}>
        <div className="card-3d" style={{ position: 'relative', overflow: 'hidden', background: 'linear-gradient(125deg, #0b1120 0%, #1e3a8a 60%, #9a3412 100%)', color: '#fff', borderRadius: 16, padding: '20px 24px', marginBottom: 18, boxShadow: '0 14px 32px rgba(15,23,42,0.14)' }}>
          <HyderabadSkyline opacity={0.18} style={{ height: 84 }} />
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#fde68a', textTransform: 'uppercase', letterSpacing: 0.7 }}>
              🇮🇳 Built in Hyderabad • Indian DPDP &amp; Transparent Rental Governance
            </div>
            <h1 style={{ margin: '4px 0 4px', fontSize: 22 }}>Platform Policies, DPDP Privacy &amp; Dispute Rules</h1>
            <p style={{ margin: 0, fontSize: 13, color: '#e2e8f0' }}>Clear, fair protection for Tenants, Landlords, and Field Agents across India.</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
          {[
            { id: 'terms', label: '📜 Terms & Conditions' },
            { id: 'privacy', label: '🔒 Privacy & Aadhaar Policy' },
            { id: 'refund', label: '💳 Deposit, Rent & Refund Policy' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              style={{
                ...uiStyles.tab,
                ...(section === item.id ? uiStyles.activeTab : { border: '1px solid #cbd5e1' }),
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div key={section} className="rm-tab-stage">

        {section === 'terms' && (
          <div style={uiStyles.card}>
            <h2 style={{ marginTop: 0 }}>📜 Terms &amp; Conditions</h2>
            <p style={{ fontSize: 13.5, color: '#475569', lineHeight: 1.7 }}>
              Welcome to <strong>{t('brand')}</strong>. By creating an account, browsing listings, holding a bed, or submitting payments, you agree to the following platform terms:
            </p>
            <ul style={{ fontSize: 13.5, color: '#334155', lineHeight: 1.8 }}>
              <li><strong>Platform Role:</strong> This platform acts as a technology marketplace connecting property owners (Landlords), tenants, and field verification agents. Field verification checks listed details at the time of visit and does not replace personal due diligence.</li>
              <li><strong>Authentic Listings &amp; Original Photos:</strong> Landlords and users must upload only genuine, original photos and accurate rent, rule, and occupancy details for properties they are authorized to list.</li>
              <li><strong>Booking Holds &amp; Occupancy:</strong> Holding a bed reserves it for 15 minutes (extended to 24 hours upon Direct UPI UTR submission). Final move-in occupancy is recorded after key handover verification.</li>
              <li><strong>Safety &amp; Acceptable Use:</strong> Spam, fake listings, scraping, unauthorized automated requests, or misuse of roommate contact features will lead to immediate account suspension.</li>
              <li><strong>Admin Moderation:</strong> Platform Admins may approve/reject listings, moderate or remove inappropriate listing photos (logged with reason), and adjudicate deposit disputes using Move-In/Move-Out audit evidence.</li>
            </ul>

            <h3 style={{ marginTop: 16, marginBottom: 6, fontSize: 15, color: '#1e3a8a' }}>🏡 Landlord / Owner Responsibilities</h3>
            <ul style={{ fontSize: 13.5, color: '#334155', lineHeight: 1.8 }}>
              <li>Must be the legal owner or authorized manager of every property, room, and bed listed.</li>
              <li>Must upload only original, self-captured property photos (watermarked images or screenshots from third-party websites are strictly prohibited and subject to removal).</li>
              <li>Must keep bed availability, pricing, house rules, and Payout UPI ID accurate, and pause listings (<code>INACTIVE</code>) during maintenance, renovation, or closure.</li>
              <li>Must promptly verify genuine Tenant UPI UTR receipts and settle security deposits fairly upon lease completion.</li>
            </ul>

            <h3 style={{ marginTop: 14, marginBottom: 6, fontSize: 15, color: '#1e3a8a' }}>🎒 Tenant Responsibilities</h3>
            <ul style={{ fontSize: 13.5, color: '#334155', lineHeight: 1.8 }}>
              <li>Provide accurate profile information and genuine payment UTR references when paying deposits or monthly rent.</li>
              <li>Abide by agreed House Rules, timely monthly rent schedules, and the lease Notice Period terms before move-out.</li>
              <li>Capture honest Move-In and Move-Out condition photos and use roommate chat respectfully without harassment or spam.</li>
            </ul>

            <h3 style={{ marginTop: 14, marginBottom: 6, fontSize: 15, color: '#1e3a8a' }}>⚖️ Intellectual Property &amp; Grievance Support</h3>
            <p style={{ fontSize: 13.5, color: '#475569', lineHeight: 1.7, marginBottom: 0 }}>
              All platform software, UI components, and original icons are proprietary to <strong>{t('brand')}</strong>, while bundled open-source libraries remain licensed under their respective MIT, ISC, Apache 2.0, and BSD notices. For copyright takedowns, privacy requests, or support, contact the platform Grievance Support team at{' '}
              <strong>{process.env.REACT_APP_SUPPORT_EMAIL || 'support@roommatematch.app'}</strong> or raise an issue through the in-app Admin Dispute portal.
            </p>
          </div>
        )}

        {section === 'privacy' && (
          <div style={uiStyles.card}>
            <h2 style={{ marginTop: 0 }}>🔒 Privacy Policy &amp; Aadhaar Protection (DPDP Act Compliant)</h2>
            <p style={{ fontSize: 13.5, color: '#475569', lineHeight: 1.7 }}>
              We protect your personal data with strict minimization and access-control practices:
            </p>
            <ul style={{ fontSize: 13.5, color: '#334155', lineHeight: 1.8 }}>
              <li><strong>Masked Aadhaar Only:</strong> Aadhaar verification is 100% optional. Full 12-digit Aadhaar numbers are <strong>never stored</strong> in the database — only the last 4 digits and an optional masked document image are recorded for identity trust badges.</li>
              <li><strong>Private Contact Details:</strong> Tenant phone numbers and email addresses are never exposed in public browse or roommate compatibility search results. In-app chat unlocks only after mutual connect acceptance.</li>
              <li><strong>Uploaded Media Security:</strong> File uploads are restricted to validated image/PDF types (`JPG`, `PNG`, `WEBP`, `GIF`, `PDF`) and served with `X-Content-Type-Options: nosniff`.</li>
              <li><strong>Audit Trail &amp; Encryption:</strong> Authentication uses signed JWT tokens, passwords are stored using BCrypt hashing, and administrative actions are recorded in tamper-evident audit logs.</li>
              <li><strong>Account Control:</strong> Users may update their profile details anytime or request account deactivation/data removal via platform support.</li>
            </ul>
          </div>
        )}

        {section === 'refund' && (
          <div style={uiStyles.card}>
            <h2 style={{ marginTop: 0 }}>💳 Deposit, Rent &amp; Refund Policy</h2>
            <ul style={{ fontSize: 13.5, color: '#334155', lineHeight: 1.8 }}>
              <li><strong>Direct 0% UPI Transfers (PhonePe / GPay / Paytm):</strong> Payments via Direct UPI QR go straight to the Landlord&apos;s UPI account with 0% platform gateway fee. Always submit the valid 12-digit UTR number from your UPI app history for verification.</li>
              <li><strong>Online Gateway Checkout (Razorpay):</strong> Gateway payments are verified cryptographically via HMAC-SHA256 signatures and webhooks before marking invoices/deposits as paid.</li>
              <li><strong>Booking Cancellation &amp; Deposit Refunds:</strong> Cancellations prior to Move-In or security deposit settlement after Move-Out (subject to notice period terms in your active Lease) are settled directly between Landlord and Tenant.</li>
              <li><strong>Move-In / Move-Out Photo Audit Protection:</strong> Both Tenants and Field Agents capture timestamped condition photos to prevent unfair deductions. Any deduction disagreement can be raised under <strong>Visits &amp; Disputes</strong> for Admin human review.</li>
            </ul>
          </div>
        )}
        </div>
      </div>
    </div>
  );
};

export default LegalPoliciesPage;
