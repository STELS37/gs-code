# marionette-yaml-cfg-hdr-pure-gs

Pure-GS zero-libc ELF64 YAML configuration validator for Marionette.js UI framework configs.

- **Magic**: `0x4D524E54` (`"MRNT"`, written to result slot `62`)
- **Allowlisted top-level keys (12)**: `entry`, `mode`, `target`, `minify`, `sourcemap`, `plugins`, `define`, `external`, `format`, `outdir`, `tsconfig`, `marionette`
- **Rules**: `#` comments, `LF`/`CRLF` line endings (bare `CR` rejected), tab/control-byte (`< 0x20`, `>= 0x7f`) rejection, 12-bit duplicate top-level key detection via staged pending slot before flushing into the seen mask
- **Self-tests**: `48` embedded vectors (`20` valid, `28` invalid) executed directly in `main` (total cases written to slot `61`)
- **Build**: deterministic zero-libc ELF64 via `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --region-result` (`--geo 8192,0,0,0,0,0,0,0`)
