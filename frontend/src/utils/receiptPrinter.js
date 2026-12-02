const esc = (val) =>
  String(val == null ? '' : val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const formatReceiptDate = (iso) => {
  if (!iso) return new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return String(iso).replace('T', ' ').slice(0, 19);
  return parsed.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
};

export const formatPaymentMethodLabel = (tx) => {
  const method = tx?.paymentMethod || tx?.gatewayMode || 'UPI';
  const detail = tx?.payerDetail ? String(tx.payerDetail).trim() : '';
  return detail ? `${method} • ${detail}` : method;
};

export const printPaymentReceipt = (tx) => {
  if (!tx) return;
  const isPending = tx.status === 'PENDING_VERIFICATION';
  const isRejected = tx.status === 'FAILED' || tx.status === 'REJECTED';
  const statusText = isPending
    ? 'PENDING LANDLORD VERIFICATION'
    : isRejected
      ? 'VERIFICATION FAILED / REJECTED'
      : 'PAID & VERIFIED';
  const badgeBg = isRejected ? '#fee2e2' : isPending ? '#fef3c7' : '#dcfce7';
  const badgeColor = isRejected ? '#991b1b' : isPending ? '#92400e' : '#166534';
  const when = formatReceiptDate(tx.paidAt || tx.createdAt);

  const markup = `
    <div style="max-width:680px;margin:0 auto;border:1.5px solid #cbd5e1;border-radius:14px;overflow:hidden;font-family:'Segoe UI',Arial,sans-serif;color:#0f172a;background:#ffffff;">
      <div style="height:5px;background:linear-gradient(90deg,#ff9933,#f59e0b,#1d4ed8,#138808);"></div>
      <div style="background:#0f172a;color:#ffffff;padding:20px 24px;display:flex;justify-content:space-between;align-items:center;gap:12px;">
        <div>
          <div style="font-size:20px;font-weight:800;">🏠 Roommate Match</div>
          <div style="font-size:11.5px;color:#fde68a;margin-top:2px;letter-spacing:0.4px;">OFFICIAL DIGITAL PAYMENT RECEIPT • INDIA</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:26px;font-weight:800;color:#ffffff;">₹${esc(tx.amount)}</div>
          <span style="display:inline-block;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:800;background:${badgeBg};color:${badgeColor};margin-top:4px;">${esc(statusText)}</span>
        </div>
      </div>
      <div style="padding:22px 24px;">
        <div style="font-size:14px;font-weight:600;color:#1e3a8a;background:#eff6ff;border:1px solid #bfdbfe;padding:10px 14px;border-radius:8px;margin-bottom:16px;">
          ${esc(tx.description || (tx.purpose ? tx.purpose.replace(/_/g, ' ') : 'Rental Payment'))}
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <tr><td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;color:#475569;width:38%;font-weight:600;">Receipt / Reference No</td><td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;color:#0f172a;"><strong>${esc(tx.receiptNumber || tx.orderId || '—')}</strong></td></tr>
          <tr><td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Date &amp; Time</td><td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;color:#0f172a;">${esc(when)}</td></tr>
          <tr><td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Paid By (Tenant)</td><td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;color:#0f172a;"><strong>${esc(tx.payerName || 'Tenant')}</strong>${tx.payerEmail ? ` (${esc(tx.payerEmail)})` : ''}</td></tr>
          <tr><td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Paid To (Landlord)</td><td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;color:#0f172a;"><strong>${esc(tx.payeeName || 'Property Owner')}</strong>${tx.payeeUpiId ? ` • UPI: ${esc(tx.payeeUpiId)}` : ''}</td></tr>
          <tr><td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Payment Method</td><td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;color:#0f172a;">${esc(formatPaymentMethodLabel(tx))}</td></tr>
          <tr><td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">UTR / Transaction ID</td><td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;color:#0f172a;">${esc(tx.gatewayPaymentId || '—')}</td></tr>
          <tr><td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Order ID</td><td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;color:#0f172a;">${esc(tx.orderId || '—')}</td></tr>
          <tr><td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Purpose</td><td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;color:#0f172a;">${esc((tx.purpose || 'PAYMENT').replace(/_/g, ' '))}</td></tr>
        </table>
      </div>
      <div style="background:#f8fafc;padding:14px 24px;border-top:1px solid #e2e8f0;font-size:11.5px;color:#64748b;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
        <span>System-generated digital receipt • Valid without physical signature</span>
        <span>https://rent-app-zeta-lilac.vercel.app</span>
      </div>
    </div>
  `;

  const existing = document.getElementById('rm-receipt-print-host');
  if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

  const host = document.createElement('div');
  host.id = 'rm-receipt-print-host';
  host.innerHTML = markup;
  document.body.appendChild(host);
  document.body.classList.add('rm-printing-receipt');

  const cleanup = () => {
    document.body.classList.remove('rm-printing-receipt');
    if (host.parentNode) host.parentNode.removeChild(host);
    window.removeEventListener('afterprint', cleanup);
  };

  window.addEventListener('afterprint', cleanup);
  setTimeout(() => {
    window.print();
    setTimeout(cleanup, 15000);
  }, 50);
};
