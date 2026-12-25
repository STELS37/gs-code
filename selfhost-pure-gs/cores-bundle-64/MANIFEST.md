# gs-code Staging Bundle #64

- **Directory:** `/tmp/gs-staging-src-bundle-64/`
- **Compiler:** `/tmp/gs-revolution/stack101-s3-unblock/gen4` (`env -i PATH=""`)
- **Totals:** `3` cores (`next-189`, `next-190`, `next-192`; duplicate `next-191` skipped), `22,016 B` ELF64, `8,046 B` `.gs`
- **Hygiene:** `DET=true`, `ZERO_LIBC=true`, `DYN_SEC=0`, `PT_INTERP=0`, `NEEDED=0`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`

| Stage | Core | `.gs` (B) | `.gs` SHA-256 | `.elf` (B) | `.elf` SHA-256 |
| --- | --- | ---: | --- | ---: | --- |
| `next-189` | `gs_language_checkpoint_core` | 2,363 | `a56f43206234591e3f7bfd4603b8eee2c784f8b54cc491b1e3e2d26af0577861` | 5,984 | `19bdc2751ce734fbfef28e2286014eef609cce67cee95563546f0101e27d6df6` |
| `next-190` | `native_raster_png_decode_core` | 1,531 | `9ec1202aeb3c9ea54354d2c193082ffa81cb50a61fb3bed0022ff733c069a94e` | 4,496 | `5ba96b7e46323ab46485ac49e8b8474e5fc41840a40849ca8f78c920d10d95b1` |
| `next-192` | `gs_context_membership_machine_core` | 4,152 | `cbc5d03677a8bb3a66bd85c505f2d27039aa289e8de018eafd22391b9c30d5c0` | 11,536 | `f9665b5073face657a50c2b2e448404e015841af98d802d085382b58b0672a42` |
