# typical-toml-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Python typical `[tool.typical]` TOML type-safe serialization/validation config headers.

## Allowlisted Keys (12)

- Non-boolean: `serde`, `json_dumps`, `json_loads`, `encoding`, `version`
- Boolean (`true`/`false`): `strict`, `coerce`, `ignore_none`, `use_defaults`, `freeze`, `verbose`, `cache`

## Properties

- Pure-GS static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- Compiled with `gs_driver_p3.elf --det-compile --region-result --geo 8192,0,0,0,0,0,0,0`
- `#` comments, `LF`/`CRLF`, duplicate key rejection via staged pending slot (`4026`), control-byte (`1`) and bare-CR (`2`) rejection
- 48/48 embedded self-test vectors (`TYPL` magic `1415139404`), deterministic 2-run SHA-256 parity under `timeout 3s env -i PATH=""`
