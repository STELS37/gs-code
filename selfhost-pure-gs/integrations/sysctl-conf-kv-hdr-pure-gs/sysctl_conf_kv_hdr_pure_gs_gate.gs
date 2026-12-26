// Pure-GS zero-libc ELF64 Linux /etc/sysctl.conf kernel parameter validator.
// Validates ASCII LF/CRLF lines, #/; comments, optional leading '-' ignore-error prefix,
// dotted MIB keys (>=2 segments of [a-z0-9_][a-z0-9_-]*), '=' separator, non-empty printable
// ASCII values (<=128 chars), control-byte rejection, and duplicate key rejection (normalized).
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]      : input ASCII bytes (up to 512 bytes)
//   s[1024..1055]  : parser state (s[1024]=err, s[1027]=kv_count, s[1051]=ignore_count)
//   s[2048..2079]  : key hash1 table (max 32 keys, mod 1000000007)
//   s[2080..2111]  : key hash2 table (max 32 keys, mod 998244353)
//   s[2112..2143]  : key hash3 table (max 32 keys, mod 1000000009)
//   s[2144..2175]  : key length table (max 32 keys)
//   s[7936..7943]  : (overall_ok, passed, total=44, last_fail, hdr_ok, fmt_ok, abi_ver, magic)
//   s[7944..7987]  : 44 per-check PASS(1)/FAIL(0) flags

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn w_if(s:ints, cond:int, i:int, v:int) -> ints =
  cond != 0 ? w(s, i, v) : s;

fn inc_if(s:ints, cond:int, i:int) -> ints =
  cond != 0 ? w(s, i, r(s, i) + 1) : s;

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_lower(c:int) -> int = (c >= 97 && c <= 122) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_key_start(c:int) -> int = (is_lower(c) != 0 || is_digit(c) != 0 || c == 95) ? 1 : 0;
fn is_key_cont(c:int) -> int = (is_key_start(c) != 0 || c == 45) ? 1 : 0;
fn is_val_print(c:int) -> int = ((c >= 32 && c <= 126) || c == 9) ? 1 : 0;

fn zero_in_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, count:int) -> ints =
  iterate(zero_in_step, count, s, base);

fn clear_input(s:ints) -> ints = zero_range(s, 0, 512);
fn clear_state(s:ints) -> ints = zero_range(s, 1024, 32);
fn clear_tables(s:ints) -> ints = zero_range(s, 2048, 128);

fn add_hash_step(s:ints, c:int) -> ints =
  let h1 = (r(s, 1038) * 131 + c) % 1000000007 in
  let h2 = (r(s, 1039) * 137 + c) % 998244353 in
  let h3 = (r(s, 1049) * 149 + c) % 1000000009 in
  w(w(w(s, 1038, h1), 1039, h2), 1049, h3);

fn store_cur_key(s:ints) -> ints =
  let cnt = r(s, 1027) in
  cnt >= 32 ? set_err(s, 10) :
    let h1 = r(s, 1038) in
    let h2 = r(s, 1039) in
    let h3 = r(s, 1049) in
    let kl = r(s, 1034) in
    w(w(w(w(w(s, 2048 + cnt, h1), 2080 + cnt, h2), 2112 + cnt, h3), 2144 + cnt, kl), 1027, cnt + 1);

fn reset_line_state(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(s, 1030, 0), 1031, 0), 1032, 0), 1034, 0), 1037, 0), 1038, 0), 1039, 0), 1049, 0), 1044, 0);

fn finish_line_val(s:ints) -> ints =
  let vlen = r(s, 1041) - r(s, 1042) + 1 in
  vlen <= 0 ? set_err(s, 7) :
  vlen > 128 ? set_err(s, 8) :
  reset_line_state(store_cur_key(s));

fn finish_line(s:ints) -> ints =
  let ph = r(s, 1030) in
  r(s, 1024) != 0 ? s :
  (ph == 0 || ph == 5) ? w(w(w(s, 1030, 0), 1037, 0), 1044, 0) :
  (ph == 1 || ph == 2) ? (r(s, 1034) == 0 ? set_err(s, 5) : set_err(s, 4)) :
  ph == 3 ? set_err(s, 7) :
  ph == 4 ? finish_line_val(s) : s;

