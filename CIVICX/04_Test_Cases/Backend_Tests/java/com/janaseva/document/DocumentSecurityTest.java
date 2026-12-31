package com.janaseva.document;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.janaseva.audit.BusinessAuditService;
import com.janaseva.common.BusinessException;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.mock.env.MockEnvironment;

class DocumentSecurityTest {
    private static final byte[] VALID_PDF = new byte[] { '%', 'P', 'D', 'F', '-', '1', '.', '4' };

    @SuppressWarnings("unchecked")
    private static ObjectProvider<SupabaseDocumentStorage> providerOf(SupabaseDocumentStorage storage) {
        ObjectProvider<SupabaseDocumentStorage> provider = mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(storage);
        return provider;
    }

    @Test
    void extensionMismatchWithDeclaredMimeIsRejected() {
        JdbcTemplate db = mock(JdbcTemplate.class);
        BusinessAuditService audit = mock(BusinessAuditService.class);
        var env = new MockEnvironment().withProperty("spring.profiles.active", "test");
        env.setActiveProfiles("test");
        var svc = new DocumentService(db, audit, Clock.fixed(Instant.now(), ZoneOffset.UTC), env,
                "./target/test-docs", providerOf(null));

        BusinessException ex = assertThrows(BusinessException.class, () ->
                svc.upload(UUID.randomUUID(), "CITIZEN", UUID.randomUUID(), "ATTACHMENT",
                        "fake.png", "application/pdf", VALID_PDF, DocumentService.ScanStatus.CLEAN));
        assertEquals(HttpStatus.BAD_REQUEST, ex.status());
        assertEquals("INVALID_FILE_EXTENSION", ex.code());
    }

    @Test
    void orphanedSupabaseObjectIsDeletedWhenMetadataInsertFails() {
        JdbcTemplate db = mock(JdbcTemplate.class);
        BusinessAuditService audit = mock(BusinessAuditService.class);
        SupabaseDocumentStorage supabase = mock(SupabaseDocumentStorage.class);
        when(supabase.isConfigured()).thenReturn(true);
        when(db.update(startsWith("insert into foundation.documents"), any(Object[].class)))
                .thenThrow(new RuntimeException("Simulated DB failure"));

        var env = new MockEnvironment();
        env.setActiveProfiles("test");
        var svc = new DocumentService(db, audit, Clock.fixed(Instant.now(), ZoneOffset.UTC), env,
                "./target/test-docs", providerOf(supabase));

        assertThrows(RuntimeException.class, () ->
                svc.upload(UUID.randomUUID(), "CITIZEN", UUID.randomUUID(), "ATTACHMENT",
                        "evidence.pdf", "application/pdf", VALID_PDF, DocumentService.ScanStatus.CLEAN));

        verify(supabase, times(1)).upload(anyString(), eq("application/pdf"), eq(VALID_PDF));
        verify(supabase, times(1)).delete(anyString());
    }

    @Test
    @SuppressWarnings("unchecked")
    void signedUrlEnforcesOwnershipAndCleanStatus() {
        JdbcTemplate db = mock(JdbcTemplate.class);
        BusinessAuditService audit = mock(BusinessAuditService.class);
        SupabaseDocumentStorage supabase = mock(SupabaseDocumentStorage.class);
        when(supabase.isConfigured()).thenReturn(true);

        UUID docId = UUID.randomUUID();
        UUID ownerId = UUID.randomUUID();
        UUID strangerId = UUID.randomUUID();

        when(db.query(startsWith("select owner_id, storage_key, upload_status"), any(RowMapper.class), eq(docId)))
                .thenReturn(List.<Object[]>of(new Object[] { ownerId, "citizen-" + docId + ".bin", "UPLOADED" }));
        when(supabase.createSignedUrl("citizen-" + docId + ".bin", 120))
                .thenReturn("https://example.supabase.co/storage/v1/object/sign/GURU/signed");

        var env = new MockEnvironment();
        env.setActiveProfiles("test");
        var svc = new DocumentService(db, audit, Clock.fixed(Instant.now(), ZoneOffset.UTC), env,
                "./target/test-docs", providerOf(supabase));

        BusinessException denied = assertThrows(BusinessException.class,
                () -> svc.createSignedUrl(docId, strangerId, false, 120));
        assertEquals(HttpStatus.FORBIDDEN, denied.status());

        String url = svc.createSignedUrl(docId, ownerId, false, 120);
        assertTrue(url.contains("/object/sign/GURU/"));
        verify(db, times(1)).update(startsWith("insert into foundation.document_access_audit"), eq(docId), eq(ownerId));
    }

    @Test
    void uploadRejectedWhenDocumentUploadFlagIsDisabled() throws Exception {
        JdbcTemplate db = mock(JdbcTemplate.class);
        BusinessAuditService audit = mock(BusinessAuditService.class);
        var env = new MockEnvironment();
        env.setActiveProfiles("test");
        var svc = new DocumentService(db, audit, Clock.fixed(Instant.now(), ZoneOffset.UTC), env,
                "./target/test-docs", providerOf(null));
        var flags = new com.janaseva.common.FeatureFlags();
        flags.setDocumentUploadEnabled(false);
        var field = DocumentService.class.getDeclaredField("featureFlags");
        field.setAccessible(true);
        field.set(svc, flags);

        BusinessException ex = assertThrows(BusinessException.class, () ->
                svc.upload(UUID.randomUUID(), "CITIZEN", UUID.randomUUID(), "ATTACHMENT",
                        "evidence.pdf", "application/pdf", VALID_PDF, DocumentService.ScanStatus.CLEAN));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, ex.status());
        assertEquals("DOCUMENT_UPLOAD_DISABLED", ex.code());
    }
}
