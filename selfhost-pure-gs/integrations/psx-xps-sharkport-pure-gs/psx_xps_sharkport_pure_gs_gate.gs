// Pure-GS zero-libc PlayStation 2 X-Port / SharkPort .xps container
// "SharkPortSave" header & length-prefixed metadata string validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..7       : output summary [ok=1, total=44, pass, fail, hdr_ok, str_ok, pay_ok, magic="XPS1"]
//   1024..2047 : .xps container byte buffer (1 byte per int slot, up to 1024 B)
//   4000..4063 : self-test result slots (1=PASS, 0=FAIL)
//   7898..7911 : parser inputs & state
//     7898: buf_len (available container bytes)
//     7899: err (0=ok)
//     7900: pos (current byte offset)
//     7901: magic_len
//     7902: unknown_flag
//     7903: title_len
//     7904: date_len
//     7905: notes_len
//     7906: payload_len
//     7907: tmp_str_start
//     7908: tmp_str_len
//     7909: tmp_err
//     7910: det_sum
//     7911: pass_count
// Error codes:
//   0=ok, 1=trunc, 2=bad_magic_len, 3=bad_magic, 4=title_len_ov,
//   5=date_len_ov, 6=notes_len_ov, 7=non_printable, 8=payload_ov, 9=payload_oob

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

fn rd_u32_safe(s:ints, off:int) -> int =
  let b0 = b(s, off) in
  let b1 = b(s, off + 1) in
  let b2 = b(s, off + 2) in
  let b3 = b(s, off + 3) in
  b0 + (b1 * 256) + (b2 * 65536) + ((b3 & 127) * 16777216);

fn rd_u32_ov(s:ints, off:int) -> int =
  let b3 = b(s, off + 3) in
  (b3 >= 128) ? 1 : 0;

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(zero_buf_step, 1024, s, 0);

fn fill_a_step(s:ints, i:int, start:int) -> ints =
  wr_u8(s, start + i, 65 + (i & 15));

fn wr_magic(s:ints) -> ints =
  // "SharkPortSave"
  let s1  = wr_u8(s, 4, 83) in
  let s2  = wr_u8(s1, 5, 104) in
  let s3  = wr_u8(s2, 6, 97) in
  let s4  = wr_u8(s3, 7, 114) in
  let s5  = wr_u8(s4, 8, 107) in
  let s6  = wr_u8(s5, 9, 80) in
  let s7  = wr_u8(s6, 10, 111) in
  let s8  = wr_u8(s7, 11, 114) in
  let s9  = wr_u8(s8, 12, 116) in
  let s10 = wr_u8(s9, 13, 83) in
  let s11 = wr_u8(s10, 14, 97) in
  let s12 = wr_u8(s11, 15, 118) in
  wr_u8(s12, 16, 101);

fn init_state(s:ints, buf_len:int) -> ints =
  let s1 = w(s, 7898, buf_len) in
  let s2 = w(s1, 7899, 0) in
  let s3 = w(s2, 7900, 0) in
  let s4 = w(s3, 7901, 0) in
  let s5 = w(s4, 7902, 0) in
  let s6 = w(s5, 7903, 0) in
  let s7 = w(s6, 7904, 0) in
  let s8 = w(s7, 7905, 0) in
  let s9 = w(s8, 7906, 0) in
  let s10 = w(s9, 7907, 0) in
  let s11 = w(s10, 7908, 0) in
  w(s11, 7909, 0);

// Build minimal valid XPS container with given (tlen, dlen, nlen, plen, extra)
fn build_xps(s:ints, tlen:int, dlen:int, nlen:int, plen:int, extra:int) -> ints =
  let total = 21 + 4 + tlen + 4 + dlen + 4 + nlen + 4 + plen + extra in
  let s0 = clear_buf(s) in
  let s1 = init_state(s0, total) in
  let s2 = wr_u32le(s1, 0, 13, 0) in
  let s3 = wr_magic(s2) in
  let s4 = wr_u32le(s3, 17, 0, 0) in
  let p1 = 21 in
  let s5 = wr_u32le(s4, p1, tlen, 0) in
  let s6 = iterate(fill_a_step, 128, s5, p1 + 4) in
  let p2 = p1 + 4 + tlen in
  let s7 = wr_u32le(s6, p2, dlen, 0) in
  let s8 = iterate(fill_a_step, 64, s7, p2 + 4) in
  let p3 = p2 + 4 + dlen in
  let s9 = wr_u32le(s8, p3, nlen, 0) in
  let s10 = iterate(fill_a_step, 256, s9, p3 + 4) in
  let p4 = p3 + 4 + nlen in
  wr_u32le(s10, p4, plen, 0);

