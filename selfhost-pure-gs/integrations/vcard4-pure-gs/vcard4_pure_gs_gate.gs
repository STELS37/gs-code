// Standalone Pure-GS Zero-Libc RFC 6350 vCard 4.0 Parser & Security Guard
// Subsystem: selfhost-pure-gs/integrations/vcard4-pure-gs/vcard4_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and STRICT single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : Input byte buffer (1 byte per i32 word, masked & 255)
//   s[1024..1079] : Metadata, envelope state & error codes
//     1024 = err_code (0=OK, 1=BARE_CR_LF, 2=EMPTY, 3=BAD_ESCAPE, 4=ENVELOPE,
//                      5=BAD_VERSION, 6=MISSING_FN, 7=BAD_PARAM, 8=CTRL_BYTE,
//                      9=LINE_TOO_LONG, 10=FIELD_TOO_LONG, 11=TOO_MANY_PROPS,
//                      12=FORMULA_INJECTION, 13=BAD_EMAIL)
//     1025 = out_len, 1026 = skip_flag, 1027 = state (0=INIT, 1=IN_VCARD, 2=ENDED)
//     1028 = has_version, 1029 = has_fn, 1030 = prop_count
//     1031 = quote_open, 1032 = email_at_count, 1033 = pos
//   s[2048..2559] : Unfold / escape / unescape output buffer
//   s[7936..7943] : Summary tuple (overall_ok, passed, total, last_fail, parse_ok, sec_ok, abi_ver, magic)
//     magic = 1447244848 (0x56433430 "VC40"), abi_ver = 1
//   s[7944..7983] : Per-check PASS(1)/FAIL(0) flags for checks 1..40

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn reset_state(s:ints) -> ints =
  zero_range(zero_range(zero_range(s, 0, 128), 1024, 56), 2048, 64);

fn wb1(s:ints, off:int, c0:int) -> ints = w(s, off, c0 & 255);
fn wb4(s:ints, off:int, a:int, c1:int, c2:int, c3:int) -> ints =
  wb1(wb1(wb1(wb1(s, off, a), off+1, c1), off+2, c2), off+3, c3);
