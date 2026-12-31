package com.janaseva.api;

import com.janaseva.auth.rbac.Access;
import com.janaseva.auth.rbac.AuthService;
import com.janaseva.auth.rbac.PasswordService;
import com.janaseva.common.BusinessException;
import java.util.UUID;
import java.util.regex.Pattern;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "JANA_ORIGINS=https://nanded-muncipal-corp.netlify.app",
        "jana.features.business-api-enabled=true",
        "jana.features.document-upload-enabled=false"
})
@AutoConfigureMockMvc
@Testcontainers
@ActiveProfiles("test")
class WorkflowControllersIT {
    static final String password = UUID.randomUUID().toString();
    @Container static PostgreSQLContainer pg = new PostgreSQLContainer(
            org.testcontainers.utility.DockerImageName.parse("pgvector/pgvector:pg17").asCompatibleSubstituteFor("postgres"))
            .withPassword(password);
    @Container static GenericContainer<?> redis = new GenericContainer<>("redis:7-alpine").withExposedPorts(6379)
            .withEnv("REDISCLI_AUTH", password)
            .withCommand("redis-server", "--requirepass", password);
    static JdbcTemplate sql;

    static java.nio.file.Path keyDir;

    @DynamicPropertySource
    static void configure(DynamicPropertyRegistry r) throws Exception {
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
            keyDir = java.nio.file.Files.createTempDirectory("jana-test-keys");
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
    }

    @Autowired MockMvc mvc;
    @Autowired AuthService authService;
    @Autowired PasswordService passwordService;
    @Autowired JdbcTemplate jdbc;
    @Autowired org.springframework.data.redis.core.StringRedisTemplate redisTemplate;

    private static String extractJson(String json, String key) {
        var m = Pattern.compile("\"" + key + "\":\"([^\"]+)\"").matcher(json);
        assertTrue(m.find(), "Expected JSON key " + key + " in " + json);
        return m.group(1);
    }

