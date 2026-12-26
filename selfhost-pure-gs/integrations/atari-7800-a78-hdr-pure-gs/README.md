# atari-7800-a78-hdr-pure-gs

Standalone Pure-GS zero-libc static ELF64 validator for the Atari 7800 `.a78` 128-byte cartridge header (`0x00..0x7F`).

- `header_version` (`0x00`): `1..4`
- Magic (`0x01..0x10`): exact `"ATARI7800       "`
- `cart_title` (`0x11..0x30`): 32-byte printable ASCII / NUL
- `rom_size` (`0x31..0x34`): BE32, bit-31 clear, `>= 16384`, multiple of `8192`, `128 + rom_size <= buf_len`
- `cart_type` (`0x35..0x36`), `controller1`/`controller2` (`0..12`), `tv_type` (`0` NTSC / `1` PAL), `save_device` (`0..3`)
- Footer (`0x64..0x7F`): exact `"ACTUAL CART DATA STARTS HERE"`
- Gate ABI: `geo=8192,0,0,0,0,0,0,0 --region-result`, summary magic `1094137908` (`"A784"`) at `words[7936]`
- Self-tests: `44/44 PASS`
- Build: `gs_driver_p3.elf --det-compile`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
