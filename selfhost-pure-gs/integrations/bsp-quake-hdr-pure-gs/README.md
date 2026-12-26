# bsp-quake-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for Quake 1 / Half-Life BSP map headers (124-byte little-endian).

## Coverage

- Framing: `buf_len >= 124`, exact LE32 `version` in `{29, 30}`, iteration over all 15 lump descriptors (`offset`, `length`).
- Security & bounds: rejects bit-31 negative-like `version`, `offset`, and `length`; requires non-empty lumps to have 4-byte aligned `offset >= 124` and `offset + length <= buf_len`; enforces at least one non-empty lump; flat pairwise anti-overlap check across all 15 lumps (zero nested `iterate`).
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/bsp-quake-hdr-pure-gs/bsp_quake_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/bsp-quake-hdr-pure-gs/bsp_quake_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=42, total=42, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x42535031)`.
