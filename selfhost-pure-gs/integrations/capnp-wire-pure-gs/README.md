# Cap'n Proto Wire Framing & Security Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security validator for **Cap'n Proto** wire framing under `selfhost-pure-gs/integrations/capnp-wire-pure-gs/`.

## Capabilities

- **Segment Table Validation**: enforces `segment_count` in `1..16` (rejects `>= 16` anti-DoS), 64-bit word alignment with mandatory zero 4-byte padding when segment count is even, exact buffer size match against declared segment sizes, non-empty segment 0 (root pointer), and overflow/truncation guards.
- **Pointer Decoding & Bounds Guards (64-bit LE)**:
  - **Struct (`tag=0`)**: signed 30-bit word offset (without bit-31 shifts), `data_words`/`ptr_words` segment bounds, and traversal word limit (anti-amplification).
  - **List (`tag=1`)**: element sizes `0..7` (void, 1-bit, 1B, 2B, 4B, 8B, ptr, composite), element count overflow guard, segment bounds, and traversal word limit.
  - **Far (`tag=2`)**: segment index bounds, landing pad bounds, and double-far cycle rejection (`dbl == 1 -> dbl == 1`).
  - **Capability (`tag=3`)**: reserved zero-bits check and capability table index bounds (`< max_caps`).
  - **Nesting Depth Cap**: rejects pointer traversal chains exceeding depth `8`.

Does not modify `std/`.

## Build & Gate

Compiled with `gs_driver_p3.elf --det-compile` (strict single-use linear `s:ints`, no recursion, no signed i32 bit-31 shifts, zero libc):

```text
gs_driver_p3.elf --det-compile capnp_wire_pure_gs_gate.gs capnp_wire_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- `DET=true`
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- Executed under `env -i PATH=""` with 2-run SHA-256 output parity
- 42/42 checks PASS
- `SHA256SUMS` verified via `sha256sum -c SHA256SUMS`

## Files

- `capnp_wire_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (42 self-tests + negative/tamper cases)
- `capnp_wire_pure_gs_gate.elf` — deterministic static zero-libc ELF64 gate binary
- `SHA256SUMS` — SHA-256 checksums for all artifacts
- `README.md` — this document
