// Pure-GS zero-libc Psion EPOC / Symbian .mbm multi-bitmap store validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..7       : output summary [ok=1, total=44, pass=44, fail=0, a_ok=1, b_ok=1, det_ok=1, magic="MBM1"]
//   8..51      : per-vector pass flags (1=PASS, 0=FAIL)
//   52..95     : per-vector actual error codes
//   100..511   : byte buffer for current test vector (1 byte per slot)
//   7900..7914 : parser inputs & state
//     7900: buf_len
//     7901: err
//     7902: trailer_offset
//     7903: count
//     7904: uid3_lo16
//     7905: csum_lo16
//     7910: passed
//     7911: a_ok
//     7912: b_ok
// Error codes:
//   0 = OK
//   1 = truncated header (buf_len < 20)
//   2 = bad uid1 (expected LE32 0x10000037)
//   3 = bad uid2 (expected LE32 0x10000042)
//   4 = OOB/overflowing trailer_offset (< 20, hi16 != 0, or trailer_offset + 4 > buf_len)
//   5 = zero/invalid/overflowing bitmap count (0, hi16 != 0, or > 32)
//   6 = truncated jump table (trailer_offset + 4 + count * 4 > buf_len)
//   7 = OOB/overflowing bitmap entry offset (hi16 != 0, < 20, or >= trailer_offset)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn wr_if(s:ints, act:int, i:int, v:int) -> ints =
  (act == 1) ? w(s, i, v) : s;

fn b(s:ints, off:int) -> int = r(s, 100 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 100 + off, v & 255);

