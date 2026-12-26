# traefik-ingress-yaml-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Traefik Kubernetes IngressRoute / CRD YAML configurations.

## Allowlisted Top-Level Keys (12)
`apiVersion`, `kind`, `metadata`, `spec`, `entryPoints`, `routes`, `match`, `middlewares`, `services`, `tls`, `certResolver`, `status`

## Validation Rules
- `#` comments, blank lines, and indented nested YAML lines allowed
- `LF` and `CRLF` line endings allowed; bare `CR` rejected
- Tab (`0x09`), ASCII control bytes (`0x00..0x08`, `0x0B..0x0C`, `0x0E..0x1F`), and `DEL` (`0x7F`) rejected
- Duplicate top-level key rejection via staged pending slot (`7905`) and 12 per-key seen counters (`7911..7922`)
- Unknown top-level keys, missing `:`, and empty/comment-only configs rejected

## Verification
48 deterministic self-tests (`T00..T47`) run at startup with region-result layout (`geo=8192,0,0,0,0,0,0,0`).
- Binary: `traefik_ingress_yaml_cfg_hdr_pure_gs_gate.elf` (254986 bytes, SHA-256 `f951988c65c67f3403e6fd01519233b6aa5f1a836a7c5df6d7d76bc9a671a9c1`)
- Deterministic zero-libc ELF64: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: 48/48 PASS
- Runtime parity SHA-256: `a681483f86e7533e2f930eefa9cc15db8be2e39afba30b7121b5db7609cf44f6`
