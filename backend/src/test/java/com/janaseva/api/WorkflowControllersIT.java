package com.janaseva.api;

import com.janaseva.auth.otp.MockOtpDeliveryAdapter;
import com.janaseva.auth.rbac.Access;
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
        "jana.otp.mock-enabled=true",
        "JANA_OTP_HMAC_SECRET=test-only-hmac-secret-at-least-32-chars"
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
    @Autowired MockOtpDeliveryAdapter mockOtp;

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

        // 4. Valid CSRF + allowed Netlify Origin succeeds (201 Created)
        mvc.perform(post("/api/v1/auth/citizen/register")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.userId").isNotEmpty())
                .andExpect(jsonPath("$.data.otpChallengeId").isNotEmpty());

        // 5. Public capabilities endpoint + Email OTP request returning challengeId & transactionId
        mvc.perform(get("/api/v1/auth/capabilities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.emailOtp").value(true));

        mvc.perform(post("/api/v1/auth/citizen/otp/request")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"citizen.otp.test@example.org\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.challengeId").isNotEmpty())
                .andExpect(jsonPath("$.data.transactionId").isNotEmpty());
    }

    @Test
    void fullCitizenRegistrationAndEmailOtpLoginWorkflow() throws Exception {
        var csrfRes = mvc.perform(get("/api/v1/auth/csrf")
                .header("Origin", "https://nanded-muncipal-corp.netlify.app"))
                .andExpect(status().isOk())
                .andReturn();
        var xsrfCookie = csrfRes.getResponse().getCookie("XSRF-TOKEN");
        assertNotNull(xsrfCookie);

        String email = "e2e.citizen.otp@example.org";
        String regJson = mvc.perform(post("/api/v1/auth/citizen/register")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"ValidCitizenPass!2026\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.userId").isNotEmpty())
                .andExpect(jsonPath("$.data.otpChallengeId").isNotEmpty())
                .andReturn().getResponse().getContentAsString();

        String userId = extractJson(regJson, "userId");
        String regChallengeId = extractJson(regJson, "otpChallengeId");

        // Enumeration-safe resend for unknown user returns 200 without challengeId
        mvc.perform(post("/api/v1/auth/citizen/verify-email/resend")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"userId\":\"" + UUID.randomUUID() + "\",\"email\":\"unknown.citizen@example.org\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.challengeId").doesNotExist());

        String regOtp = mockOtp.sent().getLast().otp();

        mvc.perform(post("/api/v1/auth/citizen/verify-email")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"userId\":\"" + userId + "\",\"email\":\"" + email + "\",\"challengeId\":\""
                        + regChallengeId + "\",\"otp\":\"" + regOtp + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));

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

        String otpReqJson = mvc.perform(post("/api/v1/auth/citizen/otp/request")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.challengeId").isNotEmpty())
                .andExpect(jsonPath("$.data.transactionId").isNotEmpty())
                .andReturn().getResponse().getContentAsString();

        String loginChallengeId = extractJson(otpReqJson, "challengeId");
        String txId = extractJson(otpReqJson, "transactionId");
        String loginOtp = mockOtp.sent().getLast().otp();

        String otpLoginJson = mvc.perform(post("/api/v1/auth/citizen/otp/login")
                .cookie(xsrfCookie)
                .header("X-CSRF-TOKEN", xsrfCookie.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"challengeId\":\"" + loginChallengeId
                        + "\",\"transactionId\":\"" + txId + "\",\"otp\":\"" + loginOtp + "\",\"rememberMe\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andReturn().getResponse().getContentAsString();
        String otpToken = extractJson(otpLoginJson, "accessToken");

        mvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + otpToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(userId))
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));
    }
}
