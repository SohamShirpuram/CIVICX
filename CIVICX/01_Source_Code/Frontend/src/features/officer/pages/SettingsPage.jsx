import React from 'react';
import {
  Button,
  Card,
  CardHeader,
  PageHeader,
} from '../../../components/ui/index.js';

export default function SettingsPage({
  darkMode,
  highContrast,
  simulatedState,
  onToggleDarkMode,
  onToggleHighContrast,
  onChangeSimulatedState,
}) {
  return (
    <div>
      <PageHeader
        title="Portal Settings & Accessibility"
        description="Configure display contrast, theme preferences, and UI state diagnostics"
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 760 }}>
        <Card aria-label="Appearance and Accessibility">
          <CardHeader title="Accessibility & Theme (WCAG 2.1 AA)" />

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '12px 0',
              borderBottom: '1px solid var(--border-color)',
            }}
          >
            <div>
              <strong>Dark Mode</strong>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Reduce glare during extended evening shifts
              </div>
            </div>
            <Button variant="secondary" onClick={onToggleDarkMode}>
              {darkMode ? 'Enabled (Switch to Light)' : 'Disabled (Switch to Dark)'}
            </Button>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '12px 0',
            }}
          >
            <div>
              <strong>High Contrast Mode</strong>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Enhance border and text contrast for visual accessibility
              </div>
            </div>
            <Button variant="secondary" onClick={onToggleHighContrast}>
              {highContrast ? 'Enabled' : 'Disabled'}
            </Button>
          </div>
        </Card>

        <Card aria-label="UI State Preview">
          <CardHeader
            title="Demo UI State Preview"
            description="Preview Loading, Offline, Error, and Empty states for evaluation."
          />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {[
              { id: 'ready', label: 'Normal (Live Mock)' },
              { id: 'loading', label: 'Loading State' },
              { id: 'offline', label: 'No Internet' },
              { id: 'error', label: 'Error State' },
              { id: 'empty', label: 'Empty State' },
            ].map((st) => (
              <Button
                key={st.id}
                variant={simulatedState === st.id ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => onChangeSimulatedState(st.id)}
              >
                {st.label}
              </Button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
