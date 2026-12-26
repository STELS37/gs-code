# s6-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for s6 supervision suite configuration files.

## Features
- Allowlisted keys: `S6_SYNC_DISKS`, `S6_VERBOSITY`, `S6_LOGGING`, `S6_LOGGING_SCRIPT`, `S6_CMD_WAIT_FOR_SERVICES`, `S6_CMD_WAIT_FOR_SERVICES_MAXTIME`, `S6_BEHAVIOUR_IF_STAGE2_FAILS`, `S6_KEEP_ENV`, `S6_FIX_ATTRS_HIDDEN`, `S6_SERVICES_GRACETIME`, `S6_KILL_GRACETIME`, `S6_STAGE2_HOOK`.
- Supports `#` comments (full-line and inline) and `LF`/`CRLF` line endings.
- Rejects duplicate keys via staged pending bit flushed at EOL/EOF, unknown/lowercase keys, missing values, bare `CR`, control bytes, and `DEL`.
- Deterministic static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`, `MAGIC=0x53364346`).
- Built-in deterministic self-test suite: **46/46 PASS**.

## Build
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile s6_conf_hdr_pure.gs s6_conf_hdr_pure.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Size: `60266` bytes
- SHA-256: `85e5eb6b375141d3383f1085165f1f143bf0840ef9e014b5a21bc37b18213684`
- Runtime 2-run parity (`timeout 3s env -i PATH=""`): `0813d63da2b32fb8798a8c255bcb1a41c8283116ed888328524562bba93f37f1`
