package com.janaseva.auth.rbac;

import com.janaseva.common.ApiResponse;
import com.janaseva.common.BusinessException;
import com.janaseva.common.FeatureFlags;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/**
 * Versioned Authentication & Session REST API (/api/v1/auth/**).
 */
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private final AuthService authService;
    private final HumanSessions sessions;
    private final PasswordService passwords;
    private final MfaService mfa;
    private final MachineAuthService machineAuth;
    private final FeatureFlags flags;

    public AuthController(AuthService authService, HumanSessions sessions, PasswordService passwords,
                          MfaService mfa, MachineAuthService machineAuth, FeatureFlags flags) {
        this.authService = authService;
        this.sessions = sessions;
        this.passwords = passwords;
        this.mfa = mfa;
        this.machineAuth = machineAuth;
        this.flags = flags;
    }

    public record RegisterReq(@NotBlank String email, @NotBlank String password) {}
    public record LoginReq(@NotBlank String email, @NotBlank String password, boolean rememberMe, String device) {}
    public record ChangePwdReq(@NotBlank String currentPassword, @NotBlank String newPassword) {}
    public record PrivilegedLoginReq(@NotBlank String email, @NotBlank String password, @NotBlank String mfaCode, String device) {}
    public record ProvisionReq(@NotBlank String email, @NotBlank String roleCode, @NotNull UUID municipalityId, UUID departmentId, UUID sectionId, UUID wardId, @NotBlank String code) {}
    public record ActivateReq(@NotBlank String inviteToken, @NotBlank String password, boolean admin) {}
    public record TotpConfirmReq(@NotBlank String code) {}
    public record InitialTotpConfirmReq(@NotBlank String email, @NotBlank String password, @NotBlank String code) {}
    public record RecoveryRegenReq(@NotBlank String currentPassword) {}
    public record MachineTokenReq(@NotBlank String clientId, @NotBlank String clientSecret) {}
    public record TokenResp(UUID sessionId, String accessToken, long expiresInSeconds) {}

    @GetMapping("/capabilities")
    public ApiResponse<Map<String, Boolean>> capabilities() {
        return ApiResponse.ok(Map.of(
                "emailOtp", false,
                "googleOAuth", false,
                "smsOtp", false,
                "whatsappOtp", false,
                "webauthn", flags.isAuthWebauthnEnabled(),
                "documentUpload", flags.isDocumentUploadEnabled()));
    }

    @GetMapping("/csrf")
    public ResponseEntity<ApiResponse<Map<String, String>>> csrf(
            org.springframework.security.web.csrf.CsrfToken token) {
        return ResponseEntity.ok()
                .header(org.springframework.http.HttpHeaders.CACHE_CONTROL, "no-store")
                .body(ApiResponse.ok(Map.of(
                        "headerName", token.getHeaderName(),
                        "token", token.getToken())));
    }

    @PostMapping("/citizen/register")
    public ResponseEntity<ApiResponse<AuthService.RegistrationResult>> register(
            @Valid @RequestBody RegisterReq req, HttpServletRequest http) {
        var res = authService.registerCitizen(req.email(), req.password(),
                http.getRemoteAddr(), http.getHeader("X-Forwarded-For"));
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(res));
    }

    @PostMapping("/citizen/login")
    public ResponseEntity<ApiResponse<TokenResp>> loginCitizen(@Valid @RequestBody LoginReq req) {
        var pair = authService.loginCitizenPassword(req.email(), req.password(), req.rememberMe(), req.device());
        return ResponseEntity.ok().headers(BrowserTokens.headers(pair))
                .body(ApiResponse.ok(new TokenResp(pair.session, pair.access, 900)));
    }

    @PostMapping("/password/change")
    public ApiResponse<Map<String, String>> change(@Valid @RequestBody ChangePwdReq req, Authentication auth) {
        Actor actor = (Actor) auth.getPrincipal();
        passwords.changePassword(actor.id(), req.currentPassword(), req.newPassword(), actor.assurance());
        return ApiResponse.ok(Map.of("status", "PASSWORD_CHANGED"));
    }

    @PostMapping("/guest/session")
    public ResponseEntity<ApiResponse<AuthService.GuestSession>> guestSession() {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(authService.createGuestSession()));
    }

    @PostMapping("/privileged/login")
    public ResponseEntity<ApiResponse<TokenResp>> loginPrivileged(@Valid @RequestBody PrivilegedLoginReq req) {
        var pair = authService.loginPrivileged(req.email(), req.password(), req.mfaCode(), req.device());
        return ResponseEntity.ok().headers(BrowserTokens.headers(pair))
                .body(ApiResponse.ok(new TokenResp(pair.session, pair.access, 900)));
    }

    @PostMapping("/officer/provision")
    @PreAuthorize("@access.directory()")
    public ResponseEntity<ApiResponse<Map<String, String>>> provision(@Valid @RequestBody ProvisionReq req, Authentication auth) {
        Actor actor = (Actor) auth.getPrincipal();
        authService.provisionOfficerOrAdmin(actor.id(), req.email(), req.roleCode(),
                req.municipalityId(), req.departmentId(), req.sectionId(), req.wardId(), req.code());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(Map.of("status", "INVITED")));
    }

    @PostMapping("/officer/activate")
    public ApiResponse<AuthService.ActivationResult> activate(@Valid @RequestBody ActivateReq req) {
        return ApiResponse.ok(authService.activateInvitedAccountWithMfa(req.inviteToken(), req.password(), req.admin()));
    }

    @PostMapping("/mfa/totp/confirm-initial")
    public ApiResponse<Map<String, String>> confirmInitialTotp(@Valid @RequestBody InitialTotpConfirmReq req) {
        authService.confirmInitialTotp(req.email(), req.password(), req.code());
        return ApiResponse.ok(Map.of("status", "MFA_ENABLED"));
    }

    @PostMapping("/refresh")
    public ResponseEntity<ApiResponse<TokenResp>> refresh(
            @CookieValue(name = "__Secure-jana-refresh", required = false) String refreshToken,
            @RequestHeader(name = "X-Session-ID", required = false) UUID sessionId) {
        var pair = sessions.rotate(sessionId, refreshToken);
        if (pair == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).headers(BrowserTokens.headers(null))
                    .body(ApiResponse.fail("INVALID_REFRESH", "Session expired or invalid"));
        }
        return ResponseEntity.ok().headers(BrowserTokens.headers(pair))
                .body(ApiResponse.ok(new TokenResp(pair.session, pair.access, 900)));
    }

    @GetMapping("/me")
    public ApiResponse<Map<String, Object>> me(Authentication auth) {
        if (!(auth.getPrincipal() instanceof Actor actor) || actor.kind() == Actor.Kind.SERVICE) {
            throw new org.springframework.web.server.ResponseStatusException(HttpStatus.FORBIDDEN, "HUMAN_OR_GUEST_ONLY");
        }
        sessions.touchCurrent();
        return ApiResponse.ok(Map.of(
                "id", actor.id(),
                "kind", actor.kind().name(),
                "status", actor.status(),
                "assurance", actor.assurance().name(),
                "sessionId", actor.session(),
                "roles", actor.roles().stream().map(Actor.Binding::role).distinct().sorted().toList()));
    }

    @GetMapping("/sessions")
    public ApiResponse<List<HumanSessions.Device>> listSessions() {
        sessions.touchCurrent();
        return ApiResponse.ok(sessions.devices());
    }

    @GetMapping("/login-history")
    public ApiResponse<List<HumanSessions.Login>> loginHistory() {
        sessions.touchCurrent();
        return ApiResponse.ok(sessions.history());
    }

    @DeleteMapping("/sessions/{id}")
    public ApiResponse<Map<String, Boolean>> revokeSession(@PathVariable UUID id) {
        return ApiResponse.ok(Map.of("revoked", sessions.remove(id)));
    }

    @PostMapping("/logout")
    public ResponseEntity<ApiResponse<Map<String, String>>> logout() {
        sessions.logout(false);
        return ResponseEntity.ok().headers(BrowserTokens.headers(null))
                .body(ApiResponse.ok(Map.of("status", "LOGGED_OUT")));
    }

    @PostMapping("/logout-all")
    public ResponseEntity<ApiResponse<Map<String, String>>> logoutAll() {
        sessions.logout(true);
        return ResponseEntity.ok().headers(BrowserTokens.headers(null))
                .body(ApiResponse.ok(Map.of("status", "ALL_LOGGED_OUT")));
    }

    @PostMapping("/mfa/totp/enroll")
    public ApiResponse<Map<String, String>> enrollTotp(Authentication auth) {
        Actor actor = (Actor) auth.getPrincipal();
        return ApiResponse.ok(Map.of("otpauthUri", mfa.enrollTotp(actor.id(), actor.id().toString())));
    }

    @PostMapping("/mfa/totp/confirm")
    public ApiResponse<Map<String, String>> confirmTotp(@Valid @RequestBody TotpConfirmReq req, Authentication auth) {
        Actor actor = (Actor) auth.getPrincipal();
        mfa.confirmTotp(actor.id(), req.code());
        return ApiResponse.ok(Map.of("status", "MFA_ENABLED"));
    }

    @PostMapping("/mfa/recovery/regenerate")
    public ApiResponse<List<String>> regenerateRecovery(
            @Valid @RequestBody RecoveryRegenReq req, Authentication auth) {
        Actor actor = (Actor) auth.getPrincipal();
        if (actor.assurance() != Actor.Assurance.MFA) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "MFA_REAUTH_REQUIRED", "MFA assurance required");
        }
        passwords.verifyCurrentPassword(actor.id(), req.currentPassword());
        return ApiResponse.ok(mfa.generateRecoveryCodes(actor.id()));
    }

    @PostMapping("/machine/token")
    public ApiResponse<MachineAuthService.MachineToken> machineToken(@Valid @RequestBody MachineTokenReq req) {
        return ApiResponse.ok(machineAuth.issueToken(req.clientId(), req.clientSecret()));
    }
}
