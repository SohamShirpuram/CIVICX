import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  Button,
  Card,
  CardHeader,
  Input,
  PageHeader,
  Select,
} from '../../../components/ui/index.js';
import {
  buildHotspotQueryParams,
  buildQueueDrillDownTarget,
  formatHotspotRiskLabel,
  hasVerifiedCoordinates,
  HOTSPOT_DATE_WINDOWS,
  HOTSPOT_SEVERITY_OPTIONS,
  HOTSPOT_STATUS_OPTIONS,
  normalizeHotspotsResponse,
} from '../utils/hotspotHelpers.js';
import RecurrenceInsightsPanel from '../components/RecurrenceInsightsPanel.jsx';

const PRIORITY_COLORS = {
  Critical: '#C0392B',
  High: '#E8740C',
  Medium: '#1D5B9E',
  Low: '#64748B',
};

function ComplaintMap({ complaints }) {
  const containerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return undefined;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '© OpenStreetMap contributors',
          },
        },
        layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
      },
      center: [77.32, 19.16],
      zoom: 11,
    });

    map.addControl(new maplibregl.NavigationControl(), 'top-right');

    map.on('load', () => {
      const geoComplaints = complaints.filter(hasVerifiedCoordinates);
      map.addSource('complaints', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: geoComplaints.map((complaint) => ({
            type: 'Feature',
            geometry: {
              type: 'Point',
              coordinates: [complaint.coordinates.lng, complaint.coordinates.lat],
            },
            properties: {
              id: complaint.id,
              title: complaint.title,
              priority: complaint.priority,
              status: complaint.status,
            },
          })),
        },
        cluster: true,
        clusterRadius: 50,
        clusterMaxZoom: 14,
      });

      map.addLayer({
        id: 'complaint-clusters',
        type: 'circle',
        source: 'complaints',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': '#14325C',
          'circle-radius': ['step', ['get', 'point_count'], 18, 5, 22, 10, 26],
          'circle-stroke-width': 3,
          'circle-stroke-color': '#FFFFFF',
        },
      });

      map.addLayer({
        id: 'complaint-cluster-count',
        type: 'symbol',
        source: 'complaints',
        filter: ['has', 'point_count'],
        layout: {
          'text-field': ['get', 'point_count_abbreviated'],
          'text-size': 12,
        },
        paint: { 'text-color': '#FFFFFF' },
      });

      map.addLayer({
        id: 'complaint-points',
        type: 'circle',
        source: 'complaints',
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': [
            'match',
            ['get', 'priority'],
            'Critical', PRIORITY_COLORS.Critical,
            'High', PRIORITY_COLORS.High,
            'Medium', PRIORITY_COLORS.Medium,
            PRIORITY_COLORS.Low,
          ],
          'circle-radius': 9,
          'circle-stroke-width': 3,
          'circle-stroke-color': '#FFFFFF',
        },
      });

      map.on('click', 'complaint-clusters', (event) => {
        const features = map.queryRenderedFeatures(event.point, {
          layers: ['complaint-clusters'],
        });
        const clusterId = features[0]?.properties.cluster_id;
        if (clusterId === undefined) return;
        map.getSource('complaints').getClusterExpansionZoom(clusterId, (error, zoom) => {
          if (error) return;
          map.easeTo({ center: features[0].geometry.coordinates, zoom });
        });
      });

      // Use safe DOM nodes (never setHTML) to prevent stored XSS from citizen complaint text.
      map.on('click', 'complaint-points', (event) => {
        const feature = event.features?.[0];
        if (!feature) return;
        const p = feature.properties;
        const box = document.createElement('div');
        const idEl = document.createElement('strong');
        idEl.textContent = String(p.id || '');
        const titleEl = document.createElement('div');
        titleEl.textContent = String(p.title || '');
        const metaEl = document.createElement('small');
        metaEl.textContent = `${p.priority || ''} • ${p.status || ''}`;
        box.append(idEl, titleEl, metaEl);
        new maplibregl.Popup({ offset: 12 })
          .setLngLat(feature.geometry.coordinates)
          .setDOMContent(box)
          .addTo(map);
      });
    });

    return () => map.remove();
  }, [complaints]);

  return <div ref={containerRef} className="complaint-map" aria-label="Complaint location map" />;
}

