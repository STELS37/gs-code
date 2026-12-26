// GS-CODE-PURE-GS-GNMI-PATH-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc gNMI OpenConfig Path & YANG XPath
// selector security guard (/elem[key=val]/..., origin allowlist, key escaping,
// traversal/wildcard/injection rejection, element/key/length caps).
// Strict single-use linear s:ints (every ints binding referenced exactly once),
// pure iterate(...), zero recursion, zero bit-31 signed shifts.
//
// Region layout (8192 signed 32-bit ints):
//   0..511      input path bytes (one byte per i32 slot)
//   512..540    parser state:
//     512 = ok (1/0)
//     513 = err code (0=none)
//     514 = cursor pos
//     515 = path len
//     516 = strict_write (1=reject wildcard * / ..., 0=allow)
//     517 = elem_count
//     518 = key_count_in_cur_elem
//     519 = origin_id (0=none, 1=openconfig, 2=rfc7951, 3=iETF)
//     520 = state (0=expect_slash, 1=in_elem_start, 2=in_elem,
//                  3=in_key_start, 4=in_key, 5=in_val, 6=in_val_esc, 7=after_pred)
//     521 = elem_start_pos
//     522 = elem_len
//     523 = val_len
//     524 = saw_wildcard (1/0)
//     525 = done (1/0)
//     526 = first_slash_pos (-1 if none)
//     527 = first_colon_pos (-1 if none)
//     528 = is_dot_only
//     529 = max_keys_seen
//   7936..7943  summary: (status, total, passed, failed, det, zero_libc, env_clean, magic)
//               magic = 1196314960 (0x474e4d50 = "GNMP")
//   7944..7987  per-check results (44 checks: 1=PASS, 0=FAIL)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn magic_gnmp() -> int = 1196314960;

fn __l_clr_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clr_range(s:ints, base:int, len:int) -> ints = iterate(__l_clr_step, len, s, base);
fn fail_gp(s:ints, code:int) -> ints = w(w(s, 512, 0), 513, code);
fn gp_reset(s:ints, plen:int, strict:int) -> ints =
  w(w(w(w(w(clr_range(s, 512, 32), 512, 1), 515, plen), 516, strict), 526, 0 - 1), 527, 0 - 1);

fn is_alpha(c:int) -> int = (c >= 65 && c <= 90) || (c >= 97 && c <= 122) ? 1 : 0;
fn is_digit(c:int) -> int = c >= 48 && c <= 57 ? 1 : 0;
fn is_ident_start(c:int) -> int = is_alpha(c) == 1 || c == 95 ? 1 : 0;
fn is_ident_cont(c:int) -> int = is_alpha(c) == 1 || is_digit(c) == 1 || c == 95 || c == 45 || c == 46 ? 1 : 0;

fn __l_ctrl_step(s:ints, i:int) -> ints =
  r(s, 512) == 0 ? s : (i >= r(s, 515) ? s : (r(s, i) < 32 || r(s, i) == 127 ? fail_gp(s, 2) : s));
fn check_len_ctrl(s:ints) -> ints =
  r(s, 515) <= 0 ? fail_gp(s, 1) : (r(s, 515) > 256 ? fail_gp(s, 3) : iterate(__l_ctrl_step, 256, s));

fn eq2(s:ints, p:int, a:int, b:int) -> int = r(s, p) == a && r(s, p + 1) == b ? 1 : 0;
fn eq4(s:ints, p:int, a:int, b:int, c:int, d:int) -> int = eq2(s, p, a, b) == 1 && eq2(s, p + 2, c, d) == 1 ? 1 : 0;
fn eq5(s:ints, p:int, a:int, b:int, c:int, d:int, e:int) -> int = eq4(s, p, a, b, c, d) == 1 && r(s, p + 4) == e ? 1 : 0;

fn is_origin_openconfig(s:ints, clen:int) -> int =
  clen == 10 && eq5(s, 0, 111, 112, 101, 110, 99) == 1 && eq5(s, 5, 111, 110, 102, 105, 103) == 1 ? 1 : 0;
fn is_origin_rfc7951(s:ints, clen:int) -> int =
  clen == 7 && eq4(s, 0, 114, 102, 99, 55) == 1 && r(s, 4) == 57 && r(s, 5) == 53 && r(s, 6) == 49 ? 1 : 0;
fn is_origin_iETF(s:ints, clen:int) -> int = clen == 4 && eq4(s, 0, 105, 69, 84, 70) == 1 ? 1 : 0;

fn __l_scan_orig_step(s:ints, i:int) -> ints =
  i >= r(s, 515) ? s :
  (r(s, 526) < 0 && r(s, i) == 47 ? w(s, 526, i) :
  (r(s, 527) < 0 && r(s, 526) < 0 && r(s, i) == 58 ? w(s, 527, i) : s));

