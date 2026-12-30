import React, { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';

export const NANDED_DEFAULT_CENTER = {
  lat: 19.16023,
  lng: 77.31497
};
export const DEFAULT_MAP_ZOOM = 13;
export const SELECTED_MAP_ZOOM = 16;
export const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';

export function formatCoordinate(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '';
  return value.toFixed(6);
}

function roundCoord(value) {
  return Number(value.toFixed(6));
}

function createPinIcon(L) {
  return L.divIcon({
    className: 'map-custom-pin',
    html: '<span class="map-pin-marker" aria-hidden="true"></span>',
    iconSize: [28, 36],
    iconAnchor: [14, 34]
  });
}

/**
 * Frontend-only Leaflet map location picker supporting zoom, pan, click-to-pin,
 * optional browser geolocation with lower-accuracy fallback, and explicit citizen confirmation.
 */
export default function MapLocationPicker({
  labels,
  latitude,
  longitude,
  locationConfirmed,
  onSelectCoordinates,
  onConfirmLocation,
  onClearLocation
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const leafletRef = useRef(null);
  const isMountedRef = useRef(true);
  const onSelectRef = useRef(onSelectCoordinates);
  onSelectRef.current = onSelectCoordinates;

  const [geoErrorKey, setGeoErrorKey] = useState('');
  const [tileError, setTileError] = useState(false);
  const [isLocating, setIsLocating] = useState(false);

  const hasCoordinates =
    typeof latitude === 'number' &&
    Number.isFinite(latitude) &&
    typeof longitude === 'number' &&
    Number.isFinite(longitude);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let isActive = true;
    let rafId = null;
    let resizeObserver = null;
    let tileLayer = null;

    const handleTileError = () => {
      if (isActive) setTileError(true);
    };

    const handleTileLoad = () => {
      if (isActive) setTileError(false);
    };

    async function initMap() {
      if (!mapContainerRef.current || mapInstanceRef.current) return;
      const leafletModule = await import('leaflet');
      const L = leafletModule.default || leafletModule;
      if (!isActive || !mapContainerRef.current) return;

      leafletRef.current = L;

      const startCenter = hasCoordinates
        ? [latitude, longitude]
        : [NANDED_DEFAULT_CENTER.lat, NANDED_DEFAULT_CENTER.lng];
      const startZoom = hasCoordinates ? SELECTED_MAP_ZOOM : DEFAULT_MAP_ZOOM;

      const map = L.map(mapContainerRef.current, {
        center: startCenter,
        zoom: startZoom,
        zoomControl: true
      });

      tileLayer = L.tileLayer(OSM_TILE_URL, {
        attribution: OSM_ATTRIBUTION,
        maxZoom: 19
      });
      tileLayer.on('tileerror', handleTileError);
      tileLayer.on('tileload', handleTileLoad);
      tileLayer.addTo(map);

      map.on('click', (event) => {
        const nextLat = roundCoord(event.latlng.lat);
        const nextLng = roundCoord(event.latlng.lng);
        setGeoErrorKey('');
        onSelectRef.current(nextLat, nextLng);
      });

      mapInstanceRef.current = map;

      if (hasCoordinates) {
        const marker = L.marker([latitude, longitude], {
          icon: createPinIcon(L),
          draggable: true
        }).addTo(map);
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          setGeoErrorKey('');
          onSelectRef.current(roundCoord(pos.lat), roundCoord(pos.lng));
        });
        markerRef.current = marker;
      }

      map.whenReady(() => {
        if (isActive) {
          map.invalidateSize({ animate: false });
        }
      });

      if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        rafId = window.requestAnimationFrame(() => {
          if (isActive && mapInstanceRef.current) {
            mapInstanceRef.current.invalidateSize({ animate: false });
          }
        });
      }

      if (typeof ResizeObserver !== 'undefined' && mapContainerRef.current) {
        resizeObserver = new ResizeObserver(() => {
          if (isActive && mapInstanceRef.current) {
            mapInstanceRef.current.invalidateSize({ animate: false });
          }
        });
        resizeObserver.observe(mapContainerRef.current);
      }
    }

    initMap();

    return () => {
      isActive = false;
      if (rafId !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafId);
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      if (tileLayer) {
        tileLayer.off('tileerror', handleTileError);
        tileLayer.off('tileload', handleTileLoad);
        tileLayer = null;
      }
      if (markerRef.current) {
        markerRef.current.off();
        markerRef.current.remove();
        markerRef.current = null;
      }
      if (mapInstanceRef.current) {
        mapInstanceRef.current.off();
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;

    if (!hasCoordinates) {
      if (markerRef.current) {
        markerRef.current.off();
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    if (markerRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
    } else {
      const marker = L.marker([latitude, longitude], {
        icon: createPinIcon(L),
        draggable: true
      }).addTo(map);
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        setGeoErrorKey('');
        onSelectRef.current(roundCoord(pos.lat), roundCoord(pos.lng));
      });
      markerRef.current = marker;
    }
  }, [hasCoordinates, latitude, longitude]);

  const applyGeolocationSuccess = (position) => {
    if (!isMountedRef.current) return;
    setIsLocating(false);
    const nextLat = roundCoord(position.coords.latitude);
    const nextLng = roundCoord(position.coords.longitude);
    onSelectRef.current(nextLat, nextLng);

    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([nextLat, nextLng], SELECTED_MAP_ZOOM, {
        animate: true
      });
    }
  };

  const applyGeolocationFailure = (error) => {
    if (!isMountedRef.current) return;
    setIsLocating(false);
    if (error?.code === 1) {
      setGeoErrorKey('permissionDenied');
    } else if (error?.code === 3) {
      setGeoErrorKey('timeout');
    } else {
      setGeoErrorKey('unavailable');
    }
  };

  const handleUseCurrentLocation = () => {
    setGeoErrorKey('');

    if (
      typeof navigator === 'undefined' ||
      !navigator.geolocation ||
      typeof navigator.geolocation.getCurrentPosition !== 'function'
    ) {
      setGeoErrorKey('unsupported');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      applyGeolocationSuccess,
      (error) => {
        if (!isMountedRef.current) return;
        if (error?.code === 1) {
          applyGeolocationFailure(error);
          return;
        }

        // Fall back to coarse/network geolocation when high-accuracy GPS times out or is unavailable.
        navigator.geolocation.getCurrentPosition(
          applyGeolocationSuccess,
          applyGeolocationFailure,
          {
            enableHighAccuracy: false,
            timeout: 10000,
            maximumAge: 300000
          }
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 6000,
        maximumAge: 60000
      }
    );
  };

  const handleResetView = () => {
    setGeoErrorKey('');
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView(
        [NANDED_DEFAULT_CENTER.lat, NANDED_DEFAULT_CENTER.lng],
        DEFAULT_MAP_ZOOM,
        { animate: true }
      );
    }
  };

  return (
    <div className="form-group map-picker-group">
      <div className="map-picker-header">
        <span className="map-picker-title">{labels.title}</span>
        <span className="photo-count-badge">
          {hasCoordinates
            ? locationConfirmed
              ? labels.confirmedBadge
              : labels.unconfirmedBadge
            : labels.optionalBadge}
        </span>
      </div>

      <p className="field-hint">{labels.instructions}</p>

      <div className="map-toolbar">
        <button
          type="button"
          className="map-geo-btn"
          disabled={isLocating}
          onClick={handleUseCurrentLocation}
        >
          {isLocating ? labels.locatingButton : labels.useCurrentLocationButton}
        </button>

        <button
          type="button"
          className="map-reset-btn"
          onClick={handleResetView}
        >
          {labels.resetViewButton}
        </button>
      </div>

      {geoErrorKey && (
        <p className="form-error-banner" role="alert">
          {labels.geoErrors[geoErrorKey]}
        </p>
      )}

      {tileError && (
        <p className="form-error-banner" role="alert">
          {labels.tileError}
        </p>
      )}

      <div
        ref={mapContainerRef}
        className="map-canvas"
        role="region"
        aria-label={labels.mapAriaLabel}
      />

      {hasCoordinates ? (
        <div
          className={`map-confirmation-box${locationConfirmed ? ' confirmed' : ' pending'}`}
        >
          <div className="map-coords-row">
            <p>
              <strong>{labels.latitudeLabel}</strong> {formatCoordinate(latitude)}
            </p>
            <p>
              <strong>{labels.longitudeLabel}</strong> {formatCoordinate(longitude)}
            </p>
          </div>

          <p className="map-confirm-status">
            {locationConfirmed
              ? labels.confirmedMessage
              : labels.confirmPromptMessage}
          </p>

          <div className="map-confirm-actions">
            <button
              type="button"
              className="map-confirm-btn"
              disabled={locationConfirmed}
              onClick={onConfirmLocation}
            >
              {locationConfirmed
                ? labels.locationConfirmedButton
                : labels.confirmLocationButton}
            </button>

            <button
              type="button"
              className="map-clear-btn"
              onClick={() => {
                setGeoErrorKey('');
                onClearLocation();
              }}
            >
              {labels.clearPinButton}
            </button>
          </div>
        </div>
      ) : (
        <p className="map-empty-note">{labels.noPinNote}</p>
      )}

      <small className="field-hint">{labels.tileNotice}</small>
    </div>
  );
}
