# IP/CIDR Parser, LPM Router & Stateless ACL Firewall (Pure-GS, Zero-Libc)

Standalone deterministic Pure-GS zero-libc subsystem under `selfhost-pure-gs/integrations/ip-cidr-acl-pure-gs/`.

## Scope
- Strict single-use linear `s:ints` (zero recursion, `iterate()`-only).
- **IPv4 CIDR (`/0..32`)**: rejects leading zeros, octal, `>255`, extra dots, invalid prefix, optional strict host-bits check.
- **IPv6 CIDR (`/0..128`)**: `::` compression (strictly one `::`), IPv4-mapped `::ffff:a.b.c.d`, zone-id rejection, 5-hex overflow guard, optional strict host-bits check.
- **Classification**: unspecified, loopback, RFC1918, link-local, CGNAT (`100.64.0.0/10`), multicast, ULA (`fc00::/7`), documentation.
- **LPM Routing Table**: IPv4 (16 entries) and IPv6 (8 entries), longest-prefix-match with metric tie-breaker.
- **Stateless ACL Firewall**: deny-by-default, src/dst CIDR + proto + port range + ALLOW/DENY, priority resolution, overflow guard (16-rule max).

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ip-cidr-acl-pure-gs/ip_cidr_acl_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ip-cidr-acl-pure-gs/ip_cidr_acl_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Wire ABI: stdin `<Q 8192` + 32,768 zero bytes; stdout 32,768 bytes (`8192 x i32 LE`).
- Summary ABI `s[7936..7943]`: `(status=0, total=38, passed=38, failed=0, det=1, zero_libc=1, env_clean=1, magic=0x4950434c)`.
- ELF64: `290890 B`, `sha256: fc591d43cd83427df353d341111b753a6fadfdfc791ee1dd095aa2fac8d8a21f`, `INTERP=0 DYNAMIC=0 NEEDED=0`.
