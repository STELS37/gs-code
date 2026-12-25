# cose-sign1-pure-gs

Standalone deterministic Pure-GS zero-libc RFC 9052/9053 `COSE_Sign1` subsystem (CBOR tag `18`, protected/unprotected header maps, `Sig_structure`, EdDSA `-8` / Ed25519 sign & verify) compiled with `gs_driver_p3.elf --det-compile`.

All code follows strict linear single-use `s:ints` discipline (no recursion, `iterate` only) and reuses `../ed25519-pure-gs/ed25519_sha512.gs` and `../ed25519-pure-gs/ed25519_core.gs` read-only. No files in `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf` are modified.

## Files

- `cose_sign1_pure_gs_gate.gs` — canonical CBOR encoder/decoder, RFC 9052 `COSE_Sign1` / `Sig_structure` builder & verifier, and 34-check deterministic self-test gate.
- `cose_sign1_pure_gs_gate.elf` — deterministic zero-libc ELF64 binary (`162474` B, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `README.md` — this documentation.
- `SHA256SUMS` — SHA-256 manifest for all files in this directory.

## Build & Verify

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/cose-sign1-pure-gs/cose_sign1_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cose-sign1-pure-gs/cose_sign1_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

ABI:
- `stdin`: `u64_le(16384)` followed by `16384 * 8` zero bytes.
- `stdout`: `65536` bytes (`16384` signed `i32_le`).
- Summary `s[16000..16007]`: `(overall_ok, passed, total, first_fail_id, cbor_canon_ok, cose_pos_ok, cose_neg_ok, magic=1129272133)` where `1129272133 = 0x434F5345` (`"COSE"`).
- Per-check flags: `s[9088..9121]` (checks `1..34`).

## Memory Map

| Range | Purpose |
| --- | --- |
| `0..4447` | Reused read-only from `ed25519-pure-gs` (SHA-512, `GF(2^255-19)`, curve points, scalars, keygen/sign/verify buffers) |
| `5120..5174` | CBOR/COSE parser & encoder registers (`pos`, `end`, `err`, `maj`, `ai`, `arg`, slice offsets/lengths, header masks, `sig_struct_len`, `verify_ok`) |
| `5248..5375` | Ed25519 test keypairs (`sk`, `pk`, `sk2`, `pk2`) |
| `5376..5663` | `kid` (`"key-01"`), `payload` (`"hello cose"`), `external_aad` (`"ctx-aad-v1"`) |
| `5664..5919` | `prot_buf` and `unprot_buf` |
| `5920..6431` | `Sig_structure` buffer (`["Signature1", body_protected, external_aad, payload]`) |
| `6432..6495` | 64-byte Ed25519 signature buffer |
| `6496..7519` | Encoded valid `COSE_Sign1` message buffer (`msg_buf`, 92 B) |
| `7520..8543` | Tamper / negative test buffer (`tamper_buf`) |
| `8544..8927` | Custom protected/unprotected headers and key comparison buffers |
| `8960..9087` | Scratch |
| `9088..9121` | Per-check PASS flags (`1..34`) |
| `16000..16007` | Gate summary output |

## Error Codes (`s[5122]`)

| Code | Meaning |
| --- | --- |
| `0` | OK |
| `1` | `TRUNC_OR_OOB` |
| `2` | `BAD_TAG` (not CBOR tag 18) |
| `3` | `BAD_ARRAY_LEN` (not 4-element array) |
| `4` | `INDEF_LEN` (indefinite-length CBOR rejected) |
| `5` | `NON_MINIMAL_INT` (non-minimal uint/nint encoding rejected) |
| `6` | `BAD_KEY_ORDER_OR_DUP` (duplicate or out-of-order map key) |
| `7` | `BAD_ALG` (missing or `alg != -8`) |
| `8` | `UNKNOWN_CRIT` (unknown critical header label) |
| `9` | `MISSING_KID` (missing key identifier label `4`) |
| `10` | `BAD_SIG_LEN` (signature not 64 bytes) |
| `11` | `TRAILING_BYTES` |
| `12` | `BAD_TYPE` |
| `13` | `SIG_VERIFY_FAIL` (Ed25519 verification failed) |
| `14` | `DUP_CROSS_HDR` (label duplicated across protected and unprotected maps) |
| `15` | `EMPTY_CRIT` |
| `16` | `BAD_PROTECTED` |
| `17` | `EMPTY_KID` |
| `18` | `SIG_STRUCT_TOO_LARGE` |

## Gate Coverage (34/34 PASS)

- Checks `1..9` (`cbor_canon_ok`): minimal CBOR uint/nint encoding, reject non-minimal u8/u16/nint (`err=5`), reject indefinite-length array/bstr/map (`err=4`), exact `Sig_structure` header encoding.
- Checks `10..15` (`cose_pos_ok`): basic `COSE_Sign1` sign+verify roundtrip, with `external_aad`, empty payload, content type (label `3`), known `crit` `[1, 4]`, unprotected content type `{3: 60}`.
- Checks `16..28` (`cose_neg_ok`): reject wrong/missing CBOR tag (`err=2`), array length `!= 4` (`err=3`), trailing bytes (`err=11`), truncated message (`err=1`), `alg=-7` / missing `alg` (`err=7`), missing `kid` (`err=9`), empty `kid` (`err=17`), unknown `crit` `99` (`err=8`), duplicate protected label (`err=6`), out-of-order keys `{4, 1}` (`err=6`), cross-header duplicate (`err=14`).
- Checks `29..34` (`cose_neg_ok`): reject tampered payload, tampered `external_aad`, tampered protected header, tampered signature `R[0]`, tampered signature `S[0]`, wrong public key (`err=13`).

## Verified Results

- ELF64 size: `162474` bytes
- ELF64 SHA-256: `0fa73738c311becd52cdc8424019bb2c3f30327187cecf37184264982ed9b089`
- Determinism / zero-libc: `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, compile `359 ms`
- Execution under `env -i PATH=""`:
  - `RUN1`: `rc=0`, `65536` B, `42997.0 ms`, `sha256=f0b8b0c409cfe2c92ffcf5561d60f7e537d1042cf6e0017541217080586aa5cb`
  - `RUN2`: `rc=0`, `65536` B, `43704.7 ms`, `sha256=f0b8b0c409cfe2c92ffcf5561d60f7e537d1042cf6e0017541217080586aa5cb`
  - 2-run SHA-256 parity: `True`
  - Summary `s[16000..16007]`: `(1, 34, 34, 0, 1, 1, 1, 1129272133)` (`34/34 PASS`, `FAILED: []`)
