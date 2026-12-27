import "std/slice.gs"

// tools/gs-fmt/gs_fmt.gs — Pure-GS Zero-Libc Structural Linter, Effect Auditor & Canonical Token Fingerprinter
// Migrated rd32/rd64/wr32/wr64 onto std/slice.gs (--dep std/slice.gs).
// Usage:
//   gs_fmt --selftest
//   gs_fmt check <file.gs|->
// Exit codes: 0 = OK, 11..16 = lint/balance/effect error, 201 = IO/usage error

/// Reads an unsigned byte at offset off from buffer p masked to 0..255.
fn w27_fmt_ub(p:int, off:int) -> int = buf_byte(p, off) & 255;

/// Writes the low 8 bits of v at offset off in buffer p and returns p.
fn w27_fmt_wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;

/// Loads the 64-bit formatter state slot at index slot from st.
fn w22_gs_fmt_16aa5b_sget(st:int, slot:int) -> int = bslice_get_u64_le(st, slot * 8);
/// Stores value v into the 64-bit formatter state slot at index slot in st.
fn w22_gs_fmt_16aa5b_sset(st:int, slot:int, v:int) -> int = (st + (bslice_put_u64_le(st, slot * 8, v) & 0));

// Slots (0..29):
// 0: len, 1: err_code, 2: line, 3: col, 4: paren_d, 5: brack_d, 6: brace_d
// 7: in_str, 8: esc, 9: in_cmt, 10: prev_slash, 11: tab_cnt, 12: trail_ws
// 13: ctrl_cnt, 14: fn_cnt, 15: eff_cnt, 16: sys_cnt, 17: tok_hash
// 18: prev_ws, 19: line_ws_run, 20: id_len, 21: id_h0, 22: id_h1
// 23: fd, 24: read_done, 25: out_pos, 26: rev_cnt
// 32: st_pass, 33: st_fail

/// Zeroes a single formatter state slot at index i during state reset.
fn reset_step(acc:int, i:int, st:int) -> int =
  let u = w22_gs_fmt_16aa5b_sset(st, i, 0) in acc + (u & 0);

/// Resets all formatter state slots to defaults with line counter initialized to 1.
fn reset_state(st:int) -> int =
  let u0 = iterate(reset_step, 30, 0, st) in
  let u1 = w22_gs_fmt_16aa5b_sset(st + (u0 & 0), 2, 1) in
  w22_gs_fmt_16aa5b_sset(u1, 17, 1469598103934665603);

/// Folds one byte b into the 62-bit FNV-1a running hash h.
fn w22_gs_fmt_16aa5b_fnv_step(h:int, b:int) -> int =
  let x = h ^ (b & 255) in
  (x * 1099511628211) & 4611686018427387903;

