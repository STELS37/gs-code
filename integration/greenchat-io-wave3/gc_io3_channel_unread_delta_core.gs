// Wave 3 #3 (pure-GS zero-libc): Channel unread counter delta & notify flag
// Region 0 (out: ints): [exit_code, unread, notify, ...]
// Region 1 (args: ints): [prev, last_read, new_seq, is_self, muted, ...]
// Scalar 0 (mode: int): 0 = selftest, 1 = calc

fn pack_res(out: ints, rc: int, unread: int, notify: int) -> ints =
  let r0 = ints_set(out, 0, rc) in
  let r1 = ints_set(r0, 1, unread) in
  ints_set(r1, 2, notify);

fn unread_eval(out: ints, prev: int, last_read: int, new_seq: int, is_self: int, muted: int) -> ints =
  prev < 0 || last_read < 0 || new_seq < 0 || is_self < 0 || muted < 0 ? pack_res(out, 2, 0, 0) :
  ((is_self == 0 && new_seq > last_read)
    ? pack_res(out, 0, prev < 2147483647 ? prev + 1 : prev, muted == 0 ? 1 : 0)
    : pack_res(out, 0, prev, 0));

fn gc_io3_channel_unread_delta_main(out: ints, args: ints, mode: int) -> ints =
  mode == 0 ? pack_res(out, 0, 0, 1) :
  (mode != 1 ? pack_res(out, 2, 0, 0) :
  unread_eval(out, ints_get(args, 0, 0), ints_get(args, 1, 0), ints_get(args, 2, 0), ints_get(args, 3, 0), ints_get(args, 4, 0)));
