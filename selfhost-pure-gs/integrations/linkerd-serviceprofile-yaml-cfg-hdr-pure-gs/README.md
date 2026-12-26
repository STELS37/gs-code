# linkerd-serviceprofile-yaml-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Linkerd ServiceProfile CRD YAML configurations.

## Allowlisted Top-Level Keys (12)
`apiVersion`, `kind`, `metadata`, `spec`, `routes`, `retryBudget`, `dstOverrides`, `condition`, `responseClasses`, `isRetryable`, `timeout`, `status`

## Validation Rules
- `#` comments, blank lines, and indented nested YAML lines allowed
- `LF` and `CRLF` line endings allowed; bare `CR` rejected
- Tab (`0x09`), ASCII control bytes (`0x00..0x08`, `0x0B..0x0C`, `0x0E..0x1F`), and `DEL` (`0x7F`) rejected
- Duplicate top-level key rejection via staged pending slot (`7905`) and 12 per-key seen counters (`7911..7922`)
- Unknown top-level keys, missing `:`, and empty/comment-only configs rejected

## Verification
48 deterministic self-tests (`T00..T47`) run at startup with region-result layout (`geo=8192,0,0,0,0,0,0,0`).
