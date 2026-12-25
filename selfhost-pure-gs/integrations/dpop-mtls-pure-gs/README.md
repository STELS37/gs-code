# Pure-GS Zero-Libc RFC 9449 DPoP, RFC 8705 mTLS Binding & RFC 7009 Revocation

Standalone deterministic zero-libc ELF64 subsystem under `selfhost-pure-gs/integrations/dpop-mtls-pure-gs/`.
Reuses `std/sha256.gs` read-only (zero edits to `std/`). Strict single-use linear `s:ints` passing and flat `iterate(...)` loops (zero recursion, zero nested `iterate`) per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.

## Artifacts

- `dpop_mtls_pure_gs_gate.gs` — Pure-GS implementation of:
  - **RFC 9449 DPoP proof-of-possession**: `typ == "dpop+jwt"`, asymmetric `alg` allowlist (`ES256`/`EdDSA`/`RS256`, rejecting `none`/`HS256`), `jwk` public-only check (rejecting private `d` and missing `jwk`), exact `htm` match, exact `htu` match rejecting query (`?`), fragment (`#`), and control/space bytes, `iat` clock-skew bounds, 8-slot FIFO `jti` replay cache with eviction reuse, and `ath` (`base64url_no_pad(SHA-256(access_token))` via `std/sha256.gs`).
  - **RFC 8705 mTLS certificate-bound token**: computes `x5t#S256` thumbprint (`base64url_no_pad(SHA-256(der_cert))`) and performs constant-time XOR-accumulator comparison against `cnf.x5t#S256`, failing closed on mismatch or missing cert/binding.
  - **RFC 7009 token revocation state machine**: `ACTIVE(1) -> REVOKED(2) / EXPIRED(3)` with idempotent revoke (preserving original `revoked_at`, allowing revoke of `EXPIRED` and unknown tokens per RFC 7009 §2.2) and fail-closed post-revoke rejection.
- `dpop_mtls_pure_gs_gate.elf` — static zero-libc ELF64 (`66,826 B`, SHA-256 `05e2ce0ee293b66470b81f35cd41a558e3084a54bd52b72fe7901c9608f784de`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — SHA-256 checksums for source, binary, and README

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dpop-mtls-pure-gs/dpop_mtls_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dpop-mtls-pure-gs/dpop_mtls_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Coverage (38/38 PASS under `env -i PATH=""`)

- **Checks 1–16 (RFC 9449 DPoP):** `typ` exact/reject/case-mismatch, `alg` `ES256`/`EdDSA` accept & `none`/`HS256` reject, `jwk` public accept & private `d` reject, `htm` match/mismatch, `htu` exact/query/fragment reject, `iat` clock-skew pass/past/future reject, `jti` FIFO replay cache insert + replay reject + eviction reuse.
- **Checks 17–26 (`ath` & RFC 8705 mTLS `cnf.x5t#S256`):** 43-char RFC 4648 §5 base64url no-pad verification, valid `ath` via `std/sha256.gs`, tampered access token reject, bad length reject (42/44), constant-time compare equal vs 1-bit diff, valid mTLS cert binding, 1-byte tampered DER cert reject, missing `cnf.x5t#S256` reject, missing client DER cert reject, swapped thumbprint reject.
- **Checks 27–38 (RFC 7009 Revocation & Full E2E):** `ACTIVE` state check, valid pre-`exp` use, `EXPIRED` transition at `exp`, `REVOKED` transition, post-revoke use reject, idempotent revoke preserving `revoked_at`, revoke on `EXPIRED` and unknown token idempotency, plus 4 full E2E DPoP+`ath`+mTLS+Revocation flows (valid PASS, `jti` replay reject, mismatched mTLS cert reject, post-revoke token reject).

## Region Summary ABI (`s[7936..7943]`)

- `s[7936]` = `overall_ok` (`1`)
- `s[7937]` = `passed` (`38`)
- `s[7938]` = `total` (`38`)
- `s[7939]` = `first_fail` (`0`)
- `s[7940]` = `dpop_ok` (`1`, checks 1–16)
- `s[7941]` = `mtls_ok` (`1`, checks 17–26)
- `s[7942]` = `revocation_e2e_ok` (`1`, checks 27–38)
- `s[7943]` = `magic` (`1146113872` = `0x44504F50` `DPOP`)
- `s[7944..7981]` = per-check `PASS(1)/FAIL(0)` flags (`1..38`)

2-run stdout SHA-256 parity (`env -i PATH=""`, 8-word geo header + 8192-word zeroed input): `eb5094dc81b808a28e1676fe0fde190f0320c24f0218b2cf4577619a4947ddc8` (`32,768 B`, `736–742 ms`).
