# typeguard-toml-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Typeguard (`[tool.typeguard]`) TOML configuration headers.

- Allowlisted keys (12): `forward_ref_policy`, `typecheck_fail_callback`, `collection_check_strategy`, `max_depth`, `debug_instrument_warnings`, `include_unannotated_functions`, `export_type_annotations`, `suppress_warnings`, `check_argument_types`, `check_return_values`, `strict`, `enabled`
- Boolean keys (8): `debug_instrument_warnings`, `include_unannotated_functions`, `export_type_annotations`, `suppress_warnings`, `check_argument_types`, `check_return_values`, `strict`, `enabled`
- Validation: `#` comments, `LF`/`CRLF` line endings, duplicate key rejection via staged pending slot, unknown section/key rejection, invalid boolean rejection, bare `CR` rejection, control-byte rejection
- Binary: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- Tests: 48/48 deterministic vectors (`env -i PATH=""`)
- Magic: `TGRD` (`1413960260`)
