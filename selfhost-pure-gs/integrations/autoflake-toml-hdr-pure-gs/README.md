# autoflake-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for autoflake Python unused imports/variables remover TOML configuration (`[tool.autoflake]` / `autoflake.toml`).

- Allowlisted keys (12): `check`, `check-diff`, `in-place`, `recursive`, `expand-star-imports`, `remove-all-unused-imports`, `ignore-init-module-imports`, `remove-duplicate-keys`, `remove-unused-variables`, `remove-rhs-for-unused-variables`, `exclude`, `imports`
- Boolean keys: `check`, `check-diff`, `in-place`, `recursive`, `expand-star-imports`, `remove-all-unused-imports`, `ignore-init-module-imports`, `remove-duplicate-keys`, `remove-unused-variables`, `remove-rhs-for-unused-variables`
- Features: optional `[tool.autoflake]` section header, `#` comments, `LF`/`CRLF`, duplicate section/key rejection, unknown section/key rejection, invalid boolean rejection, bare CR and control-byte rejection
- Magic: `AFLA` (`1095126081`)
- Self-tests: `48/48 PASS`
- Build: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
