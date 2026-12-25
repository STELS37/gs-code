import std/frame-envelope
// stateful_service_kernel.gs — P4 Stateful Zero-Libc Capability Service Kernel
// Composes `std/frame-envelope` + `std/frame-abi` across 5 zero-copy regions:
//   --regions 5 --scalars 0 --geo 64,16,32,16,64,0,0,0 --region-result
//
// Regions:
//   r0 = out   (cap 64, RW): [0..3]=resp_hdr, [4..15]=resp_payload, [16..63]=next_state[0..47]
//   r1 = hdr   (cap 16, RO): standard Frame Envelope v1 header
//   r2 = req   (cap 32, RO): request words ([0]=key/item, [1]=val)
//   r3 = auth  (cap 16, RO): standard Frame Envelope v1 auth
//   r4 = state (cap 64, RO): persisted state[0..47] loaded from WAL/state file
//
// Persistent state layout (48 i32 words, stored at state[0..47] and emitted at out[16..63]):
//   [0]=state_magic (11966431), [1]=seq, [2]=kv_count,
//   [3]=q_head, [4]=q_tail, [5]=q_count, [6]=state_csum, [7]=reserved,
//   [8..23]=8 KV pairs (key, val; key > 0), [24..39]=16-slot ring queue, [40..47]=reserved
//
// Opcodes:
//   1 = KV_PUT (cap=2): req[0]=key (>0), req[1]=val -> payload: [prev_val, seq, kv_count]
//   2 = KV_GET (cap=1): req[0]=key (>0) -> payload: [found, val, seq, kv_count]
//   3 = KV_DEL (cap=2): req[0]=key (>0) -> payload: [deleted, seq, kv_count]
//   4 = Q_ENQ  (cap=4): req[0]=item -> payload: [q_count, q_tail, seq]
//   5 = Q_DEQ  (cap=4): -> payload: [item, q_count, q_head, seq]
//   6 = STATS  (cap=1): -> payload: [seq, kv_count, q_count, state_csum]
//
// Status codes:
//   0 = OK, 1..7 = std/frame-envelope fail-closed errors,
//   8 = ERR_STATE_CORRUPT, 9 = ERR_Q_FULL, 10 = ERR_Q_EMPTY,
//   11 = ERR_KV_FULL, 12 = ERR_BAD_KEY

fn svc_state_magic() -> int = 11966431;
fn svc_fresh_csum() -> int = 73 + 11966431 * 3;
fn svc_err_corrupt() -> int = 8;
fn svc_err_q_full() -> int = 9;
fn svc_err_q_empty() -> int = 10;
fn svc_err_kv_full() -> int = 11;
fn svc_err_bad_key() -> int = 12;

fn svc_state_csum(st: ints) -> int =
  73
  + fabi_slice_weighted(st, 0, 6) + 2 * fabi_slice_sum(st, 0, 6)
  + fabi_slice_weighted(st, 8, 40) + 2 * fabi_slice_sum(st, 8, 40);

fn svc_state_is_fresh(st: ints) -> int =
  ints_get(st, 0, 0) == 0 && ints_get(st, 1, 0) == 0 && ints_get(st, 6, 0) == 0 ? 1 : 0;

fn svc_base_csum(st: ints) -> int =
  svc_state_is_fresh(st) == 1 ? svc_fresh_csum() : ints_get(st, 6, 0);

fn svc_state_valid(st: ints) -> int =
  svc_state_is_fresh(st) == 1 ? 1 :
  (ints_get(st, 0, 0) != svc_state_magic() ? 0 :
  (ints_get(st, 6, 0) != svc_state_csum(st) ? 0 :
  (ints_get(st, 2, 0) < 0 || ints_get(st, 2, 0) > 8 ? 0 :
  (ints_get(st, 5, 0) < 0 || ints_get(st, 5, 0) > 16 ? 0 : 1))));

