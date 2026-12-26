# cel-autodesk-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for Autodesk Animator (`.cel`) 32-byte little-endian image headers.

## Coverage

- Framing: `buf_len >= 32`, exact LE16 magic `0x9119` (`19 91`), `width` and `height` in `[1, 16384]`, `x_off`/`y_off` extraction, `bits == 8`, `compression == 0`.
- Security & bounds: rejects bit-31 negative-like `size`, enforces `size == width * height`, verifies all 16 reserved bytes (`16..31`) are zero, enforces `32 + size <= buf_len`, and detects optional 768-byte palette (`32 + 768 + size <= buf_len`).
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/cel-autodesk-hdr-pure-gs/cel_autodesk_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cel-autodesk-hdr-pure-gs/cel_autodesk_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=44, total=44, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x43454C31)`.
