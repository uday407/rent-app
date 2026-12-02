import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { paymentGatewayAPI } from '../services/api';
import { uiStyles } from './AppShell';
import { TricolorRibbon } from './HeritageMotifs';
import { formatPaymentMethodLabel, formatReceiptDate, printPaymentReceipt } from '../utils/receiptPrinter';

const loadRazorpayScript = () => new Promise((resolve) => {
  if (window.Razorpay) return resolve(true);
  const script = document.createElement('script');
  script.src = 'https://checkout.razorpay.com/v1/checkout.js';
  script.onload = () => resolve(true);
  script.onerror = () => resolve(false);
  document.body.appendChild(script);
});

const PaymentCheckoutModal = ({ open, orderRequest, onClose, onSuccess }) => {
  const [order, setOrder] = useState(null);
  const [checkoutTab, setCheckoutTab] = useState('GATEWAY'); // GATEWAY | DIRECT_UPI
  const [method, setMethod] = useState('UPI');
  const [upiId, setUpiId] = useState('');
  const [utrNumber, setUtrNumber] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [bankName, setBankName] = useState('HDFC Bank');
  const [otp, setOtp] = useState('1234');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    if (!open || !orderRequest) return;
    setOrder(null);
    setReceipt(null);
    setError('');
    setUtrNumber('');
    setLoading(true);
    paymentGatewayAPI.createOrder(orderRequest)
      .then((res) => {
        setOrder(res.data);
        if (res.data.gatewayMode !== 'RAZORPAY' && res.data.upiIntentUrl) {
          setCheckoutTab('DIRECT_UPI');
        } else {
          setCheckoutTab('GATEWAY');
        }
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to initialize checkout'))
      .finally(() => setLoading(false));
  }, [open, orderRequest]);

  if (!open) return null;

  const launchRazorpay = async () => {
    if (!order) return;
    setError('');
    const loaded = await loadRazorpayScript();
    if (!loaded) {
      setError('Could not load Razorpay SDK. Check internet connection or use Direct UPI QR.');
      return;
    }
    const rzp = new window.Razorpay({
      key: order.razorpayKeyId,
      amount: order.amountInPaise,
      currency: order.currency,
      name: 'Roommate Match',
      description: order.description,
      order_id: order.gatewayOrderId,
      prefill: {
        name: order.payerName,
        email: order.payerEmail,
        contact: order.payerPhone || '',
      },
      handler: async (response) => {
        setLoading(true);
        try {
          const verifyRes = await paymentGatewayAPI.verify({
            orderId: order.orderId,
            gatewayPaymentId: response.razorpay_payment_id,
            gatewaySignature: response.razorpay_signature,
            paymentMethod: 'RAZORPAY',
            payerDetail: 'Razorpay Checkout',
          });
          setReceipt(verifyRes.data);
          if (onSuccess) onSuccess(verifyRes.data);
        } catch (err) {
          setError(err.response?.data?.message || 'Razorpay verification failed');
        } finally {
          setLoading(false);
        }
      },
    });
    rzp.open();
  };

  const submitDirectUpi = async (e) => {
    e.preventDefault();
    if (!order) return;
    setError('');
    if (utrNumber.trim().length < 6) {
      setError('Enter the valid UPI UTR / Transaction Reference number from PhonePe/GPay.');
      return;
    }
    setLoading(true);
    try {
      const res = await paymentGatewayAPI.submitDirectUpi({
        orderId: order.orderId,
        utrNumber: utrNumber.trim(),
        payerUpiId: upiId.trim() || undefined,
      });
      setReceipt(res.data);
      if (onSuccess) onSuccess(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit UTR');
    } finally {
      setLoading(false);
    }
  };

  const completeSimulatedPayment = async (e) => {
    e.preventDefault();
    if (!order) return;
    setError('');
    if (method === 'UPI' && !upiId.includes('@')) {
      setError('Enter a valid UPI ID (e.g. yourname@okicici)');
      return;
    }
    if (method === 'CARD' && cardNumber.replace(/\s+/g, '').length < 12) {
      setError('Enter a valid card number');
      return;
    }

    const payerDetail = method === 'UPI'
      ? upiId
      : method === 'CARD'
        ? `Card •••• ${cardNumber.replace(/\s+/g, '').slice(-4)}`
        : bankName;

    setLoading(true);
    try {
      const res = await paymentGatewayAPI.verify({
        orderId: order.orderId,
        paymentMethod: method,
        payerDetail,
        otp: method === 'UPI' ? undefined : otp,
      });
      setReceipt(res.data);
      if (onSuccess) onSuccess(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Payment verification failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rm-modal-backdrop" style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 250, padding: 16
    }}>
      <div className="rm-modal-card" style={{
        background: '#fff', borderRadius: 18, width: 520, maxWidth: '100%', maxHeight: '92vh',
        overflowY: 'auto', boxShadow: '0 24px 70px rgba(15,23,42,0.35)'
      }}>
        <TricolorRibbon />
        {/* Gateway Header */}
        <div className="rm-hero-animated" style={{ background: 'linear-gradient(125deg, #0b1120 0%, #1d4ed8 60%, #9a3412 100%)', color: '#fff', padding: '18px 22px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 1, opacity: 0.85 }}>
              🔒 {order?.gatewayMode === 'RAZORPAY' ? 'Razorpay Secure Checkout' : 'Payment Checkout (0% Direct UPI / Gateway)'}
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, marginTop: 2 }}>
              {order ? `₹${order.amount}` : 'Initializing...'}
            </div>
            <div style={{ fontSize: 12, opacity: 0.9 }}>{order?.description || 'Preparing order...'}</div>
          </div>
          <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.18)', border: 'none', color: '#fff', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', fontWeight: 700 }}>
            ✕
          </button>
        </div>

        <div style={{ padding: 22 }}>
          {error && (
            <div style={{ background: '#fef2f2', color: '#991b1b', padding: '10px 12px', borderRadius: 8, marginBottom: 14, fontSize: 13, border: '1px solid #fecaca' }}>
              {error}
            </div>
          )}

          {loading && !order && <p style={{ color: '#64748b' }}>Creating payment order...</p>}

          {receipt ? (
            <div style={{ textAlign: 'center', padding: '6px 2px' }}>
              <div style={{ fontSize: 42 }}>{receipt.status === 'PENDING_VERIFICATION' ? '⏳' : '✅'}</div>
              <h3 style={{ margin: '6px 0 4px', color: receipt.status === 'PENDING_VERIFICATION' ? '#92400e' : '#166534' }}>
                {receipt.status === 'PENDING_VERIFICATION' ? 'UTR Submitted for Verification!' : 'Payment Successful!'}
              </h3>
              <p style={{ fontSize: 13, color: '#475569', margin: '0 0 14px' }}>
                {receipt.status === 'PENDING_VERIFICATION'
                  ? `Landlord (${receipt.payeeName}) has been alerted via app & email to verify ₹${receipt.amount}.`
                  : <>Paid <strong>₹{receipt.amount}</strong> to <strong>{receipt.payeeName}</strong></>}
              </p>

              {/* Clean Official Receipt Preview Card */}
              <div style={{ border: '1px solid #cbd5e1', borderRadius: 12, overflow: 'hidden', textAlign: 'left', background: '#fff' }}>
                <div style={{ height: 4, background: 'linear-gradient(90deg, #ff9933, #1d4ed8, #138808)' }} />
                <div style={{ background: '#0f172a', color: '#fff', padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: '#fde68a' }}>🧾 OFFICIAL DIGITAL RECEIPT</span>
                  <strong style={{ fontSize: 16 }}>₹{receipt.amount}</strong>
                </div>
                <div style={{ padding: 13, fontSize: 12.5, lineHeight: 1.65, background: '#f8fafc' }}>
                  <div><strong>Receipt / Ref:</strong> {receipt.receiptNumber || receipt.orderId}</div>
                  <div><strong>Date &amp; Time:</strong> {formatReceiptDate(receipt.paidAt || receipt.createdAt)}</div>
                  <div><strong>Paid By:</strong> {receipt.payerName}{receipt.payerEmail ? ` (${receipt.payerEmail})` : ''}</div>
                  <div><strong>Paid To:</strong> {receipt.payeeName}{receipt.payeeUpiId ? ` • ${receipt.payeeUpiId}` : ''}</div>
                  {receipt.description && <div><strong>For:</strong> {receipt.description}</div>}
                  <div><strong>Method:</strong> {formatPaymentMethodLabel(receipt)}</div>
                  {receipt.gatewayPaymentId && <div><strong>UTR / Payment ID:</strong> {receipt.gatewayPaymentId}</div>}
                  <div><strong>Order ID:</strong> {receipt.orderId}</div>
                  <div><strong>Status:</strong> <strong style={{ color: receipt.status === 'PENDING_VERIFICATION' ? '#b45309' : '#166534' }}>{receipt.status.replace('_', ' ')}</strong></div>
                </div>
              </div>

              {receipt.payerEmail && (
                <div style={{ marginTop: 10, fontSize: 11.8, color: '#1e40af', background: '#eff6ff', border: '1px solid #bfdbfe', padding: '7px 10px', borderRadius: 8 }}>
                  📧 Receipt copy emailed to <strong>{receipt.payerEmail}</strong> (when email service is active)
                </div>
              )}

              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 16, flexWrap: 'wrap' }}>
                <button type="button" className="btn-3d" onClick={() => printPaymentReceipt(receipt)} style={uiStyles.btnSecondary}>
                  🖨️ Print / Save PDF Receipt
                </button>
                <button type="button" className="btn-3d" onClick={onClose} style={uiStyles.btnPrimary}>Done</button>
              </div>
            </div>
          ) : order && (
            <>
              {/* Checkout Mode Switcher */}
              <div style={{ display: 'grid', gridTemplateColumns: order.upiIntentUrl ? '1fr 1fr' : '1fr', gap: 8, marginBottom: 14 }}>
                {order.upiIntentUrl && (
                  <button
                    type="button"
                    onClick={() => setCheckoutTab('DIRECT_UPI')}
                    style={{
                      padding: '10px 8px', borderRadius: 10, fontWeight: 700, fontSize: 12.5, cursor: 'pointer',
                      border: checkoutTab === 'DIRECT_UPI' ? '2px solid #6d28d9' : '1px solid #cbd5e1',
                      background: checkoutTab === 'DIRECT_UPI' ? '#f5f3ff' : '#fff',
                      color: checkoutTab === 'DIRECT_UPI' ? '#5b21b6' : '#334155',
                    }}
                  >
                    📱 Direct PhonePe / GPay (0% Fee)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCheckoutTab('GATEWAY')}
                  style={{
                    padding: '10px 8px', borderRadius: 10, fontWeight: 700, fontSize: 12.5, cursor: 'pointer',
                    border: checkoutTab === 'GATEWAY' ? '2px solid #1d4ed8' : '1px solid #cbd5e1',
                    background: checkoutTab === 'GATEWAY' ? '#eff6ff' : '#fff',
                    color: checkoutTab === 'GATEWAY' ? '#1d4ed8' : '#334155',
                  }}
                >
                  {order.gatewayMode === 'RAZORPAY' ? '⚡ Razorpay Instant' : '💳 Gateway Checkout'}
                </button>
              </div>

              {checkoutTab === 'DIRECT_UPI' && order.upiIntentUrl ? (
                <form onSubmit={submitDirectUpi}>
                  <div style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: 12, padding: 14, textAlign: 'center', marginBottom: 14 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#5b21b6', marginBottom: 8 }}>
                      Scan with PhonePe / GPay / Paytm — Direct to {order.payeeName}
                    </div>
                    <div style={{ display: 'inline-block', background: '#fff', padding: 10, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                      <QRCodeSVG value={order.upiIntentUrl} size={156} />
                    </div>
                    <div style={{ fontSize: 12.5, color: '#1e293b', marginTop: 8 }}>
                      UPI ID: <strong>{order.payeeUpiId}</strong> • Amount: <strong>₹{order.amount}</strong>
                    </div>
                    <div style={{ marginTop: 8, display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                      <a
                        href={order.upiIntentUrl}
                        style={{ display: 'inline-block', padding: '7px 14px', borderRadius: 8, background: '#6d28d9', color: '#fff', textDecoration: 'none', fontSize: 12.5, fontWeight: 700 }}
                      >
                        📲 Open PhonePe / UPI App on Mobile
                      </a>
                      {navigator?.clipboard && (
                        <button
                          type="button"
                          onClick={() => navigator.clipboard.writeText(order.payeeUpiId)}
                          style={{ padding: '7px 12px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', color: '#334155', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                        >
                          📋 Copy UPI ID
                        </button>
                      )}
                    </div>
                  </div>

                  <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 10, padding: '10px 12px', fontSize: 12, color: '#1e3a8a', marginBottom: 12, lineHeight: 1.55 }}>
                    <strong>🔍 Where is the 12-Digit UTR Number after paying?</strong>
                    <div>• <strong>PhonePe:</strong> History → Open Transaction → Copy <strong>UTR: 4xxxxxxxxxxx</strong> (12 digits)</div>
                    <div>• <strong>Google Pay:</strong> Open Transaction → Copy <strong>UPI transaction ID</strong> (12 digits)</div>
                    <div>• <strong>Paytm:</strong> Balance &amp; History → Copy <strong>UPI Ref No</strong> (12 digits)</div>
                  </div>

                  <label style={{ fontSize: 12, fontWeight: 600 }}>12-Digit UTR / UPI Reference Number *</label>
                  <input
                    required
                    value={utrNumber}
                    onChange={(e) => setUtrNumber(e.target.value)}
                    style={uiStyles.input}
                    placeholder="e.g. 432198765432 (from PhonePe history)"
                  />
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Your UPI ID (Optional)</label>
                  <input
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    style={uiStyles.input}
                    placeholder="e.g. yourname@ybl"
                  />
                  <button type="submit" disabled={loading} style={{ ...uiStyles.btnSuccess, width: '100%', padding: 12, fontSize: 14.5 }}>
                    {loading ? 'Submitting UTR...' : `Submit ₹${order.amount} Payment for Verification`}
                  </button>
                </form>
              ) : order.gatewayMode === 'RAZORPAY' ? (
                <div style={{ marginBottom: 8 }}>
                  <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8, padding: '10px 12px', fontSize: 12.5, color: '#1e3a8a', marginBottom: 14 }}>
                    Secured by <strong>Razorpay</strong> — Supports UPI, Credit/Debit Cards, NetBanking &amp; Wallets with instant automatic confirmation.
                  </div>
                  <button onClick={launchRazorpay} disabled={loading} style={{ ...uiStyles.btnSuccess, width: '100%', padding: 13, fontSize: 15 }}>
                    {loading ? 'Verifying Payment...' : `⚡ Pay ₹${order.amount} Securely via Razorpay`}
                  </button>
                </div>
              ) : (
                <>
                  {!order.upiIntentUrl && (
                    <div style={{ background: '#fefce8', border: '1px solid #fde68a', borderRadius: 8, padding: '8px 12px', fontSize: 11.5, color: '#854d0e', marginBottom: 12 }}>
                      Sandbox Gateway Mode — Landlord can add a UPI ID in 👤 Profile for 0% fee Direct PhonePe QR, or configure Razorpay keys for instant bank settlement.
                    </div>
                  )}

                  {/* Method Selector */}
                  <div className="rm-grid-3" style={{ gap: 8, marginBottom: 14 }}>
                    {[
                      { id: 'UPI', label: '📱 UPI / QR' },
                      { id: 'CARD', label: '💳 Card' },
                      { id: 'NETBANKING', label: '🏦 NetBanking' },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMethod(m.id)}
                        style={{
                          padding: '9px 8px', borderRadius: 8, fontWeight: 700, fontSize: 12.5, cursor: 'pointer',
                          border: method === m.id ? '2px solid #1d4ed8' : '1px solid #cbd5e1',
                          background: method === m.id ? '#eff6ff' : '#fff',
                          color: method === m.id ? '#1d4ed8' : '#334155',
                        }}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={completeSimulatedPayment}>
                    {method === 'UPI' && (
                      <div>
                        <label style={{ fontSize: 12, fontWeight: 600 }}>Your UPI ID</label>
                        <input
                          required
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          style={uiStyles.input}
                          placeholder="e.g. yourname@okicici"
                        />
                      </div>
                    )}

                    {method === 'CARD' && (
                      <div>
                        <label style={{ fontSize: 12, fontWeight: 600 }}>Card Number</label>
                        <input
                          required
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                          style={uiStyles.input}
                          placeholder="XXXX XXXX XXXX XXXX"
                        />
                        <div className="rm-grid-3" style={{ gap: 8 }}>
                          <div>
                            <label style={{ fontSize: 12, fontWeight: 600 }}>Expiry</label>
                            <input required value={cardExpiry} onChange={(e) => setCardExpiry(e.target.value)} style={uiStyles.input} placeholder="MM/YY" />
                          </div>
                          <div>
                            <label style={{ fontSize: 12, fontWeight: 600 }}>CVV</label>
                            <input required type="password" maxLength={4} value={cardCvv} onChange={(e) => setCardCvv(e.target.value)} style={uiStyles.input} placeholder="•••" />
                          </div>
                          <div>
                            <label style={{ fontSize: 12, fontWeight: 600 }}>OTP (Sandbox: 1234)</label>
                            <input required value={otp} onChange={(e) => setOtp(e.target.value)} style={uiStyles.input} />
                          </div>
                        </div>
                      </div>
                    )}

                    {method === 'NETBANKING' && (
                      <div>
                        <label style={{ fontSize: 12, fontWeight: 600 }}>Select Bank</label>
                        <select value={bankName} onChange={(e) => setBankName(e.target.value)} style={uiStyles.input}>
                          <option>HDFC Bank</option>
                          <option>ICICI Bank</option>
                          <option>State Bank of India</option>
                          <option>Axis Bank</option>
                          <option>Kotak Mahindra Bank</option>
                        </select>
                        <label style={{ fontSize: 12, fontWeight: 600 }}>Bank Authorization OTP (Sandbox: 1234)</label>
                        <input required value={otp} onChange={(e) => setOtp(e.target.value)} style={uiStyles.input} />
                      </div>
                    )}

                    <button type="submit" disabled={loading} style={{ ...uiStyles.btnSuccess, width: '100%', padding: 12, fontSize: 14.5, marginTop: 6 }}>
                      {loading ? 'Processing Payment...' : `Pay ₹${order.amount} Securely`}
                    </button>
                  </form>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default PaymentCheckoutModal;
