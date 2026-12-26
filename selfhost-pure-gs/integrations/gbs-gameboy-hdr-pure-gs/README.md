# gbs-gameboy-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for Game Boy Sound (`.gbs`) 112-byte little-endian headers.

## Coverage

- Framing: `buf_len >= 112`, exact `"GBS"` magic (`47 42 53`), `version == 1`, `songs >= 1`, `1 <= first_song <= songs`.
- Address & timer bounds: `load_addr` and `init_addr` in `[0x0400, 0x7FFF]`, `play_addr == 0` or in `[0x0400, 0x7FFF]`, non-zero stack pointer `sp`, `tma` extraction, and `tac` reserved-bits guard (`(tac & 0x78) == 0`).
- Metadata strings: printable ASCII NUL-padded 32-byte `title`, `author`, and `copyright` fields (rejects control bytes, non-ASCII, and non-zero trailing bytes after NUL).
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/gbs-gameboy-hdr-pure-gs/gbs_gameboy_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/gbs-gameboy-hdr-pure-gs/gbs_gameboy_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=44, total=44, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x47425301)`.
