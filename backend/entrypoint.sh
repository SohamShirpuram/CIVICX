#!/bin/sh
set -eu

if [ "${SPRING_PROFILES_ACTIVE:-prod}" = "prod" ] && [ -z "${JANA_PROD_KEYS:-}" ]; then
    if [ -z "${JANA_RSA_PRIVATE_KEY_BASE64:-}" ]; then
        echo "Missing required JANA_RSA_PRIVATE_KEY_BASE64 or JANA_PROD_KEYS" >&2
        exit 1
    fi
    KEY_DIR="/app/keys"
    umask 077
    if ! printf '%s' "$JANA_RSA_PRIVATE_KEY_BASE64" | tr -d '[:space:]' | base64 -d > "$KEY_DIR/active.pk8" 2>/dev/null; then
        rm -f "$KEY_DIR/active.pk8"
        echo "Invalid Base64 in JANA_RSA_PRIVATE_KEY_BASE64" >&2
        exit 1
    fi
    if [ ! -s "$KEY_DIR/active.pk8" ]; then
        rm -f "$KEY_DIR/active.pk8"
        echo "Decoded JANA_RSA_PRIVATE_KEY_BASE64 is empty" >&2
        exit 1
    fi
    chmod 600 "$KEY_DIR/active.pk8"
    export JANA_PROD_KEYS="$KEY_DIR"
    unset JANA_RSA_PRIVATE_KEY_BASE64
fi

exec java -XX:MaxRAMPercentage=48 -XX:ActiveProcessorCount=2 -Duser.timezone=UTC -jar /app/app.jar "$@"
