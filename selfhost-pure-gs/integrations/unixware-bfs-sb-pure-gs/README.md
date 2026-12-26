# unixware-bfs-sb-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for the **SCO UnixWare Boot Filesystem (BFS) SuperBlock** (512-byte little-endian sector).

## Verified Layout & Security Rules
- Minimum sector length: `buf_len >= 512`
- `s_magic` (`0x000..0x003`, LE32): `0x1BADFACE` (`0xCE 0xFA 0xAD 0x1B`)
- `s_start` (`0x004..0x007`, LE32): `>= 512`, `s_start % 512 == 0`, `< s_end`, bit-31 clear
- `s_end` (`0x008..0x00B`, LE32): `(s_end & 511) == 511`, `> s_start`, bit-31 clear
- `s_from`/`s_to` (`0x00C..0x013`, LE32): both `0`, or `s_start <= s_from <= s_to <= s_end` (bit-31 clear)
- `s_bfrom`/`s_bto` (`0x014..0x01B`, LE32): both `0`, or `s_start <= s_bfrom <= s_bto <= s_end` (bit-31 clear)
- `s_fsname[6]` (`0x01C..0x021`) and `s_volume[6]` (`0x022..0x027`): printable ASCII (`0x20..0x7E`) or NUL padding, no control bytes or garbage after first NUL

## Build & Run
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/unixware-bfs-sb-pure-gs/unixware_bfs_sb_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/unixware-bfs-sb-pure-gs/unixware_bfs_sb_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

Run under `env -i PATH=""` with the 8-byte `--region-result` header (`LE32 16384`, `LE32 0`) + 65536 zero bytes.
- Summary words at `s[16000..16006]`: `overall_ok`, `passed (42)`, `total (42)`, `first_fail (0)`, `a_passed (21)`, `b_ok (1)`, `magic (0x55424653 "UBFS")`.
- Per-check flags at `s[4096..4137]` (42 deterministic checks).

No modifications to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`. Zero `.sh`/`.py`/`.mjs`/`.c` files added.
