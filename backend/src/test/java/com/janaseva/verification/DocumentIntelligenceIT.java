package com.janaseva.verification;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.janaseva.ai.GuruGradioClient;
import com.janaseva.common.FeatureFlags;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.mock.web.MockMultipartFile;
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
class DocumentIntelligenceIT {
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
            keyDir = java.nio.file.Files.createTempDirectory("jana-doc-test-keys");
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
        r.add("jana.ocr.base-url", () -> "https://ocr.internal.example");
        r.add("jana.features.ocr-enabled", () -> "true");
        r.add("jana.features.document-upload-enabled", () -> "true");
    }

    @Autowired MockMvc mvc;
    @Autowired OcrGatewayClient ocrClient;
    @Autowired GuruGradioClient gradioClient;
    @Autowired FeatureFlags flags;

    @Test
    void citizenApplicationOcrOutcomesAndSecurity() throws Exception {
        // Public service types seeded by V21
        String svcJson = mvc.perform(get("/api/v1/applications/service-types"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(5))
                .andReturn().getResponse().getContentAsString();
        String serviceTypeId = svcJson.replaceAll(".*\"id\":\"([^\"]+)\".*", "$1");

        // Unauthenticated application access rejected
        mvc.perform(get("/api/v1/applications")).andExpect(status().isUnauthorized());

        var csrfRes = mvc.perform(get("/api/v1/auth/csrf")
                .header("Origin", "https://nanded-muncipal-corp.netlify.app"))
                .andExpect(status().isOk()).andReturn();
        var xsrf = csrfRes.getResponse().getCookie("XSRF-TOKEN");

        String email = "app.ocr." + UUID.randomUUID().toString().substring(0, 8) + "@example.com";
        mvc.perform(post("/api/v1/auth/citizen/register")
                .cookie(xsrf).header("X-CSRF-TOKEN", xsrf.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"ValidCitizenPass!2026\"}"))
                .andExpect(status().isCreated());

        String loginJson = mvc.perform(post("/api/v1/auth/citizen/login")
                .cookie(xsrf).header("X-CSRF-TOKEN", xsrf.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"ValidCitizenPass!2026\",\"rememberMe\":false}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String token = loginJson.replaceAll(".*\"accessToken\":\"([^\"]+)\".*", "$1");

        String appJson = mvc.perform(post("/api/v1/applications")
                .cookie(xsrf).header("X-CSRF-TOKEN", xsrf.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"municipalityId\":\"10000000-0000-4000-8000-000000000001\",\"serviceTypeId\":\"" + serviceTypeId + "\",\"formData\":\"{}\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String appId = appJson.replaceAll(".*\"id\":\"([^\"]+)\".*", "$1");

        // Mock OCR server: VALIDATED response
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        ocrClient.setClientForTest(builder.build());

        server.expect(requestTo("https://ocr.internal.example/ocr/analyze"))
                .andRespond(withSuccess("""
                    {
                      "document_type": "BIRTH_CERTIFICATE",
                      "predicted_document_type": "BIRTH_CERTIFICATE",
                      "classification_confidence": 0.95,
                      "language": "en",
                      "ocr_engine": "pymupdf-pdf",
                      "engine_available": true,
                      "quality": { "quality_score": 0.94, "issues": [] },
                      "extracted_fields": { "full_name": { "value": "Aarav", "confidence": 0.92, "valid_format": true } },
                      "missing_fields": [],
                      "validation_errors": [],
                      "is_expired": false,
                      "is_duplicate_submission": false,
                      "authenticity": { "indicators": [] },
                      "outcome": "VALIDATED",
                      "requires_human_review": false,
                      "citizen_feedback": { "en": "Document validated." },
                      "sha256_digest": "abcd",
                      "perceptual_hash": "0000"
                    }
                    """, MediaType.APPLICATION_JSON));

        MockMultipartFile pdfFile = new MockMultipartFile(
                "file", "birth.pdf", "application/pdf",
                "%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF".getBytes(StandardCharsets.US_ASCII));

        mvc.perform(multipart("/api/v1/applications/" + appId + "/documents")
                .file(pdfFile)
                .param("documentType", "BIRTH_CERTIFICATE")
                .cookie(xsrf).header("X-CSRF-TOKEN", xsrf.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.outcome").value("VALIDATED"))
                .andExpect(jsonPath("$.data.guruNextAction").value("PROCEED_TO_OFFICER_REVIEW"));
        server.verify();

        // OCR failure falls back cleanly to MANUAL_VERIFICATION_REQUIRED without losing upload
        RestClient.Builder failBuilder = RestClient.builder();
        MockRestServiceServer failServer = MockRestServiceServer.bindTo(failBuilder).build();
        ocrClient.setClientForTest(failBuilder.build());
        failServer.expect(requestTo("https://ocr.internal.example/ocr/analyze")).andRespond(withServerError());
        failServer.expect(requestTo("https://ocr.internal.example/ocr/analyze")).andRespond(withServerError());

        mvc.perform(multipart("/api/v1/applications/" + appId + "/documents")
                .file(pdfFile)
                .param("documentType", "IDENTITY_PROOF")
                .cookie(xsrf).header("X-CSRF-TOKEN", xsrf.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.outcome").value("MANUAL_VERIFICATION_REQUIRED"))
                .andExpect(jsonPath("$.data.requiresHumanReview").value(true));

        // Disabled document upload returns 503 DOCUMENT_UPLOAD_DISABLED
        flags.setDocumentUploadEnabled(false);
        try {
            mvc.perform(multipart("/api/v1/applications/" + appId + "/documents")
                    .file(pdfFile)
                    .cookie(xsrf).header("X-CSRF-TOKEN", xsrf.getValue())
                    .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                    .header("Authorization", "Bearer " + token))
                    .andExpect(status().isServiceUnavailable());
        } finally {
            flags.setDocumentUploadEnabled(true);
        }

        // GURU Gradio Space /api/v1/ai/classify endpoint integration test (mocked HTTP)
        RestClient.Builder gradioBuilder = RestClient.builder();
        MockRestServiceServer gradioServer = MockRestServiceServer.bindTo(gradioBuilder).build();
        gradioClient.setClientForTest(gradioBuilder.build());
        gradioServer.expect(requestTo("https://vidhit10-guru-jana-seva-api.hf.space/gradio_api/call/predict"))
                .andRespond(withSuccess("{\"event_id\":\"evt-it-1\"}", MediaType.APPLICATION_JSON));
        gradioServer.expect(requestTo("https://vidhit10-guru-jana-seva-api.hf.space/gradio_api/call/predict/evt-it-1"))
                .andRespond(withSuccess("event: complete\ndata: [{\"language\":\"mr\",\"category\":\"Water Supply\",\"severity\":\"Critical\"}]\n\n", MediaType.TEXT_EVENT_STREAM));

        mvc.perform(post("/api/v1/ai/classify")
                .cookie(xsrf).header("X-CSRF-TOKEN", xsrf.getValue())
                .header("Origin", "https://nanded-muncipal-corp.netlify.app")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"complaint\":\"Water pipe burst near school\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.classification.category").value("Water Supply"));
        gradioServer.verify();
    }
}
