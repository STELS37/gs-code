# coredns-zonefile-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for RFC 1035 / CoreDNS DNS zone files.

## Scope & Validation Rules
- Directives:
  - `$ORIGIN <domain>` (valid domain/FQDN, `.` root allowed, `@` rejected)
  - `$TTL <ttl>` (digits with optional single trailing unit `s|m|h|d|w` / `S|M|H|D|W`)
  - Unknown `$...` directives and missing/extra arguments rejected.
- Resource records: `<owner> [ttl] [class] <type> <rdata...>`
  - Owner: `@`, `.`, or valid domain/label (max 63 chars/label, no leading/trailing `-`, no empty `..`).
  - Optional TTL (same syntax as `$TTL`).
  - Optional class (`IN` / `in` only).
  - Allowlisted RR types: `SOA`, `NS`, `A`, `AAAA`, `CNAME`, `MX`, `TXT`, `SRV`.
  - Non-empty `<rdata>` required.
- Comments: `;` full-line and inline comments supported.
- Line endings: `LF` and `CRLF` accepted; bare `CR` and ASCII control bytes rejected.

## Build & Determinism
Compiled with `gs_driver_p3.elf --det-compile --region-result`:

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/coredns-zonefile-hdr-pure-gs/coredns_zonefile_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/coredns-zonefile-hdr-pure-gs/coredns_zonefile_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary: `coredns_zonefile_hdr_pure_gs_gate.elf`
- Size: `20730` bytes
- ELF64 SHA-256 (`DET=true`): `36d9fce5c7800dd2dbeb4fcfd483d1238ea6fa23d74210d333cadb7855bf9848`
- Linkage: static zero-libc (`zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)

## Verification
- Embedded test suite: `MAGIC=0x43445a46` `PASS=44 FAIL=0 TOTAL=44 ALL_OK=1 VSUM=44`
- 2-run runtime parity under `env -i PATH=""` (`32768` B stdout, `RC=0,0`): `9459e7ce4cbd8a7b9aace790e34be8cfc4d500ee1b162f4e94399b5a3a81bc71`
