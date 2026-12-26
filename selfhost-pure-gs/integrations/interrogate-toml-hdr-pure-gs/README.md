# interrogate-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for interrogate Python docstring coverage checker TOML configuration (`[tool.interrogate]` / `interrogate.toml`).

- Allowlisted keys (12): `ignore-init-method`, `ignore-init-module`, `ignore-magic`, `ignore-semiprivate`, `ignore-private`, `ignore-nested-functions`, `ignore-nested-classes`, `ignore-setters`, `ignore-overloaded-functions`, `fail-under`, `exclude`, `verbose`
- Boolean keys: `ignore-init-method`, `ignore-init-module`, `ignore-magic`, `ignore-semiprivate`, `ignore-private`, `ignore-nested-functions`, `ignore-nested-classes`, `ignore-setters`, `ignore-overloaded-functions`
- Features: optional `[tool.interrogate]` section header, `#` comments, `LF`/`CRLF`, duplicate section/key rejection, unknown section/key rejection, invalid boolean rejection, bare CR and control-byte rejection
- Magic: `ITRG` (`1230262855`)
- Self-tests: `48/48 PASS`
- Build: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
