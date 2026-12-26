# beanie-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Python `beanie` (`[tool.beanie]`) MongoDB ODM TOML configuration headers.

## Allowlisted Keys
- Boolean: `allow_index_dropping`, `keep_nulls`, `use_state_management`, `state_management_save_previous`, `validate_on_save`, `use_revision`, `strict`
- Non-boolean: `database`, `max_nesting_depth`, `bson_encoders`, `encoding`, `version`

## Validation Rules
- Double-hash section & key lookup (`h1`: init `7`, mult `131`, mod `1000003`; `h2`: init `13`, mult `257`, mod `1000003`)
- `#` full-line and inline comments
- `LF` and `CRLF` line endings
- Duplicate key rejection via staged pending slot (`4026` -> `4012`)
- Control-byte rejection (error code `1`) and bare-CR rejection (error code `2`)
- Boolean literal checking for boolean keys (error code `9`)
- Empty value rejection (error code `8`), unknown key rejection (error code `7`), duplicate key (error code `6`), duplicate section (error code `5`), invalid section (error code `4`), syntax error (error code `3`)

## Build
```sh
/srv/projects/gs-code/selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile beanie_toml_hdr_pure_gs_gate.gs beanie_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Magic: `BEAN` (`0x4245414e` / `1111834958`)
- ELF64 static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Binary size: `129210` bytes
- ELF SHA-256: `6bc5bbecae1df4417124a28bc0dfd8dcc818d1ab68360bc83f2074de17eb0036`
- Embedded self-tests: `48/48 PASS` under `timeout 3s env -i PATH=""`
- 2-run output parity SHA-256: `ec440bf066f1574d4ba5dbd86a72105356058ebac4836bcc05c8c5d8ea61afd4`