fn svc_copy8(out: ints, st: ints, base: int) -> ints =
  let o1 = ints_set(out, 16 + base, ints_get(st, base, 0)) in
  let o2 = ints_set(o1, 17 + base, ints_get(st, base + 1, 0)) in
  let o3 = ints_set(o2, 18 + base, ints_get(st, base + 2, 0)) in
  let o4 = ints_set(o3, 19 + base, ints_get(st, base + 3, 0)) in
  let o5 = ints_set(o4, 20 + base, ints_get(st, base + 4, 0)) in
  let o6 = ints_set(o5, 21 + base, ints_get(st, base + 5, 0)) in
  let o7 = ints_set(o6, 22 + base, ints_get(st, base + 6, 0)) in
  ints_set(o7, 23 + base, ints_get(st, base + 7, 0));

fn svc_copy_state_to_out(out: ints, st: ints) -> ints =
  let o1 = svc_copy8(out, st, 0) in
  let o2 = svc_copy8(o1, st, 8) in
  let o3 = svc_copy8(o2, st, 16) in
  let o4 = svc_copy8(o3, st, 24) in
  let o5 = svc_copy8(o4, st, 32) in
  svc_copy8(o5, st, 40);

fn svc_init_out_state(out: ints, st: ints) -> ints =
  let o1 = svc_copy_state_to_out(out, st) in
  let o2 = ints_set(o1, 16, svc_state_magic()) in
  ints_set(o2, 22, svc_base_csum(st));

fn svc_kv_find(st: ints, key: int, idx: int) -> int =
  ints_get(st, 8, 0) == key ? 0 :
  (ints_get(st, 10, 0) == key ? 1 :
  (ints_get(st, 12, 0) == key ? 2 :
  (ints_get(st, 14, 0) == key ? 3 :
  (ints_get(st, 16, 0) == key ? 4 :
  (ints_get(st, 18, 0) == key ? 5 :
  (ints_get(st, 20, 0) == key ? 6 :
  (ints_get(st, 22, 0) == key ? 7 : 0 - 1)))))));

fn svc_kv_find_free(st: ints, idx: int) -> int =
  ints_get(st, 8, 0) == 0 ? 0 :
  (ints_get(st, 10, 0) == 0 ? 1 :
  (ints_get(st, 12, 0) == 0 ? 2 :
  (ints_get(st, 14, 0) == 0 ? 3 :
  (ints_get(st, 16, 0) == 0 ? 4 :
  (ints_get(st, 18, 0) == 0 ? 5 :
  (ints_get(st, 20, 0) == 0 ? 6 :
  (ints_get(st, 22, 0) == 0 ? 7 : 0 - 1)))))));

fn svc_req_cap_for_op(op: int) -> int =
  op == 1 || op == 3 ? 2 :
  (op == 4 || op == 5 ? 4 : 1);

fn svc_err_out(out: ints, st: ints, status: int) -> ints =
  let o1 = fenv_write_header(out, status, 0, status) in
  svc_copy_state_to_out(o1, st);

fn svc_ok3(out: ints, w0: int, w1: int, w2: int) -> ints =
  let csum = w0 * 3 + w1 * 4 + w2 * 5 in
  let o1 = fenv_write_header(out, 0, 3, csum) in
  let o2 = ints_set(o1, 4, w0) in
  let o3 = ints_set(o2, 5, w1) in
  ints_set(o3, 6, w2);

fn svc_ok4(out: ints, w0: int, w1: int, w2: int, w3: int) -> ints =
  let csum = w0 * 3 + w1 * 4 + w2 * 5 + w3 * 6 in
  let o1 = fenv_write_header(out, 0, 4, csum) in
  let o2 = ints_set(o1, 4, w0) in
  let o3 = ints_set(o2, 5, w1) in
  let o4 = ints_set(o3, 6, w2) in
  ints_set(o4, 7, w3);

fn svc_handle_kv_put_slot(out: ints, st: ints, key: int, val: int, existing: int, slot: int) -> ints =
  let old_k = existing >= 0 ? key : 0 in
  let prev = existing >= 0 ? ints_get(st, 8 + slot * 2 + 1, 0) : 0 in
  let old_kvc = ints_get(st, 2, 0) in
  let kvc = existing >= 0 ? old_kvc : old_kvc + 1 in
  let old_seq = ints_get(st, 1, 0) in
  let nseq = old_seq + 1 in
  let kw = slot * 2 + 3 in
  let vw = slot * 2 + 4 in
  let ncsum = svc_base_csum(st) + (nseq - old_seq) * 4 + (kvc - old_kvc) * 5 + (key - old_k) * kw + (val - prev) * vw in
  let o0 = svc_init_out_state(out, st) in
  let o1 = ints_set(o0, 16 + 8 + slot * 2, key) in
  let o2 = ints_set(o1, 16 + 8 + slot * 2 + 1, val) in
  let o3 = ints_set(o2, 16 + 2, kvc) in
  let o4 = ints_set(o3, 16 + 1, nseq) in
  let o5 = ints_set(o4, 22, ncsum) in
  svc_ok3(o5, prev, nseq, kvc);

