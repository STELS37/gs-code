# ls-lint-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for [ls-lint](https://ls-lint.org/) `.ls-lint.yml` filename and directory naming convention configs.

## Validation Coverage
- Top-level keys allowlist: `ls`, `ignore` (rejects unknown keys and duplicate top-level keys)
- Rule naming enums: `lowercase`, `kebab-case`, `snake_case`, `camelCase`, `PascalCase`, `SCREAMING_SNAKE_CASE`, `pointcase`, `regex:<non-empty>`
- Pipe-separated multi-rule expressions (`rule1 | rule2`), rejecting leading/trailing/empty segments
- Nested directory rule blocks under `ls:` with duplicate key rejection (hash table scoped by indentation)
- `ignore:` list item syntax (`- <non-empty>`) and consistent indentation checks
- Full-line and inline `#` comments, blank lines, `LF` and `CRLF` endings
- Control byte (`< 0x20` except tab/CR/LF, plus `0x7F`) and tab indentation rejection
- Requires `ls:` section with at least one valid rule

## Build & Verify
Compiled deterministically with `selfhost-pure-gs/runtime/gs_driver_p3.elf`:

```
gs_driver_p3.elf --det-compile ls_lint_yaml_cfg_hdr_pure_gs_gate.gs ls_lint_yaml_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- 44/44 deterministic self-test cases PASS (`magic = "LSLN" = 0x4C534C4E = 1280527438`)
- Summary slots `4000..4007`: `(all_ok, total, pass, fail, 1, 1, 1, 1280527438)`
