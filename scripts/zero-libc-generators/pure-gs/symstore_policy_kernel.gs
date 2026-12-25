// Pure-GS Symbol-Store CAS & GC Safety Policy Contract (C-FREEZE: zero C).
// Non-recursive mirror of core invariants across tools/gs-symbol-store/*.c
// (gs_symstore_cas.c & symbol_store_core.c).
//
// Input buffer (ints, len=6):
//   buf[0] = obj_size_bytes (must be > 0 and <= 67108864 [64 MiB])
//   buf[1] = ref_count (must be >= 0; GC delete requires ref_count == 0)
//   buf[2] = snap_gen_prev (previous monotonic snapshot generation >= 0)
//   buf[3] = snap_gen_next (next snapshot generation; must be > snap_gen_prev)
//   buf[4] = durability_flags (bit 0=fsync_tmp, bit 1=atomic_rename, bit 2=fsync_dir)
//   buf[5] = op_mode (0=put_cas, 1=gc_delete)
//
// Output (buf[0] packed i32, also reflected in buf[1..2]):
//   bit 0       = ok (1=allow, 0=deny)
//   bit 1       = exit_code (0=allow, 1=deny)
//   bits [13:8] = err_mask (1=bad_size, 2=bad_refcount, 4=gc_live_ref, 8=snap_non_mono, 16=durability_incomplete, 32=bad_mode)

fn symstore_policy_kernel(buf: ints) -> ints =
  let sz = ints_get(buf, 0, 0) in
  let rc = ints_get(buf, 1, 0) in
  let sp = ints_get(buf, 2, 0) in
  let sn = ints_get(buf, 3, 0) in
  let df = ints_get(buf, 4, 0) in
  let op = ints_get(buf, 5, 0) in
  let bad_sz = (sz <= 0) ? 1 : ((sz > 67108864) ? 1 : 0) in
  let m0 = (op == 0) ? bad_sz : 0 in
  let m1 = (rc < 0) ? 2 : 0 in
  let m2 = (op == 1) ? ((rc != 0) ? 4 : 0) : 0 in
  let bad_sn = (sp < 0) ? 8 : ((sn <= sp) ? 8 : 0) in
  let m3 = bad_sn in
  let m4 = (op == 0) ? (((df & 7) != 7) ? 16 : 0) : 0 in
  let m5 = (op == 0) ? 0 : ((op == 1) ? 0 : 32) in
  let mask = m0 | m1 | m2 | m3 | m4 | m5 in
  let ok = (mask == 0) ? 1 : 0 in
  let ec = (mask == 0) ? 0 : 1 in
  let packed = ok | (ec * 2) | (mask * 256) in
  ints_set(ints_set(ints_set(buf, 0, packed), 1, ec), 2, mask);
