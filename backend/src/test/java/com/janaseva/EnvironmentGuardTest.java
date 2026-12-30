package com.janaseva;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import static org.junit.jupiter.api.Assertions.*;

class EnvironmentGuardTest {
    @Test void productionRejectsIncompleteConfiguration() {
        var env = new MockEnvironment();
        assertThrows(IllegalStateException.class, () -> new EnvironmentGuard(env));
        env.setActiveProfiles("prod", "dev");
        assertThrows(IllegalStateException.class, () -> new EnvironmentGuard(env));
    }
    @Test void productionAcceptsOnlyVerifiedTransports() {
        var env = new MockEnvironment();
        env.setActiveProfiles("prod");
        for (String key : java.util.List.of("JANA_DB_PASSWORD", "JANA_MIGRATION_PASSWORD",
                "JANA_REDIS_PASSWORD", "JANA_PG_HOST", "JANA_DATABASE", "JANA_REDIS_HOST"))
            env.setProperty(key, "fixture");
        String url = "jdbc:postgresql://fixture:5432/fixture?sslmode=verify-full&connectTimeout=4&socketTimeout=10";
        env.setProperty("spring.datasource.url", url);
        env.setProperty("spring.data.redis.ssl.enabled", "true");
        assertDoesNotThrow(() -> new EnvironmentGuard(env));
        env.setProperty("spring.datasource.url", url + "&sslmode=disable");
        assertThrows(IllegalStateException.class, () -> new EnvironmentGuard(env));
        env.setProperty("spring.datasource.url", url);
        env.setProperty("spring.flyway.url", "jdbc:postgresql://fixture/db");
        assertThrows(IllegalStateException.class, () -> new EnvironmentGuard(env));
        env.setProperty("spring.flyway.url", url);
        env.setProperty("spring.data.redis.url", "redis://fixture");
        assertThrows(IllegalStateException.class, () -> new EnvironmentGuard(env));

        var valid = new MockEnvironment();
        valid.setActiveProfiles("prod");
        for (String key : java.util.List.of("JANA_DB_PASSWORD", "JANA_MIGRATION_PASSWORD",
                "JANA_REDIS_PASSWORD", "JANA_PG_HOST", "JANA_DATABASE", "JANA_REDIS_HOST"))
            valid.setProperty(key, "fixture");
        String defaultJavaSslUrl = "jdbc:postgresql://fixture:5432/fixture?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory&connectTimeout=4&socketTimeout=10";
        valid.setProperty("spring.datasource.url", defaultJavaSslUrl);
        valid.setProperty("spring.flyway.url", defaultJavaSslUrl);
        valid.setProperty("spring.data.redis.ssl.enabled", "true");
        assertDoesNotThrow(() -> new EnvironmentGuard(valid));

        for (String badUrl : java.util.List.of(
                "jdbc:postgresql://fixture:5432/fixture?sslmode=require&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory&connectTimeout=4&socketTimeout=10",
                "jdbc:postgresql://fixture:5432/fixture?sslmode=verify-full&sslfactory=org.postgresql.ssl.NonValidatingFactory&connectTimeout=4&socketTimeout=10",
                "jdbc:postgresql://fixture:5432/fixture?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory&sslfactory=org.postgresql.ssl.NonValidatingFactory&connectTimeout=4&socketTimeout=10",
                defaultJavaSslUrl + "&sslmode=disable")) {
            valid.setProperty("spring.datasource.url", badUrl);
            valid.setProperty("spring.flyway.url", badUrl);
            assertThrows(IllegalStateException.class, () -> new EnvironmentGuard(valid));
        }
    }
}
