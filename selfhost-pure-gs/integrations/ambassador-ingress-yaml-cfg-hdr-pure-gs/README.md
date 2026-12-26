# ambassador-ingress-yaml-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Emissary-ingress / Ambassador Edge Stack Kubernetes CRD YAML configurations.

## Allowlisted Top-Level Keys (12)
`apiVersion`, `kind`, `metadata`, `spec`, `prefix`, `service`, `host`, `method`, `headers`, `rewrite`, `timeout_ms`, `retry_policy`

## Validation Rules
- `#` comments, blank lines, and indented nested YAML lines allowed
- `LF` and `CRLF` line endings allowed; bare `CR` rejected
- Tab (`0x09`), ASCII control bytes (`0x00..0x08`, `0x0B..0x0C`, `0x0E..0x1F`), and `DEL` (`0x7F`) rejected
- Duplicate top-level key rejection via staged pending slot (`7905`) and 12 per-key seen counters (`7911..7922`)
- Unknown top-level keys, missing `:`, and empty/comment-only configs rejected

## Verification
48 deterministic self-tests (`T00..T47`) run at startup with region-result layout (`geo=8192,0,0,0,0,0,0,0`).
- Binary: `ambassador_ingress_yaml_cfg_hdr_pure_gs_gate.elf` (251434 bytes, SHA-256 `5c3b2f78f087e5d37ecb01d3530ac5d82da897f8f0f1a80df2998b5ea93b1eb3`)
- Deterministic zero-libc ELF64: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: 48/48 PASS
- Runtime parity SHA-256: `80c2bbcbfd57f43dd1ab1aa6144971b7ce3091c6eb0526f1b5add5d1e4cd4a15`
