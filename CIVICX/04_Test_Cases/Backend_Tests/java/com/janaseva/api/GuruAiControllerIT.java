package com.janaseva.api;

import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.janaseva.ai.GuruGradioClient;
import com.janaseva.common.FeatureFlags;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.client.RestClient;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers
class GuruAiControllerIT {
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
            keyDir = java.nio.file.Files.createTempDirectory("jana-guru-ai-keys");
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
        r.add("JANA_ORIGINS", () -> "https://nanded-muncipal-corp.netlify.app");
    }

    @Autowired MockMvc mvc;
    @Autowired FeatureFlags flags;
    @Autowired GuruGradioClient gradioClient;

    @Test
    void respectsFeatureFlagAndMapsMasterDataSafely() throws Exception {
        var csrfRes = mvc.perform(get("/api/v1/auth/csrf")
                .header("Origin", "https://nanded-muncipal-corp.netlify.app"))
                .andExpect(status().isOk()).andReturn();
        var xsrf = csrfRes.getResponse().getCookie("XSRF-TOKEN");

        flags.setGuruAiEnabled(false);
        // Capabilities endpoint reflects /predict-only Space contract
        mvc.perform(get("/api/v1/ai/capabilities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.guruAiEnabled").value(false))
                .andExpect(jsonPath("$.data.chatbotEnabled").value(false))
                .andExpect(jsonPath("$.data.voiceEnabled").value(false))
                .andExpect(jsonPath("$.data.embeddingsEnabled").value(false));

        // Unsupported tasks (CHAT, PROCESS_AUDIO, GENERATE_EMBEDDING) return 501 GURU_TASK_UNSUPPORTED
        mvc.perform(post("/api/v1/ai/dispatch")
                .cookie(xsrf).header("X-CSRF-TOKEN", xsrf.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"task\":\"CHAT\",\"complaint\":\"Hello\"}"))
                .andExpect(status().isNotImplemented())
                .andExpect(jsonPath("$.code").value("GURU_TASK_UNSUPPORTED"));

        // Disabled by default -> 503 GURU_AI_DISABLED
        flags.setGuruAiEnabled(false);
        mvc.perform(post("/api/v1/ai/classify")
                .cookie(xsrf).header("X-CSRF-TOKEN", xsrf.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"complaint\":\"Water pipe leaking for 3 days\"}"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value("GURU_AI_DISABLED"));

        // Enabled -> maps known department & severity, safely ignores unknown department
        flags.setGuruAiEnabled(true);
        try {
            RestClient.Builder builder = RestClient.builder();
            MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
            gradioClient.setClientForTest(builder.build());

            server.expect(requestTo("https://vidhit10-guru-jana-seva-api.hf.space/gradio_api/call/predict"))
                    .andExpect(method(HttpMethod.POST))
                    .andRespond(withSuccess("{\"event_id\":\"evt-map-1\"}", MediaType.APPLICATION_JSON));
            server.expect(requestTo("https://vidhit10-guru-jana-seva-api.hf.space/gradio_api/call/predict/evt-map-1"))
                    .andExpect(method(HttpMethod.GET))
                    .andRespond(withSuccess(
                            "event: complete\ndata: [{\"department\":\"WATER_SUPPLY\",\"severity\":\"CRITICAL\",\"language\":\"en\"}]\n\n",
                            MediaType.TEXT_EVENT_STREAM));

            mvc.perform(post("/api/v1/ai/classify")
                    .cookie(xsrf).header("X-CSRF-TOKEN", xsrf.getValue())
                    .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"complaint\":\"Water pipe leaking for 3 days\"}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.mappedRecommendation.departmentCode").value("WATER_SUPPLY"))
                    .andExpect(jsonPath("$.data.mappedRecommendation.severity").value("CRITICAL"));

            // Unknown department is safely omitted without failing
            RestClient.Builder unkBuilder = RestClient.builder();
            MockRestServiceServer unkServer = MockRestServiceServer.bindTo(unkBuilder).build();
            gradioClient.setClientForTest(unkBuilder.build());
            unkServer.expect(requestTo("https://vidhit10-guru-jana-seva-api.hf.space/gradio_api/call/predict"))
                    .andRespond(withSuccess("{\"event_id\":\"evt-unk-1\"}", MediaType.APPLICATION_JSON));
            unkServer.expect(requestTo("https://vidhit10-guru-jana-seva-api.hf.space/gradio_api/call/predict/evt-unk-1"))
                    .andRespond(withSuccess(
                            "event: complete\ndata: [{\"department\":\"NONEXISTENT_DEPT\",\"severity\":\"INVALID_SEV\"}]\n\n",
                            MediaType.TEXT_EVENT_STREAM));

            mvc.perform(post("/api/v1/ai/classify")
                    .cookie(xsrf).header("X-CSRF-TOKEN", xsrf.getValue())
                    .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"complaint\":\"Unknown issue\"}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.mappedRecommendation.departmentCode").doesNotExist())
                    .andExpect(jsonPath("$.data.mappedRecommendation.severity").doesNotExist());
        } finally {
            flags.setGuruAiEnabled(false);
        }
    }
}
