// std/test_runner_plan_wire.gs — Pure-GS zero-libc deterministic test-runner planner
// Provides: (1) deterministic test-shard assignment, (2) tag/changed-path filter
// planning, and (3) bounded parallel wave batching over compact 16-byte records.
// Record layout (16B): +0 id:u32, +4 cost_ms:u32, +8 tags_mask:u32, +12 path_mask:u32.
// Plan entry (8B):     +0 id:u32, +4 (wave:u16 | (shard:u16 << 16)).
// Zero recursion, zero heap, max_args <= 6, iterate() nargs <= 6.

/// Read one unsigned byte (0..255) from raw buffer at byte offset.
effect(mmap)
fn trp1_u8_get(ptr: int, off: int) -> int =
  buf_byte(ptr, off) & 255;

/// Write one unsigned byte (0..255) to raw buffer at byte offset.
effect(mmap)
fn trp1_u8_set(ptr: int, off: int, v: int) -> int =
  buf_set_byte(ptr, off, v & 255);

/// Read little-endian unsigned 32-bit integer from ptr at byte offset.
effect(mmap)
fn trp1_u32_get(ptr: int, off: int) -> int =
  trp1_u8_get(ptr, off) |
  (trp1_u8_get(ptr, off + 1) << 8) |
  (trp1_u8_get(ptr, off + 2) << 16) |
  (trp1_u8_get(ptr, off + 3) << 24);

/// Write little-endian unsigned 32-bit integer to ptr at byte offset.
effect(mmap)
fn trp1_u32_set(ptr: int, off: int, v: int) -> int =
  let _0 = trp1_u8_set(ptr, off, v) in
  let _1 = trp1_u8_set(ptr, off + 1, v >> 8) in
  let _2 = trp1_u8_set(ptr, off + 2, v >> 16) in
  trp1_u8_set(ptr, off + 3, v >> 24);

/// Write one compact 16-byte test record at slot idx.
effect(mmap)
fn trp1_rec_write(ptr: int, idx: int, id: int, cost_ms: int, tags: int, paths: int) -> int =
  let base = idx << 4 in
  let _0 = trp1_u32_set(ptr, base, id) in
  let _1 = trp1_u32_set(ptr, base + 4, cost_ms) in
  let _2 = trp1_u32_set(ptr, base + 8, tags) in
  trp1_u32_set(ptr, base + 12, paths);

/// Return test_id field from compact 16-byte record at slot idx.
effect(mmap)
fn trp1_rec_id(ptr: int, idx: int) -> int =
  trp1_u32_get(ptr, idx << 4);

/// Return cost_ms field from compact 16-byte record at slot idx.
effect(mmap)
fn trp1_rec_cost(ptr: int, idx: int) -> int =
  trp1_u32_get(ptr, (idx << 4) + 4);

/// Return tags_mask field from compact 16-byte record at slot idx.
effect(mmap)
fn trp1_rec_tags(ptr: int, idx: int) -> int =
  trp1_u32_get(ptr, (idx << 4) + 8);

/// Return path_mask field from compact 16-byte record at slot idx.
effect(mmap)
fn trp1_rec_paths(ptr: int, idx: int) -> int =
  trp1_u32_get(ptr, (idx << 4) + 12);

/// Deterministic 32-bit avalanche mixer for uniform shard assignment.
fn trp1_mix32(x: int) -> int =
  let a = (x ^ (x >> 16)) & 4294967295 in
  let b = (a * 1228813537) & 4294967295 in
  let c = (b ^ (b >> 13)) & 4294967295 in
  let d = (c * 73244475) & 4294967295 in
  (d ^ (d >> 16)) & 2147483647;

/// Assign deterministic shard index in [0, num_shards) for test_id.
fn trp1_shard_of(test_id: int, num_shards: int) -> int =
  num_shards <= 0 ? 0 : (trp1_mix32(test_id) % num_shards);

