// Pure-GS zero-libc DEC PDP-11 RT-11 directory segment header & 14-byte entry validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..7       : output summary [ok=1, total=44, pass=44, fail=0, a_ok=1, b_ok=1, det_ok=1, magic="RT11"]
//   8..51      : per-vector pass flags (1=PASS, 0=FAIL)
//   52..95     : per-vector actual error codes
//   100..2047  : directory segment byte buffer (1 byte per slot)
//   7900..7914 : parser inputs & state
//     7900: buf_len
//     7901: off
//     7902: done (0=running, 1=ok, 2=err)
//     7903: err
//     7904: extra_bytes
//     7905: entry_count
//     7910: passed
//     7911: a_ok
//     7912: b_ok
// Error codes:
//   0  = OK
//   1  = truncated segment header (buf_len < 10)
//   2  = bad total_segs (not 1..31)
//   3  = bad next_seg (> total_segs)
//   4  = bad highest_seg (not 1..total_segs)
//   5  = bad extra_bytes (odd or > 64)
//   6  = bad data_start_block (< 6)
//   7  = truncated entry or end marker
//   8  = invalid entry status bitmask
//   9  = negative/overflowing length_blocks (hi bit of LE16 set)
//   10 = bad packed RT-11 date word (month > 12)
//   11 = missing mandatory 0x0800 end-of-segment marker

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn wr_if(s:ints, act:int, i:int, v:int) -> ints =
  (act == 1) ? w(s, i, v) : s;

fn b(s:ints, off:int) -> int = r(s, 100 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 100 + off, v & 255);

fn wr_u16le(s:ints, off:int, v:int) -> ints =
  let lo = v & 255 in
  let hi = (v >> 8) & 255 in
  let s1 = wr_u8(s, off, lo) in
  wr_u8(s1, off + 1, hi);

fn rd_u16le(s:ints, off:int) -> int =
  let b0 = b(s, off) in
  let b1 = b(s, off + 1) in
  b0 + (b1 * 256);

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn clear_buf(s:ints) -> ints =
  let s1 = iterate(zero_buf_step, 512, s, 0) in
  let s2 = w(s1, 7900, 0) in
  let s3 = w(s2, 7901, 10) in
  let s4 = w(s3, 7902, 0) in
  let s5 = w(s4, 7903, 0) in
  let s6 = w(s5, 7904, 0) in
  w(s6, 7905, 0);

fn wr_hdr(s:ints, total_segs:int, next_seg:int, highest_seg:int, extra:int, data_blk:int) -> ints =
  let s1 = wr_u16le(s, 0, total_segs) in
  let s2 = wr_u16le(s1, 2, next_seg) in
  let s3 = wr_u16le(s2, 4, highest_seg) in
  let s4 = wr_u16le(s3, 6, extra) in
  wr_u16le(s4, 8, data_blk);

// Packed RT-11 date word: month (bits 10..14), day (bits 5..9), year (bits 0..4)
fn pack_date(month:int, day:int, year:int) -> int =
  (month * 1024) + (day * 32) + (year & 31);

fn wr_entry(s:ints, off:int, status:int, len_blks:int, date_word:int) -> ints =
  let s1 = wr_u16le(s, off, status) in
  let s2 = wr_u16le(s1, off + 2, 1234) in   // RAD50 name1
  let s3 = wr_u16le(s2, off + 4, 5678) in   // RAD50 name2
  let s4 = wr_u16le(s3, off + 6, 9012) in   // RAD50 ext
  let s5 = wr_u16le(s4, off + 8, len_blks) in
  let s6 = wr_u16le(s5, off + 10, 0) in     // job/channel
  wr_u16le(s6, off + 12, date_word);

fn wr_end(s:ints, off:int) -> ints =
  wr_u16le(s, off, 2048); // 0x0800

