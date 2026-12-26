# pydantic-core-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Python `pydantic-core` (`[tool.pydantic-core]`) TOML configuration headers.

## Allowlisted Keys
- Boolean: `strict`, `validate_assignment`, `arbitrary_types_allowed`, `from_attributes`, `populate_by_name`, `frozen`, `str_strip_whitespace`, `coerce_numbers_to_str`
- Non-boolean: `revalidate_instances`, `extra`, `ser_json_timedelta`, `ser_json_bytes`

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
  --det-compile pydantic_core_toml_hdr_pure_gs_gate.gs pydantic_core_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Magic: `PYDC` (`0x50594443` / `1348027459`)
- ELF64 static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Binary size: `143898` bytes
- ELF SHA-256: `e25ceaf8868d2faaa23696c993f5d64f1dbee25257c16797c89d31cd551c95e3`
- Embedded self-tests: `48/48 PASS` under `timeout 3s env -i PATH=""`
- 2-run output parity SHA-256: `4c1df1da0f0b963fb665f7d503f6b364ec9f582285e3e3c97a2b3b1650a228af`
