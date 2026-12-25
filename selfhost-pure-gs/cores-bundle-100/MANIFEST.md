# GS Code Pure-GS Bundle #100 (`next-295..297`)

- Toolchain: `/srv/projects/gs-code/selfhost-pure-gs/bin/gs_launcher_p2.elf` + `/tmp/gs-revolution/stack98-rc/gen4` (`--ordinal -1 --regions 0 --scalars 8 --scalar-result`, `env -i PATH=""`)
- Gates: `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf`, `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf`
- Guard: `/srv/projects/gs-code/src/selfhost/sha256.gs` (`d941f3f09fbba0a23e0d0d429082652816ad06e0c83822c47032afb24a218f69`)

| Core | Source | `.gs` B | `.elf` B | ELF64 SHA-256 | Parity |
| --- | --- | ---: | ---: | --- | --- |
| `next-295` | `src/generated/native-wire-linux.mjs` | `1615` | `6080` | `45be4ebfd2788dfdf5e9b1f177c27c251ae18cf88e6c2500792438ffb63e9982` | `40/40` |
| `next-296` | `src/generated/native-compression-linux.mjs` | `1631` | `6096` | `a2437a99ca8df3a565cf842c2f7d684a80113625de94241d254446738f552641` | `40/40` |
| `next-297` | `src/generated/native-elf-scalar-link-linux.mjs` | `1617` | `6080` | `ccaab5b1f2afe2f4fb0e37899c759b5cfa2eb8afdd81ecee2d82c2e692c0fdea` | `40/40` |