/// Pack 8-bit tag/path filter masks: req | (excl<<8) | (chg_paths<<16).
fn trp1_pack_filter(req_tags: int, excl_tags: int, chg_paths: int) -> int =
  (req_tags & 255) | ((excl_tags & 255) << 8) | ((chg_paths & 255) << 16);

/// Extract required-tags mask from packed filter word.
fn trp1_flt_req(fp: int) -> int = fp & 255;

/// Extract excluded-tags mask from packed filter word.
fn trp1_flt_excl(fp: int) -> int = (fp >> 8) & 255;

/// Extract changed-paths mask from packed filter word.
fn trp1_flt_chg(fp: int) -> int = (fp >> 16) & 255;

/// Return 1 if (tags, paths) matches required, excluded, and changed-path masks.
fn trp1_matches_filter(tags: int, paths: int, req: int, excl: int, chg: int) -> int =
  (tags & excl) != 0 ? 0 :
  ((req != 0 && (tags & req) == 0) ? 0 :
  ((chg != 0 && (paths & chg) == 0) ? 0 : 1));

/// Return 1 if record idx matches packed filter word fp.
effect(mmap)
fn trp1_rec_selected(ptr: int, idx: int, fp: int) -> int =
  trp1_matches_filter(
    trp1_rec_tags(ptr, idx),
    trp1_rec_paths(ptr, idx),
    trp1_flt_req(fp),
    trp1_flt_excl(fp),
    trp1_flt_chg(fp)
  );

/// Step helper counting records matching packed filter word fp.
effect(mmap)
fn trp1_count_sel_step(cnt: int, i: int, ptr: int, fp: int) -> int =
  trp1_rec_selected(ptr, i, fp) == 1 ? cnt + 1 : cnt;

/// Count how many of n compact records match filter word fp.
effect(mmap)
fn trp1_count_selected(ptr: int, n: int, fp: int) -> int =
  n <= 0 ? 0 : iterate(trp1_count_sel_step, n, 0, ptr, fp);

/// Step helper summing cost_ms for records matching packed filter word fp.
effect(mmap)
fn trp1_total_cost_step(acc: int, i: int, ptr: int, fp: int) -> int =
  trp1_rec_selected(ptr, i, fp) == 1 ? acc + trp1_rec_cost(ptr, i) : acc;

/// Return total cost_ms across all n records matching filter word fp.
effect(mmap)
fn trp1_total_cost(ptr: int, n: int, fp: int) -> int =
  n <= 0 ? 0 : iterate(trp1_total_cost_step, n, 0, ptr, fp);

/// Pack shard and wave config: shard_idx | (num_shards<<8) | (max_workers<<16).
fn trp1_pack_sw(shard_idx: int, num_shards: int, max_workers: int) -> int =
  (shard_idx & 255) | ((num_shards & 255) << 8) | ((max_workers & 255) << 16);

/// Extract target shard_idx from packed shard/wave config.
fn trp1_sw_shard(sw: int) -> int = sw & 255;

/// Extract num_shards from packed shard/wave config.
fn trp1_sw_num_shards(sw: int) -> int = (sw >> 8) & 255;

/// Extract max_workers per parallel wave from packed shard/wave config.
fn trp1_sw_workers(sw: int) -> int = (sw >> 16) & 255;

/// Pack filter (24b) and shard/wave config (24b) into one 48-bit word.
fn trp1_pack_cfg(fp: int, sw: int) -> int =
  (fp & 16777215) | ((sw & 16777215) << 24);

/// Extract 24-bit filter word from packed cfg.
fn trp1_cfg_fp(cfg: int) -> int = cfg & 16777215;

/// Extract 24-bit shard/wave word from packed cfg.
fn trp1_cfg_sw(cfg: int) -> int = (cfg >> 24) & 16777215;

/// Return 1 if record idx passes filter fp and belongs to shard config sw.
effect(mmap)
fn trp1_rec_in_shard(ptr: int, idx: int, fp: int, sw: int) -> int =
  trp1_rec_selected(ptr, idx, fp) == 0 ? 0 :
  let ns = trp1_sw_num_shards(sw) in
  ns <= 0 ? 1 :
  (trp1_shard_of(trp1_rec_id(ptr, idx), ns) == trp1_sw_shard(sw) ? 1 : 0);

