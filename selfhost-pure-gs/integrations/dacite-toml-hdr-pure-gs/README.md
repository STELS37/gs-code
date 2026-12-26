# dacite-toml-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Python dacite `[tool.dacite]` TOML dataclass deserialization config headers.

## Allowlisted Keys (12)

- Non-boolean: `cast`, `type_hooks`, `encoding`, `version`
- Boolean (`true`/`false`): `strict`, `check_types`, `strict_unions_match`, `forward_references`, `strict_values`, `convert_none`, `forbid_extra`, `ignore_case`

## Properties

- Pure-GS static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- Compiled with `gs_driver_p3.elf --det-compile --region-result --geo 8192,0,0,0,0,0,0,0`
- `#` comments, `LF`/`CRLF`, duplicate key rejection via staged pending slot (`4026`), control-byte (`1`) and bare-CR (`2`) rejection
- 48/48 embedded self-test vectors (`DACT` magic `1413693764`), deterministic 2-run SHA-256 parity under `timeout 3s env -i PATH=""`
