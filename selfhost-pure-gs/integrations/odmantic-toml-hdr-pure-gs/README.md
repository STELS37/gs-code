# odmantic-toml-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Python ODMantic async MongoDB ODM `[tool.odmantic]` TOML configuration (pivoted from existing `tortoise-orm-toml-hdr-pure-gs`).

- **Section**: `[tool.odmantic]`
- **Allowlisted keys (12)**: `mongo_uri`, `database`, `host`, `port`, `user`, `max_pool_size`, `timeout`, `debug`, `use_tls`, `auto_index`, `encoding`, `strict`
- **Boolean keys (4)**: `debug`, `use_tls`, `auto_index`, `strict`
- **Features**: `#` comments, `LF`/`CRLF` line endings, duplicate section rejection, duplicate key rejection via staged pending slot, control-byte & bare-CR rejection, strict `true`/`false` bool check.
- **Magic**: `ODMT` (`1329876308` / `0x4f444d54`)
- **Error codes**: `0=ok`, `1=ctrl`, `2=bare CR`, `3=syntax`, `4=bad sec`, `5=dup sec`, `6=dup key`, `7=unknown key`, `8=empty val`, `9=bad bool`
- **Self-tests**: 48 deterministic cases (`48/48 PASS`)
- **Build**: `gs_driver_p3.elf --det-compile odmantic_toml_hdr_pure_gs_gate.gs odmantic_toml_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
