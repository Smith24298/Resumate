#!/usr/bin/env bash
#
# Generate a self-signed TLS certificate + private key for LOCAL/CI TESTING ONLY.
#
# WARNING: This certificate is self-signed and is NOT trusted by any client.
# It is intended exclusively for local development and CI smoke tests that
# exercise the HTTPS (port 443) path against localhost.
#
# The production frontend image does NOT generate a certificate (Agent 3 removes
# self-signed cert generation from the image). Production terminates TLS with
# externally mounted certificates. Never use the output of this script in
# production.
#
# Usage:
#   ./scripts/generate-self-signed-cert.sh                 # writes ./tests/certs
#   CERT_DIR=/tmp/smoke-certs ./scripts/generate-self-signed-cert.sh
#
# Outputs: server.crt and server.key into CERT_DIR.

set -euo pipefail

CERT_DIR="${CERT_DIR:-./tests/certs}"
CERT_FILE="${CERT_FILE:-$CERT_DIR/server.crt}"
KEY_FILE="${KEY_FILE:-$CERT_DIR/server.key}"
DAYS="${DAYS:-1}"
SUBJ="${SUBJ:-/CN=localhost}"

mkdir -p "$CERT_DIR"

# Reuse an existing cert/key pair so repeated runs are idempotent and fast.
if [[ -f "$CERT_FILE" && -f "$KEY_FILE" ]]; then
    echo "[generate-self-signed-cert] reusing existing cert at $CERT_FILE (local/CI testing only — not for production)"
    exit 0
fi

echo "[generate-self-signed-cert] generating self-signed cert + key into $CERT_DIR (local/CI testing only — not for production)"
openssl req -x509 -newkey rsa:2048 -nodes \
    -keyout "$KEY_FILE" \
    -out "$CERT_FILE" \
    -days "$DAYS" \
    -subj "$SUBJ" >/dev/null 2>&1

# The key is unencrypted; keep it unreadable by others even though it is test-only.
chmod 600 "$KEY_FILE"
chmod 644 "$CERT_FILE"

echo "[generate-self-signed-cert] wrote $CERT_FILE and $KEY_FILE"
