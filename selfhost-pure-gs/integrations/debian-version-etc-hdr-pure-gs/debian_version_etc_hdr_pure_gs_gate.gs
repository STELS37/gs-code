// debian_version_etc_hdr_pure_gs_gate.gs
// Standalone pure-GS zero-libc static ELF64 Linux /etc/debian_version validator gate.
// Accepts:
//   1. Dotted numeric release: <maj>[.<min>[.<patch>]][~<pre>|+<ext>] (no leading zeros)
//   2. Suite/codename: <suite>[/<subsuite>] (allowlisted Debian/Ubuntu codenames & suites)
// Rules: single non-empty line (<= 64 B), optional trailing LF/CRLF.
// Rejects: empty, extra lines, spaces, malformed dots/leading zeros/suffixes,
//          unknown suite/subsuite, bare CR, control bytes, DEL.
// Magic: 1145389654 ("DEBV")

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 1000003;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_lower(b:int) -> int = (b >= 97 && b <= 122) ? 1 : 0;
fn is_upper(b:int) -> int = (b >= 65 && b <= 90) ? 1 : 0;
fn is_alnum(b:int) -> int = (is_lower(b) == 1 || is_upper(b) == 1 || is_digit(b) == 1) ? 1 : 0;
fn is_suf_ch(b:int) -> int = (is_alnum(b) == 1 || b == 46 || b == 95 || b == 45) ? 1 : 0;
fn is_bad_ctrl(b:int) -> int = ((b >= 0 && b < 32 && b != 10 && b != 13) || b == 127) ? 1 : 0;

fn is_suite(hv:int, n:int) -> int = ((n == 8 && hv == 5357) || (n == 8 && hv == 919229) || (n == 6 && hv == 240690) || (n == 7 && hv == 993292) || (n == 6 && hv == 496070) || (n == 6 && hv == 14490) || (n == 6 && hv == 499354) || (n == 5 && hv == 618644) || (n == 3 && hv == 113870) || (n == 6 && hv == 457949) || (n == 9 && hv == 113813) || (n == 7 && hv == 418483) || (n == 8 && hv == 764073) || (n == 12 && hv == 988991) || (n == 5 && hv == 991426) || (n == 5 && hv == 890902) || (n == 5 && hv == 603906)) ? 1 : 0;
fn is_subsuite(hv:int, n:int) -> int = ((n == 3 && hv == 113870) || (n == 7 && hv == 418483) || (n == 8 && hv == 764073)) ? 1 : 0;

// Slots:
//   0: err (0=OK, 1=CTRL, 2=BAD_NUM, 3=BAD_SUITE, 4=BAD_SUB, 5=BAD_SUFFIX,
//           6=EMPTY, 7=EXTRA_LINE, 8=BARE_CR, 9=TOO_LONG, 10=BAD_CHAR)
//   1: mode (0=init, 1=NUM, 2=NUM_SUFFIX, 3=SUITE, 4=SUBSUITE, 5=DONE_EOL)
//   2: num_st (0=expect_first_digit, 1=zero, 2=digits)
//   3: num_parts (1..3)
//   4: tok_hash
//   5: tok_len
//   6: saw_cr
//   7: saw_body (0/1)

fn num_ok_end(nst:int) -> int = (nst == 1 || nst == 2) ? 1 : 0;

fn step_num(s:ints, b:int) -> ints =
  let nst = r(s, 2) in
  let parts = r(s, 3) in
  let e0 = r(s, 0) in
  (b == 46) ?
    ((num_ok_end(nst) == 1 && parts < 3) ?
     let s1 = w(s, 2, 0) in
     w(s1, 3, parts + 1) :
     w(s, 0, (e0 == 0) ? 2 : e0)) :
  (b == 126 || b == 43) ?
    ((num_ok_end(nst) == 1) ?
     let s1 = w(s, 1, 2) in
     w(s1, 5, 0) :
     w(s, 0, (e0 == 0) ? 2 : e0)) :
  (nst == 0 && b == 48) ? w(s, 2, 1) :
  (nst == 0 && is_digit(b) == 1) ? w(s, 2, 2) :
  (nst == 2 && is_digit(b) == 1) ? s :
  w(s, 0, (e0 == 0) ? 2 : e0);

