// tools/gs-fmt/gs_fmt.gs — Pure-GS Zero-Libc Structural Linter, Effect Auditor & Canonical Token Fingerprinter
// Usage:
//   gs_fmt --selftest
//   gs_fmt check <file.gs|->
// Exit codes: 0 = OK, 11..16 = lint/balance/effect error, 201 = IO/usage error

fn ub(p:int, off:int) -> int = buf_byte(p, off) & 255;

fn wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;

fn rd32(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);

fn rd64(p:int, off:int) -> int =
  (rd32(p, off) & 4294967295) | ((rd32(p, off + 4) & 4294967295) << 32);

fn wr32(p:int, off:int, v:int) -> int =
  let p1 = wr_b(p, off, v) in
  let p2 = wr_b(p1, off + 1, v >> 8) in
  let p3 = wr_b(p2, off + 2, v >> 16) in
  wr_b(p3, off + 3, v >> 24);

fn wr64(p:int, off:int, v:int) -> int =
  let p1 = wr32(p, off, v & 4294967295) in
  wr32(p1, off + 4, (v >> 32) & 4294967295);

fn sget(st:int, slot:int) -> int = rd64(st, slot * 8);
fn sset(st:int, slot:int, v:int) -> int = wr64(st, slot * 8, v);

// Slots (0..29):
// 0: len, 1: err_code, 2: line, 3: col, 4: paren_d, 5: brack_d, 6: brace_d
// 7: in_str, 8: esc, 9: in_cmt, 10: prev_slash, 11: tab_cnt, 12: trail_ws
// 13: ctrl_cnt, 14: fn_cnt, 15: eff_cnt, 16: sys_cnt, 17: tok_hash
// 18: prev_ws, 19: line_ws_run, 20: id_len, 21: id_h0, 22: id_h1
// 23: fd, 24: read_done, 25: out_pos, 26: rev_cnt
// 32: st_pass, 33: st_fail

fn reset_step(acc:int, i:int, st:int) -> int =
  let u = sset(st, i, 0) in acc + (u & 0);

fn reset_state(st:int) -> int =
  let u0 = iterate(reset_step, 30, 0, st) in
  let u1 = sset(st + (u0 & 0), 2, 1) in
  sset(u1, 17, 1469598103934665603);

fn fnv_step(h:int, b:int) -> int =
  let x = h ^ (b & 255) in
  (x * 1099511628211) & 4611686018427387903;

