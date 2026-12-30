-- Idempotent demonstration municipal master data for Nanded-Waghala Municipal Corporation (NWMC).
-- Preserves all existing production records; uses deterministic UUIDs and ON CONFLICT DO NOTHING.
SET LOCAL search_path = pg_catalog, foundation;

INSERT INTO foundation.municipalities (id, code, name)
VALUES ('10000000-0000-4000-8000-000000000001', 'NWMC', 'Nanded-Waghala Municipal Corporation (Demo)')
ON CONFLICT (code) DO NOTHING;

INSERT INTO foundation.departments (id, municipality_id, code, name)
VALUES
    ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'WATER_SUPPLY', 'Water Supply'),
    ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'SANITATION_SWM', 'Sanitation and Solid Waste Management'),
    ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'ROADS_PWD', 'Roads and Public Works'),
    ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 'DRAINAGE_SEWERAGE', 'Drainage and Sewerage'),
    ('20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', 'STREET_LIGHTING', 'Street Lighting'),
    ('20000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001', 'PUBLIC_HEALTH', 'Public Health'),
    ('20000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000001', 'PARKS_GARDENS', 'Parks and Gardens'),
    ('20000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000001', 'ENCROACHMENT', 'Encroachment Management'),
    ('20000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000001', 'PROPERTY_TAX', 'Municipal Property and Tax'),
    ('20000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000001', 'GENERAL_ADMIN', 'General Administration')
ON CONFLICT (code) DO NOTHING;

