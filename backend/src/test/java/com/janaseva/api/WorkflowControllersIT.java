package com.janaseva.api;

import com.janaseva.auth.rbac.Access;
import java.util.UUID;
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

    @DynamicPropertySource
    static void configure(DynamicPropertyRegistry r) {
        if (sql == null) {
            sql = new JdbcTemplate(new DriverManagerDataSource(pg.getJdbcUrl(), pg.getUsername(), password));
            sql.execute("create role municipal_app login password '" + password + "'");
            sql.execute("create schema foundation");
            sql.execute("grant usage on schema foundation to municipal_app");
        }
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
    }
}
