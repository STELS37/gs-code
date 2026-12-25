# cores-bundle-103

Real behavioral pure-GS lowering (zero stubs) from canonical `src/selfhost/*.gs` sources corresponding to `src/generated/*.mjs`.

- Toolchain: `/srv/projects/gs-code/selfhost-pure-gs/bin/gs_launcher_p2.elf` + `/tmp/gs-revolution/stack98-rc/gen4` (`--ordinal -1 --regions 0 --scalars 8 --scalar-result`, `env -i PATH=""`)
- `binary_geometry_core.elf` (`10,352 B`, `dyn=0`, `DET=true`, `59/59 PASS`): from `src/selfhost/binary.gs` (`native-binary-geometry.mjs`, `4,363 B`)
- `index_search_core.elf` (`4,672 B`, `dyn=0`, `DET=true`, `33/33 PASS`): from `src/selfhost/index-search.gs` (`native-index-search.mjs`, `4,575 B`)
- `word_polynomial_core.elf` (`5,424 B`, `dyn=0`, `DET=true`, `96/96 PASS`): from `src/selfhost/word-polynomial.gs` (`native-word-polynomial.mjs`, `6,937 B`)
- Verification: zero-Python `verify_all_3.sh` wired to `../bin/gs_bundle_gate.elf` and `../bin/gs_verify_all_3.elf`.
