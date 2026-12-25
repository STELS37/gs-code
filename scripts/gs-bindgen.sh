#!/bin/sh
# Pure-POSIX deterministic thin client binding generator for GS Frame Envelope v1 (GSE4).
# Reads canonical ABI constants verbatim from std/*.gs (zero C, zero Python, zero external deps)
# and emits ready-to-use client bindings for:
#   - HTTP/JSON client (gse4_http_json_client.mjs)
#   - AF_UNIX stream socket client (gse4_unix_sock_client.mjs)
#   - C-FFI header contract ONLY (gse4_service.h — no C implementation)
#   - WebAssembly linear-memory ABI stub (gse4_wasm_abi.wat)
#   - Machine-readable JSON schema descriptor (gse4_schema.json)
#   - Deterministic checksums (SHA256SUMS)
set -eu

ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
OUT_DIR="$ROOT/bindings/gse4"
CHECK_ONLY=0

while [ $# -gt 0 ]; do
  case "$1" in
    --out-dir) shift; [ $# -gt 0 ] || { echo "ERR: --out-dir requires a path" >&2; exit 2; }; OUT_DIR="$1" ;;
    --check) CHECK_ONLY=1 ;;
    -h|--help) echo "Usage: scripts/gs-bindgen.sh [--out-dir <dir>] [--check]"; exit 0 ;;
    *) echo "ERR: unknown argument: $1" >&2; exit 2 ;;
  esac
  shift
done

extract_const() {
  _file="$1"; _fn="$2"
  _val="$(awk -v fn="$_fn" '$1=="fn" && index($2,fn "()")==1 {for(i=1;i<=NF;i++) if($i=="="){v=$(i+1); sub(/;.*$/,"",v); print v; exit}}' "$_file")"
  [ -n "$_val" ] || { echo "ERR: missing constant $_fn in $_file" >&2; exit 1; }
  printf '%s' "$_val"
}

F_ENV="$ROOT/std/frame-envelope.gs"
F_SCHEMA="$ROOT/std/frame_envelope_schema.gs"
F_HTTP="$ROOT/std/bindgen_http_json.gs"
F_UNIX="$ROOT/std/bindgen_unix_sock.gs"
F_CFFI="$ROOT/std/bindgen_c_ffi.gs"
F_WASM="$ROOT/std/bindgen_wasm.gs"
for f in "$F_ENV" "$F_SCHEMA" "$F_HTTP" "$F_UNIX" "$F_CFFI" "$F_WASM"; do [ -f "$f" ] || { echo "ERR: missing $f" >&2; exit 1; }; done

MAGIC="$(extract_const "$F_ENV" fenv_magic)"
VERSION="$(extract_const "$F_ENV" fenv_version)"
RESP_CAP="$(extract_const "$F_SCHEMA" fschema_resp_cap)"
HDR_CAP="$(extract_const "$F_SCHEMA" fschema_hdr_cap)"
REQ_CAP="$(extract_const "$F_SCHEMA" fschema_req_cap)"
AUTH_CAP="$(extract_const "$F_SCHEMA" fschema_auth_cap)"
WORD_BYTES="$(extract_const "$F_SCHEMA" fschema_word_bytes)"
HDR_MIN_WORDS="$(extract_const "$F_SCHEMA" fschema_hdr_min_words)"
AUTH_MIN_WORDS="$(extract_const "$F_SCHEMA" fschema_auth_min_words)"
CAP_READ="$(extract_const "$F_SCHEMA" fschema_cap_read)"
CAP_WRITE="$(extract_const "$F_SCHEMA" fschema_cap_write)"
CAP_EXEC="$(extract_const "$F_SCHEMA" fschema_cap_exec)"
CAP_ADMIN="$(extract_const "$F_SCHEMA" fschema_cap_admin)"
CAP_NET="$(extract_const "$F_SCHEMA" fschema_cap_net)"
CAP_ALL="$(extract_const "$F_SCHEMA" fschema_cap_all)"
HTTP_MAX_BODY="$(extract_const "$F_HTTP" bhttp_max_body_bytes)"
UNIX_MAX_PATH="$(extract_const "$F_UNIX" busock_max_path_len)"
UNIX_O_NOFOLLOW="$(extract_const "$F_UNIX" busock_o_nofollow)"
UNIX_PREFIX_BYTES="$(extract_const "$F_UNIX" busock_frame_prefix_bytes)"
UNIX_MAX_FRAME="$(extract_const "$F_UNIX" busock_max_frame_bytes)"
CFFI_ARG_COUNT="$(extract_const "$F_CFFI" bcffi_arg_count)"
CFFI_WORD_ALIGN="$(extract_const "$F_CFFI" bcffi_word_align)"
WASM_PAGE_BYTES="$(extract_const "$F_WASM" bwasm_page_bytes)"
WASM_RESP_OFF="$(extract_const "$F_WASM" bwasm_resp_offset)"
WASM_HDR_OFF="$(extract_const "$F_WASM" bwasm_hdr_offset)"
WASM_REQ_OFF="$(extract_const "$F_WASM" bwasm_req_offset)"
WASM_AUTH_OFF="$(extract_const "$F_WASM" bwasm_auth_offset)"
WASM_TOTAL_BYTES="$(extract_const "$F_WASM" bwasm_total_bytes)"

