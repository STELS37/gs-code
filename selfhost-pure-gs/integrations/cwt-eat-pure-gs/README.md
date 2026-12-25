# cwt-eat-pure-gs

Standalone deterministic Pure-GS zero-libc RFC 8392 CBOR Web Token (CWT) and RFC 9711 Entity Attestation Token (EAT) claims/policy verifier compiled with `gs_driver_p3.elf --det-compile`.

All code follows strict linear single-use `s:ints` discipline (no recursion, `iterate` only) and does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.

## Files

- `cwt_eat_pure_gs_gate.gs` — strict canonical CBOR encoder/decoder, CWT (`1..7`) + EAT (`10`, `256`, `258`, `262`, `263`, `266`, `267`) claims parser, fail-closed `ALLOW`/`DENY` policy engine, and 40-check self-test gate.
- `cwt_eat_pure_gs_gate.elf` — deterministic zero-libc ELF64 binary (`60698` B, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `README.md` — this documentation.
- `SHA256SUMS` — SHA-256 manifest for all files in this directory.

## Build & Verify

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/cwt-eat-pure-gs/cwt_eat_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cwt-eat-pure-gs/cwt_eat_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

ABI:
- `stdin`: `u64_le(16384)` followed by `16384 * 8` zero bytes.
- `stdout`: `65536` bytes (`16384` signed `i32_le`).
- Summary `s[16000..16007]`: `(overall_ok, passed, total, first_fail_id, cbor_canon_ok, pos_ok, neg_policy_ok, magic=1129534533)` where `1129534533 = 0x43575445` (`"CWTE"`).
- Per-check flags: `s[4096..4135]` (checks `1..40`).

## Claims & Canonical CBOR

- **CWT (RFC 8392, CBOR tag `61`)**: `1` (`iss`, tstr), `2` (`sub`, tstr), `3` (`aud`, tstr), `4` (`exp`, uint), `5` (`nbf`, uint), `6` (`iat`, uint), `7` (`cti`, bstr).
- **EAT (RFC 9711)**: `10` (`nonce`, bstr `8..64` B, exact match), `256` (`ueid`, bstr `7..33` B), `258` (`oemid`, bstr `3..16` B), `262` (`secboot`, bool `0xf4`/`0xf5`), `263` (`dbgstat`, uint `0..4`, rejects `0` debug-enabled in prod mode), `266` (`swname`, non-empty tstr), `267` (`swversion`, non-empty tstr).
- Strictly increasing canonical integer map keys (RFC 8949 §4.2.1); rejects duplicate keys, out-of-order keys, indefinite-length encodings, non-minimal ints, non-boolean simple values, wrong value types, and trailing bytes.

## Reason / Error Codes (`s[2]`, `s[14]`)

| Code | Meaning |
| --- | --- |
| `0` | `ALLOW` / `OK` |
| `1` | `TRUNC_OR_OOB` |
| `2` | `BAD_TAG` (not CBOR tag 61) |
| `3` | `BAD_TYPE` |
| `4` | `INDEF_LEN` |
| `5` | `NON_MINIMAL_INT` |
| `6` | `DUP_KEY` |
| `7` | `BAD_KEY_ORDER` |
| `8` | `TRAILING_BYTES` |
| `10` | `MISSING_REQUIRED_CLAIM` |
| `11` | `ISS_MISMATCH` |
| `12` | `AUD_MISMATCH` |
| `13` | `TOKEN_EXPIRED` |
| `14` | `TOKEN_NOT_YET_VALID` |
| `15` | `IAT_IN_FUTURE` |
| `16` | `NONCE_BAD_LEN` |
| `17` | `NONCE_MISMATCH` |
| `18` | `UEID_BAD_LEN` |
| `19` | `OEMID_BAD_LEN` |
| `20` | `SECBOOT_FALSE` (prod mode) |
| `21` | `DBGSTAT_ENABLED` (prod mode) |
| `22` | `DBGSTAT_INVALID` (`> 4`) |
| `23` | `SWNAME_EMPTY` |
| `24` | `SWVER_EMPTY` |
| `25` | `NON_CANON_BOOL` |

## Gate Coverage (40/40 PASS)

- Checks `1..8` (`cbor_canon_ok`): canonical uint `0/23/24/256` roundtrip, reject non-minimal u8/u16/u32 (`err=5`), reject indefinite-length map/tstr/bstr (`err=4`), reject trailing bytes (`err=8`).
- Checks `9..14` (`pos_ok`): full valid prod CWT+EAT (`dbgstat=4`), prod `dbgstat=1` and `dbgstat=2`, dev mode `dbgstat=0`, clock-skew boundary (`exp`, `nbf`, `iat`), bare claims map (`require_tag=0`).
- Checks `15..25` (`neg_policy_ok`): wrong tag 18 / missing tag (`err=2`), truncated token (`err=1`), non-map top-level array (`err=3`), duplicate key (`err=6`), out-of-order keys (`err=7`), non-canonical key encoding (`err=5`), wrong value types for `iss`/`exp`/`secboot` (`err=3`), non-boolean simple value `0xf6` (`err=25`).
- Checks `26..40` (`neg_policy_ok`): missing `iss`/`nonce`/`secboot`/`dbgstat` (`err=10`), wrong `iss` (`err=11`), wrong `aud` (`err=12`), expired (`err=13`), not yet valid (`err=14`), `iat` in future (`err=15`), short `nonce` (`err=16`), `nonce` mismatch (`err=17`), short `ueid` (`err=18`), `secboot=false` in prod (`err=20`), `dbgstat=0` bypass in prod (`err=21`), invalid `dbgstat=9` (`err=22`).

## Verified Results

- ELF64 size: `60698` bytes
- ELF64 SHA-256: `d4ae6652091c2c724e814e715d51b0b9df54a87747125a2c4d5be6ac9702cbc8`
- Determinism / zero-libc: `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, compile `141 ms`
- Execution under `env -i PATH=""`:
  - `RUN1`: `rc=0`, `65536` B, `3.0 ms`, `sha256=ae1e4eaa56362e61cd9c9fb996f9c57f978b501b7999c5d923d3aa5b183ed7d8`
  - `RUN2`: `rc=0`, `65536` B, `9.1 ms`, `sha256=ae1e4eaa56362e61cd9c9fb996f9c57f978b501b7999c5d923d3aa5b183ed7d8`
  - 2-run SHA-256 parity: `True`
  - Summary `s[16000..16007]`: `(1, 40, 40, 0, 1, 1, 1, 1129534533)` (`40/40 PASS`, `FAILED: []`)
