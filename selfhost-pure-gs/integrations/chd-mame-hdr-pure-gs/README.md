# CHD MAME Header Pure-GS Zero-Libc Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for MAME `.chd` (Compressed Hunks of Data) v3/v4/v5 BE headers (`selfhost-pure-gs/integrations/chd-mame-hdr-pure-gs/`).

## Properties
- **Strict linear `s:ints`**: zero recursion, flat `iterate(...)` (no nested `iterate`), single-use `fn __l_N(...)` helpers, no bit-31 signed `i32` shifts, no reserved `record` identifiers.
- **Framing**: exact 8-byte ASCII magic `"MComprHD"`, BE32 `version` in `{3, 4, 5}`, exact version-length check (`v3`: `120`, `v4`: `108`, `v5`: `124`), `buf_len >= length`.
- **Security guards**: `1 <= hunk_bytes <= 67108864` (no bit-31 overflow); for v3/v4 `compression <= 3` and `total_hunks >= 1` (no bit-31); for v5 `unit_bytes >= 1` (no bit-31), `hunk_bytes % unit_bytes == 0`, and 4 compressor 4CC tags (all-zero or printable ASCII `32..126`).
- **Zero-libc ELF64**: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, deterministic double-compile (`DET=true`), verified under `env -i PATH=""`.

## Build & Verify
```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/chd-mame-hdr-pure-gs/chd_mame_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/chd-mame-hdr-pure-gs/chd_mame_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Gate Output ABI (`8192` `i32` LE words / `32768` B)
- `s[7936..7943]`: `(overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1145586509)` (`"MCHD"`).
- `s[7944..7987]`: per-check `PASS(1)/FAIL(0)` for checks `1..44`.

## Verified Artifacts
- `chd_mame_hdr_pure_gs_gate.elf`: `20730` B, SHA-256 `87c3d7aa670d2e1a0403bb460742faec1283063601d284f8252bdc22faf02ae1`
- Checks: `44/44 PASS`
- 2-run output SHA-256 parity (`env -i PATH=""`): `1d1922515b31275ae62deda94412e2bfdd9db1c5efc4a4df2a146cffd6eeee55`
