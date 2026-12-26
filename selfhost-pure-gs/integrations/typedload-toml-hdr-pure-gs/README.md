# typedload-toml-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Python typedload `[tool.typedload]` TOML type-checked loading/dumping config headers (pivoted from existing `msgspec-toml-hdr-pure-gs`, `dacite-toml-hdr-pure-gs`, and `mashumaro-toml-hdr-pure-gs`).

## Allowlisted Keys (12)

- Non-boolean: `handlers`, `failonextra_mode`, `strconstructed`, `encoding`
- Boolean (`true`/`false`): `failonextra`, `basiccast`, `pep563`, `raise_on_error`, `uniondebug`, `use_dataclass`, `ignore_defaults`, `strict`

## Properties

- Pure-GS static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- Compiled with `gs_driver_p3.elf --det-compile --region-result --geo 8192,0,0,0,0,0,0,0`
- `#` comments, `LF`/`CRLF`, duplicate key rejection via staged pending slot (`4026`), control-byte (`1`) and bare-CR (`2`) rejection
- 48/48 embedded self-test vectors (`TYLD` magic `1415138372`), deterministic 2-run SHA-256 parity under `timeout 3s env -i PATH=""`
