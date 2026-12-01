import React, { useState } from 'react';
import { aiAPI } from '../services/api';
import { useLanguage } from '../context/LanguageContext';

const AiAssistantWidget = () => {
  const { lang } = useLanguage();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      sender: 'ai',
      text: 'Hi! I am your Roommate Match AI Concierge. Ask me to find verified beds under a budget, explain 15-min holds, or help with UPI/Razorpay payments!',
      quickPrompts: [
        'Find furnished rooms under ₹9,500',
        'How does 15-min bed hold & deposit work?',
        'How do UPI / Razorpay payments work?',
      ],
    },
  ]);

  const sendMessage = async (textToSend) => {
    const query = (textToSend || input).trim();
    if (!query || loading) return;
    setMessages((prev) => [...prev, { sender: 'user', text: query }]);
    setInput('');
    setLoading(true);
    try {
      const res = await aiAPI.chat(query, lang);
      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: res.data.reply,
          engine: res.data.engine,
          quickPrompts: res.data.quickPrompts,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { sender: 'ai', text: 'Sorry, AI assistant is temporarily unreachable. Please try again.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {open && (
        <div style={{
          position: 'fixed', bottom: 84, right: 22, width: 370, maxWidth: 'calc(100vw - 32px)',
          height: 490, background: '#fff', borderRadius: 16, border: '1px solid #cbd5e1',
          boxShadow: '0 22px 60px rgba(15,23,42,0.22)', display: 'flex', flexDirection: 'column',
          zIndex: 180, overflow: 'hidden'
        }}>
          <div style={{ background: 'linear-gradient(120deg, #4338ca, #1d4ed8)', color: '#fff', padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: 14.5 }}>✨ AI Rental Concierge</div>
              <div style={{ fontSize: 11, opacity: 0.85 }}>Instant search, pricing & lease help</div>
            </div>
            <button onClick={() => setOpen(false)} style={{ background: 'rgba(255,255,255,0.2)', border: 'none', color: '#fff', borderRadius: 6, padding: '4px 9px', cursor: 'pointer' }}>✕</button>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: 14, background: '#f8fafc' }}>
            {messages.map((m, idx) => (
              <div key={idx} style={{ marginBottom: 12, textAlign: m.sender === 'user' ? 'right' : 'left' }}>
                <div style={{
                  display: 'inline-block', maxWidth: '88%', padding: '9px 12px', borderRadius: 12,
                  fontSize: 13, lineHeight: 1.45, whiteSpace: 'pre-line', textAlign: 'left',
                  background: m.sender === 'user' ? '#1d4ed8' : '#fff',
                  color: m.sender === 'user' ? '#fff' : '#0f172a',
                  border: m.sender === 'user' ? 'none' : '1px solid #e2e8f0',
                }}>
                  {m.text}
                  {m.engine && (
                    <div style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>Powered by {m.engine}</div>
                  )}
                </div>
                {m.sender === 'ai' && m.quickPrompts && idx === messages.length - 1 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                    {m.quickPrompts.map((qp) => (
                      <button
                        key={qp}
                        onClick={() => sendMessage(qp)}
                        style={{
                          fontSize: 11, padding: '4px 9px', borderRadius: 14, border: '1px solid #bfdbfe',
                          background: '#eff6ff', color: '#1d4ed8', cursor: 'pointer', fontWeight: 600
                        }}
                      >
                        {qp}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && <div style={{ fontSize: 12, color: '#64748b' }}>AI is thinking...</div>}
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); sendMessage(); }}
            style={{ display: 'flex', gap: 8, padding: 10, borderTop: '1px solid #e2e8f0', background: '#fff' }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about rooms, rent, UPI, deposits..."
              style={{ flex: 1, padding: '9px 11px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
            />
            <button type="submit" disabled={loading} style={{ padding: '9px 14px', borderRadius: 8, border: 'none', background: '#1d4ed8', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
              Send
            </button>
          </form>
        </div>
      )}

      <button
        onClick={() => setOpen((o) => !o)}
        className="ai-fab-pulse btn-3d"
        style={{
          position: 'fixed', bottom: 22, right: 22, zIndex: 180,
          background: 'linear-gradient(120deg, #4338ca, #1d4ed8)', color: '#fff',
          border: 'none', borderRadius: 999, padding: '13px 18px', fontWeight: 800,
          fontSize: 14, boxShadow: '0 10px 28px rgba(29,78,216,0.38)', cursor: 'pointer'
        }}
      >
        {open ? '✕ Close AI' : '✨ AI Assistant'}
      </button>
    </>
  );
};

export default AiAssistantWidget;
