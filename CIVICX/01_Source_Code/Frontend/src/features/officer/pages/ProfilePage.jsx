import React from 'react';
import { Card, CardHeader, PageHeader } from '../../../components/ui/index.js';

export default function ProfilePage({ officer }) {
  return (
    <div>
      <PageHeader
        title="Officer Profile"
        description="Verified government service credentials and jurisdiction"
      />

      <Card style={{ maxWidth: 760 }}>
        <CardHeader title="Government Service Profile" />
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
          <div className="profile-avatar" style={{ width: 64, height: 64, fontSize: '1.35rem' }}>
            {officer.name
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <div>
            <h2 style={{ margin: 0 }}>{officer.name}</h2>
            <div style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
              {officer.designation}
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Employee ID: {officer.employeeId}
            </div>
          </div>
        </div>

        <div className="detail-meta-grid">
          <div>
            <div className="meta-item-label">Department</div>
            <div className="meta-item-value">{officer.department}</div>
          </div>
          <div>
            <div className="meta-item-label">Jurisdiction</div>
            <div className="meta-item-value">{officer.jurisdiction}</div>
          </div>
          <div>
            <div className="meta-item-label">Official Email</div>
            <div className="meta-item-value">{officer.email}</div>
          </div>
          <div>
            <div className="meta-item-label">Office Location</div>
            <div className="meta-item-value">{officer.officeLocation}</div>
          </div>
          <div>
            <div className="meta-item-label">Contact</div>
            <div className="meta-item-value">{officer.phone}</div>
          </div>
          <div>
            <div className="meta-item-label">Last Login</div>
            <div className="meta-item-value">{officer.lastLogin}</div>
          </div>
        </div>
      </Card>
    </div>
  );
}
