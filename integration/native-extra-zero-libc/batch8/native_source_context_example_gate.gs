// Pure-GS zero-libc replacement for batch8/native_source_context_example_gate.c
// args: [0]=quantity_or_value, [1]=price (for mode 0)
// mode: 0=quote_fn(quantity, price), 1=tracking_reference(value)
// out:  [0]=rc (0=ok, 2=bad_mode, 3=overflow), [1]=result, [2]=normalized_qty

fn source_context_example_core(args:ints, out:ints, mode:int) -> ints =
  let a = ints_get(args, 0, 0) in
  let b = ints_get(args, 1, 0) in
  let i64_max = 9223372036854775807 in
  let i64_min = -9223372036854775807 - 1 in
  let q = a < 0 ? 0 : a in
  let q_ovf = (q == 0 || b == 0) ? 0 :
              (b > 0 ? (q > i64_max / b ? 1 : 0) :
               (b == -1 ? 0 : (q > i64_min / b ? 1 : 0))) in
  let q_val = (q_ovf == 0) ? (q * b) : 0 in
  let t_ovf = (a > i64_max - 17) ? 1 : 0 in
  let t_val = (t_ovf == 0) ? (a + 17) : 0 in
  let rc = (mode != 0 && mode != 1) ? 2 :
           (mode == 0 ? (q_ovf == 1 ? 3 : 0) : (t_ovf == 1 ? 3 : 0)) in
  let res = rc == 0 ? (mode == 0 ? q_val : t_val) : 0 in
  let r0 = ints_set(out, 0, rc) in
  let r1 = ints_set(r0, 1, res) in
  ints_set(r1, 2, (mode == 0 && rc == 0) ? q : 0);
