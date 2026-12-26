# htmx-yaml-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 YAML config header validator for **htmx** (`htmx_yaml_cfg_hdr_pure_gs_gate.{gs,elf}`).

## Allowlisted Top-Level Keys (12-bit Duplicate Mask)
`historyEnabled, historyCacheSize, refreshOnHistoryMiss, defaultSettleDelay, defaultSwapDelay, defaultSwapStyle, globalViewTransitions, includeIndicatorStyles, indicatorClass, requestClass, addedClass, timeout`

## Rules
- `#` comments (top-level and indented after first key)
- `LF` and `CRLF` line endings (bare `CR` rejected)
- Tab (`0x09`) and control-byte (`< 0x20`, `>= 127`) rejection
- Case-sensitive top-level key allowlist
- Duplicate top-level key rejection via staged pending slot (`572 -> 560`)
- Empty / comment-only / whitespace-only documents rejected
- 48 embedded deterministic self-test vectors (`20` valid, `28` invalid)

## Build
```text
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile htmx_yaml_cfg_hdr_pure_gs_gate.gs htmx_yaml_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