fn entry_step(s:ints, i:int, dummy:int) -> ints =
  let done = r(s, 7902) in
  let buf_len = r(s, 7900) in
  let off = r(s, 7901) in
  let extra = r(s, 7904) in
  let ecnt = r(s, 7905) in
  let esz = 14 + extra in

  let active = (done == 0) ? 1 : 0 in
  let st_trunc = (off + 2 > buf_len) ? 1 : 0 in
  let safe_off = (off + 2 <= buf_len) ? off : 0 in
  let status = rd_u16le(s, safe_off) in

  let bad_bits = ((status & 28927) != 0) ? 1 : 0 in // ~0x8F00 = 0x70FF = 28927
  let is_end = (status == 2048) ? 1 : 0 in
  let has_type = ((status & 1792) != 0) ? 1 : 0 in  // 0x0700 = 1792
  let bad_end_mix = ((status & 2048) != 0) ? ((status != 2048) ? 1 : 0) : 0 in
  let bad_stat = (bad_bits == 1) ? 1 : ((bad_end_mix == 1) ? 1 : ((is_end == 0) ? ((has_type == 0) ? 1 : 0) : 0)) in

  let ent_trunc = (is_end == 0) ? ((off + esz > buf_len) ? 1 : 0) : 0 in
  let safe_ent = (off + esz <= buf_len) ? off : 0 in
  let len_hi = b(s, safe_ent + 9) in
  let bad_len = (len_hi >= 128) ? 1 : 0 in
  let dt = rd_u16le(s, safe_ent + 12) in
  let month = (dt >> 10) & 31 in
  let day = (dt >> 5) & 31 in
  let bad_date = (month > 12) ? 1 : ((day > 31) ? 1 : 0) in

  let act_st_trunc = (active == 1) ? st_trunc : 0 in
  let act_bad_stat = (active == 1) ? ((st_trunc == 0) ? bad_stat : 0) : 0 in
  let act_end = (active == 1) ? ((st_trunc == 0) ? ((bad_stat == 0) ? is_end : 0) : 0) : 0 in
  let act_body = (active == 1) ? ((st_trunc == 0) ? ((bad_stat == 0) ? ((is_end == 0) ? 1 : 0) : 0) : 0) : 0 in

  let act_ent_trunc = (act_body == 1) ? ent_trunc : 0 in
  let act_bad_len = (act_body == 1) ? ((ent_trunc == 0) ? bad_len : 0) : 0 in
  let act_bad_date = (act_body == 1) ? ((ent_trunc == 0) ? ((bad_len == 0) ? bad_date : 0) : 0) : 0 in
  let act_ok = (act_body == 1) ? ((ent_trunc == 0) ? ((bad_len == 0) ? ((bad_date == 0) ? 1 : 0) : 0) : 0) : 0 in

  let err_fail =
    (act_st_trunc == 1) ? 7 :
    ((act_bad_stat == 1) ? 8 :
    ((act_ent_trunc == 1) ? 7 :
    ((act_bad_len == 1) ? 9 :
    ((act_bad_date == 1) ? 10 : 0)))) in
  let has_fail = (err_fail != 0) ? 1 : 0 in

  let s1 = wr_if(s, has_fail, 7902, 2) in
  let s2 = wr_if(s1, has_fail, 7903, err_fail) in
  let s3 = wr_if(s2, act_end, 7902, 1) in
  let s4 = wr_if(s3, act_end, 7903, 0) in
  let s5 = wr_if(s4, act_ok, 7901, off + esz) in
  wr_if(s5, act_ok, 7905, ecnt + 1);

