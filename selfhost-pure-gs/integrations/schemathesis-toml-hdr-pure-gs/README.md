# schemathesis-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Python Schemathesis (`[tool.schemathesis]`) TOML configuration headers.

## Allowlisted Keys
- Boolean: `validate_schema`, `stateful`, `strict`, `debug`, `report`, `color`
- Non-boolean: `base_url`, `workers`, `max_examples`, `checks`, `encoding`, `version`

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
  --det-compile schemathesis_toml_hdr_pure_gs_gate.gs schemathesis_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Magic: `SCHT` (`0x53434854` / `1396918356`)
- ELF64 static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Binary size: `133290` bytes
- ELF SHA-256: `547cca14abc7181457e745dfbd083cf2352d326b59f2d8b42d07e70f6f85900f`
- Embedded self-tests: `48/48 PASS` under `timeout 3s env -i PATH=""`
- 2-run output parity SHA-256: `b4ff8345728034100557a54cee3561ba44d72a969e4ffe91f9e47a67c52ae3e2`
