# sqlmodel-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Python `sqlmodel` (`[tool.sqlmodel]`) ORM TOML configuration headers.

## Allowlisted Keys
- Boolean: `echo`, `pool_pre_ping`, `future`, `autoflush`, `autocommit`, `expire_on_commit`, `strict`
- Non-boolean: `pool_size`, `max_overflow`, `pool_timeout`, `pool_recycle`, `encoding`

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
  --det-compile sqlmodel_toml_hdr_pure_gs_gate.gs sqlmodel_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Magic: `SQLM` (`0x53514c4d` / `1397836877`)
- ELF64 static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Binary size: `125482` bytes
- ELF SHA-256: `1807cba7a1e0e11fe0fcdbacf6a1e86f682099cf4bd7bee92cc29861641452cb`
- Embedded self-tests: `48/48 PASS` under `timeout 3s env -i PATH=""`
- 2-run output parity SHA-256: `20651b23b9c8a08a86549d1e651fc26049a372b176d4601ffabd7a519f2dfdc7`