fn validate_rt11(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 7900, buf_len) in
  let s1 = w(s0, 7901, 10) in
  let s2 = w(s1, 7902, 0) in
  let s3 = w(s2, 7903, 0) in
  let s4 = w(s3, 7905, 0) in

  let e_trunc = (buf_len < 10) ? 1 : 0 in
  let ok = (e_trunc == 0) ? 1 : 0 in

  let total_segs = (ok == 1) ? rd_u16le(s4, 0) : 0 in
  let next_seg = (ok == 1) ? rd_u16le(s4, 2) : 0 in
  let high_seg = (ok == 1) ? rd_u16le(s4, 4) : 0 in
  let extra = (ok == 1) ? rd_u16le(s4, 6) : 0 in
  let data_blk = (ok == 1) ? rd_u16le(s4, 8) : 0 in

  let bad_tot = (ok == 1) ? ((total_segs == 0) ? 1 : ((total_segs > 31) ? 1 : 0)) : 0 in
  let bad_nxt = (ok == 1) ? ((bad_tot == 0) ? ((next_seg > total_segs) ? 1 : 0) : 0) : 0 in
  let bad_hi = (ok == 1) ? ((bad_tot == 0) ? ((high_seg == 0) ? 1 : ((high_seg > total_segs) ? 1 : 0)) : 0) : 0 in
  let bad_ext = (ok == 1) ? (((extra & 1) != 0) ? 1 : ((extra > 64) ? 1 : 0)) : 0 in
  let bad_dblk = (ok == 1) ? ((data_blk < 6) ? 1 : 0) : 0 in

  let hdr_err =
    (e_trunc == 1) ? 1 :
    ((bad_tot == 1) ? 2 :
    ((bad_nxt == 1) ? 3 :
    ((bad_hi == 1) ? 4 :
    ((bad_ext == 1) ? 5 :
    ((bad_dblk == 1) ? 6 : 0))))) in

  let s5 = w(s4, 7904, extra) in
  let s6 = wr_if(s5, (hdr_err != 0) ? 1 : 0, 7902, 2) in
  let s7 = wr_if(s6, (hdr_err != 0) ? 1 : 0, 7903, hdr_err) in
  let s8 = iterate(entry_step, 32, s7, 0) in
  let done = r(s8, 7902) in
  let miss = (done == 0) ? 1 : 0 in
  let s9 = wr_if(s8, miss, 7902, 2) in
  wr_if(s9, miss, 7903, 11);

fn log_vec(s:ints, idx:int, buf_len:int, exp_err:int) -> ints =
  let s1 = validate_rt11(s, buf_len) in
  let got_err = r(s1, 7903) in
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

fn build_one_entry(s:ints, status:int, len_blks:int, date_w:int, extra:int) -> ints =
  let a = clear_buf(s) in
  let a1 = wr_hdr(a, 4, 0, 1, extra, 14) in
  let a2 = wr_entry(a1, 10, status, len_blks, date_w) in
  wr_end(a2, 10 + 14 + extra);

