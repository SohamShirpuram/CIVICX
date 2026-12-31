import React, { useEffect, useState } from 'react';
import { fetchPublicNotice, fetchPublicNotices, submitContactForm } from '../api/portalApi.js';
import { getApiErrorMessage } from '../api/citizenApi.js';
import { ROUTES } from '../navigation.js';

export function DepartmentsDirectoryPage({ departments = [], onNavigate, onSelectDepartment }) {
  return (
    <section className="page-section" style={{ maxWidth: '1160px', margin: '0 auto', padding: '24px 16px' }}>
      <div className="page-breadcrumb"><a href={ROUTES.HOME} className="back-home-link" onClick={(e) => onNavigate(e, ROUTES.HOME)}>← Back to Home</a></div>
      <h2>Municipal Departments Directory</h2>
      <p style={{ color: '#475569' }}>Live NWMC master department catalog loaded from the backend.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px', marginTop: '16px' }}>
        {departments.map((dept) => (
          <div key={dept.departmentCode} className="review-panel">
            <h3 style={{ marginTop: 0 }}>{dept.labels?.en || dept.departmentCode}</h3>
            <p style={{ fontSize: '0.85rem', color: '#64748b' }}>Code: {dept.departmentCode} • {(dept.subCategories || []).length} complaint categories</p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" className="auth-secondary-btn" onClick={(e) => onNavigate(e, `${ROUTES.DEPARTMENTS}/${dept.departmentCode}`)}>View Details</button>
              <button type="button" className="primary-btn" onClick={(e) => { onSelectDepartment?.(dept.departmentCode); onNavigate(e, ROUTES.REGISTER); }}>Submit Complaint</button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function DepartmentDetailPage({ departmentId, departments = [], onNavigate, onSelectDepartment }) {
  const dept = departments.find((d) => d.departmentCode === departmentId || d.departmentId === departmentId);
  if (!dept) {
    return (
      <section className="page-section" style={{ maxWidth: '900px', margin: '0 auto', padding: '24px 16px' }}>
        <h2>Department Not Found</h2>
        <button type="button" className="primary-btn" onClick={(e) => onNavigate(e, ROUTES.DEPARTMENTS)}>All Departments</button>
      </section>
    );
  }
  return (
    <section className="page-section" style={{ maxWidth: '960px', margin: '0 auto', padding: '24px 16px' }}>
      <div className="page-breadcrumb"><a href={ROUTES.DEPARTMENTS} className="back-home-link" onClick={(e) => onNavigate(e, ROUTES.DEPARTMENTS)}>← All Departments</a></div>
      <h2>{dept.labels?.en || dept.departmentCode}</h2>
      <p>Department Code: <code>{dept.departmentCode}</code></p>
      <h3>Supported Complaint Categories</h3>
      <ul>
        {(dept.subCategories || []).map((s) => (
          <li key={s.categoryId}>{s.labels?.en || s.subCategoryCode} — Severity: {s.defaultSeverity} {s.guestEligible ? '(Guest Eligible)' : '(Login Required)'}</li>
        ))}
      </ul>
      <button type="button" className="primary-btn" onClick={(e) => { onSelectDepartment?.(dept.departmentCode); onNavigate(e, ROUTES.REGISTER); }}>
        Submit Complaint to {dept.labels?.en || dept.departmentCode}
      </button>
    </section>
  );
}

export function NoticesPage({ noticeId = null, onNavigate }) {
  const [notices, setNotices] = useState([]);
  const [single, setSingle] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    if (noticeId) {
      fetchPublicNotice(noticeId, { signal: controller.signal }).then(setSingle).catch((e) => setError(getApiErrorMessage(e, 'Notice not found.')));
    } else {
      fetchPublicNotices({ signal: controller.signal }).then((d) => setNotices(Array.isArray(d) ? d : [])).catch((e) => setError(getApiErrorMessage(e, 'Unable to load notices.')));
    }
    return () => controller.abort();
  }, [noticeId]);

  if (noticeId) {
    return (
      <section className="page-section" style={{ maxWidth: '900px', margin: '0 auto', padding: '24px 16px' }}>
        <div className="page-breadcrumb"><a href={ROUTES.NOTICES} className="back-home-link" onClick={(e) => onNavigate(e, ROUTES.NOTICES)}>← All Notices</a></div>
        {error ? <p className="form-error-banner">{error}</p> : single ? (
          <div className="review-panel">
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0369a1' }}>{single.category} • {single.priority}</span>
            <h2>{single.title_en}</h2>
            <p>{single.description_en}</p>
            <p style={{ color: '#475569' }}>{single.description_mr}</p>
            <p style={{ color: '#475569' }}>{single.description_hi}</p>
            {single.source_url && <a href={single.source_url} target="_blank" rel="noreferrer">Official Reference Link ↗</a>}
          </div>
        ) : <p>Loading notice...</p>}
      </section>
    );
  }

  return (
    <section className="page-section" style={{ maxWidth: '1000px', margin: '0 auto', padding: '24px 16px' }}>
      <div className="page-breadcrumb"><a href={ROUTES.HOME} className="back-home-link" onClick={(e) => onNavigate(e, ROUTES.HOME)}>← Back to Home</a></div>
      <h2>Public Notices &amp; Circulars</h2>
      {error && <p className="form-error-banner">{error}</p>}
      <div style={{ display: 'grid', gap: '14px', marginTop: '16px' }}>
        {notices.map((n) => (
          <div key={n.id} className="review-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <strong>{n.title_en}</strong>
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>{n.published_at ? String(n.published_at).slice(0, 10) : ''} • {n.category}</span>
            </div>
            <p style={{ margin: '8px 0' }}>{n.description_en}</p>
            <button type="button" className="auth-secondary-btn" onClick={(e) => onNavigate(e, `${ROUTES.NOTICES}/${n.id}`)}>Read Notice</button>
          </div>
        ))}
      </div>
    </section>
  );
}

export function ContactUsPage({ onNavigate }) {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [status, setStatus] = useState({ state: 'idle', msg: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ state: 'loading', msg: '' });
    try {
      const res = await submitContactForm(form);
      setForm({ name: '', email: '', subject: '', message: '' });
      setStatus({ state: 'success', msg: `Message received (Reference ID: ${res?.id || 'recorded'}).` });
    } catch (err) {
      setStatus({ state: 'error', msg: getApiErrorMessage(err, 'Failed to submit message.') });
    }
  };

  return (
    <section className="page-section" style={{ maxWidth: '1040px', margin: '0 auto', padding: '24px 16px' }}>
      <div className="page-breadcrumb"><a href={ROUTES.HOME} className="back-home-link" onClick={(e) => onNavigate(e, ROUTES.HOME)}>← Back to Home</a></div>
      <h2>Contact Nanded Waghala Municipal Portal &amp; JANA SEVA Support</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '18px', marginTop: '16px' }}>
        <div className="review-panel">
          <h3>Official NWCMC Reference Channels</h3>
          <p><strong>Address:</strong> Nanded Waghala City Municipal Corporation, Nanded, Maharashtra</p>
          <p><strong>Telephone:</strong> <a href="tel:02462234577">02462-234577</a> / <a href="tel:02462234710">02462-234710</a></p>
          <p><strong>Email:</strong> <a href="mailto:info@nwcmc.gov.in">info@nwcmc.gov.in</a></p>
          <p><strong>Fax:</strong> 02462-232071 • <strong>WhatsApp:</strong> 7888280000</p>
          <p><strong>Working Hours:</strong> 09:00–17:30 (Monday to Friday)</p>
          <p><a href="https://nwcmc.gov.in/" target="_blank" rel="noreferrer">Official NWCMC Website ↗</a></p>
          <small style={{ color: '#64748b' }}>Note: Submitting the JANA SEVA portal form below logs a project support inquiry in the JANA SEVA database and does not automatically transmit to external NWCMC mail servers.</small>
        </div>
        <form className="review-panel" onSubmit={handleSubmit}>
          <h3>Portal Support Form</h3>
          <div className="form-group"><label htmlFor="c-name">Full Name</label><input id="c-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="form-group"><label htmlFor="c-email">Email</label><input id="c-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="form-group"><label htmlFor="c-subj">Subject</label><input id="c-subj" required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></div>
          <div className="form-group"><label htmlFor="c-msg">Message</label><textarea id="c-msg" rows="4" required value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></div>
          {status.state === 'error' && <p className="form-error-banner">{status.msg}</p>}
          {status.state === 'success' && <p className="registration-note">{status.msg}</p>}
          <button type="submit" className="primary-btn" disabled={status.state === 'loading'}>{status.state === 'loading' ? 'Sending...' : 'Submit Inquiry'}</button>
        </form>
      </div>
    </section>
  );
}

export function StaticInfoPage({ title, subtitle, items = [], links = [], onNavigate }) {
  return (
    <section className="page-section" style={{ maxWidth: '960px', margin: '0 auto', padding: '24px 16px' }}>
      <div className="page-breadcrumb"><a href={ROUTES.HOME} className="back-home-link" onClick={(e) => onNavigate(e, ROUTES.HOME)}>← Back to Home</a></div>
      <h2>{title}</h2>
      <p style={{ color: '#475569' }}>{subtitle}</p>
      <div style={{ display: 'grid', gap: '12px', marginTop: '16px' }}>
        {items.map((it) => (
          <div key={it.heading} className="review-panel">
            <h3 style={{ marginTop: 0 }}>{it.heading}</h3>
            <p style={{ marginBottom: 0 }}>{it.body}</p>
          </div>
        ))}
      </div>
      {links.length > 0 && (
        <div style={{ marginTop: '18px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          {links.map((lk) => (
            <a key={lk.href} href={lk.href} target="_blank" rel="noreferrer" className="auth-secondary-btn">{lk.label} ↗</a>
          ))}
        </div>
      )}
    </section>
  );
}
