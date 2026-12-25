# Bundle 106 — Pure-GS Zero-Libc Static ELF64 (`next-313..315`)

Toolchain: `/srv/projects/gs-code/selfhost-pure-gs/bin/gs_launcher_p2.elf` + `/tmp/gs-revolution/stack98-rc/gen4` (`--ordinal -1 --regions 0 --scalars 8`, `env -i PATH=""`).
Gates: repo-local `../bin/gs_bundle_gate.elf` + `../bin/gs_verify_all_3.elf` (with fallback to `/srv/projects/gs-code/selfhost-pure-gs/bin/`).

## Cores

### `next-313` — `native-frontend.mjs` (`31,392 B`, `a4624056aacb9a54e8034d369747a9fa37fd92b061a25abc12905e7e1dbdfb9b`)
- Source: `src/gs_native_frontend_core.gs` (`3,144 B`, `d1b2186489e54c3531b3ee92487fa5ded3c0b4bdfb334dff5a7afedc4394ebd3`)
- Binary: `bin/gs_native_frontend_core.elf` (`8,688 B`, `52780bcdf44320bddd4e49e917961a0ce24de21ae1eef47b3e02efc5ec29caa4`, `DET=true`, `ELF64`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`)
- Lowered pure scalar exports: `nf_frontend_total` (`f68`), `nf_frontend_grammar_words` (`f65`), `nf_frontend_token_base` (`f66`), `nf_frontend_graph_base` (`f67`), `nf_frontend_node_words` (`f71`), `nf_pg_workspace` (`f21`), `nf_pg_token_capacity` (`f53`), `nf_pg_punctuation` (`f52`), `nf_lexical_class_full` (`f0`), `nf_lexical_singleton` (`f2`), `nf_lexical_width` (`f6`), `nf_lexical_output` (`f7`), `nf_lexical_follow` (`f9`).
- `smoke(0) = 3238`.
- Region-lowering note: `f17..f20`, `f22..f51`, `f54..f64`, `f70` require `--regions` int-array state buffers (`ints_get`/`ints_set`/`iterate`).

### `next-314` — `native-x86-codegen.mjs` (`39,769 B`, `2e7f96f2f8db0bed323b3cee7ca043d29181723f09bace457b1f9c24e51997bd`)
- Source: `src/gs_native_x86_codegen_core.gs` (`1,232 B`, `d8e203952d1237d003ec64a7baf40cfbd7b3aff7e39f7a0fedc0429805cec764`)
- Binary: `bin/gs_native_x86_codegen_core.elf` (`4,864 B`, `d54c96dc9697cbef2c9927dafc54fc6b83c145c092e3e367f4d14eb284eb18ac`, `DET=true`, `ELF64`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`)
- Lowered pure scalar exports: `xc_cc` (`f30`), `xc_region_size` (`f0`), `xc_slot_offset` (`f1`), `xc_table_size` (`f2`), `xc_reg_slot` (`f3`), `xc_is_caller_saved` (`f9`), `xc_op_arity` (`f10`).
- `smoke(0) = 149`.
- Region-lowering note: `f4..f8`, `f11..f29`, `f31..f73` require `--regions` byte/int-array emission buffers (`ints_get`/`ints_set`/`iterate`).

### `next-315` — `native-module-index.mjs` (`44,301 B`, `5b03772e24a443ddc29e8343230c0c83dd1a2f870e5727f6bc7e0f1a908d0f56`)
- Source: `src/gs_native_module_index_core.gs` (`1,419 B`, `c4bd87b1c510f50bd66fcdad1a05ac920bf6d3e7d19c2c769ebe07f6b4cd4c0a`)
- Binary: `bin/gs_native_module_index_core.elf` (`4,672 B`, `156aae44fe7901ac8ff4c944e24a4809b5268ef14b323ad13b8cd4c94c09130e`, `DET=true`, `ELF64`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`)
- Lowered pure scalar exports: `mi_dm_expect` (`f88`), `mi_pg_workspace` (`f21`), `mi_pg_token_capacity` (`f53`), `mi_frontend_grammar_words` (`f65`), `mi_frontend_token_base` (`f66`), `mi_frontend_graph_base` (`f67`), `mi_frontend_total` (`f68`), `mi_frontend_node_words` (`f71`), `mi_lexical_width` (`f6`), `mi_lexical_output` (`f7`), `mi_lexical_follow` (`f9`).
- `smoke(0) = 15`.
- Region-lowering note: `f73..f87`, `f89..f92` require `--regions` int-array state buffers (`ints_get`/`ints_set`/`iterate`).

Totals: `5,795 B` `.gs` / `18,224 B` ELF64 (`3/3` static zero-libc ELF64, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`).
