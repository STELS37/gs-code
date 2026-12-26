# dinit-svc-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for dinit service unit configuration files.

## Features
- Allowlisted keys: `type`, `command`, `stop-command`, `restart`, `restart-delay`, `restart-limit-count`, `depends-on`, `depends-ms`, `waits-for`, `logfile`, `working-dir`, `run-as`.
- Supports `#` comments (full-line and inline) and `LF`/`CRLF` line endings.
- Rejects duplicate keys via staged pending bit flushed at EOL/EOF, unknown/uppercase keys, missing values, bare `CR`, control bytes, `TAB`, and `DEL`.
- Deterministic static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`, `MAGIC=0x44535643`).
- Built-in deterministic self-test suite: **46/46 PASS**.

## Build
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile dinit_svc_hdr_pure.gs dinit_svc_hdr_pure.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Size: `58538` bytes
- SHA-256: `188579b728dcc0093e09bff714864a647dddde31f6707fcd18d9112e24169386`
- Runtime 2-run parity (`timeout 3s env -i PATH=""`): `ade5880b6f30f5f4e959e225869242e23e9dd6e54b3b28b4056734cfffbc36a0`
