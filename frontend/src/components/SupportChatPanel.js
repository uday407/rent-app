import React, { useState, useEffect, useRef, useCallback } from 'react';
import { supportAPI } from '../services/api';

const QUICK_PROMPTS = [
  'Rent payment / QR verification help',
  'Move-In or Lease query',
  'Property / Bed update request',
  'Account or Aadhaar verification query',
];

export default function SupportChatPanel({ roleLabel = 'Member' }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState('');
  const bottomRef = useRef(null);

  const loadMessages = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await supportAPI.myMessages();
      setMessages(res.data || []);
      setErr('');
    } catch (e) {
      if (!silent) setErr(e.response?.data?.message || 'Could not load Admin chat');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMessages(false);
    const id = setInterval(() => loadMessages(true), 12000);
    return () => clearInterval(id);
  }, [loadMessages]);

  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length]);

  const send = async (customText) => {
    const msg = (customText ?? text).trim();
    if (!msg || sending) return;
    setSending(true);
    setErr('');
    try {
      const res = await supportAPI.sendMyMessage(msg);
      setMessages((prev) => [...prev, res.data]);
      if (!customText) setText('');
    } catch (e) {
      setErr(e.response?.data?.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    send();
  };

  return (
    <div className="card" style={{ maxWidth: 820, padding: '1.15rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: '0.75rem' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '1.05rem' }}>💬 Direct Conversation with Admin</h3>
          <p className="text-muted text-sm" style={{ margin: '0.2rem 0 0' }}>
            2-way direct support chat for {roleLabel}s. Messages auto-refresh every 12s and notify Admin immediately.
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => loadMessages(false)}>
          🔄 Refresh
        </button>
      </div>

      {err && <div className="alert alert-error" style={{ marginBottom: '0.65rem' }}>{err}</div>}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: '0.75rem' }}>
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ fontSize: '0.72rem', padding: '0.25rem 0.55rem' }}
            onClick={() => send(q)}
            disabled={sending}
          >
            + {q}
          </button>
        ))}
      </div>

      <div
        style={{
          border: '1px solid var(--border)',
          borderRadius: 10,
          background: 'var(--bg-body)',
          padding: '0.85rem',
          minHeight: 260,
          maxHeight: 400,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.6rem',
          marginBottom: '0.75rem',
        }}
      >
        {loading ? (
          <p className="text-muted text-sm">Loading conversation...</p>
        ) : messages.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2.2rem 1rem', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            No messages yet. Start a direct chat with Platform Admin below!
          </div>
        ) : (
          messages.map((m) => {
            const isAdmin = m.senderRole === 'ADMIN';
            return (
              <div
                key={m.id}
                style={{
                  alignSelf: isAdmin ? 'flex-start' : 'flex-end',
                  maxWidth: '82%',
                  background: isAdmin ? 'var(--bg-card)' : 'rgba(212, 168, 83, 0.14)',
                  border: `1px solid ${isAdmin ? 'var(--border)' : 'rgba(212, 168, 83, 0.45)'}`,
                  borderRadius: 10,
                  padding: '0.55rem 0.8rem',
                }}
              >
                <div style={{ fontSize: '0.7rem', color: isAdmin ? '#60a5fa' : 'var(--gold)', fontWeight: 700, marginBottom: '0.2rem' }}>
                  {isAdmin ? `🛡️ ${m.senderName || 'Platform Admin'} (Admin)` : `You (${roleLabel})`}
                </div>
                <div style={{ fontSize: '0.87rem', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
                  {m.message}
                </div>
                <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)', marginTop: '0.25rem', textAlign: 'right' }}>
                  {m.createdAt ? new Date(m.createdAt).toLocaleString('en-IN') : ''}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <input
          className="form-control"
          style={{ flex: '1 1 240px', marginBottom: 0 }}
          placeholder="Type your message to Admin..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={sending}
          maxLength={2000}
        />
        <button type="submit" className="btn btn-primary" disabled={sending || !text.trim()}>
          {sending ? 'Sending...' : 'Send ➤'}
        </button>
      </form>
    </div>
  );
}
