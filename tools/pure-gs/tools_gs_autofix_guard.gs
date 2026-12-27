// Pure-GS zero-libc guard for tools/gs-native-authoring/gs-autofix.sh
// buf[0]=mode (0=cli_guard, 1=selftest)
// buf[1]=auth_core_exec (1), buf[2]=wp_core_exec (1), buf[3]=det_mode (0|1),
// buf[4]=max_passes (1..16), buf[5]=unknown_arg (0=ok, 1=err), buf[6]=selftest_ok (1)
// Out: (0, max_passes) PASS | (1, fail_code) | (2, -1)
/// Write status code rc and value v1 into the autofix guard result buffer.
fn afx_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

/// Evaluate autofix guard policy booleans into a pass/fail verdict.
fn afx_eval(ac: int, wc: int, dm: int, mp: int, ua: int, st: int) -> int =
  ua != 0 ? 301 :
  (ac != 1 ? 302 :
  (wc != 1 ? 303 :
  ((dm != 0 && dm != 1) ? 304 :
  ((mp < 1 || mp > 16) ? 305 :
  (st != 1 ? 306 : 0)))));

/// Execute the pure-GS autofix guard over buffer buf.
fn tools_gs_autofix_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let mp = ints_get(buf, 4, 0) in
     let fc = afx_eval(
       ints_get(buf, 1, 0), ints_get(buf, 2, 0), ints_get(buf, 3, -1),
       mp, ints_get(buf, 5, 1), ints_get(buf, 6, 0)) in
     fc == 0 ? afx_res(buf, 0, mp) : afx_res(buf, 1, fc)) :
  (mode == 1 ?
    (let ok = (afx_eval(1, 1, 1, 4, 0, 1) == 0 ? 1 : 0) +
              (afx_eval(1, 1, 1, 0, 0, 1) == 305 ? 1 : 0) +
              (afx_eval(0, 1, 1, 4, 0, 1) == 302 ? 1 : 0) in
     ok == 3 ? afx_res(buf, 0, 3) : afx_res(buf, 1, ok)) :
  afx_res(buf, 2, -1));
