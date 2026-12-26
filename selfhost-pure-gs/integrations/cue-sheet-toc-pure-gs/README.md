# cue-sheet-toc-pure-gs

Deterministic Pure-GS zero-libc ELF64 parser and security validator for Red Book CD `.cue` sheets (flat line-by-line iterative walk).

## Validated Format Constraints
- **`FILE "<name>" <type>`**: `BINARY`, `WAVE`, `MP3`, or `AIFF`; non-empty quoted filename (up to 32 bytes), rejects path traversal (`..`, `/`, `\`) and control bytes, rejects unclosed quotes and trailing garbage.
- **`TRACK <nn> <mode>`**: `nn` in `01..99` strictly increasing; `mode` in `AUDIO`, `MODE1/2048`, `MODE1/2352`, `MODE2/2336`, `MODE2/2352`.
- **`INDEX <ii> <mm:ss:ff>`**: `ii` in `00..99`, `mm <= 99`, `ss <= 59`, `ff <= 74`, monotonic timestamps within each `FILE`.
- **Structural invariants**: rejects unknown directives, enforces at least one `FILE` and one `TRACK`, and requires `INDEX 01` for every `TRACK`.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/cue-sheet-toc-pure-gs/cue_sheet_toc_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cue-sheet-toc-pure-gs/cue_sheet_toc_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(1, 47, 47, 0, 1, 1, 1, 0x43554501)`.
