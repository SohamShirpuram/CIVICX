SET LOCAL search_path = pg_catalog, foundation;

ALTER TABLE foundation.grievances
    ADD COLUMN IF NOT EXISTS latitude double precision,
    ADD COLUMN IF NOT EXISTS longitude double precision,
    ADD COLUMN IF NOT EXISTS taluka varchar(64);

CREATE TABLE IF NOT EXISTS foundation.public_notices (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    municipality_id uuid NOT NULL REFERENCES municipalities(id) ON DELETE RESTRICT,
    title_en varchar(200) NOT NULL,
    title_mr varchar(200) NOT NULL,
    title_hi varchar(200) NOT NULL,
    description_en text NOT NULL,
    description_mr text NOT NULL,
    description_hi text NOT NULL,
    category varchar(48) NOT NULL,
    priority varchar(16) NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('NORMAL','HIGH','URGENT')),
    published_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    expires_at timestamptz,
    source_url varchar(256),
    status varchar(24) NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT','PUBLISHED','ARCHIVED')),
    is_demo boolean NOT NULL DEFAULT true,
    created_by uuid,
    updated_by uuid,
    created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    updated_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE INDEX IF NOT EXISTS notices_active_idx ON foundation.public_notices(municipality_id, status, published_at DESC);

CREATE TABLE IF NOT EXISTS foundation.portal_officials (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    municipality_id uuid NOT NULL REFERENCES municipalities(id) ON DELETE RESTRICT,
    role_key varchar(64) NOT NULL UNIQUE,
    designation_en varchar(160) NOT NULL,
    designation_mr varchar(160) NOT NULL,
    designation_hi varchar(160) NOT NULL,
    full_name varchar(160),
    jurisdiction varchar(160) NOT NULL,
    source_url varchar(256) NOT NULL,
    verified_at date,
    available boolean NOT NULL DEFAULT false,
    display_order int NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS foundation.contact_submissions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name varchar(120) NOT NULL,
    email varchar(160) NOT NULL,
    subject varchar(160) NOT NULL,
    message text NOT NULL,
    remote_ip_hash varchar(64),
    created_at timestamptz NOT NULL DEFAULT statement_timestamp()
);

INSERT INTO foundation.public_notices (
    id, municipality_id, title_en, title_mr, title_hi,
    description_en, description_mr, description_hi,
    category, priority, source_url, status, is_demo
)
SELECT
    v.id, m.id, v.title_en, v.title_mr, v.title_hi,
    v.desc_en, v.desc_mr, v.desc_hi,
    v.category, v.priority, v.source_url, 'PUBLISHED', true
FROM (VALUES
    ('60000000-0000-4000-8000-000000000001'::uuid,
     '[Demo] Scheduled Water Supply Maintenance — Zone A',
     '[प्रात्यक्षिक] पाणीपुरवठा देखभाल सूचना — विभाग अ',
     '[डेमो] जल आपूर्ति रखरखाव सूचना — ज़ोन ए',
     'Demonstration notice: Routine pipeline valve inspection in Ward 01 and Ward 02 between 10:00 and 14:00.',
     'प्रात्यक्षिक सूचना: प्रभाग ०१ व ०२ मध्ये सकाळी १०:०० ते दुपारी २:०० दरम्यान नियमित पाइपलाइन तपासणी.',
     'प्रदर्शन सूचना: वार्ड 01 और 02 में सुबह 10:00 से दोपहर 2:00 बजे तक नियमित पाइपलाइन निरीक्षण।',
     'WATER_SUPPLY', 'HIGH', 'https://nwcmc.gov.in/'),
    ('60000000-0000-4000-8000-000000000002'::uuid,
     '[Demo] Monsoon Drainage Desilting Drive',
     '[प्रात्यक्षिक] पावसाळी नालेसफाई मोहीम',
     '[डेमो] मानसून नाला सफाई अभियान',
     'Demonstration notice: Citizens may report blocked stormwater drains via JANA SEVA Grievance Redressal.',
     'प्रात्यक्षिक सूचना: नागरिक जन सेवा पोर्टलवर बंद गटारांबाबत तक्रार नोंदवू शकतात.',
     'प्रदर्शन सूचना: नागरिक जन सेवा पोर्टल पर बंद नालों की शिकायत दर्ज कर सकते हैं।',
     'PUBLIC_HEALTH', 'NORMAL', 'https://nwcmc.gov.in/'),
    ('60000000-0000-4000-8000-000000000003'::uuid,
     '[Demo] Right to Services & Citizen Charter Information',
     '[प्रात्यक्षिक] सेवा हक्क अधिनियम व नागरिक सनद माहिती',
     '[डेमो] सेवा का अधिकार एवं नागरिक चार्टर जानकारी',
     'Demonstration notice: Municipal service timelines and RTI resources are accessible in the Citizen Services directory.',
     'प्रात्यक्षिक सूचना: महापालिका सेवा कालावधी व माहिती अधिकार तपशील नागरिक सेवा विभागात उपलब्ध आहेत.',
     'प्रदर्शन सूचना: नगर निगम सेवा समयसीमा और आरटीआई विवरण नागरिक सेवा अनुभाग में उपलब्ध हैं।',
     'GOVERNMENT_CIRCULAR', 'NORMAL', 'https://maharashtra.gov.in/')
) AS v(id, title_en, title_mr, title_hi, desc_en, desc_mr, desc_hi, category, priority, source_url)
JOIN foundation.municipalities m ON m.code = 'NWMC'
ON CONFLICT (id) DO NOTHING;