fn svc_handle_kv_put_valid(out: ints, st: ints, key: int, val: int) -> ints =
  let existing = svc_kv_find(st, key, 0) in
  let slot = existing >= 0 ? existing : svc_kv_find_free(st, 0) in
  slot < 0 ? svc_err_out(out, st, svc_err_kv_full()) :
  svc_handle_kv_put_slot(out, st, key, val, existing, slot);

fn svc_handle_kv_put(out: ints, st: ints, key: int, val: int) -> ints =
  key <= 0 ? svc_err_out(out, st, svc_err_bad_key()) :
  svc_handle_kv_put_valid(out, st, key, val);

fn svc_handle_kv_get_valid(out: ints, st: ints, key: int) -> ints =
  let slot = svc_kv_find(st, key, 0) in
  let found = slot >= 0 ? 1 : 0 in
  let val = slot >= 0 ? ints_get(st, 8 + slot * 2 + 1, 0) : 0 in
  let seq = ints_get(st, 1, 0) in
  let kvc = ints_get(st, 2, 0) in
  let o0 = svc_init_out_state(out, st) in
  svc_ok4(o0, found, val, seq, kvc);

fn svc_handle_kv_get(out: ints, st: ints, key: int) -> ints =
  key <= 0 ? svc_err_out(out, st, svc_err_bad_key()) :
  svc_handle_kv_get_valid(out, st, key);

fn svc_handle_kv_del_slot(out: ints, st: ints, slot: int) -> ints =
  let old_k = ints_get(st, 8 + slot * 2, 0) in
  let old_v = ints_get(st, 8 + slot * 2 + 1, 0) in
  let old_kvc = ints_get(st, 2, 0) in
  let kvc = old_kvc - 1 in
  let old_seq = ints_get(st, 1, 0) in
  let nseq = old_seq + 1 in
  let kw = slot * 2 + 3 in
  let vw = slot * 2 + 4 in
  let ncsum = svc_base_csum(st) + (nseq - old_seq) * 4 + (kvc - old_kvc) * 5 - old_k * kw - old_v * vw in
  let o0 = svc_init_out_state(out, st) in
  let o1 = ints_set(o0, 16 + 8 + slot * 2, 0) in
  let o2 = ints_set(o1, 16 + 8 + slot * 2 + 1, 0) in
  let o3 = ints_set(o2, 16 + 2, kvc) in
  let o4 = ints_set(o3, 16 + 1, nseq) in
  let o5 = ints_set(o4, 22, ncsum) in
  svc_ok3(o5, 1, nseq, kvc);

fn svc_handle_kv_del_miss(out: ints, st: ints) -> ints =
  let o0 = svc_init_out_state(out, st) in
  svc_ok3(o0, 0, ints_get(st, 1, 0), ints_get(st, 2, 0));

fn svc_handle_kv_del_valid(out: ints, st: ints, key: int) -> ints =
  let slot = svc_kv_find(st, key, 0) in
  slot < 0 ? svc_handle_kv_del_miss(out, st) :
  svc_handle_kv_del_slot(out, st, slot);

fn svc_handle_kv_del(out: ints, st: ints, key: int) -> ints =
  key <= 0 ? svc_err_out(out, st, svc_err_bad_key()) :
  svc_handle_kv_del_valid(out, st, key);

