import React, { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  Card,
  CardHeader,
  PageHeader,
  Select,
} from '../../../components/ui/index.js';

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
      const geoComplaints = complaints.filter(
        (c) => c.coordinates && typeof c.coordinates.lng === 'number' && typeof c.coordinates.lat === 'number'
      );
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

export default function MapPage({ complaints, departments = [], onOpenComplaint }) {
  const [wardFilter, setWardFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('All');

  const wards = useMemo(
    () => [...new Set(complaints.map((c) => c.citizenWard))],
    [complaints]
  );

  const deptOptions = useMemo(
    () => (departments.length > 0 ? departments : [...new Set(complaints.map((c) => c.department))]),
    [departments, complaints]
  );

  const filtered = useMemo(
    () =>
      complaints.filter((c) => {
        if (wardFilter !== 'All' && c.citizenWard !== wardFilter) return false;
        if (departmentFilter !== 'All' && c.department !== departmentFilter) return false;
        return true;
      }),
    [complaints, wardFilter, departmentFilter]
  );

  const geocodedCount = filtered.filter(
    (c) => c.coordinates && typeof c.coordinates.lng === 'number' && typeof c.coordinates.lat === 'number'
  ).length;

  return (
    <div>
      <PageHeader
        title="Complaint Map"
        description="Nanded Municipal area view (markers display only when verified GPS coordinates exist)"
      />

      <Card padding={false} className="map-filter-card">
        <Select
          className="officer-select"
          aria-label="Filter by ward"
          value={wardFilter}
          onChange={(event) => setWardFilter(event.target.value)}
        >
          <option value="All">All Wards</option>
          {wards.map((ward) => (
            <option key={ward} value={ward}>{ward}</option>
          ))}
        </Select>
        <Select
          className="officer-select"
          aria-label="Filter by department"
          value={departmentFilter}
          onChange={(event) => setDepartmentFilter(event.target.value)}
        >
          <option value="All">All Departments</option>
          {deptOptions.map((dept) => (
            <option key={dept} value={dept}>{dept}</option>
          ))}
        </Select>
      </Card>

      {geocodedCount === 0 && (
        <div
          role="status"
          style={{
            padding: '10px 14px',
            marginBottom: 14,
            borderRadius: 8,
            background: 'var(--gov-blue-soft)',
            color: 'var(--gov-navy)',
            fontSize: '0.88rem',
          }}
        >
          Geocoded GPS coordinates and ward GeoJSON boundaries are not yet stored by the backend — no fabricated map markers are shown.
        </div>
      )}

      <div className="map-page-grid">
        <Card padding={false} className="map-panel" aria-label="Complaint map">
          <ComplaintMap complaints={filtered} />
        </Card>
        <Card className="map-results" aria-label="Filtered complaint locations">
          <CardHeader
            title="Authorized Complaints"
            action={<span className="gov-badge badge-submitted">{filtered.length} total</span>}
          />
          <div className="map-result-list">
            {filtered.length === 0 && (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                No complaints match the current filter.
              </p>
            )}
            {filtered.map((c) => (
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
    </div>
  );
}
