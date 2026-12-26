# xm-fasttracker-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for FastTracker 2 Extended Module (`.xm`) headers (80-byte header + 256-byte pattern order table).

## Coverage

- Framing: `buf_len >= 80`, exact 17-byte ASCII magic `"Extended Module: "`, byte `37 == 0x1A`, LE16 `version == 0x0104`, LE32 `header_size >= 276` (bit 31 clear, `60 + header_size <= buf_len`).
- Security bounds: `1 <= song_length <= 256`, `restart_pos < song_length`, `1 <= channels <= 32`, `patterns <= 256`, `instruments <= 128`, `flags` in `{0, 1}`, `default_tempo` in `1..31`, `default_bpm` in `32..255`.
- Pattern order table: every active entry `order[0..song_length-1]` must be `< patterns` (inactive entries ignored).
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/xm-fasttracker-hdr-pure-gs/xm_fasttracker_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/xm-fasttracker-hdr-pure-gs/xm_fasttracker_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=42, total=42, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x584D3031)`.
