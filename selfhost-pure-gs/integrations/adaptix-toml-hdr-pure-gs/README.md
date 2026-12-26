# adaptix-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Python `adaptix` (`[tool.adaptix]`) TOML configuration headers.

## Allowlisted Keys
- Boolean: `strict_coercion`, `debug_trail`, `allow_untyped_dict`, `allow_untyped_collections`, `omit_default`, `as_list`, `map_dict`, `strict`
- Non-boolean: `name_style`, `error_loc`, `encoding`, `version`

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
  --det-compile adaptix_toml_hdr_pure_gs_gate.gs adaptix_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Magic: `ADTX` (`0x41445458` / `1094997080`)
- ELF64 static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Binary size: `128506` bytes
- ELF SHA-256: `60e2599d43334be73d7a011f033e2140746ebdbf9d1e38214d4b56e1891d375f`
- Embedded self-tests: `48/48 PASS` under `timeout 3s env -i PATH=""`
- 2-run output parity SHA-256: `64d7ea26dde97b179d44ccb7240f4ce7fc50938f27339a969e042ee3ab5126a1`
