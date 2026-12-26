# beartype-toml-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for `beartype` (`[tool.beartype]`) TOML configuration headers.

- Allowlisted keys (12): `strategy`, `violation_door_type`, `violation_param_type`, `violation_return_type`, `violation_type`, `violation_verbosity`, `warning_cls_on_decorator_exception`, `claw_is_pep526`, `is_color`, `is_debug`, `is_pep484_tower`, `is_random`
- Boolean keys (5): `claw_is_pep526`, `is_color`, `is_debug`, `is_pep484_tower`, `is_random`
- Validation: `#` comments, `LF`/`CRLF` line endings, duplicate key rejection via staged pending slot, unknown section/key rejection, invalid boolean rejection, bare `CR` rejection, control-byte rejection
- Binary: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- Tests: 48/48 deterministic vectors (`env -i PATH=""`)
- Magic: `BTYP` (`1112824144`)