fn step_suffix(s:ints, b:int) -> ints =
  let n = r(s, 5) in
  let ok = (is_suf_ch(b) == 1 && n < 24) ? 1 : 0 in
  let e0 = r(s, 0) in
  let s1 = w(s, 0, (e0 != 0) ? e0 : (ok == 0) ? 5 : 0) in
  w(s1, 5, (ok == 1) ? (n + 1) : n);

fn step_suite(s:ints, b:int) -> ints =
  let hv = r(s, 4) in
  let n = r(s, 5) in
  let e0 = r(s, 0) in
  (b == 47) ?
    ((is_suite(hv, n) == 1) ?
     let s1 = w(s, 1, 4) in
     let s2 = w(s1, 4, 0) in
     w(s2, 5, 0) :
     w(s, 0, (e0 == 0) ? 3 : e0)) :
  (is_lower(b) == 1 && n < 16) ?
    let s1 = w(s, 4, hstep(hv, b)) in
    w(s1, 5, n + 1) :
  w(s, 0, (e0 == 0) ? 3 : e0);

fn step_sub(s:ints, b:int) -> ints =
  let hv = r(s, 4) in
  let n = r(s, 5) in
  let e0 = r(s, 0) in
  (is_lower(b) == 1 && n < 16) ?
    let s1 = w(s, 4, hstep(hv, b)) in
    w(s1, 5, n + 1) :
  w(s, 0, (e0 == 0) ? 4 : e0);

fn step_init(s:ints, b:int) -> ints =
  let e0 = r(s, 0) in
  let s0 = w(s, 7, 1) in
  (is_digit(b) == 1) ?
    let s1 = w(s0, 1, 1) in
    let s2 = w(s1, 2, (b == 48) ? 1 : 2) in
    w(s2, 3, 1) :
  (is_lower(b) == 1) ?
    let s1 = w(s0, 1, 3) in
    let s2 = w(s1, 4, hstep(0, b)) in
    w(s2, 5, 1) :
  w(s0, 0, (e0 == 0) ? 10 : e0);

fn check_end(s:ints) -> ints =
  let m = r(s, 1) in
  let e0 = r(s, 0) in
  let ne = (e0 != 0) ? e0 :
           (r(s, 7) == 0) ? 6 :
           (m == 1 && num_ok_end(r(s, 2)) == 0) ? 2 :
           (m == 2 && r(s, 5) == 0) ? 5 :
           (m == 3 && is_suite(r(s, 4), r(s, 5)) == 0) ? 3 :
           (m == 4 && is_subsuite(r(s, 4), r(s, 5)) == 0) ? 4 :
           0 in
  w(s, 0, ne);

fn handle_eol(s:ints) -> ints =
  let m = r(s, 1) in
  let s0 = w(s, 6, 0) in
  (m == 5) ? w(s0, 0, (r(s0, 0) == 0) ? 7 : r(s0, 0)) :
  let s1 = check_end(s0) in
  w(s1, 1, 5);

fn feed_body(s:ints, b:int) -> ints =
  let m = r(s, 1) in
  let e0 = r(s, 0) in
  (m == 5) ? w(s, 0, (e0 == 0) ? 7 : e0) :
  (m == 0) ? step_init(s, b) :
  (m == 1) ? step_num(s, b) :
  (m == 2) ? step_suffix(s, b) :
  (m == 3) ? step_suite(s, b) :
  step_sub(s, b);

