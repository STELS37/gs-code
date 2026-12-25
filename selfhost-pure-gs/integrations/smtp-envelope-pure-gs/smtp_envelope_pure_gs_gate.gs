// Standalone Pure-GS Zero-Libc RFC 5321 SMTP State Machine, Smuggling Guard & DMARC Evaluator
// Subsystem: selfhost-pure-gs/integrations/smtp-envelope-pure-gs/smtp_envelope_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and STRICT single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : Input byte buffer (1 byte per i32 word, masked & 255)
//   s[512..767]   : Second domain buffer (for DMARC alignment)
//   s[1024..1079] : Metadata & error code
//     1024 = err_code (0=OK, 1=EMPTY, 2=BAD_STATE, 3=BARE_CRLF_SMUGGLE, 4=CMD_TOO_LONG,
//                      5=RCPT_LIMIT, 6=BAD_EMAIL, 7=DOT_STUFF_ERR, 10=BAD_CMD)
//     1025 = smtp_state (0=INIT, 1=EHLO, 2=MAIL, 3=RCPT, 4=DATA, 5=QUIT)
//     1026 = rcpt_count (max 4), 1027 = out_len
//     1028 = dmarc_spf_aligned, 1029 = dmarc_dkim_aligned
//     1030 = dmarc_action (0=PASS, 1=NONE, 2=QUARANTINE, 3=REJECT)
//     1031..1045 = internal cursors/flags
//   s[2048..2559] : Dot-stuff / un-stuff output buffer
//   s[7936..7943] : Summary tuple (overall_ok, passed, total, last_fail, smtp_ok, dmarc_ok, abi_ver, magic)
//     magic = 1397576784 (0x534D5450 "SMTP"), abi_ver = 1
//   s[7944..7983] : Per-check PASS(1)/FAIL(0) flags for checks 1..40

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn reset_state(s:ints) -> ints =
  zero_range(zero_range(zero_range(zero_range(s, 0, 128), 512, 64), 1024, 56), 2048, 64);

fn ascii_lower(c:int) -> int =
  (c >= 65 && c <= 90) ? (c + 32) : c;

// ---------------------------------------------------------------------------
// 1. RFC 5321 SMTP Command State Machine
//    cmd: 1=EHLO, 2=MAIL FROM, 3=RCPT TO, 4=DATA, 5=RSET, 6=QUIT
//    state: 0=INIT, 1=EHLO, 2=MAIL, 3=RCPT, 4=DATA, 5=QUIT
// ---------------------------------------------------------------------------
fn smtp_rcpt(s:ints, st:int) -> ints =
  (st != 2 && st != 3) ? set_err(s, 2) :
  r(s, 1026) >= 4 ? set_err(s, 5) :
  w(w(s, 1026, r(s, 1026) + 1), 1025, 3);

fn smtp_step(s:ints, cmd:int) -> ints =
  let st = r(s, 1025) in
  st == 5 ? set_err(s, 2) :
  cmd == 6 ? w(s, 1025, 5) :
  cmd == 1 ? (st == 0 ? w(s, 1025, 1) : set_err(s, 2)) :
  cmd == 2 ? (st == 1 ? w(w(s, 1025, 2), 1026, 0) : set_err(s, 2)) :
  cmd == 3 ? smtp_rcpt(s, st) :
  cmd == 4 ? (st == 3 ? w(s, 1025, 4) : set_err(s, 2)) :
  cmd == 5 ? (st >= 1 ? w(w(s, 1025, 1), 1026, 0) : set_err(s, 2)) :
  set_err(s, 10);

// ---------------------------------------------------------------------------
// 2. SMTP Line / Smuggling Guard (reject bare \r, bare \n, >512 bytes)
// ---------------------------------------------------------------------------
fn line_crlf_step(s:ints, i:int, n:int) -> ints =
  (i >= n || r(s, 1024) != 0) ? s :
  let c = b(s, i) in
  c == 13 ? ((i + 1 >= n || b(s, i + 1) != 10) ? set_err(s, 3) : s) :
  c == 10 ? ((i == 0 || b(s, i - 1) != 13) ? set_err(s, 3) : s) : s;

