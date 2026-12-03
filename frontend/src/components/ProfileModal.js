import React, { useEffect, useState } from 'react';
import { profileAPI, operationsAPI, resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { uiStyles } from './AppShell';
import { TricolorRibbon } from './HeritageMotifs';

const ProfileModal = ({ open, onClose }) => {
  const { updateLocalUser } = useAuth();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showPwd, setShowPwd] = useState(false);
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdStatus, setPwdStatus] = useState('');
  const [emailForm, setEmailForm] = useState({ currentPassword: '', newEmail: '' });
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailStatus, setEmailStatus] = useState('');

  useEffect(() => {
    if (!open) return;
    setStatus('');
    setPwdStatus('');
    setEmailStatus('');
    setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setEmailForm({ currentPassword: '', newEmail: '' });
    profileAPI.getMe()
      .then((res) => setForm(res.data))
      .catch(() => setStatus('❌ Could not load profile details'));
  }, [open]);

  if (!open) return null;

  const uploadPhoto = async (file) => {
    if (!file) return;
    setStatus('⏳ Uploading profile photo...');
    try {
      const res = await operationsAPI.uploadFile(file);
      setForm((prev) => ({ ...prev, profilePhoto: res.data.url }));
      setStatus('✅ Profile photo uploaded! Click Save Changes to apply.');
    } catch (err) {
      setStatus('❌ ' + (err.response?.data?.message || err.message || 'Photo upload failed'));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatus('');
    try {
      const res = await profileAPI.updateMe(form);
      setForm(res.data);
      updateLocalUser({
        fullName: res.data.fullName,
        phone: res.data.phone,
        city: res.data.city,
        area: res.data.area,
        preferredLocation: res.data.preferredLocation,
        occupationType: res.data.occupationType,
        bio: res.data.bio,
        profilePhoto: res.data.profilePhoto,
        upiId: res.data.upiId,
        businessName: res.data.businessName,
        serviceAreas: res.data.serviceAreas,
        aadhaarStatus: res.data.aadhaarStatus,
        languagesSpoken: res.data.languagesSpoken,
        homeState: res.data.homeState,
        profileCompleted: true,
      });
      setStatus('✅ Profile saved and personalized across your workspace!');
    } catch (err) {
      setStatus('❌ ' + (err.response?.data?.message || 'Failed to update profile'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rm-modal-backdrop" style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200, padding: 16
    }}>
      <div className="rm-modal-card" style={{
        background: '#fff', borderRadius: 18, width: 620, maxWidth: '100%', maxHeight: '90vh',
        overflowY: 'auto', overflowX: 'hidden', boxShadow: '0 24px 60px rgba(15,23,42,0.28)'
      }}>
        <TricolorRibbon />
        <div style={{ padding: 26 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20 }}>👤 Customize My Profile</h2>
            <div style={{ fontSize: 12.5, color: '#64748b' }}>Your details personalize searches, roommate matching, invoices & payouts</div>
          </div>
          <button onClick={onClose} style={uiStyles.btnSecondary}>✕ Close</button>
        </div>

        {status && (
          <div style={{
            padding: '10px 14px', borderRadius: 8, marginBottom: 12, fontSize: 13,
            background: status.startsWith('❌') ? '#fef2f2' : '#ecfdf5',
            color: status.startsWith('❌') ? '#991b1b' : '#065f46',
            border: `1px solid ${status.startsWith('❌') ? '#fecaca' : '#a7f3d0'}`
          }}>
            {status}
          </div>
        )}

        {!form ? (
          <p style={{ color: '#64748b' }}>Loading your profile...</p>
        ) : (
          <form onSubmit={handleSave}>
            <div className="rm-grid-2" style={{ gap: 10 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Full Name</label>
                <input required value={form.fullName || ''} onChange={(e) => setForm({ ...form, fullName: e.target.value })} style={uiStyles.input} />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Phone</label>
                <input value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} style={uiStyles.input} placeholder="+91 9876543210" />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Gender</label>
                <select value={form.gender || ''} onChange={(e) => setForm({ ...form, gender: e.target.value })} style={uiStyles.input}>
                  <option value="">Select...</option>
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                  <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>City</label>
                <input value={form.city || ''} onChange={(e) => setForm({ ...form, city: e.target.value })} style={uiStyles.input} placeholder="e.g. Hyderabad, Bengaluru" />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Area / Locality</label>
                <input value={form.area || ''} onChange={(e) => setForm({ ...form, area: e.target.value, preferredLocation: e.target.value })} style={uiStyles.input} placeholder="e.g. Madhapur, Koramangala" />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Profile Photo Upload</label>
                <input type="file" accept="image/*" onChange={(e) => uploadPhoto(e.target.files[0])} style={uiStyles.input} />
                {form.profilePhoto && (
                  <img src={resolveMediaUrl(form.profilePhoto)} alt="Profile" style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover', border: '1px solid #cbd5e1', marginBottom: 6 }} />
                )}
              </div>
            </div>

            {form.role === 'TENANT' && (
              <div className="rm-grid-2" style={{ gap: 10, background: '#f8fafc', padding: 12, borderRadius: 10, marginBottom: 10 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Occupation</label>
                  <select value={form.occupationType || 'WORKING_PROFESSIONAL'} onChange={(e) => setForm({ ...form, occupationType: e.target.value })} style={uiStyles.input}>
                    <option value="WORKING_PROFESSIONAL">Working Professional</option>
                    <option value="STUDENT">Student</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Preferred Rental Area</label>
                  <input value={form.preferredLocation || ''} onChange={(e) => setForm({ ...form, preferredLocation: e.target.value })} style={uiStyles.input} placeholder="e.g. HITEC City" />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Emergency Contact Name</label>
                  <input value={form.emergencyContactName || ''} onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })} style={uiStyles.input} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Emergency Contact Phone</label>
                  <input value={form.emergencyContactPhone || ''} onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })} style={uiStyles.input} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Languages Spoken (Optional)</label>
                  <input value={form.languagesSpoken || ''} onChange={(e) => setForm({ ...form, languagesSpoken: e.target.value })} style={uiStyles.input} placeholder="e.g. Telugu, Hindi, English" />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Home State (Optional)</label>
                  <select value={form.homeState || ''} onChange={(e) => setForm({ ...form, homeState: e.target.value })} style={uiStyles.input}>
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
                  <label style={{ fontSize: 12, fontWeight: 600 }}>
                    Aadhaar Last 4 Digits (Optional) — Status: <strong>{form.aadhaarStatus || 'UNVERIFIED'}</strong>
                  </label>
                  <input maxLength={4} value={form.aadhaarLast4 || ''} onChange={(e) => setForm({ ...form, aadhaarLast4: e.target.value.replace(/\D/g, '') })} style={uiStyles.input} placeholder="e.g. 7421" />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Upload Masked Aadhaar (Optional)</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files[0];
                      if (!file) return;
                      try {
                        const res = await operationsAPI.uploadFile(file);
                        setForm((prev) => ({ ...prev, aadhaarDocUrl: res.data.url }));
                        setStatus('✅ Masked Aadhaar uploaded! Click Save to submit for verification.');
                      } catch {
                        setStatus('❌ Upload failed');
                      }
                    }}
                    style={uiStyles.input}
                  />
                </div>
              </div>
            )}

            {form.role === 'LANDLORD' && (
              <div className="rm-grid-2" style={{ gap: 10, background: '#ecfdf5', padding: 12, borderRadius: 10, marginBottom: 10 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>PG / Business Name</label>
                  <input value={form.businessName || ''} onChange={(e) => setForm({ ...form, businessName: e.target.value })} style={uiStyles.input} placeholder="e.g. Comfort Stays" />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Payout UPI ID (for rent/deposit)</label>
                  <input value={form.upiId || ''} onChange={(e) => setForm({ ...form, upiId: e.target.value })} style={uiStyles.input} placeholder="yourname@okicici" />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>KYC ID Type</label>
                  <select value={form.kycIdType || ''} onChange={(e) => setForm({ ...form, kycIdType: e.target.value })} style={uiStyles.input}>
                    <option value="">Select ID...</option>
                    <option value="PAN">PAN Card</option>
                    <option value="AADHAAR">Aadhaar</option>
                    <option value="GST">GST Registration</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>KYC Last 4 Digits / Ref</label>
                  <input maxLength={12} value={form.kycIdLast4 || ''} onChange={(e) => setForm({ ...form, kycIdLast4: e.target.value })} style={uiStyles.input} placeholder="e.g. 4829" />
                </div>
              </div>
            )}

            {form.role === 'FIELD_AGENT' && (
              <div style={{ background: '#f5f3ff', padding: 12, borderRadius: 10, marginBottom: 10 }}>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Service Areas Covered</label>
                <input value={form.serviceAreas || ''} onChange={(e) => setForm({ ...form, serviceAreas: e.target.value })} style={uiStyles.input} placeholder="e.g. Kondapur, Madhapur, Gachibowli" />
              </div>
            )}

            <label style={{ fontSize: 12, fontWeight: 600 }}>About / Bio</label>
            <textarea rows={2} value={form.bio || ''} onChange={(e) => setForm({ ...form, bio: e.target.value })} style={uiStyles.input} placeholder="Tell others a bit about yourself..." />

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
              <button type="button" onClick={onClose} style={uiStyles.btnSecondary}>Cancel</button>
              <button type="submit" disabled={saving} style={uiStyles.btnPrimary}>
                {saving ? 'Saving...' : 'Save Customized Profile'}
              </button>
            </div>
          </form>
        )}

        {form && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setPwdStatus('');
              if (pwdForm.newPassword !== pwdForm.confirmPassword) {
                return setPwdStatus('❌ New password and Confirm password do not match.');
              }
              setPwdSaving(true);
              try {
                const res = await profileAPI.changePassword({
                  currentPassword: pwdForm.currentPassword,
                  newPassword: pwdForm.newPassword,
                });
                setPwdStatus('✅ ' + (res.data?.message || 'Password updated successfully!'));
                setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
              } catch (err) {
                setPwdStatus('❌ ' + (err.response?.data?.message || 'Failed to update password'));
              } finally {
                setPwdSaving(false);
              }
            }}
            style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid #e2e8f0' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ fontSize: 14 }}>🔐 Change / Edit Password</strong>
              <button
                type="button"
                onClick={() => setShowPwd((s) => !s)}
                style={{ background: 'none', border: 'none', color: '#1d4ed8', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
              >
                {showPwd ? 'Hide Passwords' : 'Show Passwords'}
              </button>
            </div>
            {pwdStatus && (
              <div style={{ padding: '8px 10px', borderRadius: 8, marginBottom: 10, fontSize: 12.5, background: pwdStatus.startsWith('✅') ? '#dcfce7' : '#fee2e2', color: pwdStatus.startsWith('✅') ? '#166534' : '#991b1b' }}>
                {pwdStatus}
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
              <input
                type={showPwd ? 'text' : 'password'}
                required
                placeholder="Current Password"
                value={pwdForm.currentPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                style={{ ...uiStyles.input, marginBottom: 0 }}
              />
              <input
                type={showPwd ? 'text' : 'password'}
                required
                minLength={6}
                placeholder="New Password (6+ chars)"
                value={pwdForm.newPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                style={{ ...uiStyles.input, marginBottom: 0 }}
              />
              <input
                type={showPwd ? 'text' : 'password'}
                required
                minLength={6}
                placeholder="Confirm New Password"
                value={pwdForm.confirmPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
                style={{ ...uiStyles.input, marginBottom: 0 }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
              <button type="submit" disabled={pwdSaving} style={uiStyles.btnSuccess}>
                {pwdSaving ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        )}

        {form && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setEmailStatus('');
              setEmailSaving(true);
              try {
                const res = await profileAPI.changeEmail({
                  currentPassword: emailForm.currentPassword,
                  newEmail: emailForm.newEmail.trim(),
                });
                if (res.data?.token) {
                  localStorage.setItem('token', res.data.token);
                }
                if (res.data?.email) {
                  updateLocalUser({ email: res.data.email });
                  setForm((prev) => ({ ...prev, email: res.data.email }));
                }
                setEmailStatus(`✅ Login email updated to ${res.data?.email || emailForm.newEmail}!`);
                setEmailForm({ currentPassword: '', newEmail: '' });
              } catch (err) {
                setEmailStatus('❌ ' + (err.response?.data?.message || 'Failed to update email'));
              } finally {
                setEmailSaving(false);
              }
            }}
            style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid #e2e8f0' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
              <strong style={{ fontSize: 14 }}>✉️ Change Login Email</strong>
              <span style={{ fontSize: 12, color: '#64748b' }}>Current: <strong>{form.email}</strong></span>
            </div>
            {emailStatus && (
              <div style={{ padding: '8px 10px', borderRadius: 8, marginBottom: 10, fontSize: 12.5, background: emailStatus.startsWith('✅') ? '#dcfce7' : '#fee2e2', color: emailStatus.startsWith('✅') ? '#166534' : '#991b1b' }}>
                {emailStatus}
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
              <input
                type="email"
                required
                placeholder="New Email Address"
                value={emailForm.newEmail}
                onChange={(e) => setEmailForm({ ...emailForm, newEmail: e.target.value })}
                style={{ ...uiStyles.input, marginBottom: 0 }}
              />
              <input
                type="password"
                required
                placeholder="Confirm Current Password"
                value={emailForm.currentPassword}
                onChange={(e) => setEmailForm({ ...emailForm, currentPassword: e.target.value })}
                style={{ ...uiStyles.input, marginBottom: 0 }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
              <button type="submit" disabled={emailSaving} style={uiStyles.btnPrimary}>
                {emailSaving ? 'Updating Email...' : 'Update Login Email'}
              </button>
            </div>
          </form>
        )}
        </div>
      </div>
    </div>
  );
};

export default ProfileModal;