fn wb8(s:ints, off:int, a:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> ints =
  wb4(wb4(s, off, a, c1, c2, c3), off+4, c4, c5, c6, c7);

fn emit1(s:ints, c:int) -> ints =
  let o = r(s, 1025) in w(w(s, 2048 + o, c & 255), 1025, o + 1);

fn emit2(s:ints, c0:int, c1:int) -> ints = emit1(emit1(s, c0), c1);

// ---------------------------------------------------------------------------
// 1. RFC 6350 Content-Line Unfolding (\r\n SP / \r\n HTAB) + Bare CR/LF Guard
// ---------------------------------------------------------------------------
fn unfold_step(s:ints, i:int, n:int) -> ints =
  let pos = r(s, 1033) in
  (r(s, 1024) != 0 || pos >= n) ? s :
  let c = b(s, pos) in
  let nxt = pos + 1 < n ? b(s, pos + 1) : 0 in
  let n2 = pos + 2 < n ? b(s, pos + 2) : 0 in
  (c == 10) ? set_err(s, 1) :
  (c == 13 && nxt != 10) ? set_err(s, 1) :
  (c == 13 && nxt == 10 && (n2 == 32 || n2 == 9)) ? w(s, 1033, pos + 3) :
  (c == 13 && nxt == 10) ? w(emit2(s, 13, 10), 1033, pos + 2) :
  w(emit1(s, c), 1033, pos + 1);

fn unfold_lines(s:ints, n:int) -> ints =
  n == 0 ? set_err(s, 2) :
  iterate(unfold_step, 64, w(w(s, 1025, 0), 1033, 0), n);

// ---------------------------------------------------------------------------
// 2. RFC 6350 Text Unescape / Escape (\n, \,, \;, \\)
// ---------------------------------------------------------------------------
fn unesc_step(s:ints, i:int, n:int) -> ints =
  let pos = r(s, 1033) in
  (r(s, 1024) != 0 || pos >= n) ? s :
  let c = b(s, pos) in
  c != 92 ? w(emit1(s, c), 1033, pos + 1) :
  pos + 1 >= n ? set_err(s, 3) :
  let e = b(s, pos + 1) in
  e == 110 ? w(emit1(s, 10), 1033, pos + 2) :
  e == 44  ? w(emit1(s, 44), 1033, pos + 2) :
  e == 59  ? w(emit1(s, 59), 1033, pos + 2) :
  e == 92  ? w(emit1(s, 92), 1033, pos + 2) :
  set_err(s, 3);

fn unescape_text(s:ints, n:int) -> ints =
  iterate(unesc_step, 64, w(w(s, 1025, 0), 1033, 0), n);

fn esc_step(s:ints, i:int, n:int) -> ints =
  (i >= n || r(s, 1024) != 0) ? s :
  let c = b(s, i) in
  c == 10 ? emit2(s, 92, 110) :
  c == 44 ? emit2(s, 92, 44) :
  c == 59 ? emit2(s, 92, 59) :
  c == 92 ? emit2(s, 92, 92) :
  emit1(s, c);

fn escape_text(s:ints, n:int) -> ints =
  iterate(esc_step, 64, w(s, 1025, 0), n);

// ---------------------------------------------------------------------------
// 3. vCard 4.0 Envelope & Property State Machine
//    op: 1=BEGIN, 2=VERSION, 3=FN, 4=N/EMAIL/TEL/ORG/UID, 5=END
// ---------------------------------------------------------------------------
fn vc_step(s:ints, op:int, ver:int) -> ints =
  let st = r(s, 1027) in
  op == 1 ? (st == 0 ? w(s, 1027, 1) : set_err(s, 4)) :
  op == 2 ? ((st != 1 || r(s, 1028) != 0) ? set_err(s, 4) :
             ver != 40 ? set_err(s, 5) : w(s, 1028, 1)) :
  op == 3 ? (st != 1 ? set_err(s, 4) :
             w(w(s, 1029, 1), 1030, r(s, 1030) + 1)) :
  op == 4 ? (st != 1 ? set_err(s, 4) : w(s, 1030, r(s, 1030) + 1)) :
  op == 5 ? (st != 1 ? set_err(s, 4) :
             r(s, 1028) == 0 ? set_err(s, 5) :
             r(s, 1029) == 0 ? set_err(s, 6) : w(s, 1027, 2)) :
  set_err(s, 4);

fn check_limits(s:ints, line_len:int, val_len:int, prop_cnt:int) -> ints =
  line_len > 256 ? set_err(s, 9) :
  val_len > 128 ? set_err(s, 10) :
  prop_cnt > 32 ? set_err(s, 11) : s;

// ---------------------------------------------------------------------------
// 4. Security Guards: Param quoting, Formula Injection, EMAIL & TEL
// ---------------------------------------------------------------------------
fn param_step(s:ints, i:int, n:int) -> ints =
  (i >= n || r(s, 1024) != 0) ? s :
  let c = b(s, i) in
  (c < 32 || c == 127) ? set_err(s, 8) :
  c == 34 ? w(s, 1031, 1 - r(s, 1031)) : s;

fn check_param(s:ints, n:int) -> ints =
  let s1 = iterate(param_step, 64, w(s, 1031, 0), n) in
  r(s1, 1024) != 0 ? s1 :
  r(s1, 1031) != 0 ? set_err(s1, 7) : s1;

fn check_safe_text(s:ints, n:int) -> ints =
  n == 0 ? set_err(s, 2) :
  let c0 = b(s, 0) in
  (c0 == 61 || c0 == 43 || c0 == 45 || c0 == 64) ? set_err(s, 12) : s;

fn email_step(s:ints, i:int, n:int) -> ints =
  (i >= n || r(s, 1024) != 0) ? s :
  let c = b(s, i) in
  (c < 32 || c == 127) ? set_err(s, 8) :
  c == 64 ? w(s, 1032, r(s, 1032) + 1) : s;

fn check_email(s:ints, n:int) -> ints =
  n < 3 ? set_err(s, 13) :
  let s1 = iterate(email_step, 64, w(s, 1032, 0), n) in
  r(s1, 1024) != 0 ? s1 :
  r(s1, 1032) != 1 ? set_err(s1, 13) : s1;

fn tel_step(s:ints, i:int, n:int) -> ints =
  (i >= n || r(s, 1024) != 0) ? s :
  let c = b(s, i) in
  (c < 32 || c == 127) ? set_err(s, 8) : s;

fn check_tel(s:ints, n:int) -> ints =
  n == 0 ? set_err(s, 2) :
  iterate(tel_step, 64, s, n);

// ---------------------------------------------------------------------------
// Assertion helpers
// ---------------------------------------------------------------------------
fn chk1(s:ints, idx:int, sl:int, e:int) -> ints =
  w(s, 7943 + idx, r(s, sl) == e ? 1 : 0);

fn chk2(s:ints, idx:int, s1:int, e1:int, s2:int, e2:int) -> ints =
  w(s, 7943 + idx, (r(s, s1) == e1 && r(s, s2) == e2) ? 1 : 0);

fn chk3(s:ints, idx:int, s1:int, e1:int, s2:int, e2:int, s3:int, e3:int) -> ints =
  w(s, 7943 + idx, (r(s, s1) == e1 && r(s, s2) == e2 && r(s, s3) == e3) ? 1 : 0);

// Checks 1..8: Unfolding & bare CR/LF
fn run_c1_c8(s:ints) -> ints =
  let s1 = chk3(unfold_lines(wb8(reset_state(s), 0, 65,66,13,10,32,67,68,0), 7), 1, 1024, 0, 1025, 4, 2050, 67) in
  let s2 = chk3(unfold_lines(wb8(reset_state(s1), 0, 65,66,13,10,9,67,68,0), 7), 2, 1024, 0, 1025, 4, 2050, 67) in
  let s3 = chk3(unfold_lines(wb1(wb8(reset_state(s2), 0, 65,13,10,32,66,13,10,9), 8, 67), 9), 3, 1024, 0, 1025, 3, 2050, 67) in
  let s4 = chk2(unfold_lines(wb8(reset_state(s3), 0, 65,66,13,10,67,68,0,0), 6), 4, 1024, 0, 1025, 6) in
  let s5 = chk1(unfold_lines(wb8(reset_state(s4), 0, 65,66,10,67,68,0,0,0), 5), 5, 1024, 1) in
  let s6 = chk1(unfold_lines(wb8(reset_state(s5), 0, 65,66,13,67,68,0,0,0), 5), 6, 1024, 1) in
  let s7 = chk1(unfold_lines(wb4(reset_state(s6), 0, 65,66,13,0), 3), 7, 1024, 1) in
  chk1(unfold_lines(reset_state(s7), 0), 8, 1024, 2);

// Checks 9..16: Escape / unescape RFC 6350
fn run_c9_c16(s:ints) -> ints =
  let s1 = chk3(unescape_text(wb4(reset_state(s), 0, 92,110,0,0), 2), 9, 1024, 0, 1025, 1, 2048, 10) in
  let s2 = chk3(unescape_text(wb4(reset_state(s1), 0, 92,44,0,0), 2), 10, 1024, 0, 1025, 1, 2048, 44) in
  let s3 = chk3(unescape_text(wb4(reset_state(s2), 0, 92,59,0,0), 2), 11, 1024, 0, 1025, 1, 2048, 59) in
  let s4 = chk3(unescape_text(wb4(reset_state(s3), 0, 92,92,0,0), 2), 12, 1024, 0, 1025, 1, 2048, 92) in
  let s5 = chk1(unescape_text(wb4(reset_state(s4), 0, 92,120,0,0), 2), 13, 1024, 3) in
  let s6 = chk1(unescape_text(wb4(reset_state(s5), 0, 97,92,0,0), 2), 14, 1024, 3) in
  let s7 = chk3(escape_text(wb4(reset_state(s6), 0, 44,0,0,0), 1), 15, 1024, 0, 1025, 2, 2049, 44) in
  chk3(escape_text(wb4(reset_state(s7), 0, 59,92,10,0), 3), 16, 1024, 0, 1025, 6, 2053, 110);

// Checks 17..24: Envelope & property state machine
fn run_c17_c24(s:ints) -> ints =
  let s1 = chk3(vc_step(vc_step(vc_step(vc_step(reset_state(s), 1, 0), 2, 40), 3, 0), 5, 0), 17, 1024, 0, 1027, 2, 1030, 1) in
  let s2 = chk3(vc_step(vc_step(vc_step(vc_step(vc_step(vc_step(vc_step(vc_step(vc_step(reset_state(s1), 1, 0), 2, 40), 3, 0), 4, 0), 4, 0), 4, 0), 4, 0), 4, 0), 5, 0), 18, 1024, 0, 1027, 2, 1030, 6) in
  let s3 = chk1(vc_step(reset_state(s2), 2, 40), 19, 1024, 4) in
  let s4 = chk1(vc_step(vc_step(reset_state(s3), 1, 0), 2, 30), 20, 1024, 5) in
  let s5 = chk1(vc_step(vc_step(vc_step(reset_state(s4), 1, 0), 2, 40), 5, 0), 21, 1024, 6) in
  let s6 = chk1(vc_step(vc_step(reset_state(s5), 1, 0), 1, 0), 22, 1024, 4) in
  let s7 = chk1(vc_step(vc_step(vc_step(vc_step(vc_step(reset_state(s6), 1, 0), 2, 40), 3, 0), 5, 0), 4, 0), 23, 1024, 4) in
  chk1(vc_step(vc_step(vc_step(reset_state(s7), 1, 0), 2, 40), 2, 40), 24, 1024, 4);

// Checks 25..30: Parameter quoting & anti-DoS limits
fn run_c25_c30(s:ints) -> ints =
  let s1 = chk1(check_param(wb8(reset_state(s), 0, 84,61,34,119,111,114,107,34), 8), 25, 1024, 0) in
  let s2 = chk1(check_param(wb8(reset_state(s1), 0, 84,61,34,119,111,114,107,0), 7), 26, 1024, 7) in
  let s3 = chk1(check_param(wb4(reset_state(s2), 0, 84,61,7,0), 3), 27, 1024, 8) in
  let s4 = chk1(check_limits(reset_state(s3), 257, 10, 1), 28, 1024, 9) in
  let s5 = chk1(check_limits(reset_state(s4), 100, 129, 1), 29, 1024, 10) in
  chk1(check_limits(reset_state(s5), 100, 10, 33), 30, 1024, 11);

// Checks 31..40: Formula injection, EMAIL & TEL guards
fn run_c31_c40(s:ints) -> ints =
  let s1 = chk1(check_safe_text(wb8(reset_state(s), 0, 65,108,105,99,101,0,0,0), 5), 31, 1024, 0) in
  let s2 = chk1(check_safe_text(wb4(reset_state(s1), 0, 61,49,43,49), 4), 32, 1024, 12) in
  let s3 = chk1(check_safe_text(wb4(reset_state(s2), 0, 43,49,50,0), 3), 33, 1024, 12) in
  let s4 = chk1(check_safe_text(wb4(reset_state(s3), 0, 45,49,50,0), 3), 34, 1024, 12) in
  let s5 = chk1(check_safe_text(wb4(reset_state(s4), 0, 64,97,0,0), 2), 35, 1024, 12) in
  let s6 = chk1(check_email(wb8(reset_state(s5), 0, 97,64,98,46,99,111,0,0), 6), 36, 1024, 0) in
  let s7 = chk1(check_email(wb8(reset_state(s6), 0, 97,7,64,98,46,99,0,0), 6), 37, 1024, 8) in
  let s8 = chk1(check_email(wb8(reset_state(s7), 0, 97,98,46,99,111,0,0,0), 5), 38, 1024, 13) in
  let s9 = chk1(check_tel(wb8(reset_state(s8), 0, 43,49,53,53,53,48,49,0), 7), 39, 1024, 0) in
  chk1(check_tel(wb8(reset_state(s9), 0, 43,49,53,53,53,0,49,0), 7), 40, 1024, 8);

fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 40 && r(s, 7938) == 40 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1447244848);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 40,
    run_c31_c40(run_c25_c30(run_c17_c24(run_c9_c16(run_c1_c8(zero_range(s, 7936, 48)))))), 0));