fn svc_handle_q_enq_ok(out: ints, st: ints, item: int, qcnt: int) -> ints =
  let tail = ints_get(st, 4, 0) in
  let ntail = (tail + 1) & 15 in
  let ncnt = qcnt + 1 in
  let old_seq = ints_get(st, 1, 0) in
  let nseq = old_seq + 1 in
  let old_item = ints_get(st, 24 + tail, 0) in
  let qw = 16 + tail + 3 in
  let ncsum = svc_base_csum(st) + (nseq - old_seq) * 4 + (ntail - tail) * 7 + (ncnt - qcnt) * 8 + (item - old_item) * qw in
  let o0 = svc_init_out_state(out, st) in
  let o1 = ints_set(o0, 16 + 24 + tail, item) in
  let o2 = ints_set(o1, 16 + 4, ntail) in
  let o3 = ints_set(o2, 16 + 5, ncnt) in
  let o4 = ints_set(o3, 16 + 1, nseq) in
  let o5 = ints_set(o4, 22, ncsum) in
  svc_ok3(o5, ncnt, ntail, nseq);

fn svc_handle_q_enq(out: ints, st: ints, item: int) -> ints =
  let qcnt = ints_get(st, 5, 0) in
  qcnt >= 16 ? svc_err_out(out, st, svc_err_q_full()) :
  svc_handle_q_enq_ok(out, st, item, qcnt);

fn svc_handle_q_deq_ok(out: ints, st: ints, qcnt: int) -> ints =
  let head = ints_get(st, 3, 0) in
  let item = ints_get(st, 24 + head, 0) in
  let nhead = (head + 1) & 15 in
  let ncnt = qcnt - 1 in
  let old_seq = ints_get(st, 1, 0) in
  let nseq = old_seq + 1 in
  let qw = 16 + head + 3 in
  let ncsum = svc_base_csum(st) + (nseq - old_seq) * 4 + (nhead - head) * 6 + (ncnt - qcnt) * 8 - item * qw in
  let o0 = svc_init_out_state(out, st) in
  let o1 = ints_set(o0, 16 + 24 + head, 0) in
  let o2 = ints_set(o1, 16 + 3, nhead) in
  let o3 = ints_set(o2, 16 + 5, ncnt) in
  let o4 = ints_set(o3, 16 + 1, nseq) in
  let o5 = ints_set(o4, 22, ncsum) in
  svc_ok4(o5, item, ncnt, nhead, nseq);

fn svc_handle_q_deq(out: ints, st: ints) -> ints =
  let qcnt = ints_get(st, 5, 0) in
  qcnt <= 0 ? svc_err_out(out, st, svc_err_q_empty()) :
  svc_handle_q_deq_ok(out, st, qcnt);

fn svc_handle_stats(out: ints, st: ints) -> ints =
  let o0 = svc_init_out_state(out, st) in
  svc_ok4(o0, ints_get(st, 1, 0), ints_get(st, 2, 0), ints_get(st, 5, 0), svc_base_csum(st));

fn svc_dispatch_op(out: ints, req: ints, st: ints, op: int) -> ints =
  op == 1 ? svc_handle_kv_put(out, st, ints_get(req, 0, 0), ints_get(req, 1, 0)) :
  (op == 2 ? svc_handle_kv_get(out, st, ints_get(req, 0, 0)) :
  (op == 3 ? svc_handle_kv_del(out, st, ints_get(req, 0, 0)) :
  (op == 4 ? svc_handle_q_enq(out, st, ints_get(req, 0, 0)) :
  (op == 5 ? svc_handle_q_deq(out, st) :
  svc_handle_stats(out, st)))));

fn svc_dispatch_checked(out: ints, hdr: ints, req: ints, auth: ints, state: ints) -> ints =
  let op = ints_get(hdr, 2, 0) in
  let need_cap = svc_req_cap_for_op(op) in
  let gcap = ints_get(auth, 2, 0) in
  (gcap & need_cap) != need_cap ? svc_err_out(out, state, fenv_err_cap()) :
  (svc_state_valid(state) == 0 ? svc_err_out(out, state, svc_err_corrupt()) :
  svc_dispatch_op(out, req, state, op));

fn svc_dispatch(out: ints, hdr: ints, req: ints, auth: ints, state: ints) -> ints =
  let v = fenv_validate(hdr, req, auth, 32, 1, 6) in
  v != 0 ? svc_err_out(out, state, v) :
  svc_dispatch_checked(out, hdr, req, auth, state);
