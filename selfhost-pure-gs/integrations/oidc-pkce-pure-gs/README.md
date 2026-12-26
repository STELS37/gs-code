# Pure-GS Zero-Libc OAuth 2.0 PKCE (RFC 7636) & OIDC Discovery/JWKS/ID-Token Gate

Standalone deterministic zero-libc ELF64 subsystem under `selfhost-pure-gs/integrations/oidc-pkce-pure-gs/`.
Reuses `std/sha256.gs` read-only (zero edits to `std/`). Strict single-use linear `s:ints` passing and pure `iterate(...)` loops (zero recursion) per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.

## Artifacts

- `oidc_pkce_pure_gs_gate.gs` — Pure-GS RFC 7636 PKCE (`S256`/strict `plain` reject/CT compare), OIDC Discovery HTTPS/issuer/userinfo validation, JWKS key selection & duplicate `kid` rejection, ID-token/callback guards (`state`, `nonce`, `iss`/`aud`/`exp`/`iat`/`nbf` skew bounds, `alg: none` reject, SHA-256 payload tamper check), and 36-check fail-closed self-gate
- `oidc_pkce_pure_gs_gate.elf` — static zero-libc ELF64 (`89,690 B`, SHA-256 `9e0e92b26975107c99c8023c5d7e7621e7165d33c335017ddc90e38e0fc62393`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — SHA-256 checksums for source, binary, and README

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/oidc-pkce-pure-gs/oidc_pkce_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/oidc-pkce-pure-gs/oidc_pkce_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Coverage (36/36 PASS under `env -i PATH=""`)

- **Checks 1–12 (RFC 7636 PKCE):** exact Appendix B `S256` vector (`dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk` -> `E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM`) using `std/sha256.gs` + base64url(no-pad), 128-byte max verifier, length `<43` / `>128` rejection, invalid char rejection (space, `/`, `+`, `=`), `plain` forbidden in strict mode / allowed in non-strict mode, 1-bit challenge tamper, wrong challenge length (`42`/`44`), unknown method rejection, and constant-time byte compare.
- **Checks 13–24 (OIDC Discovery & JWKS):** valid HTTPS discovery metadata (`issuer`, `authorization_endpoint`, `token_endpoint`, `jwks_uri`), issuer HTTP downgrade rejection, trailing-slash & host mismatch rejection, userinfo (`@`) & query/fragment rejection, endpoint HTTP/userinfo rejection, valid JWKS `kid`/`kty`/`use`/`alg` selection, duplicate `kid` rejection, and wrong `use`/`kty`/unknown `kid` rejection.
- **Checks 25–36 (ID-Token & Callback Guards):** callback `state` & `nonce` exact CT match / empty & mismatch rejection, valid ID-token claims (`iss`/`aud`/`nonce`/`exp`/`iat`/`nbf`/`skew=60`), `iss`/`aud` mismatch, `exp + skew <= now` boundary, future `iat`/`nbf`, out-of-bounds `clock_skew` (`-1`/`301`), `alg: "none"`/`"NONE"` rejection, and 1-bit tampered payload SHA-256 CT integrity rejection.

## Region Summary ABI (`s[7936..7943]`)

- `s[7936]` = `overall_ok` (`1`)
- `s[7937]` = `passed` (`36`)
- `s[7938]` = `total` (`36`)
- `s[7939]` = `last_fail` (`0`)
- `s[7940]` = `pkce_ok` (`1`)
- `s[7941]` = `oidc_jwks_ok` (`1`)
- `s[7942]` = `idtoken_ok` (`1`)
- `s[7943]` = `magic` (`1330201667` = `0x4F494443` `"OIDC"`)
- `s[7944..7979]` = per-check `PASS(1)/FAIL(0)` flags (`1..36`)

2-run stdout SHA-256 parity (`env -i PATH=""`, `<u64 len=8192>` + 8192 zeroed i32 words): `4017afe0e778dea3eebf86601742a0e84473388089fff581dfab300bd171627b` (`32,768 B`).
