# cohesion-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Cohesion Python class cohesion checker TOML configuration (`[tool.cohesion]` / `cohesion.toml`).

- Allowlisted keys (12): `files`, `exclude`, `limit`, `below`, `above`, `percentage`, `verbose`, `quiet`, `format`, `ignore`, `sort`, `strict`
- Boolean keys: `percentage`, `verbose`, `quiet`, `strict`
- Features: optional `[tool.cohesion]` section header, `#` comments, `LF`/`CRLF`, duplicate section/key rejection, unknown section/key rejection, invalid boolean rejection, bare CR and control-byte rejection
- Magic: `COHS` (`1129269331`)
- Self-tests: `48/48 PASS`
- Build: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
