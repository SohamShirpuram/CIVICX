import React from 'react';
import { ArrowRight, GitBranch, ShieldAlert } from 'lucide-react';
import { Card, CardHeader } from '../../../components/ui/index.js';
import { detectTransferLoop, extractDepartmentChain } from '../utils/dependencyUtils.js';

export default function DepartmentDependenciesCard({ complaint }) {
  const transferHistory = extractDepartmentChain(complaint);
  const loopInfo = detectTransferLoop(transferHistory);
  const hasIncidentLink = Boolean(complaint?.incidentGroupId);

  return (
    <Card aria-label="Department Routing and Hand-off Flow">
      <CardHeader
        title={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <GitBranch size={18} style={{ color: 'var(--gov-navy)' }} aria-hidden="true" />
            Department Routing &amp; Hand-off Flow
          </span>
        }
        action={
          <span className={`gov-badge ${hasIncidentLink ? 'badge-in_progress' : 'badge-submitted'}`}>
            {hasIncidentLink ? 'Linked Incident Group' : 'Single Department'}
          </span>
        }
      />

      {loopInfo.hasLoop && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--gov-red-soft)',
            border: '1px solid var(--gov-red)',
            color: 'var(--gov-red)',
            fontWeight: 700,
            fontSize: '0.88rem',
            marginBottom: 14,
          }}
        >
          <ShieldAlert size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
          <span>
            {loopInfo.label} (repeated hand-off to {loopInfo.repeatedDepartment})
          </span>
        </div>
      )}

      <div
        style={{
          padding: '10px 12px',
          borderRadius: 'var(--radius-sm)',
          background: 'var(--bg-surface-alt)',
          border: '1px solid var(--border-color)',
          marginBottom: hasIncidentLink ? 12 : 0,
        }}
      >
        <div className="meta-item-label" style={{ marginBottom: 6 }}>
          Current Assignment Chain
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 6,
            fontSize: '0.86rem',
            fontWeight: 600,
          }}
        >
          {transferHistory.length === 0 ? (
            <span style={{ color: 'var(--text-muted)' }}>No department assigned yet</span>
          ) : (
            transferHistory.map((dept, index) => {
              const isRepeated =
                loopInfo.hasLoop && dept === loopInfo.repeatedDepartment && index > 0;
              return (
                <React.Fragment key={`${dept}-${index}`}>
                  <span className={`gov-badge ${isRepeated ? 'badge-escalated' : 'badge-submitted'}`}>
                    {dept}
                  </span>
                  {index < transferHistory.length - 1 && (
                    <ArrowRight size={14} style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
                  )}
                </React.Fragment>
              );
            })
          )}
        </div>
      </div>

      {hasIncidentLink ? (
        <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
          Linked to confirmed Incident Group <strong>{String(complaint.incidentGroupId).slice(0, 8)}</strong>.
          Individual complaint records and closure checks remain independent.
        </p>
      ) : (
        <p style={{ margin: '10px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
          Multi-department linked subtask orchestration is not yet stored in PostgreSQL; no synthetic tasks are displayed.
        </p>
      )}
    </Card>
  );
}
