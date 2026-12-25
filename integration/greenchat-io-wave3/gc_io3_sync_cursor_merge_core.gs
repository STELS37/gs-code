// Wave 3 #8 (pure-GS zero-libc): Multi-device sync cursor & lag calculator
// Region 0 (out: ints): [exit_code, status_code, v1, v2]
//   status_code: 0 = PULL (take, client+take), 1 = UP_TO_DATE (head, 0), 2 = RESYNC (head, 0), 3 = ERR_BAD_INPUT
// Region 1 (args: ints): [client, head, max_batch, ...]
// Scalar 0 (mode: int): 0 = selftest, 1 = sync

fn pack_res4(out: ints, rc: int, code: int, v1: int, v2: int) -> ints =
  let r0 = ints_set(out, 0, rc) in
  let r1 = ints_set(r0, 1, code) in
  let r2 = ints_set(r1, 2, v1) in
  ints_set(r2, 3, v2);

fn sync_pull(out: ints, client: int, head: int, max_batch: int) -> ints =
  let lag = head - client in
  let take = lag > max_batch ? max_batch : lag in
  pack_res4(out, 0, 0, take, client + take);

fn sync_eval(out: ints, client: int, head: int, max_batch: int) -> ints =
  client < 0 || head < 0 || max_batch <= 0 ? pack_res4(out, 2, 3, 0, 0) :
  (client > head ? pack_res4(out, 0, 2, head, 0) :
  (client == head ? pack_res4(out, 0, 1, head, 0) :
  sync_pull(out, client, head, max_batch)));

fn gc_io3_sync_cursor_merge_main(out: ints, args: ints, mode: int) -> ints =
  mode == 0 ? pack_res4(out, 0, 0, 1, 0) :
  (mode != 1 ? pack_res4(out, 2, 3, 0, 0) :
  sync_eval(out, ints_get(args, 0, 0), ints_get(args, 1, 0), ints_get(args, 2, 0)));
