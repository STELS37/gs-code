# husky-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Husky `.huskyrc.json` Git hooks configuration files.

## Pivot Note
Both `markdownlint-json-cfg-hdr-pure-gs/` and `stylelint-json-cfg-hdr-pure-gs/` already existed on `origin/main`; pivoted to `husky-json-cfg-hdr-pure-gs/` after preflight uniqueness verification.

## Validated Subset
- Strict JSON object root with allowlisted top-level key `hooks` (optional; `{}` allowed).
- `hooks` maps allowlisted Git hook names (16 canonical hooks: `applypatch-msg`, `pre-applypatch`, `post-applypatch`, `pre-commit`, `pre-merge-commit`, `prepare-commit-msg`, `commit-msg`, `post-commit`, `pre-rebase`, `post-checkout`, `post-merge`, `pre-push`, `pre-auto-gc`, `post-rewrite`, `sendemail-validate`, `post-update`) to non-empty command strings.
- Rejects duplicate `hooks` key, duplicate hook names (16-bit seen mask), unknown top-level keys, unknown hook names, empty keys/commands, wrong value types, nested containers (`depth > 2`), trailing commas, missing colons/commas, invalid escapes, raw control bytes (`< 0x20` outside whitespace, `0x7F`), and truncated/unclosed JSON.

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/husky-json-cfg-hdr-pure-gs/husky_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/husky-json-cfg-hdr-pure-gs/husky_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-Tests
44 deterministic self-test vectors (15 valid, 29 invalid) encoded directly inside `husky_json_cfg_hdr_pure_gs_gate.gs`.
Summary slots `4000..4007`: `(all_ok=1, total=44, passed=44, failed=0, det=1, zero_libc=1, version=1, magic=0x48534B59 "HSKY")`.
