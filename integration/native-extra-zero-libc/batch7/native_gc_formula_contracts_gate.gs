// Pure-GS zero-libc replacement for batch7/native_gc_formula_contracts_gate.c
// args: [0]=val, [1]=mutate (for mode 2)
// mode: 0=ecma_trim_unit, 1=request_limb16, 2=ascii_lower
// out:  [0]=rc (0=ok, 2=bad_mode), [1]=result, [2]=changed_flag

fn ecma_trim_unit(c:int) -> int =
  ((c >= 9 && c <= 13) || c == 32 || c == 160 || c == 5760 ||
   (c >= 8192 && c <= 8202) || c == 8232 || c == 8233 ||
   c == 8239 || c == 8287 || c == 12288 || c == 65279) ? 1 : 0;

fn request_limb16(v:int) -> int =
  (v >= 0 && v <= 65535) ? 1 : 0;

fn ascii_lower_mut(c:int, mutate:int) -> int =
  (c >= 65 && c <= 90) ? (c + (mutate != 0 ? 33 : 32)) : c;

fn gc_formula_contracts_core(args:ints, out:ints, mode:int) -> ints =
  let c = ints_get(args, 0, 0) in
  let mut = ints_get(args, 1, 0) in
  let rc = (mode < 0 || mode > 2) ? 2 : 0 in
  let res = mode == 0 ? ecma_trim_unit(c) :
            (mode == 1 ? request_limb16(c) :
             (mode == 2 ? ascii_lower_mut(c, mut) : 0)) in
  let changed = (mode == 2 && res != c) ? 1 : 0 in
  let r0 = ints_set(out, 0, rc) in
  let r1 = ints_set(r0, 1, rc == 0 ? res : 0) in
  ints_set(r1, 2, rc == 0 ? changed : 0);
