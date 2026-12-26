// ---------------------------------------------------------------------------
// NASA FITS (Flexible Image Transport System) Header Guard (Pure-GS Zero-Libc)
// ---------------------------------------------------------------------------
// Strict single-use linear s:ints, no recursion, no nested iterate,
// no signed i32 bit-31 shifts. Zero libc.
//
// Region layout (8192 i32 slots):
//   0..5759     FITS header byte buffer (up to 2 x 2880-byte blocks)
//   7000..7025  parser state:
//     7000 = ascii_ok (1/0)
//     7001 = end_seen (1/0)
//     7002 = end_card_idx (-1 or idx)
//     7003 = pad_ok (1/0)
//     7004 = simple_seen (1/0)
//     7005 = bitpix_seen (1/0)
//     7006 = bitpix_val
//     7007 = naxis_seen (1/0)
//     7008 = naxis_val
//     7009 = naxis_k_mask (bit 0..3 for NAXIS1..4)
//     7010 = axis1_val
//     7011 = axis2_val
//     7012 = axis3_val
//     7013 = axis4_val
//     7014 = err_code (0=OK)
//     7015 = parse_state (0=lead, 2=digits, 3=trail, 4=err)
//     7016 = parse_sign (1 or -1)
//     7017 = parse_acc
//     7018 = parse_digits
//     7019 = card_eq_ok
//     7020 = total_len
//     7021 = test_mode
//   7936..7985  Gate summary + 42 per-check flags:
//     7936 = ok (1/0)
//     7937 = passed (42)
//     7938 = total (42)
//     7939 = last_fail_id (0)
//     7940 = hdr_ok (1)
//     7941 = sec_ok (1)
//     7942 = e2e_ok (1)
//     7943 = magic 0x46495453 ("FITS" = 1179206739)
//     7944..7985 = checks 1..42
//
// Error codes:
//   0  = OK
//   1  = total_len < 80
//   2  = total_len % 80 != 0
//   3  = total_len % 2880 != 0 (block mode)
//   4  = > 36 cards in test mode
//   5  = non-printable ASCII / control byte (< 0x20 or > 0x7E)
//   6  = missing END card
//   7  = non-space bytes in END card (cols 8..79)
//   8  = missing mandatory SIMPLE/BITPIX/NAXIS card
//   9  = non-space padding after END card
//   10 = card 0 is not SIMPLE
//   11 = invalid SIMPLE card framing or value != T
//   12 = card 1 is not BITPIX
//   13 = BITPIX missing "= " at cols 8..9
//   14 = invalid BITPIX integer syntax
//   15 = BITPIX not in allowlist {8,16,32,64,-32,-64}
//   16 = card 2 is not NAXIS
//   17 = NAXIS missing "= " at cols 8..9
//   18 = invalid NAXIS integer syntax
//   19 = NAXIS out of range 0..4
//   20 = duplicate SIMPLE
//   21 = duplicate BITPIX
//   22 = duplicate NAXIS
//   23 = NAXISk with k > 4
//   24 = NAXISk with k > NAXIS
//   25 = duplicate NAXISk
//   26 = NAXISk missing "= " at cols 8..9
//   27 = invalid NAXISk integer syntax
//   28 = NAXISk out of bounds (1..16384)
//   29 = missing required NAXIS1..NAXISk card

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn space_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 32);
fn fill_spaces(s:ints, base:int, n:int) -> ints = iterate(space_step, n, s, base);

