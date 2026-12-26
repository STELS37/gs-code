# plum-toml-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Python plum-dispatch `[tool.plum]` TOML multiple-dispatch runtime type-checking config headers (pivoted from existing `beartype-toml-hdr-pure-gs` and `typeguard-toml-hdr-pure-gs`).

## Allowlisted Keys (12)

- Non-boolean: `precedence`, `resolver`, `encoding`, `version`
- Boolean (`true`/`false`): `strict`, `activate_type_checking`, `cache`, `convert`, `warn`, `debug`, `frozen`, `overload`

## Properties

- Pure-GS static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- Compiled with `gs_driver_p3.elf --det-compile --region-result --geo 8192,0,0,0,0,0,0,0`
- `#` comments, `LF`/`CRLF`, duplicate key rejection via staged pending slot (`4026`), control-byte (`1`) and bare-CR (`2`) rejection
- 48/48 embedded self-test vectors (`PLUM` magic `1347179853`), deterministic 2-run SHA-256 parity under `timeout 3s env -i PATH=""`