fn feed_byte(s:ints, b:int) -> ints =
  let e0 = r(s, 0) in
  let cr = r(s, 6) in
  (e0 != 0) ? s :
  (is_bad_ctrl(b) == 1) ? w(s, 0, 1) :
  (cr == 1 && b != 10) ? w(s, 0, 8) :
  (b == 13) ? w(s, 6, 1) :
  (b == 10) ? handle_eol(s) :
  feed_body(s, b);

fn clear_state(s:ints, i:int) -> ints = w(s, i, 0);
fn validate_step(s:ints, i:int) -> ints =
  let b = r(s, 1000 + i) in
  feed_byte(s, b);

fn validate_doc(s:ints, doc_len:int) -> ints =
  let s0 = iterate(clear_state, 16, s) in
  let s1 = (doc_len > 64) ? w(s0, 0, 9) : iterate(validate_step, doc_len, s0) in
  let cr_e = (r(s1, 0) == 0 && r(s1, 6) == 1) ? 8 : r(s1, 0) in
  let s2 = w(s1, 0, cr_e) in
  (r(s2, 0) == 0 && r(s2, 1) != 5) ? check_end(s2) : s2;

fn run_vec(s:ints, idx:int, doc_len:int, want_ok:int) -> ints =
  let s1 = validate_doc(s, doc_len) in
  let err = r(s1, 0) in
  let ok = (want_ok == 1) ? (err == 0 ? 1 : 0) : (err != 0 ? 1 : 0) in
  let s2 = w(s1, 3000 + idx, ok) in
  w(s2, 3100 + idx, err);

fn clr_buf(s:ints, i:int) -> ints = w(s, 1000 + i, 0);
fn p(s:ints, off:int, b:int) -> ints = w(s, 1000 + off, b);

// vec 0: bookworm_12_8 (want_ok=1)
fn vec_0(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 50) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 56) in
  let c4 = p(c3, 4, 10) in
  run_vec(c4, 0, 5, 1);

// vec 1: bookworm_12_8_1 (want_ok=1)
fn vec_1(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 50) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 56) in
  let c4 = p(c3, 4, 46) in
  let c5 = p(c4, 5, 49) in
  let c6 = p(c5, 6, 10) in
  run_vec(c6, 1, 7, 1);

// vec 2: major_only_12 (want_ok=1)
fn vec_2(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 50) in
  let c2 = p(c1, 2, 10) in
  run_vec(c2, 2, 3, 1);

// vec 3: zero_maj (want_ok=1)
fn vec_3(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 10) in
  run_vec(c1, 3, 2, 1);

// vec 4: zero_minor (want_ok=1)
fn vec_4(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 50) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 48) in
  let c4 = p(c3, 4, 10) in
  run_vec(c4, 4, 5, 1);

// vec 5: zero_patch (want_ok=1)
fn vec_5(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 48) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 49) in
  let c4 = p(c3, 4, 51) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 10) in
  run_vec(c7, 5, 8, 1);

// vec 6: no_nl (want_ok=1)
fn vec_6(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 50) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 55) in
  run_vec(c3, 6, 4, 1);

// vec 7: crlf (want_ok=1)
fn vec_7(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 50) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 54) in
  let c4 = p(c3, 4, 13) in
  let c5 = p(c4, 5, 10) in
  run_vec(c5, 7, 6, 1);

// vec 8: tilde_rc1 (want_ok=1)
fn vec_8(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 51) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 48) in
  let c4 = p(c3, 4, 126) in
  let c5 = p(c4, 5, 114) in
  let c6 = p(c5, 6, 99) in
  let c7 = p(c6, 7, 49) in
  let c8 = p(c7, 8, 10) in
  run_vec(c8, 8, 9, 1);

// vec 9: plus_deb12u1 (want_ok=1)
fn vec_9(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 50) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 53) in
  let c4 = p(c3, 4, 43) in
  let c5 = p(c4, 5, 100) in
  let c6 = p(c5, 6, 101) in
  let c7 = p(c6, 7, 98) in
  let c8 = p(c7, 8, 49) in
  let c9 = p(c8, 9, 50) in
  let c10 = p(c9, 10, 117) in
  let c11 = p(c10, 11, 49) in
  let c12 = p(c11, 12, 10) in
  run_vec(c12, 9, 13, 1);