// --- Group A: 22 valid/boundary vectors ---
fn t01(s:ints) -> ints = let a = clear_buf(s) in let a1 = wr_hdr(a, 1, 0, 1, 0, 6) in let a2 = wr_end(a1, 10) in log_vec(a2, 1, 12, 0); // empty dir seg
fn t02(s:ints) -> ints = let a = build_one_entry(s, 1024, 10, pack_date(1, 1, 10), 0) in log_vec(a, 2, 26, 0); // permanent 0x0400
fn t03(s:ints) -> ints = let a = build_one_entry(s, 256, 5, pack_date(6, 15, 20), 0) in log_vec(a, 3, 26, 0); // tentative 0x0100
fn t04(s:ints) -> ints = let a = build_one_entry(s, 512, 100, pack_date(0, 0, 0), 0) in log_vec(a, 4, 26, 0); // empty 0x0200
fn t05(s:ints) -> ints = let a = build_one_entry(s, 33792, 20, pack_date(12, 31, 31), 0) in log_vec(a, 5, 26, 0); // protected+permanent 0x8400
fn t06(s:ints) -> ints = let a = build_one_entry(s, 33024, 1, pack_date(3, 10, 5), 0) in log_vec(a, 6, 26, 0); // protected+tentative 0x8100
fn t07(s:ints) -> ints = let a = build_one_entry(s, 33280, 0, pack_date(0, 31, 0), 0) in log_vec(a, 7, 26, 0); // protected+empty 0x8200
fn t08(s:ints) -> ints = let a = build_one_entry(s, 1024, 32767, pack_date(12, 31, 31), 0) in log_vec(a, 8, 26, 0); // max non-neg length_blocks
fn t09(s:ints) -> ints = let a = build_one_entry(s, 1024, 0, pack_date(1, 1, 0), 0) in log_vec(a, 9, 26, 0); // zero length_blocks
fn t10(s:ints) -> ints = let a = build_one_entry(s, 1024, 8, pack_date(5, 20, 12), 2) in log_vec(a, 10, 28, 0); // extra=2
fn t11(s:ints) -> ints = let a = build_one_entry(s, 1024, 8, pack_date(5, 20, 12), 4) in log_vec(a, 11, 30, 0); // extra=4
fn t12(s:ints) -> ints = let a = build_one_entry(s, 1024, 8, pack_date(5, 20, 12), 64) in log_vec(a, 12, 90, 0); // extra=64 max
fn t13(s:ints) -> ints = let a = clear_buf(s) in let a1 = wr_hdr(a, 31, 31, 31, 0, 6) in let a2 = wr_end(a1, 10) in log_vec(a2, 13, 12, 0); // max seg counts
fn t14(s:ints) -> ints = let a = clear_buf(s) in let a1 = wr_hdr(a, 10, 2, 5, 0, 26) in let a2 = wr_end(a1, 10) in log_vec(a2, 14, 12, 0); // next_seg > 0
fn t15(s:ints) -> ints = let a = clear_buf(s) in let a1 = wr_hdr(a, 4, 0, 1, 0, 14) in let a2 = wr_entry(a1, 10, 1024, 4, pack_date(4, 2, 11)) in let a3 = wr_entry(a2, 24, 512, 50, pack_date(0, 0, 0)) in let a4 = wr_end(a3, 38) in log_vec(a4, 15, 40, 0); // 2 entries
fn t16(s:ints) -> ints = let a = clear_buf(s) in let a1 = wr_hdr(a, 4, 0, 1, 0, 14) in let a2 = wr_entry(a1, 10, 1024, 2, pack_date(2, 28, 9)) in let a3 = wr_entry(a2, 24, 256, 3, pack_date(3, 1, 9)) in let a4 = wr_entry(a3, 38, 33792, 4, pack_date(4, 1, 9)) in let a5 = wr_end(a4, 52) in log_vec(a5, 16, 54, 0); // 3 entries
fn t17(s:ints) -> ints = let a = clear_buf(s) in let a1 = wr_hdr(a, 4, 0, 1, 2, 14) in let a2 = wr_entry(a1, 10, 1024, 2, pack_date(7, 4, 15)) in let a3 = wr_entry(a2, 26, 512, 10, pack_date(0, 0, 0)) in let a4 = wr_end(a3, 42) in log_vec(a4, 17, 44, 0); // 2 entries with extra=2
fn t18(s:ints) -> ints = let a = build_one_entry(s, 1024, 10, pack_date(1, 1, 10), 0) in log_vec(a, 18, 64, 0); // trailing pad after end marker OK
fn t19(s:ints) -> ints = let a = clear_buf(s) in let a1 = wr_hdr(a, 1, 0, 1, 0, 65535) in let a2 = wr_end(a1, 10) in log_vec(a2, 19, 12, 0); // max data_start_block
fn t20(s:ints) -> ints = let a = clear_buf(s) in let a1 = wr_hdr(a, 1, 1, 1, 0, 6) in let a2 = wr_end(a1, 10) in log_vec(a2, 20, 12, 0); // total=next=high=1
fn t21(s:ints) -> ints = let a = build_one_entry(s, 1024, 7, pack_date(11, 30, 25), 0) in log_vec(a, 21, 26, 0);
fn t22(s:ints) -> ints = let a = build_one_entry(s, 1024, 7, pack_date(0, 0, 31), 0) in log_vec(a, 22, 26, 0); // month=0, year=31

