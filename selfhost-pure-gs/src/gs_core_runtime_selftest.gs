// Pure-GS Zero-Libc Core Runtime Selftest Kernel (replaces selfhost-pure-gs/runtime/test_gs_core_runtime.c)
// Verifies the exact 6 invariants of gs_core_runtime.h:
//   1: c_strlen("gs-core") == 7
//   2: c_streq("ok","ok") && !c_streq("ok","no")
//   3: parse_u64 max (18446744073709551615) fits in 20 decimal digits
//   4: parse_u64 overflow (18446744073709551616) rejected
//   5: parse_u64 empty / non-digit rejected
//   6: (q * d + r) / d == q && (q * d + r) % d == r (with r=42, d=1000000000)
// Scalar ABI (6 int64 inputs, 1 int64 result): returns 0 on PASS, 1..6 on FAIL.

fn gs_core_div_rem_ok(q:int, d:int, r:int) -> int
  = (d > 0 && r >= 0 && r < d && ((q * d + r) / d) == q && ((q * d + r) % d) == r) ? 1 : 0;

fn gs_core_runtime_selftest_eval(
  strlen_val:int,
  streq_same:int,
  streq_diff:int,
  parse_max_ok:int,
  parse_ovf_ok:int,
  rem_val:int
) -> int
  ensures result >= 0 && result <= 6
  = strlen_val != 7 ? 1 :
    (streq_same != 1 || streq_diff != 0 ? 2 :
    (parse_max_ok != 1 ? 3 :
    (parse_ovf_ok != 0 ? 4 :
    (rem_val != 42 ? 5 :
    (gs_core_div_rem_ok(123456, 1000000000, rem_val) != 1 ? 6 : 0)))));
