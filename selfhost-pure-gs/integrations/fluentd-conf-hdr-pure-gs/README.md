# fluentd-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Fluentd `fluent.conf` directive block configurations.

## Scope

- Allowlisted tags (10): `<source>`, `<match>`, `<filter>`, `<label>`, `<system>`, `<worker>`, `<parse>`, `<format>`, `<buffer>`, `<storage>`
- Balanced opening/closing XML-like tag stack (max nesting depth 16)
- Optional arguments on opening tags (e.g. `<match app.**>`, `<label @MAIN>`); arguments rejected on closing tags
- Allowlisted `@` directives inside blocks: `@type`, `@id`, `@label` (with non-empty value); rejected at top level
- Key-value directives inside blocks; rejected at top level
- `#` comments, `LF` and `CRLF` line endings
- Strict rejection of tab (`\t`), NUL, other control bytes, `DEL` (`0x7f`), bare `CR`, empty/comment-only configs, unknown tags/directives, mismatched/unclosed tags, trailing garbage after `>`, and `<` inside tag arguments

## Artifacts

- `fluentd_conf_hdr_pure_gs_gate.gs` — pure-GS source (no recursion, single flat byte-by-byte `iterate` state machine)
- `fluentd_conf_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`31,930` B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — checksums for all files in this directory (`3/3 OK`)

## Verification

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/fluentd-conf-hdr-pure-gs/fluentd_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/fluentd-conf-hdr-pure-gs/fluentd_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Reproducible build: `DET=true`, `zero_libc=1`
- Binary SHA-256: `c332491b5c2bb082f3ff078e85b9a051272e0346857486d70a0e2f0de08ee92f`
- Self-tests: `44/44 PASS` (`HDR=(1, 44, 44, 999, 1, 1, 1, 1179403331)`, `MAGIC=0x464C4443`)
- 2-run stdout parity (`env -i PATH=""`, stdin `<Q(8192) + 8192*4 zero bytes`): `b75a7414984feab4bcc1235bb57f17bd7289c77c12ba43435172287d11c1f8d0`
