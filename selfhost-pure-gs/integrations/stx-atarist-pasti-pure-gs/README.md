# stx-atarist-pasti-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for Atari ST Pasti (`.stx`) protected floppy image headers and track descriptors (little-endian).

## Coverage

- Header (16 B): exact `"RSY\x00"` magic (`52 53 59 00`), LE16 `version == 3`, LE16 `tool <= 0x00FF`, `reserved1 == 0`, `num_tracks` in `[1, 168]`, `revision` in `{0, 2}`, LE32 `reserved2 == 0`.
- Track walker (up to 16 descriptors, 16 B each): LE32 `record_size >= 16` (bit-31 guarded), LE32 `fuzzy_count` (bit-31 guarded), `sector_count <= 26`, `track_num <= 85`, `pos + record_size <= buf_len`, trailing-garbage/truncation rejection, and `1 <= tracks_seen <= num_tracks`.
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/stx-atarist-pasti-pure-gs/stx_atarist_pasti_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/stx-atarist-pasti-pure-gs/stx_atarist_pasti_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=44, total=44, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x52535903)`.
