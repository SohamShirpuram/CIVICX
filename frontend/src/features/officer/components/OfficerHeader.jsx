import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { Button, Input } from '../../../components/ui/index.js';
import {
  BellIcon,
  ContrastIcon,
  GovEmblemIcon,
  MenuIcon,
  MoonIcon,
  SunIcon,
} from './Icons.jsx';
import LanguageSwitcher from './LanguageSwitcher.jsx';
import ProfileMenu from './ProfileMenu.jsx';

export default function OfficerHeader({
  officer,
  unreadCount,
  darkMode,
  highContrast,
  departments,
  activeDepartment,
  lang = 'en',
  t,
  onChangeLang,
  onToggleDarkMode,
  onToggleHighContrast,
  onToggleMobileMenu,
  onToggleNotifications,
  onDepartmentChange,
  onSearch,
  onNavigate,
  onLogout,
}) {
  const [searchTerm, setSearchTerm] = useState('');

  return (
    <header className="officer-header">
      <div className="officer-header-left">
        <button
          type="button"
          className="icon-btn"
          aria-label="Toggle navigation menu"
          onClick={onToggleMobileMenu}
        >
          <MenuIcon />
        </button>

        <div className="officer-brand-group">
          <div className="gov-emblem-box" title="Satyameva Jayate — State Emblem">
            <GovEmblemIcon size={32} />
          </div>
          <div className="officer-brand-text">
            <span className="officer-brand-title">{t?.brandTitle || 'नांदेड वाघाळा शहर महानगरपालिका, नांदेड'}</span>
            <span className="officer-brand-subtitle">
              {officer?.role === 'ROLE_COLLECTOR'
                ? 'Nanded SevaSetu – Collector Executive Portal'
                : officer?.role === 'ROLE_ADMIN'
                  ? 'Nanded SevaSetu – Central Admin Portal'
                  : officer?.departmentCode
                    ? `Nanded SevaSetu – ${officer.departmentCode.replace(/_/g, ' ')} Department`
                    : (t?.brandSubtitle || 'Officer Grievance Portal')}
            </span>
          </div>
        </div>
      </div>

      <div className="officer-header-right">
        <form
          className="officer-header-search"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            if (searchTerm.trim()) onSearch?.(searchTerm.trim());
          }}
        >
          <label htmlFor="officer-global-search" className="sr-only">
            Search complaints
          </label>
          <Input
            id="officer-global-search"
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder={t?.searchPlaceholder || 'Search complaints'}
          />
          <Button
            variant="secondary"
            size="sm"
            type="submit"
            aria-label="Search complaints"
          >
            <Search size={17} aria-hidden="true" />
          </Button>
        </form>

        <label className="officer-department-switcher">
          <span className="sr-only">Current department</span>
          <select
            aria-label="Switch department"
            value={activeDepartment}
            onChange={(event) => onDepartmentChange(event.target.value)}
          >
            {departments.map((department) => (
              <option key={department} value={department}>
                {department}
              </option>
            ))}
          </select>
        </label>

        {onChangeLang && <LanguageSwitcher lang={lang} onChangeLang={onChangeLang} compact />}

        <button
          type="button"
          className="icon-btn"
          aria-label={highContrast ? 'Disable high contrast mode' : 'Enable high contrast mode'}
          aria-pressed={highContrast}
          title="Toggle High Contrast Mode"
          onClick={onToggleHighContrast}
        >
          <ContrastIcon />
        </button>

        <button
          type="button"
          className="icon-btn"
          aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-pressed={darkMode}
          title="Toggle Dark Mode"
          onClick={onToggleDarkMode}
        >
          {darkMode ? <SunIcon /> : <MoonIcon />}
        </button>

        <button
          type="button"
          className="icon-btn"
          aria-label={`Open notifications (${unreadCount} unread)`}
          title="Notifications"
          onClick={onToggleNotifications}
        >
          <BellIcon />
          {unreadCount > 0 && <span className="notif-badge-dot">{unreadCount}</span>}
        </button>

        <ProfileMenu officer={officer} onNavigate={onNavigate} onLogout={onLogout} />
      </div>
    </header>
  );
}
