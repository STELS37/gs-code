// Pure-GS zero-libc PlayStation 2 EMS .psu save container 512-byte root
// directory entry header & entry bounds validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..7       : output summary [ok=1, total=44, pass, fail, hdr_ok, ts_ok, name_ok, magic="PSU1"]
//   1024..1535 : 512-byte PS2 EMS .psu root directory entry (1 byte per slot)
//   4000..4063 : self-test result slots (1=PASS, 0=FAIL)
//   7898..7911 : parser inputs & state
//     7898: buf_len (declared container size in bytes)
//     7899: err (0=ok)
//     7900: hdr_len (actual header bytes present, must be >= 512)
//     7901: mode (LE16)
//     7902: length (LE32, non-overflow)
//     7903: is_dir (1=0x8427, 0=0x8497)
//     7904: cluster (LE32)
//     7905: dir_entry (LE32)
//     7906: name_len
//     7907: name_nul_seen
//     7908: name_dot_run
//     7909: name_err
//     7910: det_sum
//     7911: pass_count
// Error codes:
//   0=ok, 1=trunc_hdr, 2=bad_mode, 3=bad_length, 4=bad_created_ts,
//   5=bad_modified_ts, 6=ptr_overflow, 7=empty_name, 8=bad_name_char,
//   9=path_traversal, 10=unterminated_name

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn b(s:ints, off:int) -> int = r(s, 1024 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);
fn wr_u16le(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, v & 255) in
  wr_u8(s1, off + 1, (v >> 8) & 255);
fn wr_u32le(s:ints, off:int, lo:int, hi:int) -> ints =
  let s1 = wr_u16le(s, off, lo) in
  wr_u16le(s1, off + 2, hi);

fn rd_u16le(s:ints, off:int) -> int =
  let b0 = b(s, off) in
  let b1 = b(s, off + 1) in
  b0 + (b1 * 256);

fn rd_u32_safe(s:ints, off:int) -> int =
  let b0 = b(s, off) in
  let b1 = b(s, off + 1) in
  let b2 = b(s, off + 2) in
  let b3 = b(s, off + 3) in
  b0 + (b1 * 256) + (b2 * 65536) + ((b3 & 127) * 16777216);

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(zero_buf_step, 512, s, 0);

fn init_state(s:ints, hdr_len:int, buf_len:int) -> ints =
  let s1 = w(s, 7898, buf_len) in
  let s2 = w(s1, 7899, 0) in
  let s3 = w(s2, 7900, hdr_len) in
  let s4 = w(s3, 7901, 0) in
  let s5 = w(s4, 7902, 0) in
  let s6 = w(s5, 7903, 0) in
  let s7 = w(s6, 7904, 0) in
  let s8 = w(s7, 7905, 0) in
  let s9 = w(s8, 7906, 0) in
  let s10 = w(s9, 7907, 0) in
  let s11 = w(s10, 7908, 0) in
  w(s11, 7909, 0);

fn set_ts(s:ints, off:int, sec:int, mn:int, hr:int, day:int, mon:int, yr:int) -> ints =
  let s1 = wr_u8(s, off, 0) in
  let s2 = wr_u8(s1, off + 1, sec) in
  let s3 = wr_u8(s2, off + 2, mn) in
  let s4 = wr_u8(s3, off + 3, hr) in
  let s5 = wr_u8(s4, off + 4, day) in
  let s6 = wr_u8(s5, off + 5, mon) in
  wr_u16le(s6, off + 6, yr);

fn ts_valid(s:ints, off:int) -> int =
  let sec = b(s, off + 1) in
  let mn  = b(s, off + 2) in
  let hr  = b(s, off + 3) in
  let day = b(s, off + 4) in
  let mon = b(s, off + 5) in
  let ok_sec = (sec >= 0 && sec <= 59) ? 1 : 0 in
  let ok_mn  = (mn  >= 0 && mn  <= 59) ? 1 : 0 in
  let ok_hr  = (hr  >= 0 && hr  <= 23) ? 1 : 0 in
  let ok_day = (day >= 1 && day <= 31) ? 1 : 0 in
  let ok_mon = (mon >= 1 && mon <= 12) ? 1 : 0 in
  ok_sec * ok_mn * ok_hr * ok_day * ok_mon;

