# vpk-valve-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for the **Valve VPK (`.vpk` v1/v2) directory archive header**.

## Verified Layout & Security Rules
- Minimum length: `buf_len >= 12` (v1) / `buf_len >= 28` (v2)
- `signature` (`0..3`, LE32): `0x55AA1234` (`0x34 0x12 0xAA 0x55`)
- `version` (`4..7`, LE32): `{1, 2}`, bit-31 clear
- `tree_size` (`8..11`, LE32): `>= 1`, bit-31 clear
- v1 exact match: `12 + tree_size == buf_len`
- v2 extra fields (`12..27`, LE32, bit-31 clear):
  - `file_data_section_size`
  - `archive_md5_section_size` (`% 28 == 0`)
  - `other_md5_section_size` (`0` or `48`)
  - `signature_section_size`
  - Exact overflow-safe sequential match: `28 + tree_size + file_data + archive_md5 + other_md5 + signature == buf_len`

## Build & Run
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/vpk-valve-hdr-pure-gs/vpk_valve_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vpk-valve-hdr-pure-gs/vpk_valve_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

Run under `env -i PATH=""` with the 8-byte `--region-result` header (`LE32 16384`, `LE32 0`) + 65536 zero bytes.
- Summary words at `s[16000..16006]`: `overall_ok`, `passed (42)`, `total (42)`, `first_fail (0)`, `a_passed (21)`, `b_ok (1)`, `magic (0x56504B31 "VPK1")`.
- Per-check flags at `s[4096..4137]` (42 deterministic checks).

No modifications to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`. Zero `.sh`/`.py`/`.mjs`/`.c` files added.
