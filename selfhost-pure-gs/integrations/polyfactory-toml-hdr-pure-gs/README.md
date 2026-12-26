# polyfactory-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Python `polyfactory` (`[tool.polyfactory]`) TOML configuration headers.

## Allowlisted Keys
- Boolean: `check_model`, `allow_none_optionals`, `set_as_default_factory_for_type`, `use_default`, `use_default_with_callable`, `randomize_collection_length`, `strict`
- Non-boolean: `seed`, `min_collection_length`, `max_collection_length`, `encoding`, `version`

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
  --det-compile polyfactory_toml_hdr_pure_gs_gate.gs polyfactory_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Magic: `PFAC` (`0x50464143` / `1346781507`)
- ELF64 static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Binary size: `135034` bytes
- ELF SHA-256: `fda572e0e662a77976737f3f8c4c5229109e50b9ed36b974b95f8123572a9f80`
- Embedded self-tests: `48/48 PASS` under `timeout 3s env -i PATH=""`
- 2-run output parity SHA-256: `2fd1b1c419b97a8c2e2e9699deb140a914a4c2226ccb4e0d242e0f1f527929c8`
