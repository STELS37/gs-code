# procfile-heroku-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Heroku / Foreman `Procfile` process declaration files.

## Checks Enforced
- ASCII `Procfile` with `LF`/`CRLF` line endings (bare `CR` rejected), blank lines, and `#` comment lines.
- At least one process declaration line `<type>: <command>` (empty and comments-only files rejected).
- `<type>` matches `[a-z][a-z0-9_-]*` (max 32 chars, no leading whitespace, no uppercase or digit-leading identifiers).
- Duplicate `<type>` detection (up to 12 unique process types via triple `i32`-safe polynomial hash + exact length).
- `<command>` after `:` is non-empty printable ASCII (leading/trailing spaces/tabs ignored; disallowed control bytes, NUL, and DEL rejected).

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- ABI: `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Magic: `0x50524346` (`"PRCF"` = `1347568454`)
- Binary: `procfile_heroku_hdr_pure_gs_gate.elf` (`67066` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- Self-tests: `44/44 PASS` (16 positive, 28 negative)
- 2-run output parity SHA-256 (`env -i PATH=""`): `e896282d9e357ec249e987a42f73102fe7c04f1f2c03fc8c20be507865f40847`
