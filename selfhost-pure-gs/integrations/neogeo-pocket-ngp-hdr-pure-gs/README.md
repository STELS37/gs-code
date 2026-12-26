# neogeo-pocket-ngp-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for the SNK Neo Geo Pocket / Color (`.ngp`/`.ngc`) 48-byte ROM header (`0x00..0x2F`).

## Validated Fields

- **Length**: `buf_len >= 48` (reject truncation -> error `1`)
- **License String (`0x00..0x1B`, 28 B)**: exact `"COPYRIGHT BY SNK CORPORATION"` or `" LICENSED BY SNK CORPORATION"` (error `2`)
- **LE32 `entry_point` (`0x1C..0x1F`)**: `0x00200000..0x003FFFFF` (no bit-31 overflow) (error `3`)
- **LE16 `catalog_id` (`0x20..0x21`) & `subcatalog` (`0x22`)**: accepted raw fields
- **`system_mode` (`0x23`)**: `0x00` (Mono) or `0x10` (Color) (error `4`)
- **Title (`0x24..0x2F`, 12 B)**: printable ASCII / space (`0x20..0x7E`) (error `5`)

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/neogeo-pocket-ngp-hdr-pure-gs/neogeo_pocket_ngp_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/neogeo-pocket-ngp-hdr-pure-gs/neogeo_pocket_ngp_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Runtime ABI & Self-Tests

- Stdin: 8-byte little-endian count (`8192`) followed by `8192` little-endian `i32` zero words.
- Stdout: `32768` bytes (`<8192i`): slots `[0..43]` per-check flags (`1=PASS`), `[60]=44` passed, `[61]=44` total.
- Built artifact: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`), `15,514 B`.
- Deterministic output SHA-256 (`env -i PATH=""`): `81fdf4d4b096b259ec17b0d793ae82951d866718acfa7c97e496be424f15b9f5`.
