# istio-ingress-yaml-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Istio Gateway / VirtualService Kubernetes CRD YAML configurations.

## Allowlisted Top-Level Keys (12)
`apiVersion`, `kind`, `metadata`, `spec`, `selector`, `servers`, `hosts`, `gateways`, `http`, `route`, `tls`, `status`

## Validation Rules
- `#` comments, blank lines, and indented nested YAML lines allowed
- `LF` and `CRLF` line endings allowed; bare `CR` rejected
- Tab (`0x09`), ASCII control bytes (`0x00..0x08`, `0x0B..0x0C`, `0x0E..0x1F`), and `DEL` (`0x7F`) rejected
- Duplicate top-level key rejection via staged pending slot (`7905`) and 12 per-key seen counters (`7911..7922`)
- Unknown top-level keys, missing `:`, and empty/comment-only configs rejected

## Verification
48 deterministic self-tests (`T00..T47`) run at startup with region-result layout (`geo=8192,0,0,0,0,0,0,0`).
- Binary: `istio_ingress_yaml_cfg_hdr_pure_gs_gate.elf` (252826 bytes, SHA-256 `3cb3285a993a90392f8ac38f2737e6bad8f7b11948c5b0d14b4c999329a38dea`)
- Deterministic zero-libc ELF64: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: 48/48 PASS
- Runtime parity SHA-256: `07e7429f4eaad7064ae013fb6863090365c3f56fed77283f9e4e24bb59382667`
