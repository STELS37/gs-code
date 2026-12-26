// Pure-GS port of src/native-ordered-page.mjs bound parameter guard
// Core ID: 9303
// ABI: mode (0=selftest, 1=guard, 3=core_id, other=11), vlen, start, stride, n

fn op_guard(vlen:int, start:int, stride:int, n:int) -> int =
  (vlen < 0 || vlen > 128) ? 21 :
  ((start < 0 || start > 1) ? 22 :
  ((stride != 1 && stride != 2) ? 23 :
  ((n < 0 || n > 128) ? 24 :
  ((n > 0 && (start + stride * (n - 1)) >= vlen) ? 25 : 0))));

fn selftest() -> int =
  (op_guard(16, 0, 1, 16) != 0 ? 10 :
  (op_guard(16, 1, 2, 8) != 0 ? 10 :
  (op_guard(16, 0, 1, 0) != 0 ? 10 :
  (op_guard(129, 0, 1, 1) != 21 ? 10 :
  (op_guard(16, 2, 1, 1) != 22 ? 10 :
  (op_guard(16, 0, 3, 1) != 23 ? 10 :
  (op_guard(16, 0, 1, -1) != 24 ? 10 :
  (op_guard(16, 1, 2, 9) != 25 ? 10 : 0))))))));

fn main(mode:int, vlen:int, start:int, stride:int, n:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? op_guard(vlen, start, stride, n) :
  (mode == 3 ? 9303 : 11));
