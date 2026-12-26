# overture-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Overture DNS forwarder JSON configurations (strict RFC 8259 root object).

## Validation Rules
- Allowlisted top-level keys (12-bit seen mask, staged pending key bit):
  `BindAddress`, `DebugHTTPAddress`, `PrimaryDNS`, `AlternativeDNS`, `OnlyPrimaryDNS`, `IPv6UseAlternativeDNS`, `AlternativeDNSConcurrent`, `WhenPrimaryDNSAnswerNoneUse`, `IPNetworkFile`, `DomainFile`, `HostsFile`, `CacheSize`.
- Supports nested arrays/objects, strings with backslash escapes, primitives, and RFC 8259 whitespace.
- Rejects duplicate top-level keys, unknown keys, trailing commas, empty/non-object roots, missing colons, unclosed objects, trailing junk, and raw control bytes (`0x00..0x1F`, `0x7F`).

## Deterministic Build & Verify
```sh
gs_driver_p3.elf --det-compile overture_json_cfg_hdr_pure_gs_gate.gs overture_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
- Self-tests: `44/44 PASS` (`MAGIC=0x4f566052`, `STREAM_LEN=1581`).
- Zero libc: `INTERP=0 DYNAMIC=0 NEEDED=0`.
