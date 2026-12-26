# attrs-toml-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Python `attrs`/`cattrs` (`[tool.attrs]`) TOML configuration headers.

- Allowlisted keys (12, all boolean): `frozen`, `slots`, `auto_attribs`, `kw_only`, `order`, `eq`, `repr`, `hash`, `cache_hash`, `match_args`, `unsafe_hash`, `init`
- Validation: `#` comments, `LF`/`CRLF` line endings, duplicate key rejection via staged pending slot, unknown section/key rejection, invalid boolean rejection, bare `CR` rejection, control-byte rejection
- Binary: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- Tests: 48/48 deterministic vectors (`env -i PATH=""`)
- Magic: `ATTR` (`1096045650`)
