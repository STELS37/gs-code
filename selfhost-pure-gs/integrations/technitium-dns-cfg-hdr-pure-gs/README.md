# technitium-dns-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Technitium DNS Server JSON configuration files.

## Scope
- Strict RFC 8259 JSON root object (`{ ... }`) with balanced `{}` / `[]`, strict number/string/escape/literal syntax, and max nesting depth 8.
- 12 allowlisted top-level keys with strict value typing:
  - `dnsServerDomain` (string)
  - `dnsServerLocalEndPoints` (array)
  - `webServiceHttpPort` (integer `1..65535`)
  - `webServiceEnableTls` (boolean)
  - `enableRecursion` (boolean)
  - `recursion` (string)
  - `qpmLimitRequests` (integer `>= 0`)
  - `enableDnssecValidation` (boolean)
  - `logQueries` (boolean)
  - `useSoaSerialDateScheme` (boolean)
  - `tsigKeys` (array or `null`)
  - `forwarders` (array or `null`)
- Duplicate top-level key rejection via bitmask (no `%` or bit-31 shifts).
- Trailing-comma rejection in root object, nested objects, and arrays.
- Control-byte rejection (`< 0x20` inside strings; `< 0x20` except HT/LF/CR outside strings; `0x7F` everywhere).
- Pure-GS constraints: flat `iterate(...)` with 3-arg step function, strict linear `s:ints`, zero libc, zero heap, zero `.sh`/`.py`/`.mjs`/`.c` helper scripts.

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/technitium-dns-cfg-hdr-pure-gs/technitium_dns_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/technitium-dns-cfg-hdr-pure-gs/technitium_dns_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Output header (`s[0..4]`): `MAGIC=0x54444e53` (`"TDNS"`), `PASS=44`, `FAIL=0`, `TOTAL=44`, `ALL_OK=1`.
- Binary: `38,250` bytes, `DET=true`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- 2-run runtime parity under `env -i PATH=""` (stdin `struct.pack('<Q', 8192) + b'\x00' * 32768`, stdout `32,768` bytes): `37d6e13ccf2fec4993b22a3857cb861e5d32a37d5f23f1d898d7ff7796a27d4f`.
