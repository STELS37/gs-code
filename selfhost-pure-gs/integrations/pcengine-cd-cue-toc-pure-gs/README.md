# pcengine-cd-cue-toc-pure-gs

Standalone pure-GS zero-libc ELF64 validator for PC Engine / CD-ROM `.cue` text descriptors and `TRACK`/`INDEX` `MM:SS:FF` tables.

## Checks Performed
- Flat iterative line splitting (supports LF/CRLF and leading/trailing spaces)
- Non-empty descriptor and required `FILE` directive
- `FILE "<name>" <BINARY|WAVE>` syntax and file type allowlist
- Printable ASCII filename validation (`0x20..0x7E`), rejecting empty names and `/`, `\`, `..` path traversal
- `TRACK <01..99> <MODE1/2048|MODE1/2352|MODE2/2352|AUDIO>`: requires prior `FILE`, strictly increasing 2-digit track numbers, mode allowlist
- `INDEX <00..99> <MM:SS:FF>`: requires prior `TRACK`, 2-digit index numbers, `MM<=99`, `SS<=59`, `FF<=74`, strictly non-decreasing MSF within each track
- Rejects unknown directives

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  pcengine_cd_cue_toc_pure_gs_gate.gs pcengine_cd_cue_toc_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Verification Summary
- Artifact: `pcengine_cd_cue_toc_pure_gs_gate.elf` (`169,066 B`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Self-tests: `44/44 PASS` under `env -i PATH=""`
- Output summary: `(1, 44, 44, 0, 1, 1, 1, 1129661745)` (`"CUE1"`)
- 2-run stdout SHA-256 parity: `f120b2f919a1faf8fb8158776caad0158062d4f7c8543f85f771023b55b531da`
- Helper scripts added: `0` (`.sh`/`.py`/`.mjs`/`.c`)
