// Pure-GS zero-libc replacement for native_dns_core_harness.c
// cmd=0 (--selftest)                    -> 8
// cmd=1 check_label_len(len,first,last) -> 1 valid, 0 invalid
// cmd=2 match_resp(rid,pid,op,qt_ok)    -> 1 accepted, <0 mismatch
fn is_ldh(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 45) ? 1 : 0;

fn check_label_len(len:int, first_c:int, last_c:int) -> int =
  (len <= 0 || len > 63 || first_c == 45 || last_c == 45) ? 0 :
  ((is_ldh(first_c) == 1 && is_ldh(last_c) == 1) ? 1 : 0);

fn match_resp(rid:int, pid:int, op:int, qt_ok:int, qc_ok:int) -> int =
  rid != pid ? -1 : (op != 0 ? -2 : (qt_ok == 0 ? -3 : (qc_ok == 0 ? -4 : 1)));

fn selftest() -> int =
  ((check_label_len(7, 101, 101) == 1 && check_label_len(3, 99, 109) == 1) ? 1 : 0) +
  ((check_label_len(1, 97, 97) == 1 && check_label_len(1, 98, 98) == 1) ? 1 : 0) +
  ((check_label_len(0, 97, 97) == 0) ? 1 : 0) +
  ((check_label_len(4, 45, 100) == 0) ? 1 : 0) +
  ((check_label_len(4, 98, 45) == 0) ? 1 : 0) +
  ((check_label_len(64, 97, 98) == 0) ? 1 : 0) +
  ((is_ldh(95) == 0) ? 1 : 0) +
  ((check_label_len(9, 108, 116) == 1) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? check_label_len(a, b, c) :
  cmd == 2 ? match_resp(a, b, c, d, 1) :
  -2;
