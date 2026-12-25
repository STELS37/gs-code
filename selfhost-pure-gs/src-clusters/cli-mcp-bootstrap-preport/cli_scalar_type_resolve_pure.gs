// Pure-GS zero-libc port of src/cli.mjs resolveScalarType (W63).
// Mirrors lines 1102-1127.
// Resolved type codes: 0=null, 1=text, 2=int(bigint), 3=int(jsNumber), 4=bool.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: literal_scalar_type(kind_code, safe_int) -> 1:str, 2:num, 3:bigint, 4:pred
//   mode=2: typeof_scalar_type(cv_type, is_num_init, safe_int) -> 0..4
//   mode=3: indexed_array_scalar_type(arr_len, elem_kind, safe_int) -> 1:str, 2:num, 3:bigint
//   mode=4: is_js_number_type(resolved_type) -> 1 if 3 else 0
//   mode=5: is_int_type(resolved_type) -> 1 if 2 or 3 else 0

fn literal_scalar_type(kind_code:int, safe_int:int) -> int =
  kind_code == 1 ? 1 :
  (kind_code == 2 ? (safe_int != 0 ? 3 : 0) :
  (kind_code == 3 ? 2 :
  (kind_code == 4 ? 4 : 0)));

fn typeof_scalar_type(cv_type:int, is_num_init:int, safe_int:int) -> int =
  cv_type == 1 ? 1 :
  (cv_type == 4 ? 4 :
  ((cv_type == 2 || cv_type == 3) ?
    ((is_num_init != 0 && safe_int == 0) ? 0 : (is_num_init != 0 ? 3 : 2)) : 0));

fn indexed_array_scalar_type(arr_len:int, elem_kind:int, safe_int:int) -> int =
  arr_len <= 0 ? 0 :
  (elem_kind == 1 ? 1 :
  (elem_kind == 2 ? (safe_int != 0 ? 3 : 0) :
  (elem_kind == 3 ? 2 : 0)));

fn is_js_number_type(t:int) -> int = t == 3 ? 1 : 0;
fn is_int_type(t:int) -> int = (t == 2 || t == 3) ? 1 : 0;

fn selftest() -> int =
  literal_scalar_type(1, 0) != 1 ? 1 :
  (literal_scalar_type(2, 0) != 0 ? 2 :
  (literal_scalar_type(2, 1) != 3 ? 3 :
  (literal_scalar_type(3, 0) != 2 ? 4 :
  (literal_scalar_type(4, 0) != 4 ? 5 :
  (typeof_scalar_type(2, 1, 0) != 0 ? 6 :
  (typeof_scalar_type(2, 1, 1) != 3 ? 7 :
  (typeof_scalar_type(2, 0, 0) != 2 ? 8 :
  (indexed_array_scalar_type(0, 1, 1) != 0 ? 9 :
  (indexed_array_scalar_type(3, 2, 1) != 3 ? 10 :
  (is_js_number_type(3) != 1 ? 11 :
  (is_int_type(2) != 1 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? literal_scalar_type(a, b) :
  (mode == 2 ? typeof_scalar_type(a, b, c) :
  (mode == 3 ? indexed_array_scalar_type(a, b, c) :
  (mode == 4 ? is_js_number_type(a) :
  (mode == 5 ? is_int_type(a) : -99)))));
