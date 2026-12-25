# gs-code Staging Bundle #80

- **Directory:** `/tmp/gs-staging-src-bundle-80/`
- **Compiler:** `/tmp/gs-revolution/stack101-s3-unblock/gen4` (`env -i PATH=""`)
- **Gates:** `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` & `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf`
- **Totals:** `3` cores (`next-238`–`next-240`), `16,032 B` ELF64, `5,742 B` `.gs`
- **Hygiene:** `DET=true`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`, `NEEDED=0`, `HYG=1`, `ALL3=1`, `GATE_VERDICT=1`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`

| Stage | Source script | Pure-GS `.gs` (`0644`) | `.elf` (`0755`) | `.gs` SHA-256 | `.elf` SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `next-238` | `native-layer-pipeline.mjs` | `src/gs_layer_pipeline_core.gs` (`3,122 B`) | `bin/gs_layer_pipeline_core.elf` (`7,136 B`) | `6005cd178ccd77df95b2c8d931cf7fb4f3845b2d857995ac611b0199ebe9d496` | `b84366e4da9755fbea291e1e0b7e22d8565e02f4eda571ecfa588cbe39108310` |
| `next-239` | `flow.mjs` | `src/gs_flow_core.gs` (`1,281 B`) | `bin/gs_flow_core.elf` (`4,000 B`) | `8da6a7cda7457f9c0f51dcac2c435450932917b53b14ee4912e7279751aa2d3d` | `a1c041b7e37af33df2760ad15790ccd7783dcaf410872530460266cae05ac566` |
| `next-240` | `native-raster-png.mjs` | `src/gs_raster_png_core.gs` (`1,339 B`) | `bin/gs_raster_png_core.elf` (`4,896 B`) | `640af394030dbf797f45455f8ff3c3ae95d5e3cdb314b57411c9b18562837cf3` | `849f008db3f16d8a75a57eb9aff740b287a5fe28ed97810ab38d4dea8af48598` |
