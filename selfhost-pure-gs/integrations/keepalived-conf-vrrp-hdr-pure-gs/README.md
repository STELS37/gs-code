# keepalived-conf-vrrp-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Keepalived `keepalived.conf` VRRP blocks and bounds.

## Checks
- `vrrp_instance <NAME> { ... }` with valid `[A-Za-z0-9_-]{1..31}` names, balanced braces, and duplicate instance name rejection
- Required directives (each at most once per instance): `state MASTER|BACKUP`, `interface <name>` (`[A-Za-z0-9._-]{1..15}`), `virtual_router_id <1..255>`, `priority <1..255>`, `advert_int <1..255>`, and non-empty `virtual_ipaddress { <IPv4[/0..32]>... }`
- Duplicate `virtual_router_id` rejection across instances (up to 8 instances)
- Strict printable ASCII/tab/CR/LF validation, `#` and `!` comments, LF/CRLF framing
- Magic `0x4B415650` (`"KAVP"` = `1262573136`), **44/44** self-test vectors (`21` positive, `23` negative/fail-closed)

## Build & Run ABI
- Compile: `env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile keepalived_conf_vrrp_hdr_pure_gs_gate.gs keepalived_conf_vrrp_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Run: `{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | env -i PATH="" ./keepalived_conf_vrrp_hdr_pure_gs_gate.elf > out.bin`
- Binary: `` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, run parity ``
