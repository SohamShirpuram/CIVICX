import React from 'react';
import { ArrowRight, GitBranch, ShieldAlert } from 'lucide-react';
import { Card, CardHeader } from '../../../components/ui/index.js';
import { detectTransferLoop, extractDepartmentChain } from '../utils/dependencyUtils.js';

export default function DepartmentDependenciesCard({
  complaint,
  relationshipData = null,
  dependencyData = null,
  relationshipError = '',
}) {
  const transferHistory = extractDepartmentChain(complaint);
  const localLoop = detectTransferLoop(transferHistory);
  const backendLoopDetected = Boolean(relationshipData?.transferLoopDetected);
  const hasLoop = backendLoopDetected || localLoop.hasLoop;
  const hasIncidentLink = Boolean(complaint?.incidentGroupId || relationshipData?.incidentGroupId);
  const relationships = Array.isArray(relationshipData?.relationships) ? relationshipData.relationships : [];
  const readyTasks = Array.isArray(dependencyData?.readyTasks) ? dependencyData.readyTasks : [];
  const blockedTasks = Array.isArray(dependencyData?.blockedTasks) ? dependencyData.blockedTasks : [];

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

      {hasLoop && (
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
            {backendLoopDetected
              ? (relationshipData.transferLoopSummary || 'Repeated department transfer loop detected — supervisor review required.')
              : `${localLoop.label} (repeated hand-off to ${localLoop.repeatedDepartment})`}
          </span>
        </div>
      )}

      {relationshipError && (
        <p role="status" style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 0 }}>
          Relationship analysis unavailable ({relationshipError}).
        </p>
      )}

      <div
        style={{
          padding: '10px 12px',
          borderRadius: 'var(--radius-sm)',
          background: 'var(--bg-surface-alt)',
          border: '1px solid var(--border-color)',
          marginBottom: 12,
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
              const isRepeated = localLoop.hasLoop && dept === localLoop.repeatedDepartment && index > 0;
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

      {relationships.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <div className="meta-item-label" style={{ marginBottom: 6 }}>
            Related Complaints (Advisory — Never Auto-Merged)
          </div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.84rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
            {relationships.slice(0, 6).map((rel) => (
              <li key={rel.referenceId}>
                <strong>{rel.referenceId}</strong> · {rel.canonicalLabel} ({rel.departmentCode}, Ward {rel.wardNumber ?? '—'}, sim {Math.round((rel.tokenSimilarity || 0) * 100)}%)
              </li>
            ))}
          </ul>
        </div>
      )}

      {(readyTasks.length > 0 || blockedTasks.length > 0) && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12, fontSize: '0.82rem' }}>
          <div>
            <strong>Ready Tasks ({readyTasks.length}):</strong>{' '}
            {readyTasks.map((t) => t.departmentCode).join(', ') || 'None'}
          </div>
          <div>
            <strong>Blocked Tasks ({blockedTasks.length}):</strong>{' '}
            {blockedTasks.map((t) => t.departmentCode).join(', ') || 'None'}
          </div>
        </div>
      )}

      {hasIncidentLink ? (
        <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
          Linked to confirmed Incident Group <strong>{String(complaint.incidentGroupId || relationshipData?.incidentGroupId).slice(0, 8)}</strong>.
          Individual complaint records and closure checks remain independent.
        </p>
      ) : (
        <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          {relationshipData?.persistenceMode
            ? `Persistence: ${relationshipData.persistenceMode} (incident groups durable; DAG/transfer cache in-memory until V9).`
            : 'Multi-department linked subtask orchestration is not yet stored in PostgreSQL; no synthetic tasks are displayed.'}
        </p>
      )}
    </Card>
  );
}
