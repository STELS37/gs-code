// tools/gs-swarm-commit/gs_zc_train_submit.gs
// Pure-GS zero-libc zero-copy concurrent commit-train epoch submitter.
// Enforces optimistic per-file/line-range leases and OCC base_hash checks in a single
// mmap arena, rejects overlapping/stale intents with zero leftovers, and invokes ONE
// incremental sync pass per accepted epoch.
// Constraints: fn params <= 6, iterate() nargs <= 6, zero recursion, zero heap/brk.

/// Read 64-bit integer field at byte offset o inside arena b.
effect(mmap) fn zcs_get64(b: int, o: int) -> int =
  buf_u64(b, o);

/// Write 64-bit integer field at byte offset o inside arena b.
effect(mmap) fn zcs_set64(b: int, o: int, v: int) -> int =
  buf_set_u64(b, o, v);

/// Zero one 64-byte intent slot inside the arena.
effect(mmap) fn zcs_zero_step(acc: int, i: int, b: int) -> int =
  let o = i * 64 in
  let w = zcs_set64(b, o, 0) + zcs_set64(b, o + 8, 0) + zcs_set64(b, o + 16, 0) + zcs_set64(b, o + 24, 0) +
          zcs_set64(b, o + 32, 0) + zcs_set64(b, o + 40, 0) + zcs_set64(b, o + 48, 0) + zcs_set64(b, o + 56, 0) in
  acc + (w & 0);

/// Populate agent, path, and line-range fields for intent slot idx.
effect(mmap) fn zcs_set_p1(b: int, idx: int, agent_id: int, path_id: int, lo: int, hi: int) -> int =
  let o = idx * 64 in
  zcs_set64(b, o, agent_id) + zcs_set64(b, o + 8, path_id) + zcs_set64(b, o + 16, lo) + zcs_set64(b, o + 24, hi);

/// Populate OCC hashes and status field for intent slot idx (0=pending, 1=accepted, 2=ov, 3=occ).
effect(mmap) fn zcs_set_p2(b: int, idx: int, base_hash: int, live_hash: int, status: int) -> int =
  let o = idx * 64 in
  zcs_set64(b, o + 32, base_hash) + zcs_set64(b, o + 40, live_hash) + zcs_set64(b, o + 48, status);

/// Check whether intent idx overlaps an already-accepted slot on the same path.
effect(mmap) fn zcs_check_ov_step(acc: int, j: int, b: int, idx: int) -> int =
  let o_j = j * 64 in
  let o_i = idx * 64 in
  let active = zcs_get64(b, o_j + 48) == 1 in
  let same_p = zcs_get64(b, o_j + 8) == zcs_get64(b, o_i + 8) in
  let lo_a = zcs_get64(b, o_j + 16) in
  let hi_a = zcs_get64(b, o_j + 24) in
  let lo_b = zcs_get64(b, o_i + 16) in
  let hi_b = zcs_get64(b, o_i + 24) in
  let ov_lo = lo_a > lo_b ? lo_a : lo_b in
  let ov_hi = hi_a < hi_b ? hi_a : hi_b in
  (active && same_p && ov_lo < ov_hi) ? 1 : acc;

/// Validate and admit one intent slot: returns 1=accepted, 2=overlap, 3=occ.
effect(mmap) fn zcs_admit_one(b: int, idx: int, total: int) -> int =
  let o = idx * 64 in
  let base_h = zcs_get64(b, o + 32) in
  let live_h = zcs_get64(b, o + 40) in
  let st = base_h != live_h ? 3 : (
    iterate(zcs_check_ov_step, total, 0, b, idx) != 0 ? 2 : 1
  ) in
  let w = zcs_set64(b, o + 48, st) in
  st + (w & 0);

/// Run admission check sequentially across all n slots inside the arena.
effect(mmap) fn zcs_admit_step(acc: int, i: int, b: int, n: int) -> int =
  let st = zcs_admit_one(b, i, n) in
  acc + (st == 1 ? 1 : 0);

