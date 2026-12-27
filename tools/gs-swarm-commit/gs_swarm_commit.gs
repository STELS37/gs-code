import "std/swarm_epoch.gs"
// tools/gs-swarm-commit/gs_swarm_commit.gs — Pure-GS zero-libc 256-shard 1,000+ agent Group-Commit Epoch Engine
// Minimal capability surface: effect(mmap, write, clock_gettime, exit_group) — zero fork/exec/openat.
// Compile: ./bootstrap/gs-seed.x86_64.elf --det-compile tools/gs-swarm-commit/gs_swarm_commit.gs <out.elf> --dep std/swarm_epoch.gs --cli --no-isolate

/// Loads an unsigned byte at the given pointer and offset.
effect(mmap) fn sw_b(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a single byte value at the given pointer and offset.
effect(mmap) fn sw_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Writes a 64-bit integer in little-endian order.
effect(mmap) fn sw_put64(b:int, o:int, v:int) -> int =
  let _0 = sw_sb(b, o, v & 255) in
  let _1 = sw_sb(b, o + 1, (v >> 8) & 255) in
  let _2 = sw_sb(b, o + 2, (v >> 16) & 255) in
  let _3 = sw_sb(b, o + 3, (v >> 24) & 255) in
  let _4 = sw_sb(b, o + 4, (v >> 32) & 255) in
  let _5 = sw_sb(b, o + 5, (v >> 40) & 255) in
  let _6 = sw_sb(b, o + 6, (v >> 48) & 255) in
  let _7 = sw_sb(b, o + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

/// Reads a 64-bit integer in little-endian order.
effect(mmap) fn sw_get64(b:int, o:int) -> int =
  sw_b(b, o) |
  (sw_b(b, o + 1) << 8) |
  (sw_b(b, o + 2) << 16) |
  (sw_b(b, o + 3) << 24) |
  (sw_b(b, o + 4) << 32) |
  (sw_b(b, o + 5) << 40) |
  (sw_b(b, o + 6) << 48) |
  (sw_b(b, o + 7) << 56);

/// Extracts base-10 digits of a u64 into a scratch buffer recursively.
effect(mmap) fn sw_digits_step(v:int, i:int, b:int) -> int =
  v == 0 ? 0 :
  (let d = v % 10 in
   let _w = sw_sb(b, 8256 + i, 48 + d) in
   let _c = sw_put64(b, 128, i + 1) in
   (v / 10) + ((_w + _c) & 0));

/// Reverses extracted decimal digits into the output buffer recursively.
effect(mmap) fn sw_rev_digits_step(acc:int, i:int, b:int) -> int =
  let n = sw_get64(b, 128) in
  let _c = sw_sb(b, 4096 + i, sw_b(b, 8256 + (n - 1 - i))) in
  acc + (_c & 0);

/// Formats an unsigned 64-bit integer as decimal ASCII and writes it.
effect(mmap, write) fn sw_write_u64(b:int, v:int) -> int =
  v == 0 ? sys_write(1, "0", 1) :
  (let _z = sw_put64(b, 128, 0) in
   let _r = iterate(sw_digits_step, 20, v + (_z & 0), b) in
   let n = sw_get64(b, 128) + (_r & 0) in
   let _e = iterate(sw_rev_digits_step, n, 0, b) in
   sys_write(1, b + 4096 + (_e & 0), n));

/// Returns the current monotonic timestamp in microseconds.
effect(mmap, clock_gettime) fn sw_now_us(b:int) -> int =
  let _rc = sys_clock_gettime(1, b + 8192) in
  let sec = sw_get64(b, 8192 + (_rc & 0)) in
  let nsec = sw_get64(b, 8200) in
  (sec * 1000000) + (nsec / 1000);

/// Initializes the first half of a swarm commit intent record.
effect(mmap) fn sw_set_intent_part1(b:int, idx:int, magic:int, agent_id:int, sym_id:int, base_hash:int) -> int =
  let off = 262144 + (idx << 6) in
  let _0 = sw_put64(b, off, magic) in
  let _1 = sw_put64(b, off + 8, agent_id) in
  let _2 = sw_put64(b, off + 16, sym_id) in
  let _3 = sw_put64(b, off + 24, base_hash) in
  (_0 + _1 + _2 + _3) & 0;

/// Initializes the second half of a swarm commit intent record.
effect(mmap) fn sw_set_intent_part2(b:int, idx:int, new_hash:int, law_proof:int, eff_mask:int, csum:int) -> int =
  let off = 262144 + (idx << 6) in
  let _0 = sw_put64(b, off + 32, new_hash) in
  let _1 = sw_put64(b, off + 40, law_proof) in
  let _2 = sw_put64(b, off + 48, eff_mask) in
  let _3 = sw_put64(b, off + 56, csum) in
  (_0 + _1 + _2 + _3) & 0;

/// Zero-fills a 256-entry table buffer recursively.
effect(mmap) fn sw_zero_256_step(acc:int, i:int, b:int) -> int =
  let _0 = sw_put64(b, 256 + (i << 3), 0) in
  let _1 = sw_put64(b, 16384 + (i << 3), 0) in
  let _2 = sw_put64(b, 18432 + (i << 3), 0) in
  let _3 = sw_put64(b, 20480 + (i << 3), 0) in
  acc + ((_0 + _1 + _2 + _3) & 0);

/// Initializes symbol metadata entries for a commit epoch.
effect(mmap) fn sw_init_syms_step(acc:int, i:int, b:int) -> int =
  let _w = sw_put64(b, 65536 + (i << 3), 10000 + i) in
  acc + (_w & 0);

/// Resets shard counts, cursors, and scratch state for a new epoch.
effect(mmap) fn sw_reset_epoch(b:int, n_intents:int, epoch_id:int, allowed_mask:int) -> int =
  let _0 = sw_put64(b, 0, n_intents) in
  let _1 = sw_put64(b, 8, allowed_mask) in
  let _2 = sw_put64(b, 16, epoch_id) in
  let _3 = sw_put64(b, 32, 0) in
  let _4 = sw_put64(b, 40, 0) in
  let _5 = sw_put64(b, 48, 0) in
  let _6 = sw_put64(b, 56, 0) in
  let _7 = sw_put64(b, 64, 0) in
  let _8 = sw_put64(b, 72, 0) in
  let _9 = sw_put64(b, 80, 0) in
  let _a = sw_put64(b, 88, 0) in
  let _b = sw_put64(b, 96, 0) in
  let _c = sw_put64(b, 104, 0) in
  let s0 = (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c) & 0 in
  let _z = iterate(sw_zero_256_step, 256, s0, b) in
  iterate(sw_init_syms_step, 1200, _z, b);

/// Counts pending intents belonging to each shard bucket.
effect(mmap) fn sw_count_shard_step(acc:int, i:int, b:int) -> int =
  let sym_id = sw_get64(b, 262144 + (i << 6) + 16) in
  let sh = swarm_shard_id(sym_id) in
  let c = sw_get64(b, 16384 + (sh << 3)) in
  let _w = sw_put64(b, 16384 + (sh << 3), c + 1) in
  acc + (_w & 0);

/// Computes prefix-sum starting offsets for shard buckets.
effect(mmap) fn sw_prefix_shard_step(run:int, sh:int, b:int) -> int =
  let c = sw_get64(b, 16384 + (sh << 3)) in
  let _o = sw_put64(b, 18432 + (sh << 3), run) in
  let _u = sw_put64(b, 20480 + (sh << 3), run) in
  run + c + ((_o + _u) & 0);

/// Scatters intent indices into contiguous per-shard buckets.
effect(mmap) fn sw_scatter_shard_step(acc:int, i:int, b:int) -> int =
  let sym_id = sw_get64(b, 262144 + (i << 6) + 16) in
  let sh = swarm_shard_id(sym_id) in
  let pos = sw_get64(b, 20480 + (sh << 3)) in
  let _w = sw_put64(b, 524288 + (pos << 3), i) in
  let _u = sw_put64(b, 20480 + (sh << 3), pos + 1) in
  acc + ((_w + _u) & 0);

/// Compares two commit intent records for canonical shard ordering.
effect(mmap) fn sw_idx_lt(b:int, idx_a:int, idx_b:int) -> int =
  let oa = 262144 + (idx_a << 6) in
  let ob = 262144 + (idx_b << 6) in
  swarm_key_lt(
    sw_get64(b, oa + 16), sw_get64(b, oa + 32), sw_get64(b, oa + 8),
    sw_get64(b, ob + 16), sw_get64(b, ob + 32), sw_get64(b, ob + 8)
  );

/// Performs one sift-down step for in-bucket sorting.
effect(mmap) fn sw_sift_step(pos:int, i:int, b:int) -> int =
  let lo = sw_get64(b, 136) in
  pos <= lo ? pos :
  (let cur = sw_get64(b, 524288 + (pos << 3)) in
   let prv = sw_get64(b, 524288 + ((pos - 1) << 3)) in
   sw_idx_lt(b, cur, prv) == 1 ?
     (let _0 = sw_put64(b, 524288 + (pos << 3), prv) in
      let _1 = sw_put64(b, 524288 + ((pos - 1) << 3), cur) in
      (pos - 1) + ((_0 + _1) & 0)) :
     pos);

/// Sorts one intent bucket into deterministic commit order.
effect(mmap) fn sw_sort_bucket_inner(acc:int, j:int, b:int) -> int =
  let lo = sw_get64(b, 136) in
  let _s = iterate(sw_sift_step, j + 1, lo + j, b) in
  acc + (_s & 0);

/// Sorts intent buckets across all shards recursively.
effect(mmap) fn sw_sort_shard_step(acc:int, sh:int, b:int) -> int =
  let cnt = sw_get64(b, 16384 + (sh << 3)) in
  cnt <= 1 ? acc :
  (let lo = sw_get64(b, 18432 + (sh << 3)) in
   let _l = sw_put64(b, 136, lo) in
   iterate(sw_sort_bucket_inner, cnt, acc + (_l & 0), b));

/// Increments a symbol slot counter in the epoch table.
effect(mmap) fn sw_inc_slot(b:int, off:int) -> int =
  sw_put64(b, off, sw_get64(b, off) + 1);

/// Records a rejected commit intent and increments conflict stats.
effect(mmap) fn sw_record_reject(b:int, rc:int) -> int =
  let _r = sw_inc_slot(b, 64) in
  let _d = rc == 601 ? sw_inc_slot(b, 72) :
           rc == 602 ? sw_inc_slot(b, 80) :
           rc == 603 ? sw_inc_slot(b, 88) :
           rc == 604 ? sw_inc_slot(b, 96) :
           sw_inc_slot(b, 104) in
  (_r + _d) & 0;

/// Applies a single sorted commit intent or rejects on conflict.
effect(mmap) fn sw_apply_one(b:int, idx:int) -> int =
  let off = 262144 + (idx << 6) in
  let magic = sw_get64(b, off) in
  let agent = sw_get64(b, off + 8) in
  let sym_id = sw_get64(b, off + 16) in
  let base_h = sw_get64(b, off + 24) in
  let new_h = sw_get64(b, off + 32) in
  let law_p = sw_get64(b, off + 40) in
  let eff_m = sw_get64(b, off + 48) in
  let csum = sw_get64(b, off + 56) in
  let exp_csum = swarm_intent_checksum(agent, sym_id, base_h, new_h, law_p, eff_m) in
  let vrc = swarm_validate_intent(magic, new_h, law_p, eff_m, sw_get64(b, 8), csum == exp_csum ? 1 : 0) in
  vrc != 0 ? sw_record_reject(b, vrc) :
  (let cur_h = sw_get64(b, 65536 + (sym_id << 3)) in
   let dec = swarm_occ_decide(cur_h, base_h, new_h) in
   dec == 1 ?
     (let _s = sw_put64(b, 65536 + (sym_id << 3), new_h) in
      let sh = swarm_shard_id(sym_id) in
      let sr = sw_get64(b, 256 + (sh << 3)) in
      let _f = sw_put64(b, 256 + (sh << 3), swarm_shard_fold(sr, sym_id, new_h, law_p)) in
      let _c = sw_inc_slot(b, 40) in
      (_s + _f + _c) & 0) :
   dec == 2 ? sw_inc_slot(b, 48) :
   sw_inc_slot(b, 56));

/// Sweeps all sorted intents across shards for the current epoch.
effect(mmap) fn sw_sweep_step(acc:int, pos:int, b:int) -> int =
  let idx = sw_get64(b, 524288 + (pos << 3)) in
  let _a = sw_apply_one(b, idx) in
  acc + (_a & 0);

/// Folds committed intent states into the epoch digest.
effect(mmap) fn sw_fold_epoch_step(root:int, sh:int, b:int) -> int =
  let sr = sw_get64(b, 256 + (sh << 3)) in
  sr == 0 ? root : swarm_epoch_fold(root, sw_get64(b, 16), sh, sr);

/// Executes count, prefix, scatter, sort, apply, and fold for one epoch.
effect(mmap) fn sw_run_epoch(b:int) -> int =
  let n = sw_get64(b, 0) in
  let _1 = iterate(sw_count_shard_step, n, 0, b) in
  let _2 = iterate(sw_prefix_shard_step, 256, _1 & 0, b) in
  let _3 = iterate(sw_scatter_shard_step, n, _2 & 0, b) in
  let _4 = iterate(sw_sort_shard_step, 256, _3 & 0, b) in
  let _5 = iterate(sw_sweep_step, n, _4 & 0, b) in
  let er = iterate(sw_fold_epoch_step, 256, sw_get64(b, 24) + (_5 & 0), b) in
  let _6 = sw_put64(b, 32, er) in
  er + (_6 & 0);

/// Populates one synthetic commit intent for testing or benchmarking.
effect(mmap) fn sw_fill_one(b:int, logical:int, slot:int) -> int =
  let m = swarm_magic() in
  logical < 1000 ?
    (let agent = 1000 + logical in
     let sym = logical in
     let base_h = 10000 + sym in
     let new_h = 50000 + sym in
     let law_p = 77000 + sym in
     let eff_m = 3 in
     let cs = swarm_intent_checksum(agent, sym, base_h, new_h, law_p, eff_m) in
     let _1 = sw_set_intent_part1(b, slot, m, agent, sym, base_h) in
     let _2 = sw_set_intent_part2(b, slot, new_h, law_p, eff_m, cs) in
     (_1 + _2) & 0) :
  logical < 1010 ?
    (let k = logical - 1000 in
     let agent = 2000 + k in
     let sym = 1005 in
     let base_h = 10000 + sym in
     let new_h = 80000 + k in
     let law_p = 99000 + k in
     let eff_m = 1 in
     let cs = swarm_intent_checksum(agent, sym, base_h, new_h, law_p, eff_m) in
     let _1 = sw_set_intent_part1(b, slot, m, agent, sym, base_h) in
     let _2 = sw_set_intent_part2(b, slot, new_h, law_p, eff_m, cs) in
     (_1 + _2) & 0) :
  logical < 1016 ?
    (let k = logical - 1010 in
     let agent = 3000 + k in
     let sym = k in
     let base_h = 10000 + sym in
     let new_h = 50000 + sym in
     let law_p = 77000 + sym in
     let eff_m = 3 in
     let cs = swarm_intent_checksum(agent, sym, base_h, new_h, law_p, eff_m) in
     let _1 = sw_set_intent_part1(b, slot, m, agent, sym, base_h) in
     let _2 = sw_set_intent_part2(b, slot, new_h, law_p, eff_m, cs) in
     (_1 + _2) & 0) :
    (let k = logical - 1016 in
     let agent = 4000 + k in
     let sym = 1050 + k in
     let base_h = 10000 + sym in
     let bad_m = k < 2 ? 12345 : m in
     let bad_new = k == 4 ? 0 : 60000 + k in
     let bad_law = k == 5 ? 0 : 88000 + k in
     let bad_eff = k >= 6 ? 256 : 1 in
     let cs = swarm_intent_checksum(agent, sym, base_h, bad_new, bad_law, bad_eff) in
     let bad_cs = (k == 2 || k == 3) ? cs + 1 : cs in
     let _1 = sw_set_intent_part1(b, slot, bad_m, agent, sym, base_h) in
     let _2 = sw_set_intent_part2(b, slot, bad_new, bad_law, bad_eff, bad_cs) in
     (_1 + _2) & 0);

/// Populates synthetic commit intents in forward order.
effect(mmap) fn sw_fill_fwd_step(acc:int, i:int, b:int) -> int =
  let _w = sw_fill_one(b, i, i) in acc + (_w & 0);

/// Populates synthetic commit intents in reverse order.
effect(mmap) fn sw_fill_rev_step(acc:int, i:int, b:int) -> int =
  let _w = sw_fill_one(b, i, 1023 - i) in acc + (_w & 0);

/// Runs deterministic ordering and conflict-handling self-tests.
effect(mmap, write, clock_gettime) fn sw_run_selftest(b:int) -> int =
  let _p = sw_put64(b, 24, 911382323) in
  let _r1 = sw_reset_epoch(b + (_p & 0), 1024, 1, 15) in
  let _f1 = iterate(sw_fill_fwd_step, 1024, _r1 & 0, b) in
  let t0 = sw_now_us(b + (_f1 & 0)) in
  let er1 = sw_run_epoch(b + (t0 & 0)) in
  let t1 = sw_now_us(b + (er1 & 0)) in
  let c1 = sw_get64(b, 40) in
  let id1 = sw_get64(b, 48) in
  let cf1 = sw_get64(b, 56) in
  let rj1 = sw_get64(b, 64) in
  let rm1 = sw_get64(b, 72) in
  let rc1 = sw_get64(b, 80) in
  let rz1 = sw_get64(b, 88) in
  let rl1 = sw_get64(b, 96) in
  let re1 = sw_get64(b, 104) in
  let _r2 = sw_reset_epoch(b + ((c1 + id1 + cf1 + rj1) & 0), 1024, 1, 15) in
  let _f2 = iterate(sw_fill_rev_step, 1024, _r2 & 0, b) in
  let er2 = sw_run_epoch(b + (_f2 & 0)) in
  let ok = (c1 == 1001 && id1 == 6 && cf1 == 9 && rj1 == 8 &&
            rm1 == 2 && rc1 == 2 && rz1 == 1 && rl1 == 1 && re1 == 2 &&
            er1 == er2 && er1 != 0) ? 1 : 0 in
  let _o1 = ok == 1 ? sys_write(1, "PASS swarm_1024 committed=", 26) : sys_write(1, "FAIL swarm_1024 committed=", 26) in
  let _o2 = sw_write_u64(b + (_o1 & 0), c1) in
  let _o3 = sys_write(1, " idemp=", 7 + (_o2 & 0)) in
  let _o4 = sw_write_u64(b + (_o3 & 0), id1) in
  let _o5 = sys_write(1, " conflict=", 10 + (_o4 & 0)) in
  let _o6 = sw_write_u64(b + (_o5 & 0), cf1) in
  let _o7 = sys_write(1, " rejected=", 10 + (_o6 & 0)) in
  let _o8 = sw_write_u64(b + (_o7 & 0), rj1) in
  let _o9 = sys_write(1, " root=", 6 + (_o8 & 0)) in
  let _oa = sw_write_u64(b + (_o9 & 0), er1) in
  let _ob = sys_write(1, " order_indep=", 13 + (_oa & 0)) in
  let _oc = sw_write_u64(b + (_ob & 0), er1 == er2 ? 1 : 0) in
  let _od = sys_write(1, " us=", 4 + (_oc & 0)) in
  let _oe = sw_write_u64(b + (_od & 0), t1 >= t0 ? t1 - t0 : 0) in
  let _of = sys_write(1, "\n", 1 + (_oe & 0)) in
  (ok == 1 ? 0 : 1) + (_of & 0);

/// Executes one benchmark iteration of swarm commit epoch processing.
effect(mmap) fn sw_bench_step(acc:int, i:int, b:int) -> int =
  let _r = sw_reset_epoch(b + (acc & 0), 1024, i + 1, 15) in
  let _f = iterate(sw_fill_fwd_step, 1024, _r & 0, b) in
  let er = sw_run_epoch(b + (_f & 0)) in
  acc ^ er;

/// Runs the swarm commit throughput benchmark and emits summary metrics.
effect(mmap, write, clock_gettime) fn sw_run_bench(b:int) -> int =
  let _p = sw_put64(b, 24, 911382323) in
  let t0 = sw_now_us(b + (_p & 0)) in
  let h = iterate(sw_bench_step, 100, t0 & 0, b) in
  let t1 = sw_now_us(b + (h & 0)) in
  let dt = t1 > t0 ? t1 - t0 : 1 in
  let ops = (102400 * 1000000) / dt in
  let _o1 = sys_write(1, "BENCH epochs=100 agents_per_epoch=1024 total_intents=102400 elapsed_us=", 71) in
  let _o2 = sw_write_u64(b + (_o1 & 0), dt) in
  let _o3 = sys_write(1, " intents_per_sec=", 17 + (_o2 & 0)) in
  let _o4 = sw_write_u64(b + (_o3 & 0), ops) in
  let _o5 = sys_write(1, " fold=", 6 + (_o4 & 0)) in
  let _o6 = sw_write_u64(b + (_o5 & 0), swarm_norm31(h)) in
  let _o7 = sys_write(1, "\n", 1 + (_o6 & 0)) in
  _o7 & 0;

/// Entry point for the swarm commit coordinator tool.
effect(mmap, write, clock_gettime, exit_group) fn main() -> int =
  let b = sys_mmap_rw(4194304) in
  let argc = cli_argc() in
  let is_bench = argc >= 2 ? (cli_argv_byte(1, 2) == 98 ? 1 : 0) : 0 in
  let rc = is_bench == 1 ? sw_run_bench(b) : sw_run_selftest(b) in
  sys_exit(rc);
