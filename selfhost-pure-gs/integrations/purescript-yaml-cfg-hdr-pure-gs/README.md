# `purescript-yaml-cfg-hdr-pure-gs`

Standalone Pure-GS zero-libc ELF64 validator for PureScript frontend framework YAML configuration headers (`MAGIC=0x50534352` / `"PSCR"`).

## Allowlisted Top-Level Keys

`entry`, `mode`, `target`, `minify`, `sourcemap`, `plugins`, `define`, `external`, `format`, `outdir`, `tsconfig`, `purescript`

## Validation Rules

- Accepts `#` comment lines and trailing `#` comments.
- Accepts `LF` and `CRLF` line endings; rejects bare `CR`.
- Rejects tab (`0x09`) and control bytes (`< 0x20`, `>= 0x7f`).
- Rejects unknown top-level keys, missing `:`, and empty keys.
- Rejects duplicate top-level keys via a 12-bit mask staged in a pending slot before flushing into the seen mask.
- Includes 48 embedded deterministic self-test vectors (`20` valid, `28` invalid).
- Records `MAGIC=0x50534352` (`"PSCR"`) in result slot `62`.

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/purescript-yaml-cfg-hdr-pure-gs/purescript_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/purescript-yaml-cfg-hdr-pure-gs/purescript_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification

- Deterministic two-build SHA-256 match (`DET=1`, `zero_libc=1`).
- Static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- Two-run `timeout 3s env -i PATH=""` parity with 64 KB zeroed stdin.
- `sha256sum -c SHA256SUMS` passes `3/3`.
