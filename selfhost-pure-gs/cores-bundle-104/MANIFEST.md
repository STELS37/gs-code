# Pure-GS Staging Bundle 95 (`next-280..282`)

Toolchain: `/srv/projects/gs-code/selfhost-pure-gs/bin/gs_launcher_p2.elf` + `/tmp/gs-revolution/stack98-rc/gen4` (`--ordinal -1 --regions 0 --scalars 8`, `env -i PATH=""`, `DET=true`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`).

## Included Cores

1. `next-280` — `src/generated/native-x86-vector.mjs` (`3,423 B`)
   - `src/gs_native_x86_vector_core.gs` (`2,409 B`, sha256 `36db169e771f875bef1733e0c55d335dcb338f9224b4e2339137cccb9e2f985b`)
   - `bin/gs_native_x86_vector_core.elf` (`8,560 B`, sha256 `18b249ffbb067d253c31e16d3ca859ab3402a62a4e5b7aaad29760e136a7b995`)
2. `next-281` — `src/generated/native-emitter.mjs` (`4,539 B`)
   - `src/gs_native_emitter_core.gs` (`2,148 B`, sha256 `4b12c420a711afb09822a5ace634400d8a7c6d998bed0cf5763a162b2cc76635`)
   - `bin/gs_native_emitter_core.elf` (`9,136 B`, sha256 `3d06fdf15115eef95b8e1aed6c38dc97c9a35ba38a24259c026fe416793370a3`)
3. `next-282` — `src/generated/native-elf-command.mjs` (`4,667 B`)
   - `src/gs_native_elf_command_core.gs` (`1,715 B`, sha256 `a9cd85ed395181bef172532d1a33aca7a14a81e38fbd73f21b23af8ea8e97b17`)
   - `bin/gs_native_elf_command_core.elf` (`7,040 B`, sha256 `3c6591582b6e02eb5977baf01da50ed4c872e9197cd1446e34fec3158d3e04a0`)

Totals: `6,272 B` `.gs` / `24,736 B` static zero-libc ELF64. Zero-Python verification via `verify_all_3.sh` (`gs_bundle_gate.elf` + `gs_verify_all_3.elf`).
