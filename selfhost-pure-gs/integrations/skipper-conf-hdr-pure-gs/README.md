# skipper-conf-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Zalando Skipper HTTP router (`.eskip`) route/predicate/filter configurations.

## Scope

- **Allowlisted directives (13)**: `Path`, `PathRegexp`, `Host`, `Method`, `Header`, `setRequestHeader`, `setResponseHeader`, `redirectTo`, `status`, `shunt`, `loopback`, `<shunt>`, `<loopback>`
- **Syntax checks**: `#` and `//` comments, quote-aware argument body scanning, `LF`/`CRLF` line endings, parenthesis balance (`(` / `)`), EOF directive validation, strict control-byte / tab / bare-CR rejection, lone `/` rejection
- **Error codes**: `0` OK, `1` empty/comments-only, `2` control byte or bare CR, `3` unknown directive, `4` syntax/lone slash/unclosed quote, `5` parenthesis mismatch
- **Self-tests**: 48 deterministic cases (`T00`..`T47`), rolling hash `MOD=65521`

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/skipper-conf-hdr-pure-gs/skipper_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/skipper-conf-hdr-pure-gs/skipper_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  timeout 3s env -i PATH="" ./selfhost-pure-gs/integrations/skipper-conf-hdr-pure-gs/skipper_conf_hdr_pure_gs_gate.elf | sha256sum
```