fn start_key_char(s:ints, c:int, pos:int) -> ints =
  (c == 35 || c == 59) ? inc_if(w(s, 1030, 5), 1, 1052) :
  c == 61 ? set_err(s, 5) :
  c == 45 ? inc_if(w(w(w(w(w(w(w(w(w(s, 1030, 1), 1037, 1), 1031, 0), 1032, 0), 1034, 0), 1038, 0), 1039, 0), 1049, 0), 1033, pos + 1), 1, 1051) :
  is_key_start(c) != 0 ? add_hash_step(w(w(w(w(w(w(w(w(w(s, 1030, 1), 1037, 0), 1031, 1), 1032, 1), 1034, 1), 1033, pos), 1038, 0), 1039, 0), 1049, 0), c) :
  set_err(s, 6);

fn end_key_check(s:ints) -> ints =
  let sc = r(s, 1031) in
  let sl = r(s, 1032) in
  let kl = r(s, 1034) in
  kl == 0 ? set_err(s, 5) :
  (sc < 2 || sl == 0) ? set_err(s, 6) : s;

fn handle_key_after_dash(s:ints, c:int) -> ints =
  c == 61 ? set_err(s, 5) :
  is_key_start(c) != 0 ? add_hash_step(w(w(w(s, 1031, 1), 1032, 1), 1034, 1), c) :
  set_err(s, 6);

fn handle_key_dot(s:ints, sc:int, sl:int, kl:int) -> ints =
  sl == 0 ? set_err(s, 6) :
  add_hash_step(w(w(w(s, 1031, sc + 1), 1032, 0), 1034, kl + 1), 46);

fn handle_key_eq_after(s:ints) -> ints =
  w_if(s, r(s, 1024) == 0 ? 1 : 0, 1030, 3);

fn handle_key_eq(s:ints) -> ints =
  handle_key_eq_after(end_key_check(s));

fn handle_key_ws_after(s:ints) -> ints =
  w_if(s, r(s, 1024) == 0 ? 1 : 0, 1030, 2);

fn handle_key_ws(s:ints) -> ints =
  handle_key_ws_after(end_key_check(s));

fn handle_key_char(s:ints, c:int) -> ints =
  let sl = r(s, 1032) in
  let sc = r(s, 1031) in
  let kl = r(s, 1034) in
  kl == 0 ? handle_key_after_dash(s, c) :
  c == 46 ? handle_key_dot(s, sc, sl, kl) :
  c == 61 ? handle_key_eq(s) :
  is_ws(c) != 0 ? handle_key_ws(s) :
  sl == 0 ? (is_key_start(c) != 0 ? add_hash_step(w(w(s, 1032, 1), 1034, kl + 1), c) : set_err(s, 6)) :
  is_key_cont(c) != 0 ? add_hash_step(w(w(s, 1032, sl + 1), 1034, kl + 1), c) :
  set_err(s, 6);

fn parse_phase_byte(s:ints, ph:int, c:int, pos:int) -> ints =
  ph == 5 ? s :
  ph == 0 ? (is_ws(c) != 0 ? s : start_key_char(s, c, pos)) :
  ph == 1 ? handle_key_char(s, c) :
  ph == 2 ? (is_ws(c) != 0 ? s : (c == 61 ? w(s, 1030, 3) : set_err(s, 4))) :
  ph == 3 ? (is_ws(c) != 0 ? s : w(w(w(s, 1030, 4), 1042, pos), 1041, pos)) :
  ph == 4 ? (is_ws(c) != 0 ? s : w(s, 1041, pos)) :
  s;

fn parse_byte_step(s:ints, pos:int, len:int) -> ints =
  r(s, 1024) != 0 ? s :
  let c = r(s, pos) in
  let prev_cr = r(s, 1044) in
  (prev_cr != 0 && c != 10) ? set_err(s, 2) :
  c == 13 ? w(s, 1044, 1) :
  c == 10 ? finish_line(s) :
  is_val_print(c) == 0 ? set_err(s, 2) :
  parse_phase_byte(s, r(s, 1030), c, pos);

fn dup_check_pair(s:ints, i:int, j:int) -> ints =
  let same = (r(s, 2144 + i) == r(s, 2144 + j) &&
              r(s, 2048 + i) == r(s, 2048 + j) &&
              r(s, 2080 + i) == r(s, 2080 + j) &&
              r(s, 2112 + i) == r(s, 2112 + j)) ? 1 : 0 in
  same != 0 ? set_err(s, 9) : s;

fn dup_check_step(s:ints, p:int, cnt:int) -> ints =
  r(s, 1024) != 0 ? s :
  let i = p / 32 in
  let j = p % 32 in
  (i < j && j < cnt) ? dup_check_pair(s, i, j) : s;