fn is_printable(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;

fn check_kw8(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  (r(s, off) == c0 && r(s, off + 1) == c1 && r(s, off + 2) == c2 && r(s, off + 3) == c3 &&
   r(s, off + 4) == c4 && r(s, off + 5) == c5 && r(s, off + 6) == c6 && r(s, off + 7) == c7) ? 1 : 0;

fn kw_is_simple(s:ints, off:int) -> int = check_kw8(s, off, 83, 73, 77, 80, 76, 69, 32, 32);
fn kw_is_bitpix(s:ints, off:int) -> int = check_kw8(s, off, 66, 73, 84, 80, 73, 88, 32, 32);
fn kw_is_naxis(s:ints, off:int) -> int = check_kw8(s, off, 78, 65, 88, 73, 83, 32, 32, 32);
fn kw_is_naxis1(s:ints, off:int) -> int = check_kw8(s, off, 78, 65, 88, 73, 83, 49, 32, 32);
fn kw_is_naxis2(s:ints, off:int) -> int = check_kw8(s, off, 78, 65, 88, 73, 83, 50, 32, 32);
fn kw_is_naxis3(s:ints, off:int) -> int = check_kw8(s, off, 78, 65, 88, 73, 83, 51, 32, 32);
fn kw_is_naxis4(s:ints, off:int) -> int = check_kw8(s, off, 78, 65, 88, 73, 83, 52, 32, 32);
fn kw_is_end(s:ints, off:int) -> int = check_kw8(s, off, 69, 78, 68, 32, 32, 32, 32, 32);

fn kw_is_naxis_gt4(s:ints, off:int) -> int =
  (r(s, off) == 78 && r(s, off + 1) == 65 && r(s, off + 2) == 88 && r(s, off + 3) == 73 &&
   r(s, off + 4) == 83 && r(s, off + 5) >= 53 && r(s, off + 5) <= 57) ? 1 : 0;

fn check_eq_hdr(s:ints, off:int) -> int =
  (r(s, off + 8) == 61 && r(s, off + 9) == 32) ? 1 : 0;

fn is_valid_bitpix(v:int) -> int =
  (v == 8 || v == 16 || v == 32 || v == 64 || v == -32 || v == -64) ? 1 : 0;

fn expected_axis_mask(na:int) -> int =
  (na == 0) ? 0 : (na == 1) ? 1 : (na == 2) ? 3 : (na == 3) ? 7 : 15;

// Single-use linear helpers
fn __l_psign(s:ints, sg:int, ns:int) -> ints =
  w(w(s, 7016, sg), 7015, ns);

fn __l_pdig_init(s:ints, d:int) -> ints =
  w(w(w(s, 7017, d), 7018, 1), 7015, 2);

fn __l_pdig_add(s:ints, d:int) -> ints =
  let acc = r(s, 7017) * 10 + d in
  let cnt = r(s, 7018) + 1 in
  w(w(s, 7017, acc), 7018, cnt);

fn __l_set_bp(s:ints, v:int) -> ints =
  w(w(s, 7005, 1), 7006, v);

fn __l_set_na(s:ints, v:int) -> ints =
  w(w(s, 7007, 1), 7008, v);

fn __l_store_axis(s:ints, k:int, bit:int, v:int) -> ints =
  let nm = r(s, 7009) | bit in
  w(w(s, 7009, nm), 7009 + k, v);

fn ascii_step(s:ints, i:int, base:int) -> ints =
  let ok = is_printable(r(s, base + i)) in
  let cur = r(s, 7000) in
  w(s, 7000, (cur == 1 && ok == 1) ? 1 : 0);

fn end_tail_step(s:ints, i:int, off:int) -> ints =
  let sp = (r(s, off + 3 + i) == 32) ? 1 : 0 in
  let cur = r(s, 7003) in
  w(s, 7003, (cur == 1 && sp == 1) ? 1 : 0);

fn pad_step(s:ints, i:int, start:int) -> ints =
  let sp = (r(s, start + i) == 32) ? 1 : 0 in
  let cur = r(s, 7003) in
  w(s, 7003, (cur == 1 && sp == 1) ? 1 : 0);

fn pint_st0(s:ints, b:int) -> ints =
  (b == 32) ? s :
  (b == 45) ? __l_psign(s, -1, 2) :
  (b == 43) ? __l_psign(s, 1, 2) :
  (is_digit(b) == 1) ? __l_pdig_init(s, b - 48) :
  w(s, 7015, 4);

fn pint_st2(s:ints, b:int) -> ints =
  (is_digit(b) == 1) ? ((r(s, 7018) >= 9) ? w(s, 7015, 4) : __l_pdig_add(s, b - 48)) :
  (b == 32 || b == 47) ? ((r(s, 7018) == 0) ? w(s, 7015, 4) : w(s, 7015, 3)) :
  w(s, 7015, 4);

fn pint_step(s:ints, i:int, off:int) -> ints =
  let st = r(s, 7015) in
  let b = r(s, off + 10 + i) in
  (st == 4) ? s :
  (st == 3) ? ((b == 32 || b == 47) ? s : w(s, 7015, 4)) :
  (st == 0) ? pint_st0(s, b) :
  pint_st2(s, b);

fn parse_int_card(s:ints, off:int) -> ints =
  iterate(pint_step, 20, w(w(w(w(s, 7015, 0), 7016, 1), 7017, 0), 7018, 0), off);

fn simple_val_step(s:ints, i:int, off:int) -> ints =
  let b = r(s, off + 10 + i) in
  let ok = (i < 19) ? ((b == 32) ? 1 : 0) : ((b == 84) ? 1 : 0) in
  let cur = r(s, 7019) in
  w(s, 7019, (cur == 1 && ok == 1) ? 1 : 0);

fn check_simple_card(s:ints, off:int) -> ints =
  (check_eq_hdr(s, off) == 0) ? w(s, 7019, 0) :
  iterate(simple_val_step, 20, w(s, 7019, 1), off);

fn __l_finish_bp(s:ints) -> ints =
  let v = r(s, 7016) * r(s, 7017) in
  (r(s, 7015) == 4 || r(s, 7018) == 0) ? w(s, 7014, 14) :
  (is_valid_bitpix(v) == 0) ? w(s, 7014, 15) :
  __l_set_bp(s, v);

fn __l_finish_na(s:ints) -> ints =
  let v = r(s, 7016) * r(s, 7017) in
  (r(s, 7015) == 4 || r(s, 7018) == 0) ? w(s, 7014, 18) :
  (v < 0 || v > 4) ? w(s, 7014, 19) :
  __l_set_na(s, v);

fn __l_finish_axis(s:ints, k:int, bit:int) -> ints =
  let v = r(s, 7016) * r(s, 7017) in
  (r(s, 7015) == 4 || r(s, 7018) == 0) ? w(s, 7014, 27) :
  (v < 1 || v > 16384) ? w(s, 7014, 28) :
  __l_store_axis(s, k, bit, v);

fn __l_handle_axis(s:ints, off:int, k:int) -> ints =
  let na = r(s, 7008) in
  let bit = (k == 1) ? 1 : (k == 2) ? 2 : (k == 3) ? 4 : 8 in
  (k > na) ? w(s, 7014, 24) :
  ((r(s, 7009) & bit) != 0) ? w(s, 7014, 25) :
  (check_eq_hdr(s, off) == 0) ? w(s, 7014, 26) :
  __l_finish_axis(parse_int_card(s, off), k, bit);

fn __l_card_end(s:ints, i:int, off:int) -> ints =
  iterate(end_tail_step, 77, w(w(s, 7001, 1), 7002, i), off);

fn __l_card0(s:ints, off:int) -> ints =
  (kw_is_simple(s, off) == 0) ? w(s, 7014, 10) :
  __l_card0_chk(check_simple_card(s, off));

fn __l_card0_chk(s:ints) -> ints =
  (r(s, 7019) == 0) ? w(s, 7014, 11) : w(s, 7004, 1);

fn __l_card1(s:ints, off:int) -> ints =
  (kw_is_bitpix(s, off) == 0) ? w(s, 7014, 12) :
  (check_eq_hdr(s, off) == 0) ? w(s, 7014, 13) :
  __l_finish_bp(parse_int_card(s, off));

fn __l_card2(s:ints, off:int) -> ints =
  (kw_is_naxis(s, off) == 0) ? w(s, 7014, 16) :
  (check_eq_hdr(s, off) == 0) ? w(s, 7014, 17) :
  __l_finish_na(parse_int_card(s, off));

fn __l_card_other(s:ints, off:int) -> ints =
  (kw_is_simple(s, off) == 1) ? w(s, 7014, 20) :
  (kw_is_bitpix(s, off) == 1) ? w(s, 7014, 21) :
  (kw_is_naxis(s, off) == 1) ? w(s, 7014, 22) :
  (kw_is_naxis_gt4(s, off) == 1) ? w(s, 7014, 23) :
  (kw_is_naxis1(s, off) == 1) ? __l_handle_axis(s, off, 1) :
  (kw_is_naxis2(s, off) == 1) ? __l_handle_axis(s, off, 2) :
  (kw_is_naxis3(s, off) == 1) ? __l_handle_axis(s, off, 3) :
  (kw_is_naxis4(s, off) == 1) ? __l_handle_axis(s, off, 4) :
  s;

fn card_step(s:ints, i:int, base:int) -> ints =
  let off = base + i * 80 in
  (r(s, 7001) == 1 || r(s, 7014) != 0) ? s :
  (kw_is_end(s, off) == 1) ? __l_card_end(s, i, off) :
  (i == 0) ? __l_card0(s, off) :
  (i == 1) ? __l_card1(s, off) :
  (i == 2) ? __l_card2(s, off) :
  __l_card_other(s, off);

fn __l_check_pad(s:ints, base:int, total_len:int) -> ints =
  let end_end = (r(s, 7002) + 1) * 80 in
  let pad_start = base + end_end in
  let pad_len = total_len - end_end in
  __l_after_pad(iterate(pad_step, pad_len, s, pad_start));

fn __l_after_pad(s:ints) -> ints =
  let need = expected_axis_mask(r(s, 7008)) in
  (r(s, 7003) == 0) ? w(s, 7014, 9) :
  (r(s, 7009) != need) ? w(s, 7014, 29) :
  s;

fn __l_after_cards(s:ints, base:int, total_len:int) -> ints =
  (r(s, 7014) != 0) ? s :
  (r(s, 7001) == 0) ? w(s, 7014, 6) :
  (r(s, 7003) == 0) ? w(s, 7014, 7) :
  (r(s, 7004) == 0 || r(s, 7005) == 0 || r(s, 7007) == 0) ? w(s, 7014, 8) :
  __l_check_pad(s, base, total_len);

fn __l_after_ascii(s:ints, base:int, total_len:int) -> ints =
  let nc = total_len / 80 in
  (r(s, 7000) == 0) ? w(s, 7014, 5) :
  __l_after_cards(iterate(card_step, nc, s, base), base, total_len);

fn __l_validate_body(s:ints, base:int, total_len:int) -> ints =
  __l_after_ascii(iterate(ascii_step, total_len, s, base), base, total_len);

fn validate_fits(s:ints, base:int, total_len:int, test_mode:int) -> ints =
  let s0 = w(w(w(w(w(zero_range(s, 7000, 32), 7000, 1), 7002, -1), 7003, 1), 7020, total_len), 7021, test_mode) in
  (total_len < 80) ? w(s0, 7014, 1) :
  ((total_len % 80) != 0) ? w(s0, 7014, 2) :
  (test_mode == 0 && (total_len % 2880) != 0) ? w(s0, 7014, 3) :
  (test_mode == 1 && (total_len / 80) > 36) ? w(s0, 7014, 4) :
  __l_validate_body(s0, base, total_len);

// ---- Card builders (buffer at 0) ----
fn wr_bytes8(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> ints =
  w(w(w(w(w(w(w(w(s, off, c0), off+1, c1), off+2, c2), off+3, c3), off+4, c4), off+5, c5), off+6, c6), off+7, c7);

fn wr_eq(s:ints, off:int) -> ints = w(w(s, off+8, 61), off+9, 32);

fn wr_simple_t(s:ints, off:int) -> ints =
  w(wr_eq(wr_bytes8(fill_spaces(s, off, 80), off, 83, 73, 77, 80, 76, 69, 32, 32), off), off + 29, 84);

fn wr_end(s:ints, off:int) -> ints =
  wr_bytes8(fill_spaces(s, off, 80), off, 69, 78, 68, 32, 32, 32, 32, 32);

fn wr_kw_1d(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int, d0:int) -> ints =
  w(wr_eq(wr_bytes8(fill_spaces(s, off, 80), off, c0, c1, c2, c3, c4, c5, c6, c7), off), off + 29, d0);

fn wr_kw_2d(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int, d0:int, d1:int) -> ints =
  w(wr_kw_1d(s, off, c0, c1, c2, c3, c4, c5, c6, c7, d1), off + 28, d0);

fn wr_kw_3d(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int, d0:int, d1:int, d2:int) -> ints =
  w(wr_kw_2d(s, off, c0, c1, c2, c3, c4, c5, c6, c7, d1, d2), off + 27, d0);

fn wr_kw_5d(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int, d0:int, d1:int, d2:int, d3:int, d4:int) -> ints =
  w(w(wr_kw_3d(s, off, c0, c1, c2, c3, c4, c5, c6, c7, d2, d3, d4), off + 26, d1), off + 25, d0);

fn wr_bitpix(s:ints, off:int, bp:int) -> ints =
  (bp == 8) ? wr_kw_1d(s, off, 66, 73, 84, 80, 73, 88, 32, 32, 56) :
  (bp == 16) ? wr_kw_2d(s, off, 66, 73, 84, 80, 73, 88, 32, 32, 49, 54) :
  (bp == 32) ? wr_kw_2d(s, off, 66, 73, 84, 80, 73, 88, 32, 32, 51, 50) :
  (bp == 64) ? wr_kw_2d(s, off, 66, 73, 84, 80, 73, 88, 32, 32, 54, 52) :
  (bp == -32) ? wr_kw_3d(s, off, 66, 73, 84, 80, 73, 88, 32, 32, 45, 51, 50) :
  wr_kw_3d(s, off, 66, 73, 84, 80, 73, 88, 32, 32, 45, 54, 52);

fn wr_naxis(s:ints, off:int, na:int) -> ints =
  wr_kw_1d(s, off, 78, 65, 88, 73, 83, 32, 32, 32, 48 + na);

fn wr_naxis_k(s:ints, off:int, k:int, d0:int, d1:int, d2:int) -> ints =
  wr_kw_3d(s, off, 78, 65, 88, 73, 83, 48 + k, 32, 32, d0, d1, d2);

fn wr_comment(s:ints, off:int) -> ints =
  wr_bytes8(fill_spaces(s, off, 80), off, 67, 79, 77, 77, 69, 78, 84, 32);

fn build_min(s:ints, bp:int) -> ints =
  wr_end(wr_naxis(wr_bitpix(wr_simple_t(fill_spaces(s, 0, 2880), 0), 80, bp), 160, 0), 240);

fn build_2d(s:ints) -> ints =
  wr_end(wr_naxis_k(wr_naxis_k(wr_naxis(wr_bitpix(wr_simple_t(fill_spaces(s, 0, 2880), 0), 80, 16), 160, 2), 240, 1, 53, 49, 50), 320, 2, 50, 53, 54), 400);

fn build_4d(s:ints) -> ints =
  wr_end(wr_naxis_k(wr_naxis_k(wr_naxis(build_2d(s), 160, 4), 400, 3, 32, 32, 52), 480, 4, 32, 32, 50), 560);

// Record check cid (1..42): err == exp_err
fn chk(s:ints, cid:int, exp:int) -> ints =
  let ok = (r(s, 7014) == exp) ? 1 : 0 in
  let p = r(s, 7937) + ok in
  let t = r(s, 7938) + 1 in
  let lf = (ok == 0 && r(s, 7939) == 0) ? cid : r(s, 7939) in
  w(w(w(w(s, 7937, p), 7938, t), 7939, lf), 7943 + cid, ok);

fn chk_err_a1(s:ints, cid:int, exp:int, a1:int) -> ints =
  let ok = (r(s, 7014) == exp && r(s, 7010) == a1) ? 1 : 0 in
  let p = r(s, 7937) + ok in
  let t = r(s, 7938) + 1 in
  let lf = (ok == 0 && r(s, 7939) == 0) ? cid : r(s, 7939) in
  w(w(w(w(s, 7937, p), 7938, t), 7939, lf), 7943 + cid, ok);

fn chk_err_a4(s:ints, cid:int, exp:int, a4:int) -> ints =
  let ok = (r(s, 7014) == exp && r(s, 7013) == a4) ? 1 : 0 in
  let p = r(s, 7937) + ok in
  let t = r(s, 7938) + 1 in
  let lf = (ok == 0 && r(s, 7939) == 0) ? cid : r(s, 7939) in
  w(w(w(w(s, 7937, p), 7938, t), 7939, lf), 7943 + cid, ok);

fn tests_1_14(s:ints) -> ints =
  let s1  = chk(validate_fits(build_min(s, 8), 0, 2880, 0), 1, 0) in
  let s2  = chk(validate_fits(build_min(s1, 16), 0, 2880, 0), 2, 0) in
  let s3  = chk(validate_fits(build_min(s2, 32), 0, 2880, 0), 3, 0) in
  let s4  = chk(validate_fits(build_min(s3, 64), 0, 2880, 0), 4, 0) in
  let s5  = chk(validate_fits(build_min(s4, -32), 0, 2880, 0), 5, 0) in
  let s6  = chk(validate_fits(build_min(s5, -64), 0, 2880, 0), 6, 0) in
  let s7  = chk_err_a1(validate_fits(build_2d(s6), 0, 2880, 0), 7, 0, 512) in
  let s8  = chk_err_a4(validate_fits(build_4d(s7), 0, 2880, 0), 8, 0, 2) in
  let s9  = chk(validate_fits(wr_end(wr_naxis(wr_bitpix(wr_simple_t(fill_spaces(s8, 0, 320), 0), 80, 8), 160, 0), 240), 0, 320, 1), 9, 0) in
  let s10 = chk(validate_fits(wr_end(wr_comment(build_min(s9, 16), 240), 320), 0, 2880, 0), 10, 0) in
  let s11 = chk(validate_fits(w(w(build_min(s10, 8), 80 + 32, 47), 80 + 34, 65), 0, 2880, 0), 11, 0) in
  let s12 = chk_err_a1(validate_fits(wr_end(wr_kw_5d(wr_naxis(build_min(s11, 8), 160, 1), 240, 78, 65, 88, 73, 83, 49, 32, 32, 49, 54, 51, 56, 52), 320), 0, 2880, 0), 12, 0, 16384) in
  let s13 = chk(validate_fits(wr_end(wr_naxis_k(wr_naxis(build_min(s12, 8), 160, 1), 240, 1, 32, 32, 49), 320), 0, 2880, 0), 13, 0) in
  chk(validate_fits(wr_end(fill_spaces(fill_spaces(build_min(s13, 8), 240, 80), 2880, 2880), 2880), 0, 5760, 0), 14, 0);

fn tests_15_28(s:ints) -> ints =
  let s15 = chk(validate_fits(s, 0, 40, 1), 15, 1) in
  let s16 = chk(validate_fits(s15, 0, 300, 1), 16, 2) in
  let s17 = chk(validate_fits(s16, 0, 320, 0), 17, 3) in
  let s18 = chk(validate_fits(s17, 0, 37 * 80, 1), 18, 4) in
  let s19 = chk(validate_fits(w(build_min(s18, 8), 300, 0), 0, 2880, 0), 19, 5) in
  let s20 = chk(validate_fits(w(build_min(s19, 8), 350, 10), 0, 2880, 0), 20, 5) in
  let s21 = chk(validate_fits(w(build_min(s20, 8), 400, 127), 0, 2880, 0), 21, 5) in
  let s22 = chk(validate_fits(w(build_min(s21, 8), 450, 128), 0, 2880, 0), 22, 5) in
  let s23 = chk(validate_fits(fill_spaces(build_min(s22, 8), 240, 80), 0, 2880, 0), 23, 6) in
  let s24 = chk(validate_fits(w(build_min(s23, 8), 240 + 10, 88), 0, 2880, 0), 24, 7) in
  let s25 = chk(validate_fits(w(build_min(s24, 8), 240 + 4, 88), 0, 2880, 0), 25, 6) in
  let s26 = chk(validate_fits(w(build_min(s25, 8), 340, 65), 0, 2880, 0), 26, 9) in
  let s27 = chk(validate_fits(w(build_min(s26, 8), 0, 88), 0, 2880, 0), 27, 10) in
  chk(validate_fits(w(build_min(s27, 8), 29, 70), 0, 2880, 0), 28, 11);

fn tests_29_42(s:ints) -> ints =
  let s29 = chk(validate_fits(w(build_min(s, 8), 8, 58), 0, 2880, 0), 29, 11) in
  let s30 = chk(validate_fits(w(build_min(s29, 8), 80, 88), 0, 2880, 0), 30, 12) in
  let s31 = chk(validate_fits(wr_kw_2d(build_min(s30, 8), 80, 66, 73, 84, 80, 73, 88, 32, 32, 50, 52), 0, 2880, 0), 31, 15) in
  let s32 = chk(validate_fits(wr_kw_1d(build_min(s31, 8), 80, 66, 73, 84, 80, 73, 88, 32, 32, 48), 0, 2880, 0), 32, 15) in
  let s33 = chk(validate_fits(w(build_min(s32, 8), 160, 88), 0, 2880, 0), 33, 16) in
  let s34 = chk(validate_fits(wr_naxis(build_min(s33, 8), 160, 5), 0, 2880, 0), 34, 19) in
  let s35 = chk(validate_fits(wr_kw_2d(build_min(s34, 8), 160, 78, 65, 88, 73, 83, 32, 32, 32, 45, 49), 0, 2880, 0), 35, 19) in
  let s36 = chk(validate_fits(wr_end(wr_simple_t(build_min(s35, 8), 240), 320), 0, 2880, 0), 36, 20) in
  let s37 = chk(validate_fits(wr_end(wr_bitpix(build_min(s36, 8), 240, 8), 320), 0, 2880, 0), 37, 21) in
  let s38 = chk(validate_fits(wr_end(wr_naxis(build_min(s37, 8), 240, 0), 320), 0, 2880, 0), 38, 22) in
  let s39 = chk(validate_fits(wr_end(wr_naxis_k(build_min(s38, 8), 240, 1, 32, 32, 56), 320), 0, 2880, 0), 39, 24) in
  let s40 = chk(validate_fits(wr_end(wr_naxis_k(wr_naxis_k(wr_naxis(build_min(s39, 8), 160, 1), 240, 1, 32, 32, 56), 320, 1, 32, 32, 56), 400), 0, 2880, 0), 40, 25) in
  let s41 = chk(validate_fits(wr_end(wr_kw_5d(wr_naxis(build_min(s40, 8), 160, 1), 240, 78, 65, 88, 73, 83, 49, 32, 32, 49, 54, 51, 56, 53), 320), 0, 2880, 0), 41, 28) in
  chk(validate_fits(wr_end(wr_naxis_k(wr_naxis(build_min(s41, 8), 160, 2), 240, 1, 32, 32, 56), 320), 0, 2880, 0), 42, 29);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x46495453 = "FITS" = 1179206739
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1179206739);

fn main(s:ints) -> ints =
  finalize(tests_29_42(tests_15_28(tests_1_14(zero_range(s, 7936, 64)))));
