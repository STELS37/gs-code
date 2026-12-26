# qnx6-sb-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for the **QNX6 Power-Safe filesystem superblock** (512-byte little-endian sector).

## Verified Layout & Security Rules
- Minimum sector length: `buf_len >= 512`
- Exact LE32 magic at `0x000..0x003`: `0x68191122` (`0x22 0x11 0x19 0x68`)
- `serial` (`0x008..0x00F`, 8 B): non-zero
- `flags` (`0x018..0x01B`, LE32): only defined low bits `0x0000000F` allowed (rejects reserved high bits)
- `uuid` (`0x020..0x02F`, 16 B): non-zero
- `blocksize` (`0x030..0x033`, LE32): power-of-2 in `{512, 1024, 2048, 4096}`
- `num_inodes` (`0x034..0x037`, LE32): `> 0`, bit-31 clear
- `num_freeinodes` (`0x038..0x03B`, LE32): `<= num_inodes`, bit-31 clear
- `num_blocks` (`0x03C..0x03F`, LE32): `> 0`, bit-31 clear
- `num_freeblocks` (`0x040..0x043`, LE32): `<= num_blocks`, bit-31 clear
- `num_groups` (`0x044..0x047`, LE32): `>= 1`, bit-31 clear
- `max_filename_len` (`0x048..0x04B`, LE32): `1..510`, bit-31 clear

## Build & Run
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/qnx6-sb-pure-gs/qnx6_sb_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/qnx6-sb-pure-gs/qnx6_sb_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

Run under `env -i PATH=""` with the 8-byte `--region-result` header (`LE32 16384`, `LE32 0`) + 65536 zero bytes.
- Summary words at `s[16000..16006]`: `overall_ok`, `passed (42)`, `total (42)`, `first_fail (0)`, `a_passed (21)`, `b_ok (1)`, `magic (0x514E5836 "QNX6")`.
- Per-check flags at `s[4096..4137]` (42 deterministic checks across framing, magic, blocksize, geometry, counters, serial, UUID, flags, filename length, and bit-31 overflow guards).

No modifications to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`. Zero `.sh`/`.py`/`.mjs`/`.c` files added.
