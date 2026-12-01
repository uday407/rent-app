import React from 'react';
import { useLanguage } from '../context/LanguageContext';

const LanguageSelector = () => {
  const { lang, setLang, LANGUAGES } = useLanguage();
  return (
    <select
      aria-label="Language"
      value={lang}
      onChange={(e) => setLang(e.target.value)}
      style={{
        padding: '6px 10px',
        borderRadius: 8,
        border: '1px solid #cbd5e1',
        background: '#f8fafc',
        color: '#0f172a',
        fontWeight: 600,
        fontSize: 12.5,
        cursor: 'pointer',
      }}
    >
      {LANGUAGES.map((l) => (
        <option key={l.code} value={l.code}>
          🌐 {l.label}
        </option>
      ))}
    </select>
  );
};

export default LanguageSelector;
