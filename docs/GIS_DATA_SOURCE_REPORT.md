# GIS Data Source & Privacy Report

## 1. Sources & Licenses
- **Basemap Tiles**: OpenStreetMap (`https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`, ODbL) rendered via Leaflet (`leaflet` 1.9.4).
- **Nanded District Talukas**: 16 taluka headquarters (`Nanded`, `Ardhapur`, `Mudkhed`, `Bhokar`, `Umri`, `Dharmabad`, `Biloli`, `Naigaon (Khairgaon)`, `Deglur`, `Mukhed`, `Kandhar`, `Loha`, `Hadgaon`, `Himayatnagar`, `Kinwat`, `Mahur`) served via `GET /api/v1/portal/gis/talukas`.
- **Boundary Accuracy & Missing Official Datasets**: `boundaryPolygonStatus` is explicitly reported as `OFFICIAL_MRSAC_POLYGONS_PENDING`. Approximate polygons are **not** fabricated; official MRSAC/Survey of India GeoJSON/shapefiles are required before enabling polygon boundaries.

## 2. Database & PostGIS Compatibility
- `V22__municipal_portal_content.sql` adds additive `latitude`, `longitude`, and `taluka` columns to `foundation.grievances` while preserving `pgvector` (`V18`) on PostgreSQL 17/18.7 without requiring PostGIS extensions on Render Free.

## 3. Privacy Protections
- `GET /api/v1/portal/gis/summary` returns **only** aggregated ward and department grievance counts (`byWard`, `byDepartment`). Citizen names, emails, phone numbers, identity documents, and private residential coordinates are never exposed on public GIS endpoints.