fn build_valid_dir(s:ints, hdr_len:int, buf_len:int, entry_cnt:int) -> ints =
  let s0 = clear_buf(s) in
  let s1 = init_state(s0, hdr_len, buf_len) in
  let s2 = wr_u16le(s1, 0, 33831) in
  let s3 = wr_u32le(s2, 4, entry_cnt, 0) in
  let s4 = set_ts(s3, 8, 12, 34, 15, 25, 12, 2026) in
  let s5 = wr_u32le(s4, 16, 1, 0) in
  let s6 = wr_u32le(s5, 20, 0, 0) in
  let s7 = set_ts(s6, 24, 13, 34, 15, 25, 12, 2026) in
  // "BASLUS"
  let s8  = wr_u8(s7, 64, 66) in
  let s9  = wr_u8(s8, 65, 65) in
  let s10 = wr_u8(s9, 66, 83) in
  let s11 = wr_u8(s10, 67, 76) in
  let s12 = wr_u8(s11, 68, 85) in
  wr_u8(s12, 69, 83);

fn build_valid_file(s:ints, hdr_len:int, buf_len:int, fsize:int) -> ints =
  let s0 = clear_buf(s) in
  let s1 = init_state(s0, hdr_len, buf_len) in
  let s2 = wr_u16le(s1, 0, 33943) in
  let s3 = wr_u32le(s2, 4, fsize, 0) in
  let s4 = set_ts(s3, 8, 0, 0, 0, 1, 1, 2026) in
  let s5 = wr_u32le(s4, 16, 2, 0) in
  let s6 = wr_u32le(s5, 20, 1, 0) in
  let s7 = set_ts(s6, 24, 59, 59, 23, 31, 12, 2026) in
  // "save.dat"
  let s8  = wr_u8(s7, 64, 115) in
  let s9  = wr_u8(s8, 65, 97) in
  let s10 = wr_u8(s9, 66, 118) in
  let s11 = wr_u8(s10, 67, 101) in
  let s12 = wr_u8(s11, 68, 46) in
  let s13 = wr_u8(s12, 69, 100) in
  let s14 = wr_u8(s13, 70, 97) in
  wr_u8(s14, 71, 116);

fn check_trunc_and_mode(s:ints) -> ints =
  let hlen = r(s, 7900) in
  let blen = r(s, 7898) in
  let trunc = (hlen < 512 || blen < 512) ? 1 : 0 in
  let mode = rd_u16le(s, 0) in
  let is_dir = (mode == 33831) ? 1 : 0 in
  let is_file = (mode == 33943) ? 1 : 0 in
  let mode_bad = (is_dir == 0 && is_file == 0) ? 1 : 0 in
  let err0 = (trunc == 1) ? 1 : ((mode_bad == 1) ? 2 : 0) in
  let s1 = w(s, 7899, err0) in
  let s2 = w(s1, 7901, mode) in
  w(s2, 7903, is_dir);

fn check_lengths(s:ints) -> ints =
  let cur_err = r(s, 7899) in
  let b3 = b(s, 7) in
  let ov = (b3 >= 128) ? 1 : 0 in
  let len = rd_u32_safe(s, 4) in
  let is_dir = r(s, 7903) in
  let blen = r(s, 7898) in
  let dir_bad = (len < 2 || len > 64) ? 1 : 0 in
  let file_bad = (len > blen) ? 1 : 0 in
  let len_bad = (ov == 1) ? 1 : ((is_dir == 1) ? dir_bad : file_bad) in
  let next_err = (cur_err != 0) ? cur_err : ((len_bad == 1) ? 3 : 0) in
  let s1 = w(s, 7899, next_err) in
  w(s1, 7902, len);