// vec 10: trixie_sid (want_ok=1)
fn vec_10(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 116) in
  let c1 = p(c0, 1, 114) in
  let c2 = p(c1, 2, 105) in
  let c3 = p(c2, 3, 120) in
  let c4 = p(c3, 4, 105) in
  let c5 = p(c4, 5, 101) in
  let c6 = p(c5, 6, 47) in
  let c7 = p(c6, 7, 115) in
  let c8 = p(c7, 8, 105) in
  let c9 = p(c8, 9, 100) in
  let c10 = p(c9, 10, 10) in
  run_vec(c10, 10, 11, 1);

// vec 11: bookworm_sid (want_ok=1)
fn vec_11(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 98) in
  let c1 = p(c0, 1, 111) in
  let c2 = p(c1, 2, 111) in
  let c3 = p(c2, 3, 107) in
  let c4 = p(c3, 4, 119) in
  let c5 = p(c4, 5, 111) in
  let c6 = p(c5, 6, 114) in
  let c7 = p(c6, 7, 109) in
  let c8 = p(c7, 8, 47) in
  let c9 = p(c8, 9, 115) in
  let c10 = p(c9, 10, 105) in
  let c11 = p(c10, 11, 100) in
  let c12 = p(c11, 12, 10) in
  run_vec(c12, 11, 13, 1);

// vec 12: forky_sid_crlf (want_ok=1)
fn vec_12(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 102) in
  let c1 = p(c0, 1, 111) in
  let c2 = p(c1, 2, 114) in
  let c3 = p(c2, 3, 107) in
  let c4 = p(c3, 4, 121) in
  let c5 = p(c4, 5, 47) in
  let c6 = p(c5, 6, 115) in
  let c7 = p(c6, 7, 105) in
  let c8 = p(c7, 8, 100) in
  let c9 = p(c8, 9, 13) in
  let c10 = p(c9, 10, 10) in
  run_vec(c10, 12, 11, 1);

// vec 13: noble_sid (want_ok=1)
fn vec_13(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 110) in
  let c1 = p(c0, 1, 111) in
  let c2 = p(c1, 2, 98) in
  let c3 = p(c2, 3, 108) in
  let c4 = p(c3, 4, 101) in
  let c5 = p(c4, 5, 47) in
  let c6 = p(c5, 6, 115) in
  let c7 = p(c6, 7, 105) in
  let c8 = p(c7, 8, 100) in
  let c9 = p(c8, 9, 10) in
  run_vec(c9, 13, 10, 1);

// vec 14: jammy_sid (want_ok=1)
fn vec_14(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 106) in
  let c1 = p(c0, 1, 97) in
  let c2 = p(c1, 2, 109) in
  let c3 = p(c2, 3, 109) in
  let c4 = p(c3, 4, 121) in
  let c5 = p(c4, 5, 47) in
  let c6 = p(c5, 6, 115) in
  let c7 = p(c6, 7, 105) in
  let c8 = p(c7, 8, 100) in
  let c9 = p(c8, 9, 10) in
  run_vec(c9, 14, 10, 1);

// vec 15: sid_only (want_ok=1)
fn vec_15(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 115) in
  let c1 = p(c0, 1, 105) in
  let c2 = p(c1, 2, 100) in
  let c3 = p(c2, 3, 10) in
  run_vec(c3, 15, 4, 1);

// vec 16: testing_only (want_ok=1)
fn vec_16(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 116) in
  let c1 = p(c0, 1, 101) in
  let c2 = p(c1, 2, 115) in
  let c3 = p(c2, 3, 116) in
  let c4 = p(c3, 4, 105) in
  let c5 = p(c4, 5, 110) in
  let c6 = p(c5, 6, 103) in
  let c7 = p(c6, 7, 10) in
  run_vec(c7, 16, 8, 1);

