# adguard-home-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for AdGuard Home `AdGuardHome.yaml` DNS server configuration files.

## Scope
- 12 allowlisted top-level YAML keys:
  - `http`, `users`, `dns`, `tls`, `querylog`, `statistics`, `filters`, `whitelist_filters`, `user_rules`, `dhcp` (block/sequence keys; inline empty `[]` / `{}` and `#` comments allowed)
  - `auth_attempts`, `block_auth_min` (non-negative integer scalar required)
- Duplicate top-level key rejection via bitmask (no `%`, no bit-31 shifts).
- `#` comment lines and blank lines supported; `LF` and `CRLF` accepted; bare `CR` rejected.
- Tab (`0x09`) and control-byte (`< 0x20` except LF/CR, and `0x7F`) rejection everywhere.
- Orphaned indented child line rejection before any top-level key.
- Indented child mapping keys (`[a-zA-Z0-9_-]+:`) and sequence items (`- ...`) validated.
- Single flat `iterate(...)` with 3-arg step function, strict linear `s:ints`, zero libc, zero heap, zero `.sh`/`.py`/`.mjs`/`.c` helper scripts.

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/adguard-home-yaml-cfg-hdr-pure-gs/adguard_home_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/adguard-home-yaml-cfg-hdr-pure-gs/adguard_home_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Output header (`s[0..4]`): `MAGIC=0x41474859` (`"AGHY"`), `PASS=44`, `FAIL=0`, `TOTAL=44`, `ALL_OK=1`.
- Binary: `21,450` bytes, `DET=true`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- 2-run runtime parity under `env -i PATH=""` (stdin `struct.pack('<Q', 8192) + b'\x00' * 32768`, stdout `32,768` bytes): `4683a4b79fba8cac3feaf0517768cc2e664cd1b1ff6c88cb31ee22560b842b8d`.
