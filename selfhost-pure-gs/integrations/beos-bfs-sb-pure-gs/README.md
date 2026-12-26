# beos-bfs-sb-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for the **BeOS / Haiku BFS (Be File System) SuperBlock** (512-byte little-endian sector).

## Verified Layout & Security Rules
- Minimum sector length: `buf_len >= 512`
- `name` (`0x000..0x01F`, 32 B): NUL-terminated printable ASCII (`0x20..0x7E`, non-empty)
- `magic1` (`0x020..0x023`, LE32): `0x42465331` (`"BFS1"`)
- `byte_order` (`0x024..0x027`, LE32): `0x42494745` (`"BIGE"`)
- `block_size` (`0x028..0x02B`, LE32): power-of-2 in `{1024, 2048, 4096, 8192}`, bit-31 clear
- `block_shift` (`0x02C..0x02F`, LE32): exact `log2(block_size)` (`10..13`), bit-31 clear
- `num_blocks` (`0x030..0x033`, LE32): `> 0`, bit-31 clear
- `used_blocks` (`0x034..0x037`, LE32): `<= num_blocks`, bit-31 clear
- `inode_size` (`0x038..0x03B`, LE32): `== block_size`, bit-31 clear
- `magic2` (`0x03C..0x03F`, LE32): `0xDD121031` (safe byte-level check)
- `blocks_per_ag` (`0x040..0x043`, LE32): `> 0`, bit-31 clear
- `ag_shift` (`0x044..0x047`, LE32): bit-31 clear
- `num_ags` (`0x048..0x04B`, LE32): `>= 1`, bit-31 clear
- `flags` (`0x04C..0x04F`, LE32): allowlist `0x434C454E` (`"CLEN"`) or `0x44495254` (`"DIRT"`)
- `magic3` (`0x050..0x053`, LE32): `0x15B6830E`

## Build & Run
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/beos-bfs-sb-pure-gs/beos_bfs_sb_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/beos-bfs-sb-pure-gs/beos_bfs_sb_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

Run under `env -i PATH=""` with the 8-byte `--region-result` header (`LE32 16384`, `LE32 0`) + 65536 zero bytes.
- Summary words at `s[16000..16006]`: `overall_ok`, `passed (42)`, `total (42)`, `first_fail (0)`, `a_passed (21)`, `b_ok (1)`, `magic (0x42465331 "BFS1")`.
- Per-check flags at `s[4096..4137]` (42 deterministic checks).

No modifications to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`. Zero `.sh`/`.py`/`.mjs`/`.c` files added.
