import React from 'react';
import { ROUTES } from '../navigation.js';
import { NoticeStreamCard } from './CitizenNoticeList.jsx';

export default function AdministrationNoticeList({ items = [], copy, isLoading = false, onNavigate }) {
  return (
    <NoticeStreamCard
      id="administration-notice-board"
      variant="admin"
      title={copy.adminTitle}
      subtitle={copy.adminSubtitle}
      icon={
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 21h18" />
          <path d="M5 21V7l7-4 7 4v14" />
          <path d="M9 21v-6h6v6" />
        </svg>
      }
      items={items}
      copy={copy}
      emptyTitle={copy.adminEmptyTitle}
      emptyBody={copy.adminEmptyBody}
      isLoading={isLoading}
      onNavigate={onNavigate}
      quickLinks={[
        { label: copy.quickServices, href: ROUTES.SERVICES },
        { label: copy.viewAll, href: ROUTES.NOTICES },
      ]}
    />
  );
}