    @Test
    void anonymousAccessRejected() throws Exception {
        mvc.perform(get("/api/v1/citizen/profile")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/citizen/notifications")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/officer/complaints").param("assignmentId", UUID.randomUUID().toString()))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/admin/security/audit-chain/verify"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void guestTrackingRejectsInvalidToken() throws Exception {
        var csrfRes = mvc.perform(get("/api/v1/auth/csrf")).andExpect(status().isOk()).andReturn();
        var xsrfCookie = csrfRes.getResponse().getCookie("XSRF-TOKEN");
        assertNotNull(xsrfCookie);
        mvc.perform(post("/api/v1/guest/grievances/track")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"publicRef\":\"JS-9999\",\"guestToken\":\"invalid-token\"}"))
                .andExpect(status().is4xxClientError());
    }

    @Test
    void citizenRegistrationRequiresCsrfAndValidOrigin() throws Exception {
        String body = "{\"email\":\"citizen.reg.test@example.org\",\"password\":\"Str0ngP@ssw0rd!2026\"}";

        // 1. Missing CSRF token returns 403 {"status":403}
        mvc.perform(post("/api/v1/auth/citizen/register")
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
                .andExpect(status().isForbidden())
                .andExpect(content().json("{\"status\":403}"));

        // 2. Malicious origin rejected with 403
        var csrfRes = mvc.perform(get("/api/v1/auth/csrf"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andReturn();
        var xsrfCookie = csrfRes.getResponse().getCookie("XSRF-TOKEN");
        assertNotNull(xsrfCookie);

        mvc.perform(post("/api/v1/auth/citizen/register")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://evil.example")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
                .andExpect(status().isForbidden());

        // 3. Invalid CSRF token rejected with 403
        mvc.perform(post("/api/v1/auth/citizen/register")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", "invalid-csrf-token")
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
                .andExpect(status().isForbidden());

        // 4. Valid CSRF + allowed Netlify Origin succeeds (201 Created, ACTIVE immediately, no OTP)
        mvc.perform(post("/api/v1/auth/citizen/register")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.userId").isNotEmpty())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"))
                .andExpect(jsonPath("$.data.otpChallengeId").doesNotExist());

        // 5. Public capabilities endpoint reflects all OTP and Google OAuth channels disabled; removed endpoints rejected
        mvc.perform(get("/api/v1/auth/capabilities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.emailOtp").value(false))
                .andExpect(jsonPath("$.data.googleOAuth").value(false))
                .andExpect(jsonPath("$.data.smsOtp").value(false))
                .andExpect(jsonPath("$.data.whatsappOtp").value(false))
                .andExpect(jsonPath("$.data.documentUpload").value(false));

        for (String getRemoved : new String[] {
                "/api/v1/auth/oauth/google/url",
                "/api/v1/auth/oauth/google/callback"
        }) {
            mvc.perform(get(getRemoved)).andExpect(status().isUnauthorized());
        }

        for (String removed : new String[] {
                "/api/v1/auth/citizen/otp/request",
                "/api/v1/auth/citizen/otp/login",
                "/api/v1/auth/citizen/verify-email",
                "/api/v1/auth/citizen/verify-email/resend",
                "/api/v1/auth/password/forgot",
                "/api/v1/auth/password/reset"
        }) {
            mvc.perform(post(removed)
                    .cookie(xsrfCookie)
                    .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{}"))
                    .andExpect(status().isUnauthorized());
        }
    }

    @Test
    void directCitizenRegistrationImmediateLoginAndSecurityChecks() throws Exception {
        var csrfRes = mvc.perform(get("/api/v1/auth/csrf")
                .header("Origin", "https://nanded-muncipal-corp.netlify.app"))
                .andExpect(status().isOk())
                .andReturn();
        var xsrfCookie = csrfRes.getResponse().getCookie("XSRF-TOKEN");
        assertNotNull(xsrfCookie);

        // Invalid email and weak password rejected
        mvc.perform(post("/api/v1/auth/citizen/register")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"not-an-email\",\"password\":\"ValidCitizenPass!2026\"}"))
                .andExpect(status().isBadRequest());

        mvc.perform(post("/api/v1/auth/citizen/register")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"weak.citizen@example.org\",\"password\":\"short\"}"))
                .andExpect(status().isBadRequest());

        // Successful registration without OTP or Gmail config
        String email = "direct.citizen@example.org";
        String regJson = mvc.perform(post("/api/v1/auth/citizen/register")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"ValidCitizenPass!2026\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.userId").isNotEmpty())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"))
                .andExpect(jsonPath("$.data.otpChallengeId").doesNotExist())
                .andReturn().getResponse().getContentAsString();
        String userId = extractJson(regJson, "userId");

        // Email remains unverified (not falsely marked verified)
        Long verifiedCount = jdbc.queryForObject(
                "select count(*) from foundation.user_contacts where user_id = ? and verified_at is not null",
                Long.class, UUID.fromString(userId));
        assertEquals(0L, verifiedCount);

        // Duplicate email rejected with 409 Conflict
        mvc.perform(post("/api/v1/auth/citizen/register")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"ValidCitizenPass!2026\"}"))
                .andExpect(status().isConflict());

        // Immediate email + password login succeeds and grants protected access
        String pwdLoginJson = mvc.perform(post("/api/v1/auth/citizen/login")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"ValidCitizenPass!2026\",\"rememberMe\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andReturn().getResponse().getContentAsString();
        String pwdToken = extractJson(pwdLoginJson, "accessToken");

        mvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + pwdToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(userId))
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));

        mvc.perform(get("/api/v1/citizen/profile").header("Authorization", "Bearer " + pwdToken))
                .andExpect(status().isOk());

        // Document upload endpoint rejects with 503 DOCUMENT_UPLOAD_DISABLED when flag is false
        var mockFile = new org.springframework.mock.web.MockMultipartFile(
                "file", "proof.pdf", "application/pdf", new byte[] { '%', 'P', 'D', 'F', '-', '1', '.', '4' });
        mvc.perform(multipart("/api/v1/citizen/documents")
                .file(mockFile)
                .param("resourceId", UUID.randomUUID().toString())
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .header("Authorization", "Bearer " + pwdToken))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value("DOCUMENT_UPLOAD_DISABLED"));

        // Existing Google-only account is preserved, cannot be taken over via register, and cannot log in with password
        UUID googleOnlyId = UUID.randomUUID();
        String googleOnlyEmail = "legacy.google@example.org";
        jdbc.update("insert into foundation.users(id, status, credential_version, version) values (?, 'PENDING_ACTIVATION', 0, 0)", googleOnlyId);
        jdbc.update("""
            insert into foundation.user_contacts(user_id, kind, display_value, identifier, expires_at)
            values (?, 'EMAIL', ?, ?, ?)
            """, googleOnlyId, googleOnlyEmail, googleOnlyEmail, java.sql.Timestamp.from(java.time.Instant.now().plusSeconds(3600)));
        jdbc.queryForObject("select foundation.verify_user_contact(?, ?, ?)", Object.class,
                googleOnlyId, googleOnlyEmail, java.sql.Timestamp.from(java.time.Instant.now()));
        jdbc.queryForObject("select foundation.activate_user_account(?, ?)", Object.class, googleOnlyId, "GOOGLE_OIDC");
        jdbc.update("insert into foundation.citizen_profiles(user_id) values (?)", googleOnlyId);
        jdbc.update("""
            insert into foundation.external_identities(user_id, provider, issuer, subject)
            values (?, 'google', 'https://accounts.google.com', ?)
            """, googleOnlyId, "legacy-sub-" + googleOnlyId);

        mvc.perform(post("/api/v1/auth/citizen/register")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + googleOnlyEmail + "\",\"password\":\"ValidCitizenPass!2026\"}"))
                .andExpect(status().isConflict());

        mvc.perform(post("/api/v1/auth/citizen/login")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + googleOnlyEmail + "\",\"password\":\"ValidCitizenPass!2026\",\"rememberMe\":false}"))
                .andExpect(status().isUnauthorized());

        // Legacy PENDING_ACTIVATION account: wrong password keeps PENDING_ACTIVATION; right password activates safely
        UUID pendingId = UUID.randomUUID();
        String pendingEmail = "legacy.pending@example.org";
        jdbc.update("insert into foundation.users(id, status, credential_version, version) values (?, 'PENDING_ACTIVATION', 0, 0)", pendingId);
        jdbc.update("""
            insert into foundation.user_contacts(user_id, kind, display_value, identifier, expires_at)
            values (?, 'EMAIL', ?, ?, ?)
            """, pendingId, pendingEmail, pendingEmail, java.sql.Timestamp.from(java.time.Instant.now().plusSeconds(3600)));
        jdbc.update("insert into foundation.citizen_profiles(user_id) values (?)", pendingId);
        UUID citizenRoleId = jdbc.queryForObject("select id from foundation.roles where code = 'CITIZEN'", UUID.class);
        jdbc.update("insert into foundation.user_role_assignments(user_id, role_id, scope) values (?, ?, 'SELF')", pendingId, citizenRoleId);
        passwordService.setOrChangePassword(pendingId, "LegacyPendingPass!2026", false);

        mvc.perform(post("/api/v1/auth/citizen/login")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + pendingEmail + "\",\"password\":\"WrongPassword!2026\",\"rememberMe\":false}"))
                .andExpect(status().isUnauthorized());
        assertEquals("PENDING_ACTIVATION",
                jdbc.queryForObject("select status from foundation.users where id = ?", String.class, pendingId));

        mvc.perform(post("/api/v1/auth/citizen/login")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + pendingEmail + "\",\"password\":\"LegacyPendingPass!2026\",\"rememberMe\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty());
        assertEquals("ACTIVE",
                jdbc.queryForObject("select status from foundation.users where id = ?", String.class, pendingId));
        assertEquals(0L,
                jdbc.queryForObject("select count(*) from foundation.user_contacts where user_id = ? and verified_at is not null", Long.class, pendingId));
    }

    @Test
    void referenceCatalogAndComplaintLifecycleWithQueueRepositioning() throws Exception {
        // Public reference catalog endpoints return seeded NWMC master data
        mvc.perform(get("/api/v1/reference/municipalities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].code").value("NWMC"));

        String muniId = "10000000-0000-4000-8000-000000000001";
        String wardId = "30000000-0000-4000-8000-000000000001";
        String catId = "40000000-0000-4000-8000-000000000001";

        mvc.perform(get("/api/v1/reference/wards").param("municipalityId", muniId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(10));

        mvc.perform(get("/api/v1/reference/departments").param("municipalityId", muniId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(10));

        mvc.perform(get("/api/v1/reference/categories").param("municipalityId", muniId).param("guestOnly", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].guestEligible").value(true));

        var csrfRes = mvc.perform(get("/api/v1/auth/csrf")
                .header("Origin", "https://nanded-muncipal-corp.netlify.app"))
                .andExpect(status().isOk())
                .andReturn();
        var xsrfCookie = csrfRes.getResponse().getCookie("XSRF-TOKEN");
        assertNotNull(xsrfCookie);

        String email = "citizen.queue." + UUID.randomUUID().toString().substring(0, 8) + "@example.org";
        mvc.perform(post("/api/v1/auth/citizen/register")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"ValidCitizenPass!2026\"}"))
                .andExpect(status().isCreated());

        String loginJson = mvc.perform(post("/api/v1/auth/citizen/login")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"ValidCitizenPass!2026\",\"rememberMe\":false}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String token = extractJson(loginJson, "accessToken");

        // Submit complaint #1 via draft -> confirm
        String d1 = mvc.perform(post("/api/v1/citizen/complaints/drafts")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"municipalityId\":\"" + muniId + "\",\"wardId\":\"" + wardId + "\",\"categoryId\":\"" + catId
                        + "\",\"title\":\"Pipe leak\",\"description\":\"Water leak near main road\",\"locationText\":\"Ward 1\",\"language\":\"EN\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String draft1Id = extractJson(d1, "id");

        String g1 = mvc.perform(post("/api/v1/citizen/complaints/drafts/" + draft1Id + "/confirm")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .header("Authorization", "Bearer " + token)
                .header("Idempotency-Key", UUID.randomUUID().toString())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"version\":0}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.publicRef").isNotEmpty())
                .andReturn().getResponse().getContentAsString();
        String g1Id = extractJson(g1, "id");
        String g1Ref = extractJson(g1, "publicRef");

        mvc.perform(get("/api/v1/grievances/" + g1Id + "/queue-position")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value(1));

        mvc.perform(get("/api/v1/tracking/citizen/" + g1Ref)
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.publicRef").value(g1Ref));

        // Submit complaint #2 in same ward/dept
        mvc.perform(post("/api/v1/grievances")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .header("Authorization", "Bearer " + token)
                .header("Idempotency-Key", UUID.randomUUID().toString())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"municipalityId\":\"" + muniId + "\",\"wardId\":\"" + wardId + "\",\"categoryId\":\"" + catId
                        + "\",\"title\":\"Second leak\",\"description\":\"Another leak\",\"locationText\":\"Ward 1\"}"))
                .andExpect(status().isCreated());

        // Modify complaint #1 -> moves to back of queue (position 2) and records history
        mvc.perform(patch("/api/v1/citizen/complaints/" + g1Id)
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"Updated pipe leak\",\"description\":\"Updated description\"}"))
                .andExpect(status().isOk());

        mvc.perform(get("/api/v1/grievances/" + g1Id + "/queue-position")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value(2));

        mvc.perform(get("/api/v1/citizen/complaints/" + g1Id + "/history")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.actions").isArray());
    }
}
