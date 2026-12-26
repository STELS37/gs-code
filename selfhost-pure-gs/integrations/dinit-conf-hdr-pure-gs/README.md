# dinit-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for dinit service supervisor configuration files.

## Features
- Allowlisted keys: `type`, `command`, `stop-command`, `restart`, `restart-delay`, `restart-limit-count`, `depends-on`, `waits-for`, `logfile`, `working-dir`, `run-as`, `env-file`.
- Supports `#` comments (full-line and inline) and `LF`/`CRLF` line endings.
- Rejects duplicate keys via staged pending bit flushed at EOL/EOF, unknown/uppercase keys, missing values, bare `CR`, control bytes, `TAB`, and `DEL`.
- Deterministic static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`, `MAGIC=0x44494E54`).
- Built-in deterministic self-test suite: **46/46 PASS**.

## Build
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile dinit_conf_hdr_pure.gs dinit_conf_hdr_pure.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Size: `59610` bytes
- SHA-256: `be2e3f09f254a82c8f6224b555b9797b90ed8cfab217b3aa1ed5276f3e0f7117`
- Runtime 2-run parity (`timeout 3s env -i PATH=""`): `7d099515e67d82b0e6616516fbea5049b3c668b4591adad71cd2dfffbb515838`
