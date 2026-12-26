# SCIM 2.0 Filter Parser & Security Validator (Pure-GS, Zero-Libc)

Standalone deterministic RFC 7644 SCIM 2.0 filter expression parser and security validator under `selfhost-pure-gs/integrations/scim2-filter-pure-gs/`, compiled with `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` without modifying `std/`.

## Artifacts
- `scim2_filter_pure_gs_gate.gs` — strict linear `s:ints` (`iterate(...)`, zero recursion, branchless active-guarded sequential scanner/parser pipeline).
- `scim2_filter_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`65,498` B, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — SHA-256 manifest for `README.md`, `scim2_filter_pure_gs_gate.gs`, `scim2_filter_pure_gs_gate.elf`.

## Scope
- **RFC 7644 grammar**: attribute paths (`userName`, `emails[type eq "work"].value`), case-insensitive comparison/logical operators (`eq`, `ne`, `co`, `sw`, `ew`, `gt`, `ge`, `lt`, `le`, `pr`, `and`, `or`, `not`), quoted strings (`\\` and `\"` escapes only), numbers, booleans, `null`, parentheses, valuePath `[...]`.
- **Security guards**: nesting depth cap (`<= 8`), token cap (`<= 64`), clause cap (`<= 16`), strict attribute allowlist mode (`allow_mode=1`), reject unmatched quotes/parens/brackets, control bytes (including inside identifiers and whitespace), trailing garbage, and empty expressions.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/scim2-filter-pure-gs/scim2_filter_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/scim2-filter-pure-gs/scim2_filter_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack("<Q", 8192) + b"\x00" * 32768`; stdout is `32,768` bytes (`<8192i`):
- Summary `s[7936..7943]` = `(1, 42, 42, 0, 1, 1, 1, 1396918605)` (magic `0x5343494D` `"SCIM"`, `abi_ver=1`).
- Per-check flags `s[7944..7985]`: `42/42 PASS`.
- 2-run compile SHA-256: `1441a818d31e22efb1ff4e86f0ce6c93b5603d16227c56f96e0798d06c765cee`.
- 2-run execution output SHA-256: `27e8e742e06e35ad6d483d32e5eb85de82c448ad96f4fde85b413673104b15dc`.
