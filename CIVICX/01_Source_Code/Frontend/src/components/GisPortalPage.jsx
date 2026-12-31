import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { fetchDistrictTalukas, fetchGisSummary } from '../api/portalApi.js';
import { ROUTES } from '../navigation.js';

export default function GisPortalPage({ mode = 'landing', onNavigate }) {
  const [talukaData, setTalukaData] = useState({ district: 'Nanded', state: 'Maharashtra', boundaryPolygonStatus: '', talukas: [] });
  const [summary, setSummary] = useState({ byWard: [], byDepartment: [] });
  const [selectedTaluka, setSelectedTaluka] = useState(null);
  const [showMarkers, setShowMarkers] = useState(true);
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchDistrictTalukas({ signal: controller.signal }).then((d) => { if (d) setTalukaData(d); }).catch(() => {});
    fetchGisSummary({ signal: controller.signal }).then((s) => { if (s) setSummary(s); }).catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (mode === 'landing' || !mapContainerRef.current) return;
    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }
    const center = mode === 'city' ? [19.1383, 77.3210] : [19.15, 77.55];
    const zoom = mode === 'city' ? 13 : 9;
    const map = L.map(mapContainerRef.current).setView(center, zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);
    L.control.scale({ imperial: false }).addTo(map);
    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [mode]);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showMarkers) return;

    if (mode === 'district') {
      (talukaData.talukas || []).forEach((t) => {
        const marker = L.circleMarker([t.lat, t.lng], {
          radius: 7,
          color: '#0f2942',
          fillColor: '#0ea5e9',
          fillOpacity: 0.85,
          weight: 2
        }).bindPopup(`<strong>${t.name} Taluka HQ</strong><br/>Nanded District, Maharashtra`);
        marker.on('click', () => setSelectedTaluka(t));
        marker.addTo(group);
      });
    } else if (mode === 'city') {
      L.circleMarker([19.1383, 77.3210], {
        radius: 9,
        color: '#0f2942',
        fillColor: '#f59e0b',
        fillOpacity: 0.9,
        weight: 2
      })
        .bindPopup('<strong>Nanded Waghala City Municipal Corporation</strong><br/>City GIS Reference Center')
        .addTo(group);
    }
  }, [mode, showMarkers, talukaData]);

  const handleResetView = () => {
    if (!mapRef.current) return;
    mapRef.current.setView(mode === 'city' ? [19.1383, 77.3210] : [19.15, 77.55], mode === 'city' ? 13 : 9);
  };

  return (
    <section className="page-section" style={{ maxWidth: '1200px', margin: '0 auto', padding: '24px 16px' }}>
      <div className="page-breadcrumb" style={{ marginBottom: '16px' }}>
        <a href={ROUTES.HOME} className="back-home-link" onClick={(e) => onNavigate(e, ROUTES.HOME)}>← Back to Home</a>
      </div>
      <h2>Nanded Municipal &amp; District GIS Portal</h2>
      <p style={{ color: '#475569', marginBottom: '18px' }}>
        Aggregated, anonymized civic grievance intelligence for Nanded Waghala City and Nanded District (16 Talukas).
        Citizen PII and private residential coordinates are never exposed on public maps.
      </p>

      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
        <button type="button" className={mode === 'city' ? 'primary-btn' : 'auth-secondary-btn'} onClick={(e) => onNavigate(e, ROUTES.GIS_CITY)}>
          Nanded Waghala City GIS
        </button>
        <button type="button" className={mode === 'district' ? 'primary-btn' : 'auth-secondary-btn'} onClick={(e) => onNavigate(e, ROUTES.GIS_DISTRICT)}>
          Nanded District GIS (16 Talukas)
        </button>
      </div>

      {mode === 'landing' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
          <div className="review-panel">
            <h3>A. Nanded Waghala City GIS</h3>
            <p>Interactive municipal view with anonymized ward-wise and department-wise grievance distribution.</p>
            <button type="button" className="primary-btn" onClick={(e) => onNavigate(e, ROUTES.GIS_CITY)}>Open City GIS</button>
          </div>
          <div className="review-panel">
            <h3>B. Nanded District GIS</h3>
            <p>Interactive district view covering all 16 taluka headquarters of Nanded District, Maharashtra.</p>
            <button type="button" className="primary-btn" onClick={(e) => onNavigate(e, ROUTES.GIS_DISTRICT)}>Open District GIS</button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(260px, 1fr)', gap: '16px', alignItems: 'start' }}>
          <div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
              <button type="button" className="auth-secondary-btn" onClick={handleResetView}>Reset Map View</button>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 10px', border: '1px solid #cbd5e1', borderRadius: '6px' }}>
                <input type="checkbox" checked={showMarkers} onChange={(e) => setShowMarkers(e.target.checked)} />
                Show Reference Markers
              </label>
            </div>
            <div ref={mapContainerRef} style={{ height: '440px', width: '100%', borderRadius: '10px', border: '1px solid #cbd5e1' }} />
            <div className="field-hint" role="note" style={{ marginTop: '10px', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '8px' }}>
              Official MRSAC administrative polygon GeoJSON layers are pending external dataset import (`{talukaData.boundaryPolygonStatus || 'OFFICIAL_MRSAC_POLYGONS_PENDING'}`). Reference headquarters coordinates and ward aggregates are shown without fabricated polygons.
            </div>
          </div>

          <aside className="review-panel">
            <h3 style={{ marginTop: 0 }}>{mode === 'district' ? 'Taluka & District Info' : 'Ward Grievance Summary'}</h3>
            {selectedTaluka && mode === 'district' && (
              <div style={{ marginBottom: '12px', padding: '10px', background: '#f1f5f9', borderRadius: '6px' }}>
                <strong>{selectedTaluka.name} ({selectedTaluka.code})</strong>
                <div>Lat: {selectedTaluka.lat}, Lng: {selectedTaluka.lng}</div>
              </div>
            )}
            <h4>By Ward (Anonymized)</h4>
            <ul style={{ paddingLeft: '18px', maxHeight: '160px', overflowY: 'auto' }}>
              {(summary.byWard || []).map((w) => (
                <li key={w.ward_code}>{w.ward_name}: <strong>{w.grievance_count}</strong></li>
              ))}
            </ul>
            <h4>By Department</h4>
            <ul style={{ paddingLeft: '18px', maxHeight: '160px', overflowY: 'auto' }}>
              {(summary.byDepartment || []).map((d) => (
                <li key={d.department_code}>{d.department_name}: <strong>{d.grievance_count}</strong></li>
              ))}
            </ul>
          </aside>
        </div>
      )}
    </section>
  );
}