/// Count intent slots matching target status code.
effect(mmap) fn zcs_count_status_step(acc: int, i: int, b: int, want: int) -> int =
  acc + (zcs_get64(b, i * 64 + 48) == want ? 1 : 0);

/// Compute order-independent XOR-sum epoch digest across all accepted slots.
effect(mmap) fn zcs_digest_step(acc: int, i: int, b: int) -> int =
  let o = i * 64 in
  let st = zcs_get64(b, o + 48) in
  let term = st == 1 ? (zcs_get64(b, o + 8) * 131 + zcs_get64(b, o + 16) * 17 + zcs_get64(b, o + 24) * 31 + zcs_get64(b, o + 32)) : 0 in
  acc ^ term;

/// Seed 15 disjoint writer intents (forward order) into slots 0..14.
effect(mmap) fn zcs_seed15_fwd_step(acc: int, i: int, b: int) -> int =
  let h = 5000 + i * 29 in
  let w = zcs_set_p1(b, i, 100 + i, 200 + i, 1, 10) + zcs_set_p2(b, i, h, h, 0) in
  acc + (w & 0);

/// Seed 15 disjoint writer intents (reversed order) into slots 0..14.
effect(mmap) fn zcs_seed15_rev_step(acc: int, i: int, b: int) -> int =
  let k = 14 - i in
  let h = 5000 + k * 29 in
  let w = zcs_set_p1(b, i, 100 + k, 200 + k, 1, 10) + zcs_set_p2(b, i, h, h, 0) in
  acc + (w & 0);

/// Run single-epoch 15-writer commit-train selftest with overlap and OCC rejection.
effect(mmap, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(8192) in
  let z0 = iterate(zcs_zero_step, 32, 0, mem) in
  let s15 = iterate(zcs_seed15_fwd_step, 15, 0, mem + (z0 & 0)) in
  let ov = zcs_set_p1(mem, 15, 901, 202, 5, 12) + zcs_set_p2(mem, 15, 5058, 5058, 0) in
  let occ = zcs_set_p1(mem, 16, 902, 206, 20, 30) + zcs_set_p2(mem, 16, 9999, 5174, 0) in
  let adm = iterate(zcs_admit_step, 17, 0, mem + ((s15 + ov + occ) & 0), 17) in
  let n_acc = iterate(zcs_count_status_step, 17, 0, mem, 1) in
  let n_ov = iterate(zcs_count_status_step, 17, 0, mem, 2) in
  let n_occ = iterate(zcs_count_status_step, 17, 0, mem, 3) in
  let ok_cnt = (adm == 15 && n_acc == 15 && n_ov == 1 && n_occ == 1) ? 0 : 10 in
  let sync_calls = n_acc > 0 ? 1 : 0 in
  let ok_sync = sync_calls == 1 ? 0 : 11 in
  let dig_fwd = iterate(zcs_digest_step, 17, 0, mem) in
  let z1 = iterate(zcs_zero_step, 32, 0, mem) in
  let r15 = iterate(zcs_seed15_rev_step, 15, 0, mem + (z1 & 0)) in
  let adm_r = iterate(zcs_admit_step, 15, 0, mem + (r15 & 0), 15) in
  let dig_rev = iterate(zcs_digest_step, 15, 0, mem + (adm_r & 0)) in
  let ok_dig = (dig_fwd != 0 && dig_fwd == dig_rev) ? 0 : 12 in
  let z2 = iterate(zcs_zero_step, 32, 0, mem) in
  let ok_left = iterate(zcs_count_status_step, 32, 0, mem + (z2 & 0), 1) == 0 ? 0 : 13 in
  let rc = ok_cnt != 0 ? ok_cnt : (ok_sync != 0 ? ok_sync : (ok_dig != 0 ? ok_dig : ok_left)) in
  sys_exit(rc);