INSERT INTO foundation.portal_officials (
    id, municipality_id, role_key, designation_en, designation_mr, designation_hi,
    full_name, jurisdiction, source_url, available, display_order
)
SELECT
    v.id, m.id, v.role_key, v.des_en, v.des_mr, v.des_hi,
    NULL, v.jurisdiction, v.source_url, false, v.ord
FROM (VALUES
    ('70000000-0000-4000-8000-000000000001'::uuid, 'GOVERNOR_MH', 'Governor of Maharashtra', 'महाराष्ट्राचे राज्यपाल', 'महाराष्ट्र के राज्यपाल', 'State of Maharashtra', 'https://maharashtra.gov.in/', 1),
    ('70000000-0000-4000-8000-000000000002'::uuid, 'CM_MH', 'Chief Minister of Maharashtra', 'महाराष्ट्राचे मुख्यमंत्री', 'महाराष्ट्र के मुख्यमंत्री', 'State of Maharashtra', 'https://maharashtra.gov.in/', 2),
    ('70000000-0000-4000-8000-000000000003'::uuid, 'DCM_MH', 'Deputy Chief Minister of Maharashtra', 'महाराष्ट्राचे उपमुख्यमंत्री', 'महाराष्ट्र के उपमुख्यमंत्री', 'State of Maharashtra', 'https://maharashtra.gov.in/', 3),
    ('70000000-0000-4000-8000-000000000004'::uuid, 'COLLECTOR_NANDED', 'District Collector & District Magistrate, Nanded', 'जिल्हाधिकारी व जिल्हादंडाधिकारी, नांदेड', 'जिलाधिकारी एवं जिला मजिस्ट्रेट, नांदेड़', 'Nanded District', 'https://nanded.gov.in/', 4),
    ('70000000-0000-4000-8000-000000000005'::uuid, 'COMMISSIONER_NWCMC', 'Municipal Commissioner, NWCMC', 'आयुक्त, नांदेड वाघाळा शहर महानगरपालिका', 'नगर आयुक्त, नांदेड़ वाघाला शहर नगर निगम', 'Nanded Waghala Municipal Corporation', 'https://nwcmc.gov.in/', 5),
    ('70000000-0000-4000-8000-000000000006'::uuid, 'MAYOR_NWCMC', 'Mayor, NWCMC (Subject to Current Occupancy)', 'महापौर, नांदेड वाघाळा शहर महानगरपालिका', 'महापौर, नांदेड़ वाघाला शहर नगर निगम', 'Nanded Waghala Municipal Corporation', 'https://nwcmc.gov.in/', 6)
) AS v(id, role_key, des_en, des_mr, des_hi, jurisdiction, source_url, ord)
JOIN foundation.municipalities m ON m.code = 'NWMC'
ON CONFLICT (role_key) DO NOTHING;

DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'municipal_app') THEN
        GRANT SELECT, INSERT, UPDATE ON foundation.public_notices, foundation.portal_officials TO municipal_app;
        GRANT SELECT, INSERT ON foundation.contact_submissions TO municipal_app;
    END IF;
END;
$$;
