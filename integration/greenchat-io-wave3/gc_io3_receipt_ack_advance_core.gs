// Wave 3 #7 (pure-GS zero-libc): Monotonic delivery/read receipt watermark
// Region 0 (out: ints): [exit_code, status_code, value, ...]
//   status_code: 0 = ADVANCED, 1 = NOOP, 2 = ERR_OUT_OF_RANGE, 3 = ERR_BAD_INPUT
// Region 1 (args: ints): [cur, inc, max_seq, ...]
// Scalar 0 (mode: int): 0 = selftest, 1 = ack

fn pack_res(out: ints, rc: int, code: int, val: int) -> ints =
  let r0 = ints_set(out, 0, rc) in
  let r1 = ints_set(r0, 1, code) in
  ints_set(r1, 2, val);

fn ack_eval(out: ints, cur: int, inc: int, max_seq: int) -> ints =
  cur < 0 || inc < 0 || max_seq < 0 ? pack_res(out, 2, 3, 0) :
  (inc > max_seq ? pack_res(out, 1, 2, 0) :
  (inc <= cur ? pack_res(out, 0, 1, cur) :
  pack_res(out, 0, 0, inc)));

fn gc_io3_receipt_ack_advance_main(out: ints, args: ints, mode: int) -> ints =
  mode == 0 ? pack_res(out, 0, 0, 1) :
  (mode != 1 ? pack_res(out, 2, 3, 0) :
  ack_eval(out, ints_get(args, 0, 0), ints_get(args, 1, 0), ints_get(args, 2, 0)));
