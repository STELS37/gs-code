# lefthook-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Lefthook (`lefthook.yml`) git hooks runner YAML configurations.

## Validation Coverage

- **Allowlisted top-level keys (12)**: `pre-commit`, `pre-push`, `commit-msg`, `prepare-commit-msg`, `post-merge`, `post-checkout`, `colors`, `min_version`, `output`, `skip_output`, `rc`, `extends`.
- **Duplicate top-level key rejection**: bitmask tracking across committed slot `560` (read on `:` in `do_top_col_g`) and pending slot `572` (flushed into `560` on `do_p0_g`), rejecting repeats with `rc=5`.
- **Comments & line endings**: full-line and inline `#` comments; `LF` and `CRLF` endings accepted, bare `CR` rejected (`rc=2`).
- **Control bytes & tabs**: ASCII control bytes `< 0x20` (except tab/CR/LF) and `0x7F` rejected (`rc=1`); leading tab indentation rejected (`rc=3`).
- **Structure & value checks**:
  - Unknown top-level keys rejected (`rc=4`).
  - Nested lines before any top-level key rejected (`rc=6`).
  - Missing colons, spaces in top-level keys, and empty keys rejected (`rc=7`).
  - Hook sections allow nested blocks or `{}` and reject inline scalars (`rc=8`).
  - `colors` inline value must be `true` or `false` (`rc=9`).
  - Empty `-` list items rejected (`rc=10`).
  - Empty / comment-only documents rejected (`rc=11`).

## Build & Verify

```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/lefthook-yaml-cfg-hdr-pure-gs/lefthook_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/lefthook-yaml-cfg-hdr-pure-gs/lefthook_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
(cd selfhost-pure-gs/integrations/lefthook-yaml-cfg-hdr-pure-gs && sha256sum -c SHA256SUMS)
```

## Runtime ABI

- Input: 8-byte little-endian `uint64` element count (`8192`) followed by `32768` zero bytes.
- Output: `32768` bytes (`8192` little-endian `i32` values).
- Per-case status: `ok` at slots `3001..3044`, `rc` at slots `3101..3144`.
- Summary at `4000..4007`: magic `0x4C48434B` (`1279804235` / `LHCK`), version `1`, total `44`, pass `44`, fail `0`.

## Verification Summary

- Binary: `lefthook_yaml_cfg_hdr_pure_gs_gate.elf` (`` bytes, sha256 ``)
- Zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Self-tests: `44/44 PASS` (22 valid + 22 invalid)
- 2-run `env -i PATH=""` stdout parity SHA-256: ``
