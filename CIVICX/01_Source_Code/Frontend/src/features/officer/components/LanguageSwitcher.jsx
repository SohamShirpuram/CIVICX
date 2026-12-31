import React from 'react';
import { Globe } from 'lucide-react';
import { LANGUAGES } from '../i18n/translations.js';

export default function LanguageSwitcher({ lang, onChangeLang, compact = false }) {
  return (
    <div
      className="lang-switcher"
      role="group"
      aria-label="Select portal language"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: 3,
        borderRadius: 8,
        border: '1px solid var(--border-strong)',
        background: 'var(--bg-surface-alt)',
        flexShrink: 0,
      }}
    >
      {!compact && (
        <Globe
          size={15}
          style={{ color: 'var(--text-muted)', marginLeft: 6, marginRight: 2 }}
          aria-hidden="true"
        />
      )}
      {LANGUAGES.map((item) => {
        const active = lang === item.code;
        return (
          <button
            key={item.code}
            type="button"
            onClick={() => onChangeLang(item.code)}
            aria-pressed={active}
            style={{
              padding: compact ? '4px 7px' : '5px 10px',
              borderRadius: 6,
              border: 'none',
              background: active ? 'var(--gov-navy)' : 'transparent',
              color: active ? '#FFFFFF' : 'var(--text-primary)',
              fontSize: '0.76rem',
              fontWeight: active ? 700 : 600,
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            {item.short}
          </button>
        );
      })}
    </div>
  );
}
