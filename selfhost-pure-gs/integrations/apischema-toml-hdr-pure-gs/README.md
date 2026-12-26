# apischema-toml-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Python apischema `[tool.apischema]` TOML serialization config headers.

## Allowlisted Keys (12)

- Non-boolean: `aliaser`, `coercer`, `version`
- Boolean (`true`/`false`): `additional_properties`, `skip_defaults`, `skip_none`, `exclude_unset`, `check_type`, `fall_back_on_default`, `required`, `deprecated`, `order`

## Properties

- Pure-GS static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- Compiled with `gs_driver_p3.elf --det-compile --region-result --geo 8192,0,0,0,0,0,0,0`
- `#` comments, `LF`/`CRLF`, duplicate key rejection via staged pending slot (`4026`), control-byte (`1`) and bare-CR (`2`) rejection
- 48/48 embedded self-test vectors (`APIS` magic `1397313601`), deterministic 2-run SHA-256 parity under `timeout 3s env -i PATH=""`
