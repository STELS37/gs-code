# darglint-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for darglint Python docstring linter TOML configuration (`[tool.darglint]` / `darglint.toml`).

- Allowlisted keys (12): `docstring_style`, `strictness`, `message_template`, `enable`, `ignore`, `ignore_regex`, `ignore_raise`, `ignore_properties`, `long_description_regex`, `indentation`, `verbosity`, `log_level`
- Boolean keys: `ignore_properties`
- Features: optional `[tool.darglint]` section header, `#` comments, `LF`/`CRLF`, duplicate section/key rejection, unknown section/key rejection, invalid boolean rejection, bare CR and control-byte rejection
- Magic: `DARG` (`1145131591`)
- Self-tests: `48/48 PASS`
- Build: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
