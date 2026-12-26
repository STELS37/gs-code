# coap-lwm2m-pure-gs

Autonomous deterministic Pure-GS zero-libc RFC 7252 CoAP parser/security verifier and RFC 7959 Block1/Block2 bounds & amplification guard.

## Scope & Guarantees

- **Strict linear `s:ints`**: no recursion, `iterate` loops only, single-use bindings; zero modifications to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.
- **RFC 7252 CoAP**:
  - Header check (`ver == 1`, `type` in `CON`/`NON`/`ACK`/`RST`, `TKL` `0..8`, reject `9..15`).
  - Code class bounds (`0`, `2`, `4`, `5`, `7`; reject reserved `1`, `3`, `6`, and request methods `> 7`).
  - Extended delta/length option decoding (`13` -> +1B, `14` -> +2B, reject reserved nibble `15` unless `0xFF` payload marker), non-decreasing option order, option number overflow guard (`<= 65535`), option count cap (`<= 32`), option size cap (`<= 1024 B`).
  - Payload marker `0xFF` must be followed by `>= 1` payload byte.
- **RFC 7959 Block1 (`27`) / Block2 (`23`) & Amplification Guards**:
  - Minimal encoding (`len <= 3`, reject leading zero bytes).
  - `SZX` `0..6` (block size `16..1024`, reject reserved `SZX=7`).
  - Overflow-safe transfer cap guard (`num <= (65536 / block_size) - 1`).
  - Reject empty messages (`0.00`) or `RST` carrying tokens/options/payload.
- **Zero-libc deterministic ELF64**: compiled with `gs_driver_p3.elf --det-compile`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Build & Verify

```sh
../../runtime/gs_driver_p3.elf --det-compile \
  coap_lwm2m_pure_gs_gate.gs \
  coap_lwm2m_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Gate Summary ABI

- `stdin`: `u64_le(16384)` followed by `16384 * 8` zero bytes.
- `stdout`: `65536` bytes (`16384` signed `i32_le`).
- `s[16000..16007]`: `(overall_ok, passed, total=42, first_fail_id, hdr_ok, opt_ok, blk_ok, magic=1129267536)` (`0x434F4150`, `"COAP"`).
- `s[4096..4137]`: per-check pass flags (`1..42`).

## Latest Verification

- Binary: `coap_lwm2m_pure_gs_gate.elf` (`62842` bytes, SHA-256 `c175563936f2ae21887e670588917604147cb4b0209437531ad0eb3eb02ff9f0`)
- Headers: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Gate result (`env -i PATH=""`): `42/42 PASS`, `SUMMARY=(1, 42, 42, 0, 1, 1, 1, 1129267536)`
- 2-run stdout SHA-256 parity: `51932a03efdf90698dabb7db476820743c804ff1ecc3ca55438305aa718f7685`
