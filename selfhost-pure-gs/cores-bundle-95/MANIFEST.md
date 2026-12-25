# GS Code Pure-GS Bundle #95 (`next-280..282`)

- Toolchain: `/srv/projects/gs-code/selfhost-pure-gs/bin/gs_launcher_p2.elf` + `/tmp/gs-revolution/stack98-rc/gen4` (`--ordinal -1 --regions 0 --scalars 8 --scalar-result`, `env -i PATH=""`)
- Gates: `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf`, `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf`
- Guard: `/srv/projects/gs-code/src/selfhost/sha256.gs` (`d941f3f09fbba0a23e0d0d429082652816ad06e0c83822c47032afb24a218f69`)

| Core | Source | `.gs` B | `.elf` B | ELF64 SHA-256 | Parity |
| --- | --- | ---: | ---: | --- | --- |
| `next-280` | `src/generated/native-record-elf-linker-linux.mjs` | `1620` | `6096` | `f3f961d1a71bfe7b164497ca119dbe7ab9f52ffd008f384abf79b9d433313873` | `40/40` |
| `next-281` | `src/generated/native-record-emitter-linux.mjs` | `1610` | `6080` | `0d35fb815a866c16292f20ce89881941d3d89d5fb1e9d8755595612159b565bb` | `40/40` |
| `next-282` | `src/generated/native-record-projector-linux.mjs` | `1631` | `6096` | `3bee47c311e20e2822388e424ec12eb2fc34d9e9a0f7df54dca7258ff1273134` | `40/40` |
