# piccolo-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Python `piccolo` (`[tool.piccolo]`) async ORM TOML configuration headers.

## Allowlisted Keys
- Boolean: `echo`, `ssl`, `autocommit`, `strict`
- Non-boolean: `db_url`, `schema`, `pool_size`, `max_overflow`, `timeout`, `migrations_folder`, `encoding`, `version`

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
  --det-compile piccolo_toml_hdr_pure_gs_gate.gs piccolo_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Magic: `PICC` (`0x50494343` / `1346978627`)
- ELF64 static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Binary size: `123210` bytes
- ELF SHA-256: `3f21ccc2333afc9fd12d7eeb71c9f3e4919c533643931c2ee8456ba67e7be4e6`
- Embedded self-tests: `48/48 PASS` under `timeout 3s env -i PATH=""`
- 2-run output parity SHA-256: `13d12034fb5d9096acfaabfe7ca5611c52145a5f5ea3be9c189aa77247272cd4`