/// Returns 1 if byte c can start a GS identifier (ASCII letter or underscore).
fn w22_gs_fmt_16aa5b_is_ident_start(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

/// Returns 1 if byte c can continue a GS identifier (alphanumeric or underscore).
fn gfw16_is_ident_char(c:int) -> int =
  (w22_gs_fmt_16aa5b_is_ident_start(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;

/// Finalizes the current identifier token hash and updates formatter stats.
fn flush_ident(st:int) -> int =
  let ilen = w22_gs_fmt_16aa5b_sget(st, 20) in
  ilen == 0 ? st :
  let h0 = w22_gs_fmt_16aa5b_sget(st, 21) in
  let h1 = w22_gs_fmt_16aa5b_sget(st, 22) in
  let u0 = (ilen == 2 && h0 == 26222) ? w22_gs_fmt_16aa5b_sset(st, 14, w22_gs_fmt_16aa5b_sget(st, 14) + 1) : st in
  let u1 = (ilen == 6 && h0 == 1701209701 && h1 == 25460) ? w22_gs_fmt_16aa5b_sset(u0, 15, w22_gs_fmt_16aa5b_sget(u0, 15) + 1) : u0 in
  let u2 = (ilen >= 4 && h0 == 1937339231) ? w22_gs_fmt_16aa5b_sset(u1, 16, w22_gs_fmt_16aa5b_sget(u1, 16) + 1) : u1 in
  let u3 = w22_gs_fmt_16aa5b_sset(u2, 20, 0) in
  let u4 = w22_gs_fmt_16aa5b_sset(u3, 21, 0) in
  w22_gs_fmt_16aa5b_sset(u4, 22, 0);

/// Appends byte c to the current identifier prefix buffer and running hash.
fn push_ident_char(st:int, c:int) -> int =
  let ilen = w22_gs_fmt_16aa5b_sget(st, 20) in
  let u0 = ilen < 4 ? w22_gs_fmt_16aa5b_sset(st, 21, (w22_gs_fmt_16aa5b_sget(st, 21) * 256) + c) :
           (ilen < 6 ? w22_gs_fmt_16aa5b_sset(st, 22, (w22_gs_fmt_16aa5b_sget(st, 22) * 256) + c) : st) in
  w22_gs_fmt_16aa5b_sset(u0, 20, ilen + 1);

/// Records the first non-zero formatter error code in state slot 1.
fn w27_fmt_set_err(st:int, code:int) -> int =
  w22_gs_fmt_16aa5b_sget(st, 1) == 0 ? w22_gs_fmt_16aa5b_sset(st, 1, code) : st;

/// Processes one source byte through the lexer/brace/lint state machine.
fn lint_byte(st:int, c:int) -> int =
  let in_cmt = w22_gs_fmt_16aa5b_sget(st, 9) in
  let in_str = w22_gs_fmt_16aa5b_sget(st, 7) in
  let esc = w22_gs_fmt_16aa5b_sget(st, 8) in
  c == 10 ? (
    let s0 = flush_ident(st) in
    let s1 = w22_gs_fmt_16aa5b_sget(s0, 19) > 0 ? w22_gs_fmt_16aa5b_sset(s0, 12, w22_gs_fmt_16aa5b_sget(s0, 12) + 1) : s0 in
    let s2 = w22_gs_fmt_16aa5b_sset(s1, 19, 0) in
    let s3 = w22_gs_fmt_16aa5b_sset(s2, 9, 0) in
    let s4 = w22_gs_fmt_16aa5b_sset(s3, 10, 0) in
    let s5 = w22_gs_fmt_16aa5b_sset(s4, 2, w22_gs_fmt_16aa5b_sget(s4, 2) + 1) in
    let s6 = w22_gs_fmt_16aa5b_sset(s5, 3, 0) in
    let s7 = in_str == 1 ? w27_fmt_set_err(s6, 11) : s6 in
    let s8 = w22_gs_fmt_16aa5b_sset(s7, 7, 0) in
    let s9 = w22_gs_fmt_16aa5b_sset(s8, 8, 0) in
    w22_gs_fmt_16aa5b_sset(s9, 18, 1)
  ) :
  let s0 = w22_gs_fmt_16aa5b_sset(st, 3, w22_gs_fmt_16aa5b_sget(st, 3) + 1) in
  let s1 = ((c < 32 && c != 9 && c != 13) || c == 127) ? w22_gs_fmt_16aa5b_sset(s0, 13, w22_gs_fmt_16aa5b_sget(s0, 13) + 1) : s0 in
  let s2 = (c == 9 && in_str == 0 && in_cmt == 0) ? w22_gs_fmt_16aa5b_sset(s1, 11, w22_gs_fmt_16aa5b_sget(s1, 11) + 1) : s1 in
  let s3 = (c == 32 || c == 9) ? w22_gs_fmt_16aa5b_sset(s2, 19, w22_gs_fmt_16aa5b_sget(s2, 19) + 1) : (c == 13 ? s2 : w22_gs_fmt_16aa5b_sset(s2, 19, 0)) in
  in_cmt == 1 ? s3 :
  in_str == 1 ? (
    let s4 = w22_gs_fmt_16aa5b_sset(s3, 17, w22_gs_fmt_16aa5b_fnv_step(w22_gs_fmt_16aa5b_sget(s3, 17), c)) in
    esc == 1 ? w22_gs_fmt_16aa5b_sset(s4, 8, 0) :
    c == 92 ? w22_gs_fmt_16aa5b_sset(s4, 8, 1) :
    c == 34 ? w22_gs_fmt_16aa5b_sset(s4, 7, 0) : s4
  ) :
  (c == 47 && w22_gs_fmt_16aa5b_sget(s3, 10) == 1) ? (
    let s4 = flush_ident(s3) in
    let s4b = w22_gs_fmt_16aa5b_sset(s4, 17, w22_gs_fmt_16aa5b_sget(s4, 27)) in
    let s5 = w22_gs_fmt_16aa5b_sset(s4b, 9, 1) in
    w22_gs_fmt_16aa5b_sset(s5, 10, 0)
  ) :
  let s3b = c == 47 ? w22_gs_fmt_16aa5b_sset(s3, 27, w22_gs_fmt_16aa5b_sget(s3, 17)) : s3 in
  let s4 = w22_gs_fmt_16aa5b_sset(s3b, 10, c == 47 ? 1 : 0) in
  (c == 32 || c == 9 || c == 13) ? (
    let s5 = flush_ident(s4) in
    w22_gs_fmt_16aa5b_sget(s5, 18) == 0 ? (let s6 = w22_gs_fmt_16aa5b_sset(s5, 17, w22_gs_fmt_16aa5b_fnv_step(w22_gs_fmt_16aa5b_sget(s5, 17), 32)) in w22_gs_fmt_16aa5b_sset(s6, 18, 1)) : s5
  ) :
  let s5 = w22_gs_fmt_16aa5b_sset(s4, 18, 0) in
  let s6 = w22_gs_fmt_16aa5b_sset(s5, 17, w22_gs_fmt_16aa5b_fnv_step(w22_gs_fmt_16aa5b_sget(s5, 17), c)) in
  c == 34 ? (let s7 = flush_ident(s6) in w22_gs_fmt_16aa5b_sset(s7, 7, 1)) :
  (gfw16_is_ident_char(c) == 1 && (w22_gs_fmt_16aa5b_sget(s6, 20) > 0 || w22_gs_fmt_16aa5b_is_ident_start(c) == 1)) ? push_ident_char(s6, c) :
  let s7 = flush_ident(s6) in
  c == 40 ? w22_gs_fmt_16aa5b_sset(s7, 4, w22_gs_fmt_16aa5b_sget(s7, 4) + 1) :
  c == 41 ? (let d = w22_gs_fmt_16aa5b_sget(s7, 4) - 1 in let s8 = d < 0 ? w27_fmt_set_err(s7, 12) : s7 in w22_gs_fmt_16aa5b_sset(s8, 4, d)) :
  c == 91 ? w22_gs_fmt_16aa5b_sset(s7, 5, w22_gs_fmt_16aa5b_sget(s7, 5) + 1) :
  c == 93 ? (let d = w22_gs_fmt_16aa5b_sget(s7, 5) - 1 in let s8 = d < 0 ? w27_fmt_set_err(s7, 13) : s7 in w22_gs_fmt_16aa5b_sset(s8, 5, d)) :
  c == 123 ? w22_gs_fmt_16aa5b_sset(s7, 6, w22_gs_fmt_16aa5b_sget(s7, 6) + 1) :
  c == 125 ? (let d = w22_gs_fmt_16aa5b_sget(s7, 6) - 1 in let s8 = d < 0 ? w27_fmt_set_err(s7, 14) : s7 in w22_gs_fmt_16aa5b_sset(s8, 6, d)) :
  s7;

/// Feeds source byte at index idx into lint_byte during iterate.
fn lint_step(acc:int, idx:int, st:int) -> int =
  let c = w27_fmt_ub(st + 4096, idx) in
  let u = lint_byte(st, c) in acc + (u & 0);

/// Resets state and lints the first n bytes of the source buffer at st+4096.
fn run_lint(st:int, n:int) -> int =
  let s0 = reset_state(st) in
  let s1 = w22_gs_fmt_16aa5b_sset(s0, 0, n) in
  let lp = iterate(lint_step, n, 0, s1) in
  let s2 = flush_ident(s1 + (lp & 0)) in
  let s3 = w22_gs_fmt_16aa5b_sget(s2, 7) != 0 ? w27_fmt_set_err(s2, 11) : s2 in
  let s4 = w22_gs_fmt_16aa5b_sget(s3, 4) != 0 ? w27_fmt_set_err(s3, 12) : s3 in
  let s5 = w22_gs_fmt_16aa5b_sget(s4, 5) != 0 ? w27_fmt_set_err(s4, 13) : s4 in
  let s6 = w22_gs_fmt_16aa5b_sget(s5, 6) != 0 ? w27_fmt_set_err(s5, 14) : s5 in
  let s7 = w22_gs_fmt_16aa5b_sget(s6, 13) > 0 ? w27_fmt_set_err(s6, 15) : s6 in
  let s8 = (w22_gs_fmt_16aa5b_sget(s7, 16) > 0 && w22_gs_fmt_16aa5b_sget(s7, 15) == 0) ? w27_fmt_set_err(s7, 16) : s7 in
  w22_gs_fmt_16aa5b_sget(s8, 1);

// Output helpers
/// Appends a single byte c to the output buffer at st+1024.
fn w22_gs_fmt_16aa5b_ob_put(st:int, c:int) -> int =
  let p = w22_gs_fmt_16aa5b_sget(st, 25) in
  let u = w27_fmt_wr_b(st + 1024, p, c) in
  w22_gs_fmt_16aa5b_sset(st + (u & 0), 25, p + 1);

/// Appends four consecutive bytes a, b, c, d to the output buffer.
fn w22_gs_fmt_16aa5b_ob_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  w22_gs_fmt_16aa5b_ob_put(w22_gs_fmt_16aa5b_ob_put(w22_gs_fmt_16aa5b_ob_put(w22_gs_fmt_16aa5b_ob_put(st, a), b), c), d);

/// Extracts the next base-10 digit in reverse order into the scratch buffer.
fn w22_gs_fmt_16aa5b_rev_digit_step(acc:int, i:int, st:int) -> int =
  acc < 0 ? acc :
  let cnt = w22_gs_fmt_16aa5b_sget(st, 26) in
  let u0 = w27_fmt_wr_b(st + 1536, cnt, 48 + (acc % 10)) in
  let u1 = w22_gs_fmt_16aa5b_sset(st + (u0 & 0), 26, cnt + 1) in
  let next = acc / 10 in
  next == 0 ? ((0 - 1) + (u1 & 0)) : (next + (u1 & 0));

/// Emits one reversed decimal digit into the output buffer during iterate.
fn w22_gs_fmt_16aa5b_emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = w22_gs_fmt_16aa5b_sget(st, 26) in
  let ch = w27_fmt_ub(st + 1536, cnt - 1 - i) in
  let u = w22_gs_fmt_16aa5b_ob_put(st, ch) in acc + (u & 0);

/// Formats signed integer v in decimal ASCII into the output buffer.
fn w22_gs_fmt_16aa5b_ob_put_int(st:int, v:int) -> int =
  let s0 = v < 0 ? w22_gs_fmt_16aa5b_ob_put(st, 45) : st in
  let av = v < 0 ? (0 - v) : v in
  let s1 = w22_gs_fmt_16aa5b_sset(s0, 26, 0) in
  let r0 = iterate(w22_gs_fmt_16aa5b_rev_digit_step, 22, av, s1) in
  let cnt = w22_gs_fmt_16aa5b_sget(s1 + (r0 & 0), 26) in
  let r1 = iterate(w22_gs_fmt_16aa5b_emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

/// Emits one uppercase/lowercase hexadecimal nibble of acc into the output buffer.
fn hex_nib_step(acc:int, i:int, st:int) -> int =
  let sh = (15 - i) * 4 in
  let nib = (acc >> sh) & 15 in
  let ch = nib < 10 ? (48 + nib) : (87 + nib) in
  let u = w22_gs_fmt_16aa5b_ob_put(st, ch) in acc + (u & 0);

/// Appends 64-bit value v as 16 hexadecimal digits to the output buffer.
fn ob_put_hex16(st:int, v:int) -> int =
  let r = iterate(hex_nib_step, 16, v, st) in st + (r & 0);

effect(write, mmap)
/// Writes the pending output buffer contents to stdout and resets length.
fn w22_gs_fmt_16aa5b_ob_flush(st:int) -> int =
  let n = w22_gs_fmt_16aa5b_sget(st, 25) in
  let w = sys_write(1, st + 1024, n) in
  w22_gs_fmt_16aa5b_sset(st + (w & 0), 25, 0);

effect(write, mmap)
/// Formats and flushes the formatter summary report with exit code rc.
fn w22_gs_fmt_16aa5b_emit_report(st:int, rc:int) -> int =
  let s0 = w22_gs_fmt_16aa5b_sset(st, 25, 0) in
  let s1 = w22_gs_fmt_16aa5b_ob_put4(s0, 71, 83, 95, 70) in
  let s2 = w22_gs_fmt_16aa5b_ob_put4(s1, 77, 84, 95, rc == 0 ? 79 : 69) in
  let s3 = rc == 0 ? w22_gs_fmt_16aa5b_ob_put(s2, 75) : w22_gs_fmt_16aa5b_ob_put(w22_gs_fmt_16aa5b_ob_put(s2, 82), 82) in
  let s4 = w22_gs_fmt_16aa5b_ob_put_int(w22_gs_fmt_16aa5b_ob_put4(s3, 32, 114, 99, 61), rc) in
  let s5 = w22_gs_fmt_16aa5b_ob_put_int(w22_gs_fmt_16aa5b_ob_put4(s4, 32, 102, 110, 61), w22_gs_fmt_16aa5b_sget(s4, 14)) in
  let s6 = w22_gs_fmt_16aa5b_ob_put_int(w22_gs_fmt_16aa5b_ob_put4(s5, 32, 101, 102, 61), w22_gs_fmt_16aa5b_sget(s5, 15)) in
  let s7 = w22_gs_fmt_16aa5b_ob_put_int(w22_gs_fmt_16aa5b_ob_put4(s6, 32, 115, 121, 61), w22_gs_fmt_16aa5b_sget(s6, 16)) in
  let s8 = w22_gs_fmt_16aa5b_ob_put_int(w22_gs_fmt_16aa5b_ob_put4(s7, 32, 116, 98, 61), w22_gs_fmt_16aa5b_sget(s7, 11)) in
  let s9 = w22_gs_fmt_16aa5b_ob_put_int(w22_gs_fmt_16aa5b_ob_put4(s8, 32, 119, 115, 61), w22_gs_fmt_16aa5b_sget(s8, 12)) in
  let s10 = ob_put_hex16(w22_gs_fmt_16aa5b_ob_put4(s9, 32, 102, 112, 61), w22_gs_fmt_16aa5b_sget(s9, 17)) in
  let s11 = w22_gs_fmt_16aa5b_ob_put(s10, 10) in
  let fl = w22_gs_fmt_16aa5b_ob_flush(s11) in rc + (fl & 0);

// Selftest helpers
/// Writes four consecutive bytes a, b, c, d to buf starting at offset off.
fn buf_put4(buf:int, off:int, a:int, b:int, c:int, d:int) -> int =
  let p0 = w27_fmt_wr_b(buf, off, a) in
  let p1 = w27_fmt_wr_b(p0, off + 1, b) in
  let p2 = w27_fmt_wr_b(p1, off + 2, c) in
  let p3 = w27_fmt_wr_b(p2, off + 3, d) in off + 4 + (p3 & 0);

/// Increments the selftest pass counter slot when cond equals 1.
fn w22_gs_fmt_16aa5b_st_check(st:int, cond:int) -> int =
  cond == 1 ? w22_gs_fmt_16aa5b_sset(st, 32, w22_gs_fmt_16aa5b_sget(st, 32) + 1) : w22_gs_fmt_16aa5b_sset(st, 33, w22_gs_fmt_16aa5b_sget(st, 33) + 1);

effect(write, mmap)
/// Runs the built-in formatter/linter selftest suite and reports pass count.
fn w27_fmt_run_selftest(st:int) -> int =
  let s0 = w22_gs_fmt_16aa5b_sset(w22_gs_fmt_16aa5b_sset(st, 32, 0), 33, 0) in
  let b = s0 + 4096 in
  // T1: valid fn f(x)=x+1;
  let o1 = buf_put4(b, 0, 102, 110, 32, 102) in
  let o2 = buf_put4(b, o1, 40, 120, 41, 61) in
  let o3 = buf_put4(b, o2, 120, 43, 49, 59) in
  let r1 = run_lint(s0, o3) in
  let h1 = w22_gs_fmt_16aa5b_sget(s0, 17) in
  let s1 = w22_gs_fmt_16aa5b_st_check(s0, (r1 == 0 && w22_gs_fmt_16aa5b_sget(s0, 14) == 1) ? 1 : 0) in
  // T2: comment + extra spaces -> same canonical token fingerprint
  let p1 = buf_put4(b, 0, 47, 47, 99, 10) in
  let p2 = buf_put4(b, p1, 102, 110, 32, 32) in
  let p3 = buf_put4(b, p2, 102, 40, 120, 41) in
  let p4 = buf_put4(b, p3, 61, 120, 43, 49) in
  let p5 = w27_fmt_wr_b(b, p4, 59) in
  let r2 = run_lint(s1 + (p5 & 0), p4 + 1) in
  let s2 = w22_gs_fmt_16aa5b_st_check(s1, (r2 == 0 && w22_gs_fmt_16aa5b_sget(s1, 17) == h1) ? 1 : 0) in
  // T3: unbalanced '(' -> 12
  let q1 = buf_put4(b, 0, 102, 110, 32, 40) in
  let s3 = w22_gs_fmt_16aa5b_st_check(s2, run_lint(s2, q1) == 12 ? 1 : 0) in
  // T4: unbalanced ']' -> 13
  let q2 = buf_put4(b, 0, 91, 93, 93, 10) in
  let s4 = w22_gs_fmt_16aa5b_st_check(s3, run_lint(s3, q2) == 13 ? 1 : 0) in
  // T5: unbalanced '{' -> 14
  let q3 = buf_put4(b, 0, 123, 32, 49, 10) in
  let s5 = w22_gs_fmt_16aa5b_st_check(s4, run_lint(s4, q3) == 14 ? 1 : 0) in
  // T6: unterminated string -> 11
  let q4 = buf_put4(b, 0, 34, 97, 98, 10) in
  let s6 = w22_gs_fmt_16aa5b_st_check(s5, run_lint(s5, q4) == 11 ? 1 : 0) in
  // T7: parens inside string ignored -> 0
  let q5 = buf_put4(b, 0, 34, 40, 91, 34) in
  let s7 = w22_gs_fmt_16aa5b_st_check(s6, run_lint(s6, q5) == 0 ? 1 : 0) in
  // T8: sys_call without effect -> 16
  let u1 = buf_put4(b, 0, 115, 121, 115, 95) in
  let u2 = buf_put4(b, u1, 101, 120, 105, 116) in
  let r8 = run_lint(s7, u2) in
  let s8 = w22_gs_fmt_16aa5b_st_check(s7, (r8 == 16 && w22_gs_fmt_16aa5b_sget(s7, 16) == 1) ? 1 : 0) in
  // T9: effect + sys_exit -> 0
  let e1 = buf_put4(b, 0, 101, 102, 102, 101) in
  let e2 = buf_put4(b, e1, 99, 116, 32, 115) in
  let e3 = buf_put4(b, e2, 121, 115, 95, 101) in
  let e4 = buf_put4(b, e3, 120, 105, 116, 32) in
  let r9 = run_lint(s8, e4) in
  let s9 = w22_gs_fmt_16aa5b_st_check(s8, (r9 == 0 && w22_gs_fmt_16aa5b_sget(s8, 15) == 1 && w22_gs_fmt_16aa5b_sget(s8, 16) == 1) ? 1 : 0) in
  // T10: control byte 0x01 -> 15
  let c0 = w27_fmt_wr_b(b, 0, 1) in
  let s10 = w22_gs_fmt_16aa5b_st_check(s9, run_lint(s9 + (c0 & 0), 1) == 15 ? 1 : 0) in
  let pass = w22_gs_fmt_16aa5b_sget(s10, 32) in
  let fail = w22_gs_fmt_16aa5b_sget(s10, 33) in
  let o0 = w22_gs_fmt_16aa5b_ob_put4(w22_gs_fmt_16aa5b_sset(s10, 25, 0), 71, 83, 95, 70) in
  let o1 = w22_gs_fmt_16aa5b_ob_put4(o0, 77, 84, 95, 84) in
  let o2 = w22_gs_fmt_16aa5b_ob_put4(o1, 69, 83, 84, 32) in
  let o3 = w22_gs_fmt_16aa5b_ob_put(w22_gs_fmt_16aa5b_ob_put_int(o2, pass), 47) in
  let o4 = w22_gs_fmt_16aa5b_ob_put(w22_gs_fmt_16aa5b_ob_put_int(o3, pass + fail), 10) in
  let fl = w22_gs_fmt_16aa5b_ob_flush(o4) in
  (fail == 0 ? 0 : 1) + (fl & 0);

effect(read, mmap)
/// Reads one chunk from stdin into the source buffer until EOF or capacity.
fn w22_gs_fmt_16aa5b_read_all_step(acc:int, i:int, st:int) -> int =
  w22_gs_fmt_16aa5b_sget(st, 24) != 0 ? acc :
  acc >= 1044480 ? (let u = w22_gs_fmt_16aa5b_sset(st, 24, 1) in acc + (u & 0)) :
  let fd = w22_gs_fmt_16aa5b_sget(st, 23) in
  let rem = 1044480 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(fd, st + 4096 + acc, chunk) in
  n <= 0 ? (let u = w22_gs_fmt_16aa5b_sset(st, 24, 1) in acc + (u & 0)) : acc + n;

/// Returns 1 if the NUL-terminated argument at p equals '--selftest'.
fn w22_gs_fmt_16aa5b_is_selftest_arg(p:int) -> int =
  
  (w27_fmt_ub(p, 0) == 45 && w27_fmt_ub(p, 1) == 45 && w27_fmt_ub(p, 2) == 115 && w27_fmt_ub(p, 3) == 101 && w27_fmt_ub(p, 4) == 108 && w27_fmt_ub(p, 5) == 102 && w27_fmt_ub(p, 6) == 116 && w27_fmt_ub(p, 7) == 101 && w27_fmt_ub(p, 8) == 115 && w27_fmt_ub(p, 9) == 116 && w27_fmt_ub(p, 10) == 0) ? 1 : 0;

effect(openat, read, close, write, mmap, exit_group)
/// Entry point for gs_fmt: handles --selftest or lints/reports on stdin or file.
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(1048576) in
  st < 0 ? sys_exit(201) :
  w22_gs_fmt_16aa5b_is_selftest_arg(cli_argv_ptr(1)) == 1 ? (
    let rc = w27_fmt_run_selftest(st) in
    sys_exit(rc)
  ) :
  argc < 3 ? sys_exit(201) :
  let path = cli_argv_ptr(2) in
  let is_stdin = (w27_fmt_ub(path, 0) == 45 && w27_fmt_ub(path, 1) == 0) ? 1 : 0 in
  let fd = is_stdin == 1 ? 0 : sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? sys_exit(201) :
  let s0 = w22_gs_fmt_16aa5b_sset(w22_gs_fmt_16aa5b_sset(st, 23, fd), 24, 0) in
  let total = iterate(w22_gs_fmt_16aa5b_read_all_step, 64 + (s0 & 0), 0, s0) in
  let cl = is_stdin == 0 ? sys_close(fd) : 0 in
  let rc = run_lint(s0 + (cl & 0), total) in
  let em = w22_gs_fmt_16aa5b_emit_report(s0, rc) in
  sys_exit(em);
