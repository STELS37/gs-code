# Pure-GS Zero-Libc RFC 7517 JWK/JWKS, RFC 7638 Thumbprint & RFC 9052 COSE_Key Verifier

Standalone deterministic zero-libc ELF64 subsystem under `selfhost-pure-gs/integrations/jwk-cose-key-pure-gs/`.
Reuses `std/sha256.gs` read-only (zero edits to `std/`). Strict single-use linear `s:ints` passing and flat `iterate(...)` loops (zero recursion, zero nested `iterate`) per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.

## Artifacts

- `jwk_cose_key_pure_gs_gate.gs` — Pure-GS RFC 7517 JWK/JWKS validator, canonical RFC 7638 JWK Thumbprint builder (live `std/sha256.gs` + base64url no-pad), RFC 9052 `COSE_Key` map validator (`OKP` Ed25519/X25519, `EC2` P-256), and 38-check fail-closed self-gate
- `jwk_cose_key_pure_gs_gate.elf` — static zero-libc ELF64 (`108,970 B`, SHA-256 `6ff4c9b8e08675895a14eca7d76ed64cd458f7fa819f7d9b5508a73c927b55f7`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — SHA-256 checksums for source, binary, and README

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/jwk-cose-key-pure-gs/jwk_cose_key_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/jwk-cose-key-pure-gs/jwk_cose_key_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Coverage (38/38 PASS under `env -i PATH=""`)

- **Checks 1–14 (RFC 7517 JWK/JWKS):** valid `OKP` `Ed25519`, `OKP` `X25519`, `EC` `P-256`; reject invalid `kty`/`crv`, `kty`/`crv` mismatch, `alg`/`crv` mismatch, `use`/`crv` mismatch, `use`/`key_ops` mismatch, private `d` leak in public-key mode, bad coordinate length (incl. `OKP` with `y`, `EC` missing `y`), weak all-zero key, invalid base64url chars (`+`, `/`, `=`), duplicate `kid` in JWKS.
- **Checks 15–26 (RFC 7638 Thumbprint via `std/sha256.gs` + base64url no-pad):** canonical JSON builders (`OKP` Ed25519 79 B, `OKP` X25519 78 B, `EC` P-256 126 B), live SHA-256 & 43-char RFC 8037 golden thumbprint `kPrK_qmxVWaYVA9wwBF6Iuo3vVzz7TxHCTwXBygrS4k` (`Ed25519`), `u809Vppx5ixWMOohxWr2aM3m5bD0LQ67g_GPmubQus4` (`X25519`), `oKIywvGUpTVTyxMQ3bwIIeQUudfr_CkLMjCE19ECD-U` (`P-256`), 1-byte tamper rejects (`Ed25519` `x`, `P-256` `y`), non-canonical member order rejection, non-thumbprint member invariance, invalid `kty` reject.
- **Checks 27–38 (RFC 9052 `COSE_Key` map):** valid `OKP` `Ed25519`, `OKP` `X25519`, `EC2` `P-256`; reject duplicate integer label, unknown label (`99`), wrong value type, missing required label (`-3`/`-2`), `kty`/`crv` mismatch, `alg`/`crv` mismatch, private label `-4` (`d`) leak, weak all-zero `x`, bad coordinate length (`31`), unexpected `OKP` `-3` (`y`).

## Region Summary ABI (`s[7936..7943]`)

- `s[7936]` = `overall_ok` (`1`)
- `s[7937]` = `passed` (`38`)
- `s[7938]` = `total` (`38`)
- `s[7939]` = `first_fail` (`0`)
- `s[7940]` = `jwk_ok` (`1`, checks 1–14)
- `s[7941]` = `thumb_ok` (`1`, checks 15–26)
- `s[7942]` = `cose_ok` (`1`, checks 27–38)
- `s[7943]` = `magic` (`1247234891` = `0x4A574B4B` `JWKK`)
- `s[7944..7981]` = per-check `PASS(1)/FAIL(0)` flags (`1..38`)

2-run stdout SHA-256 parity (`env -i PATH=""`, 8-word geo header + 8192-word zeroed input): `b952bf4a237b39e5e279f2dd9d160ac8527e84442608e00df888e91ab73252c6` (`32,768 B`).
