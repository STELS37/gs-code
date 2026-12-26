# eradicate-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for eradicate Python dead commented-out code remover TOML configuration (`[tool.eradicate]` / `eradicate.toml`).

- Allowlisted keys (12): `in-place`, `recursive`, `aggressive`, `whitelist-extend`, `whitelist`, `exclude`, `auto`, `quiet`, `verbose`, `jobs`, `line-range`, `encoding`
- Boolean keys: `in-place`, `recursive`, `aggressive`, `auto`, `quiet`, `verbose`
- Features: optional `[tool.eradicate]` section header, `#` comments, `LF`/`CRLF`, duplicate section/key rejection, unknown section/key rejection, invalid boolean rejection, bare CR and control-byte rejection
- Magic: `ERAD` (`1163018564`)
- Self-tests: `48/48 PASS`
- Build: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