STAGE="$(mktemp -d "${TMPDIR:-/tmp}/gs-bindgen.XXXXXX")"
trap 'rm -rf "$STAGE"' EXIT

cat > "$STAGE/gse4_schema.json" <<JSON
{
  "schema": "gs-frame-envelope-v1",
  "magic": $MAGIC,
  "magic_ascii": "GSE4",
  "version": $VERSION,
  "word_bytes": $WORD_BYTES,
  "regions": {
    "resp": { "index": 0, "cap_words": $RESP_CAP, "offset_bytes": $WASM_RESP_OFF },
    "hdr":  { "index": 1, "cap_words": $HDR_CAP, "offset_bytes": $WASM_HDR_OFF, "min_words": $HDR_MIN_WORDS },
    "req":  { "index": 2, "cap_words": $REQ_CAP, "offset_bytes": $WASM_REQ_OFF },
    "auth": { "index": 3, "cap_words": $AUTH_CAP, "offset_bytes": $WASM_AUTH_OFF, "min_words": $AUTH_MIN_WORDS }
  },
  "capabilities": { "READ": $CAP_READ, "WRITE": $CAP_WRITE, "EXEC": $CAP_EXEC, "ADMIN": $CAP_ADMIN, "NET": $CAP_NET, "ALL": $CAP_ALL },
  "status_codes": {
    "0": { "name": "OK", "http": 200, "errno": 0 },
    "1": { "name": "ENV_ERR_BAD_MAGIC", "http": 400, "errno": -22 },
    "2": { "name": "ENV_ERR_BAD_VERSION", "http": 400, "errno": -22 },
    "3": { "name": "ENV_ERR_BOUNDS", "http": 413, "errno": -75 },
    "4": { "name": "ENV_ERR_BAD_OPCODE", "http": 400, "errno": -38 },
    "5": { "name": "ENV_ERR_CAP_DENIED", "http": 403, "errno": -13 },
    "6": { "name": "ENV_ERR_EXPIRED", "http": 408, "errno": -110 },
    "7": { "name": "ENV_ERR_AUTH_TAG", "http": 401, "errno": -1 }
  },
  "transports": {
    "http_json": { "max_body_bytes": $HTTP_MAX_BODY, "content_type": "application/json" },
    "unix_sock": { "max_path_len": $UNIX_MAX_PATH, "o_nofollow": $UNIX_O_NOFOLLOW, "frame_prefix_bytes": $UNIX_PREFIX_BYTES, "max_frame_bytes": $UNIX_MAX_FRAME },
    "c_ffi": { "arg_count": $CFFI_ARG_COUNT, "word_align": $CFFI_WORD_ALIGN, "abi": "sysv64" },
    "wasm": { "page_bytes": $WASM_PAGE_BYTES, "total_bytes": $WASM_TOTAL_BYTES }
  }
}
JSON

