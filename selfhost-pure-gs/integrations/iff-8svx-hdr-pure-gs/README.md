# iff-8svx-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for EA IFF-85 / Amiga `8SVX` audio containers (`"FORM"` + BE32 size + `"8SVX"`).

## Coverage

- Framing: `buf_len >= 12`, exact `"FORM"` + BE32 `form_size` (`8 + form_size == buf_len`) + `"8SVX"`.
- Chunk walker: printable ASCII 4-byte chunk IDs, even-byte padding (`size + (size & 1)`), chunk count cap `<= 16`, exact truncation/trailing-garbage/overflow guards.
- `"VHDR"`: mandatory unique 20-byte Voice8Header, `samplesPerSec` in `1000..192000`, `ctOctave` in `1..8`, `sCompression` in `{0: none, 1: fibonacci-delta}`.
- `"BODY"`: mandatory unique chunk with `size > 0`; optional `"NAME"`, `"AUTH"`, and printable ASCII chunks supported.
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/iff-8svx-hdr-pure-gs/iff_8svx_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/iff-8svx-hdr-pure-gs/iff_8svx_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=42, total=42, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x38535658)`.