/// Step helper summing cost_ms for records assigned to shard config sw.
effect(mmap)
fn trp1_shard_cost_step(acc: int, i: int, ptr: int, fp: int, sw: int) -> int =
  trp1_rec_in_shard(ptr, i, fp, sw) == 1 ? acc + trp1_rec_cost(ptr, i) : acc;

/// Sum estimated cost_ms for records selected by fp and assigned to shard sw.
effect(mmap)
fn trp1_shard_cost_sum(ptr: int, n: int, fp: int, sw: int) -> int =
  n <= 0 ? 0 : iterate(trp1_shard_cost_step, n, 0, ptr, fp, sw);

/// Write one 8-byte output plan entry at slot out_idx.
effect(mmap)
fn trp1_entry_write(out_ptr: int, out_idx: int, id: int, wave: int, shard: int) -> int =
  let base = out_idx << 3 in
  let _0 = trp1_u32_set(out_ptr, base, id) in
  trp1_u32_set(out_ptr, base + 4, (wave & 65535) | ((shard & 65535) << 16));

/// Read test_id from output plan entry at slot out_idx.
effect(mmap)
fn trp1_entry_id(out_ptr: int, out_idx: int) -> int =
  trp1_u32_get(out_ptr, out_idx << 3);

/// Read wave index from output plan entry at slot out_idx.
effect(mmap)
fn trp1_entry_wave(out_ptr: int, out_idx: int) -> int =
  trp1_u32_get(out_ptr, (out_idx << 3) + 4) & 65535;

/// Read shard index from output plan entry at slot out_idx.
effect(mmap)
fn trp1_entry_shard(out_ptr: int, out_idx: int) -> int =
  (trp1_u32_get(out_ptr, (out_idx << 3) + 4) >> 16) & 65535;

/// Step helper appending matching shard records with bounded wave batching.
effect(mmap)
fn trp1_plan_step(cnt: int, i: int, recs: int, out_ptr: int, cfg: int) -> int =
  let fp = trp1_cfg_fp(cfg) in
  let sw = trp1_cfg_sw(cfg) in
  trp1_rec_in_shard(recs, i, fp, sw) == 0 ? cnt :
  let mw = trp1_sw_workers(sw) in
  let w = mw <= 0 ? 0 : (cnt / mw) in
  let id = trp1_rec_id(recs, i) in
  let ns = trp1_sw_num_shards(sw) in
  let sh = ns <= 0 ? 0 : trp1_shard_of(id, ns) in
  let _w = trp1_entry_write(out_ptr, cnt, id, w, sh) in
  cnt + 1;

/// Compute wave count for planned_count entries with max_workers per wave.
fn trp1_wave_count(planned_count: int, max_workers: int) -> int =
  planned_count <= 0 ? 0 :
  (max_workers <= 0 ? 1 : ((planned_count + max_workers - 1) / max_workers));

/// Pack plan result: planned_count | (num_waves << 16).
fn trp1_plan_pack(cnt: int, waves: int) -> int =
  (cnt & 65535) | ((waves & 65535) << 16);

/// Extract planned test count from packed plan result.
fn trp1_plan_count(r: int) -> int = r & 65535;

/// Extract total wave count from packed plan result.
fn trp1_plan_waves(r: int) -> int = (r >> 16) & 65535;

/// Build deterministic filtered, sharded, wave-batched plan into out_ptr.
effect(mmap)
fn trp1_plan_build(recs: int, n: int, fp: int, sw: int, out_ptr: int) -> int =
  n <= 0 ? 0 :
  let cfg = trp1_pack_cfg(fp, sw) in
  let cnt = iterate(trp1_plan_step, n, 0, recs, out_ptr, cfg) in
  trp1_plan_pack(cnt, trp1_wave_count(cnt, trp1_sw_workers(sw)));