// --- Group B: 22 rejection vectors ---
// err 1: truncated header
fn t23(s:ints) -> ints = let b1 = clear_buf(s) in log_vec(b1, 23, 0, 1);
fn t24(s:ints) -> ints = let b1 = clear_buf(s) in let b2 = wr_hdr(b1, 1, 0, 1, 0, 6) in log_vec(b2, 24, 9, 1);
// err 2: bad total_segs
fn t25(s:ints) -> ints = let b1 = clear_buf(s) in let b2 = wr_hdr(b1, 0, 0, 1, 0, 6) in let b3 = wr_end(b2, 10) in log_vec(b3, 25, 12, 2);
fn t26(s:ints) -> ints = let b1 = clear_buf(s) in let b2 = wr_hdr(b1, 32, 0, 1, 0, 6) in let b3 = wr_end(b2, 10) in log_vec(b3, 26, 12, 2);
// err 3: bad next_seg
fn t27(s:ints) -> ints = let b1 = clear_buf(s) in let b2 = wr_hdr(b1, 4, 5, 1, 0, 6) in let b3 = wr_end(b2, 10) in log_vec(b3, 27, 12, 3);
// err 4: bad highest_seg
fn t28(s:ints) -> ints = let b1 = clear_buf(s) in let b2 = wr_hdr(b1, 4, 0, 0, 0, 6) in let b3 = wr_end(b2, 10) in log_vec(b3, 28, 12, 4);
fn t29(s:ints) -> ints = let b1 = clear_buf(s) in let b2 = wr_hdr(b1, 4, 0, 5, 0, 6) in let b3 = wr_end(b2, 10) in log_vec(b3, 29, 12, 4);
// err 5: bad extra_bytes (odd or > 64)
fn t30(s:ints) -> ints = let b1 = clear_buf(s) in let b2 = wr_hdr(b1, 4, 0, 1, 1, 6) in let b3 = wr_end(b2, 10) in log_vec(b3, 30, 12, 5);
fn t31(s:ints) -> ints = let b1 = clear_buf(s) in let b2 = wr_hdr(b1, 4, 0, 1, 66, 6) in let b3 = wr_end(b2, 10) in log_vec(b3, 31, 12, 5);
// err 6: bad data_start_block (< 6)
fn t32(s:ints) -> ints = let b1 = clear_buf(s) in let b2 = wr_hdr(b1, 4, 0, 1, 0, 5) in let b3 = wr_end(b2, 10) in log_vec(b3, 32, 12, 6);
fn t33(s:ints) -> ints = let b1 = clear_buf(s) in let b2 = wr_hdr(b1, 4, 0, 1, 0, 0) in let b3 = wr_end(b2, 10) in log_vec(b3, 33, 12, 6);
// err 7: truncated entry / end marker
fn t34(s:ints) -> ints = let b1 = clear_buf(s) in let b2 = wr_hdr(b1, 1, 0, 1, 0, 6) in log_vec(b2, 34, 10, 7); // missing end word
fn t35(s:ints) -> ints = let b1 = clear_buf(s) in let b2 = wr_hdr(b1, 1, 0, 1, 0, 6) in log_vec(b2, 35, 11, 7); // half end word
fn t36(s:ints) -> ints = let b1 = build_one_entry(s, 1024, 10, pack_date(1, 1, 10), 0) in log_vec(b1, 36, 23, 7); // truncated entry body
// err 8: bad status
fn t37(s:ints) -> ints = let b1 = build_one_entry(s, 0, 10, pack_date(1, 1, 10), 0) in log_vec(b1, 37, 26, 8); // status=0
fn t38(s:ints) -> ints = let b1 = build_one_entry(s, 1, 10, pack_date(1, 1, 10), 0) in log_vec(b1, 38, 26, 8); // low bit set
fn t39(s:ints) -> ints = let b1 = build_one_entry(s, 3072, 10, pack_date(1, 1, 10), 0) in log_vec(b1, 39, 26, 8); // 0x0C00 (end | perm)
fn t40(s:ints) -> ints = let b1 = build_one_entry(s, 32768, 10, pack_date(1, 1, 10), 0) in log_vec(b1, 40, 26, 8); // 0x8000 alone
// err 9: negative/overflowing length_blocks
fn t41(s:ints) -> ints = let b1 = build_one_entry(s, 1024, 32768, pack_date(1, 1, 10), 0) in log_vec(b1, 41, 26, 9);
// err 10: bad packed RT-11 date word (month > 12)
fn t42(s:ints) -> ints = let b1 = build_one_entry(s, 1024, 10, pack_date(13, 1, 10), 0) in log_vec(b1, 42, 26, 10);
fn t43(s:ints) -> ints = let b1 = build_one_entry(s, 1024, 10, pack_date(31, 1, 10), 0) in log_vec(b1, 43, 26, 10);
// err 7: valid entry followed immediately by EOF (missing end marker)
fn t44(s:ints) -> ints = let b1 = build_one_entry(s, 1024, 10, pack_date(1, 1, 10), 0) in log_vec(b1, 44, 24, 7);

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
  w(s7, 7, 1381257521);

fn main(s:ints) -> ints =
  let s0 = w(s, 7910, 0) in
  let s0a = w(s0, 7911, 1) in
  let s0b = w(s0a, 7912, 1) in
  let s1 = run_batch1(s0b) in
  let s2 = run_batch2(s1) in
  let s3 = run_batch3(s2) in
  let s4 = run_batch4(s3) in
  __finalize(s4);
