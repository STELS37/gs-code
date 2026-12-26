# peewee-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Python `peewee` (`[tool.peewee]`) ORM TOML configuration headers.

## Allowlisted Keys
- Boolean: `autorollback`, `thread_safe`, `autoconnect`, `legacy_table_names`, `strict`
- Non-boolean: `database`, `field_types`, `operations`, `pool_size`, `stale_timeout`, `encoding`, `version`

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
  --det-compile peewee_toml_hdr_pure_gs_gate.gs peewee_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Magic: `PEEW` (`0x50454557` / `1346717015`)
- ELF64 static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Binary size: `126458` bytes
- ELF SHA-256: `d3f5277383ea13f484d37529d6d30623f81301fe60d9519de04784503bb7edd8`
- Embedded self-tests: `48/48 PASS` under `timeout 3s env -i PATH=""`
- 2-run output parity SHA-256: `0bd63a322a78db33fbbc2eb6a6ef53b6c9cd8eaf35daad0b2a4e81e63f8bba0a`
