# daemontools-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for daemontools/runit-style service supervisor env & run-limit config files.

## Features
- Allowlisted keys: `SERVICE_NAME`, `EXEC_PATH`, `RUN_USER`, `LOG_DIR`, `MAX_OPEN_FILES`, `MEMORY_LIMIT`, `RESTART_DELAY`, `SOFTLIMIT_BYTES`, `ENV_DIR`, `UMASK`, `PID_FILE`, `ENABLED`.
- Supports `#` comments (full-line and inline) and `LF`/`CRLF` line endings.
- Rejects duplicate keys via staged pending bit flushed at EOL/EOF, unknown/lowercase keys, missing values, bare `CR`, control bytes, `TAB`, and `DEL`.
- Deterministic static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`, `MAGIC=0x44544C53`).
- Built-in deterministic self-test suite: **46/46 PASS**.

## Build
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile daemontools_conf_hdr_pure.gs daemontools_conf_hdr_pure.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Size: `53482` bytes
- SHA-256: `0dd8076828a813da23b60103c597a6946942da300df6a7bc9bf0bb534e3562f6`
- Runtime 2-run parity (`timeout 3s env -i PATH=""`): `4d67793e7ce4c4b7e1f3d337b7ae6382b58c78552525f5201a22a0137639f009`