INSERT INTO foundation.wards (id, municipality_id, code, name)
VALUES
    ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'WARD_01', 'Ward 01 - Demonstration Zone 1'),
    ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'WARD_02', 'Ward 02 - Demonstration Zone 2'),
    ('30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'WARD_03', 'Ward 03 - Demonstration Zone 3'),
    ('30000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 'WARD_04', 'Ward 04 - Demonstration Zone 4'),
    ('30000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', 'WARD_05', 'Ward 05 - Demonstration Zone 5'),
    ('30000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001', 'WARD_06', 'Ward 06 - Demonstration Zone 6'),
    ('30000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000001', 'WARD_07', 'Ward 07 - Demonstration Zone 7'),
    ('30000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000001', 'WARD_08', 'Ward 08 - Demonstration Zone 8'),
    ('30000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000001', 'WARD_09', 'Ward 09 - Demonstration Zone 9'),
    ('30000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000001', 'WARD_10', 'Ward 10 - Demonstration Zone 10')
ON CONFLICT (municipality_id, code) DO NOTHING;

INSERT INTO foundation.complaint_categories (
    id, municipality_id, code, config_version, name_en, name_mr, name_hi,
    default_department_id, default_severity, guest_eligible, sla_hours, escalation_hours, active)
VALUES
    ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'WATER_PIPE_LEAK', 1,
     'Water pipeline leakage', 'पाणी पाइपलाइन गळती', 'पानी की पाइपलाइन रिसाव',
     '20000000-0000-4000-8000-000000000001', 'MINOR', true, 48, 24, true),
    ('40000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'WATER_SUPPLY_INTERRUPTION', 1,
     'Water supply interruption', 'पाणी पुरवठा खंडित', 'पानी की आपूर्ति बाधित',
     '20000000-0000-4000-8000-000000000001', 'MODERATE', false, 48, 24, true),
    ('40000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'LOW_WATER_PRESSURE', 1,
     'Low water pressure', 'कमी पाणी दाब', 'कम पानी का दबाव',
     '20000000-0000-4000-8000-000000000001', 'MINOR', true, 72, 48, true),
    ('40000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 'WATER_CONTAMINATION', 1,
     'Water contamination', 'पाणी दूषित होणे', 'पानी का प्रदूषण',
     '20000000-0000-4000-8000-000000000001', 'MAJOR', false, 24, 12, true),
    ('40000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', 'GARBAGE_COLLECTION', 1,
     'Garbage collection issues', 'कचरा संकलन समस्या', 'कचरा संग्रहण समस्या',
     '20000000-0000-4000-8000-000000000002', 'MINOR', true, 48, 24, true),
    ('40000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001', 'ILLEGAL_WASTE_DUMPING', 1,
     'Illegal waste dumping', 'बेकायदेशीर कचरा टाकणे', 'अवैध कचरा डंपिंग',
     '20000000-0000-4000-8000-000000000002', 'MODERATE', false, 48, 24, true),
    ('40000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000001', 'DRAINAGE_BLOCKAGE', 1,
     'Drainage blockage', 'गटार तुंबणे', 'नाली अवरोध',
     '20000000-0000-4000-8000-000000000004', 'MINOR', true, 48, 24, true),
    ('40000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000001', 'SEWAGE_OVERFLOW', 1,
     'Sewage overflow', 'सांडपाणी ओव्हरफ्लो', 'सीवेज ओवरफ्लो',
     '20000000-0000-4000-8000-000000000004', 'MAJOR', false, 24, 12, true),
    ('40000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000001', 'POTHOLES', 1,
     'Potholes', 'रस्त्यावरील खड्डे', 'सड़क के गड्ढे',
     '20000000-0000-4000-8000-000000000003', 'MINOR', true, 72, 48, true),
    ('40000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000001', 'DAMAGED_ROADS', 1,
     'Damaged roads', 'खराब रस्ते', 'क्षतिग्रस्त सड़कें',
     '20000000-0000-4000-8000-000000000003', 'MAJOR', false, 72, 48, true),
    ('40000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000001', 'STREETLIGHT_MALFUNCTION', 1,
     'Streetlight malfunction', 'पथदिवे बिघाड', 'स्ट्रीटलाइट खराबी',
     '20000000-0000-4000-8000-000000000005', 'MINOR', true, 48, 24, true),
    ('40000000-0000-4000-8000-000000000012', '10000000-0000-4000-8000-000000000001', 'PUBLIC_SANITATION', 1,
     'Public sanitation issues', 'सार्वजनिक स्वच्छता समस्या', 'सार्वजनिक स्वच्छता समस्याएं',
     '20000000-0000-4000-8000-000000000006', 'MODERATE', false, 48, 24, true),
    ('40000000-0000-4000-8000-000000000013', '10000000-0000-4000-8000-000000000001', 'GARDEN_MAINTENANCE', 1,
     'Public garden maintenance', 'सार्वजनिक उद्यान देखभाल', 'सार्वजनिक उद्यान रखरखाव',
     '20000000-0000-4000-8000-000000000007', 'MINOR', true, 72, 48, true),
    ('40000000-0000-4000-8000-000000000014', '10000000-0000-4000-8000-000000000001', 'ENCROACHMENT_ISSUE', 1,
     'Unauthorized encroachment', 'अनधिकृत अतिक्रमण', 'अनधिकृत अतिक्रमण',
     '20000000-0000-4000-8000-000000000008', 'MODERATE', false, 72, 48, true),
    ('40000000-0000-4000-8000-000000000015', '10000000-0000-4000-8000-000000000001', 'MUNICIPAL_PROPERTY', 1,
     'Municipal property issues', 'महापालिका मालमत्ता समस्या', 'नगर निगम संपत्ति समस्याएं',
     '20000000-0000-4000-8000-000000000009', 'MODERATE', false, 72, 48, true),
    ('40000000-0000-4000-8000-000000000016', '10000000-0000-4000-8000-000000000001', 'GENERAL_ADMIN_ISSUE', 1,
     'General civic administration', 'सामान्य नागरी प्रशासन', 'सामान्य नागरिक प्रशासन',
     '20000000-0000-4000-8000-000000000010', 'MINOR', true, 72, 48, true)
ON CONFLICT (municipality_id, code, config_version) DO NOTHING;