fn __l_apply_origin(s:ints) -> ints =
  r(s, 527) < 0 ? (r(s, 526) != 0 ? fail_gp(s, 1) : s) :
  (r(s, 527) == 0 ? fail_gp(s, 4) :
  (is_origin_openconfig(s, r(s, 527)) == 1 ?
    (r(s, 527) + 1 >= r(s, 515) || r(s, r(s, 527) + 1) != 47 ? fail_gp(s, 1) : w(w(s, 519, 1), 514, r(s, 527) + 1)) :
  (is_origin_rfc7951(s, r(s, 527)) == 1 ?
    (r(s, 527) + 1 >= r(s, 515) || r(s, r(s, 527) + 1) != 47 ? fail_gp(s, 1) : w(w(s, 519, 2), 514, r(s, 527) + 1)) :
  (is_origin_iETF(s, r(s, 527)) == 1 ?
    (r(s, 527) + 1 >= r(s, 515) || r(s, r(s, 527) + 1) != 47 ? fail_gp(s, 1) : w(w(s, 519, 3), 514, r(s, 527) + 1)) :
    fail_gp(s, 4)))));

fn check_origin(s:ints) -> ints = r(s, 512) == 0 ? s : __l_apply_origin(iterate(__l_scan_orig_step, 32, s));

fn bump_key(s:ints) -> ints =
  r(s, 518) + 1 > 4 ? fail_gp(s, 9) :
  (r(s, 518) + 1 > r(s, 529) ? w(w(s, 518, r(s, 518) + 1), 529, r(s, 518) + 1) : w(s, 518, r(s, 518) + 1));

fn start_elem(s:ints, pos:int) -> ints =
  r(s, 517) + 1 > 16 ? fail_gp(s, 8) :
  w(w(w(w(w(w(s, 517, r(s, 517) + 1), 518, 0), 520, 1), 521, pos + 1), 522, 0), 528, 0);

fn is_ellipsis(s:ints, p:int) -> int =
  p + 3 <= r(s, 515) && r(s, p) == 46 && r(s, p + 1) == 46 && r(s, p + 2) == 46 &&
  (p + 3 == r(s, 515) || r(s, p + 3) == 47 || r(s, p + 3) == 91) ? 1 : 0;
fn is_dotdot(s:ints, p:int) -> int =
  p + 2 <= r(s, 515) && r(s, p) == 46 && r(s, p + 1) == 46 &&
  (p + 2 == r(s, 515) || r(s, p + 2) == 47) ? 1 : 0;
fn is_singledot(s:ints, p:int) -> int =
  p + 1 <= r(s, 515) && r(s, p) == 46 &&
  (p + 1 == r(s, 515) || r(s, p + 1) == 47) ? 1 : 0;

fn step_state0(s:ints, p:int, c:int) -> ints = c == 47 ? start_elem(s, p) : fail_gp(s, 1);
fn step_state1(s:ints, p:int, c:int) -> ints =
  c == 47 ? fail_gp(s, 5) :
  (c == 42 ? (r(s, 516) == 1 ? fail_gp(s, 14) : w(w(w(s, 524, 1), 520, 2), 522, 1)) :
  (is_ellipsis(s, p) == 1 ? (r(s, 516) == 1 ? fail_gp(s, 14) : w(w(w(s, 524, 1), 520, 2), 522, 1)) :
  (is_dotdot(s, p) == 1 || is_singledot(s, p) == 1 ? fail_gp(s, 7) :
  (is_ident_start(c) == 1 ? w(w(s, 520, 2), 522, 1) : fail_gp(s, 6)))));
fn step_state2(s:ints, p:int, c:int) -> ints =
  c == 47 ? start_elem(s, p) :
  (c == 91 ? bump_key(w(s, 520, 3)) :
  (c == 93 ? fail_gp(s, 13) :
  (c == 42 ? (r(s, 516) == 1 ? fail_gp(s, 14) : w(s, 524, 1)) :
  (is_ident_cont(c) == 1 ? w(s, 522, r(s, 522) + 1) : fail_gp(s, 6)))));
fn step_state3(s:ints, c:int) -> ints = is_ident_start(c) == 1 ? w(s, 520, 4) : fail_gp(s, 10);
fn step_state4(s:ints, c:int) -> ints =
  c == 61 ? w(w(s, 520, 5), 523, 0) : (c == 93 ? fail_gp(s, 11) : (is_ident_cont(c) == 1 ? s : fail_gp(s, 10)));
fn step_state5(s:ints, c:int) -> ints =
  c == 92 ? w(s, 520, 6) :
  (c == 93 ? (r(s, 523) <= 0 ? fail_gp(s, 11) : w(s, 520, 7)) :
  (c == 91 ? fail_gp(s, 13) :
  (c == 42 ? (r(s, 516) == 1 ? fail_gp(s, 14) : w(w(s, 524, 1), 523, r(s, 523) + 1)) :
    w(s, 523, r(s, 523) + 1))));
fn step_state6(s:ints, c:int) -> ints =
  c == 92 || c == 93 ? w(w(s, 520, 5), 523, r(s, 523) + 1) : fail_gp(s, 12);
fn step_state7(s:ints, p:int, c:int) -> ints =
  c == 47 ? start_elem(s, p) : (c == 91 ? bump_key(w(s, 520, 3)) : (c == 93 ? fail_gp(s, 13) : fail_gp(s, 15)));

fn __l_parse_dispatch(s:ints, p:int, c:int) -> ints =
  r(s, 520) == 0 ? step_state0(s, p, c) :
  (r(s, 520) == 1 ? step_state1(s, p, c) :
  (r(s, 520) == 2 ? step_state2(s, p, c) :
  (r(s, 520) == 3 ? step_state3(s, c) :
  (r(s, 520) == 4 ? step_state4(s, c) :
  (r(s, 520) == 5 ? step_state5(s, c) :
  (r(s, 520) == 6 ? step_state6(s, c) : step_state7(s, p, c)))))));

