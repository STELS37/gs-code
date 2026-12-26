# wad2-quake-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for the idTech Quake/Half-Life WAD2/WAD3 texture archive header and directory table.

## Checks Covered (44/44)
- **Header framing**: `buf_len >= 12`, exact 4-byte ASCII magic (`"WAD2"` or `"WAD3"`), `1 <= numentries <= 32` (anti-bomb cap, bit-31 rejected), `diroffset >= 12` (bit-31 rejected), overflow-free fit `diroffset + numentries * 32 <= buf_len`.
- **Entry bounds**: 32-byte entries (`filepos`, `disksize`, `size`, `type`, `compression`, `pad`, 16-byte NUL-padded ASCII `name`), overflow-free non-overlap check (`filepos >= 12` and `disksize <= diroffset - filepos` for non-empty lumps; `filepos == 0` or `12 <= filepos <= diroffset` for zero-size lumps), `compression` in `{0, 1}` (if `0`, `disksize == size`), `pad == 0`, bit-31 rejection on all LE32 fields.
- **Name & security guards**: non-empty printable ASCII (`32..126`), reject control bytes, DEL (`0x7F`), and high-bit bytes, strict NUL-padding (no trailing garbage after first NUL).

## Gate ABI
- Input: `u64(8192) + 8192 × i32(0)` (`32,776` B) on stdin.
- Output: `8192` LE `i32` words (`32,768` B) on stdout.
  - `words[7936:7944]`: `[magic=0x57414432 ("WAD2"), overall_ok, pc, tc=44, hdr_ok, dir_ok, sec_ok, reserved=1]`
  - `words[7944:7988]`: per-test pass flags (`1` = PASS).
- Deterministic compile: `gs_driver_p3.elf --det-compile` (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
