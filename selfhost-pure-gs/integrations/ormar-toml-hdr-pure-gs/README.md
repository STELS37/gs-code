# ormar-toml-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Python Ormar async ORM `[tool.ormar]` TOML configuration.

- **Section**: `[tool.ormar]`
- **Allowlisted keys (12)**: `db_uri`, `driver`, `host`, `port`, `user`, `database`, `debug`, `cache`, `pool_size`, `auto_commit`, `encoding`, `strict`
- **Boolean keys (4)**: `debug`, `cache`, `auto_commit`, `strict`
- **Features**: `#` comments, `LF`/`CRLF` line endings, duplicate section rejection, duplicate key rejection via staged pending slot, control-byte & bare-CR rejection, strict `true`/`false` bool check.
- **Magic**: `ORMR` (`1330793810` / `0x4f524d52`)
- **Error codes**: `0=ok`, `1=ctrl`, `2=bare CR`, `3=syntax`, `4=bad sec`, `5=dup sec`, `6=dup key`, `7=unknown key`, `8=empty val`, `9=bad bool`
- **Self-tests**: 48 deterministic cases (`48/48 PASS`)
- **Build**: `gs_driver_p3.elf --det-compile ormar_toml_hdr_pure_gs_gate.gs ormar_toml_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
