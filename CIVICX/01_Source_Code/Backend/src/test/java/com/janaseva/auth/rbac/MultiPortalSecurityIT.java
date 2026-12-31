package com.janaseva.auth.rbac;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers
class MultiPortalSecurityIT {
    static final String password = UUID.randomUUID().toString();
    @Container
    static PostgreSQLContainer<?> pg = new PostgreSQLContainer<>(
            org.testcontainers.utility.DockerImageName.parse("pgvector/pgvector:pg17").asCompatibleSubstituteFor("postgres"))
            .withPassword(password);
    @Container
    static GenericContainer<?> redis = new GenericContainer<>("redis:7-alpine").withExposedPorts(6379)
            .withEnv("REDISCLI_AUTH", password)
            .withCommand("redis-server", "--requirepass", password);
    static JdbcTemplate sql;
    static java.nio.file.Path keyDir;

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry r) throws Exception {
        if (sql == null) {
            sql = new JdbcTemplate(new DriverManagerDataSource(pg.getJdbcUrl(), pg.getUsername(), password));
            sql.execute("create role municipal_app login password '" + password + "'");
            sql.execute("create schema foundation");
            sql.execute("grant usage on schema foundation to municipal_app");
        }
        if (keyDir == null) {
            var kpg = java.security.KeyPairGenerator.getInstance("RSA");
            kpg.initialize(2048);
            var kp = kpg.generateKeyPair();
            keyDir = java.nio.file.Files.createTempDirectory("jana-multiportal-keys");
            java.nio.file.Files.write(keyDir.resolve("active.pk8"), kp.getPrivate().getEncoded());
        }
        r.add("JANA_TEST_KEYS", () -> keyDir.toAbsolutePath().toString());
        r.add("spring.datasource.url", pg::getJdbcUrl);
        r.add("spring.datasource.username", () -> "municipal_app");
        r.add("spring.datasource.password", () -> password);
        r.add("spring.flyway.user", pg::getUsername);
        r.add("spring.flyway.password", () -> password);
        r.add("spring.data.redis.host", redis::getHost);
        r.add("spring.data.redis.port", redis::getFirstMappedPort);
        r.add("spring.data.redis.password", () -> password);
        r.add("jana.features.business-api-enabled", () -> "true");
        r.add("JANA_ORIGINS", () -> "https://nanded-muncipal-corp.netlify.app");
    }

    @Autowired MockMvc mvc;
    @Autowired HumanSessions sessions;

    private String tokenFor(UUID userId, String roleCode, UUID muniId, UUID deptId) {
        Set<String> perms = "CITIZEN".equals(roleCode) ? Set.of() : Set.of("identity:read_scope");
        Set<Actor.Binding> bindings = Set.of(new Actor.Binding(roleCode, muniId, deptId, null, null));
        var actor = new Actor(userId, Actor.Kind.HUMAN, "ACTIVE", 1L, Actor.Assurance.MFA,
                null, null, null, perms, bindings);
        return sessions.open(
                UsernamePasswordAuthenticationToken.authenticated(actor, null, List.of()),
                HumanSessions.Method.PASSWORD,
                false,
                "Browser").access;
    }

    @Test
    void enforcesDepartmentIsolationAndRoleSeparation() throws Exception {
        UUID muniId = UUID.fromString("10000000-0000-4000-8000-000000000001");
        UUID waterDeptId = UUID.fromString("20000000-0000-4000-8000-000000000001");
        UUID roadsDeptId = UUID.fromString("20000000-0000-4000-8000-000000000003");
        UUID wardId = UUID.fromString("30000000-0000-4000-8000-000000000001");
        UUID waterCatId = UUID.fromString("40000000-0000-4000-8000-000000000001");
        UUID roadsCatId = UUID.fromString("40000000-0000-4000-8000-000000000009");

        UUID citizenId = UUID.randomUUID();
        UUID waterOfficerId = UUID.randomUUID();
        UUID adminId = UUID.randomUUID();
        UUID collectorId = UUID.randomUUID();

        for (UUID uid : List.of(citizenId, waterOfficerId, adminId, collectorId)) {
            sql.update("insert into foundation.users(id, status, credential_version, version) values (?, 'ACTIVE', 1, 0)", uid);
        }
        UUID officerRoleId = sql.queryForObject("select id from foundation.roles where code = 'OFFICER'", UUID.class);
        UUID adminRoleId = sql.queryForObject("select id from foundation.roles where code = 'MUNICIPAL_ADMIN'", UUID.class);
        UUID collectorRoleId = sql.queryForObject("select id from foundation.roles where code = 'COLLECTOR'", UUID.class);

        UUID officerProfileId = UUID.randomUUID();
        UUID sectionId = UUID.randomUUID();
        UUID assignmentId = UUID.randomUUID();

        sql.update("insert into foundation.officer_profiles(id, user_id, code) values (?, ?, 'OFF_WATER_1')", officerProfileId, waterOfficerId);
        sql.update("insert into foundation.sub_departments(id, department_id, code, name) values (?, ?, 'WATER_SEC_1', 'Water Distribution')", sectionId, waterDeptId);
        sql.update("insert into foundation.officer_assignments(id, officer_id, municipality_id, department_id, section_id, scope) values (?, ?, ?, ?, ?, 'SECTION')",
                assignmentId, officerProfileId, muniId, waterDeptId, sectionId);
        sql.update("insert into foundation.user_role_assignments(user_id, role_id, scope, officer_id, assignment_id) values (?, ?, 'SECTION', ?, ?)",
                waterOfficerId, officerRoleId, officerProfileId, assignmentId);

        sql.update("insert into foundation.admin_profiles(user_id, code) values (?, 'ADM_1')", adminId);
        sql.update("insert into foundation.admin_profiles(user_id, code) values (?, 'COL_1')", collectorId);
        sql.update("insert into foundation.user_role_assignments(user_id, role_id, scope, municipality_id) values (?, ?, 'MUNICIPAL', ?)", adminId, adminRoleId, muniId);
        sql.update("insert into foundation.user_role_assignments(user_id, role_id, scope, municipality_id) values (?, ?, 'MUNICIPAL', ?)", collectorId, collectorRoleId, muniId);

        sql.update("""
            insert into foundation.grievances(id, public_ref, municipality_id, ward_id, category_id, department_id,
                owner_id, owner_kind, title, description, location_text, language, intake_channel, severity, status)
            values (?, 'JS-2026-WATER01', ?, ?, ?, ?, ?, 'CITIZEN', 'Water Leak', 'Main pipe burst', 'Ward 1', 'EN', 'TEXT', 'CRITICAL', 'QUEUED')
            """, UUID.randomUUID(), muniId, wardId, waterCatId, waterDeptId, citizenId);
        sql.update("""
            insert into foundation.grievances(id, public_ref, municipality_id, ward_id, category_id, department_id,
                owner_id, owner_kind, title, description, location_text, language, intake_channel, severity, status)
            values (?, 'JS-2026-ROADS01', ?, ?, ?, ?, ?, 'CITIZEN', 'Pothole', 'Deep pothole', 'Ward 1', 'EN', 'TEXT', 'MINOR', 'QUEUED')
            """, UUID.randomUUID(), muniId, wardId, roadsCatId, roadsDeptId, citizenId);

        String citizenToken = tokenFor(citizenId, "CITIZEN", muniId, null);
        String officerToken = tokenFor(waterOfficerId, "OFFICER", muniId, waterDeptId);
        String collectorToken = tokenFor(collectorId, "COLLECTOR", muniId, null);
        String adminToken = tokenFor(adminId, "MUNICIPAL_ADMIN", muniId, null);

        mvc.perform(get("/api/v1/officer/dashboard").header("Authorization", "Bearer " + citizenToken))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/admin/dashboard").header("Authorization", "Bearer " + citizenToken))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/collector/dashboard").header("Authorization", "Bearer " + citizenToken))
                .andExpect(status().isForbidden());

        mvc.perform(get("/api/v1/officer/dashboard").header("Authorization", "Bearer " + officerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.department.code").value("WATER_SUPPLY"))
                .andExpect(jsonPath("$.data.stats.total").value(1))
                .andExpect(jsonPath("$.data.complaints[0].public_ref").value("JS-2026-WATER01"));
        mvc.perform(get("/api/v1/admin/dashboard").header("Authorization", "Bearer " + officerToken))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/collector/dashboard").header("Authorization", "Bearer " + officerToken))
                .andExpect(status().isForbidden());

        mvc.perform(get("/api/v1/collector/dashboard").header("Authorization", "Bearer " + collectorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.summary.total_complaints").value(2))
                .andExpect(jsonPath("$.data.summary.critical_pending").value(1));
        mvc.perform(get("/api/v1/collector/escalations").header("Authorization", "Bearer " + collectorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].public_ref").value("JS-2026-WATER01"));
        mvc.perform(get("/api/v1/admin/dashboard").header("Authorization", "Bearer " + collectorToken))
                .andExpect(status().isForbidden());

        mvc.perform(get("/api/v1/admin/dashboard").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.overview.total_departments").value(10))
                .andExpect(jsonPath("$.data.overview.total_complaints").value(2));

        var csrfRes = mvc.perform(get("/api/v1/auth/csrf")
                .header("Origin", "https://nanded-muncipal-corp.netlify.app"))
                .andExpect(status().isOk()).andReturn();
        var xsrf = csrfRes.getResponse().getCookie("XSRF-TOKEN");

        mvc.perform(post("/api/v1/admin/departments")
                .header("Authorization", "Bearer " + adminToken)
                .cookie(xsrf).header("X-CSRF-TOKEN", xsrf.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"code\":\"FIRE_EMERGENCY\",\"name\":\"Fire and Emergency Services\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.code").value("FIRE_EMERGENCY"));
    }
}
