# tortoise-orm-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Python `tortoise-orm` (`[tool.tortoise]`) async ORM TOML configuration headers.

## Allowlisted Keys
- Boolean: `use_tz`, `generate_schemas`, `add_exception_handlers`, `strict`
- Non-boolean: `db_url`, `modules`, `timezone`, `connection_name`, `max_size`, `min_size`, `pool_recycle`, `encoding`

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
  --det-compile tortoise_orm_toml_hdr_pure_gs_gate.gs tortoise_orm_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Magic: `TORM` (`0x544f524d` / `1414484557`)
- ELF64 static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Binary size: `129706` bytes
- ELF SHA-256: `12cccb2771941d1dad673a4350f04387072ddaf05629fc14c8b64b86cf398323`
- Embedded self-tests: `48/48 PASS` under `timeout 3s env -i PATH=""`
- 2-run output parity SHA-256: `490471253a597123de433e8bc6d16124bcbfaacd7c2d84bf71c5441a083064d4`
