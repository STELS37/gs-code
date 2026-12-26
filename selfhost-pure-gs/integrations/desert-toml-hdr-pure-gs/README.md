# desert-toml-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Python desert `[tool.desert]` TOML dataclass serialization/deserialization config headers (pivoted from existing `cattrs-toml-hdr-pure-gs`, `pydantic-toml-hdr-pure-gs`, and `attrs-toml-hdr-pure-gs`).

## Allowlisted Keys (12)

- Non-boolean: `meta`, `unknown`, `default`, `encoding`
- Boolean (`true`/`false`): `ordered`, `many`, `partial`, `strict`, `only_known`, `allow_none`, `include_default`, `debug`

## Properties

- Pure-GS static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- Compiled with `gs_driver_p3.elf --det-compile --region-result --geo 8192,0,0,0,0,0,0,0`
- `#` comments, `LF`/`CRLF`, duplicate key rejection via staged pending slot (`4026`), control-byte (`1`) and bare-CR (`2`) rejection
- 48/48 embedded self-test vectors (`DSRT` magic `1146311252`), deterministic 2-run SHA-256 parity under `timeout 3s env -i PATH=""`