export default function MapPage({
  complaints = [],
  departments = [],
  officer = null,
  onFetchHotspots = null,
  onFetchRecurrence = null,
  onFetchPatternComplaints = null,
  onSubmitRecurrenceReview = null,
  onOpenComplaint,
  onDrillDownToQueue = null,
}) {
  const isAdmin = officer?.role === 'ROLE_ADMIN';
  const [filters, setFilters] = useState({
    windowDays: '30',
    departmentCode: 'All',
    categoryCode: '',
    status: 'All',
    severity: 'All',
    wardNumber: 'All',
    taluka: '',
  });
  const [hotspotState, setHotspotState] = useState({
    status: onFetchHotspots ? 'loading' : 'idle',
    data: normalizeHotspotsResponse(null),
    error: '',
  });
  const [reloadTick, setReloadTick] = useState(0);

  const loadHotspots = useCallback(async (signal) => {
    if (typeof onFetchHotspots !== 'function') return;
    setHotspotState((prev) => ({ ...prev, status: 'loading', error: '' }));
    try {
      const params = buildHotspotQueryParams({
        ...filters,
        departmentCode: isAdmin ? filters.departmentCode : 'All',
      });
      const raw = await onFetchHotspots(params, { signal });
      if (signal?.aborted) return;
      setHotspotState({
        status: 'ready',
        data: normalizeHotspotsResponse(raw),
        error: '',
      });
    } catch (err) {
      if (signal?.aborted || err?.kind === 'cancelled') return;
      setHotspotState((prev) => ({
        ...prev,
        status: 'error',
        error: err?.message || 'Unable to load geographic hotspot aggregates.',
      }));
    }
  }, [filters, isAdmin, onFetchHotspots]);

  useEffect(() => {
    if (typeof onFetchHotspots !== 'function') return undefined;
    const controller = new AbortController();
    loadHotspots(controller.signal);
    return () => controller.abort();
  }, [loadHotspots, reloadTick, onFetchHotspots]);

  const deptOptions = useMemo(
    () => (departments.length > 0 ? departments : [...new Set(complaints.map((c) => c.department))]),
    [departments, complaints]
  );

  const filteredComplaints = useMemo(
    () =>
      complaints.filter((c) => {
        if (filters.wardNumber !== 'All' && String(c.wardNumber) !== String(filters.wardNumber)) return false;
        if (isAdmin && filters.departmentCode !== 'All' && c.department !== filters.departmentCode) return false;
        if (filters.status !== 'All' && c.rawStatus && c.rawStatus !== filters.status) return false;
        return true;
      }),
    [complaints, filters, isAdmin]
  );

  const geocodedCount = filteredComplaints.filter(hasVerifiedCoordinates).length;
  const hotspotData = hotspotState.data;
  const wardOptions = Array.from({ length: 20 }, (_, i) => i + 1);

  const handleResetFilters = () => {
    setFilters({
      windowDays: '30',
      departmentCode: 'All',
      categoryCode: '',
      status: 'All',
      severity: 'All',
      wardNumber: 'All',
      taluka: '',
    });
  };

  return (
    <div className="hotspots-page">
      <PageHeader
        title="Geographic Hotspots & Map"
        description="Privacy-safe ward and taluka geographic summaries (K=3 aggregation; no fabricated coordinates or polygons)"
      />

      <Card className="hotspot-filter-card" aria-label="Geographic hotspot filters">
        <div className="hotspot-filter-grid">
          <Select
            className="officer-select"
            aria-label="Date window"
            value={filters.windowDays}
            onChange={(e) => setFilters((prev) => ({ ...prev, windowDays: e.target.value }))}
          >
            {HOTSPOT_DATE_WINDOWS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </Select>

          {isAdmin && (
            <Select
              className="officer-select"
              aria-label="Filter by department"
              value={filters.departmentCode}
              onChange={(e) => setFilters((prev) => ({ ...prev, departmentCode: e.target.value }))}
            >
              <option value="All">All Departments</option>
              {deptOptions.map((dept) => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </Select>
          )}

          <Select
            className="officer-select"
            aria-label="Filter by ward"
            value={filters.wardNumber}
            onChange={(e) => setFilters((prev) => ({ ...prev, wardNumber: e.target.value }))}
          >
            <option value="All">All Wards (1–20)</option>
            {wardOptions.map((w) => (
              <option key={w} value={String(w)}>Ward {w}</option>
            ))}
          </Select>

          <Select
            className="officer-select"
            aria-label="Filter by status"
            value={filters.status}
            onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}
          >
            <option value="All">All Statuses</option>
            {HOTSPOT_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </Select>

          <Select
            className="officer-select"
            aria-label="Filter by severity"
            value={filters.severity}
            onChange={(e) => setFilters((prev) => ({ ...prev, severity: e.target.value }))}
          >
            <option value="All">All Severities</option>
            {HOTSPOT_SEVERITY_OPTIONS.map((sv) => (
              <option key={sv} value={sv}>{sv}</option>
            ))}
          </Select>

          <Input
            type="text"
            aria-label="Filter by taluka"
            placeholder="Taluka (e.g. Nanded)"
            value={filters.taluka}
            onChange={(e) => setFilters((prev) => ({ ...prev, taluka: e.target.value }))}
          />

          <Input
            type="text"
            aria-label="Filter by category code"
            placeholder="Category ID (e.g. C018)"
            value={filters.categoryCode}
            onChange={(e) => setFilters((prev) => ({ ...prev, categoryCode: e.target.value }))}
          />

          <div className="hotspot-filter-actions">
            <Button type="button" variant="outline" onClick={handleResetFilters}>
              Reset
            </Button>
            <Button type="button" onClick={() => setReloadTick((n) => n + 1)}>
              Refresh
            </Button>
          </div>
        </div>
      </Card>

      <div className="hotspot-privacy-banner" role="status">
        <strong>Privacy &amp; Map Accuracy Notice:</strong> Ward and taluka counts are aggregated geographic summaries
        (sensitive/misconduct cases excluded; buckets smaller than <strong>K={hotspotData.privacy.kThreshold}</strong> are suppressed).
        {geocodedCount === 0 && (
          <span> Official ward GeoJSON boundaries and street-level GPS coordinates are not stored by the backend — no fabricated pins or polygons are rendered.</span>
        )}
      </div>

      {hotspotState.status === 'error' && (
        <Card className="hotspot-error-card" role="alert">
          <div className="hotspot-error-row">
            <span>{hotspotState.error}</span>
            <Button type="button" variant="outline" onClick={() => setReloadTick((n) => n + 1)}>
              Retry
            </Button>
          </div>
        </Card>
      )}

      <div className="hotspot-kpi-strip" aria-label="Hotspot aggregate totals">
        <Card className="hotspot-kpi-card">
          <span className="hotspot-kpi-label">Published Cases (≥ K={hotspotData.privacy.kThreshold})</span>
          <strong className="hotspot-kpi-value">{hotspotData.totals.publishedComplaints}</strong>
        </Card>
        <Card className="hotspot-kpi-card">
          <span className="hotspot-kpi-label">Open Complaints</span>
          <strong className="hotspot-kpi-value">{hotspotData.totals.openComplaints}</strong>
        </Card>
        <Card className="hotspot-kpi-card">
          <span className="hotspot-kpi-label">SLA At Risk</span>
          <strong className="hotspot-kpi-value is-risk">{hotspotData.totals.slaAtRiskComplaints}</strong>
        </Card>
        <Card className="hotspot-kpi-card">
          <span className="hotspot-kpi-label">Suppressed Buckets (&lt; K={hotspotData.privacy.kThreshold})</span>
          <strong className="hotspot-kpi-value">{hotspotData.privacy.suppressedBucketCount}</strong>
        </Card>
      </div>

      <div className="hotspot-panels-grid">
        <Card aria-label="Ranked geographic hotspots">
          <CardHeader
            title="Ranked Geographic Hotspots"
            description="Ordered by SLA-at-risk, open volume, and total published count"
          />
          {hotspotState.status === 'loading' && (
            <p className="hotspot-muted">Loading hotspot aggregates…</p>
          )}
          {hotspotState.status !== 'loading' && hotspotData.rankedHotspots.length === 0 && (
            <p className="hotspot-muted">
              No ward/taluka buckets meet the privacy threshold (K={hotspotData.privacy.kThreshold}) for the selected filters.
            </p>
          )}
          {hotspotData.rankedHotspots.length > 0 && (
            <div className="hotspot-ranked-list">
              {hotspotData.rankedHotspots.map((row, idx) => (
                <div key={`${row.wardNumber ?? 'u'}-${row.taluka}`} className={`hotspot-ranked-row is-${row.riskLevel}`}>
                  <div className="hotspot-ranked-main">
                    <span className="hotspot-rank-num">#{idx + 1}</span>
                    <div>
                      <strong>{row.wardLabel} · {row.taluka}</strong>
                      <div className="hotspot-meta">
                        <span>{row.total} total</span>
                        <span>{row.open} open</span>
                        <span>{row.slaAtRisk} SLA risk</span>
                        <span>{row.resolved} resolved</span>
                      </div>
                    </div>
                  </div>
                  <div className="hotspot-ranked-actions">
                    <span className={`hotspot-risk-badge is-${row.riskLevel}`}>
                      {formatHotspotRiskLabel(row.riskLevel)}
                    </span>
                    {typeof onDrillDownToQueue === 'function' && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onDrillDownToQueue(buildQueueDrillDownTarget(row))}
                      >
                        View in Queue
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card aria-label="Ward and taluka hotspot matrix">
          <CardHeader
            title="Ward / Taluka Summary Matrix"
            description="Published aggregate density cells (no PII or street addresses)"
          />
          {hotspotData.wardTalukaMatrix.length === 0 ? (
            <p className="hotspot-muted">No published matrix cells for the selected date window.</p>
          ) : (
            <div className="heatmap-grid">
              {hotspotData.wardTalukaMatrix.map((cell) => (
                <div key={`${cell.wardNumber ?? 'u'}-${cell.taluka}`} className={`heatmap-cell heatmap-${cell.riskLevel}`}>
                  <strong style={{ fontSize: '0.88rem' }}>{cell.wardLabel}</strong>
                  <small style={{ color: 'var(--text-muted)' }}>{cell.taluka}</small>
                  <span style={{ fontSize: '1.15rem', fontWeight: 700 }}>{cell.total} cases</span>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700 }}>
                    {cell.open} open · {cell.slaAtRisk} SLA risk
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="map-page-grid" style={{ marginTop: 20 }}>
        <Card padding={false} className="map-panel" aria-label="Complaint map">
          <ComplaintMap complaints={filteredComplaints} />
        </Card>
        <Card className="map-results" aria-label="Filtered complaint locations">
          <CardHeader
            title="Authorized Complaints"
            action={<span className="gov-badge badge-submitted">{filteredComplaints.length} total</span>}
          />
          <div className="map-result-list">
            {filteredComplaints.length === 0 && (
              <p className="hotspot-muted">No complaints match the current filter.</p>
            )}
            {filteredComplaints.map((c) => (
              <button
                type="button"
                key={c.id}
                className="map-result-item"
                onClick={() => onOpenComplaint(c.id)}
              >
                <span>
                  <strong>{c.id}</strong>
                  <small>{c.location}</small>
                </span>
                <span
                  className="map-priority-dot"
                  style={{ background: PRIORITY_COLORS[c.priority] }}
                  aria-label={`${c.priority} priority`}
                />
              </button>
            ))}
          </div>
        </Card>
      </div>

      <RecurrenceInsightsPanel
        isAdmin={isAdmin}
        departments={deptOptions}
        onFetchRecurrence={onFetchRecurrence}
        onFetchPatternComplaints={onFetchPatternComplaints}
        onSubmitReview={onSubmitRecurrenceReview}
        onOpenComplaint={onOpenComplaint}
        defaultWindowDays={filters.windowDays}
        externalFilters={{
          departmentCode: filters.departmentCode,
          categoryCode: filters.categoryCode,
          wardNumber: filters.wardNumber,
          taluka: filters.taluka,
        }}
      />
    </div>
  );
}
