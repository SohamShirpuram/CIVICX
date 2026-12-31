SET LOCAL search_path = pg_catalog, foundation;

ALTER TABLE foundation.document_verifications
    ADD COLUMN IF NOT EXISTS ocr_outcome varchar(32),
    ADD COLUMN IF NOT EXISTS quality_score double precision,
    ADD COLUMN IF NOT EXISTS quality_issues_json text,
    ADD COLUMN IF NOT EXISTS missing_fields_json text,
    ADD COLUMN IF NOT EXISTS fraud_indicators_json text,
    ADD COLUMN IF NOT EXISTS guru_next_action varchar(64),
    ADD COLUMN IF NOT EXISTS citizen_feedback_json text,
    ADD COLUMN IF NOT EXISTS ocr_engine varchar(64),
    ADD COLUMN IF NOT EXISTS correlation_id uuid;

INSERT INTO foundation.application_service_types (
    id, municipality_id, code, name_en, name_mr, name_hi, department_id,
    required_fields, required_document_types, active
)
SELECT
    v.id, m.id, v.code, v.name_en, v.name_mr, v.name_hi, d.id,
    v.required_fields, v.required_document_types, true
FROM (VALUES
    ('50000000-0000-4000-8000-000000000001'::uuid, 'BIRTH_CERTIFICATE', 'Birth Certificate', 'जन्म दाखला', 'जन्म प्रमाण पत्र', 'GENERAL_ADMIN', '["full_name","date_of_birth","place_of_birth"]', 'BIRTH_CERTIFICATE,IDENTITY_PROOF'),
    ('50000000-0000-4000-8000-000000000002'::uuid, 'DEATH_CERTIFICATE', 'Death Certificate', 'मृत्यू दाखला', 'मृत्यु प्रमाण पत्र', 'PUBLIC_HEALTH', '["full_name","date_of_death","place_of_death"]', 'DEATH_CERTIFICATE,IDENTITY_PROOF'),
    ('50000000-0000-4000-8000-000000000003'::uuid, 'FOOD_LICENCE', 'Food Licence', 'अन्न परवाना', 'खाद्य लाइसेंस', 'PUBLIC_HEALTH', '["applicant_name","business_name","address"]', 'FOOD_LICENCE,IDENTITY_PROOF,ADDRESS_PROOF'),
    ('50000000-0000-4000-8000-000000000004'::uuid, 'BUILDING_PERMISSION', 'Building Permission', 'बांधकाम परवानगी', 'भवन निर्माण अनुमति', 'ROADS_PWD', '["applicant_name","plot_number","ward_name"]', 'BUILDING_PERMISSION,IDENTITY_PROOF,ADDRESS_PROOF'),
    ('50000000-0000-4000-8000-000000000005'::uuid, 'LICENCE_RENEWAL', 'Licence Renewal', 'परवाना नूतनीकरण', 'लाइसेंस नवीनीकरण', 'PROPERTY_TAX', '["applicant_name","licence_number"]', 'LICENCE_RENEWAL,IDENTITY_PROOF')
) AS v(id, code, name_en, name_mr, name_hi, dept_code, required_fields, required_document_types)
JOIN foundation.municipalities m ON m.code = 'NWMC'
JOIN foundation.departments d ON d.municipality_id = m.id AND d.code = v.dept_code
ON CONFLICT (municipality_id, code) DO NOTHING;
