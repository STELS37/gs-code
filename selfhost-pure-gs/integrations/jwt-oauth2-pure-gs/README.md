# Pure-GS Zero-Libc RFC 7515/7519 JWT/JWS (HS256) & OAuth2 Bearer Gate

Standalone deterministic zero-libc ELF64 subsystem under `selfhost-pure-gs/integrations/jwt-oauth2-pure-gs/`.
Reuses `std/jwt_compact.gs`, `std/hmac.gs`, `std/sha256.gs`, `std/base64.gs`, and `std/json.gs` (read-only).
Pure `iterate(...)` loops (zero recursion) and single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.

## Artifacts

- `jwt_oauth2_pure_gs_gate.gs` — Pure-GS implementation and 30-check fail-closed self-gate
- `jwt_oauth2_pure_gs_gate.elf` — static zero-libc ELF64 (`219,514 B`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — SHA-256 checksums for source, binary, and README

## Build

```sh
gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/jwt-oauth2-pure-gs/jwt_oauth2_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/jwt-oauth2-pure-gs/jwt_oauth2_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Coverage (30/30 PASS under `env -i PATH=""`)

- **Checks 1–10 (Roundtrip, Claims, Bearer & Skew):** valid HS256 JWT encode/verify roundtrip with constant-time HMAC-SHA256 (`std_hmac_ct_eq_32`), RFC 7519 claims (`iss`/`aud`/`exp`/`nbf`/`sub`/`jti`), RFC 6750/7235 `Authorization: Bearer` parsing (including case-insensitive `bearer`), exact `nbf`/`exp` clock-skew boundary checks (`skew=60`, max `skew=300`), `std/jwt_compact` scalar layout validator, and `std/json` streaming validation (including truncated JSON rejection).
- **Checks 11–19 (Algorithm Confusion, Tamper & Signature Rejections):** fail-closed rejection of `alg: "none"`, `alg: "NONE"`, `alg: "RS256"` key confusion, `alg: "HS384"`, smuggled `"kid":"HS256"` under `alg: "RS256"`, 1-bit header/payload/signature tamper, and wrong HMAC signing key (1-bit key flip).
- **Checks 20–30 (Claims, Base64url, Trailing Garbage & CRLF Injection Rejections):** fail-closed rejection of expired `exp`, not-yet-valid `nbf`, out-of-bounds clock skew (`-1`, `301`), wrong `iss`, wrong `aud`, empty `sub`, invalid Base64url characters (`+`, `/`, `=` padding), invalid Base64url length (`rem4 == 1`), trailing garbage (extra `.x` segment and trailing ` xy` in Bearer header), CRLF/NUL header injection (`\r\n`, `\0`), and malformed/wrong Authorization schemes (`Aearer`, empty `Bearer `, missing space `Bearerx`).

## Region Summary ABI (`s[7936..7943]`)

- `s[7936]` = `overall_ok` (`1`)
- `s[7937]` = `passed` (`30`)
- `s[7938]` = `total` (`30`)
- `s[7939]` = `last_fail` (`0`)
- `s[7940]` = `roundtrip_bearer_ok` (`1`)
- `s[7941]` = `alg_tamper_neg_ok` (`1`)
- `s[7942]` = `claims_b64_neg_ok` (`1`)
- `s[7943]` = `magic` (`1247237170` = `0x4A575432` `"JWT2"`)
- `s[7944..7973]` = per-check `PASS(1)/FAIL(0)` flags (`1..30`)

2-run stdout SHA-256 parity (`env -i PATH=""`, `<u64 len=8192>` + 8192 zeroed words): `4036e7eac295df38d352da0cf9ea78c47e4fc398986de45001544a64e5927990` (`32,768 B`).
