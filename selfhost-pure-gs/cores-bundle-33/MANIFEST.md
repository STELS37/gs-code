# Staging Bundle #33 (`cores-bundle-33` candidate)

Compiler: `stack101-s3-unblock/gen4` (`env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`)
Properties: zero-libc static ELF64, `DET=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`

## Included Cores (3/3)

1. **`next-82` — `gs_tensor_ple_core`**
   - Source module: `/srv/projects/gs-code/src/native-tensor-ple.mjs`
   - Binary: `bin/gs_tensor_ple_core.elf` (`6,496 B`, `060670f824cd7d6e0a68ea0ee35054e4c9c8473a60ed78f89b7f3d4403648926`)
   - Pure-GS: `src/gs_tensor_ple_core.gs` (`3,690 B`, `23d289db84bb851f592d19541b7b26b6fc1df44dd0fedf864b9dab0eaa29520e`)
   - Smoke (`env -i PATH=""`, zeros): `out=0`

2. **`next-83` — `gs_machine_linux_frontend_plan_core`**
   - Source module: `/srv/projects/gs-code/src/native-machine-linux-frontend-plan.mjs`
   - Binary: `bin/gs_machine_linux_frontend_plan_core.elf` (`8,864 B`, `343b22f1f81294ba1f7c3e53e1f937074fc33fdccd92f9205fbc21e8211c5a46`)
   - Pure-GS: `src/gs_machine_linux_frontend_plan_core.gs` (`4,178 B`, `be9264befa5e5b55e1d3866451698929d2e2e96d71a25f043dd5b120750f01ac`)
   - Smoke (`env -i PATH=""`, zeros): `out=304`

3. **`next-84` — `gs_relations_store_core`**
   - Source module: `/srv/projects/gs-code/src/native-relations-store.mjs` (`12,690 B`, `204 L`, `io=0`)
   - Binary: `bin/gs_relations_store_core.elf` (`5,856 B`, `7e4af025e9d18fa6f11fcdf6f84b142e8cfd6d6ca58232ed182023a340e7aa24`)
   - Pure-GS: `src/gs_relations_store_core.gs` (`3,549 B`, `7b7910716c551bf979b5c3b3b959cd6d60e8e99278d34f3f11923df8f37bb26f`)
   - Smoke (`env -i PATH=""`, zeros): `out=0`

## Totals
- ELF64 binaries: `3/3` (`21,216 B`)
- Pure-GS sources: `3/3` (`11,417 B`)
- `SHA256SUMS` (`6/6 OK`): `0824c62b9d8de801f7cac63a03b0d7fb5f9ccb8f0ec80eb8660fbe875dd81b32`
