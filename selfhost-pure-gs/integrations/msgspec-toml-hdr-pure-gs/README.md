# msgspec-toml-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Python msgspec `[tool.msgspec]` TOML schema/serialization config headers.

## Allowlisted Keys (12)

- Non-boolean: `rename`, `tag`, `tag_field`
- Boolean (`true`/`false`): `strict`, `forbid_unknown_fields`, `omit_defaults`, `array_like`, `frozen`, `kw_only`, `gc`, `dict`, `order`

## Properties

- Pure-GS static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- Compiled with `gs_driver_p3.elf --det-compile --region-result --geo 8192,0,0,0,0,0,0,0`
- `#` comments, `LF`/`CRLF`, duplicate key rejection via staged pending slot (`4026`), control-byte (`1`) and bare-CR (`2`) rejection
- 48/48 embedded self-test vectors (`MSPC` magic `1129337677`), deterministic 2-run SHA-256 parity under `timeout 3s env -i PATH=""`
