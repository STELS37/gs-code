# Bundle 107 — Pure-GS Zero-Libc Static ELF64 (`next-316..318`)

Toolchain: `/srv/projects/gs-code/selfhost-pure-gs/bin/gs_launcher_p2.elf` + `/tmp/gs-revolution/stack98-rc/gen4` (`--ordinal -1 --regions 0 --scalars 8`, `env -i PATH=""`).
Gates: repo-local `../bin/gs_bundle_gate.elf` + `../bin/gs_verify_all_3.elf` (with fallback to `/srv/projects/gs-code/selfhost-pure-gs/bin/`).

## Cores

### `next-316` — `native-unicode.mjs` (`48,243 B`, `da86a12310ade5e1784f5ea84a7b5c75150b190cb00ce9b6e89f307bf5e6feea`)
- Source: `src/gs_native_unicode_core.gs` (`1,816 B`, `6463dde4e58699d2c2460db7b3bd8e545779166a04463ad0996b770f62922b57`)
- Binary: `bin/gs_native_unicode_core.elf` (`7,152 B`, `54b8cf1a9fd0f264dfc8c2c93b28dffdc46ddacbabe7b3f387be5035e87e7939`, `DET=true`, `ELF64`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`)
- Lowered pure decision-tree export: `uni_f0` (`f0`, codepoints `0..1470` exact binary decision tree).
- `smoke(0) = 0` (`A=65 -> 2`, `0=48 -> 1`, `_=95 -> 2`).
- Lowering note: remaining Unicode decision-tree partitions (`f1..f15+`) can be lowered identically as stacked scalar partitions without `--regions`.

### `next-317` — `native-symbols.mjs` (`50,427 B`, `50039d1f533f00d22d8c6f9937da2c21f0406f69e3f32a46884c8b6cbd680da1`)
- Source: `src/gs_native_symbols_core.gs` (`1,862 B`, `d21955d17a3c653bbf3cfe2cf20e47019abc47672d8d312b21508a6df9504e89`)
- Binary: `bin/gs_native_symbols_core.elf` (`5,984 B`, `050f6fbf37b388c1d85928f1851aa3754fec91e04449e66e66d8ee579221a397`, `DET=true`, `ELF64`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`)
- Lowered pure scalar exports: `sym_trace_begin_mode` (`f11`), `sym_width` (`f6`), `sym_output` (`f7`), `sym_follow` (`f9`), `sym_trace_next` (`f10`), `sym_trace_continue` (`f14`), `sym_pg_workspace` (`f21`), `sym_pg_token_capacity` (`f53`), `sym_frontend_token_base` (`f66`), `sym_frontend_graph_base` (`f67`), `sym_frontend_total` (`f68`), `sym_frontend_node_words` (`f71`), `sym_dm_expect` (`f88`).
- `smoke(0) = 200`.
- Region-lowering note: symbol-table indexing functions using `ints_get`/`ints_set`/`iterate` require `--regions` int-array state buffers.

### `next-318` — `native-x86-control.mjs` (`53,790 B`, `2ab15c87a23eeadf6a06b086f8c961b4251899537b8c7c664d249c16779a2b23`)
- Source: `src/gs_native_x86_control_core.gs` (`907 B`, `38cecd3c8a364fd7d94e840c6a9c80928ae2999a9899544f121de3c7d3af2cce`)
- Binary: `bin/gs_native_x86_control_core.elf` (`3,824 B`, `3400ef028bd599edc37f23cca451a4de0f602dff44b2b0b883bbfeb538798a53`, `DET=true`, `ELF64`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`)
- Lowered pure scalar exports: `xctrl_arg_reg` (`f88`), `xctrl_region_size` (`f0`), `xctrl_table_size` (`f2`), `xctrl_is_caller_saved` (`f9`), `xctrl_cc` (`f30`).
- `smoke(0) = 7`.
- Region-lowering note: control-flow emission routines (`f89..f105+`) require `--regions` byte/int-array emission buffers (`ints_get`/`ints_set`/`iterate`).

Totals: `4,585 B` `.gs` / `16,960 B` ELF64 (`3/3` static zero-libc ELF64, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`).