// vec 17: unstable_only (want_ok=1)
fn vec_17(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 117) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 115) in
  let c3 = p(c2, 3, 116) in
  let c4 = p(c3, 4, 97) in
  let c5 = p(c4, 5, 98) in
  let c6 = p(c5, 6, 108) in
  let c7 = p(c6, 7, 101) in
  let c8 = p(c7, 8, 10) in
  run_vec(c8, 17, 9, 1);

// vec 18: experimental_only (want_ok=1)
fn vec_18(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 120) in
  let c2 = p(c1, 2, 112) in
  let c3 = p(c2, 3, 101) in
  let c4 = p(c3, 4, 114) in
  let c5 = p(c4, 5, 105) in
  let c6 = p(c5, 6, 109) in
  let c7 = p(c6, 7, 101) in
  let c8 = p(c7, 8, 110) in
  let c9 = p(c8, 9, 116) in
  let c10 = p(c9, 10, 97) in
  let c11 = p(c10, 11, 108) in
  let c12 = p(c11, 12, 10) in
  run_vec(c12, 18, 13, 1);

// vec 19: bullseye_no_nl (want_ok=1)
fn vec_19(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 98) in
  let c1 = p(c0, 1, 117) in
  let c2 = p(c1, 2, 108) in
  let c3 = p(c2, 3, 108) in
  let c4 = p(c3, 4, 115) in
  let c5 = p(c4, 5, 101) in
  let c6 = p(c5, 6, 121) in
  let c7 = p(c6, 7, 101) in
  run_vec(c7, 19, 8, 1);

// vec 20: empty (want_ok=0)
fn vec_20(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  run_vec(b0, 20, 0, 0);

// vec 21: only_lf (want_ok=0)
fn vec_21(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 10) in
  run_vec(c0, 21, 1, 0);

// vec 22: only_crlf (want_ok=0)
fn vec_22(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 13) in
  let c1 = p(c0, 1, 10) in
  run_vec(c1, 22, 2, 0);

// vec 23: leading_space (want_ok=0)
fn vec_23(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 32) in
  let c1 = p(c0, 1, 49) in
  let c2 = p(c1, 2, 50) in
  let c3 = p(c2, 3, 46) in
  let c4 = p(c3, 4, 56) in
  let c5 = p(c4, 5, 10) in
  run_vec(c5, 23, 6, 0);

// vec 24: trailing_space (want_ok=0)
fn vec_24(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 50) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 56) in
  let c4 = p(c3, 4, 32) in
  let c5 = p(c4, 5, 10) in
  run_vec(c5, 24, 6, 0);

// vec 25: two_lines (want_ok=0)
fn vec_25(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 50) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 56) in
  let c4 = p(c3, 4, 10) in
  let c5 = p(c4, 5, 49) in
  let c6 = p(c5, 6, 50) in
  let c7 = p(c6, 7, 46) in
  let c8 = p(c7, 8, 57) in
  let c9 = p(c8, 9, 10) in
  run_vec(c9, 25, 10, 0);

// vec 26: extra_blank_line (want_ok=0)
fn vec_26(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 50) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 56) in
  let c4 = p(c3, 4, 10) in
  let c5 = p(c4, 5, 10) in
  run_vec(c5, 26, 6, 0);

// vec 27: lead_dot (want_ok=0)
fn vec_27(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 46) in
  let c1 = p(c0, 1, 49) in
  let c2 = p(c1, 2, 50) in
  let c3 = p(c2, 3, 10) in
  run_vec(c3, 27, 4, 0);

// vec 28: trail_dot (want_ok=0)
fn vec_28(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 50) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 10) in
  run_vec(c3, 28, 4, 0);

// vec 29: double_dot (want_ok=0)
fn vec_29(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 50) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 46) in
  let c4 = p(c3, 4, 49) in
  let c5 = p(c4, 5, 10) in
  run_vec(c5, 29, 6, 0);

