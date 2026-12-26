# atari-st-neo-img-pure-gs

Standalone deterministic Pure-GS zero-libc Atari ST NeoChrome (`.NEO`) 128-byte image header, 16-entry ST 9-bit RGB palette, and resolution validator gate (`BL-051`).

## Scope & Guarantees
- **Big-endian 128-byte header (`0x00..0x7F`):**
  - BE16 `flag == 0`.
  - BE16 `resolution` strictly in `{0 (320x200x16), 1 (640x200x4), 2 (640x400x2)}`.
  - 16 BE16 Atari ST 9-bit RGB palette entries (`0x04..0x23`): enforces `(entry & 0xF888) == 0`.
  - 12-byte `filename` (`0x24..0x2F`): printable ASCII (`0x20..0x7E`), space, or NUL (`0x00`).
  - Parses animation limits/speed/direction/steps and X/Y offsets (`0x30..0x39`).
  - BE16 `image_width` in `1..640`, BE16 `image_height` in `1..400`.
  - 66 reserved bytes (`0x3E..0x7F`): all strictly zero.
- **Implementation:** strict single-use linear `s:ints` (zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts, zero libc).

## Gate & ABI
- Source: `atari_st_neo_img_pure_gs_gate.gs`
- Binary: `atari_st_neo_img_pure_gs_gate.elf` (compiled with `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Checks: `44/44` (`s[7936..7943] = (overall_ok, passed, total, last_fail, hdr_ok, pal_ok, abi_ver=1, magic=0x4E454F30)`)
