import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useNavigate, Link } from 'react-router-dom';
import { uiStyles } from '../components/AppShell';
import LanguageSelector from '../components/LanguageSelector';
import { TricolorRibbon, IndiaPrideBadge, HyderabadSkyline } from '../components/HeritageMotifs';

const ROLES = [
  { value: 'TENANT', label: 'Tenant — Find Verified Rooms, Beds & Roommates' },
  { value: 'LANDLORD', label: 'Landlord — List Properties & Receive Rent/Deposits' },
  { value: 'FIELD_AGENT', label: 'Field Agent — Verify Properties & Manage Audits' },
];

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
      <div className="card-3d" style={{ position: 'relative', overflow: 'hidden', background: 'rgba(255,255,255,0.97)', backdropFilter: 'blur(12px)', borderRadius: 20, boxShadow: '0 22px 55px rgba(15,23,42,0.12)', width: 590, maxWidth: '100%', border: '1px solid rgba(217,119,6,0.22)' }}>
        <TricolorRibbon height={4} />
        <div style={{ position: 'relative', overflow: 'hidden', background: 'linear-gradient(125deg, #0b1120 0%, #1e3a8a 58%, #9a3412 100%)', padding: '16px 24px 18px', color: '#fff', textAlign: 'center' }}>
          <HyderabadSkyline opacity={0.22} style={{ height: 74 }} />
          <div style={{ position: 'relative', zIndex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8 }}>
            <IndiaPrideBadge compact />
            <LanguageSelector />
          </div>
          <div style={{ position: 'relative', zIndex: 1 }}>
            <img src="/app-icon.svg" alt="Roommate Match" style={{ width: 36, height: 36, borderRadius: 10, boxShadow: '0 6px 16px rgba(0,0,0,0.3)' }} />
            <h2 style={{ margin: '5px 0 3px', fontSize: 22, fontWeight: 800, color: '#fff' }}>{t('createAccount')}</h2>
            <p style={{ margin: 0, color: '#e2e8f0', fontSize: 13 }}>
              Step {step} of 2 — {step === 1 ? 'Basic Info & Role' : `${form.role.replace('_', ' ')} Profile & Preferences`}
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 10 }}>
              <div style={{ height: 5, width: 92, borderRadius: 99, background: '#f59e0b', transition: 'all 0.3s ease' }} />
              <div style={{ height: 5, width: 92, borderRadius: 99, background: step === 2 ? '#22c55e' : 'rgba(255,255,255,0.28)', transition: 'all 0.3s ease' }} />
            </div>
          </div>
        </div>
        <div style={{ padding: '24px 30px 30px' }}>

        {error && (
          <div style={{ background: '#fef2f2', color: '#991b1b', padding: '10px 14px', borderRadius: 8, marginBottom: 16, fontSize: 13.5, border: '1px solid #fecaca' }}>
            {error}
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={goNext}>
            <label style={{ fontSize: 12.5, fontWeight: 600 }}>Register As</label>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} style={uiStyles.input}>
              {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>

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
  );
};

export default RegisterPage;