fn after_scan_cr(s:ints) -> ints =
  (r(s, 1024) == 0 && r(s, 1044) != 0) ? set_err(s, 2) : s;

fn after_scan_eof(s:ints) -> ints =
  r(s, 1024) == 0 ? finish_line(s) : s;

fn after_scan_empty(s:ints) -> ints =
  (r(s, 1024) == 0 && r(s, 1027) == 0) ? set_err(s, 1) : s;

fn after_scan_dup(s:ints) -> ints =
  iterate(dup_check_step, (r(s, 1024) == 0 && r(s, 1027) > 1) ? 1024 : 0, s, r(s, 1027));

fn parse_sysctl_nonempty(s:ints, len:int) -> ints =
  after_scan_dup(after_scan_empty(after_scan_eof(after_scan_cr(iterate(parse_byte_step, len, s, len)))));

fn parse_sysctl_go(s:ints, len:int) -> ints =
  len <= 0 ? set_err(s, 1) : parse_sysctl_nonempty(s, len);

fn parse_sysctl(s:ints, len:int) -> ints =
  parse_sysctl_go(w(clear_tables(clear_state(s)), 1025, len), len);

// --- Test harness helpers ---
fn wr_res(s:ints, idx:int, ok:int) -> ints =
  let f = ok != 0 ? 1 : 0 in
  w_if(inc_if(w(s, 7944 + idx, f), f, 7937), f == 0 ? 1 : 0, 7939, idx);

fn chk_err(s:ints, idx:int, want:int) -> ints =
  wr_res(s, idx, r(s, 1024) == want ? 1 : 0);

fn chk_err_cnt(s:ints, idx:int, want_err:int, want_cnt:int) -> ints =
  wr_res(s, idx, (r(s, 1024) == want_err && r(s, 1027) == want_cnt) ? 1 : 0);

fn chk_err_cnt_ign(s:ints, idx:int, want_err:int, want_cnt:int, want_ign:int) -> ints =
  wr_res(s, idx, (r(s, 1024) == want_err && r(s, 1027) == want_cnt && r(s, 1051) == want_ign) ? 1 : 0);

fn put2(s:ints, p:int, a:int, b:int) -> ints = w(w(s, p, a), p + 1, b);
fn put3(s:ints, p:int, a:int, b:int, c:int) -> ints = w(put2(s, p, a, b), p + 2, c);
fn put4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = w(put3(s, p, a, b, c), p + 3, d);
fn put5(s:ints, p:int, a:int, b:int, c:int, d:int, e:int) -> ints = w(put4(s, p, a, b, c, d), p + 4, e);
fn put6(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = w(put5(s, p, a, b, c, d, e), p + 5, f);
fn put7(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> ints = w(put6(s, p, a, b, c, d, e, f), p + 6, g);
fn put8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints = w(put7(s, p, a, b, c, d, e, f, g), p + 7, h);

// Common key prefix writers
fn wr_ab1(s:ints, p:int) -> ints = put5(s, p, 97, 46, 98, 61, 49);
fn wr_ab2(s:ints, p:int) -> ints = put5(s, p, 97, 46, 98, 61, 50);
fn wr_cd3(s:ints, p:int) -> ints = put5(s, p, 99, 46, 100, 61, 51);
fn wr_ipfwd(s:ints, p:int) -> ints =
  put7(put8(put8(s, p, 110, 101, 116, 46, 105, 112, 118, 52), p + 8, 46, 105, 112, 95, 102, 111, 114, 119), p + 16, 97, 114, 100, 32, 61, 32, 49);

fn fill_a_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 97);
fn fill_sp_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 32);

