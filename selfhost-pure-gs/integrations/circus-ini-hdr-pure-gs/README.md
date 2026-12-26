# circus-ini-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Circus `circus.ini` (`[circus]` section) configuration files.

## Features
- Allowlisted keys: `check_delay`, `endpoint`, `pubsub_endpoint`, `stats_endpoint`, `httpd`, `httpd_host`, `httpd_port`, `loglevel`, `logfile`, `debug`, `pidfile`, `umask`.
- Supports `[circus]` section header, `#` and `;` comments (full-line and inline), `LF`/`CRLF` line endings.
- Rejects duplicate keys via staged pending bit flushed at EOL/EOF, unknown keys, invalid sections, missing values, bare `CR`, control bytes, and `DEL`.
- Deterministic static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`, `MAGIC=0x43495253`).
- Built-in deterministic self-test suite: **46/46 PASS**.

## Build
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile circus_ini_hdr_pure.gs circus_ini_hdr_pure.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Size: `57178` bytes
- SHA-256: `fea4b83880d984dc83edcac470425eedfee822ca68e8829341da8d0fbae65755`
- Runtime 2-run parity (`timeout 3s env -i PATH=""`): `f87e9087836d5cc78921eefdb3257c7d69ecb3e70e9b64555d5e00cbd58db089`
