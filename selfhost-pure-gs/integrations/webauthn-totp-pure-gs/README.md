# WebAuthn / FIDO2 + HOTP / TOTP Pure-GS Verifier Gate

Standalone, deterministic, zero-libc Pure-GS subsystem implementing RFC 4226 HOTP, RFC 6238 TOTP (HMAC-SHA-256 via read-only `std/sha256.gs`), constant-time verification with drift window and anti-replay guard, and WebAuthn/FIDO2 assertion verification (`rpIdHash`, `UP`/`UV` flags, monotonic `signCount` anti-cloning guard, and strict `clientDataJSON` parsing).

All code follows strict linear `s:ints` discipline (no recursion, no multi-use linear bindings, flat `iterate` loops) and does not modify `std/`.

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/webauthn-totp-pure-gs/webauthn_totp_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/webauthn-totp-pure-gs/webauthn_totp_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verified Artifacts

| File | Size | SHA-256 |
| --- | ---: | --- |
| `webauthn_totp_pure_gs_gate.gs` | 23,325 B | `0de632830a58a8be83a20bb219bd9cb4ef9d6dbfafe810e8b7df3c50282e7fc6` |
| `webauthn_totp_pure_gs_gate.elf` | 68,794 B | `d78455d646f7d2ed314f9beb1243221f22c148a8d57d81348d4f682848b6f562` |

- Deterministic compile (`DET`): `true` (2x `--det-compile` identical SHA-256)
- Zero-libc ELF64 check: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Execution environment: `env -i PATH=""`
- Result: `38/38 PASS` (`rc=0`, `first_fail=0`)
- 2-run stdout parity (`32,768 B`): `true` (`47395b9898f947d53f450cb13249ff25f24ae58b526bd768bf208848e0dc589f`)

## Summary ABI (`s[7936..7981]`)

- `s[7936]`: `overall_ok` (`1`)
- `s[7937]`: `passed` (`38`)
- `s[7938]`: `total` (`38`)
- `s[7939]`: `first_fail` (`0`)
- `s[7940]`: `totp_ok` (`1`, checks 1–18)
- `s[7941]`: `webauthn_auth_ok` (`1`, checks 19–28)
- `s[7942]`: `webauthn_cdj_e2e_ok` (`1`, checks 29–38)
- `s[7943]`: `magic` (`0x57414142`)
- `s[7944..7981]`: per-check flags (`1` = PASS)

## Coverage (38 Checks)

- **Checks 1–18 (HOTP / TOTP)**: real HMAC-SHA-256 (`std/sha256.gs` read-only) + RFC 4226 §5.3 dynamic truncation, 6-digit and 8-digit formatting, constant-time verify, drift window `±1`, and anti-replay guard rejecting reused time-steps (`<= last_accepted_step`).
- **Checks 19–28 (WebAuthn `authenticatorData`)**: `rpIdHash == SHA-256(rpId)` verification, `UP` (bit 0) and `UV` (bit 2) flag checks, and strict monotonic `signCount` anti-cloning guard.
- **Checks 29–38 (WebAuthn `clientDataJSON` & E2E)**: `type`, base64url no-pad `challenge`, exact HTTPS `origin` match, and fail-closed rejection of `crossOrigin: true`, mismatched fields, and trailing garbage.
