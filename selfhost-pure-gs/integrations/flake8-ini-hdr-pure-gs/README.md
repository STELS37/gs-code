# `flake8-ini-hdr-pure-gs`

Standalone pure-GS static zero-libc ELF64 validator gate for Flake8 `.flake8` INI configuration headers.

## Contract & Scope
- Input length bounds: `1..511` bytes (`--geo 8192,0,0,0,0,0,0,0 --region-result`).
- Rejects CR without LF, tab characters, and control bytes; accepts `LF` and `CRLF` line endings.
- Rejects empty / comment-only configs and directives before the `[flake8]` section header.
- Requires unique `[flake8]` section header (rejects unknown sections and duplicate `[flake8]`).
- Validates allowlisted Flake8 keys (`key=value`), rejects duplicate keys, unknown keys, and missing `=`.
- Embedded self-test suite: **46/46 PASS** (`FAIL_COUNT=0`).

## Build & Verification
```sh
/srv/projects/gs-code/selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile flake8_ini_hdr_pure_gs_gate.gs flake8_ini_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: **`` bytes**
- SHA-256: ``
- Deterministic 2x build: `DET=true`
- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- 2-run parity under `env -i PATH=""`: ``
