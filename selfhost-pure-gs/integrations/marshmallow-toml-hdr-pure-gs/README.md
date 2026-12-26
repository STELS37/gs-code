# marshmallow-toml-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Python Marshmallow (`[tool.marshmallow]`) TOML configuration headers.

- Allowlisted keys (12): `unknown`, `error_messages`, `data_key`, `validate`, `ordered`, `load_only`, `dump_only`, `required`, `allow_none`, `strict`, `many`, `partial`
- Boolean keys (8): `ordered`, `load_only`, `dump_only`, `required`, `allow_none`, `strict`, `many`, `partial`
- Validation: `#` comments, `LF`/`CRLF` line endings, duplicate key rejection via staged pending slot, unknown section/key rejection, invalid boolean rejection, bare `CR` rejection, control-byte rejection
- Binary: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- Tests: 48/48 deterministic vectors (`env -i PATH=""`)
- Magic: `MRSH` (`1297240904`)