cat > "$STAGE/gse4_http_json_client.mjs" <<JS
// AUTO-GENERATED by scripts/gs-bindgen.sh from std/frame-envelope.gs & std/bindgen_http_json.gs
export const GSE4_MAGIC = $MAGIC;
export const GSE4_VERSION = $VERSION;
export const GSE4_RESP_CAP = $RESP_CAP;
export const GSE4_HDR_CAP = $HDR_CAP;
export const GSE4_REQ_CAP = $REQ_CAP;
export const GSE4_AUTH_CAP = $AUTH_CAP;
export const GSE4_HDR_MIN_WORDS = $HDR_MIN_WORDS;
export const GSE4_AUTH_MIN_WORDS = $AUTH_MIN_WORDS;
export const GSE4_WORD_BYTES = $WORD_BYTES;
export const GSE4_HTTP_MAX_BODY_BYTES = $HTTP_MAX_BODY;
export const GSE4_CAP = Object.freeze({ READ: $CAP_READ, WRITE: $CAP_WRITE, EXEC: $CAP_EXEC, ADMIN: $CAP_ADMIN, NET: $CAP_NET, ALL: $CAP_ALL });
export const GSE4_HTTP_STATUS = Object.freeze({ 0: 200, 1: 400, 2: 400, 3: 413, 4: 400, 5: 403, 6: 408, 7: 401 });
export function gse4HttpStatus(s) { return Object.prototype.hasOwnProperty.call(GSE4_HTTP_STATUS, s) ? GSE4_HTTP_STATUS[s] : 500; }
export function gse4SliceChecksum(req) { let a = 0; for (let i = 0; i < req.length; i++) a = (a + (req[i] | 0) * (i + 1)) | 0; return a; }
export function gse4ExpectedTag({ opcode, nonce, req, principalId, roleLevel, grantedCapMask }) {
  return 131 + principalId * 17 + roleLevel * 29 + grantedCapMask * 7 + nonce * 13 + opcode * 19 + gse4SliceChecksum(req);
}
export function gse4WireBytes(reqLen, authLen) {
  if (reqLen < 0 || reqLen > GSE4_REQ_CAP || authLen < GSE4_AUTH_MIN_WORDS || authLen > GSE4_AUTH_CAP) return -1;
  return (GSE4_HDR_MIN_WORDS + reqLen + authLen) * GSE4_WORD_BYTES;
}
export function gse4JsonBudgetBytes(reqLen, authLen) { const wb = gse4WireBytes(reqLen, authLen); return wb < 0 ? -1 : 128 + wb * 4; }
export function gse4BuildEnvelope({ opcode, req = [], reqCapMask = GSE4_CAP.READ, nonce = 1, deadlineEpoch = 0, principalId = 1, roleLevel = 1, grantedCapMask = GSE4_CAP.READ, nowEpoch = 0, authLen = GSE4_AUTH_MIN_WORDS }) {
  if (req.length > GSE4_REQ_CAP || authLen < GSE4_AUTH_MIN_WORDS || authLen > GSE4_AUTH_CAP) throw new RangeError("GSE4_BOUNDS");
  const tokenTag = gse4ExpectedTag({ opcode, nonce, req, principalId, roleLevel, grantedCapMask });
  return { hdr: [GSE4_MAGIC, GSE4_VERSION, opcode, req.length, authLen, reqCapMask, nonce, deadlineEpoch], req: Array.from(req, (v) => v | 0), auth: [principalId, roleLevel, grantedCapMask, nowEpoch, tokenTag] };
}
export async function gse4HttpCall(url, params, { timeoutMs = 5000, fetchImpl = fetch } = {}) {
  const body = JSON.stringify(gse4BuildEnvelope(params));
  const bodyBytes = Buffer.byteLength(body, "utf8");
  if (bodyBytes > GSE4_HTTP_MAX_BODY_BYTES) throw new RangeError("GSE4_HTTP_BODY_TOO_LARGE");
  const res = await fetchImpl(url, { method: "POST", headers: { "content-type": "application/json", "content-length": String(bodyBytes) }, body, signal: AbortSignal.timeout(timeoutMs) });
  const text = await res.text();
  if (Buffer.byteLength(text, "utf8") > GSE4_HTTP_MAX_BODY_BYTES) throw new RangeError("GSE4_HTTP_RESPONSE_TOO_LARGE");
  return { httpStatus: res.status, data: JSON.parse(text) };
}
JS

