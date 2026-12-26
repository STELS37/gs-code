# pytype-toml-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Google `pytype` (`[tool.pytype]`) TOML configuration headers.

- Allowlisted keys (12): `inputs`, `exclude`, `python_version`, `pythonpath`, `output`, `jobs`, `disable`, `strict_import`, `strict_parameter_checks`, `precise_return`, `protocols`, `overriding_parameter_count_checks`
- Boolean keys (5): `strict_import`, `strict_parameter_checks`, `precise_return`, `protocols`, `overriding_parameter_count_checks`
- Validation: `#` comments, `LF`/`CRLF` line endings, duplicate key rejection via staged pending slot, unknown section/key rejection, invalid boolean rejection, bare `CR` rejection, control-byte rejection
- Binary: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- Tests: 48/48 deterministic vectors (`env -i PATH=""`)
- Magic: `PYTY` (`1348031577`)
