# Valve Source Engine VBSP (`.bsp`) Header Pure-GS Guard (`BL-051`)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for **Valve Source Engine VBSP (`.bsp`)** 1036-byte map headers.

## Checks Covered (43/43)
- `buf_len >= 1036` framing guard & exact 4-byte ASCII magic `"VBSP"` (`56 42 53 50`)
- LE32 `version` in `[19, 21]` and `mapRevision` bit-31 guard
- Flat iterative validation of all 64 × 16-byte lump descriptors (`fileofs`, `filelen`, `lump_version`, `fourCC`):
  - Bit-31 signed guards on `fileofs`, `filelen`, `lump_version`
  - `lump_version <= 10`
  - For `filelen > 0`: `fileofs >= 1036` and overflow-safe `filelen <= buf_len - fileofs`
  - At least one non-empty lump enforced
- All error codes `0..9` covered by 25 positive + 18 negative security checks.

## Files
- `bsp_source_hdr_pure_gs_gate.gs` — strict linear `s:ints` source
- `bsp_source_hdr_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`--det-compile`)
- `SHA256SUMS` — artifact checksums

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/bsp-source-hdr-pure-gs/bsp_source_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/bsp-source-hdr-pure-gs/bsp_source_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
