# trafaret-toml-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Python Trafaret `[tool.trafaret]` TOML validation config headers (pivoted from existing `marshmallow-toml-hdr-pure-gs`, `cerberus-toml-hdr-pure-gs`, and `voluptuous-toml-hdr-pure-gs`).

## Allowlisted Keys (12)

- Non-boolean: `default`, `to_name`, `regex`, `encoding`
- Boolean (`true`/`false`): `allow_extra`, `ignore_extra`, `optional`, `allow_blank`, `nullable`, `strict`, `check_all`, `debug`

## Properties

- Pure-GS static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- Compiled with `gs_driver_p3.elf --det-compile --region-result --geo 8192,0,0,0,0,0,0,0`
- `#` comments, `LF`/`CRLF`, duplicate key rejection via staged pending slot (`4026`), control-byte (`1`) and bare-CR (`2`) rejection
- 48/48 embedded self-test vectors (`TRFT` magic `1413894740`), deterministic 2-run SHA-256 parity under `timeout 3s env -i PATH=""`
