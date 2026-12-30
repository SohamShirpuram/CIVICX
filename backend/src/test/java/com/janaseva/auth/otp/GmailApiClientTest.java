package com.janaseva.auth.otp;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

import java.lang.reflect.Field;
import java.net.SocketTimeoutException;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

class GmailApiClientTest {
    private static final String TOKEN_URL = "https://oauth2.googleapis.com/token";
    private static final String SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";

    private static MockRestServiceServer bindMockServer(GmailApiClient gmail) throws Exception {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        Field f = GmailApiClient.class.getDeclaredField("client");
        f.setAccessible(true);
        f.set(gmail, builder.build());
        return server;
    }

    @Test
    void unconfiguredClientFailsClosed() {
        var gmail = new GmailApiClient("", "", "", "");
        assertFalse(gmail.isConfigured());
        var res = gmail.sendEmail(UUID.randomUUID(), "citizen@example.org", "Test", "Body");
        assertEquals(OtpDomain.DeliveryStatus.FAILED, res.status());
        assertEquals("Gmail API not configured", res.sanitizedError());
    }

    @Test
    void successfulOAuthRefreshAndGmailApiAcceptance() throws Exception {
        var gmail = new GmailApiClient("cid", "csec", "rtok", "noreply@janaseva.example");
        var server = bindMockServer(gmail);

        server.expect(requestTo(TOKEN_URL))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("{\"access_token\":\"at-test-123\",\"expires_in\":3599}", MediaType.APPLICATION_JSON));
        server.expect(requestTo(SEND_URL))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Bearer at-test-123"))
                .andRespond(withSuccess("{\"id\":\"gmail-msg-999\"}", MediaType.APPLICATION_JSON));

        var res = gmail.sendEmail(UUID.randomUUID(), "citizen@example.org", "Code", "Your code is 123456");
        assertEquals(OtpDomain.DeliveryStatus.SENT, res.status());
        assertEquals("gmail-msg-999", res.providerMessageId());
        assertNull(res.sanitizedError());
        server.verify();
    }

    @Test
    void expiredRefreshTokenReturnsRejected() throws Exception {
        var gmail = new GmailApiClient("cid", "csec", "expired-rtok", "noreply@janaseva.example");
        var server = bindMockServer(gmail);

        server.expect(requestTo(TOKEN_URL))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withBadRequest().body("{\"error\":\"invalid_grant\"}").contentType(MediaType.APPLICATION_JSON));

        var res = gmail.sendEmail(UUID.randomUUID(), "citizen@example.org", "Code", "Body");
        assertEquals(OtpDomain.DeliveryStatus.REJECTED, res.status());
        assertTrue(res.sanitizedError().contains("400"));
        server.verify();
    }

    @Test
    void invalidClientCredentialsReturnRejected() throws Exception {
        var gmail = new GmailApiClient("bad-cid", "bad-csec", "rtok", "noreply@janaseva.example");
        var server = bindMockServer(gmail);

        server.expect(requestTo(TOKEN_URL))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withUnauthorizedRequest().body("{\"error\":\"invalid_client\"}").contentType(MediaType.APPLICATION_JSON));

        var res = gmail.sendEmail(UUID.randomUUID(), "citizen@example.org", "Code", "Body");
        assertEquals(OtpDomain.DeliveryStatus.REJECTED, res.status());
        assertTrue(res.sanitizedError().contains("401"));
        server.verify();
    }

    @Test
    void gmailApiRejectionReturnsRejected() throws Exception {
        var gmail = new GmailApiClient("cid", "csec", "rtok", "noreply@janaseva.example");
        var server = bindMockServer(gmail);

        server.expect(requestTo(TOKEN_URL))
                .andRespond(withSuccess("{\"access_token\":\"at-test-123\"}", MediaType.APPLICATION_JSON));
        server.expect(requestTo(SEND_URL))
                .andRespond(withStatus(HttpStatus.FORBIDDEN).body("{\"error\":{\"code\":403}}").contentType(MediaType.APPLICATION_JSON));

        var res = gmail.sendEmail(UUID.randomUUID(), "citizen@example.org", "Code", "Body");
        assertEquals(OtpDomain.DeliveryStatus.REJECTED, res.status());
        assertTrue(res.sanitizedError().contains("403"));
        server.verify();
    }

    @Test
    void gmailServerErrorRetriesOnceAndReturnsRetryableFailure() throws Exception {
        var gmail = new GmailApiClient("cid", "csec", "rtok", "noreply@janaseva.example");
        var server = bindMockServer(gmail);

        server.expect(requestTo(TOKEN_URL))
                .andRespond(withSuccess("{\"access_token\":\"at-test-123\"}", MediaType.APPLICATION_JSON));
        server.expect(requestTo(SEND_URL)).andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));
        server.expect(requestTo(SEND_URL)).andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));

        var res = gmail.sendEmail(UUID.randomUUID(), "citizen@example.org", "Code", "Body");
        assertEquals(OtpDomain.DeliveryStatus.RETRYABLE_FAILURE, res.status());
        assertTrue(res.sanitizedError().contains("503"));
        server.verify();
    }

    @Test
    void networkTimeoutReturnsRetryableFailure() throws Exception {
        var gmail = new GmailApiClient("cid", "csec", "rtok", "noreply@janaseva.example");
        var server = bindMockServer(gmail);

        server.expect(requestTo(TOKEN_URL))
                .andRespond(req -> {
                    throw new ResourceAccessException("Read timed out", new SocketTimeoutException("timeout"));
                });

        var res = gmail.sendEmail(UUID.randomUUID(), "citizen@example.org", "Code", "Body");
        assertEquals(OtpDomain.DeliveryStatus.RETRYABLE_FAILURE, res.status());
        assertEquals("Gmail API timeout or network error", res.sanitizedError());
        server.verify();
    }
}