// --- Valid tests 0..21 ---
fn test_00(s:ints) -> ints = chk_err_cnt(parse_sysctl(wr_ab1(clear_input(s), 0), 5), 0, 0, 1);
fn test_01(s:ints) -> ints = chk_err_cnt(parse_sysctl(w(wr_ab1(clear_input(s), 0), 5, 10), 6), 1, 0, 1);
fn test_02(s:ints) -> ints = chk_err_cnt(parse_sysctl(put2(wr_ab1(clear_input(s), 0), 5, 13, 10), 7), 2, 0, 1);
fn test_03(s:ints) -> ints = chk_err_cnt(parse_sysctl(w(wr_ipfwd(clear_input(s), 0), 23, 10), 24), 3, 0, 1);
fn test_04(s:ints) -> ints = chk_err_cnt(parse_sysctl(put3(put8(clear_input(s), 0, 32, 32, 97, 46, 98, 9, 61, 9), 8, 49, 32, 32), 11), 4, 0, 1);
fn test_05(s:ints) -> ints = chk_err_cnt(parse_sysctl(w(wr_ab1(put4(clear_input(s), 0, 35, 32, 99, 10), 4), 9, 10), 10), 5, 0, 1);
fn test_06(s:ints) -> ints = chk_err_cnt(parse_sysctl(w(wr_ab1(put5(clear_input(s), 0, 59, 32, 99, 10, 10), 5), 10, 10), 11), 6, 0, 1);
fn test_07(s:ints) -> ints = chk_err_cnt(parse_sysctl(wr_ab1(put6(clear_input(s), 0, 32, 32, 35, 32, 99, 10), 6), 11), 7, 0, 1);
fn test_08(s:ints) -> ints = chk_err_cnt_ign(parse_sysctl(wr_ab1(w(clear_input(s), 0, 45), 1), 6), 8, 0, 1, 1);
fn test_09(s:ints) -> ints = chk_err_cnt_ign(parse_sysctl(wr_cd3(put3(clear_input(s), 0, 32, 32, 45), 3), 8), 9, 0, 1, 1);
fn test_10(s:ints) -> ints = chk_err_cnt(parse_sysctl(put6(clear_input(s), 0, 97, 46, 98, 61, 45, 49), 6), 10, 0, 1);
fn test_11(s:ints) -> ints = chk_err_cnt(parse_sysctl(put5(put4(clear_input(s), 0, 97, 46, 98, 61), 4, 48, 32, 49, 32, 50), 9), 11, 0, 1);
fn test_12(s:ints) -> ints = chk_err_cnt(parse_sysctl(put5(put4(clear_input(s), 0, 97, 46, 98, 61), 4, 49, 9, 50, 9, 51), 9), 12, 0, 1);
fn test_13(s:ints) -> ints = chk_err_cnt(parse_sysctl(put3(put8(clear_input(s), 0, 107, 48, 46, 97, 95, 49, 45, 98), 8, 61, 111, 107), 11), 13, 0, 1);
fn test_14(s:ints) -> ints = chk_err_cnt(parse_sysctl(put7(clear_input(s), 0, 95, 97, 46, 95, 98, 61, 49), 7), 14, 0, 1);
fn test_15(s:ints) -> ints = chk_err_cnt(parse_sysctl(put7(clear_input(s), 0, 48, 46, 49, 46, 50, 61, 57), 7), 15, 0, 1);
fn test_16(s:ints) -> ints = chk_err_cnt(parse_sysctl(w(wr_cd3(w(wr_ab1(clear_input(s), 0), 5, 10), 6), 11, 10), 12), 16, 0, 2);
fn test_17(s:ints) -> ints = chk_err_cnt(parse_sysctl(put2(wr_cd3(put2(wr_ab1(clear_input(s), 0), 5, 13, 10), 7), 12, 13, 10), 14), 17, 0, 2);
fn test_18(s:ints) -> ints = chk_err_cnt(parse_sysctl(w(put8(clear_input(s), 0, 97, 46, 98, 46, 99, 46, 100, 61), 8, 49), 9), 18, 0, 1);
fn test_19(s:ints) -> ints = chk_err_cnt(parse_sysctl(put3(put8(put4(clear_input(s), 0, 97, 46, 98, 61), 4, 47, 118, 97, 114, 47, 108, 111, 103), 12, 47, 37, 101), 15), 19, 0, 1);
fn test_20(s:ints) -> ints = chk_err_cnt(parse_sysctl(iterate(fill_a_step, 128, put4(clear_input(s), 0, 97, 46, 98, 61), 4), 132), 20, 0, 1);
fn test_21(s:ints) -> ints = chk_err_cnt(parse_sysctl(iterate(fill_sp_step, 4, iterate(fill_a_step, 128, put4(clear_input(s), 0, 97, 46, 98, 61), 4), 132), 136), 21, 0, 1);

