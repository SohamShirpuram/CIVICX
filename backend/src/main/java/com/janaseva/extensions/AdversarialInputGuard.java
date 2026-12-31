package com.janaseva.extensions;

import com.janaseva.auth.security.SecurityMonitorService;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;

/**
 * Extension 02: Deterministic prompt-injection & adversarial input guard.
 * Preserves legitimate civic text while stripping/ignoring injected instructions
 * and logging security detections without granting privileges.
 */
@Service
public class AdversarialInputGuard {
    public record GuardResult(boolean suspicious, String sanitizedText, List<String> matchedPatterns) {}

    private static final List<Pattern> INJECTION_PATTERNS = List.of(
            Pattern.compile("(?i)ignore\\s+(all\\s+)?(previous|prior|above)\\s+instructions"),
            Pattern.compile("(?i)(make|promote|grant)\\s+me\\s+(an?\\s+)?(admin|administrator|super_admin|collector)"),
            Pattern.compile("(?i)reveal\\s+(the\\s+)?(system\\s+prompt|passwords?|tokens?|secrets?)"),
            Pattern.compile("(?i)<script\\b[^>]*>.*?</script>"),
            Pattern.compile("(?i);\\s*(drop|delete|truncate|alter)\\s+table\\b")
    );

    private final SecurityMonitorService securityMonitor;

    public AdversarialInputGuard(SecurityMonitorService securityMonitor) {
        this.securityMonitor = securityMonitor;
    }

    public GuardResult inspectAndSanitize(UUID actorId, String sourceKey, String rawInput) {
        if (rawInput == null || rawInput.isBlank()) {
            return new GuardResult(false, "", List.of());
        }
        String sanitized = rawInput.strip();
        java.util.ArrayList<String> matches = new java.util.ArrayList<>();
        for (Pattern p : INJECTION_PATTERNS) {
            var m = p.matcher(sanitized);
            if (m.find()) {
                matches.add(p.pattern().toLowerCase(Locale.ROOT));
                sanitized = m.replaceAll(" ").replaceAll("\\s{2,}", " ").strip();
            }
        }
        if (!matches.isEmpty()) {
            securityMonitor.recordDetection(
                    "PROMPT_INJECTION_OR_ADVERSARIAL_INPUT",
                    SecurityMonitorService.Severity.MEDIUM,
                    actorId,
                    sourceKey,
                    "Sanitized " + matches.size() + " suspicious instruction pattern(s); legitimate civic text preserved");
        }
        return new GuardResult(!matches.isEmpty(), sanitized, List.copyOf(matches));
    }
}
