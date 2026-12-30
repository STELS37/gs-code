// tools/gs-swarm-commit/gs_incremental_sync.gs
// Pure-GS zero-libc incremental passport/symbol sync verifier.
// Tracks touched module records in a single mmap arena (64 B/slot), skips clean
// entries, detects byte/hash drift (rc=1), and fails closed on schema triggers (rc=2).
// Constraints: fn params <= 6, iterate() nargs <= 6, zero recursion, zero heap/brk.

/// Read 64-bit integer field at byte offset o inside arena b.
effect(mmap) fn gis_get64(b: int, o: int) -> int =
  buf_u64(b, o);

/// Write 64-bit integer field at byte offset o inside arena b.
effect(mmap) fn gis_set64(b: int, o: int, v: int) -> int =
  buf_set_u64(b, o, v);

/// Zero one 64-byte touched-module slot during arena initialization.
effect(mmap) fn gis_zero_step(acc: int, i: int, b: int) -> int =
  let o = i * 64 in
  let w = gis_set64(b, o, 0) + gis_set64(b, o + 8, 0) + gis_set64(b, o + 16, 0) + gis_set64(b, o + 24, 0) +
          gis_set64(b, o + 32, 0) + gis_set64(b, o + 40, 0) + gis_set64(b, o + 48, 0) + gis_set64(b, o + 56, 0) in
  acc + (w & 0);

/// Populate primary metadata fields for one touched-module record slot.
effect(mmap) fn gis_set_p1(b: int, idx: int, path_id: int, src_bytes: int, src_hash: int) -> int =
  let o = idx * 64 in
  gis_set64(b, o, path_id) + gis_set64(b, o + 8, src_bytes) + gis_set64(b, o + 16, src_hash);

/// Populate expected passport and control flags for one touched-module record slot.
effect(mmap) fn gis_set_p2(b: int, idx: int, exp_bytes: int, exp_hash: int, flags: int) -> int =
  let o = idx * 64 in
  gis_set64(b, o + 24, exp_bytes) + gis_set64(b, o + 32, exp_hash) + gis_set64(b, o + 40, flags);

/// Verify one slot: return 0 if clean/untouched, 1 if drifted, 2 if schema trigger.
effect(mmap) fn gis_check_slot(b: int, idx: int) -> int =
  let o = idx * 64 in
  let flags = gis_get64(b, o + 40) in
  let touched = flags & 1 in
  let trigger = flags & 2 in
  touched == 0 ? 0 : (
    trigger != 0 ? 2 : (
      (gis_get64(b, o + 8) == gis_get64(b, o + 24) && gis_get64(b, o + 16) == gis_get64(b, o + 32)) ? 0 : 1
    )
  );

/// Fold worst status code across all slots (schema trigger 2 > drift 1 > clean 0).
effect(mmap) fn gis_scan_step(acc: int, i: int, b: int) -> int =
  let rc = gis_check_slot(b, i) in
  rc > acc ? rc : acc;

/// Count slots that remain marked dirty/active after reset verification.
effect(mmap) fn gis_count_touched_step(acc: int, i: int, b: int) -> int =
  acc + (gis_get64(b, i * 64 + 40) & 1);

/// Seed one clean touched module record into slot i.
effect(mmap) fn gis_seed_clean_step(acc: int, i: int, b: int) -> int =
  let h = 10000 + i * 37 in
  let s = 2000 + i * 11 in
  let w = gis_set_p1(b, i, 100 + i, s, h) + gis_set_p2(b, i, s, h, 1) in
  acc + (w & 0);

/// Run pure-GS incremental sync selftest: 15 clean + drift detect + schema trigger fallback.
effect(mmap, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(8192) in
  let z0 = iterate(gis_zero_step, 16, 0, mem) in
  let sc = iterate(gis_seed_clean_step, 15, 0, mem + (z0 & 0)) in
  let ok_clean = iterate(gis_scan_step, 16, 0, mem + (sc & 0)) == 0 ? 0 : 10 in
  let d1 = gis_set_p1(mem, 15, 500, 999, 77777) + gis_set_p2(mem, 15, 998, 77777, 1) in
  let ok_drift = iterate(gis_scan_step, 16, 0, mem + (d1 & 0)) == 1 ? 0 : 11 in
  let d2 = gis_set_p2(mem, 15, 999, 77777, 3) in
  let ok_trig = iterate(gis_scan_step, 16, 0, mem + (d2 & 0)) == 2 ? 0 : 12 in
  let z1 = iterate(gis_zero_step, 16, 0, mem) in
  let ok_left = iterate(gis_count_touched_step, 16, 0, mem + (z1 & 0)) == 0 ? 0 : 13 in
  let rc = ok_clean != 0 ? ok_clean : (ok_drift != 0 ? ok_drift : (ok_trig != 0 ? ok_trig : ok_left)) in
  sys_exit(rc);