cat > "$STAGE/gse4_unix_sock_client.mjs" <<JS
// AUTO-GENERATED by scripts/gs-bindgen.sh from std/frame-envelope.gs & std/bindgen_unix_sock.gs
import net from "node:net";
import { gse4BuildEnvelope, gse4WireBytes, GSE4_WORD_BYTES } from "./gse4_http_json_client.mjs";
export const GSE4_UNIX_MAX_PATH_LEN = $UNIX_MAX_PATH;
export const GSE4_UNIX_O_NOFOLLOW = $UNIX_O_NOFOLLOW;
export const GSE4_UNIX_PREFIX_BYTES = $UNIX_PREFIX_BYTES;
export const GSE4_UNIX_MAX_FRAME_BYTES = $UNIX_MAX_FRAME;
export function gse4UnixValidatePath(sockPath) {
  const len = Buffer.byteLength(sockPath, "utf8");
  if (len < 1 || len > GSE4_UNIX_MAX_PATH_LEN) throw new RangeError("GSE4_UNIX_PATH_BOUNDS");
  return len;
}
export function gse4UnixPackFrame(params) {
  const env = gse4BuildEnvelope(params);
  const wb = gse4WireBytes(env.req.length, env.hdr[4]);
  if (wb < 0 || GSE4_UNIX_PREFIX_BYTES + wb > GSE4_UNIX_MAX_FRAME_BYTES) throw new RangeError("GSE4_UNIX_FRAME_BOUNDS");
  const buf = Buffer.alloc(GSE4_UNIX_PREFIX_BYTES + wb);
  buf.writeUInt32LE(wb, 0);
  let off = GSE4_UNIX_PREFIX_BYTES;
  for (const w of env.hdr) { buf.writeInt32LE(w | 0, off); off += GSE4_WORD_BYTES; }
  for (const w of env.req) { buf.writeInt32LE(w | 0, off); off += GSE4_WORD_BYTES; }
  for (const w of env.auth) { buf.writeInt32LE(w | 0, off); off += GSE4_WORD_BYTES; }
  return buf;
}
export function gse4UnixCall(sockPath, params, { timeoutMs = 5000 } = {}) {
  gse4UnixValidatePath(sockPath);
  const frame = gse4UnixPackFrame(params);
  return new Promise((resolve, reject) => {
    const sock = net.createConnection({ path: sockPath });
    const chunks = [];
    const timer = setTimeout(() => sock.destroy(new Error("GSE4_UNIX_TIMEOUT")), timeoutMs);
    sock.on("connect", () => sock.write(frame));
    sock.on("data", (c) => chunks.push(c));
    sock.on("error", (err) => { clearTimeout(timer); reject(err); });
    sock.on("end", () => {
      clearTimeout(timer);
      const raw = Buffer.concat(chunks);
      if (raw.length < GSE4_UNIX_PREFIX_BYTES) return reject(new Error("GSE4_UNIX_SHORT_FRAME"));
      const plen = raw.readUInt32LE(0);
      if (plen > GSE4_UNIX_MAX_FRAME_BYTES || raw.length < GSE4_UNIX_PREFIX_BYTES + plen) return reject(new Error("GSE4_UNIX_BAD_FRAME_LEN"));
      const words = new Int32Array(plen / GSE4_WORD_BYTES);
      for (let i = 0; i < words.length; i++) words[i] = raw.readInt32LE(GSE4_UNIX_PREFIX_BYTES + i * GSE4_WORD_BYTES);
      resolve(words);
    });
  });
}
JS

cat > "$STAGE/gse4_service.h" <<HDR
/* AUTO-GENERATED by scripts/gs-bindgen.sh — CONTRACT DECLARATION ONLY (zero C implementation) */
#ifndef GS_GSE4_SERVICE_H
#define GS_GSE4_SERVICE_H
#include <stddef.h>
#include <stdint.h>
#define GSE4_MAGIC          ${MAGIC}u
#define GSE4_VERSION        ${VERSION}u
#define GSE4_RESP_CAP       ${RESP_CAP}u
#define GSE4_HDR_CAP        ${HDR_CAP}u
#define GSE4_REQ_CAP        ${REQ_CAP}u
#define GSE4_AUTH_CAP       ${AUTH_CAP}u
#define GSE4_HDR_MIN_WORDS  ${HDR_MIN_WORDS}u
#define GSE4_AUTH_MIN_WORDS ${AUTH_MIN_WORDS}u
#define GSE4_WORD_BYTES     ${WORD_BYTES}u
#define GSE4_WORD_ALIGN     ${CFFI_WORD_ALIGN}u
#define GSE4_ARG_COUNT      ${CFFI_ARG_COUNT}u
enum gse4_cap_bits { GSE4_CAP_READ = ${CAP_READ}, GSE4_CAP_WRITE = ${CAP_WRITE}, GSE4_CAP_EXEC = ${CAP_EXEC}, GSE4_CAP_ADMIN = ${CAP_ADMIN}, GSE4_CAP_NET = ${CAP_NET}, GSE4_CAP_ALL = ${CAP_ALL} };
enum gse4_status { GSE4_OK = 0, GSE4_ERR_BAD_MAGIC = 1, GSE4_ERR_BAD_VERSION = 2, GSE4_ERR_BOUNDS = 3, GSE4_ERR_BAD_OPCODE = 4, GSE4_ERR_CAP_DENIED = 5, GSE4_ERR_EXPIRED = 6, GSE4_ERR_AUTH_TAG = 7 };
static inline int gse4_status_to_errno(int s) {
    switch (s) {
        case GSE4_OK: return 0; case GSE4_ERR_BAD_MAGIC: case GSE4_ERR_BAD_VERSION: return -22;
        case GSE4_ERR_BOUNDS: return -75; case GSE4_ERR_BAD_OPCODE: return -38;
        case GSE4_ERR_CAP_DENIED: return -13; case GSE4_ERR_EXPIRED: return -110;
        case GSE4_ERR_AUTH_TAG: return -1; default: return -5;
    }
}
typedef int (*gse4_dispatch_fn)(int32_t *resp, size_t resp_cap, const int32_t *hdr, size_t hdr_cap, const int32_t *req, size_t req_cap, const int32_t *auth, size_t auth_cap);
#endif
HDR

