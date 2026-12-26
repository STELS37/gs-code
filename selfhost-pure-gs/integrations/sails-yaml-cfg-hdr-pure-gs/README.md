# sails-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Sails.js MVC/API framework YAML config validator gate (pivoted from existing `adonis-yaml-cfg-hdr-pure-gs`).

- Allowlisted top-level keys: `host`, `port`, `environment`, `hooks`, `blueprints`, `datastores`, `models`, `policies`, `routes`, `security`, `session`, `sockets`
- Supports `#` comments, `LF`/`CRLF` (bare `CR` rejected)
- Rejects tabs and control bytes (`< 0x20`, `>= 127`)
- Rejects duplicate top-level keys via staged pending slot (`572 -> 560`) and 12-bit mask
- 48 embedded self-test vectors (`20` valid, `28` invalid)
- Deterministic static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=1`)
