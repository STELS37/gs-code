# keepalived-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Keepalived `keepalived.conf` VRRP/LVS failover configurations.

## What it validates
- Allowlisted blocks: `global_defs`, `vrrp_instance`, `vrrp_script`, `virtual_server`, `real_server` (nested only, rejected at top level), `static_ipaddress`, `static_routes`
- Duplicate block rejection: singleton bitmask for `global_defs`, `static_ipaddress`, `static_routes`; hash-based duplicate rejection for named `vrrp_instance`, `vrrp_script`, `virtual_server`
- Balanced braces (`depth <= 16`), `#` and `!` comments (`LF`/`CRLF`), and control-byte rejection (`< 0x20` except tab/LF/CR)
- Required name/address arguments on named blocks; rejects unexpected arguments on singleton blocks

## Deterministic build & verification
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/keepalived-conf-hdr-pure-gs/keepalived_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/keepalived-conf-hdr-pure-gs/keepalived_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `` bytes
- ELF SHA-256: ``
- Hardening: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`
- Built-in self-tests: `48/48 PASS` (`T0..T47`)
- Runtime ABI: stdin = LE64 word count `8192` + `32768` zero bytes; stdout = `32768` bytes (`8192` LE32 words), summary at `vals[7936..7943]` (magic `0x4b50414c` = `"KPAL"`), per-test flags at `vals[8000..8047]`
