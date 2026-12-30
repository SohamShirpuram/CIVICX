package com.janaseva.auth.rbac;

import com.janaseva.auth.identity.Identifiers;
import com.janaseva.auth.otp.OtpChannel;
import com.janaseva.auth.otp.OtpCrypto;
import com.janaseva.common.BusinessException;
import com.janaseva.common.FeatureFlags;
import com.janaseva.common.IdempotencyService;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Clock;
import java.util.Base64;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Phases 1-4 & 12: Citizen, Guest, Officer, Admin, and Google OAuth authentication orchestration.
 */
@Service
public class AuthService {
    public record GuestSession(UUID guestId, String guestToken) {}
    public record RegistrationResult(UUID userId, String status, String maskedEmail) {}
    public record ActivationResult(UUID userId, boolean mfaEnrollmentRequired, String totpEnrollmentUri) {}

    private final JdbcTemplate db;
    private final PasswordService passwords;
    private final HumanSessions sessions;
    private final MfaService mfa;
    private final FeatureFlags flags;
    private final StringRedisTemplate redis;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    public AuthService(
            JdbcTemplate db, PasswordService passwords, HumanSessions sessions,
            MfaService mfa, FeatureFlags flags, StringRedisTemplate redis, Clock clock) {
        this.db = db;
        this.passwords = passwords;
        this.sessions = sessions;
        this.mfa = mfa;
        this.flags = flags;
        this.redis = redis;
        this.clock = clock;
    }

    @Transactional
    public RegistrationResult registerCitizen(String rawEmail, String rawPassword, String remoteIp, String forwardedFor) {
        String email = Identifiers.email(rawEmail);
        passwords.validateStrength(rawPassword, false);

        Integer existingAccount = db.queryForObject("""
            select count(*) from foundation.user_contacts uc
            join foundation.users u on u.id = uc.user_id
            where uc.kind = 'EMAIL' and uc.identifier = ? and u.status in ('ACTIVE', 'PENDING_ACTIVATION')
            """, Integer.class, email);
        if (existingAccount != null && existingAccount > 0) {
            throw new BusinessException(HttpStatus.CONFLICT, "REGISTRATION_CONFLICT", "Account already exists");
        }

        UUID userId = UUID.randomUUID();
        db.update("insert into foundation.users(id, status, credential_version, version) values (?, 'PENDING_ACTIVATION', 0, 0)", userId);
        db.update("""
            insert into foundation.user_contacts(user_id, kind, display_value, identifier, expires_at)
            values (?, 'EMAIL', ?, ?, ?)
            """, userId, rawEmail.strip(), email, Timestamp.from(clock.instant().plusSeconds(86_400)));
        db.update("insert into foundation.citizen_profiles(user_id) values (?)", userId);
        UUID citizenRoleId = db.queryForObject("select id from foundation.roles where code = 'CITIZEN'", UUID.class);
        db.update("insert into foundation.user_role_assignments(user_id, role_id, scope) values (?, ?, 'SELF')", userId, citizenRoleId);
        db.update("""
            insert into foundation.account_status_history(user_id, previous_status, new_status, reason_code)
            values (?, null, 'PENDING_ACTIVATION', 'CREATED')
            """, userId);
        passwords.setOrChangePassword(userId, rawPassword, false);
        db.queryForObject("select foundation.activate_user_account(?, ?)", Object.class, userId, "DIRECT_REGISTRATION");

        return new RegistrationResult(userId, "ACTIVE", OtpCrypto.maskDestination(OtpChannel.EMAIL, email));
    }

