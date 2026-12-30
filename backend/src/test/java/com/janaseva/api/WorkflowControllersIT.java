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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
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
        mvc.perform(post("/api/v1/guest/grievances/track")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"publicRef\":\"JS-9999\",\"guestToken\":\"invalid-token\"}"))
                .andExpect(status().is4xxClientError());
    }
}