// vec 30: four_parts (want_ok=0)
fn vec_30(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 50) in
  let c3 = p(c2, 3, 46) in
  let c4 = p(c3, 4, 51) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 52) in
  let c7 = p(c6, 7, 10) in
  run_vec(c7, 30, 8, 0);

// vec 31: lead_zero_maj (want_ok=0)
fn vec_31(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 49) in
  let c2 = p(c1, 2, 10) in
  run_vec(c2, 31, 3, 0);

// vec 32: lead_zero_min (want_ok=0)
fn vec_32(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 50) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 48) in
  let c4 = p(c3, 4, 49) in
  let c5 = p(c4, 5, 10) in
  run_vec(c5, 32, 6, 0);

// vec 33: lead_zero_patch (want_ok=0)
fn vec_33(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 50) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 56) in
  let c4 = p(c3, 4, 46) in
  let c5 = p(c4, 5, 48) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 10) in
  run_vec(c7, 33, 8, 0);

// vec 34: empty_tilde (want_ok=0)
fn vec_34(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 51) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 48) in
  let c4 = p(c3, 4, 126) in
  let c5 = p(c4, 5, 10) in
  run_vec(c5, 34, 6, 0);

// vec 35: empty_plus (want_ok=0)
fn vec_35(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 50) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 53) in
  let c4 = p(c3, 4, 43) in
  let c5 = p(c4, 5, 10) in
  run_vec(c5, 35, 6, 0);

// vec 36: bad_suffix_ch (want_ok=0)
fn vec_36(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 50) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 53) in
  let c4 = p(c3, 4, 43) in
  let c5 = p(c4, 5, 100) in
  let c6 = p(c5, 6, 101) in
  let c7 = p(c6, 7, 98) in
  let c8 = p(c7, 8, 64) in
  let c9 = p(c8, 9, 49) in
  let c10 = p(c9, 10, 10) in
  run_vec(c10, 36, 11, 0);

// vec 37: unknown_suite (want_ok=0)
fn vec_37(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 102) in
  let c1 = p(c0, 1, 111) in
  let c2 = p(c1, 2, 111) in
  let c3 = p(c2, 3, 98) in
  let c4 = p(c3, 4, 97) in
  let c5 = p(c4, 5, 114) in
  let c6 = p(c5, 6, 10) in
  run_vec(c6, 37, 7, 0);

// vec 38: upper_suite (want_ok=0)
fn vec_38(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 66) in
  let c1 = p(c0, 1, 111) in
  let c2 = p(c1, 2, 111) in
  let c3 = p(c2, 3, 107) in
  let c4 = p(c3, 4, 119) in
  let c5 = p(c4, 5, 111) in
  let c6 = p(c5, 6, 114) in
  let c7 = p(c6, 7, 109) in
  let c8 = p(c7, 8, 10) in
  run_vec(c8, 38, 9, 0);

// vec 39: empty_sub (want_ok=0)
fn vec_39(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 116) in
  let c1 = p(c0, 1, 114) in
  let c2 = p(c1, 2, 105) in
  let c3 = p(c2, 3, 120) in
  let c4 = p(c3, 4, 105) in
  let c5 = p(c4, 5, 101) in
  let c6 = p(c5, 6, 47) in
  let c7 = p(c6, 7, 10) in
  run_vec(c7, 39, 8, 0);

// vec 40: bad_sub (want_ok=0)
fn vec_40(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 116) in
  let c1 = p(c0, 1, 114) in
  let c2 = p(c1, 2, 105) in
  let c3 = p(c2, 3, 120) in
  let c4 = p(c3, 4, 105) in
  let c5 = p(c4, 5, 101) in
  let c6 = p(c5, 6, 47) in
  let c7 = p(c6, 7, 102) in
  let c8 = p(c7, 8, 111) in
  let c9 = p(c8, 9, 111) in
  let c10 = p(c9, 10, 10) in
  run_vec(c10, 40, 11, 0);

