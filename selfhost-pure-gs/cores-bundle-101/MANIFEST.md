# GS Code Pure-GS Bundle #101 (`next-298..300`)

- Toolchain: `/srv/projects/gs-code/selfhost-pure-gs/bin/gs_launcher_p2.elf` + `/tmp/gs-revolution/stack98-rc/gen4` (`--ordinal -1 --regions 0 --scalars 8 --scalar-result`, `env -i PATH=""`)
- Gates: `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf`, `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf`
- Guard: `/srv/projects/gs-code/src/selfhost/sha256.gs` (`d941f3f09fbba0a23e0d0d429082652816ad06e0c83822c47032afb24a218f69`)

| Core | Source | `.gs` B | `.elf` B | ELF64 SHA-256 | Parity |
| --- | --- | ---: | ---: | --- | --- |
| `next-298` | `src/generated/native-image-resize-linux.mjs` | `1617` | `6080` | `91bf829554408ce79ebb638076a1ad49cd6160b43570c4ddb006c754758f2e28` | `40/40` |
| `next-299` | `src/generated/native-image-composite-linux.mjs` | `1611` | `6080` | `dc7dc53b38c34e494febd349af627e5ae502554c2ebfbd95f6d125671b60d329` | `40/40` |
| `next-300` | `src/generated/native-raster-geometry-linux.mjs` | `1618` | `6096` | `eebed1f348dc18d4f6dc711e14a2720d25c4435c727fe3790432da1df6e74149` | `40/40` |
