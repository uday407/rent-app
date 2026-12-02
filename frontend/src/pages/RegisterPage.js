import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useNavigate, Link } from 'react-router-dom';
import { uiStyles } from '../components/AppShell';
import LanguageSelector from '../components/LanguageSelector';
import { TricolorRibbon, IndiaPrideBadge, HyderabadSkyline } from '../components/HeritageMotifs';

const RegisterPage = () => {
  const { register } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    gender: '',
    city: '',
    area: '',
    role: 'TENANT',
    bio: '',
    // Tenant details
    occupationType: 'WORKING_PROFESSIONAL',
    preferredLocation: '',
    budgetMin: '',
    budgetMax: '',
    workTiming: '',
    foodPreference: 'NO_PREFERENCE',
    sleepSchedule: 'NO_PREFERENCE',
    cleanlinessLevel: 'MODERATE',
    workFromHome: false,
    smoker: false,
    emergencyContactName: '',
    emergencyContactPhone: '',
    aadhaarLast4: '',
    languagesSpoken: '',
    homeState: '',
    roommateRegionPreference: 'ANYONE',
    preferredFacing: 'ANY',
    // Landlord details
    businessName: '',
    upiId: '',
    kycIdType: 'PAN',
    kycIdLast4: '',
    // Agent details
    serviceAreas: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const goNext = (e) => {
    e.preventDefault();
    setError('');
    if (!form.fullName.trim() || !form.email.trim() || form.password.length < 6 || !form.phone.trim() || !form.city.trim()) {
      setError('Please fill Full Name, Email, Password (min 6 chars), Phone, and City.');
      return;
    }
    setStep(2);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const payload = {
        ...form,
        preferredLocation: form.preferredLocation || form.area,
        budgetMin: form.budgetMin ? Number(form.budgetMin) : null,
        budgetMax: form.budgetMax ? Number(form.budgetMax) : null,
      };
      const user = await register(payload);
      if (user.role === 'LANDLORD') navigate('/landlord');
      else if (user.role === 'FIELD_AGENT') navigate('/agent');
      else navigate('/tenant');
    } catch (err) {
      if (!err.response) {
        setError('Cannot connect to backend server on port 8080. Make sure the backend is running.');
      } else {
        setError(err.response?.data?.message || 'Registration failed. Please check all fields.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rm-auth-bg">
      <div className="rm-auth-orb-left" aria-hidden="true" />
      <div className="rm-auth-orb-right" aria-hidden="true" />
      <div className="rm-auth-split card-3d" style={{ width: 1020 }}>
        {/* Left Heritage Showcase Panel */}
        <div className="rm-auth-showcase rm-hero-animated">
          <HyderabadSkyline opacity={0.22} style={{ height: 120 }} />
          <div style={{ position: 'relative', zIndex: 1 }}>
            <IndiaPrideBadge />
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 16 }}>
              <img src="/app-icon.svg" alt="Roommate Match" style={{ width: 42, height: 42, borderRadius: 11, boxShadow: '0 8px 20px rgba(0,0,0,0.35)' }} />
              <div>
                <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#fff' }}>{t('createAccount')}</h2>
                <div style={{ fontSize: 12.5, color: '#fde68a', fontWeight: 600 }}>
                  Step {step} of 2 — {step === 1 ? 'Choose Role & Details' : 'Tailored Preferences'}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <div style={{ height: 5, width: 88, borderRadius: 99, background: '#f59e0b', transition: 'all 0.3s ease' }} />
              <div style={{ height: 5, width: 88, borderRadius: 99, background: step === 2 ? '#22c55e' : 'rgba(255,255,255,0.28)', transition: 'all 0.3s ease' }} />
            </div>
            <p style={{ margin: '14px 0 0', color: '#e2e8f0', fontSize: 13.2, lineHeight: 1.55 }}>
              Join students, IT professionals, PG owners &amp; verifiers in Hyderabad and across India in 60 seconds.
            </p>
          </div>

          <div className="rm-showcase-list" style={{ position: 'relative', zIndex: 1, display: 'grid', gap: 9, marginTop: 18 }}>
            <div className="rm-showcase-item"><span>🛏️</span><span><strong>Tenants:</strong> Find verified beds &amp; compatible roommates safely</span></div>
            <div className="rm-showcase-item"><span>🏢</span><span><strong>Landlords:</strong> Receive 0% Direct UPI rent &amp; digital leases</span></div>
            <div className="rm-showcase-item"><span>📸</span><span><strong>Agents:</strong> Earn trust by auditing homes &amp; inspection proofs</span></div>
          </div>
        </div>

        {/* Right Multi-Step Form Panel */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <TricolorRibbon height={4} />
          <div style={{ padding: '22px 28px 28px', flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 8 }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                {step === 1 ? '✨ Step 1: Who Are You?' : `✨ Step 2: ${form.role.replace('_', ' ')} Setup`}
              </div>
              <LanguageSelector />
            </div>

        {error && (
          <div style={{ background: '#fef2f2', color: '#991b1b', padding: '10px 14px', borderRadius: 8, marginBottom: 16, fontSize: 13.5, border: '1px solid #fecaca' }}>
            {error}
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={goNext}>
            <label style={{ fontSize: 12.5, fontWeight: 700, color: '#0f172a' }}>Select Your Role *</label>
            <div className="rm-role-grid">
              {[
                { value: 'TENANT', icon: '🛏️', title: 'Tenant', sub: 'Find beds & roommates' },
                { value: 'LANDLORD', icon: '🏢', title: 'Landlord', sub: 'List PG / flats & collect UPI' },
                { value: 'FIELD_AGENT', icon: '🛡️', title: 'Field Agent', sub: 'Verify homes & audits' },
              ].map((rc) => (
                <button
                  key={rc.value}
                  type="button"
                  className={`rm-role-card ${form.role === rc.value ? 'active' : ''}`}
                  onClick={() => setForm({ ...form, role: rc.value })}
                >
                  <span style={{ fontSize: 20 }}>{rc.icon}</span>
                  <span style={{ fontWeight: 800, fontSize: 12.5 }}>{rc.title}</span>
                  <span style={{ fontSize: 10.5, color: '#64748b', lineHeight: 1.2 }}>{rc.sub}</span>
                </button>
              ))}
            </div>

            <div className="rm-grid-2" style={{ gap: 10 }}>
              <div>
                <label style={{ fontSize: 12.5, fontWeight: 600 }}>Full Name *</label>
                <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} style={uiStyles.input} placeholder="Your full name" />
              </div>
              <div>
                <label style={{ fontSize: 12.5, fontWeight: 600 }}>Phone Number *</label>
                <input required type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} style={uiStyles.input} placeholder="+91 9876543210" />
              </div>
              <div>
                <label style={{ fontSize: 12.5, fontWeight: 600 }}>Email *</label>
                <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} style={uiStyles.input} placeholder="you@example.com" />
              </div>
              <div>
                <label style={{ fontSize: 12.5, fontWeight: 600 }}>Password (min 6 chars) *</label>
                <input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} style={uiStyles.input} placeholder="••••••••" />
              </div>
              <div>
                <label style={{ fontSize: 12.5, fontWeight: 600 }}>City *</label>
                <input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} style={uiStyles.input} placeholder="e.g. Hyderabad, Bengaluru" />
              </div>
              <div>
                <label style={{ fontSize: 12.5, fontWeight: 600 }}>Area / Locality</label>
                <input value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} style={uiStyles.input} placeholder="e.g. Madhapur, Indiranagar" />
              </div>
            </div>

            <label style={{ fontSize: 12.5, fontWeight: 600 }}>Gender</label>
            <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} style={uiStyles.input}>
              <option value="">Select gender...</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
              <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
            </select>

            <button type="submit" style={{ ...uiStyles.btnPrimary, width: '100%', padding: 12, fontSize: 15, marginTop: 4 }}>
              Continue to Step 2 →
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit}>
            {form.role === 'TENANT' && (
              <>
                <div className="rm-grid-2" style={{ gap: 10 }}>
                  <div>
                    <label style={{ fontSize: 12.5, fontWeight: 600 }}>Occupation</label>
                    <select value={form.occupationType} onChange={(e) => setForm({ ...form, occupationType: e.target.value })} style={uiStyles.input}>
                      <option value="WORKING_PROFESSIONAL">Working Professional</option>
                      <option value="STUDENT">Student</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: 12.5, fontWeight: 600 }}>Preferred Area</label>
                    <input value={form.preferredLocation || form.area} onChange={(e) => setForm({ ...form, preferredLocation: e.target.value })} style={uiStyles.input} placeholder="e.g. HITEC City" />
                  </div>
                  <div>
                    <label style={{ fontSize: 12.5, fontWeight: 600 }}>Min Budget (₹/mo)</label>
                    <input type="number" value={form.budgetMin} onChange={(e) => setForm({ ...form, budgetMin: e.target.value })} style={uiStyles.input} placeholder="e.g. 6000" />
                  </div>
                  <div>
                    <label style={{ fontSize: 12.5, fontWeight: 600 }}>Max Budget (₹/mo)</label>
                    <input type="number" value={form.budgetMax} onChange={(e) => setForm({ ...form, budgetMax: e.target.value })} style={uiStyles.input} placeholder="e.g. 12000" />
                  </div>
                  <div>
                    <label style={{ fontSize: 12.5, fontWeight: 600 }}>Food Preference</label>
                    <select value={form.foodPreference} onChange={(e) => setForm({ ...form, foodPreference: e.target.value })} style={uiStyles.input}>
                      <option value="NO_PREFERENCE">No Preference</option>
                      <option value="VEG">Veg</option>
                      <option value="NON_VEG">Non-Veg</option>
                      <option value="VEGAN">Vegan</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: 12.5, fontWeight: 600 }}>Sleep Schedule</label>
                    <select value={form.sleepSchedule} onChange={(e) => setForm({ ...form, sleepSchedule: e.target.value })} style={uiStyles.input}>
                      <option value="NO_PREFERENCE">Flexible</option>
                      <option value="EARLY_RISER">Early Riser</option>
                      <option value="NIGHT_OWL">Night Owl</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: 12.5, fontWeight: 600 }}>Cleanliness</label>
                    <select value={form.cleanlinessLevel} onChange={(e) => setForm({ ...form, cleanlinessLevel: e.target.value })} style={uiStyles.input}>
                      <option value="VERY_CLEAN">Very Clean</option>
                      <option value="MODERATE">Moderate</option>
                      <option value="RELAXED">Relaxed</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: 12.5, fontWeight: 600 }}>Work / Class Timing</label>
                    <input value={form.workTiming} onChange={(e) => setForm({ ...form, workTiming: e.target.value })} style={uiStyles.input} placeholder="e.g. 9 AM - 6 PM" />
                  </div>
                  <div>
                    <label style={{ fontSize: 12.5, fontWeight: 600 }}>Emergency Contact Name</label>
                    <input value={form.emergencyContactName} onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })} style={uiStyles.input} placeholder="Parent / Guardian" />
                  </div>
                  <div>
                    <label style={{ fontSize: 12.5, fontWeight: 600 }}>Emergency Contact Phone</label>
                    <input value={form.emergencyContactPhone} onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })} style={uiStyles.input} placeholder="+91 ..." />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 18, marginBottom: 10, fontSize: 13 }}>
                  <label><input type="checkbox" checked={form.workFromHome} onChange={(e) => setForm({ ...form, workFromHome: e.target.checked })} /> Work From Home</label>
                  <label><input type="checkbox" checked={form.smoker} onChange={(e) => setForm({ ...form, smoker: e.target.checked })} /> Smoker</label>
                </div>

                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, marginBottom: 12 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: '#1e3a8a', marginBottom: 8 }}>
                    Optional Preferences & Trust Details (Not Mandatory)
                  </div>
                  <div className="rm-grid-2" style={{ gap: 10 }}>
                    <div>
                      <label style={{ fontSize: 12, fontWeight: 600 }}>Aadhaar Last 4 Digits (Optional)</label>
                      <input maxLength={4} value={form.aadhaarLast4} onChange={(e) => setForm({ ...form, aadhaarLast4: e.target.value.replace(/\D/g, '') })} style={uiStyles.input} placeholder="e.g. 7421 (for Verified badge)" />
                    </div>
                    <div>
                      <label style={{ fontSize: 12, fontWeight: 600 }}>Preferred House Facing (Optional)</label>
                      <select value={form.preferredFacing} onChange={(e) => setForm({ ...form, preferredFacing: e.target.value })} style={uiStyles.input}>
                        <option value="ANY">Any Facing</option>
                        <option value="EAST">East Facing</option>
                        <option value="NORTH">North Facing</option>
                        <option value="NORTH_EAST">North-East Facing</option>
                        <option value="WEST">West Facing</option>
                        <option value="SOUTH">South Facing</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: 12, fontWeight: 600 }}>Your Home State (Optional)</label>
                      <select value={form.homeState} onChange={(e) => setForm({ ...form, homeState: e.target.value })} style={uiStyles.input}>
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
                      <label style={{ fontSize: 12, fontWeight: 600 }}>Roommate Region Preference (Optional)</label>
                      <select value={form.roommateRegionPreference} onChange={(e) => setForm({ ...form, roommateRegionPreference: e.target.value })} style={uiStyles.input}>
                        <option value="ANYONE">Anyone / Open to All</option>
                        <option value="SAME_STATE">Same Home State Preferred</option>
                        <option value="Andhra Pradesh">Andhra Pradesh (AP) Only / Preferred</option>
                        <option value="Telangana">Telangana Only / Preferred</option>
                        <option value="Karnataka">Karnataka Only / Preferred</option>
                        <option value="Tamil Nadu">Tamil Nadu Only / Preferred</option>
                      </select>
                    </div>
                  </div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Languages Spoken (Optional — click or type)</label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '4px 0 8px' }}>
                    {['Telugu', 'Hindi', 'English', 'Kannada', 'Tamil', 'Malayalam'].map((lang) => {
                      const active = form.languagesSpoken.toLowerCase().includes(lang.toLowerCase());
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => {
                            const list = form.languagesSpoken.split(',').map((s) => s.trim()).filter(Boolean);
                            const next = active ? list.filter((x) => x.toLowerCase() !== lang.toLowerCase()) : [...list, lang];
                            setForm({ ...form, languagesSpoken: next.join(', ') });
                          }}
                          style={{
                            fontSize: 11.5, padding: '4px 10px', borderRadius: 16, cursor: 'pointer', fontWeight: 600,
                            border: active ? '1px solid #1d4ed8' : '1px solid #cbd5e1',
                            background: active ? '#dbeafe' : '#fff', color: active ? '#1e40af' : '#334155',
                          }}
                        >
                          {active ? '✓ ' : '+ '}{lang}
                        </button>
                      );
                    })}
                  </div>
                  <input value={form.languagesSpoken} onChange={(e) => setForm({ ...form, languagesSpoken: e.target.value })} style={{ ...uiStyles.input, marginBottom: 0 }} placeholder="e.g. Telugu, Hindi, English" />
                </div>
              </>
            )}

            {form.role === 'LANDLORD' && (
              <div className="rm-grid-2" style={{ gap: 10 }}>
                <div>
                  <label style={{ fontSize: 12.5, fontWeight: 600 }}>Business / PG Brand Name</label>
                  <input value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} style={uiStyles.input} placeholder="e.g. Sri Sai Co-Living" />
                </div>
                <div>
                  <label style={{ fontSize: 12.5, fontWeight: 600 }}>Payout UPI ID (Rent & Deposits)</label>
                  <input value={form.upiId} onChange={(e) => setForm({ ...form, upiId: e.target.value })} style={uiStyles.input} placeholder="e.g. owner@okicici" />
                </div>
                <div>
                  <label style={{ fontSize: 12.5, fontWeight: 600 }}>KYC Document Type</label>
                  <select value={form.kycIdType} onChange={(e) => setForm({ ...form, kycIdType: e.target.value })} style={uiStyles.input}>
                    <option value="PAN">PAN Card</option>
                    <option value="AADHAAR">Aadhaar</option>
                    <option value="GST">GST Registration</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12.5, fontWeight: 600 }}>KYC Last 4 Digits / Ref</label>
                  <input maxLength={12} value={form.kycIdLast4} onChange={(e) => setForm({ ...form, kycIdLast4: e.target.value })} style={uiStyles.input} placeholder="e.g. 4829" />
                </div>
              </div>
            )}

            {form.role === 'FIELD_AGENT' && (
              <div className="rm-grid-2" style={{ gap: 10 }}>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ fontSize: 12.5, fontWeight: 600 }}>Service Areas Covered</label>
                  <input value={form.serviceAreas} onChange={(e) => setForm({ ...form, serviceAreas: e.target.value })} style={uiStyles.input} placeholder="e.g. Madhapur, Kondapur, Gachibowli" />
                </div>
                <div>
                  <label style={{ fontSize: 12.5, fontWeight: 600 }}>Emergency Contact Name</label>
                  <input value={form.emergencyContactName} onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })} style={uiStyles.input} />
                </div>
                <div>
                  <label style={{ fontSize: 12.5, fontWeight: 600 }}>Emergency Contact Phone</label>
                  <input value={form.emergencyContactPhone} onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })} style={uiStyles.input} />
                </div>
              </div>
            )}

            <label style={{ fontSize: 12.5, fontWeight: 600 }}>About / Bio</label>
            <textarea rows={2} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} style={uiStyles.input} placeholder="Describe your lifestyle, property standards, or experience..." />

            <div style={{ fontSize: 11.5, color: '#475569', background: '#f8fafc', padding: '8px 10px', borderRadius: 8, border: '1px solid #e2e8f0', marginBottom: 8 }}>
              By creating an account, you agree to our{' '}
              <Link to="/terms" target="_blank" style={{ color: '#1d4ed8', fontWeight: 600 }}>Terms</Link>,{' '}
              <Link to="/privacy" target="_blank" style={{ color: '#1d4ed8', fontWeight: 600 }}>Privacy Policy (Masked Aadhaar Only)</Link>, and{' '}
              <Link to="/refund-policy" target="_blank" style={{ color: '#1d4ed8', fontWeight: 600 }}>Refund Policy</Link>.
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
              <button type="button" onClick={() => setStep(1)} style={{ ...uiStyles.btnSecondary, padding: 12 }}>
                ← Back
              </button>
              <button type="submit" style={{ ...uiStyles.btnPrimary, flex: 1, padding: 12, fontSize: 15 }} disabled={loading}>
                {loading ? 'Creating Customized Account...' : 'Create Account & Launch Dashboard'}
              </button>
            </div>
          </form>
        )}

        <p style={{ textAlign: 'center', marginTop: 16, fontSize: 13.5, color: '#475569' }}>
          Already have an account? <Link to="/login" style={{ color: '#1d4ed8', fontWeight: 600 }}>Sign In</Link>
        </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