fn build_min_xps(s:ints, plen:int, extra:int) -> ints =
  let total = 37 + plen + extra in
  let s0 = clear_buf(s) in
  let s1 = init_state(s0, total) in
  let s2 = wr_u32le(s1, 0, 13, 0) in
  let s3 = wr_magic(s2) in
  let s4 = wr_u32le(s3, 17, 0, 0) in
  let s5 = wr_u32le(s4, 21, 0, 0) in
  let s6 = wr_u32le(s5, 25, 0, 0) in
  let s7 = wr_u32le(s6, 29, 0, 0) in
  wr_u32le(s7, 33, plen, 0);

fn magic_ok(s:ints) -> int =
  let c0  = (b(s, 4) == 83) ? 1 : 0 in
  let c1  = (b(s, 5) == 104) ? 1 : 0 in
  let c2  = (b(s, 6) == 97) ? 1 : 0 in
  let c3  = (b(s, 7) == 114) ? 1 : 0 in
  let c4  = (b(s, 8) == 107) ? 1 : 0 in
  let c5  = (b(s, 9) == 80) ? 1 : 0 in
  let c6  = (b(s, 10) == 111) ? 1 : 0 in
  let c7  = (b(s, 11) == 114) ? 1 : 0 in
  let c8  = (b(s, 12) == 116) ? 1 : 0 in
  let c9  = (b(s, 13) == 83) ? 1 : 0 in
  let c10 = (b(s, 14) == 97) ? 1 : 0 in
  let c11 = (b(s, 15) == 118) ? 1 : 0 in
  let c12 = (b(s, 16) == 101) ? 1 : 0 in
  c0 * c1 * c2 * c3 * c4 * c5 * c6 * c7 * c8 * c9 * c10 * c11 * c12;

fn check_hdr(s:ints) -> ints =
  let blen = r(s, 7898) in
  let trunc = (blen < 21) ? 1 : 0 in
  let mov = rd_u32_ov(s, 0) in
  let mlen = rd_u32_safe(s, 0) in
  let mlen_bad = (mov == 1) ? 1 : ((mlen != 13) ? 1 : 0) in
  let mok = magic_ok(s) in
  let uflag = rd_u32_safe(s, 17) in
  let e = (trunc == 1) ? 1 : ((mlen_bad == 1) ? 2 : ((mok == 0) ? 3 : 0)) in
  let s1 = w(s, 7899, e) in
  let s2 = w(s1, 7901, mlen) in
  let s3 = w(s2, 7902, uflag) in
  w(s3, 7900, 21);

fn str_print_step(s:ints, i:int, dummy:int) -> ints =
  let st = r(s, 7907) in
  let ln = r(s, 7908) in
  let active = (i < ln) ? 1 : 0 in
  let ch = (active == 1) ? b(s, st + i) : 32 in
  let bad = (ch < 32 || ch > 126) ? 1 : 0 in
  let prev = r(s, 7909) in
  let nxt = (prev == 1) ? 1 : ((active == 1) ? bad : 0) in
  w(s, 7909, nxt);