fn is_ident_start(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

fn is_ident_char(c:int) -> int =
  (is_ident_start(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;

fn flush_ident(st:int) -> int =
  let ilen = sget(st, 20) in
  ilen == 0 ? st :
  let h0 = sget(st, 21) in
  let h1 = sget(st, 22) in
  let u0 = (ilen == 2 && h0 == 26222) ? sset(st, 14, sget(st, 14) + 1) : st in
  let u1 = (ilen == 6 && h0 == 1701209701 && h1 == 25460) ? sset(u0, 15, sget(u0, 15) + 1) : u0 in
  let u2 = (ilen >= 4 && h0 == 1937339231) ? sset(u1, 16, sget(u1, 16) + 1) : u1 in
  let u3 = sset(u2, 20, 0) in
  let u4 = sset(u3, 21, 0) in
  sset(u4, 22, 0);

fn push_ident_char(st:int, c:int) -> int =
  let ilen = sget(st, 20) in
  let u0 = ilen < 4 ? sset(st, 21, (sget(st, 21) * 256) + c) :
           (ilen < 6 ? sset(st, 22, (sget(st, 22) * 256) + c) : st) in
  sset(u0, 20, ilen + 1);

fn set_err(st:int, code:int) -> int =
  sget(st, 1) == 0 ? sset(st, 1, code) : st;

fn lint_byte(st:int, c:int) -> int =
  let in_cmt = sget(st, 9) in
  let in_str = sget(st, 7) in
  let esc = sget(st, 8) in
  c == 10 ? (
    let s0 = flush_ident(st) in
    let s1 = sget(s0, 19) > 0 ? sset(s0, 12, sget(s0, 12) + 1) : s0 in
    let s2 = sset(s1, 19, 0) in
    let s3 = sset(s2, 9, 0) in
    let s4 = sset(s3, 10, 0) in
    let s5 = sset(s4, 2, sget(s4, 2) + 1) in
    let s6 = sset(s5, 3, 0) in
    let s7 = in_str == 1 ? set_err(s6, 11) : s6 in
    let s8 = sset(s7, 7, 0) in
    let s9 = sset(s8, 8, 0) in
    sset(s9, 18, 1)
  ) :
  let s0 = sset(st, 3, sget(st, 3) + 1) in
  let s1 = ((c < 32 && c != 9 && c != 13) || c == 127) ? sset(s0, 13, sget(s0, 13) + 1) : s0 in
  let s2 = (c == 9 && in_str == 0 && in_cmt == 0) ? sset(s1, 11, sget(s1, 11) + 1) : s1 in
  let s3 = (c == 32 || c == 9) ? sset(s2, 19, sget(s2, 19) + 1) : (c == 13 ? s2 : sset(s2, 19, 0)) in
  in_cmt == 1 ? s3 :
  in_str == 1 ? (
    let s4 = sset(s3, 17, fnv_step(sget(s3, 17), c)) in
    esc == 1 ? sset(s4, 8, 0) :
    c == 92 ? sset(s4, 8, 1) :
    c == 34 ? sset(s4, 7, 0) : s4
  ) :
  (c == 47 && sget(s3, 10) == 1) ? (
    let s4 = flush_ident(s3) in
    let s5 = sset(s4, 9, 1) in
    sset(s5, 10, 0)
  ) :
  let s4 = sset(s3, 10, c == 47 ? 1 : 0) in
  (c == 32 || c == 9 || c == 13) ? (
    let s5 = flush_ident(s4) in
    sget(s5, 18) == 0 ? (let s6 = sset(s5, 17, fnv_step(sget(s5, 17), 32)) in sset(s6, 18, 1)) : s5
  ) :
  let s5 = sset(s4, 18, 0) in
  let s6 = sset(s5, 17, fnv_step(sget(s5, 17), c)) in
  c == 34 ? (let s7 = flush_ident(s6) in sset(s7, 7, 1)) :
  (is_ident_char(c) == 1 && (sget(s6, 20) > 0 || is_ident_start(c) == 1)) ? push_ident_char(s6, c) :
  let s7 = flush_ident(s6) in
  c == 40 ? sset(s7, 4, sget(s7, 4) + 1) :
  c == 41 ? (let d = sget(s7, 4) - 1 in let s8 = d < 0 ? set_err(s7, 12) : s7 in sset(s8, 4, d)) :
  c == 91 ? sset(s7, 5, sget(s7, 5) + 1) :
  c == 93 ? (let d = sget(s7, 5) - 1 in let s8 = d < 0 ? set_err(s7, 13) : s7 in sset(s8, 5, d)) :
  c == 123 ? sset(s7, 6, sget(s7, 6) + 1) :
  c == 125 ? (let d = sget(s7, 6) - 1 in let s8 = d < 0 ? set_err(s7, 14) : s7 in sset(s8, 6, d)) :
  s7;

fn lint_step(acc:int, idx:int, st:int) -> int =
  let c = ub(st + 4096, idx) in
  let u = lint_byte(st, c) in acc + (u & 0);

fn run_lint(st:int, n:int) -> int =
  let s0 = reset_state(st) in
  let s1 = sset(s0, 0, n) in
  let lp = iterate(lint_step, n, 0, s1) in
  let s2 = flush_ident(s1 + (lp & 0)) in
  let s3 = sget(s2, 7) != 0 ? set_err(s2, 11) : s2 in
  let s4 = sget(s3, 4) != 0 ? set_err(s3, 12) : s3 in
  let s5 = sget(s4, 5) != 0 ? set_err(s4, 13) : s4 in
  let s6 = sget(s5, 6) != 0 ? set_err(s5, 14) : s5 in
  let s7 = sget(s6, 13) > 0 ? set_err(s6, 15) : s6 in
  let s8 = (sget(s7, 16) > 0 && sget(s7, 15) == 0) ? set_err(s7, 16) : s7 in
  sget(s8, 1);

// Output helpers
fn ob_put(st:int, c:int) -> int =
  let p = sget(st, 25) in
  let u = wr_b(st + 1024, p, c) in
  sset(st + (u & 0), 25, p + 1);

fn ob_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  ob_put(ob_put(ob_put(ob_put(st, a), b), c), d);

fn rev_digit_step(acc:int, i:int, st:int) -> int =
  acc < 0 ? acc :
  let cnt = sget(st, 26) in
  let u0 = wr_b(st + 1536, cnt, 48 + (acc % 10)) in
  let u1 = sset(st + (u0 & 0), 26, cnt + 1) in
  let next = acc / 10 in
  next == 0 ? ((0 - 1) + (u1 & 0)) : (next + (u1 & 0));

fn emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 26) in
  let ch = ub(st + 1536, cnt - 1 - i) in
  let u = ob_put(st, ch) in acc + (u & 0);

fn ob_put_int(st:int, v:int) -> int =
  let s0 = v < 0 ? ob_put(st, 45) : st in
  let av = v < 0 ? (0 - v) : v in
  let s1 = sset(s0, 26, 0) in
  let r0 = iterate(rev_digit_step, 22, av, s1) in
  let cnt = sget(s1 + (r0 & 0), 26) in
  let r1 = iterate(emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

fn hex_nib_step(acc:int, i:int, st:int) -> int =
  let sh = (15 - i) * 4 in
  let nib = (acc >> sh) & 15 in
  let ch = nib < 10 ? (48 + nib) : (87 + nib) in
  let u = ob_put(st, ch) in acc + (u & 0);

fn ob_put_hex16(st:int, v:int) -> int =
  let r = iterate(hex_nib_step, 16, v, st) in st + (r & 0);

effect(write)
fn ob_flush(st:int) -> int =
  let n = sget(st, 25) in
  let w = sys_write(1, st + 1024, n) in
  sset(st + (w & 0), 25, 0);

effect(write)
fn emit_report(st:int, rc:int) -> int =
  let s0 = sset(st, 25, 0) in
  let s1 = ob_put4(s0, 71, 83, 95, 70) in
  let s2 = ob_put4(s1, 77, 84, 95, rc == 0 ? 79 : 69) in
  let s3 = rc == 0 ? ob_put(s2, 75) : ob_put(ob_put(s2, 82), 82) in
  let s4 = ob_put_int(ob_put4(s3, 32, 114, 99, 61), rc) in
  let s5 = ob_put_int(ob_put4(s4, 32, 102, 110, 61), sget(s4, 14)) in
  let s6 = ob_put_int(ob_put4(s5, 32, 101, 102, 61), sget(s5, 15)) in
  let s7 = ob_put_int(ob_put4(s6, 32, 115, 121, 61), sget(s6, 16)) in
  let s8 = ob_put_int(ob_put4(s7, 32, 116, 98, 61), sget(s7, 11)) in
  let s9 = ob_put_int(ob_put4(s8, 32, 119, 115, 61), sget(s8, 12)) in
  let s10 = ob_put_hex16(ob_put4(s9, 32, 102, 112, 61), sget(s9, 17)) in
  let s11 = ob_put(s10, 10) in
  let fl = ob_flush(s11) in rc + (fl & 0);

// Selftest helpers
fn buf_put4(buf:int, off:int, a:int, b:int, c:int, d:int) -> int =
  let p0 = wr_b(buf, off, a) in
  let p1 = wr_b(p0, off + 1, b) in
  let p2 = wr_b(p1, off + 2, c) in
  let p3 = wr_b(p2, off + 3, d) in off + 4 + (p3 & 0);

fn st_check(st:int, cond:int) -> int =
  cond == 1 ? sset(st, 32, sget(st, 32) + 1) : sset(st, 33, sget(st, 33) + 1);

effect(write)
fn run_selftest(st:int) -> int =
  let s0 = sset(sset(st, 32, 0), 33, 0) in
  let b = s0 + 4096 in
  // T1: valid fn f(x)=x+1;
  let o1 = buf_put4(b, 0, 102, 110, 32, 102) in
  let o2 = buf_put4(b, o1, 40, 120, 41, 61) in
  let o3 = buf_put4(b, o2, 120, 43, 49, 59) in
  let r1 = run_lint(s0, o3) in
  let h1 = sget(s0, 17) in
  let s1 = st_check(s0, (r1 == 0 && sget(s0, 14) == 1) ? 1 : 0) in
  // T2: comment + extra spaces -> same canonical token fingerprint
  let p1 = buf_put4(b, 0, 47, 47, 99, 10) in
  let p2 = buf_put4(b, p1, 102, 110, 32, 32) in
  let p3 = buf_put4(b, p2, 102, 40, 120, 41) in
  let p4 = buf_put4(b, p3, 61, 120, 43, 49) in
  let p5 = wr_b(b, p4, 59) in
  let r2 = run_lint(s1 + (p5 & 0), p4 + 1) in
  let s2 = st_check(s1, (r2 == 0 && sget(s1, 17) == h1) ? 1 : 0) in
  // T3: unbalanced '(' -> 12
  let q1 = buf_put4(b, 0, 102, 110, 32, 40) in
  let s3 = st_check(s2, run_lint(s2, q1) == 12 ? 1 : 0) in
  // T4: unbalanced ']' -> 13
  let q2 = buf_put4(b, 0, 91, 93, 93, 10) in
  let s4 = st_check(s3, run_lint(s3, q2) == 13 ? 1 : 0) in
  // T5: unbalanced '{' -> 14
  let q3 = buf_put4(b, 0, 123, 32, 49, 10) in
  let s5 = st_check(s4, run_lint(s4, q3) == 14 ? 1 : 0) in
  // T6: unterminated string -> 11
  let q4 = buf_put4(b, 0, 34, 97, 98, 10) in
  let s6 = st_check(s5, run_lint(s5, q4) == 11 ? 1 : 0) in
  // T7: parens inside string ignored -> 0
  let q5 = buf_put4(b, 0, 34, 40, 91, 34) in
  let s7 = st_check(s6, run_lint(s6, q5) == 0 ? 1 : 0) in
  // T8: sys_call without effect -> 16
  let u1 = buf_put4(b, 0, 115, 121, 115, 95) in
  let u2 = buf_put4(b, u1, 101, 120, 105, 116) in
  let r8 = run_lint(s7, u2) in
  let s8 = st_check(s7, (r8 == 16 && sget(s7, 16) == 1) ? 1 : 0) in
  // T9: effect + sys_exit -> 0
  let e1 = buf_put4(b, 0, 101, 102, 102, 101) in
  let e2 = buf_put4(b, e1, 99, 116, 32, 115) in
  let e3 = buf_put4(b, e2, 121, 115, 95, 101) in
  let r9 = run_lint(s8, e3) in
  let s9 = st_check(s8, (r9 == 0 && sget(s8, 15) == 1 && sget(s8, 16) == 1) ? 1 : 0) in
  // T10: control byte 0x01 -> 15
  let c0 = wr_b(b, 0, 1) in
  let s10 = st_check(s9, run_lint(s9 + (c0 & 0), 1) == 15 ? 1 : 0) in
  let pass = sget(s10, 32) in
  let fail = sget(s10, 33) in
  let o0 = ob_put4(sset(s10, 25, 0), 71, 83, 95, 70) in
  let o1 = ob_put4(o0, 77, 84, 95, 84) in
  let o2 = ob_put4(o1, 69, 83, 84, 32) in
  let o3 = ob_put(ob_put_int(o2, pass), 47) in
  let o4 = ob_put(ob_put_int(o3, pass + fail), 10) in
  let fl = ob_flush(o4) in
  (fail == 0 ? 0 : 1) + (fl & 0);

effect(read)
fn read_all_step(acc:int, i:int, st:int) -> int =
  sget(st, 24) != 0 ? acc :
  acc >= 1044480 ? (let u = sset(st, 24, 1) in acc + (u & 0)) :
  let fd = sget(st, 23) in
  let rem = 1044480 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(fd, st + 4096 + acc, chunk) in
  n <= 0 ? (let u = sset(st, 24, 1) in acc + (u & 0)) : acc + n;

fn is_selftest_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 115 && ub(p, 3) == 101) ? 1 : 0;

effect(openat, read, close, write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(1048576) in
  st < 0 ? sys_exit(201) :
  is_selftest_arg(cli_argv_ptr(1)) == 1 ? (
    let rc = run_selftest(st) in
    sys_exit(rc)
  ) :
  argc < 3 ? sys_exit(201) :
  let path = cli_argv_ptr(2) in
  let is_stdin = (ub(path, 0) == 45 && ub(path, 1) == 0) ? 1 : 0 in
  let fd = is_stdin == 1 ? 0 : sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? sys_exit(201) :
  let s0 = sset(sset(st, 23, fd), 24, 0) in
  let total = iterate(read_all_step, 64 + (s0 & 0), 0, s0) in
  let cl = is_stdin == 0 ? sys_close(fd) : 0 in
  let rc = run_lint(s0 + (cl & 0), total) in
  let em = emit_report(s0, rc) in
  sys_exit(em);
