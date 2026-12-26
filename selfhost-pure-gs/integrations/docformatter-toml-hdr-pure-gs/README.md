# docformatter-toml-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for `docformatter` TOML configuration (`[tool.docformatter]`).

- Pivoted from `interrogate-toml-hdr-pure-gs/` (already present on `origin/main`).
- Allowlisted keys (12): `wrap-summaries`, `wrap-descriptions`, `blank`, `pre-summary-newline`, `pre-summary-space`, `make-summary-multi-line`, `close-quotes-on-newline`, `in-place`, `recursive`, `black`, `style`, `exclude`.
- Boolean keys (8): `blank`, `pre-summary-newline`, `pre-summary-space`, `make-summary-multi-line`, `close-quotes-on-newline`, `in-place`, `recursive`, `black`.
- Checks: `#` comments, `LF`/`CRLF`, duplicate key rejection via staged pending slot, unknown section/key rejection, invalid boolean rejection, bare `\r` and control-byte rejection.
- Binary: `docformatter_toml_hdr_pure_gs_gate.elf` (`143642` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, magic `DFMT` / `1145458004`).
- Vectors: `48/48 PASS` (`nw=8192`, runtime `<3s` under `env -i PATH=""`).
- 2-run stdout parity SHA-256: `9ecab02647652bd6b955711775658563c3fbaf7cde2977dfdf38b5b61a6ea472`.
