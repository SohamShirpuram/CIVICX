package com.janaseva.ai;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.janaseva.common.BusinessException;
import java.time.Clock;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.ObjectMapper;

class GuruGradioClientTest {
    @Test
    void parsesGradioSseCompleteEventAndRejectsEmptyOrErrors() {
        var client = new GuruGradioClient(
                Clock.systemUTC(),
                new ObjectMapper(),
                "https://vidhit10-guru-jana-seva-api.hf.space",
                "",
                30000);

        assertThrows(BusinessException.class, () -> client.classifyComplaint("   "));

        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        client.setClientForTest(builder.build());

        server.expect(requestTo("https://vidhit10-guru-jana-seva-api.hf.space/gradio_api/call/predict"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("{\"event_id\":\"evt-123\"}", MediaType.APPLICATION_JSON));
        server.expect(requestTo("https://vidhit10-guru-jana-seva-api.hf.space/gradio_api/call/predict/evt-123"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(
                        "event: heartbeat\ndata: null\n\nevent: complete\ndata: [{\"language\":\"mr\",\"category\":\"Water Supply\",\"severity\":\"Critical\",\"auto_close_allowed\":false}]\n\n",
                        MediaType.TEXT_EVENT_STREAM));

        var resp = client.classifyComplaint("Nali ka paani bhar raha hai");
        assertEquals("evt-123", resp.eventId());
        assertInstanceOf(Map.class, resp.classification());
        @SuppressWarnings("unchecked")
        Map<String, Object> cls = (Map<String, Object>) resp.classification();
        assertEquals("mr", cls.get("language"));
        assertEquals("Water Supply", cls.get("category"));
        assertEquals(false, cls.get("auto_close_allowed"));
        server.verify();

        // Unavailable Space throws BusinessException cleanly
        RestClient.Builder failBuilder = RestClient.builder();
        MockRestServiceServer failServer = MockRestServiceServer.bindTo(failBuilder).build();
        client.setClientForTest(failBuilder.build());
        failServer.expect(requestTo("https://vidhit10-guru-jana-seva-api.hf.space/gradio_api/call/predict"))
                .andRespond(withServerError());
        assertThrows(BusinessException.class, () -> client.classifyComplaint("Test failure"));
    }

    @Test
    void handlesZeroGpuQuotaExceededAndOversizedResponseAndCustomApiName() {
        var client = new GuruGradioClient(
                Clock.systemUTC(),
                new ObjectMapper(),
                "https://vidhit10-guru-jana-seva-api.hf.space",
                "/predict",
                "hf_test_token",
                30000);

        RestClient.Builder quotaBuilder = RestClient.builder();
        MockRestServiceServer quotaServer = MockRestServiceServer.bindTo(quotaBuilder).build();
        client.setClientForTest(quotaBuilder.build());

        quotaServer.expect(requestTo("https://vidhit10-guru-jana-seva-api.hf.space/gradio_api/call/predict"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("{\"event_id\":\"evt-quota\"}", MediaType.APPLICATION_JSON));
        quotaServer.expect(requestTo("https://vidhit10-guru-jana-seva-api.hf.space/gradio_api/call/predict/evt-quota"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(
                        "event: error\ndata: {\"error\": \"You have exceeded your ZeroGPU quota (180s requested vs. 163s left).\", \"title\": \"ZeroGPU quota exceeded\"}\n\n",
                        MediaType.TEXT_EVENT_STREAM));

        BusinessException quotaEx = assertThrows(BusinessException.class, () -> client.classifyComplaint("Water leak"));
        assertEquals("GURU_AI_QUOTA_EXCEEDED", quotaEx.code());
        quotaServer.verify();

        // Oversized SSE response fails closed
        RestClient.Builder bigBuilder = RestClient.builder();
        MockRestServiceServer bigServer = MockRestServiceServer.bindTo(bigBuilder).build();
        client.setClientForTest(bigBuilder.build());
        bigServer.expect(requestTo("https://vidhit10-guru-jana-seva-api.hf.space/gradio_api/call/predict"))
                .andRespond(withSuccess("{\"event_id\":\"evt-big\"}", MediaType.APPLICATION_JSON));
        bigServer.expect(requestTo("https://vidhit10-guru-jana-seva-api.hf.space/gradio_api/call/predict/evt-big"))
                .andRespond(withSuccess("event: complete\ndata: \"" + "x".repeat(140_000) + "\"\n\n", MediaType.TEXT_EVENT_STREAM));

        BusinessException bigEx = assertThrows(BusinessException.class, () -> client.classifyComplaint("Water leak"));
        assertEquals("GURU_AI_RESPONSE_TOO_LARGE", bigEx.code());
        bigServer.verify();
    }
}