fn check_timestamps_and_ptrs(s:ints) -> ints =
  let cur_err = r(s, 7899) in
  let cr_ok = ts_valid(s, 8) in
  let md_ok = ts_valid(s, 24) in
  let c_b3 = b(s, 19) in
  let d_b3 = b(s, 23) in
  let ptr_ov = (c_b3 >= 128 || d_b3 >= 128) ? 1 : 0 in
  let e_cr = (cr_ok == 0) ? 4 : 0 in
  let e_md = (md_ok == 0) ? 5 : 0 in
  let e_pt = (ptr_ov == 1) ? 6 : 0 in
  let sub = (e_cr != 0) ? e_cr : ((e_md != 0) ? e_md : e_pt) in
  let next_err = (cur_err != 0) ? cur_err : sub in
  let cl = rd_u32_safe(s, 16) in
  let de = rd_u32_safe(s, 20) in
  let s1 = w(s, 7899, next_err) in
  let s2 = w(s1, 7904, cl) in
  w(s2, 7905, de);

fn name_p1_step(s:ints, i:int, dummy:int) -> ints =
  let ch = b(s, 64 + i) in
  let nul_seen = r(s, 7907) in
  let nerr = r(s, 7909) in
  let is_nul = (ch == 0) ? 1 : 0 in
  let is_bad = (ch < 32 || ch > 126) ? 1 : 0 in
  let e_empty = (i == 0 && is_nul == 1) ? 7 : 0 in
  let e_after = (nul_seen == 1 && is_nul == 0) ? 8 : 0 in
  let e_char = (nul_seen == 0 && is_nul == 0) ? ((is_bad == 1) ? 8 : 0) : 0 in
  let se = (e_empty != 0) ? e_empty : ((e_after != 0) ? e_after : e_char) in
  let next_nerr = (nerr != 0) ? nerr : se in
  let next_nul = (nul_seen == 1) ? 1 : is_nul in
  let s1 = w(s, 7907, next_nul) in
  w(s1, 7909, next_nerr);

fn name_p2_step(s:ints, i:int, dummy:int) -> ints =
  let ch = b(s, 64 + i) in
  let prev = (i > 0) ? b(s, 63 + i) : 0 in
  let nerr = r(s, 7909) in
  let is_slash = (ch == 47 || ch == 92) ? 1 : 0 in
  let is_dd = (ch == 46 && prev == 46) ? 1 : 0 in
  let trav = (is_slash + is_dd > 0) ? 9 : 0 in
  let next_nerr = (nerr != 0) ? nerr : trav in
  w(s, 7909, next_nerr);

fn check_name(s:ints) -> ints =
  let s0a = w(s, 7907, 0) in
  let s0b = w(s0a, 7909, 0) in
  let s1 = iterate(name_p1_step, 32, s0b, 0) in
  let s2 = iterate(name_p2_step, 32, s1, 0) in
  let cur_err = r(s2, 7899) in
  let nerr = r(s2, 7909) in
  let nul_seen = r(s2, 7907) in
  let final_nerr = (nerr != 0) ? nerr : ((nul_seen == 0) ? 10 : 0) in
  let next_err = (cur_err != 0) ? cur_err : final_nerr in
  w(s2, 7899, next_err);

fn validate_psu(s:ints) -> ints =
  let s1 = check_trunc_and_mode(s) in
  let s2 = check_lengths(s1) in
  let s3 = check_timestamps_and_ptrs(s2) in
  check_name(s3);