    public HumanSessions.Pair loginCitizenPassword(String rawEmail, String rawPassword, boolean rememberMe, String deviceDesc) {
        String email = Identifiers.email(rawEmail);
        passwords.checkLoginBruteForce(email);
        var rows = db.query("""
            select user_id, status, credential_version, password_hash
            from foundation.get_user_password_hash(?)
            """, (rs, n) -> new Object[] {
                rs.getObject(1, UUID.class), rs.getString(2), rs.getLong(3), rs.getString(4)
            }, email);
        if (rows.isEmpty() || !passwords.matches(rawPassword, (String) rows.getFirst()[3])) {
            passwords.recordLoginFailure(email);
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid email or password");
        }
        UUID userId = (UUID) rows.getFirst()[0];
        String status = (String) rows.getFirst()[1];
        long credVer = (long) rows.getFirst()[2];
        if ("PENDING_ACTIVATION".equals(status)) {
            Integer conflict = db.queryForObject("""
                select count(*) from foundation.user_contacts uc
                join foundation.users u on u.id = uc.user_id
                where uc.kind = 'EMAIL' and uc.identifier = ? and u.status = 'ACTIVE' and u.id <> ?
                """, Integer.class, email, userId);
            if (conflict != null && conflict > 0) {
                throw new BusinessException(HttpStatus.CONFLICT, "ACCOUNT_CONFLICT",
                        "Email is already associated with an active account");
            }
            db.queryForObject("select foundation.activate_user_account(?, ?)", Object.class, userId, "PASSWORD_LOGIN_ACTIVATED");
        } else if (!"ACTIVE".equals(status)) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "ACCOUNT_INELIGIBLE", "Account is not active");
        }
        passwords.clearLoginFailures(email);
        var actor = new Actor(userId, Actor.Kind.HUMAN, "ACTIVE", credVer, Actor.Assurance.BASIC,
                null, null, null, Set.of(), Set.of());
        var auth = UsernamePasswordAuthenticationToken.authenticated(actor, null, List.of());
        return sessions.open(auth, HumanSessions.Method.PASSWORD, rememberMe, deviceDesc);
    }

    public String forgotPasswordEnumerationSafe(String rawEmail) {
        String email = Identifiers.email(rawEmail);
        var rows = db.queryForList("""
            select u.id from foundation.user_contacts uc
            join foundation.users u on u.id = uc.user_id
            where uc.kind = 'EMAIL' and uc.identifier = ? and uc.verified_at is not null and u.status = 'ACTIVE'
            """, UUID.class, email);
        if (rows.isEmpty()) return null;
        return passwords.createResetToken(rows.getFirst());
    }

    @Transactional
    public GuestSession createGuestSession() {
        UUID guestId = UUID.randomUUID();
        byte[] buf = new byte[32];
        random.nextBytes(buf);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(buf);
        db.update("""
            insert into foundation.guest_sessions(guest_id, token_hash, expires_at)
            values (?, ?, ?)
            """, guestId, IdempotencyService.sha256(token), Timestamp.from(clock.instant().plusSeconds(86_400)));
        return new GuestSession(guestId, token);
    }

    @Transactional
    public String provisionOfficerOrAdmin(UUID actorId, String rawEmail, String roleCode, UUID muniId,
                                          UUID deptId, UUID sectionId, UUID wardId, String profileCode) {
        if (!Set.of("OFFICER", "SECTION_HEAD", "DEPARTMENT_HEAD", "MUNICIPAL_ADMIN", "SECURITY_ADMIN").contains(roleCode)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_ROLE", "Unsupported privileged role");
        }
        String email = Identifiers.email(rawEmail);
        UUID newUserId = UUID.randomUUID();
        db.update("insert into foundation.users(id, status) values (?, 'PENDING_ACTIVATION')", newUserId);
        db.update("""
            insert into foundation.user_contacts(user_id, kind, display_value, identifier, expires_at)
            values (?, 'EMAIL', ?, ?, ?)
            """, newUserId, rawEmail.strip(), email, Timestamp.from(clock.instant().plusSeconds(86_400)));

        UUID roleId = db.queryForObject("select id from foundation.roles where code = ?", UUID.class, roleCode);
        if ("MUNICIPAL_ADMIN".equals(roleCode) || "SECURITY_ADMIN".equals(roleCode)) {
            db.update("insert into foundation.admin_profiles(user_id, code) values (?, ?)", newUserId, profileCode);
            db.update("insert into foundation.user_role_assignments(user_id, role_id, scope, municipality_id) values (?, ?, 'MUNICIPAL', ?)",
                    newUserId, roleId, muniId);
        } else {
            UUID officerProfId = UUID.randomUUID();
            String scope = "DEPARTMENT_HEAD".equals(roleCode) ? "DEPARTMENT" : "SECTION";
            UUID assignId = UUID.randomUUID();
            db.update("insert into foundation.officer_profiles(id, user_id, code) values (?, ?, ?)", officerProfId, newUserId, profileCode);
            db.update("""
                insert into foundation.officer_assignments(id, officer_id, municipality_id, department_id, section_id, ward_id, scope)
                values (?, ?, ?, ?, ?, ?, ?)
                """, assignId, officerProfId, muniId, deptId, "SECTION".equals(scope) ? sectionId : null, wardId, scope);
            db.update("""
                insert into foundation.user_role_assignments(user_id, role_id, scope, officer_id, assignment_id)
                values (?, ?, ?, ?, ?)
                """, newUserId, roleId, scope, officerProfId, assignId);
        }

        byte[] buf = new byte[32];
        random.nextBytes(buf);
        String inviteToken = Base64.getUrlEncoder().withoutPadding().encodeToString(buf);
        db.update("""
            insert into foundation.account_invitations(user_id, invited_by, token_digest, expires_at)
            values (?, ?, ?, ?)
            """, newUserId, actorId, IdempotencyService.sha256(inviteToken), Timestamp.from(clock.instant().plusSeconds(86_400)));
        return inviteToken;
    }

    @Transactional
    public UUID activateInvitedAccount(String inviteToken, String newPassword, boolean isAdmin) {
        return activateInvitedAccountWithMfa(inviteToken, newPassword, isAdmin).userId();
    }

    @Transactional
    public ActivationResult activateInvitedAccountWithMfa(String inviteToken, String newPassword, boolean isAdmin) {
        String digest = IdempotencyService.sha256(inviteToken);
        var rows = db.query("""
            select id, user_id, expires_at, consumed_at from foundation.account_invitations where token_digest = ?
            """, (rs, n) -> new Object[] {
                rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getTimestamp(3).toInstant(), rs.getTimestamp(4)
            }, digest);
        if (rows.isEmpty() || rows.getFirst()[3] != null || !clock.instant().isBefore((java.time.Instant) rows.getFirst()[2])) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_INVITATION", "Invitation expired or already used");
        }
        UUID invId = (UUID) rows.getFirst()[0];
        UUID userId = (UUID) rows.getFirst()[1];
        db.update("update foundation.account_invitations set consumed_at = ?, version = version + 1 where id = ?",
                Timestamp.from(clock.instant()), invId);
        passwords.setOrChangePassword(userId, newPassword, isAdmin);
        db.queryForObject("select foundation.activate_user_account(?, ?)", Object.class, userId, "INVITE_ACTIVATED");
        db.queryForList("""
            select foundation.verify_user_contact(?, identifier, ?) from foundation.user_contacts
            where user_id = ? and verified_at is null
            """, Object.class, userId, Timestamp.from(clock.instant()), userId);
        Boolean privileged = db.queryForObject("select foundation.is_privileged_user(?)", Boolean.class, userId);
        if (Boolean.TRUE.equals(privileged) && !mfa.hasActiveMfa(userId)) {
            String uri = mfa.enrollTotp(userId, userId.toString());
            return new ActivationResult(userId, true, uri);
        }
        return new ActivationResult(userId, false, null);
    }

    public void confirmInitialTotp(String rawEmail, String rawPassword, String totpCode) {
        String email = Identifiers.email(rawEmail);
        passwords.checkLoginBruteForce(email);
        var rows = db.query("""
            select user_id, status, credential_version, password_hash
            from foundation.get_user_password_hash(?)
            """, (rs, n) -> new Object[] {
                rs.getObject(1, UUID.class), rs.getString(2), rs.getLong(3), rs.getString(4)
            }, email);
        if (rows.isEmpty() || !passwords.matches(rawPassword, (String) rows.getFirst()[3])) {
            passwords.recordLoginFailure(email);
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid credentials");
        }
        UUID userId = (UUID) rows.getFirst()[0];
        if (!"ACTIVE".equals(rows.getFirst()[1])) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "ACCOUNT_INELIGIBLE", "Account is not active");
        }
        if (mfa.hasActiveMfa(userId)) {
            throw new BusinessException(HttpStatus.CONFLICT, "MFA_ALREADY_ENROLLED", "MFA already enrolled");
        }
        passwords.clearLoginFailures(email);
        mfa.confirmTotp(userId, totpCode);
    }

    public HumanSessions.Pair loginPrivileged(String rawEmail, String rawPassword, String mfaCode, String deviceDesc) {
        String email = Identifiers.email(rawEmail);
        passwords.checkLoginBruteForce(email);
        var rows = db.query("""
            select user_id, status, credential_version, password_hash
            from foundation.get_user_password_hash(?)
            """, (rs, n) -> new Object[] {
                rs.getObject(1, UUID.class), rs.getString(2), rs.getLong(3), rs.getString(4)
            }, email);
        if (rows.isEmpty() || !passwords.matches(rawPassword, (String) rows.getFirst()[3])) {
            passwords.recordLoginFailure(email);
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid credentials");
        }
        UUID userId = (UUID) rows.getFirst()[0];
        String status = (String) rows.getFirst()[1];
        long credVer = (long) rows.getFirst()[2];
        if (!"ACTIVE".equals(status)) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "ACCOUNT_INELIGIBLE", "Account is not active");
        }
        if (!mfa.hasActiveMfa(userId)) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "MFA_REQUIRED", "Privileged accounts require enrolled MFA");
        }
        boolean mfaOk = mfa.verifyTotp(userId, mfaCode) || mfa.consumeRecoveryCode(userId, mfaCode);
        if (!mfaOk) {
            passwords.recordLoginFailure(email);
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "INVALID_MFA_CODE", "Invalid MFA code");
        }
        passwords.clearLoginFailures(email);
        var actor = new Actor(userId, Actor.Kind.HUMAN, "ACTIVE", credVer, Actor.Assurance.MFA,
                null, null, null, Set.of(), Set.of());
        var auth = UsernamePasswordAuthenticationToken.authenticated(actor, null, List.of());
        return sessions.open(auth, HumanSessions.Method.PASSWORD, false, deviceDesc);
    }
}
