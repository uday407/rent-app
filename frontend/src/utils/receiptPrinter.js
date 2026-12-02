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

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Receipt ${esc(tx.receiptNumber || tx.orderId || '')} - Roommate Match</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; margin: 0; padding: 28px; color: #0f172a; background: #fff; }
    .sheet { max-width: 680px; margin: 0 auto; border: 1.5px solid #cbd5e1; border-radius: 14px; overflow: hidden; }
    .tricolor { height: 5px; background: linear-gradient(90deg, #ff9933, #f59e0b, #1d4ed8, #138808); }
    .head { background: #0f172a; color: #fff; padding: 20px 24px; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .brand { font-size: 20px; font-weight: 800; }
    .sub { font-size: 11.5px; color: #fde68a; margin-top: 2px; letter-spacing: 0.4px; }
    .amt-box { text-align: right; }
    .amt { font-size: 26px; font-weight: 800; color: #ffffff; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 800; background: ${badgeBg}; color: ${badgeColor}; margin-top: 4px; }
    .body { padding: 22px 24px; }
    .desc { font-size: 14px; font-weight: 600; color: #1e3a8a; background: #eff6ff; border: 1px solid #bfdbfe; padding: 10px 14px; border-radius: 8px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    td { padding: 9px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    td.lbl { color: #475569; width: 38%; font-weight: 600; }
    td.val { color: #0f172a; word-break: break-word; }
    .foot { background: #f8fafc; padding: 14px 24px; border-top: 1px solid #e2e8f0; font-size: 11.5px; color: #64748b; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
    @media print {
      body { padding: 0; }
      .sheet { border: 1px solid #94a3b8; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="tricolor"></div>
    <div class="head">
      <div>
        <div class="brand">🏠 Roommate Match</div>
        <div class="sub">OFFICIAL DIGITAL PAYMENT RECEIPT • INDIA</div>
      </div>
      <div class="amt-box">
        <div class="amt">₹${esc(tx.amount)}</div>
        <span class="badge">${esc(statusText)}</span>
      </div>
    </div>
    <div class="body">
      <div class="desc">${esc(tx.description || (tx.purpose ? tx.purpose.replace(/_/g, ' ') : 'Rental Payment'))}</div>
      <table>
        <tr><td class="lbl">Receipt / Reference No</td><td class="val"><strong>${esc(tx.receiptNumber || tx.orderId || '—')}</strong></td></tr>
        <tr><td class="lbl">Date &amp; Time</td><td class="val">${esc(when)}</td></tr>
        <tr><td class="lbl">Paid By (Tenant)</td><td class="val"><strong>${esc(tx.payerName || 'Tenant')}</strong>${tx.payerEmail ? ` (${esc(tx.payerEmail)})` : ''}</td></tr>
        <tr><td class="lbl">Paid To (Landlord)</td><td class="val"><strong>${esc(tx.payeeName || 'Property Owner')}</strong>${tx.payeeUpiId ? ` • UPI: ${esc(tx.payeeUpiId)}` : ''}</td></tr>
        <tr><td class="lbl">Payment Method</td><td class="val">${esc(formatPaymentMethodLabel(tx))}</td></tr>
        <tr><td class="lbl">UTR / Transaction ID</td><td class="val">${esc(tx.gatewayPaymentId || '—')}</td></tr>
        <tr><td class="lbl">Order ID</td><td class="val">${esc(tx.orderId || '—')}</td></tr>
        <tr><td class="lbl">Purpose</td><td class="val">${esc((tx.purpose || 'PAYMENT').replace(/_/g, ' '))}</td></tr>
      </table>
    </div>
    <div class="foot">
      <span>System-generated digital receipt • Valid without physical signature</span>
      <span>https://rent-app-zeta-lilac.vercel.app</span>
    </div>
  </div>
</body>
</html>`;

  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const frameDoc = iframe.contentWindow?.document;
    if (!frameDoc) {
      document.body.removeChild(iframe);
      window.print();
      return;
    }
    frameDoc.open();
    frameDoc.write(html);
    frameDoc.close();
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        window.print();
      }
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 60000);
    }, 150);
  } catch {
    window.print();
  }
};
