# pck-godot-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for the **Godot Engine PCK resource pack header (`.pck` v1/v2)**.

## Verified Layout & Security Rules
- Minimum length: `buf_len >= 88` (v1) / `buf_len >= 96` (v2)
- `magic` (`0..3`): ASCII `"GDPC"` (`0x47 0x44 0x50 0x43`)
- `format_version` (`4..7`, LE32): `{1, 2}`, bit-31 clear
- `engine_major` (`8..11`, LE32): `[2, 4]`, `engine_minor` (`12..15`): `<= 20`, `engine_patch` (`16..19`): `<= 50`
- v1: 16 reserved LE32 words (`20..83`) must be `0`; `file_count` (`84..87`) in `[1, 32]`
- v2: `flags` (`20..23`) masked to `0x01`; `file_base` (`24..31`, LE64) in `[96, buf_len]`; reserved bytes (`32..91`) must be `0`; `file_count` (`92..95`) in `[1, 32]`
- Entry walk (single flat `iterate`, no nested `iterate`): `path_len` in `[1, 128]`, printable ASCII (`0x20..0x7E`, rejects `/`, `\`, `..`, control bytes), non-bit-31 `file_offset`/`file_size` fitting inside `buf_len`

## Build & Run
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/pck-godot-hdr-pure-gs/pck_godot_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/pck-godot-hdr-pure-gs/pck_godot_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

Run under `env -i PATH=""` with the 8-byte `--region-result` header (`LE32 16384`, `LE32 0`) + 65536 zero bytes.
- Summary words at `s[16000..16006]`: `overall_ok`, `passed (42)`, `total (42)`, `first_fail (0)`, `a_passed (21)`, `b_ok (1)`, `magic (0x47445043 "GDPC")`.
- Per-check flags at `s[4096..4137]` (42 deterministic checks).

No modifications to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`. Zero `.sh`/`.py`/`.mjs`/`.c` files added.
