// Pure-GS zero-libc replacement for batch6/native_ascii_lower_gate.c
// args: [0]=codepoint
// mode: 0=ascii_lower
// out:  [0]=rc (0=ok, 1=not_idempotent, 2=bad_mode), [1]=lowered, [2]=converted_flag

fn ascii_lower_i64(c:int) -> int =
  (c >= 65 && c <= 90) ? (c + 32) : c;

fn ascii_lower_core(args:ints, out:ints, mode:int) -> ints =
  let c = ints_get(args, 0, 0) in
  let y = ascii_lower_i64(c) in
  let y2 = ascii_lower_i64(y) in
  let rc = mode != 0 ? 2 : (y2 == y ? 0 : 1) in
  let conv = (y != c) ? 1 : 0 in
  let r0 = ints_set(out, 0, rc) in
  let r1 = ints_set(r0, 1, rc == 0 ? y : 0) in
  ints_set(r1, 2, rc == 0 ? conv : 0);