fn __l_parse_step(s:ints, i:int) -> ints =
  r(s, 512) == 0 ? s : (r(s, 514) + i >= r(s, 515) ? s : __l_parse_dispatch(s, r(s, 514) + i, r(s, r(s, 514) + i)));

fn __l_parse_tail(s:ints) -> ints =
  r(s, 512) == 0 ? s :
  (r(s, 520) == 1 ? fail_gp(s, 5) :
  (r(s, 520) == 3 || r(s, 520) == 4 || r(s, 520) == 5 ? fail_gp(s, 13) :
  (r(s, 520) == 6 ? fail_gp(s, 12) : (r(s, 517) == 0 ? fail_gp(s, 1) : w(s, 525, 1)))));

fn parse_gnmi_path(s:ints, plen:int, strict:int) -> ints =
  __l_parse_tail(iterate(__l_parse_step, 256, check_origin(check_len_ctrl(gp_reset(s, plen, strict)))));

fn __l_sum_step(s:ints, i:int) -> ints =
  r(s, 7944 + i) == 1 ? w(s, 7938, r(s, 7938) + 1) : w(s, 7939, r(s, 7939) + 1);
fn __l_fin_tail(s:ints) -> ints =
  w(w(w(w(w(s, 7936, r(s, 7939) == 0 ? 1 : 0), 7940, 1), 7941, 1), 7942, 1), 7943, magic_gnmp());
fn finalize(s:ints) -> ints =
  __l_fin_tail(iterate(__l_sum_step, 44, w(w(w(s, 7937, 44), 7938, 0), 7939, 0)));