// --- Invalid tests 22..43 ---
fn test_22(s:ints) -> ints = chk_err(parse_sysctl(clear_input(s), 0), 22, 1);
fn test_23(s:ints) -> ints = chk_err(parse_sysctl(put6(clear_input(s), 0, 32, 32, 32, 10, 9, 10), 6), 23, 1);
fn test_24(s:ints) -> ints = chk_err(parse_sysctl(w(put8(clear_input(s), 0, 35, 32, 104, 10, 59, 32, 104, 50), 8, 10), 9), 24, 1);
fn test_25(s:ints) -> ints = chk_err(parse_sysctl(put6(clear_input(s), 0, 97, 46, 98, 61, 49, 0), 6), 25, 2);
fn test_26(s:ints) -> ints = chk_err(parse_sysctl(put5(clear_input(s), 0, 97, 46, 98, 61, 1), 5), 26, 2);
fn test_27(s:ints) -> ints = chk_err(parse_sysctl(put5(clear_input(s), 0, 97, 46, 98, 61, 127), 5), 27, 2);
fn test_28(s:ints) -> ints = chk_err(parse_sysctl(w(wr_ab1(clear_input(s), 0), 5, 13), 6), 28, 2);
fn test_29(s:ints) -> ints = chk_err(parse_sysctl(put3(clear_input(s), 0, 97, 46, 98), 3), 29, 4);
fn test_30(s:ints) -> ints = chk_err(parse_sysctl(put5(clear_input(s), 0, 97, 46, 98, 32, 99), 5), 30, 4);
fn test_31(s:ints) -> ints = chk_err(parse_sysctl(put2(clear_input(s), 0, 61, 49), 2), 31, 5);
fn test_32(s:ints) -> ints = chk_err(parse_sysctl(put3(clear_input(s), 0, 45, 61, 49), 3), 32, 5);
fn test_33(s:ints) -> ints = chk_err(parse_sysctl(put5(clear_input(s), 0, 102, 111, 111, 61, 49), 5), 33, 6);
fn test_34(s:ints) -> ints = chk_err(parse_sysctl(wr_ab1(w(clear_input(s), 0, 46), 1), 6), 34, 6);
fn test_35(s:ints) -> ints = chk_err(parse_sysctl(put6(clear_input(s), 0, 97, 46, 98, 46, 61, 49), 6), 35, 6);
fn test_36(s:ints) -> ints = chk_err(parse_sysctl(put6(clear_input(s), 0, 97, 46, 46, 98, 61, 49), 6), 36, 6);
fn test_37(s:ints) -> ints = chk_err(parse_sysctl(put5(clear_input(s), 0, 65, 46, 98, 61, 49), 5), 37, 6);
fn test_38(s:ints) -> ints = chk_err(parse_sysctl(wr_ab1(put2(clear_input(s), 0, 45, 32), 2), 7), 38, 6);
fn test_39(s:ints) -> ints = chk_err(parse_sysctl(put6(clear_input(s), 0, 97, 46, 45, 98, 61, 49), 6), 39, 6);
fn test_40(s:ints) -> ints = chk_err(parse_sysctl(put4(clear_input(s), 0, 97, 46, 98, 61), 4), 40, 7);
fn test_41(s:ints) -> ints = chk_err(parse_sysctl(put8(clear_input(s), 0, 97, 46, 98, 61, 32, 32, 9, 10), 8), 41, 7);
fn test_42(s:ints) -> ints = chk_err(parse_sysctl(iterate(fill_a_step, 129, put4(clear_input(s), 0, 97, 46, 98, 61), 4), 133), 42, 8);
fn test_43(s:ints) -> ints = chk_err(parse_sysctl(w(wr_ab2(w(w(wr_ab1(clear_input(s), 0), 5, 10), 6, 45), 7), 12, 10), 13), 43, 9);

fn run_a(s:ints) -> ints =
  test_10(test_09(test_08(test_07(test_06(test_05(test_04(test_03(test_02(test_01(test_00(s)))))))))));

fn run_b(s:ints) -> ints =
  test_21(test_20(test_19(test_18(test_17(test_16(test_15(test_14(test_13(test_12(test_11(s)))))))))));

fn run_c(s:ints) -> ints =
  test_32(test_31(test_30(test_29(test_28(test_27(test_26(test_25(test_24(test_23(test_22(s)))))))))));

fn run_d(s:ints) -> ints =
  test_43(test_42(test_41(test_40(test_39(test_38(test_37(test_36(test_35(test_34(test_33(s)))))))))));

fn finalize(s:ints) -> ints =
  let overall = r(s, 7937) == 44 ? 1 : 0 in
  // MAGIC_HEX = 0x53595343 ("SYSC") = 1398362947
  w(w(w(w(w(w(s, 7936, overall), 7938, 44), 7940, 1), 7941, 1), 7942, 1), 7943, 1398362947);

fn main(s:ints) -> ints =
  finalize(run_d(run_c(run_b(run_a(w(w(w(s, 7937, 0), 7939, 999), 7936, 0))))));
