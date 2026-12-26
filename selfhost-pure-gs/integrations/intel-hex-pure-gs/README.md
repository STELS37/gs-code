# intel-hex-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for **Intel HEX** (`.hex`/`.ihx`) firmware files.

## Verified Security Guards
- Every non-empty line starts with `':'`, accepts only strict ASCII hex pairs (`0-9`, `A-F`, `a-f`), and enforces exact length `1 + (5 + byte_count) * 2`.
- Type allowlist: `00..05` (data, EOF, extended segment/linear address, start segment/linear address).
- Exact two's-complement checksum: `sum(all bytes) & 0xFF == 0`.
- `01` EOF enforcement: `byte_count == 0`, `addr == 0`, exactly once at end (rejects missing EOF, duplicate EOF, and trailing lines after EOF).
- `02`/`04` extended address format: `byte_count == 2`, `addr == 0`.
- `03`/`05` start address format: `byte_count == 4`, `addr == 0`.
- Anti-DoS caps: `line_count <= 32`, `byte_count <= 64`, rejects control bytes, bare `\r`, odd hex nibbles, truncation, and overflow.

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/intel-hex-pure-gs/intel_hex_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/intel-hex-pure-gs/intel_hex_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Zero-libc standalone ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), strict linear `s:ints`, zero recursion, zero nested `iterate`, `42/42 PASS` with 2-run SHA-256 parity under `env -i PATH=""`.
