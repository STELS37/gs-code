# W22 Rodata & Compiler Scaling Audit (`de3:/srv/projects/gs-code`)

Active sibling lock observed during audit: `S1..S5` (`src/selfhost/{source-inventory-builder,source-inventory-resolver,record-projector,record-emitter,record-elf-linker}.gs`), `selfhost-pure-gs/runtime/gs_driver_p3.{c,elf}`, and `selfhost-pure-gs/src-clusters/cli-mcp-bootstrap-preport/` were modified/owned by sibling lanes and left untouched.

## Current Scaling Ceilings (`src/selfhost/`)
- `src/selfhost/source-inventory-builder.gs:831` — S1 source/inventory arena `ints_len(s) == 1048576`, input length cap `n <= 524288` (lifted from `262144` in W39).
- `src/selfhost/source-inventory-resolver.gs:136,150` — S2 borrow/loan cap `524288`, `ints_len(s) == 1048576`, `ints_len(g) <= 524288`.
- `src/selfhost/record-projector.gs:127,426,765` — global `iterate()` trip-count gate `524288` (lifted from `262144` in W39), `fn_max = 1024`, `n <= 28500`, `eff <= 16383`.
- `src/selfhost/record-emitter.gs:34,200,204,211,307,506` — trap table base `1048576`, indirect trap base `1248576`, rodata LEA op `27` (`rs_emit_rodata_lea`), `ints_len(s) == 2097152`, `ints_len(g) <= 1048576`, `count <= 200000`.

## Recommended Next Lift (once sibling P4 syscall lift lands)
1. Lift `record-emitter.gs:506` (`ints_len(g) > 1048576` / `count > 200000`) and `record-projector.gs:765` (`n > 28500` / `f > 1024`) together with `STAGES[0..4].geo` in `driver-compile-main` & `gs_driver_p3.c`.
2. Retire the remaining standalone geometry/raster/index `src/*.mjs` files after `src/native-{vector,motion,layout,affine}.mjs` (covered by `gs_src_mjs_geometry_core.elf` in this cluster).