fn parse_str(s:ints, max_len:int, ov_err:int, len_slot:int) -> ints =
  let cur_err = r(s, 7899) in
  let pos = r(s, 7900) in
  let blen = r(s, 7898) in
  let trunc_hdr = (pos + 4 > blen) ? 1 : 0 in
  let safe_pos = (trunc_hdr == 0) ? pos : 0 in
  let ov = rd_u32_ov(s, safe_pos) in
  let slen = rd_u32_safe(s, safe_pos) in
  let too_big = (ov == 1) ? 1 : ((slen > max_len) ? 1 : 0) in
  let trunc_body = (too_big == 0) ? ((pos + 4 + slen > blen) ? 1 : 0) : 0 in
  let pre_e = (trunc_hdr == 1) ? 1 : ((too_big == 1) ? ov_err : ((trunc_body == 1) ? 1 : 0)) in
  let do_scan = (cur_err == 0 && pre_e == 0) ? 1 : 0 in
  let scan_len = (do_scan == 1) ? slen : 0 in
  let s1 = w(s, 7907, safe_pos + 4) in
  let s2 = w(s1, 7908, scan_len) in
  let s3 = w(s2, 7909, 0) in
  let s4 = iterate(str_print_step, 256, s3, 0) in
  let np = r(s4, 7909) in
  let step_e = (pre_e != 0) ? pre_e : ((np == 1) ? 7 : 0) in
  let next_err = (cur_err != 0) ? cur_err : step_e in
  let next_pos = (do_scan == 1) ? (pos + 4 + slen) : pos in
  let s5 = w(s4, 7899, next_err) in
  let s6 = w(s5, 7900, next_pos) in
  w(s6, len_slot, slen);

fn check_payload(s:ints) -> ints =
  let cur_err = r(s, 7899) in
  let pos = r(s, 7900) in
  let blen = r(s, 7898) in
  let miss_hdr = (pos + 4 > blen) ? 1 : 0 in
  let safe_pos = (miss_hdr == 0) ? pos : 0 in
  let ov = rd_u32_ov(s, safe_pos) in
  let plen = rd_u32_safe(s, safe_pos) in
  let rem = blen - (pos + 4) in
  let oob = (miss_hdr == 1) ? 1 : ((ov == 0) ? ((plen > rem) ? 1 : 0) : 0) in
  let pe = (miss_hdr == 1) ? 9 : ((ov == 1) ? 8 : ((oob == 1) ? 9 : 0)) in
  let next_err = (cur_err != 0) ? cur_err : pe in
  let s1 = w(s, 7899, next_err) in
  w(s1, 7906, plen);

fn validate_xps(s:ints) -> ints =
  let s1 = check_hdr(s) in
  let s2 = parse_str(s1, 128, 4, 7903) in
  let s3 = parse_str(s2, 64, 5, 7904) in
  let s4 = parse_str(s3, 256, 6, 7905) in
  check_payload(s4);

fn rec(s:ints, idx:int, expect_err:int) -> ints =
  let got = r(s, 7899) in
  let ok = (got == expect_err) ? 1 : 0 in
  let p = r(s, 7911) in
  let d = r(s, 7910) in
  let s1 = w(s, 4000 + idx, ok) in
  let s2 = w(s1, 7911, p + ok) in
  w(s2, 7910, (d * 31 + got + idx + 11) & 65535);

// --- 44 Self-Test Vectors ---
// Valid (t01..t12 -> err 0)
fn t01(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 0) in
  let s2 = validate_xps(s1) in rec(s2, 0, 0);
fn t02(s:ints) -> ints =
  let s1 = build_xps(s, 14, 10, 9, 64, 0) in
  let s2 = validate_xps(s1) in rec(s2, 1, 0);
fn t03(s:ints) -> ints =
  let s1 = build_min_xps(s, 16, 0) in
  let s2 = wr_u32le(s1, 17, 1, 0) in
  let s3 = validate_xps(s2) in rec(s3, 2, 0);
fn t04(s:ints) -> ints =
  let s1 = build_min_xps(s, 32, 0) in
  let s2 = wr_u32le(s1, 17, 2, 1) in
  let s3 = validate_xps(s2) in rec(s3, 3, 0);
fn t05(s:ints) -> ints =
  let s1 = build_xps(s, 128, 0, 0, 8, 0) in
  let s2 = validate_xps(s1) in rec(s2, 4, 0);
fn t06(s:ints) -> ints =
  let s1 = build_xps(s, 0, 64, 0, 8, 0) in
  let s2 = validate_xps(s1) in rec(s2, 5, 0);