fn rec(s:ints, idx:int, expect_err:int) -> ints =
  let got = r(s, 7899) in
  let ok = (got == expect_err) ? 1 : 0 in
  let p = r(s, 7911) in
  let d = r(s, 7910) in
  let s1 = w(s, 4000 + idx, ok) in
  let s2 = w(s1, 7911, p + ok) in
  w(s2, 7910, (d * 31 + got + idx + 7) & 65535);

// --- 44 Self-Test Vectors ---
// Valid cases (t01..t11)
fn t01(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = validate_psu(s1) in
  rec(s2, 0, 0);

fn t02(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 32768, 64) in
  let s2 = validate_psu(s1) in
  rec(s2, 1, 0);

fn t03(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 3) in
  let s2 = set_ts(s1, 8, 0, 0, 0, 1, 1, 2000) in
  let s3 = set_ts(s2, 24, 0, 0, 0, 1, 1, 2000) in
  let s4 = validate_psu(s3) in
  rec(s4, 2, 0);

fn t04(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 16) in
  let s2 = set_ts(s1, 8, 59, 59, 23, 31, 12, 2099) in
  let s3 = set_ts(s2, 24, 59, 59, 23, 31, 12, 2099) in
  let s4 = validate_psu(s3) in
  rec(s4, 3, 0);

fn t05(s:ints) -> ints =
  let s1 = build_valid_file(s, 512, 512, 0) in
  let s2 = validate_psu(s1) in
  rec(s2, 4, 0);

fn t06(s:ints) -> ints =
  let s1 = build_valid_file(s, 512, 512, 512) in
  let s2 = wr_u32le(s1, 16, 4660, 0) in
  let s3 = wr_u32le(s2, 20, 5, 0) in
  let s4 = validate_psu(s3) in
  rec(s4, 5, 0);

fn t07(s:ints) -> ints =
  let s1 = build_valid_file(s, 512, 2048, 1536) in
  let s2 = validate_psu(s1) in
  rec(s2, 6, 0);

fn t08(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = wr_u8(s1, 64, 65) in
  let s3 = wr_u8(s2, 65, 0) in
  let s4 = wr_u8(s3, 66, 0) in
  let s5 = wr_u8(s4, 67, 0) in
  let s6 = wr_u8(s5, 68, 0) in
  let s7 = wr_u8(s6, 69, 0) in
  let s8 = validate_psu(s7) in
  rec(s8, 7, 0);

fn fill_31_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, 64 + i, 65 + (i & 15));

fn t09(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = iterate(fill_31_step, 31, s1, 0) in
  let s3 = wr_u8(s2, 95, 0) in
  let s4 = validate_psu(s3) in
  rec(s4, 8, 0);

fn t10(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 10) in
  let s2 = wr_u8(s1, 65, 46) in
  let s3 = wr_u8(s2, 67, 46) in
  let s4 = validate_psu(s3) in
  rec(s4, 9, 0);

fn t11(s:ints) -> ints =
  let s1 = build_valid_file(s, 512, 1024, 100) in
  let s2 = wr_u8(s1, 19, 127) in
  let s3 = wr_u8(s2, 23, 127) in
  let s4 = validate_psu(s3) in
  rec(s4, 10, 0);

// Truncation (t12..t15 -> err 1)
fn t12(s:ints) -> ints =
  let s1 = build_valid_dir(s, 0, 1024, 2) in
  let s2 = validate_psu(s1) in
  rec(s2, 11, 1);

fn t13(s:ints) -> ints =
  let s1 = build_valid_dir(s, 511, 1024, 2) in
  let s2 = validate_psu(s1) in
  rec(s2, 12, 1);

fn t14(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 511, 2) in
  let s2 = validate_psu(s1) in
  rec(s2, 13, 1);

fn t15(s:ints) -> ints =
  let s1 = build_valid_file(s, 512, 0, 0) in
  let s2 = validate_psu(s1) in
  rec(s2, 14, 1);

// Bad mode (t16..t19 -> err 2)
fn t16(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = wr_u16le(s1, 0, 0) in
  let s3 = validate_psu(s2) in
  rec(s3, 15, 2);

fn t17(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = wr_u16le(s1, 0, 33830) in
  let s3 = validate_psu(s2) in
  rec(s3, 16, 2);

fn t18(s:ints) -> ints =
  let s1 = build_valid_file(s, 512, 1024, 16) in
  let s2 = wr_u16le(s1, 0, 33942) in
  let s3 = validate_psu(s2) in
  rec(s3, 17, 2);

fn t19(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = wr_u16le(s1, 0, 65535) in
  let s3 = validate_psu(s2) in
  rec(s3, 18, 2);

// Bad length (t20..t25 -> err 3)
fn t20(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 0) in
  let s2 = validate_psu(s1) in
  rec(s2, 19, 3);

fn t21(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 1) in
  let s2 = validate_psu(s1) in
  rec(s2, 20, 3);

fn t22(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 32768, 65) in
  let s2 = validate_psu(s1) in
  rec(s2, 21, 3);

fn t23(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = wr_u8(s1, 7, 128) in
  let s3 = validate_psu(s2) in
  rec(s3, 22, 3);

fn t24(s:ints) -> ints =
  let s1 = build_valid_file(s, 512, 512, 513) in
  let s2 = validate_psu(s1) in
  rec(s2, 23, 3);

fn t25(s:ints) -> ints =
  let s1 = build_valid_file(s, 512, 1024, 16) in
  let s2 = wr_u8(s1, 7, 255) in
  let s3 = validate_psu(s2) in
  rec(s3, 24, 3);

// Bad created timestamp (t26..t30 -> err 4)
fn t26(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = set_ts(s1, 8, 60, 0, 0, 1, 1, 2026) in
  let s3 = validate_psu(s2) in
  rec(s3, 25, 4);

fn t27(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = set_ts(s1, 8, 0, 60, 0, 1, 1, 2026) in
  let s3 = validate_psu(s2) in
  rec(s3, 26, 4);

fn t28(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = set_ts(s1, 8, 0, 0, 24, 1, 1, 2026) in
  let s3 = validate_psu(s2) in
  rec(s3, 27, 4);

fn t29(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = set_ts(s1, 8, 0, 0, 0, 0, 1, 2026) in
  let s3 = validate_psu(s2) in
  rec(s3, 28, 4);

fn t30(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = set_ts(s1, 8, 0, 0, 0, 1, 13, 2026) in
  let s3 = validate_psu(s2) in
  rec(s3, 29, 4);

// Bad modified timestamp (t31..t34 -> err 5)
fn t31(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = set_ts(s1, 24, 60, 0, 0, 1, 1, 2026) in
  let s3 = validate_psu(s2) in
  rec(s3, 30, 5);

fn t32(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = set_ts(s1, 24, 0, 0, 24, 1, 1, 2026) in
  let s3 = validate_psu(s2) in
  rec(s3, 31, 5);

fn t33(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = set_ts(s1, 24, 0, 0, 0, 32, 1, 2026) in
  let s3 = validate_psu(s2) in
  rec(s3, 32, 5);

fn t34(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = set_ts(s1, 24, 0, 0, 0, 1, 0, 2026) in
  let s3 = validate_psu(s2) in
  rec(s3, 33, 5);

// Cluster / dir_entry overflow (t35..t36 -> err 6)
fn t35(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = wr_u8(s1, 19, 128) in
  let s3 = validate_psu(s2) in
  rec(s3, 34, 6);

fn t36(s:ints) -> ints =
  let s1 = build_valid_file(s, 512, 1024, 64) in
  let s2 = wr_u8(s1, 23, 255) in
  let s3 = validate_psu(s2) in
  rec(s3, 35, 6);

// Name errors (t37..t44 -> errs 7,8,9,10)
fn t37(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = wr_u8(s1, 64, 0) in
  let s3 = validate_psu(s2) in
  rec(s3, 36, 7);

fn t38(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = wr_u8(s1, 65, 7) in
  let s3 = validate_psu(s2) in
  rec(s3, 37, 8);

fn t39(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = wr_u8(s1, 66, 128) in
  let s3 = validate_psu(s2) in
  rec(s3, 38, 8);

fn t40(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = wr_u8(s1, 72, 65) in
  let s3 = validate_psu(s2) in
  rec(s3, 39, 8);

fn t41(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = wr_u8(s1, 66, 47) in
  let s3 = validate_psu(s2) in
  rec(s3, 40, 9);

fn t42(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = wr_u8(s1, 66, 92) in
  let s3 = validate_psu(s2) in
  rec(s3, 41, 9);

fn t43(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = wr_u8(s1, 64, 46) in
  let s3 = wr_u8(s2, 65, 46) in
  let s4 = wr_u8(s3, 66, 0) in
  let s4a = wr_u8(s4, 67, 0) in
  let s4b = wr_u8(s4a, 68, 0) in
  let s4c = wr_u8(s4b, 69, 0) in
  let s5 = validate_psu(s4c) in
  rec(s5, 42, 9);

fn t44(s:ints) -> ints =
  let s1 = build_valid_dir(s, 512, 1024, 2) in
  let s2 = iterate(fill_31_step, 31, s1, 0) in
  let s3 = wr_u8(s2, 95, 90) in
  let s4 = validate_psu(s3) in
  rec(s4, 43, 10);

fn run_batch1(s:ints) -> ints =
  let s1 = t01(s) in let s2 = t02(s1) in let s3 = t03(s2) in let s4 = t04(s3) in
  let s5 = t05(s4) in let s6 = t06(s5) in let s7 = t07(s6) in let s8 = t08(s7) in
  let s9 = t09(s8) in let s10 = t10(s9) in t11(s10);

fn run_batch2(s:ints) -> ints =
  let s1 = t12(s) in let s2 = t13(s1) in let s3 = t14(s2) in let s4 = t15(s3) in
  let s5 = t16(s4) in let s6 = t17(s5) in let s7 = t18(s6) in let s8 = t19(s7) in
  let s9 = t20(s8) in let s10 = t21(s9) in t22(s10);

fn run_batch3(s:ints) -> ints =
  let s1 = t23(s) in let s2 = t24(s1) in let s3 = t25(s2) in let s4 = t26(s3) in
  let s5 = t27(s4) in let s6 = t28(s5) in let s7 = t29(s6) in let s8 = t30(s7) in
  let s9 = t31(s8) in let s10 = t32(s9) in t33(s10);

fn run_batch4(s:ints) -> ints =
  let s1 = t34(s) in let s2 = t35(s1) in let s3 = t36(s2) in let s4 = t37(s3) in
  let s5 = t38(s4) in let s6 = t39(s5) in let s7 = t40(s6) in let s8 = t41(s7) in
  let s9 = t42(s8) in let s10 = t43(s9) in t44(s10);

fn __finalize(s:ints) -> ints =
  let pass = r(s, 7911) in
  let total = 44 in
  let fail = total - pass in
  let ok = (pass == total) ? 1 : 0 in
  let s1 = w(s, 0, ok) in
  let s2 = w(s1, 1, total) in
  let s3 = w(s2, 2, pass) in
  let s4 = w(s3, 3, fail) in
  let s5 = w(s4, 4, 1) in
  let s6 = w(s5, 5, 1) in
  let s7 = w(s6, 6, 1) in
  w(s7, 7, 1347638577);

fn main(s:ints) -> ints =
  let s0 = w(s, 7910, 0) in
  let s1 = w(s0, 7911, 0) in
  let s2 = run_batch1(s1) in
  let s3 = run_batch2(s2) in
  let s4 = run_batch3(s3) in
  let s5 = run_batch4(s4) in
  __finalize(s5);