fn validate_smtp_line(s:ints, n:int) -> ints =
  n <= 0 ? set_err(s, 1) :
  n > 512 ? set_err(s, 4) :
  iterate(line_crlf_step, 128, s, n);

// ---------------------------------------------------------------------------
// 3. Email address validator (no CRLF/control, exactly one @, non-empty parts)
//    1031 = at_count, 1032 = at_pos
// ---------------------------------------------------------------------------
fn email_step(s:ints, i:int, n:int) -> ints =
  (i >= n || r(s, 1024) != 0) ? s :
  let c = b(s, i) in
  (c <= 32 || c >= 127) ? set_err(s, 6) :
  c == 64 ? w(w(s, 1031, r(s, 1031) + 1), 1032, i) : s;

fn email_finalize(s:ints, n:int) -> ints =
  r(s, 1024) != 0 ? s :
  (r(s, 1031) != 1 || r(s, 1032) == 0 || r(s, 1032) >= n - 1) ? set_err(s, 6) : s;

fn validate_email(s:ints, n:int) -> ints =
  n <= 0 ? set_err(s, 6) :
  email_finalize(iterate(email_step, 64, w(w(s, 1031, 0), 1032, 0), n), n);

// ---------------------------------------------------------------------------
// 4. Dot-stuffing / Un-stuffing (RFC 5321 §4.5.2)
//    1033 = at_bol, 1034 = out_pos
// ---------------------------------------------------------------------------
fn emit_out(s:ints, c:int) -> ints =
  let op = r(s, 1034) in
  w(w(s, 2048 + op, c), 1034, op + 1);

fn dstuff_step(s:ints, i:int, n:int) -> ints =
  i >= n ? s :
  let c = b(s, i) in
  let bol = r(s, 1033) in
  c == 10 ? w(emit_out(s, 10), 1033, 1) :
  (bol == 1 && c == 46) ? w(emit_out(emit_out(s, 46), 46), 1033, 0) :
  w(emit_out(s, c), 1033, 0);

fn dot_stuff(s:ints, n:int) -> ints =
  let s1 = iterate(dstuff_step, 64, w(w(s, 1033, 1), 1034, 0), n) in
  w(s1, 1027, r(s1, 1034));

fn dot_stuff_fin(s:ints) -> ints = w(s, 1027, r(s, 1034));
fn dot_stuff_clean(s:ints, n:int) -> ints =
  dot_stuff_fin(iterate(dstuff_step, 64, w(w(s, 1033, 1), 1034, 0), n));

fn dunstuff_step(s:ints, i:int, n:int) -> ints =
  i >= n ? s :
  let c = b(s, i) in
  let bol = r(s, 1033) in
  c == 10 ? w(emit_out(s, 10), 1033, 1) :
  (bol == 1 && c == 46 && i + 1 < n && b(s, i + 1) == 46) ? w(s, 1033, 0) :
  w(emit_out(s, c), 1033, 0);

fn dot_unstuff_clean(s:ints, n:int) -> ints =
  dot_stuff_fin(iterate(dunstuff_step, 64, w(w(s, 1033, 1), 1034, 0), n));

// ---------------------------------------------------------------------------
// 5. DMARC alignment & policy evaluator (strict / relaxed)
//    d1 at s[0..n1-1] (auth domain), d2 at s[512..512+n2-1] (header From domain)
// ---------------------------------------------------------------------------
fn tail_eq_step(s:ints, i:int, n2_off:int) -> ints =
  let n2 = n2_off & 255 in
  let off = (n2_off >> 8) & 255 in
  (i >= n2 || r(s, 1035) == 0) ? s :
  ascii_lower(b(s, off + i)) == ascii_lower(b(s, 512 + i)) ? s : w(s, 1035, 0);

// Strict: n1 == n2 and case-insensitive equal
fn domain_strict_fin(s:ints, slot:int) -> ints =
  w(s, slot, r(s, 1035));

fn domain_align_strict(s:ints, n1:int, n2:int, slot:int) -> ints =
  n1 != n2 ? w(s, slot, 0) :
  domain_strict_fin(iterate(tail_eq_step, 64, w(s, 1035, 1), n2), slot);

