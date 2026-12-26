# wad-doom-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for the idTech / DOOM WAD archive header and directory table.

## Checks Covered (44/44)
- **Header framing**: `buf_len >= 12`, exact 4-byte ASCII magic (`"IWAD"` or `"PWAD"`), positive `numlumps` (`1..24`, bit-31 rejected), `infotableofs >= 12` (bit-31 rejected), exact directory bounds (`infotableofs + numlumps * 16 == buf_len`).
- **Directory bounds**: 16-byte entries (`filepos`, `size`, 8-byte ASCII NUL-padded `name`), overflow-free bounds check (`filepos >= 12` and `size <= infotableofs - filepos` for non-empty lumps; `filepos == 0` or `12 <= filepos <= infotableofs` for zero-size markers), bit-31 negative-like rejection.
- **Name & security guards**: uppercase ASCII lump names (`A-Z`, `0-9`, `_`, `-`, `[`, `]`, `\`), non-empty first byte, strict NUL-padding (no trailing garbage after first NUL), rejection of control bytes, spaces, lowercase, and high-bit bytes, and duplicate marker rejection (`size == 0`) via lossless 2×28-bit packing.

## Gate ABI
- Input: `u64(8192) + 8192 × i32(0)` (`32,776` B) on stdin.
- Output: `8192` LE `i32` words (`32,768` B) on stdout.
  - `words[7936:7944]`: `[magic=0x57414434 ("WAD4"), overall_ok, pc, tc=44, hdr_ok, dir_ok, sec_ok, reserved=1]`
  - `words[7944:7988]`: per-test pass flags (`1` = PASS).
- Deterministic compile: `gs_driver_p3.elf --det-compile` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
