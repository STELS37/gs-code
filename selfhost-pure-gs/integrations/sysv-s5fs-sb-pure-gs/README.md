# sysv-s5fs-sb-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for the **AT&T Unix System V s5fs superblock** (512-byte little-endian sector).

## Verified Layout & Security Rules
- Minimum sector length: `buf_len >= 512`
- `s_magic` (`0x000..0x003`, LE32): `0xFD187E20` (safe bytewise check `0x20 0x7E 0x18 0xFD`)
- `s_type` (`0x004..0x007`, LE32): `{1, 2, 3}` (512/1024/2048 B blocks), bit-31 clear
- `s_isize` (`0x008..0x00B`, LE32): `>= 2 && < s_fsize` (capped `<= 67108864` for overflow safety), bit-31 clear
- `s_fsize` (`0x00C..0x00F`, LE32): `> 0`, bit-31 clear
- `s_tfree` (`0x010..0x013`, LE32): `<= s_fsize`, bit-31 clear
- `s_tinode` (`0x014..0x017`, LE32): `<= (s_isize - 2) * 16`, bit-31 clear
- `s_fname[6]` (`0x018..0x01D`): printable ASCII (`0x20..0x7E`) or NUL padding, no control bytes or non-NUL after NUL
- `s_fpack[6]` (`0x01E..0x023`): printable ASCII (`0x20..0x7E`) or NUL padding, no control bytes or non-NUL after NUL
- `s_state` (`0x024..0x027`, LE32): allowlist `0x7C269D38` (clean) or `0x00000001` (active)

## Build & Run
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/sysv-s5fs-sb-pure-gs/sysv_s5fs_sb_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sysv-s5fs-sb-pure-gs/sysv_s5fs_sb_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

Run under `env -i PATH=""` with the 8-byte `--region-result` header (`LE32 16384`, `LE32 0`) + 65536 zero bytes.
- Summary words at `s[16000..16006]`: `overall_ok`, `passed (42)`, `total (42)`, `first_fail (0)`, `a_passed (21)`, `b_ok (1)`, `magic (0x53354635 "S5F5")`.
- Per-check flags at `s[4096..4137]` (42 deterministic checks).

No modifications to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`. Zero `.sh`/`.py`/`.mjs`/`.c` files added.
