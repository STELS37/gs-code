# perp-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for perp process supervisor service configuration files.

## Features
- Allowlisted keys: `SVNAME`, `SVUSER`, `SVGROUP`, `SVDIR`, `LOGDIR`, `SVTIMEOUT`, `SVMAXFD`, `SVMAXMEM`, `SVMAXCPU`, `SVUMASK`, `SVRESTART`, `SVLOGROT`.
- Supports `#` comments (full-line and inline) and `LF`/`CRLF` line endings.
- Rejects duplicate keys via staged pending bit flushed at EOL/EOF, unknown/lowercase keys, missing values, bare `CR`, control bytes, `TAB`, and `DEL`.
- Deterministic static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`, `MAGIC=0x50455250`).
- Built-in deterministic self-test suite: **46/46 PASS**.

## Build
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile perp_conf_hdr_pure.gs perp_conf_hdr_pure.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Size: `48042` bytes
- SHA-256: `252f792c73c358c0b26444046a358fabc93555c5d6ee5138b13da095603d5a09`
- Runtime 2-run parity (`timeout 3s env -i PATH=""`): `67666abfa9ca9d2c628ff585e38e77aebe613ddadaa5ac82f8b1e843a95dc7dc`
