# runit-svc-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for runit service directory configuration files.

## Features
- Allowlisted keys: `service`, `run`, `finish`, `log`, `down`, `env`, `check`, `control`, `timeout`, `user`, `group`, `umask`.
- Supports `#` comments (full-line and inline) and `LF`/`CRLF` line endings.
- Rejects duplicate keys via staged pending bit flushed at EOL/EOF, unknown/uppercase keys, missing values, bare `CR`, control bytes, `TAB`, and `DEL`.
- Deterministic static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`, `MAGIC=0x52535643`).
- Built-in deterministic self-test suite: **46/46 PASS**.

## Build
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile runit_svc_hdr_pure.gs runit_svc_hdr_pure.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Size: `49162` bytes
- SHA-256: `0bff7975bbbdded181e6cde93d9a3bb8d2c7da9697e76124b0c1be6c5ede4a7a`
- Runtime 2-run parity (`timeout 3s env -i PATH=""`): `00dbfe8bc95d124fd37cefc86c7c93c6acd35349e2c2c94fb6468f426d02c2cb`