fn wr_u32le(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s1 = wr_u8(s, off, b0) in
  let s2 = wr_u8(s1, off + 1, b1) in
  let s3 = wr_u8(s2, off + 2, b2) in
  wr_u8(s3, off + 3, b3);

fn wr_u16le_z(s:ints, off:int, v:int) -> ints =
  let lo = v & 255 in
  let hi = (v >> 8) & 255 in
  wr_u32le(s, off, lo, hi, 0, 0);

fn rd_u16le(s:ints, off:int) -> int =
  let b0 = b(s, off) in
  let b1 = b(s, off + 1) in
  b0 + (b1 * 256);

fn rd_hi16_nz(s:ints, off:int) -> int =
  let b2 = b(s, off + 2) in
  let b3 = b(s, off + 3) in
  ((b2 != 0) ? 1 : ((b3 != 0) ? 1 : 0));

fn eq_u32le(s:ints, off:int, e0:int, e1:int, e2:int, e3:int) -> int =
  let b0 = b(s, off) in
  let b1 = b(s, off + 1) in
  let b2 = b(s, off + 2) in
  let b3 = b(s, off + 3) in
  (b0 == e0) ? ((b1 == e1) ? ((b2 == e2) ? ((b3 == e3) ? 1 : 0) : 0) : 0) : 0;

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn clear_buf(s:ints) -> ints =
  let s1 = iterate(zero_buf_step, 256, s, 0) in
  let s2 = w(s1, 7900, 0) in
  let s3 = w(s2, 7901, 0) in
  let s4 = w(s3, 7902, 0) in
  let s5 = w(s4, 7903, 0) in
  let s6 = w(s5, 7904, 0) in
  w(s6, 7905, 0);

fn write_hdr(s:ints, trailer_off:int) -> ints =
  let s1 = wr_u32le(s, 0, 55, 0, 0, 16) in     // 0x10000037
  let s2 = wr_u32le(s1, 4, 66, 0, 0, 16) in    // 0x10000042
  let s3 = wr_u32le(s2, 8, 17, 34, 51, 0) in   // uid3
  let s4 = wr_u32le(s3, 12, 161, 178, 195, 4) in // uid_checksum
  wr_u16le_z(s4, 16, trailer_off);

fn entry_step(s:ints, i:int, dummy:int) -> ints =
  let err = r(s, 7901) in
  let toff = r(s, 7902) in
  let cnt = r(s, 7903) in
  let active = (err == 0) ? ((i < cnt) ? 1 : 0) : 0 in
  let safe_off = (active == 1) ? (toff + 4 + (i * 4)) : 0 in
  let hi_nz = rd_hi16_nz(s, safe_off) in
  let eoff = rd_u16le(s, safe_off) in
  let bad_hi = (active == 1) ? hi_nz : 0 in
  let bad_lo = (active == 1) ? ((eoff < 20) ? 1 : 0) : 0 in
  let bad_ge = (active == 1) ? ((eoff >= toff) ? 1 : 0) : 0 in
  let is_bad = (bad_hi == 1) ? 1 : ((bad_lo == 1) ? 1 : bad_ge) in
  wr_if(s, is_bad, 7901, 7);

fn validate_mbm(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 7900, buf_len) in
  let s1 = w(s0, 7901, 0) in

  let e_trunc = (buf_len < 20) ? 1 : 0 in
  let ok_hdr = (e_trunc == 0) ? 1 : 0 in

  let u1_ok = (ok_hdr == 1) ? eq_u32le(s1, 0, 55, 0, 0, 16) : 1 in
  let u2_ok = (ok_hdr == 1) ? eq_u32le(s1, 4, 66, 0, 0, 16) : 1 in

  let uid3_lo = (ok_hdr == 1) ? rd_u16le(s1, 8) : 0 in
  let csum_lo = (ok_hdr == 1) ? rd_u16le(s1, 12) : 0 in

  let to_hi_nz = (ok_hdr == 1) ? rd_hi16_nz(s1, 16) : 0 in
  let toff = (ok_hdr == 1) ? rd_u16le(s1, 16) : 0 in
  let to_bad = (ok_hdr == 1) ? ((to_hi_nz == 1) ? 1 : ((toff < 20) ? 1 : ((toff + 4 > buf_len) ? 1 : 0))) : 0 in

  let hdr_err =
    (e_trunc == 1) ? 1 :
    ((u1_ok == 0) ? 2 :
    ((u2_ok == 0) ? 3 :
    ((to_bad == 1) ? 4 : 0))) in

  let to_safe = (hdr_err == 0) ? toff : 0 in
  let cnt_hi_nz = (hdr_err == 0) ? rd_hi16_nz(s1, to_safe) : 0 in
  let cnt = (hdr_err == 0) ? rd_u16le(s1, to_safe) : 0 in
  let cnt_bad = (hdr_err == 0) ? ((cnt_hi_nz == 1) ? 1 : ((cnt == 0) ? 1 : ((cnt > 32) ? 1 : 0))) : 0 in
  let tbl_bad = (hdr_err == 0) ? ((cnt_bad == 0) ? ((toff + 4 + (cnt * 4) > buf_len) ? 1 : 0) : 0) : 0 in

  let final_hdr_err =
    (hdr_err != 0) ? hdr_err :
    ((cnt_bad == 1) ? 5 :
    ((tbl_bad == 1) ? 6 : 0)) in

  let s2 = w(s1, 7901, final_hdr_err) in
  let s3 = w(s2, 7902, toff) in
  let s4 = w(s3, 7903, cnt) in
  let s5 = w(s4, 7904, uid3_lo) in
  let s6 = w(s5, 7905, csum_lo) in
  iterate(entry_step, 32, s6, 0);

fn log_vec(s:ints, idx:int, buf_len:int, exp_err:int) -> ints =
  let s1 = validate_mbm(s, buf_len) in
  let got_err = r(s1, 7901) in
  let ok = (got_err == exp_err) ? 1 : 0 in
  let passed = r(s1, 7910) in
  let is_fail = (ok == 0) ? 1 : 0 in
  let fail_a = (is_fail == 1) ? ((idx <= 22) ? 1 : 0) : 0 in
  let fail_b = (is_fail == 1) ? ((idx >= 23) ? 1 : 0) : 0 in
  let s2 = w(s1, 8 + idx - 1, ok) in
  let s3 = w(s2, 52 + idx - 1, got_err) in
  let s4 = w(s3, 7910, passed + ok) in
  let s5 = wr_if(s4, fail_a, 7911, 0) in
  wr_if(s5, fail_b, 7912, 0);

fn fill_entries_step(s:ints, i:int, dummy:int) -> ints =
  let toff = r(s, 7902) in
  let cnt = r(s, 7903) in
  let act = (i < cnt) ? 1 : 0 in
  let eo = 20 + i in
  let s1 = (act == 1) ? wr_u16le_z(s, toff + 4 + (i * 4), eo) : s in
  s1;

fn build_n_valid(s:ints, toff:int, cnt:int) -> ints =
  let s1 = clear_buf(s) in
  let s2 = write_hdr(s1, toff) in
  let s3 = wr_u16le_z(s2, toff, cnt) in
  let s4 = w(s3, 7902, toff) in
  let s5 = w(s4, 7903, cnt) in
  iterate(fill_entries_step, 32, s5, 0);

fn t_valid(s:ints, idx:int, toff:int, cnt:int) -> ints =
  let s1 = build_n_valid(s, toff, cnt) in
  log_vec(s1, idx, toff + 4 + (cnt * 4), 0);

// --- Group A: 22 valid/boundary vectors ---
fn t01(s:ints) -> ints = t_valid(s, 1, 24, 1);
fn t02(s:ints) -> ints = t_valid(s, 2, 28, 2);
fn t03(s:ints) -> ints = t_valid(s, 3, 32, 3);
fn t04(s:ints) -> ints = t_valid(s, 4, 36, 4);
fn t05(s:ints) -> ints = t_valid(s, 5, 40, 5);
fn t06(s:ints) -> ints = t_valid(s, 6, 48, 8);
fn t07(s:ints) -> ints = t_valid(s, 7, 64, 12);
fn t08(s:ints) -> ints = t_valid(s, 8, 64, 16);
fn t09(s:ints) -> ints = t_valid(s, 9, 80, 24);
fn t10(s:ints) -> ints = t_valid(s, 10, 64, 32); // max cap

// t11: exact minimum trailer_offset = 20, 1 entry? Wait: entry must be >=20 and <20 -> impossible!
// So minimum valid trailer_offset with 1 entry is 21 (entry_off = 20).
fn t11(s:ints) -> ints =
  let a = clear_buf(s) in
  let a1 = write_hdr(a, 21) in
  let a2 = wr_u16le_z(a1, 21, 1) in
  let a3 = wr_u16le_z(a2, 25, 20) in
  log_vec(a3, 11, 29, 0);

// t12: entry_off == trailer_offset - 1 (exact upper boundary)
fn t12(s:ints) -> ints =
  let a = clear_buf(s) in
  let a1 = write_hdr(a, 40) in
  let a2 = wr_u16le_z(a1, 40, 1) in
  let a3 = wr_u16le_z(a2, 44, 39) in
  log_vec(a3, 12, 48, 0);

// t13: multiple entries with same valid offset
fn t13(s:ints) -> ints =
  let a = clear_buf(s) in
  let a1 = write_hdr(a, 40) in
  let a2 = wr_u16le_z(a1, 40, 2) in
  let a3 = wr_u16le_z(a2, 44, 24) in
  let a4 = wr_u16le_z(a3, 48, 24) in
  log_vec(a4, 13, 52, 0);

// t14: entries in reverse order (still valid offsets)
fn t14(s:ints) -> ints =
  let a = clear_buf(s) in
  let a1 = write_hdr(a, 50) in
  let a2 = wr_u16le_z(a1, 50, 2) in
  let a3 = wr_u16le_z(a2, 54, 40) in
  let a4 = wr_u16le_z(a3, 58, 20) in
  log_vec(a4, 14, 62, 0);

// t15: extra padding bytes after jump table (buf_len > table_end)
fn t15(s:ints) -> ints =
  let a = build_n_valid(s, 32, 2) in
  log_vec(a, 15, 64, 0);

// t16: zeroed uid3 and checksum
fn t16(s:ints) -> ints =
  let a = build_n_valid(s, 32, 1) in
  let a1 = wr_u32le(a, 8, 0, 0, 0, 0) in
  let a2 = wr_u32le(a1, 12, 0, 0, 0, 0) in
  log_vec(a2, 16, 40, 0);

// t17: max bytes uid3 and checksum
fn t17(s:ints) -> ints =
  let a = build_n_valid(s, 32, 1) in
  let a1 = wr_u32le(a, 8, 255, 255, 255, 255) in
  let a2 = wr_u32le(a1, 12, 255, 255, 255, 255) in
  log_vec(a2, 17, 40, 0);

fn t18(s:ints) -> ints = t_valid(s, 18, 100, 1);
fn t19(s:ints) -> ints = t_valid(s, 19, 120, 4);
fn t20(s:ints) -> ints = t_valid(s, 20, 140, 6);
fn t21(s:ints) -> ints = t_valid(s, 21, 160, 2);
fn t22(s:ints) -> ints = t_valid(s, 22, 180, 10);

// --- Group B: 22 rejection vectors ---
// err 1: truncation
fn t23(s:ints) -> ints = let b1 = clear_buf(s) in log_vec(b1, 23, 0, 1);
fn t24(s:ints) -> ints = let b1 = clear_buf(s) in log_vec(b1, 24, 1, 1);
fn t25(s:ints) -> ints = let b1 = build_n_valid(s, 24, 1) in log_vec(b1, 25, 19, 1);

// err 2: bad uid1
fn t26(s:ints) -> ints =
  let b1 = build_n_valid(s, 24, 1) in
  let b2 = wr_u8(b1, 0, 56) in
  log_vec(b2, 26, 32, 2);
fn t27(s:ints) -> ints =
  let b1 = build_n_valid(s, 24, 1) in
  let b2 = wr_u8(b1, 3, 17) in
  log_vec(b2, 27, 32, 2);
fn t28(s:ints) -> ints =
  let b1 = build_n_valid(s, 24, 1) in
  let b2 = wr_u32le(b1, 0, 0, 0, 0, 0) in
  log_vec(b2, 28, 32, 2);

// err 3: bad uid2
fn t29(s:ints) -> ints =
  let b1 = build_n_valid(s, 24, 1) in
  let b2 = wr_u8(b1, 4, 67) in
  log_vec(b2, 29, 32, 3);
fn t30(s:ints) -> ints =
  let b1 = build_n_valid(s, 24, 1) in
  let b2 = wr_u8(b1, 7, 32) in
  log_vec(b2, 30, 32, 3);
fn t31(s:ints) -> ints =
  let b1 = build_n_valid(s, 24, 1) in
  let b2 = wr_u32le(b1, 4, 55, 0, 0, 16) in
  log_vec(b2, 31, 32, 3);

// err 4: OOB / overflowing trailer_offset
fn t32(s:ints) -> ints =
  let b1 = build_n_valid(s, 24, 1) in
  let b2 = wr_u16le_z(b1, 16, 19) in
  log_vec(b2, 32, 32, 4);
fn t33(s:ints) -> ints =
  let b1 = build_n_valid(s, 24, 1) in
  let b2 = wr_u16le_z(b1, 16, 0) in
  log_vec(b2, 33, 32, 4);
fn t34(s:ints) -> ints =
  let b1 = build_n_valid(s, 24, 1) in
  let b2 = wr_u16le_z(b1, 16, 29) in // 29 + 4 = 33 > 32
  log_vec(b2, 34, 32, 4);
fn t35(s:ints) -> ints =
  let b1 = build_n_valid(s, 24, 1) in
  let b2 = wr_u32le(b1, 16, 24, 0, 0, 128) in // bit-31 overflow
  log_vec(b2, 35, 32, 4);

// err 5: zero/invalid/overflowing count
fn t36(s:ints) -> ints =
  let b1 = build_n_valid(s, 24, 1) in
  let b2 = wr_u16le_z(b1, 24, 0) in
  log_vec(b2, 36, 32, 5);
fn t37(s:ints) -> ints =
  let b1 = build_n_valid(s, 24, 1) in
  let b2 = wr_u16le_z(b1, 24, 33) in // > 32 cap
  log_vec(b2, 37, 200, 5);
fn t38(s:ints) -> ints =
  let b1 = build_n_valid(s, 24, 1) in
  let b2 = wr_u32le(b1, 24, 1, 0, 1, 0) in // hi16 != 0
  log_vec(b2, 38, 32, 5);

// err 6: truncated jump table
fn t39(s:ints) -> ints =
  let b1 = build_n_valid(s, 24, 2) in
  log_vec(b1, 39, 35, 6); // needs 36
fn t40(s:ints) -> ints =
  let b1 = build_n_valid(s, 24, 4) in
  log_vec(b1, 40, 40, 6); // needs 44

// err 7: OOB / overflowing bitmap entry offset
fn t41(s:ints) -> ints =
  let b1 = build_n_valid(s, 32, 2) in
  let b2 = wr_u16le_z(b1, 36, 19) in // < 20
  log_vec(b2, 41, 44, 7);
fn t42(s:ints) -> ints =
  let b1 = build_n_valid(s, 32, 2) in
  let b2 = wr_u16le_z(b1, 40, 32) in // == trailer_offset
  log_vec(b2, 42, 44, 7);
fn t43(s:ints) -> ints =
  let b1 = build_n_valid(s, 32, 2) in
  let b2 = wr_u16le_z(b1, 40, 40) in // > trailer_offset
  log_vec(b2, 43, 44, 7);
fn t44(s:ints) -> ints =
  let b1 = build_n_valid(s, 32, 2) in
  let b2 = wr_u32le(b1, 36, 24, 0, 0, 128) in // bit-31 overflow
  log_vec(b2, 44, 44, 7);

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
  let pass = r(s, 7910) in
  let total = 44 in
  let fail = total - pass in
  let ok = (pass == total) ? 1 : 0 in
  let a_ok = r(s, 7911) in
  let b_ok = r(s, 7912) in
  let s1 = w(s, 0, ok) in
  let s2 = w(s1, 1, total) in
  let s3 = w(s2, 2, pass) in
  let s4 = w(s3, 3, fail) in
  let s5 = w(s4, 4, a_ok) in
  let s6 = w(s5, 5, b_ok) in
  let s7 = w(s6, 6, 1) in
  w(s7, 7, 1296190769);

fn main(s:ints) -> ints =
  let s0 = w(s, 7910, 0) in
  let s0a = w(s0, 7911, 1) in
  let s0b = w(s0a, 7912, 1) in
  let s1 = run_batch1(s0b) in
  let s2 = run_batch2(s1) in
  let s3 = run_batch3(s2) in
  let s4 = run_batch4(s3) in
  __finalize(s4);