// vec 41: oversized_65 (want_ok=0)
fn vec_41(s:ints) -> ints = run_vec(s, 41, 65, 0);

// vec 42: bare_cr_eof (want_ok=0)
fn vec_42(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 50) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 56) in
  let c4 = p(c3, 4, 13) in
  run_vec(c4, 42, 5, 0);

// vec 43: nul_byte (want_ok=0)
fn vec_43(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 50) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 56) in
  let c4 = p(c3, 4, 0) in
  let c5 = p(c4, 5, 10) in
  run_vec(c5, 43, 6, 0);

fn tests_a0(s:ints) -> ints =
  let t0 = vec_0(s) in
  let t1 = vec_1(t0) in
  let t2 = vec_2(t1) in
  let t3 = vec_3(t2) in
  let t4 = vec_4(t3) in
  let t5 = vec_5(t4) in
  let t6 = vec_6(t5) in
  let t7 = vec_7(t6) in
  let t8 = vec_8(t7) in
  let t9 = vec_9(t8) in
  vec_10(t9);
fn tests_a1(s:ints) -> ints =
  let t11 = vec_11(s) in
  let t12 = vec_12(t11) in
  let t13 = vec_13(t12) in
  let t14 = vec_14(t13) in
  let t15 = vec_15(t14) in
  let t16 = vec_16(t15) in
  let t17 = vec_17(t16) in
  let t18 = vec_18(t17) in
  let t19 = vec_19(t18) in
  let t20 = vec_20(t19) in
  vec_21(t20);
fn tests_b0(s:ints) -> ints =
  let t22 = vec_22(s) in
  let t23 = vec_23(t22) in
  let t24 = vec_24(t23) in
  let t25 = vec_25(t24) in
  let t26 = vec_26(t25) in
  let t27 = vec_27(t26) in
  let t28 = vec_28(t27) in
  let t29 = vec_29(t28) in
  let t30 = vec_30(t29) in
  let t31 = vec_31(t30) in
  vec_32(t31);
fn tests_b1(s:ints) -> ints =
  let t33 = vec_33(s) in
  let t34 = vec_34(t33) in
  let t35 = vec_35(t34) in
  let t36 = vec_36(t35) in
  let t37 = vec_37(t36) in
  let t38 = vec_38(t37) in
  let t39 = vec_39(t38) in
  let t40 = vec_40(t39) in
  let t41 = vec_41(t40) in
  let t42 = vec_42(t41) in
  vec_43(t42);

fn sum_step(s:ints, i:int) -> ints =
  let ok = r(s, 3000 + i) in
  let passed = r(s, 16001) in
  let ff = r(s, 16003) in
  let ga = r(s, 16004) in
  let gb = r(s, 16005) in
  let s1 = w(s, 16001, passed + ok) in
  let s2 = w(s1, 16003, (ok == 0 && ff == 0) ? (i + 1) : ff) in
  let s3 = w(s2, 16004, (i < 20 && ok == 1) ? (ga + 1) : ga) in
  w(s3, 16005, (i >= 20 && ok == 0) ? 0 : gb);

fn main(s:ints) -> ints =
  let t0 = tests_a0(s) in
  let t1 = tests_a1(t0) in
  let t2 = tests_b0(t1) in
  let t3 = tests_b1(t2) in
  let u0 = w(t3, 16000, 0) in
  let u1 = w(u0, 16001, 0) in
  let u2 = w(u1, 16002, 44) in
  let u3 = w(u2, 16003, 0) in
  let u4 = w(u3, 16004, 0) in
  let u5 = w(u4, 16005, 1) in
  let u6 = w(u5, 16006, 1145389654) in
  let u7 = iterate(sum_step, 44, u6) in
  let u8 = w(u7, 16000, r(u7, 16001) == 44 ? 1 : 0) in
  w(u8, 0, 0);

