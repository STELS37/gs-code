# NES Sound Format (`.nsf`) Header Guard (`nsf-nes-music-pure-gs`)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for 128-byte NES Sound Format (`.nsf`) headers.

## Invariants
- Minimum framing (`buf_len >= 128`), exact 5-byte magic `"NESM\x1a"`, version in `{1, 2}`.
- `total_songs` in `[1, 255]`, `start_song` in `[1, total_songs]`.
- LE16 `load_addr`, `init_addr`, and non-zero `play_addr` bounded to `>= 0x8000` (`>= 0x6000` when FDS chip bit `0x04` is set).
- 32-byte song name, artist, and copyright strings validated as printable ASCII (`32..126`) or NUL (`0`).
- PAL/NTSC/dual compatibility flags (`bits 0..1`, reserved bits `2..7` must be `0`), non-zero NTSC/PAL play speeds for enabled regions.
- Extra sound chip bitmask (`bits 0..5`: VRC6, VRC7, FDS, MMC5, Namco 163, Sunsoft 5B; bits `6..7` must be `0`).
- Reserved bytes `124..127` must be `0` for NSF version 1.
- Strict linear `s:ints`, flat `iterate`, zero recursion, zero libc dependencies.

## Gate
Compile with:
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/nsf-nes-music-pure-gs/nsf_nes_music_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/nsf-nes-music-pure-gs/nsf_nes_music_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Result region: `s[0] = 0x4E45534D` (`"NESM"`), `s[1] = 44`, `s[2] = 44`, `s[3] = 1`.
