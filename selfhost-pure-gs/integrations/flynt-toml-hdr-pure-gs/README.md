# flynt-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for flynt Python f-string converter TOML configuration (`[tool.flynt]` / `flynt.toml`).

- Allowlisted keys (12): `line-length`, `transform-concats`, `transform-joins`, `aggressive`, `no-multiline`, `no-tp-expr`, `fail-on-change`, `dry-run`, `quiet`, `verbose`, `exclude`, `include`
- Boolean keys: `transform-concats`, `transform-joins`, `aggressive`, `no-multiline`, `no-tp-expr`, `fail-on-change`, `dry-run`, `quiet`, `verbose`
- Features: optional `[tool.flynt]` section header, `#` comments, `LF`/`CRLF`, duplicate section/key rejection, unknown section/key rejection, invalid boolean rejection, bare CR and control-byte rejection
- Magic: `FLYN` (`1179408718`)
- Self-tests: `48/48 PASS`
- Build: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
