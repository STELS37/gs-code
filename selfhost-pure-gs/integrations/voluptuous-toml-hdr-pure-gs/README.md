# voluptuous-toml-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Python Voluptuous `[tool.voluptuous]` TOML schema/config headers.

## Allowlisted Keys (12)

- Non-boolean: `extra`, `coerce`, `default`, `msg`, `description`, `min_length`, `max_length`, `range`
- Boolean (`true`/`false`): `required`, `remove_extra`, `allow_empty`, `strict`

## Properties

- Pure-GS static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- Compiled with `gs_driver_p3.elf --det-compile --region-result --geo 8192,0,0,0,0,0,0,0`
- `#` comments, `LF`/`CRLF`, duplicate key rejection via staged pending slot (`4026`), control-byte (`1`) and bare-CR (`2`) rejection
- 48/48 embedded self-test vectors (`VOLU` magic `1431064406`), deterministic 2-run SHA-256 parity under `timeout 3s env -i PATH=""`
