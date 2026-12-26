# pdns-recursor-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for PowerDNS Recursor `recursor.conf` configuration files.

## Scope & Validation Rules
- Allowlisted `key=value` directives:
  - `local-address`, `allow-from`, `forward-zones`, `forward-zones-file`, `api-key`, `setuid`, `setgid`
  - `local-port` (`1..65535`), `webserver-port` (`1..65535`)
  - `threads` (`1..256`)
  - `max-cache-entries` (`1..10000000`)
  - `max-cache-ttl` (`0..604800`)
  - `max-negative-ttl` (`0..86400`)
  - `loglevel` (`0..9`)
  - `dnssec` (`off|process-no-validate|process|log-fail|validate`)
  - `webserver` (`yes|no`)
- `#` full-line comments and blank lines accepted.
- `LF` and `CRLF` line endings accepted; bare `CR` and ASCII control bytes rejected.
- Duplicate key declarations rejected.

## Build & Determinism
Compiled with `gs_driver_p3.elf --det-compile`:

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/pdns-recursor-conf-hdr-pure-gs/pdns_recursor_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/pdns-recursor-conf-hdr-pure-gs/pdns_recursor_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary: `pdns_recursor_conf_hdr_pure_gs_gate.elf`
- Size: `22490` bytes
- ELF64 SHA-256 (`DET=true`): `5c9e2ebf663b879cf7c32aa5f099d4296a3f91a007e59e37c39b0139a7246928`
- Linkage: static zero-libc (`zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)

## Verification
- Embedded test suite: `MAGIC=0x50445243` `PASS=44 FAIL=0 TOTAL=44 ALL_OK=1 VSUM=44`
- 2-run runtime parity under `env -i PATH=""` (`32768` B stdout, `RC=0,0`): `ed31c4d9edc6c3637ae67d8a327903429baf89af47ab4f5f9ae01960c97ac0fe`
