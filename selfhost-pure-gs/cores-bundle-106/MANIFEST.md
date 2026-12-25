# Pure-GS Staging Bundle 104 (`next-307..309`)

Toolchain: `/srv/projects/gs-code/selfhost-pure-gs/bin/gs_launcher_p2.elf` + `/tmp/gs-revolution/stack98-rc/gen4` (`--ordinal -1 --regions 0 --scalars 8`, `env -i PATH=""`, `DET=true`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`).

## Included Cores

1. `next-307` — `src/generated/native-source-view.mjs` (`9,199 B`, sha256 `5905b13d510265bc44d31d2b340c5551bd0291a66a6e6620bfd5cc63d21bed30`)
   - `src/gs_native_source_view_core.gs` (`1,493 B`, sha256 `5be95fd393ecca6774e409204d60874a0ae59dd4225c6293c2425965a3bb99e3`)
   - `bin/gs_native_source_view_core.elf` (`4,368 B`, sha256 `2bccc51fe88e889e22b8cf6c940a955c186360ee71c08cb7443b9fede4eedd6a`)
   - Scalar ABI (`modes 0..7`): `source_view_anchor_advance`, `source_view_scope_stage`, `source_view_offset_advance`, `source_view_offset_position`, `source_view_offset_clamp`, `source_view_preference_finish`, `source_view_overlay_conflict`, `source_view_builtin_vocab_count` (`233`).
   - `--regions 0` ceiling note: `source_view_unchanged`/`splice*`/`offset_walk`/`original_offset`/`preference*` operate on `seq(text)` and `ints` regions; workaround is driving them with the scalar advance/clamp kernels over region-ABI (`--regions >= 1`).

2. `next-308` — `src/generated/native-type-graph.mjs` (`9,701 B`, sha256 `03dad8a7765d91e0e0c6fccb50bbc2beac4154e042b8e527d16b6a28d3006fe5`)
   - `src/gs_native_type_graph_core.gs` (`3,922 B`, sha256 `22bd2e5928468cc31322f3244d42d68a51f65bcf5368b988a93adc9a1decb222`)
   - `bin/gs_native_type_graph_core.elf` (`11,184 B`, sha256 `531bb8513752aee2412011f68b280b24b04cd0982e49b614830d32b185d2457b`)
   - Scalar ABI (`modes 0..10`): full type-rule evaluator covering `tg_capacity`, `tg_address`, `tg_frame`, `tg_arity`, `tg_valid`, `tg_same`, `tg_numeric`, `tg_branch`, `tg_text`, `tg_collection`, `tg_rule` (incorporating exact `type_arithmetic`, `type_order`, `type_equality`, `type_logical`, `type_neg`, `type_not`, `type_conditional`, `type_text_*`, `type_ints_*`).
   - `--regions 0` ceiling note: `tg_fact`/`tg_value`/`tg_colour`/`tg_fail`/`tg_push`/`tg_finish`/`tg_root`/`tg_operand`/`tg_evaluate`/`tg_active`/`tg_step`/`tg_clear`/`tg_solve` require persistent int-array graph state; workaround is region-ABI (`--regions >= 1`) invoking `tg_rule`/`tg_arity`/`tg_frame`.

3. `next-309` — `src/generated/native-elf.mjs` (`11,507 B`, sha256 `24ba1652cd6c34eb6e9753a43705ca3a986ebbde02738c95531018026186230f`)
   - `src/gs_native_elf_core.gs` (`3,696 B`, sha256 `2c360de69e19ea84317bc7abdebc398e2793d5a0e86ec25d072864cef522946e`)
   - `bin/gs_native_elf_core.elf` (`12,016 B`, sha256 `78649799f99cc85ada90710d4b0729ec848ec58d0762084d906c0bfb7634d8b2`)
   - Scalar ABI (`modes 0..21`): all table lengths/pairs/widths (`elf_header_len`..`elf_effect_setup_width`) and byte-exact lookups for `elf_frame_at`, `elf_guard_at`, `elf_result_at`, `elf_exit_at`, `elf_args_at`, `elf_plan_at`.

Totals: `9,111 B` `.gs` / `27,568 B` static zero-libc ELF64. Zero-Python verification via `verify_all_3.sh` using repo-local pure-GS gates (`../bin/` or `/srv/projects/gs-code/selfhost-pure-gs/bin/`).
