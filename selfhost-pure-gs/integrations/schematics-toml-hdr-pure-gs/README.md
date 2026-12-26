# schematics-toml-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Python Schematics `[tool.schematics]` TOML model validation config headers (pivoted from existing `colander-toml-hdr-pure-gs` and `jsonschema-cfg-hdr-pure-gs`).

## Allowlisted Keys (12)

- Non-boolean: `serialized_name`, `deserialize_from`, `default`, `export_level`
- Boolean (`true`/`false`): `required`, `strict`, `validate_all`, `partial`, `convert`, `trusted_data`, `serialize_when_none`, `lazy`

## Properties

- Pure-GS static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- Compiled with `gs_driver_p3.elf --det-compile --region-result --geo 8192,0,0,0,0,0,0,0`
- `#` comments, `LF`/`CRLF`, duplicate key rejection via staged pending slot (`4026`), control-byte (`1`) and bare-CR (`2`) rejection
- 48/48 embedded self-test vectors (`SCHM` magic `1396918349`), deterministic 2-run SHA-256 parity under `timeout 3s env -i PATH=""`
