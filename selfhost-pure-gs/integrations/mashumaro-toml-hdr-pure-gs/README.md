# mashumaro-toml-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Python mashumaro `[tool.mashumaro]` TOML dataclass serialization config headers.

## Allowlisted Keys (12)

- Non-boolean: `code_generation_options`, `dialect`, `version`
- Boolean (`true`/`false`): `forbid_extra_keys`, `omit_none`, `omit_default`, `lazy_compilation`, `sort_keys`, `allow_postponed_evaluation`, `serialize_by_alias`, `namedtuple_as_dict`, `debug`

## Properties

- Pure-GS static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- Compiled with `gs_driver_p3.elf --det-compile --region-result --geo 8192,0,0,0,0,0,0,0`
- `#` comments, `LF`/`CRLF`, duplicate key rejection via staged pending slot (`4026`), control-byte (`1`) and bare-CR (`2`) rejection
- 48/48 embedded self-test vectors (`MSHM` magic `1296585549`), deterministic 2-run SHA-256 parity under `timeout 3s env -i PATH=""`