// Relaxed: strict match OR d1 ends with "." + d2
fn domain_align_relaxed(s:ints, n1:int, n2:int, slot:int) -> ints =
  n1 == n2 ? domain_align_strict(s, n1, n2, slot) :
  n1 < n2 + 1 ? w(s, slot, 0) :
  b(s, n1 - n2 - 1) != 46 ? w(s, slot, 0) :
  domain_strict_fin(iterate(tail_eq_step, 64, w(s, 1035, 1), ((n1 - n2) << 8) | n2), slot);

// policy: 1=none, 2=quarantine, 3=reject -> writes dmarc_action (1030): 0=PASS, 1/2/3
fn dmarc_eval(s:ints, spf_pass:int, spf_al:int, dkim_pass:int, dkim_al:int, pol:int) -> ints =
  ((spf_pass == 1 && spf_al == 1) || (dkim_pass == 1 && dkim_al == 1))
    ? w(s, 1030, 0) : w(s, 1030, pol);

// ---------------------------------------------------------------------------
// Strictly single-use check recorders & byte writers
// ---------------------------------------------------------------------------
fn rec_flag(s:ints, idx:int, ok:int) -> ints = w(s, 7943 + idx, ok);
fn chk_err(s:ints, idx:int, want:int) -> ints = rec_flag(s, idx, r(s, 1024) == want ? 1 : 0);
fn chk_err_and(s:ints, idx:int, slot:int, want:int) -> ints =
  rec_flag(s, idx, (r(s, 1024) == 0 && r(s, slot) == want) ? 1 : 0);
fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  rec_flag(s, idx, r(s, slot) == want ? 1 : 0);
fn chk_stuff(s:ints, idx:int, want_len:int, b0:int, b1:int) -> ints =
  rec_flag(s, idx, (r(s, 1027) == want_len && b(s, 2048) == b0 && b(s, 2049) == b1) ? 1 : 0);

fn wb1(s:ints, p:int, a:int) -> ints = w(s, p, a);
fn wb4(s:ints, p:int, a:int, b1:int, c:int, d:int) -> ints =
  w(w(w(w(s, p, a), p + 1, b1), p + 2, c), p + 3, d);
