# gke-ingress-yaml-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Google Kubernetes Engine (GKE) Ingress / CRD YAML configurations.

## Allowlisted Top-Level Keys (12)
`apiVersion`, `kind`, `metadata`, `spec`, `rules`, `tls`, `ingressClassName`, `host`, `defaultBackend`, `managedCertificates`, `frontendConfig`, `status`

## Validation Rules
- `#` comments, blank lines, and indented nested YAML lines allowed
- `LF` and `CRLF` line endings allowed; bare `CR` rejected
- Tab (`0x09`), ASCII control bytes (`0x00..0x08`, `0x0B..0x0C`, `0x0E..0x1F`), and `DEL` (`0x7F`) rejected
- Duplicate top-level key rejection via staged pending slot (`7905`) and 12 per-key seen counters (`7911..7922`)
- Unknown top-level keys, missing `:`, and empty/comment-only configs rejected

## Verification
48 deterministic self-tests (`T00..T47`) run at startup with region-result layout (`geo=8192,0,0,0,0,0,0,0`).
- Binary: `gke_ingress_yaml_cfg_hdr_pure_gs_gate.elf` (259050 bytes, SHA-256 `43c238c43e0f874877544c73161f5ad2bbada15da53ca8777d9b365b34cf3b8e`)
- Deterministic zero-libc ELF64: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: 48/48 PASS
- Runtime parity SHA-256: `507f31ab997998506b36b95f99e0a9ec57a1356214dba86cd05c5d0d0c175fe2`
