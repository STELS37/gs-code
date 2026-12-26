# pydantic-toml-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Pydantic (`[tool.pydantic]`) TOML configuration headers.

- Allowlisted keys (12): `extra_fields`, `init_forbid_extra`, `init_typed`, `warn_required_dynamic_aliases`, `warn_untyped_fields`, `debug_mode`, `strict_validation`, `validate_default`, `validate_assignment`, `frozen`, `str_strip_whitespace`, `coerce_numbers_to_str`
- Boolean keys (11): `init_forbid_extra`, `init_typed`, `warn_required_dynamic_aliases`, `warn_untyped_fields`, `debug_mode`, `strict_validation`, `validate_default`, `validate_assignment`, `frozen`, `str_strip_whitespace`, `coerce_numbers_to_str`
- Validation: `#` comments, `LF`/`CRLF` line endings, duplicate key rejection via staged pending slot, unknown section/key rejection, invalid boolean rejection, bare `CR` rejection, control-byte rejection
- Binary: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- Tests: 48/48 deterministic vectors (`env -i PATH=""`)
- Magic: `PYDN` (`1348027470`)