// Test 1: simple_1
fn rec00(s:ints) -> ints = w(s, 7944, (r(s, 512) == 1 && r(s, 517) == 1 && r(s, 519) == 0) ? 1 : 0);
fn t00(s:ints) -> ints = rec00(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 105), 2, 110), 3, 116), 4, 101), 5, 114), 6, 102), 7, 97), 8, 99), 9, 101), 10, 115), 11, 1));
// Test 2: simple_3
fn rec01(s:ints) -> ints = w(s, 7945, (r(s, 512) == 1 && r(s, 517) == 3 && r(s, 519) == 0) ? 1 : 0);
fn t01(s:ints) -> ints = rec01(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 105), 2, 110), 3, 116), 4, 101), 5, 114), 6, 102), 7, 97), 8, 99), 9, 101), 10, 115), 11, 47), 12, 105), 13, 110), 14, 116), 15, 101), 16, 114), 17, 102), 18, 97), 19, 99), 20, 101), 21, 47), 22, 115), 23, 116), 24, 97), 25, 116), 26, 101), 27, 1));
// Test 3: with_key
fn rec02(s:ints) -> ints = w(s, 7946, (r(s, 512) == 1 && r(s, 517) == 4 && r(s, 529) == 1) ? 1 : 0);
fn t02(s:ints) -> ints = rec02(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 105), 2, 110), 3, 116), 4, 101), 5, 114), 6, 102), 7, 97), 8, 99), 9, 101), 10, 115), 11, 47), 12, 105), 13, 110), 14, 116), 15, 101), 16, 114), 17, 102), 18, 97), 19, 99), 20, 101), 21, 91), 22, 110), 23, 97), 24, 109), 25, 101), 26, 61), 27, 101), 28, 116), 29, 104), 30, 48), 31, 93), 32, 47), 33, 99), 34, 111), 35, 110), 36, 102), 37, 105), 38, 103), 39, 47), 40, 101), 41, 110), 42, 97), 43, 98), 44, 108), 45, 101), 46, 100), 47, 1));
// Test 4: multi_key
fn rec03(s:ints) -> ints = w(s, 7947, (r(s, 512) == 1 && r(s, 517) == 3 && r(s, 529) == 2) ? 1 : 0);
fn t03(s:ints) -> ints = rec03(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 110), 2, 101), 3, 116), 4, 119), 5, 111), 6, 114), 7, 107), 8, 45), 9, 105), 10, 110), 11, 115), 12, 116), 13, 97), 14, 110), 15, 99), 16, 101), 17, 115), 18, 47), 19, 110), 20, 101), 21, 116), 22, 119), 23, 111), 24, 114), 25, 107), 26, 45), 27, 105), 28, 110), 29, 115), 30, 116), 31, 97), 32, 110), 33, 99), 34, 101), 35, 91), 36, 110), 37, 97), 38, 109), 39, 101), 40, 61), 41, 100), 42, 101), 43, 102), 44, 97), 45, 117), 46, 108), 47, 116), 48, 93), 49, 91), 50, 116), 51, 121), 52, 112), 53, 101), 54, 61), 55, 76), 56, 51), 57, 86), 58, 82), 59, 70), 60, 93), 61, 47), 62, 112), 63, 114), 64, 111), 65, 116), 66, 111), 67, 99), 68, 111), 69, 108), 70, 115), 71, 1));
// Test 5: four_keys_ok
fn rec04(s:ints) -> ints = w(s, 7948, (r(s, 512) == 1 && r(s, 517) == 2 && r(s, 529) == 4) ? 1 : 0);
fn t04(s:ints) -> ints = rec04(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 97), 2, 91), 3, 107), 4, 49), 5, 61), 6, 49), 7, 93), 8, 91), 9, 107), 10, 50), 11, 61), 12, 50), 13, 93), 14, 91), 15, 107), 16, 51), 17, 61), 18, 51), 19, 93), 20, 91), 21, 107), 22, 52), 23, 61), 24, 52), 25, 93), 26, 47), 27, 98), 28, 1));
// Test 6: orig_openconfig
fn rec05(s:ints) -> ints = w(s, 7949, (r(s, 512) == 1 && r(s, 517) == 2 && r(s, 519) == 1) ? 1 : 0);
fn t05(s:ints) -> ints = rec05(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 111), 1, 112), 2, 101), 3, 110), 4, 99), 5, 111), 6, 110), 7, 102), 8, 105), 9, 103), 10, 58), 11, 47), 12, 105), 13, 110), 14, 116), 15, 101), 16, 114), 17, 102), 18, 97), 19, 99), 20, 101), 21, 115), 22, 47), 23, 105), 24, 110), 25, 116), 26, 101), 27, 114), 28, 102), 29, 97), 30, 99), 31, 101), 32, 91), 33, 110), 34, 97), 35, 109), 36, 101), 37, 61), 38, 101), 39, 116), 40, 45), 41, 48), 42, 47), 43, 48), 44, 47), 45, 49), 46, 93), 47, 1));
// Test 7: orig_rfc7951_bad_elem_colon
fn rec06(s:ints) -> ints = w(s, 7950, (r(s, 512) == 0 && r(s, 513) == 6) ? 1 : 0);
fn t06(s:ints) -> ints = rec06(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 114), 1, 102), 2, 99), 3, 55), 4, 57), 5, 53), 6, 49), 7, 58), 8, 47), 9, 105), 10, 101), 11, 116), 12, 102), 13, 45), 14, 105), 15, 110), 16, 116), 17, 101), 18, 114), 19, 102), 20, 97), 21, 99), 22, 101), 23, 115), 24, 58), 25, 105), 26, 110), 27, 116), 28, 101), 29, 114), 30, 102), 31, 97), 32, 99), 33, 101), 34, 115), 35, 1));
// Test 8: orig_rfc7951_ok
fn rec07(s:ints) -> ints = w(s, 7951, (r(s, 512) == 1 && r(s, 517) == 2 && r(s, 519) == 2) ? 1 : 0);
fn t07(s:ints) -> ints = rec07(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 114), 1, 102), 2, 99), 3, 55), 4, 57), 5, 53), 6, 49), 7, 58), 8, 47), 9, 105), 10, 110), 11, 116), 12, 101), 13, 114), 14, 102), 15, 97), 16, 99), 17, 101), 18, 115), 19, 47), 20, 105), 21, 110), 22, 116), 23, 101), 24, 114), 25, 102), 26, 97), 27, 99), 28, 101), 29, 91), 30, 110), 31, 97), 32, 109), 33, 101), 34, 61), 35, 108), 36, 111), 37, 48), 38, 93), 39, 1));
// Test 9: orig_iETF
fn rec08(s:ints) -> ints = w(s, 7952, (r(s, 512) == 1 && r(s, 517) == 3 && r(s, 519) == 3) ? 1 : 0);
fn t08(s:ints) -> ints = rec08(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 105), 1, 69), 2, 84), 3, 70), 4, 58), 5, 47), 6, 115), 7, 121), 8, 115), 9, 116), 10, 101), 11, 109), 12, 47), 13, 99), 14, 111), 15, 110), 16, 102), 17, 105), 18, 103), 19, 47), 20, 104), 21, 111), 22, 115), 23, 116), 24, 110), 25, 97), 26, 109), 27, 101), 28, 1));
// Test 10: ident_chars
fn rec09(s:ints) -> ints = w(s, 7953, (r(s, 512) == 1 && r(s, 517) == 3) ? 1 : 0);
fn t09(s:ints) -> ints = rec09(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 95), 2, 114), 3, 111), 4, 111), 5, 116), 6, 47), 7, 97), 8, 46), 9, 98), 10, 45), 11, 99), 12, 95), 13, 49), 14, 47), 15, 115), 16, 116), 17, 97), 18, 116), 19, 101), 20, 1));
// Test 11: esc_bracket
fn rec10(s:ints) -> ints = w(s, 7954, (r(s, 512) == 1 && r(s, 517) == 3 && r(s, 529) == 1) ? 1 : 0);
fn t10(s:ints) -> ints = rec10(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 97), 2, 99), 3, 108), 4, 47), 5, 101), 6, 110), 7, 116), 8, 114), 9, 121), 10, 91), 11, 100), 12, 101), 13, 115), 14, 99), 15, 61), 16, 97), 17, 92), 18, 93), 19, 98), 20, 93), 21, 47), 22, 97), 23, 99), 24, 116), 25, 105), 26, 111), 27, 110), 28, 1));
// Test 12: esc_backslash
fn rec11(s:ints) -> ints = w(s, 7955, (r(s, 512) == 1 && r(s, 517) == 3 && r(s, 529) == 1) ? 1 : 0);
fn t11(s:ints) -> ints = rec11(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 97), 2, 99), 3, 108), 4, 47), 5, 101), 6, 110), 7, 116), 8, 114), 9, 121), 10, 91), 11, 100), 12, 101), 13, 115), 14, 99), 15, 61), 16, 97), 17, 92), 18, 92), 19, 98), 20, 93), 21, 47), 22, 97), 23, 99), 24, 116), 25, 105), 26, 111), 27, 110), 28, 1));
// Test 13: esc_both
fn rec12(s:ints) -> ints = w(s, 7956, (r(s, 512) == 1 && r(s, 517) == 3 && r(s, 529) == 1) ? 1 : 0);
fn t12(s:ints) -> ints = rec12(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 97), 2, 99), 3, 108), 4, 47), 5, 101), 6, 110), 7, 116), 8, 114), 9, 121), 10, 91), 11, 100), 12, 101), 13, 115), 14, 99), 15, 61), 16, 92), 17, 92), 18, 92), 19, 93), 20, 93), 21, 47), 22, 97), 23, 99), 24, 116), 25, 105), 26, 111), 27, 110), 28, 1));
// Test 14: wc_star_nonstrict
fn rec13(s:ints) -> ints = w(s, 7957, (r(s, 512) == 1 && r(s, 517) == 3 && r(s, 524) == 1) ? 1 : 0);
fn t13(s:ints) -> ints = rec13(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 105), 2, 110), 3, 116), 4, 101), 5, 114), 6, 102), 7, 97), 8, 99), 9, 101), 10, 115), 11, 47), 12, 105), 13, 110), 14, 116), 15, 101), 16, 114), 17, 102), 18, 97), 19, 99), 20, 101), 21, 91), 22, 110), 23, 97), 24, 109), 25, 101), 26, 61), 27, 42), 28, 93), 29, 47), 30, 115), 31, 116), 32, 97), 33, 116), 34, 101), 35, 0));
// Test 15: wc_elem_nonstrict
fn rec14(s:ints) -> ints = w(s, 7958, (r(s, 512) == 1 && r(s, 517) == 3 && r(s, 524) == 1) ? 1 : 0);
fn t14(s:ints) -> ints = rec14(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 105), 2, 110), 3, 116), 4, 101), 5, 114), 6, 102), 7, 97), 8, 99), 9, 101), 10, 115), 11, 47), 12, 42), 13, 47), 14, 115), 15, 116), 16, 97), 17, 116), 18, 101), 19, 0));
// Test 16: wc_ellipsis_nonstrict
fn rec15(s:ints) -> ints = w(s, 7959, (r(s, 512) == 1 && r(s, 517) == 3 && r(s, 524) == 1) ? 1 : 0);
fn t15(s:ints) -> ints = rec15(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 105), 2, 110), 3, 116), 4, 101), 5, 114), 6, 102), 7, 97), 8, 99), 9, 101), 10, 115), 11, 47), 12, 46), 13, 46), 14, 46), 15, 47), 16, 115), 17, 116), 18, 97), 19, 116), 20, 101), 21, 0));
// Test 17: elems_16_ok
fn rec16(s:ints) -> ints = w(s, 7960, (r(s, 512) == 1 && r(s, 517) == 16) ? 1 : 0);
fn t16(s:ints) -> ints = rec16(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 101), 2, 48), 3, 47), 4, 101), 5, 49), 6, 47), 7, 101), 8, 50), 9, 47), 10, 101), 11, 51), 12, 47), 13, 101), 14, 52), 15, 47), 16, 101), 17, 53), 18, 47), 19, 101), 20, 54), 21, 47), 22, 101), 23, 55), 24, 47), 25, 101), 26, 56), 27, 47), 28, 101), 29, 57), 30, 47), 31, 101), 32, 49), 33, 48), 34, 47), 35, 101), 36, 49), 37, 49), 38, 47), 39, 101), 40, 49), 41, 50), 42, 47), 43, 101), 44, 49), 45, 51), 46, 47), 47, 101), 48, 49), 49, 52), 50, 47), 51, 101), 52, 49), 53, 53), 54, 1));
// Test 18: elems_17_reject
fn rec17(s:ints) -> ints = w(s, 7961, (r(s, 512) == 0 && r(s, 513) == 8) ? 1 : 0);
fn t17(s:ints) -> ints = rec17(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 101), 2, 48), 3, 47), 4, 101), 5, 49), 6, 47), 7, 101), 8, 50), 9, 47), 10, 101), 11, 51), 12, 47), 13, 101), 14, 52), 15, 47), 16, 101), 17, 53), 18, 47), 19, 101), 20, 54), 21, 47), 22, 101), 23, 55), 24, 47), 25, 101), 26, 56), 27, 47), 28, 101), 29, 57), 30, 47), 31, 101), 32, 49), 33, 48), 34, 47), 35, 101), 36, 49), 37, 49), 38, 47), 39, 101), 40, 49), 41, 50), 42, 47), 43, 101), 44, 49), 45, 51), 46, 47), 47, 101), 48, 49), 49, 52), 50, 47), 51, 101), 52, 49), 53, 53), 54, 47), 55, 101), 56, 49), 57, 54), 58, 1));
// Test 19: empty_path
fn rec18(s:ints) -> ints = w(s, 7962, (r(s, 512) == 0 && r(s, 513) == 1) ? 1 : 0);
fn t18(s:ints) -> ints = rec18(parse_gnmi_path(clr_range(s, 0, 512), 0, 1));
// Test 20: no_leading_slash
fn rec19(s:ints) -> ints = w(s, 7963, (r(s, 512) == 0 && r(s, 513) == 1) ? 1 : 0);
fn t19(s:ints) -> ints = rec19(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 105), 1, 110), 2, 116), 3, 101), 4, 114), 5, 102), 6, 97), 7, 99), 8, 101), 9, 115), 10, 47), 11, 105), 12, 110), 13, 116), 14, 101), 15, 114), 16, 102), 17, 97), 18, 99), 19, 101), 20, 1));
// Test 21: ctrl_nul
fn rec20(s:ints) -> ints = w(s, 7964, (r(s, 512) == 0 && r(s, 513) == 2) ? 1 : 0);
fn t20(s:ints) -> ints = rec20(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 105), 2, 110), 3, 116), 4, 101), 5, 114), 6, 102), 7, 97), 8, 99), 9, 101), 10, 115), 11, 0), 12, 47), 13, 115), 14, 116), 15, 97), 16, 116), 17, 101), 18, 1));
// Test 22: ctrl_cr
fn rec21(s:ints) -> ints = w(s, 7965, (r(s, 512) == 0 && r(s, 513) == 2) ? 1 : 0);
fn t21(s:ints) -> ints = rec21(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 105), 2, 110), 3, 116), 4, 101), 5, 114), 6, 102), 7, 97), 8, 99), 9, 101), 10, 115), 11, 13), 12, 47), 13, 115), 14, 116), 15, 97), 16, 116), 17, 101), 18, 1));
// Test 23: ctrl_lf
fn rec22(s:ints) -> ints = w(s, 7966, (r(s, 512) == 0 && r(s, 513) == 2) ? 1 : 0);
fn t22(s:ints) -> ints = rec22(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 105), 2, 110), 3, 116), 4, 101), 5, 114), 6, 102), 7, 97), 8, 99), 9, 101), 10, 115), 11, 10), 12, 47), 13, 115), 14, 116), 15, 97), 16, 116), 17, 101), 18, 1));
// Test 24: ctrl_del
fn rec23(s:ints) -> ints = w(s, 7967, (r(s, 512) == 0 && r(s, 513) == 2) ? 1 : 0);
fn t23(s:ints) -> ints = rec23(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 105), 2, 110), 3, 116), 4, 101), 5, 114), 6, 102), 7, 97), 8, 99), 9, 101), 10, 115), 11, 127), 12, 47), 13, 115), 14, 116), 15, 97), 16, 116), 17, 101), 18, 1));
// Test 25: oversized_257
fn rec24(s:ints) -> ints = w(s, 7968, (r(s, 512) == 0 && r(s, 513) == 3) ? 1 : 0);
fn t24(s:ints) -> ints = rec24(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 97), 2, 97), 3, 97), 4, 97), 5, 97), 6, 97), 7, 97), 8, 97), 9, 97), 10, 97), 11, 97), 12, 97), 13, 97), 14, 97), 15, 97), 16, 97), 17, 97), 18, 97), 19, 97), 20, 97), 21, 97), 22, 97), 23, 97), 24, 97), 25, 97), 26, 97), 27, 97), 28, 97), 29, 97), 30, 97), 31, 97), 32, 97), 33, 97), 34, 97), 35, 97), 36, 97), 37, 97), 38, 97), 39, 97), 40, 97), 41, 97), 42, 97), 43, 97), 44, 97), 45, 97), 46, 97), 47, 97), 48, 97), 49, 97), 50, 97), 51, 97), 52, 97), 53, 97), 54, 97), 55, 97), 56, 97), 57, 97), 58, 97), 59, 97), 60, 97), 61, 97), 62, 97), 63, 97), 64, 97), 65, 97), 66, 97), 67, 97), 68, 97), 69, 97), 70, 97), 71, 97), 72, 97), 73, 97), 74, 97), 75, 97), 76, 97), 77, 97), 78, 97), 79, 97), 80, 97), 81, 97), 82, 97), 83, 97), 84, 97), 85, 97), 86, 97), 87, 97), 88, 97), 89, 97), 90, 97), 91, 97), 92, 97), 93, 97), 94, 97), 95, 97), 96, 97), 97, 97), 98, 97), 99, 97), 100, 97), 101, 97), 102, 97), 103, 97), 104, 97), 105, 97), 106, 97), 107, 97), 108, 97), 109, 97), 110, 97), 111, 97), 112, 97), 113, 97), 114, 97), 115, 97), 116, 97), 117, 97), 118, 97), 119, 97), 120, 97), 121, 97), 122, 97), 123, 97), 124, 97), 125, 97), 126, 97), 127, 97), 128, 97), 129, 97), 130, 97), 131, 97), 132, 97), 133, 97), 134, 97), 135, 97), 136, 97), 137, 97), 138, 97), 139, 97), 140, 97), 141, 97), 142, 97), 143, 97), 144, 97), 145, 97), 146, 97), 147, 97), 148, 97), 149, 97), 150, 97), 151, 97), 152, 97), 153, 97), 154, 97), 155, 97), 156, 97), 157, 97), 158, 97), 159, 97), 160, 97), 161, 97), 162, 97), 163, 97), 164, 97), 165, 97), 166, 97), 167, 97), 168, 97), 169, 97), 170, 97), 171, 97), 172, 97), 173, 97), 174, 97), 175, 97), 176, 97), 177, 97), 178, 97), 179, 97), 180, 97), 181, 97), 182, 97), 183, 97), 184, 97), 185, 97), 186, 97), 187, 97), 188, 97), 189, 97), 190, 97), 191, 97), 192, 97), 193, 97), 194, 97), 195, 97), 196, 97), 197, 97), 198, 97), 199, 97), 200, 97), 201, 97), 202, 97), 203, 97), 204, 97), 205, 97), 206, 97), 207, 97), 208, 97), 209, 97), 210, 97), 211, 97), 212, 97), 213, 97), 214, 97), 215, 97), 216, 97), 217, 97), 218, 97), 219, 97), 220, 97), 221, 97), 222, 97), 223, 97), 224, 97), 225, 97), 226, 97), 227, 97), 228, 97), 229, 97), 230, 97), 231, 97), 232, 97), 233, 97), 234, 97), 235, 97), 236, 97), 237, 97), 238, 97), 239, 97), 240, 97), 241, 97), 242, 97), 243, 97), 244, 97), 245, 97), 246, 97), 247, 97), 248, 97), 249, 97), 250, 97), 251, 97), 252, 97), 253, 97), 254, 97), 255, 97), 256, 97), 257, 1));
// Test 26: orig_empty
fn rec25(s:ints) -> ints = w(s, 7969, (r(s, 512) == 0 && r(s, 513) == 4) ? 1 : 0);
fn t25(s:ints) -> ints = rec25(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 58), 1, 47), 2, 105), 3, 110), 4, 116), 5, 101), 6, 114), 7, 102), 8, 97), 9, 99), 10, 101), 11, 115), 12, 1));
// Test 27: orig_unknown
fn rec26(s:ints) -> ints = w(s, 7970, (r(s, 512) == 0 && r(s, 513) == 4) ? 1 : 0);
fn t26(s:ints) -> ints = rec26(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 118), 1, 101), 2, 110), 3, 100), 4, 111), 5, 114), 6, 58), 7, 47), 8, 105), 9, 110), 10, 116), 11, 101), 12, 114), 13, 102), 14, 97), 15, 99), 16, 101), 17, 115), 18, 1));
// Test 28: orig_case_mismatch
fn rec27(s:ints) -> ints = w(s, 7971, (r(s, 512) == 0 && r(s, 513) == 4) ? 1 : 0);
fn t27(s:ints) -> ints = rec27(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 105), 1, 101), 2, 116), 3, 102), 4, 58), 5, 47), 6, 105), 7, 110), 8, 116), 9, 101), 10, 114), 11, 102), 12, 97), 13, 99), 14, 101), 15, 115), 16, 1));
// Test 29: orig_no_slash
fn rec28(s:ints) -> ints = w(s, 7972, (r(s, 512) == 0 && r(s, 513) == 1) ? 1 : 0);
fn t28(s:ints) -> ints = rec28(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 111), 1, 112), 2, 101), 3, 110), 4, 99), 5, 111), 6, 110), 7, 102), 8, 105), 9, 103), 10, 58), 11, 105), 12, 110), 13, 116), 14, 101), 15, 114), 16, 102), 17, 97), 18, 99), 19, 101), 20, 115), 21, 1));
// Test 30: double_slash
fn rec29(s:ints) -> ints = w(s, 7973, (r(s, 512) == 0 && r(s, 513) == 5) ? 1 : 0);
fn t29(s:ints) -> ints = rec29(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 105), 2, 110), 3, 116), 4, 101), 5, 114), 6, 102), 7, 97), 8, 99), 9, 101), 10, 115), 11, 47), 12, 47), 13, 115), 14, 116), 15, 97), 16, 116), 17, 101), 18, 1));
// Test 31: trailing_slash
fn rec30(s:ints) -> ints = w(s, 7974, (r(s, 512) == 0 && r(s, 513) == 5) ? 1 : 0);
fn t30(s:ints) -> ints = rec30(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 105), 2, 110), 3, 116), 4, 101), 5, 114), 6, 102), 7, 97), 8, 99), 9, 101), 10, 115), 11, 47), 12, 1));
// Test 32: only_slash
fn rec31(s:ints) -> ints = w(s, 7975, (r(s, 512) == 0 && r(s, 513) == 5) ? 1 : 0);
fn t31(s:ints) -> ints = rec31(parse_gnmi_path(w(clr_range(s, 0, 512), 0, 47), 1, 1));
// Test 33: traversal_dotdot
fn rec32(s:ints) -> ints = w(s, 7976, (r(s, 512) == 0 && r(s, 513) == 7) ? 1 : 0);
fn t32(s:ints) -> ints = rec32(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 105), 2, 110), 3, 116), 4, 101), 5, 114), 6, 102), 7, 97), 8, 99), 9, 101), 10, 115), 11, 47), 12, 46), 13, 46), 14, 47), 15, 115), 16, 101), 17, 99), 18, 114), 19, 101), 20, 116), 21, 1));
// Test 34: traversal_dot
fn rec33(s:ints) -> ints = w(s, 7977, (r(s, 512) == 0 && r(s, 513) == 7) ? 1 : 0);
fn t33(s:ints) -> ints = rec33(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 105), 2, 110), 3, 116), 4, 101), 5, 114), 6, 102), 7, 97), 8, 99), 9, 101), 10, 115), 11, 47), 12, 46), 13, 47), 14, 115), 15, 116), 16, 97), 17, 116), 18, 101), 19, 1));
// Test 35: bad_elem_digit_start
fn rec34(s:ints) -> ints = w(s, 7978, (r(s, 512) == 0 && r(s, 513) == 6) ? 1 : 0);
fn t34(s:ints) -> ints = rec34(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 49), 2, 97), 3, 98), 4, 99), 5, 47), 6, 115), 7, 116), 8, 97), 9, 116), 10, 101), 11, 1));
// Test 36: five_keys_reject
fn rec35(s:ints) -> ints = w(s, 7979, (r(s, 512) == 0 && r(s, 513) == 9) ? 1 : 0);
fn t35(s:ints) -> ints = rec35(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 97), 2, 91), 3, 107), 4, 49), 5, 61), 6, 49), 7, 93), 8, 91), 9, 107), 10, 50), 11, 61), 12, 50), 13, 93), 14, 91), 15, 107), 16, 51), 17, 61), 18, 51), 19, 93), 20, 91), 21, 107), 22, 52), 23, 61), 24, 52), 25, 93), 26, 91), 27, 107), 28, 53), 29, 61), 30, 53), 31, 93), 32, 1));
// Test 37: empty_key
fn rec36(s:ints) -> ints = w(s, 7980, (r(s, 512) == 0 && r(s, 513) == 10) ? 1 : 0);
fn t36(s:ints) -> ints = rec36(parse_gnmi_path(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 97), 2, 91), 3, 61), 4, 118), 5, 97), 6, 108), 7, 93), 8, 1));
// Test 38: bad_key_char
fn rec37(s:ints) -> ints = w(s, 7981, (r(s, 512) == 0 && r(s, 513) == 10) ? 1 : 0);
fn t37(s:ints) -> ints = rec37(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 97), 2, 91), 3, 107), 4, 36), 5, 49), 6, 61), 7, 118), 8, 97), 9, 108), 10, 93), 11, 1));
// Test 39: missing_equals
fn rec38(s:ints) -> ints = w(s, 7982, (r(s, 512) == 0 && r(s, 513) == 11) ? 1 : 0);
fn t38(s:ints) -> ints = rec38(parse_gnmi_path(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 97), 2, 91), 3, 110), 4, 97), 5, 109), 6, 101), 7, 93), 8, 1));
// Test 40: empty_value
fn rec39(s:ints) -> ints = w(s, 7983, (r(s, 512) == 0 && r(s, 513) == 11) ? 1 : 0);
fn t39(s:ints) -> ints = rec39(parse_gnmi_path(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 97), 2, 91), 3, 110), 4, 97), 5, 109), 6, 101), 7, 61), 8, 93), 9, 1));
// Test 41: bad_escape
fn rec40(s:ints) -> ints = w(s, 7984, (r(s, 512) == 0 && r(s, 513) == 12) ? 1 : 0);
fn t40(s:ints) -> ints = rec40(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 97), 2, 91), 3, 110), 4, 97), 5, 109), 6, 101), 7, 61), 8, 102), 9, 111), 10, 111), 11, 92), 12, 120), 13, 98), 14, 97), 15, 114), 16, 93), 17, 1));
// Test 42: unclosed_bracket
fn rec41(s:ints) -> ints = w(s, 7985, (r(s, 512) == 0 && r(s, 513) == 13) ? 1 : 0);
fn t41(s:ints) -> ints = rec41(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 97), 2, 91), 3, 110), 4, 97), 5, 109), 6, 101), 7, 61), 8, 101), 9, 116), 10, 104), 11, 48), 12, 1));
// Test 43: wc_star_strict_reject
fn rec42(s:ints) -> ints = w(s, 7986, (r(s, 512) == 0 && r(s, 513) == 14) ? 1 : 0);
fn t42(s:ints) -> ints = rec42(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 105), 2, 110), 3, 116), 4, 101), 5, 114), 6, 102), 7, 97), 8, 99), 9, 101), 10, 115), 11, 47), 12, 105), 13, 110), 14, 116), 15, 101), 16, 114), 17, 102), 18, 97), 19, 99), 20, 101), 21, 91), 22, 110), 23, 97), 24, 109), 25, 101), 26, 61), 27, 42), 28, 93), 29, 47), 30, 115), 31, 116), 32, 97), 33, 116), 34, 101), 35, 1));
// Test 44: wc_ellipsis_strict_reject
fn rec43(s:ints) -> ints = w(s, 7987, (r(s, 512) == 0 && r(s, 513) == 14) ? 1 : 0);
fn t43(s:ints) -> ints = rec43(parse_gnmi_path(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 512), 0, 47), 1, 105), 2, 110), 3, 116), 4, 101), 5, 114), 6, 102), 7, 97), 8, 99), 9, 101), 10, 115), 11, 47), 12, 46), 13, 46), 14, 46), 15, 47), 16, 115), 17, 116), 18, 97), 19, 116), 20, 101), 21, 1));
fn rb1(s:ints) -> ints = t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))))));
fn rb2(s:ints) -> ints = t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(s)))))))))));
fn rb3(s:ints) -> ints = t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(t22(s)))))))))));
fn rb4(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(s)))))))))));
fn main(s:ints) -> ints = finalize(rb4(rb3(rb2(rb1(s)))));
