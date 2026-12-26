# bind-zonefile-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for BIND9 RFC 1035/2308 master zone files.

## Scope & Validation Rules
- Directives:
  - `$ORIGIN <domain>` (valid domain/FQDN, `.` root allowed, `@` rejected)
  - `$TTL <ttl>` (digits with optional single trailing unit `s|m|h|d|w` / `S|M|H|D|W`)
  - `$INCLUDE <filename> [origin]` (non-empty filename, optional valid origin domain, rejects >2 args)
  - Unknown `$...` directives and invalid argument counts rejected.
- Resource records: `<owner> [ttl] [class] <type> <rdata...>`
  - Owner: `@`, `.`, relative label, or FQDN (max 63 chars/label, no leading/trailing `-`, no empty `..`).
  - Optional TTL (`s|m|h|d|w` / `S|M|H|D|W`) and class (`IN` / `in`).
  - Allowlisted RR types: `SOA`, `NS`, `A`, `AAAA`, `CNAME`, `MX`, `TXT`, `SRV`, `PTR`, `CAA`.
  - Non-empty `<rdata>` required.
- Comments: `;` full-line and inline comments supported.
- Line endings: `LF` and `CRLF` accepted; bare `CR` and ASCII control bytes rejected.

## Build & Determinism
Compiled with `gs_driver_p3.elf --det-compile --region-result`:

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/bind-zonefile-hdr-pure-gs/bind_zonefile_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/bind-zonefile-hdr-pure-gs/bind_zonefile_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary: `bind_zonefile_hdr_pure_gs_gate.elf`
- Size: `22170` bytes
- ELF64 SHA-256 (`DET=true`): `0a44bfe19cb632784cce449bae577154749580f43bb4d74c446ad25f6316219e`
- Linkage: static zero-libc (`zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)

## Verification
- Embedded test suite: `MAGIC=0x42493e5a` `PASS=44 FAIL=0 TOTAL=44 ALL_OK=1 VSUM=44`
- 2-run runtime parity under `env -i PATH=""` (`32768` B stdout, `RC=0,0`): `f9bad0fc05f858f8349498a7921396ca0d5070f36872c4138fe2baeeae2f755e`