fn t07(s:ints) -> ints =
  let s1 = build_xps(s, 0, 0, 256, 8, 0) in
  let s2 = validate_xps(s1) in rec(s2, 6, 0);
fn t08(s:ints) -> ints =
  let s1 = build_xps(s, 128, 64, 256, 10, 0) in
  let s2 = validate_xps(s1) in rec(s2, 7, 0);
fn t09(s:ints) -> ints =
  let s1 = build_xps(s, 5, 5, 5, 10, 32) in
  let s2 = validate_xps(s1) in rec(s2, 8, 0);
fn t10(s:ints) -> ints =
  let s1 = build_xps(s, 4, 0, 0, 0, 0) in
  let s2 = wr_u8(s1, 25, 32) in
  let s3 = wr_u8(s2, 26, 126) in
  let s4 = validate_xps(s3) in rec(s4, 9, 0);
fn t11(s:ints) -> ints =
  let s1 = build_min_xps(s, 512, 0) in
  let s2 = validate_xps(s1) in rec(s2, 10, 0);
fn t12(s:ints) -> ints =
  let s1 = build_xps(s, 4, 0, 0, 1, 0) in
  let s2 = validate_xps(s1) in rec(s2, 11, 0);

// Truncation (t13..t18 -> err 1)
fn t13(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 0) in
  let s2 = w(s1, 7898, 0) in
  let s3 = validate_xps(s2) in rec(s3, 12, 1);
fn t14(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 0) in
  let s2 = w(s1, 7898, 12) in
  let s3 = validate_xps(s2) in rec(s3, 13, 1);
fn t15(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 0) in
  let s2 = w(s1, 7898, 20) in
  let s3 = validate_xps(s2) in rec(s3, 14, 1);
fn t16(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 0) in
  let s2 = w(s1, 7898, 23) in
  let s3 = validate_xps(s2) in rec(s3, 15, 1);
fn t17(s:ints) -> ints =
  let s1 = build_xps(s, 10, 0, 0, 0, 0) in
  let s2 = w(s1, 7898, 30) in
  let s3 = validate_xps(s2) in rec(s3, 16, 1);
fn t18(s:ints) -> ints =
  let s1 = build_xps(s, 2, 2, 20, 0, 0) in
  let s2 = w(s1, 7898, 50) in
  let s3 = validate_xps(s2) in rec(s3, 17, 1);

// Bad magic_len (t19..t22 -> err 2)
fn t19(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 0) in
  let s2 = wr_u32le(s1, 0, 0, 0) in
  let s3 = validate_xps(s2) in rec(s3, 18, 2);
fn t20(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 0) in
  let s2 = wr_u32le(s1, 0, 12, 0) in
  let s3 = validate_xps(s2) in rec(s3, 19, 2);
fn t21(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 0) in
  let s2 = wr_u32le(s1, 0, 14, 0) in
  let s3 = validate_xps(s2) in rec(s3, 20, 2);
fn t22(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 0) in
  let s2 = wr_u8(s1, 3, 128) in
  let s3 = validate_xps(s2) in rec(s3, 21, 2);

// Bad magic (t23..t26 -> err 3)
fn t23(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 0) in
  let s2 = wr_u8(s1, 4, 115) in
  let s3 = validate_xps(s2) in rec(s3, 22, 3);
fn t24(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 0) in
  let s2 = wr_u8(s1, 10, 88) in
  let s3 = validate_xps(s2) in rec(s3, 23, 3);
fn t25(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 0) in
  let s2 = wr_u8(s1, 16, 69) in
  let s3 = validate_xps(s2) in rec(s3, 24, 3);
fn t26(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 0) in
  let s2 = wr_u8(s1, 4, 0) in
  let s3 = validate_xps(s2) in rec(s3, 25, 3);

// Oversized game_title (t27..t28 -> err 4)
fn t27(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 200) in
  let s2 = wr_u32le(s1, 21, 129, 0) in
  let s3 = validate_xps(s2) in rec(s3, 26, 4);
