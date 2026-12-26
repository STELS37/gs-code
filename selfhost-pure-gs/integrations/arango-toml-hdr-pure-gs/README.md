# arango-toml-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for ArangoDB `[tool.arango]` TOML configuration.

- **Section**: `[tool.arango]`
- **Allowlisted keys (12)**: `endpoint`, `database`, `username`, `password`, `verify`, `timeout`, `max_retries`, `pool_size`, `ssl_ca`, `compression`, `journal_size`, `app_name`
- **Boolean keys (2)**: `verify`, `compression`
- **Features**: `#` comments, `LF`/`CRLF` line endings, duplicate section rejection, duplicate key rejection via staged pending slot, control-byte & bare-CR rejection, strict `true`/`false` bool check.
- **Magic**: `ARNG` (`1095913031` / `0x41524e47`)
- **Error codes**: `0=ok`, `1=ctrl`, `2=bare CR`, `3=syntax`, `4=bad sec`, `5=dup sec`, `6=dup key`, `7=unknown key`, `8=empty val`, `9=bad bool`
- **Self-tests**: 48 deterministic cases (`48/48 PASS`)
- **Build**: `gs_driver_p3.elf --det-compile arango_toml_hdr_pure_gs_gate.gs arango_toml_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
