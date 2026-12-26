# s6-rc-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for s6-rc service definition configuration files.

## Features
- Allowlisted keys: `type`, `up`, `down`, `dependencies`, `contents`, `pipeline-name`, `consumer-for`, `producer-for`, `timeout-up`, `timeout-down`, `max-death-tally`, `flag-essential`.
- Supports `#` comments (full-line and inline) and `LF`/`CRLF` line endings.
- Rejects duplicate keys via staged pending bit flushed at EOL/EOF, unknown/uppercase keys, missing values, bare `CR`, control bytes, `TAB`, and `DEL`.
- Deterministic static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`, `MAGIC=0x53365243`).
- Built-in deterministic self-test suite: **46/46 PASS**.

## Build
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile s6_rc_conf_hdr_pure.gs s6_rc_conf_hdr_pure.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Size: `55562` bytes
- SHA-256: `dcb56611ba8df2598af963ae50bbbf9188ab64835ba83b1bb360b6d31a801e64`
- Runtime 2-run parity (`timeout 3s env -i PATH=""`): `59c732ba2189d3ba7a822668da1c2834bf62f525739e76ea2876cafaff11c34e`