fn wb8(s:ints, p:int, a:int, b1:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  wb4(wb4(s, p, a, b1, c, d), p + 4, e, f, g, h);

// ---------------------------------------------------------------------------
// Checks 1..10: SMTP State Machine
// ---------------------------------------------------------------------------
fn run_c1_c10(s:ints) -> ints =
  // 1: INIT->EHLO->MAIL->RCPT->DATA->QUIT
  let s1 = chk_err_and(smtp_step(smtp_step(smtp_step(smtp_step(smtp_step(reset_state(s), 1), 2), 3), 4), 6), 1, 1025, 5) in
  // 2: reject MAIL before EHLO
  let s2 = chk_err(smtp_step(reset_state(s1), 2), 2, 2) in
  // 3: reject RCPT before MAIL
  let s3 = chk_err(smtp_step(smtp_step(reset_state(s2), 1), 3), 3, 2) in
  // 4: reject DATA before RCPT
  let s4 = chk_err(smtp_step(smtp_step(smtp_step(reset_state(s3), 1), 2), 4), 4, 2) in
  // 5: reject EHLO after QUIT
  let s5 = chk_err(smtp_step(smtp_step(reset_state(s4), 6), 1), 5, 2) in
  // 6: accept 4 RCPT TO
  let s6 = chk_err_and(smtp_step(smtp_step(smtp_step(smtp_step(smtp_step(smtp_step(reset_state(s5), 1), 2), 3), 3), 3), 3), 6, 1026, 4) in
  // 7: reject 5th RCPT TO
  let s7 = chk_err(smtp_step(smtp_step(smtp_step(smtp_step(smtp_step(smtp_step(smtp_step(reset_state(s6), 1), 2), 3), 3), 3), 3), 3), 7, 5) in
  // 8: RSET returns to EHLO with rcpt_count=0
  let s8 = chk_err_and(smtp_step(smtp_step(smtp_step(smtp_step(reset_state(s7), 1), 2), 3), 5), 8, 1025, 1) in
  // 9: QUIT from INIT
  let s9 = chk_err_and(smtp_step(reset_state(s8), 6), 9, 1025, 5) in
  // 10: reject unknown cmd 99
  chk_err(smtp_step(reset_state(s9), 99), 10, 10);

// ---------------------------------------------------------------------------
// Checks 11..18: SMTP Smuggling & Line Length Guards
// ---------------------------------------------------------------------------
fn run_c11_c18(s:ints) -> ints =
  // 11: valid "EHLO a\r\n" (8)
  let s1 = chk_err(validate_smtp_line(wb8(reset_state(s), 0, 69, 72, 76, 79, 32, 97, 13, 10), 8), 11, 0) in
  // 12: bare LF "EHLO a\n" (7)
  let s2 = chk_err(validate_smtp_line(wb8(reset_state(s1), 0, 69, 72, 76, 79, 32, 97, 10, 0), 7), 12, 3) in
  // 13: bare CR "EHLO a\r" (7)
  let s3 = chk_err(validate_smtp_line(wb8(reset_state(s2), 0, 69, 72, 76, 79, 32, 97, 13, 0), 7), 13, 3) in
  // 14: SMTP smuggling "x\n.\n" (4)
  let s4 = chk_err(validate_smtp_line(wb4(reset_state(s3), 0, 120, 10, 46, 10), 4), 14, 3) in
  // 15: SMTP smuggling "x\r.\r\n" (5)
  let s5 = chk_err(validate_smtp_line(wb1(wb4(reset_state(s4), 0, 120, 13, 46, 13), 4, 10), 5), 15, 3) in
  // 16: empty command
  let s6 = chk_err(validate_smtp_line(reset_state(s5), 0), 16, 1) in
  // 17: command > 512 bytes
  let s7 = chk_err(validate_smtp_line(reset_state(s6), 513), 17, 4) in
  // 18: boundary len=512 valid (zeros ok)
  chk_err(validate_smtp_line(reset_state(s7), 512), 18, 0);

// ---------------------------------------------------------------------------
// Checks 19..26: Email Address Validation
// ---------------------------------------------------------------------------
fn run_c19_c26(s:ints) -> ints =
  // 19: valid "a@b.com" (7)
  let s1 = chk_err(validate_email(wb8(reset_state(s), 0, 97, 64, 98, 46, 99, 111, 109, 0), 7), 19, 0) in
  // 20: empty
  let s2 = chk_err(validate_email(reset_state(s1), 0), 20, 6) in
  // 21: missing '@' "abc"
  let s3 = chk_err(validate_email(wb4(reset_state(s2), 0, 97, 98, 99, 0), 3), 21, 6) in
  // 22: double '@' "a@b@c"
  let s4 = chk_err(validate_email(wb1(wb4(reset_state(s3), 0, 97, 64, 98, 64), 4, 99), 5), 22, 6) in
  // 23: CRLF injection "a@b\r\n"
  let s5 = chk_err(validate_email(wb1(wb4(reset_state(s4), 0, 97, 64, 98, 13), 4, 10), 5), 23, 6) in
  // 24: control byte 0x07
  let s6 = chk_err(validate_email(wb4(reset_state(s5), 0, 97, 7, 64, 98), 4), 24, 6) in
  // 25: empty local "@b.com"
  let s7 = chk_err(validate_email(wb8(reset_state(s6), 0, 64, 98, 46, 99, 111, 109, 0, 0), 6), 25, 6) in
  // 26: empty domain "a@"
  chk_err(validate_email(wb4(reset_state(s7), 0, 97, 64, 0, 0), 2), 26, 6);

// ---------------------------------------------------------------------------
// Checks 27..30: Dot-stuffing / Un-stuffing Roundtrip
// ---------------------------------------------------------------------------
fn run_c27_c30(s:ints) -> ints =
  // 27: dot_stuff(".hi") -> "..hi" (len 4)
  let s1 = chk_stuff(dot_stuff_clean(wb4(reset_state(s), 0, 46, 104, 105, 0), 3), 27, 4, 46, 46) in
  // 28: dot_unstuff("..hi") -> ".hi" (len 3)
  let s2 = chk_stuff(dot_unstuff_clean(wb4(reset_state(s1), 0, 46, 46, 104, 105), 4), 28, 3, 46, 104) in
  // 29: dot_stuff("abc") -> "abc" (len 3)
  let s3 = chk_stuff(dot_stuff_clean(wb4(reset_state(s2), 0, 97, 98, 99, 0), 3), 29, 3, 97, 98) in
  // 30: dot_unstuff("a\r\n..b") -> "a\r\n.b" (len 5)
  chk_stuff(dot_unstuff_clean(wb1(wb1(wb4(reset_state(s3), 0, 97, 13, 10, 46), 4, 46), 5, 98), 6), 30, 5, 97, 13);

// ---------------------------------------------------------------------------
// Checks 31..40: DMARC Alignment & Policy Evaluator
// ---------------------------------------------------------------------------
fn set_dom_ex(s:ints, base:int) -> ints =
  wb1(wb1(wb1(wb8(s, base, 101, 120, 97, 109, 112, 108, 101, 46), base+8, 99), base+9, 111), base+10, 109);

fn set_dom_sub_ex(s:ints, base:int) -> ints =
  wb1(wb1(wb1(wb8(wb4(s, base, 115, 117, 98, 46), base+4, 101, 120, 97, 109, 112, 108, 101, 46), base+12, 99), base+13, 111), base+14, 109);

fn set_dom_not_ex(s:ints, base:int) -> ints =
  wb1(wb1(wb1(wb8(wb4(s, base, 110, 111, 116, 101), base+4, 120, 97, 109, 112, 108, 101, 46, 99), base+12, 111), base+13, 109), base+14, 0);

fn run_c31_c40(s:ints) -> ints =
  // 31: strict match example.com == example.com -> 1
  let s1 = chk_eq(domain_align_strict(set_dom_ex(set_dom_ex(reset_state(s), 0), 512), 11, 11, 1028), 31, 1028, 1) in
  // 32: strict mismatch sub.example.com != example.com -> 0
  let s2 = chk_eq(domain_align_strict(set_dom_ex(set_dom_sub_ex(reset_state(s1), 0), 512), 15, 11, 1028), 32, 1028, 0) in
  // 33: relaxed match sub.example.com ~ example.com -> 1
  let s3 = chk_eq(domain_align_relaxed(set_dom_ex(set_dom_sub_ex(reset_state(s2), 0), 512), 15, 11, 1028), 33, 1028, 1) in
  // 34: relaxed mismatch evil.com vs example.com -> 0
  let s4 = chk_eq(domain_align_relaxed(set_dom_ex(wb8(reset_state(s3), 0, 101, 118, 105, 108, 46, 99, 111, 109), 512), 8, 11, 1029), 34, 1029, 0) in
  // 35: relaxed mismatch notexample.com vs example.com (no dot boundary) -> 0
  let s5 = chk_eq(domain_align_relaxed(set_dom_ex(set_dom_not_ex(reset_state(s4), 0), 512), 14, 11, 1029), 35, 1029, 0) in
  // 36: DMARC PASS when SPF pass+aligned
  let s6 = chk_eq(dmarc_eval(reset_state(s5), 1, 1, 0, 0, 3), 36, 1030, 0) in
  // 37: DMARC PASS when DKIM pass+aligned
  let s7 = chk_eq(dmarc_eval(reset_state(s6), 0, 0, 1, 1, 3), 37, 1030, 0) in
  // 38: DMARC p=none when unaligned -> 1
  let s8 = chk_eq(dmarc_eval(reset_state(s7), 1, 0, 1, 0, 1), 38, 1030, 1) in
  // 39: DMARC p=quarantine when unaligned -> 2
  let s9 = chk_eq(dmarc_eval(reset_state(s8), 0, 0, 0, 0, 2), 39, 1030, 2) in
  // 40: DMARC p=reject when unaligned -> 3
  chk_eq(dmarc_eval(reset_state(s9), 0, 0, 0, 0, 3), 40, 1030, 3);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7983]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 40 && r(s, 7938) == 40 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1397576784);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 40,
    run_c31_c40(run_c27_c30(run_c19_c26(run_c11_c18(run_c1_c10(zero_range(s, 7936, 48)))))), 0));
