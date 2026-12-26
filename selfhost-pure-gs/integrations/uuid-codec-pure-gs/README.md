# uuid-codec-pure-gs

Autonomous deterministic Pure-GS zero-libc subsystem implementing:
- **RFC 9562 UUID** parser, validator, canonical lowercase encoder, version/variant enforcement (v1/v4/v7/v8, nil/max), overflow-free 48-bit `unix_ts_ms` extraction (three 16-bit limbs), and exact 128-bit ordering compare.
- **ULID** (Crockford Base32) parser/encoder with ambiguous character rejection (`I`, `L`, `O`, `U`), overflow guard (`> 7ZZZZZZZZZZZZZZZZZZZZZZZZZ`), 48-bit timestamp extraction, and monotonic 128-bit compare.
- **Strict Canonical Base64url / Base32 / Base58** roundtrip codecs with fail-closed rejection of non-zero unused padding bits (malleability), invalid padding/lengths, ambiguous chars, and non-alphabet bytes.

## Scope & Guarantees

- **Strict linear `s:ints`**: no recursion, `iterate` loops only, zero modifications to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.
- **Zero-libc deterministic ELF64**: compiled with `gs_driver_p3.elf --det-compile`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **48-bit timestamp representation**: stored as three unsigned 16-bit limbs (`s[7]=ts_hi16`, `s[11]=ts_mid16`, `s[8]=ts_lo16`) to avoid signed 32-bit overflow across the full `0x000000000000..0xFFFFFFFFFFFF` range.

## Build & Verify

```sh
../../runtime/gs_driver_p3.elf --det-compile \
  uuid_codec_pure_gs_gate.gs \
  uuid_codec_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Gate Summary ABI

- `stdin`: `u64_le(16384)` followed by `16384 * 8` zero bytes.
- `stdout`: `65536` bytes (`16384` signed `i32_le`).
- `s[16000..16007]`: `(overall_ok, passed, total=42, first_fail_id, uuid_ok, ulid_ok, codec_ok, magic=1431652676)` (`0x55554944`, `"UUID"`).
- `s[4096..4137]`: per-check pass flags (`1..42`).

## Latest Verification

- Binary: `uuid_codec_pure_gs_gate.elf` (`197146` bytes, SHA-256 `2a45b91d0d922152805358722bb57a5d7279795111c1eed0e4c2c1ef5084ebcb`)
- Headers: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Gate result (`env -i PATH=""`): `42/42 PASS`, `SUMMARY=(1, 42, 42, 0, 1, 1, 1, 1431652676)`
- 2-run stdout SHA-256 parity: `11fcbeea1a118bb8924f7087e1f665acd777b0f1022a6f0e9052da90bc3b4c77`
