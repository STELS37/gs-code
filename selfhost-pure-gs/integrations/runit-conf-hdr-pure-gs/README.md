# runit-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for runit `sv`/service configuration files.

## Features
- Allowlisted keys: `SVDIR`, `SVWAIT`, `LOGDIR`, `RUN_USER`, `RUN_GROUP`, `PIDFILE`, `UMASK`, `MAXOPENFILES`, `START_TIMEOUT`, `STOP_TIMEOUT`, `RESTART_DELAY`, `LOG_LEVEL`.
- Supports `#` comments (full-line and inline) and `LF`/`CRLF` line endings.
- Rejects duplicate keys via staged pending bit flushed at EOL/EOF, unknown/lowercase keys, missing values, bare `CR`, control bytes, and `DEL`.
- Deterministic static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`, `MAGIC=0x52554E49`).
- Built-in deterministic self-test suite: **46/46 PASS**.

## Build
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile runit_conf_hdr_pure.gs runit_conf_hdr_pure.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Size: `51002` bytes
- SHA-256: `d2202a54403cd456e1aad3a18aaefa824154dd14658d79bcf6db811c1ba6574b`
- Runtime 2-run parity (`timeout 3s env -i PATH=""`): `56bcdbfdd1696e6ea74d4371423ea998cc0a1024fa4e00be4341dc6e53c93f9c`
