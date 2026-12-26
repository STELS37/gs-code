# nrg-nero-iso-pure-gs

Standalone Pure-GS zero-libc static ELF64 validator for **Nero Burning ROM (`.nrg`) v1/v2 footers** and **chunk directories**.

## Scope
- **Footer Modes (BE)**:
  - **v1 (`mode == 1`)**: 8-byte footer (`"NERO"` + BE32 `chunk_offset`).
  - **v2 (`mode == 2`)**: 12-byte footer (`"NER5"` + BE64 `chunk_offset` with upper 32 bits `== 0`).
  - Bounds: `footer_len + 8 <= buf_len <= 134217728` (128 MiB cap), `chunk_offset < footer_offset`, bit-31 overflow guards.
- **Chunk Directory (flat `iterate`, up to 16 chunks)**:
  - 8-byte chunk header (`4-byte ASCII tag` + BE32 `chunk_size`).
  - Allowlist: `CUEX`, `CUES`, `DAOX`, `DAOI`, `SINF`, `ETNF`, `ETN2`, `MTYP`, `CDTX`, `END!`.
  - Overflow-safe fit before `footer_offset` (`chunk_size <= rem - 8`), requires `"END!"` terminator with `chunk_size == 0`.
- **Strict Pure-GS**: linear `s: ints`, flat `iterate()`, no recursion, no bit-31 shifts, zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`).

## Build
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/nrg-nero-iso-pure-gs/nrg_nero_iso_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/nrg-nero-iso-pure-gs/nrg_nero_iso_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Runtime ABI
- Stdin: `uint64 LE(8192)` + `32768` zero bytes (runs under `env -i PATH=""`).
- Stdout: `32768` bytes (`8192 x int32 LE`):
  - `s[0]`: magic `0x4E524735` (`"NRG5"`)
  - `s[1]`: `PASS` (`44`)
  - `s[2]`: `FAIL` (`0`)
  - `s[3]`: `TOTAL` (`44`)
  - `s[4]`: `ALL_OK` (`1`)
  - `s[10 + idx*3 .. +2]`: `(ok, expected, got)` for all 44 self-test vectors.
