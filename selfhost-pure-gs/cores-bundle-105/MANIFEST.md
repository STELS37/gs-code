# Pure-GS Staging Bundle 103 (`next-304..306`)

Toolchain: `/srv/projects/gs-code/selfhost-pure-gs/bin/gs_launcher_p2.elf` + `/tmp/gs-revolution/stack98-rc/gen4` (`--ordinal -1 --regions 0 --scalars 8`, `env -i PATH=""`, `DET=true`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`).

## Included Cores

1. `next-304` — `src/generated/native-lexical.mjs` (`6,985 B`, sha256 `b12dea6af90282bbbfd9e5a1e4c19a6db93e408df81c0e2377d956cddebe6ee3`)
   - `src/gs_native_lexical_core.gs` (`5,180 B`, sha256 `8e93b48e7d1c537fb5e7d7863bde953f10155aa1109ac600b4387f36fc86a4b6`)
   - `bin/gs_native_lexical_core.elf` (`14,864 B`, sha256 `f0405a49fe00e3a18738127240e442461116f8b8b658baa3b4667297491504ee`)
   - Scalar ABI (`modes 0..16`): `lexical_class`, `lexical_pair`, `lexical_singleton`, `lexical_symbol`, `lexical_prefix`, `lexical_start`, `lexical_width`, `lexical_output`, `lexical_span`, `lexical_follow`, `lexical_trace_next`, `lexical_trace_begin_mode`, `lexical_trace_begin`, `lexical_trace_action`, `lexical_trace_continue`, `lexical_trace_apply`, `lexical_trace_mark`.
   - `--regions 0` ceiling note: `lexical_trace_step`/`lexical_trace`/`lexical_trace_units_step`/`lexical_trace_units` (`f17..f20`) take text/int-array regions; workaround is driving them with the scalar `lexical_trace_mark` transition kernel (`mode 16`) over a host ring buffer.

2. `next-305` — `src/generated/native-elf-publication.mjs` (`7,159 B`, sha256 `b8f86b9745bb6718576c7cd1ce97d70c172fb6798c1575208e294422bda2dd85`)
   - `src/gs_native_elf_publication_core.gs` (`3,855 B`, sha256 `f62fa438d69ad75d5da7f02b5f904fccac909e0895a70c24f1af65885e42be1f`)
   - `bin/gs_native_elf_publication_core.elf` (`14,512 B`, sha256 `16ba030361de495424a86e3a0d7124e2d512892c392f8626d3976483f53b69a7`)
   - Modes `0..11`: table lengths for all 24 tables (`f0..f23`) + byte-exact tables for `publish_frame`, `publish_load_length`, `publish_name_begin`, `publish_close`, `publish_close_checked`, `publish_fsync_file`, `publish_fsync_dir`, `publish_plan`, `publish_jump`, `publish_chunk_out`, `publish_chunk_done`.

3. `next-306` — `src/generated/native-storage.mjs` (`8,442 B`, sha256 `ccade9e79ce39652e3b9ab5696793afcf97c0956c486d894d3d52e54dbc669d4`)
   - `src/gs_native_storage_core.gs` (`4,900 B`, sha256 `93a3ffafb27d4fd6c72a9c67fdfea24863ff98a4849abc0f3b526608623f37b8`)
   - `bin/gs_native_storage_core.elf` (`11,776 B`, sha256 `6bf94e442a26e80065567d5bb0a94f446adededbeb6edc94a1b538e703ca5a18`)
   - Scalar ABI (`modes 0..22`): all 23 pure scalar storage layout/alignment/slack/owner/tile/stream functions (`storage_disjoint`, `storage_fits`, `storage_align`, `storage_order`, `storage_choice`, `storage_summary_slot`, `storage_remaining`, `storage_single_rotation_law`, `storage_coordinate_width`, `storage_record_layout`, `storage_link_index`, `storage_field_slack`, `storage_field_address`, `storage_transfer`, `storage_owner_step`, `storage_relocated_slack`, `storage_branch_requirement`, `storage_transfer_edges`, `storage_pointwise_extent`, `storage_pointwise_union`, `storage_tile_count`, `storage_tile_index`, `storage_stream_slot`).
   - `--regions 0` ceiling note: `storage_tree_*` (`f3..f6`), `storage_last_use*` (`f19..f22`), `storage_edge_use*` (`f28..f31`) mutate persistent int-array regions via `ints_set`/`iterate`; workaround is binding them to region-enabled GS ABI (`--regions >= 1`).

Totals: `13,935 B` `.gs` / `41,152 B` static zero-libc ELF64. Zero-Python verification via `verify_all_3.sh` using repo-local pure-GS gates (`../bin/` or `/srv/projects/gs-code/selfhost-pure-gs/bin/`).
