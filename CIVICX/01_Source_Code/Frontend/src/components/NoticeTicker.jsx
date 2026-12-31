import React, { useState } from 'react';
import { ROUTES } from '../navigation.js';

export default function NoticeTicker({ notices = [], language = 'English', onNavigate }) {
  const [paused, setPaused] = useState(false);

  const langKey = language === 'Marathi' ? 'mr' : language === 'Hindi' ? 'hi' : 'en';
  const label = language === 'Marathi' ? 'ताज्या सूचना' : language === 'Hindi' ? 'नवीनतम सूचनाएँ' : 'Latest Notices';
  const viewAll = language === 'Marathi' ? 'सर्व सूचना पहा' : language === 'Hindi' ? 'सभी सूचनाएँ देखें' : 'View All Notices';

  if (!Array.isArray(notices) || notices.length === 0) return null;

  return (
    <div
      className="notice-ticker-bar"
      role="region"
      aria-label={label}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '8px 16px',
        background: '#0f2942',
        color: '#f8fafc',
        borderBottom: '2px solid #f59e0b',
        fontSize: '0.9rem',
        overflow: 'hidden'
      }}
    >
      <span style={{ fontWeight: 700, color: '#fbbf24', whiteSpace: 'nowrap' }}>📢 {label}:</span>
      <div style={{ flex: 1, overflow: 'hidden', whiteSpace: 'nowrap' }}>
        <div
          style={{
            display: 'inline-flex',
            gap: '32px',
            animation: paused ? 'none' : 'ticker-scroll 28s linear infinite'
          }}
        >
          {notices.map((n) => {
            const title = n[`title_${langKey}`] || n.title_en;
            const dateStr = n.published_at ? String(n.published_at).slice(0, 10) : '';
            return (
              <a
                key={n.id}
                href={`${ROUTES.NOTICES}/${n.id}`}
                onClick={(e) => onNavigate(e, `${ROUTES.NOTICES}/${n.id}`)}
                style={{ color: '#e2e8f0', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <span style={{ background: '#dc2626', color: '#fff', fontSize: '0.7rem', padding: '1px 5px', borderRadius: '4px', fontWeight: 700 }}>
                  {n.priority === 'HIGH' || n.priority === 'URGENT' ? 'NEW' : 'INFO'}
                </span>
                <span>{title}</span>
                {dateStr && <small style={{ color: '#94a3b8' }}>({dateStr})</small>}
              </a>
            );
          })}
        </div>
      </div>
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', whiteSpace: 'nowrap' }}>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
          style={{ background: 'transparent', border: '1px solid #64748b', color: '#f8fafc', padding: '2px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.8rem' }}
        >
          {paused ? 'Resume' : 'Pause'}
        </button>
        <a
          href={ROUTES.NOTICES}
          onClick={(e) => onNavigate(e, ROUTES.NOTICES)}
          style={{ color: '#38bdf8', fontWeight: 600, textDecoration: 'none', fontSize: '0.85rem' }}
        >
          {viewAll} →
        </a>
      </div>
    </div>
  );
}
