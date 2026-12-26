# polipo-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Polipo caching HTTP proxy `config` files.

## Allowlisted Directives
- `proxyAddress`
- `proxyPort`
- `allowedClients`
- `cacheIsShared`
- `diskCacheRoot`
- `maxDiskCacheSize`
- `logFile`
- `logLevel`
- `daemonise`
- `pidFile`
- `socksParentProxy`
- `parentProxy`

## Security & Syntax Checks
- `key = value` syntax (optional ASCII spaces around `=` and before/after directive)
- `#` full-line and inline comments
- Strict `LF` / `CRLF` line endings (bare `CR` rejected)
- Duplicate singleton directive rejection via staged pending slot flushed into seen mask on value start
- Tab (`0x09`) and control-byte (`< 0x20`, `0x7F`) rejection
- Unknown directive and case-mismatch rejection
- Empty config / comment-only config / missing `=` / missing value rejection

## Build & Verify
```sh
gs_driver_p3.elf --det-compile polipo_conf_hdr_pure_gs_gate.gs polipo_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
timeout 3s env -i PATH="" ./polipo_conf_hdr_pure_gs_gate.elf
```

- Magic: `0x504c504f` (`PLPO`)
- Deterministic self-tests: `44/44 PASS`
