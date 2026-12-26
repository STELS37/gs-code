# pydocstyle-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for pydocstyle Python docstring convention checker TOML configuration (`[tool.pydocstyle]` / `pydocstyle.toml`).

- Allowlisted keys (12): `convention`, `select`, `ignore`, `add-select`, `add-ignore`, `match`, `match-dir`, `ignore-decorators`, `property-decorators`, `inherit`, `verbose`, `debug`
- Boolean keys: `inherit`, `verbose`, `debug`
- Features: optional `[tool.pydocstyle]` section header, `#` comments, `LF`/`CRLF`, duplicate section/key rejection, unknown section/key rejection, invalid boolean rejection, bare CR and control-byte rejection
- Magic: `PYDS` (`1348027475`)
- Self-tests: `48/48 PASS`
- Build: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