cat > "$STAGE/gse4_wasm_abi.wat" <<WAT
;; AUTO-GENERATED by scripts/gs-bindgen.sh from std/bindgen_wasm.gs
(module
  (memory (export "memory") 1)
  (global (export "GSE4_MAGIC") i32 (i32.const $MAGIC))
  (global (export "GSE4_VERSION") i32 (i32.const $VERSION))
  (global (export "GSE4_RESP_OFFSET") i32 (i32.const $WASM_RESP_OFF))
  (global (export "GSE4_HDR_OFFSET") i32 (i32.const $WASM_HDR_OFF))
  (global (export "GSE4_REQ_OFFSET") i32 (i32.const $WASM_REQ_OFF))
  (global (export "GSE4_AUTH_OFFSET") i32 (i32.const $WASM_AUTH_OFF))
  (global (export "GSE4_TOTAL_BYTES") i32 (i32.const $WASM_TOTAL_BYTES))
  (func (export "gse4_mem_ok") (param \$mem_bytes i32) (result i32)
    (i32.and (i32.ge_u (local.get \$mem_bytes) (i32.const $WASM_TOTAL_BYTES)) (i32.eqz (i32.rem_u (local.get \$mem_bytes) (i32.const $WASM_PAGE_BYTES)))))
  (func (export "gse4_offset_ok") (param \$off i32) (param \$words i32) (param \$mem_bytes i32) (result i32)
    (if (result i32) (i32.and (i32.eqz (i32.and (local.get \$off) (i32.const 3))) (i32.le_u (i32.add (local.get \$off) (i32.mul (local.get \$words) (i32.const $WORD_BYTES))) (local.get \$mem_bytes))) (then (i32.const 1)) (else (i32.const 0))))
)
WAT

(cd "$STAGE" && LC_ALL=C sha256sum gse4_schema.json gse4_http_json_client.mjs gse4_unix_sock_client.mjs gse4_service.h gse4_wasm_abi.wat > SHA256SUMS)

if [ "$CHECK_ONLY" -eq 1 ]; then
  for f in gse4_schema.json gse4_http_json_client.mjs gse4_unix_sock_client.mjs gse4_service.h gse4_wasm_abi.wat SHA256SUMS; do
    cmp -s "$STAGE/$f" "$OUT_DIR/$f" || { echo "GS_BINDGEN_CHECK=FAIL mismatch=$f" >&2; exit 1; }
  done
  echo "GS_BINDGEN_CHECK=PASS (5 bindings + SHA256SUMS byte-exact)"
else
  mkdir -p "$OUT_DIR"
  cp "$STAGE"/gse4_schema.json "$STAGE"/gse4_http_json_client.mjs "$STAGE"/gse4_unix_sock_client.mjs "$STAGE"/gse4_service.h "$STAGE"/gse4_wasm_abi.wat "$STAGE"/SHA256SUMS "$OUT_DIR/"
  echo "GS_BINDGEN_EMIT=OK out_dir=$OUT_DIR"
fi