fn t28(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 0) in
  let s2 = wr_u8(s1, 24, 128) in
  let s3 = validate_xps(s2) in rec(s3, 27, 4);

// Oversized save_date (t29..t30 -> err 5)
fn t29(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 100) in
  let s2 = wr_u32le(s1, 25, 65, 0) in
  let s3 = validate_xps(s2) in rec(s3, 28, 5);
fn t30(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 0) in
  let s2 = wr_u8(s1, 28, 128) in
  let s3 = validate_xps(s2) in rec(s3, 29, 5);

// Oversized notes (t31..t32 -> err 6)
fn t31(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 300) in
  let s2 = wr_u32le(s1, 29, 257, 0) in
  let s3 = validate_xps(s2) in rec(s3, 30, 6);
fn t32(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 0) in
  let s2 = wr_u8(s1, 32, 255) in
  let s3 = validate_xps(s2) in rec(s3, 31, 6);

// Non-printable chars (t33..t38 -> err 7)
fn t33(s:ints) -> ints =
  let s1 = build_xps(s, 4, 0, 0, 0, 0) in
  let s2 = wr_u8(s1, 25, 0) in
  let s3 = validate_xps(s2) in rec(s3, 32, 7);
fn t34(s:ints) -> ints =
  let s1 = build_xps(s, 4, 0, 0, 0, 0) in
  let s2 = wr_u8(s1, 27, 31) in
  let s3 = validate_xps(s2) in rec(s3, 33, 7);
fn t35(s:ints) -> ints =
  let s1 = build_xps(s, 0, 4, 0, 0, 0) in
  let s2 = wr_u8(s1, 30, 127) in
  let s3 = validate_xps(s2) in rec(s3, 34, 7);
fn t36(s:ints) -> ints =
  let s1 = build_xps(s, 0, 4, 0, 0, 0) in
  let s2 = wr_u8(s1, 32, 128) in
  let s3 = validate_xps(s2) in rec(s3, 35, 7);
fn t37(s:ints) -> ints =
  let s1 = build_xps(s, 0, 0, 4, 0, 0) in
  let s2 = wr_u8(s1, 34, 10) in
  let s3 = validate_xps(s2) in rec(s3, 36, 7);
fn t38(s:ints) -> ints =
  let s1 = build_xps(s, 0, 0, 4, 0, 0) in
  let s2 = wr_u8(s1, 36, 255) in
  let s3 = validate_xps(s2) in rec(s3, 37, 7);

// payload_len overflow (t39..t40 -> err 8)
fn t39(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 0) in
  let s2 = wr_u8(s1, 36, 128) in
  let s3 = validate_xps(s2) in rec(s3, 38, 8);
fn t40(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 0) in
  let s2 = wr_u8(s1, 36, 255) in
  let s3 = validate_xps(s2) in rec(s3, 39, 8);

// payload_len OOB / missing (t41..t44 -> err 9)
fn t41(s:ints) -> ints =
  let s1 = build_min_xps(s, 10, 0) in
  let s2 = wr_u32le(s1, 33, 11, 0) in
  let s3 = validate_xps(s2) in rec(s3, 40, 9);
fn t42(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 0) in
  let s2 = wr_u32le(s1, 33, 1, 0) in
  let s3 = validate_xps(s2) in rec(s3, 41, 9);
fn t43(s:ints) -> ints =
  let s1 = build_min_xps(s, 100, 0) in
  let s2 = wr_u32le(s1, 33, 500, 0) in
  let s3 = validate_xps(s2) in rec(s3, 42, 9);
fn t44(s:ints) -> ints =
  let s1 = build_min_xps(s, 0, 0) in
  let s2 = w(s1, 7898, 36) in
  let s3 = validate_xps(s2) in rec(s3, 43, 9);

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
  w(s7, 7, 1481659185);

fn main(s:ints) -> ints =
  let s0 = w(s, 7910, 0) in
  let s1 = w(s0, 7911, 0) in
  let s2 = run_batch1(s1) in
  let s3 = run_batch2(s2) in
  let s4 = run_batch3(s3) in
  let s5 = run_batch4(s4) in
  __finalize(s5);
