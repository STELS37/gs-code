// Standalone Pure-GS Zero-Libc RFC 9260 SCTP Common Header,
// Split-16 CRC-32C (Castagnoli 0x82F63B78) & Chunk Framing Security Guard Gate
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, iterate only, no bit-31 shifts).
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16007]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (42)
//   s[16002] = checks_total (42)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = crc_hdr_ok (1 = checks 1..10 PASS)
//   s[16005] = chunks_ok (1 = checks 11..34 PASS)
//   s[16006] = sec_ok (1 = checks 35..42 PASS)
//   s[16007] = magic (1396921393 = 0x53435431 "SCT1")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (1..42)
//
// Error codes in s[2]:
//   0  = OK
//   1  = TRUNCATED
//   2  = ZERO_PORT
//   3  = BAD_CRC32C
//   4  = NO_CHUNKS
//   5  = BAD_VTAG
//   6  = BAD_CHUNK_LEN
//   7  = NONZERO_PAD
//   8  = UNKNOWN_STOP
//   9  = UNKNOWN_STOP_REPORT
//   10 = INIT_NOT_SOLE
//   11 = BAD_SACK_BOUNDS
//   12 = DOS_CHUNK_LIMIT

import std/binary

// ---- Core linear helpers ----

fn clr_step(s:ints, i:int, base:int) -> ints =
  ints_set(s, base + i, 0);

fn mem_clear(s:ints, base:int, n:int) -> ints =
  iterate(clr_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  ints_set(ints_set(s, 0, 0), 2, code);

fn set_chk(s:ints, cid:int, ok:int) -> ints =
  ints_set(s, 4096 + cid - 1, ok);

fn w1(s:ints, b:int, i:int, v:int) -> ints =
  ints_set(s, b + i, v);

fn fill_step(s:ints, i:int, b:int, v:int) -> ints =
  ints_set(s, b + i, v);

fn u16be(s:ints, idx:int) -> int =
  (ints_get(s, idx, 0) * 256) + ints_get(s, idx + 1, 0);

// ---- Split-16 CRC-32C Castagnoli (0x82F63B78 -> hi=33526, lo=15224) ----
// No signed 32-bit bit-31 shifts anywhere.

fn crc_bit_apply(s:ints, lsb:int, hi1:int, lo1:int) -> ints =
  lsb == 1 ?
    ints_set(ints_set(s, 10, hi1 ^ 33526), 11, lo1 ^ 15224)
  : ints_set(ints_set(s, 10, hi1), 11, lo1);

fn crc_bit_step(s:ints, j:int) -> ints =
  let hi = ints_get(s, 10, 0) in
  let lo = ints_get(s, 11, 0) in
  let lsb = lo & 1 in
  let carry = (hi & 1) * 32768 in
  crc_bit_apply(s, lsb, hi / 2, (lo / 2) + carry);

fn crc_byte_step(s:ints, i:int, base:int, zero_cks:int) -> ints =
  let b = (zero_cks == 1 && i >= 8 && i <= 11) ? 0 : ints_get(s, base + i, 0) in
  iterate(crc_bit_step, 8, ints_set(s, 11, ints_get(s, 11, 0) ^ b));

fn crc_finalize(s:ints) -> ints =
  ints_set(ints_set(s, 10, 65535 - ints_get(s, 10, 0)), 11, 65535 - ints_get(s, 11, 0));

fn crc32c_compute(s:ints, base:int, len:int, zero_cks:int) -> ints =
  crc_finalize(iterate(crc_byte_step, len, ints_set(ints_set(s, 10, 65535), 11, 65535), base, zero_cks));

fn stamp_crc_apply(s:ints, base:int) -> ints =
  let hi = ints_get(s, 10, 0) in
  let lo = ints_get(s, 11, 0) in
  w1(w1(w1(w1(s, base, 8, lo % 256), base, 9, lo / 256), base, 10, hi % 256), base, 11, hi / 256);

fn sctp_stamp_crc(s:ints, base:int, len:int) -> ints =
  stamp_crc_apply(crc32c_compute(s, base, len, 1), base);

// ---- SCTP RFC 9260 Parser & Security Guard ----
// State registers:
//   s[0]  = ok
//   s[1]  = chunk_count
//   s[2]  = err_code
//   s[3]  = skipped_unknown_count
//   s[4]  = report_unknown_count
//   s[5]  = seen_init
//   s[6]  = vtag_is_zero
//   s[7]  = cursor
//   s[8]  = done
//   s[10] = crc_hi
//   s[11] = crc_lo
//   s[12] = pad_bad

fn sctp_pad_chk_step(s:ints, i:int, base:int, cstart:int, clen:int, plen:int) -> ints =
  let off = clen + i in
  off >= plen ? s :
  (ints_get(s, base + cstart + off, 0) != 0 ? ints_set(s, 12, 1) : s);

fn sctp_check_sack(s:ints, base:int, cstart:int, clen:int) -> ints =
  clen < 16 ? set_err(s, 6) :
  let ngaps = u16be(s, base + cstart + 12) in
  let ndups = u16be(s, base + cstart + 14) in
  16 + (ngaps * 4) + (ndups * 4) != clen ? set_err(s, 11) : s;

fn sctp_check_known(s:ints, base:int, cstart:int, ctype:int, clen:int, vz:int, cnt:int) -> ints =
  ctype == 0 ? (vz == 1 ? set_err(s, 5) : (clen < 16 ? set_err(s, 6) : s)) :
  (ctype == 1 ?
    (vz == 0 ? set_err(s, 5) :
    (clen < 20 ? set_err(s, 6) :
    (cnt != 0 ? set_err(s, 10) : ints_set(s, 5, 1))))
  : (ctype == 2 ? (vz == 1 ? set_err(s, 5) : (clen < 20 ? set_err(s, 6) : s))
  : (ctype == 3 ? (vz == 1 ? set_err(s, 5) : sctp_check_sack(s, base, cstart, clen))
  : (ctype == 6 ? (vz == 1 ? set_err(s, 5) : s)
  : (ctype == 7 ? (vz == 1 ? set_err(s, 5) : (clen < 8 ? set_err(s, 6) : s))
  : (ctype == 4 || ctype == 5 || ctype == 8 || ctype == 9 || ctype == 10 || ctype == 11 || ctype == 14 ? s
  :
    let act = ctype / 64 in
    act == 0 ? set_err(s, 8) :
    (act == 1 ? set_err(s, 9) :
    (act == 2 ? ints_set(s, 3, ints_get(s, 3, 0) + 1) :
    ints_set(ints_set(s, 3, ints_get(s, 3, 0) + 1), 4, ints_get(s, 4, 0) + 1)))))))));

fn sctp_after_chunk_check(s:ints, p:int, plen:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  ints_set(ints_set(s, 7, p + plen), 1, ints_get(s, 1, 0) + 1);

fn sctp_after_pad_check(s:ints, base:int, p:int, ctype:int, clen:int, plen:int) -> ints =
  ints_get(s, 12, 0) != 0 ? set_err(s, 7) :
  let vz = ints_get(s, 6, 0) in
  let cnt = ints_get(s, 1, 0) in
  sctp_after_chunk_check(sctp_check_known(s, base, p, ctype, clen, vz, cnt), p, plen);

fn sctp_chunk_step_at(s:ints, base:int, flen:int) -> ints =
  let p = ints_get(s, 7, 0) in
  p == flen ? ints_set(s, 8, 1) :
  (p + 4 > flen ? set_err(s, 1) :
  let ctype = ints_get(s, base + p, 0) in
  let clen = u16be(s, base + p + 2) in
  clen < 4 ? set_err(s, 6) :
  let plen = ((clen + 3) / 4) * 4 in
  p + plen > flen ? set_err(s, 1) :
  sctp_after_pad_check(
    iterate(sctp_pad_chk_step, 3, ints_set(s, 12, 0), base, p, clen, plen),
    base, p, ctype, clen, plen));

fn sctp_chunk_step(s:ints, i:int, base:int, flen:int) -> ints =
  ints_get(s, 2, 0) != 0 || ints_get(s, 8, 0) != 0 ? s :
  (ints_get(s, 7, 0) == flen ? ints_set(s, 8, 1) :
  (i >= 16 ? set_err(s, 12) :
  sctp_chunk_step_at(s, base, flen)));

fn sctp_finish(s:ints, flen:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  (ints_get(s, 1, 0) == 0 ? set_err(s, 4) :
  (ints_get(s, 5, 0) == 1 && ints_get(s, 1, 0) != 1 ? set_err(s, 10) :
  (ints_get(s, 7, 0) != flen ? set_err(s, 1) : ints_set(s, 0, 1))));

fn sctp_after_crc(s:ints, base:int, flen:int) -> ints =
  let exp_lo = ints_get(s, base + 8, 0) + (ints_get(s, base + 9, 0) * 256) in
  let exp_hi = ints_get(s, base + 10, 0) + (ints_get(s, base + 11, 0) * 256) in
  ints_get(s, 10, 0) != exp_hi || ints_get(s, 11, 0) != exp_lo ? set_err(s, 3) :
  sctp_finish(iterate(sctp_chunk_step, 17, ints_set(s, 7, 12), base, flen), flen);

fn sctp_validate_body(s:ints, base:int, flen:int) -> ints =
  let sp = u16be(s, base) in
  let dp = u16be(s, base + 2) in
  sp == 0 || dp == 0 ? set_err(s, 2) :
  let vh = u16be(s, base + 4) in
  let vl = u16be(s, base + 6) in
  let vz = (vh == 0 && vl == 0) ? 1 : 0 in
  sctp_after_crc(crc32c_compute(ints_set(s, 6, vz), base, flen, 1), base, flen);

fn sctp_validate(s:ints, base:int, flen:int) -> ints =
  let s0 = mem_clear(s, 0, 16) in
  flen < 12 ? set_err(s0, 1) :
  (flen > 1500 ? set_err(s0, 12) :
  (flen == 12 ? set_err(s0, 4) :
  sctp_validate_body(s0, base, flen)));

// ---- Test packet header helpers ----

fn mk_hdr(s:ints, base:int, len:int, vh:int, vl:int) -> ints =
  let s0 = iterate(fill_step, len, s, base, 0) in
  w1(w1(w1(w1(w1(w1(w1(w1(s0, base, 0, 19), base, 1, 136), base, 2, 0), base, 3, 80), base, 4, vh / 256), base, 5, vh % 256), base, 6, vl / 256), base, 7, vl % 256);

fn run_sctp(s:ints, base:int, len:int) -> ints =
  sctp_validate(sctp_stamp_crc(s, base, len), base, len);

// ---- Checks 1..10: CRC-32C Castagnoli & Common Header ----

fn chk_01_r(s:ints) -> ints =
  // "123456789" -> 0xE3069283 (hi=58118, lo=37507)
  set_chk(s, 1, ints_get(s, 10, 0) == 58118 && ints_get(s, 11, 0) == 37507 ? 1 : 0);
fn chk_01(s:ints) -> ints =
  let s0 = w1(w1(w1(w1(w1(w1(w1(w1(w1(s, 200, 0, 49), 200, 1, 50), 200, 2, 51), 200, 3, 52), 200, 4, 53), 200, 5, 54), 200, 6, 55), 200, 7, 56), 200, 8, 57) in
  chk_01_r(crc32c_compute(s0, 200, 9, 0));

fn chk_02_r(s:ints) -> ints =
  // empty -> 0x00000000
  set_chk(s, 2, ints_get(s, 10, 0) == 0 && ints_get(s, 11, 0) == 0 ? 1 : 0);
fn chk_02(s:ints) -> ints =
  chk_02_r(crc32c_compute(s, 200, 0, 0));

fn chk_03_r(s:ints) -> ints =
  // single 0x00 -> 0x527D5351 (hi=21117, lo=21329)
  set_chk(s, 3, ints_get(s, 10, 0) == 21117 && ints_get(s, 11, 0) == 21329 ? 1 : 0);
fn chk_03(s:ints) -> ints =
  chk_03_r(crc32c_compute(w1(s, 200, 0, 0), 200, 1, 0));

fn chk_04_r(s:ints) -> ints =
  set_chk(s, 4, ints_get(s, 0, 0) == 1 && ints_get(s, 1, 0) == 1 ? 1 : 0);
fn chk_04(s:ints) -> ints =
  // Valid ABORT (type=6, len=4, vtag!=0)
  let s0 = w1(w1(mk_hdr(s, 200, 16, 1, 2), 200, 12, 6), 200, 15, 4) in
  chk_04_r(run_sctp(s0, 200, 16));

fn chk_05_r(s:ints) -> ints =
  set_chk(s, 5, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 1 ? 1 : 0);
fn chk_05(s:ints) -> ints =
  // Reject truncated header (11 B)
  chk_05_r(sctp_validate(mk_hdr(s, 200, 11, 1, 2), 200, 11));

fn chk_06_r(s:ints) -> ints =
  set_chk(s, 6, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 2 ? 1 : 0);
fn chk_06(s:ints) -> ints =
  // Reject src_port == 0
  let s0 = w1(w1(w1(w1(mk_hdr(s, 200, 16, 1, 2), 200, 0, 0), 200, 1, 0), 200, 12, 6), 200, 15, 4) in
  chk_06_r(run_sctp(s0, 200, 16));

fn chk_07_r(s:ints) -> ints =
  set_chk(s, 7, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 2 ? 1 : 0);
fn chk_07(s:ints) -> ints =
  // Reject dst_port == 0
  let s0 = w1(w1(w1(w1(mk_hdr(s, 200, 16, 1, 2), 200, 2, 0), 200, 3, 0), 200, 12, 6), 200, 15, 4) in
  chk_07_r(run_sctp(s0, 200, 16));

fn chk_08_r(s:ints) -> ints =
  set_chk(s, 8, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 3 ? 1 : 0);
fn chk_08(s:ints) -> ints =
  // Reject bad CRC-32C (flip byte 8)
  let s0 = sctp_stamp_crc(w1(w1(mk_hdr(s, 200, 16, 1, 2), 200, 12, 6), 200, 15, 4), 200, 16) in
  chk_08_r(sctp_validate(w1(s0, 200, 8, ints_get(s0, 208, 0) ^ 1), 200, 16));

fn chk_09_r(s:ints) -> ints =
  set_chk(s, 9, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 3 ? 1 : 0);
fn chk_09(s:ints) -> ints =
  // Reject bad CRC-32C (flip payload byte 13)
  let s0 = sctp_stamp_crc(w1(w1(mk_hdr(s, 200, 16, 1, 2), 200, 12, 6), 200, 15, 4), 200, 16) in
  chk_09_r(sctp_validate(w1(s0, 200, 13, 1), 200, 16));

fn chk_10_r(s:ints) -> ints =
  set_chk(s, 10, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 4 ? 1 : 0);
fn chk_10(s:ints) -> ints =
  // Reject 12-byte header with no chunks
  chk_10_r(run_sctp(mk_hdr(s, 200, 12, 1, 2), 200, 12));

// ---- Checks 11..24: INIT, INIT-ACK, DATA, SACK ----

fn chk_11_r(s:ints) -> ints =
  set_chk(s, 11, ints_get(s, 0, 0) == 1 && ints_get(s, 5, 0) == 1 ? 1 : 0);
fn chk_11(s:ints) -> ints =
  // Valid INIT (vtag=0, len=20)
  let s0 = w1(w1(mk_hdr(s, 200, 32, 0, 0), 200, 12, 1), 200, 15, 20) in
  chk_11_r(run_sctp(s0, 200, 32));

fn chk_12_r(s:ints) -> ints =
  set_chk(s, 12, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 5 ? 1 : 0);
fn chk_12(s:ints) -> ints =
  // Reject INIT with vtag != 0
  let s0 = w1(w1(mk_hdr(s, 200, 32, 0, 1), 200, 12, 1), 200, 15, 20) in
  chk_12_r(run_sctp(s0, 200, 32));

fn chk_13_r(s:ints) -> ints =
  set_chk(s, 13, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 10 ? 1 : 0);
fn chk_13(s:ints) -> ints =
  // Reject INIT bundled with HEARTBEAT
  let s0 = w1(w1(w1(w1(mk_hdr(s, 200, 36, 0, 0), 200, 12, 1), 200, 15, 20), 200, 32, 4), 200, 35, 4) in
  chk_13_r(run_sctp(s0, 200, 36));

fn chk_14_r(s:ints) -> ints =
  set_chk(s, 14, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 6 ? 1 : 0);
fn chk_14(s:ints) -> ints =
  // Reject short INIT (len=16 < 20)
  let s0 = w1(w1(mk_hdr(s, 200, 28, 0, 0), 200, 12, 1), 200, 15, 16) in
  chk_14_r(run_sctp(s0, 200, 28));

fn chk_15_r(s:ints) -> ints =
  set_chk(s, 15, ints_get(s, 0, 0) == 1 && ints_get(s, 1, 0) == 1 ? 1 : 0);
fn chk_15(s:ints) -> ints =
  // Valid INIT-ACK (type=2, vtag!=0, len=20)
  let s0 = w1(w1(mk_hdr(s, 200, 32, 1, 2), 200, 12, 2), 200, 15, 20) in
  chk_15_r(run_sctp(s0, 200, 32));

fn chk_16_r(s:ints) -> ints =
  set_chk(s, 16, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 5 ? 1 : 0);
fn chk_16(s:ints) -> ints =
  // Reject INIT-ACK with vtag == 0
  let s0 = w1(w1(mk_hdr(s, 200, 32, 0, 0), 200, 12, 2), 200, 15, 20) in
  chk_16_r(run_sctp(s0, 200, 32));

fn chk_17_r(s:ints) -> ints =
  set_chk(s, 17, ints_get(s, 0, 0) == 1 && ints_get(s, 1, 0) == 1 ? 1 : 0);
fn chk_17(s:ints) -> ints =
  // Valid DATA (type=0, vtag!=0, len=16)
  let s0 = w1(w1(mk_hdr(s, 200, 28, 1, 2), 200, 12, 0), 200, 15, 16) in
  chk_17_r(run_sctp(s0, 200, 28));

fn chk_18_r(s:ints) -> ints =
  set_chk(s, 18, ints_get(s, 0, 0) == 1 && ints_get(s, 1, 0) == 1 ? 1 : 0);
fn chk_18(s:ints) -> ints =
  // Valid DATA with 4-byte zero padding (len=17, padded=20, total=32)
  let s0 = w1(w1(mk_hdr(s, 200, 32, 1, 2), 200, 12, 0), 200, 15, 17) in
  chk_18_r(run_sctp(s0, 200, 32));

fn chk_19_r(s:ints) -> ints =
  set_chk(s, 19, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 5 ? 1 : 0);
fn chk_19(s:ints) -> ints =
  // Reject DATA with vtag == 0
  let s0 = w1(w1(mk_hdr(s, 200, 28, 0, 0), 200, 12, 0), 200, 15, 16) in
  chk_19_r(run_sctp(s0, 200, 28));

fn chk_20_r(s:ints) -> ints =
  set_chk(s, 20, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 6 ? 1 : 0);
fn chk_20(s:ints) -> ints =
  // Reject short DATA (len=12 < 16)
  let s0 = w1(w1(mk_hdr(s, 200, 24, 1, 2), 200, 12, 0), 200, 15, 12) in
  chk_20_r(run_sctp(s0, 200, 24));

fn chk_21_r(s:ints) -> ints =
  set_chk(s, 21, ints_get(s, 0, 0) == 1 && ints_get(s, 1, 0) == 1 ? 1 : 0);
fn chk_21(s:ints) -> ints =
  // Valid SACK (type=3, len=16, gaps=0, dups=0)
  let s0 = w1(w1(mk_hdr(s, 200, 28, 1, 2), 200, 12, 3), 200, 15, 16) in
  chk_21_r(run_sctp(s0, 200, 28));

fn chk_22_r(s:ints) -> ints =
  set_chk(s, 22, ints_get(s, 0, 0) == 1 && ints_get(s, 1, 0) == 1 ? 1 : 0);
fn chk_22(s:ints) -> ints =
  // Valid SACK with 1 gap + 1 dup (len=24, total=36)
  let s0 = w1(w1(w1(w1(mk_hdr(s, 200, 36, 1, 2), 200, 12, 3), 200, 15, 24), 200, 25, 1), 200, 27, 1) in
  chk_22_r(run_sctp(s0, 200, 36));

fn chk_23_r(s:ints) -> ints =
  set_chk(s, 23, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 5 ? 1 : 0);
fn chk_23(s:ints) -> ints =
  // Reject SACK with vtag == 0
  let s0 = w1(w1(mk_hdr(s, 200, 28, 0, 0), 200, 12, 3), 200, 15, 16) in
  chk_23_r(run_sctp(s0, 200, 28));

fn chk_24_r(s:ints) -> ints =
  set_chk(s, 24, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 11 ? 1 : 0);
fn chk_24(s:ints) -> ints =
  // Reject SACK with mismatched gap/dup length (len=16, claims gaps=1)
  let s0 = w1(w1(w1(mk_hdr(s, 200, 28, 1, 2), 200, 12, 3), 200, 15, 16), 200, 25, 1) in
  chk_24_r(run_sctp(s0, 200, 28));

// ---- Checks 25..34: Framing, Padding & Control Chunks ----

fn chk_25_r(s:ints) -> ints =
  set_chk(s, 25, ints_get(s, 0, 0) == 1 && ints_get(s, 1, 0) == 1 ? 1 : 0);
fn chk_25(s:ints) -> ints =
  // Valid HEARTBEAT (type=4, len=4)
  let s0 = w1(w1(mk_hdr(s, 200, 16, 1, 2), 200, 12, 4), 200, 15, 4) in
  chk_25_r(run_sctp(s0, 200, 16));

fn chk_26_r(s:ints) -> ints =
  set_chk(s, 26, ints_get(s, 0, 0) == 1 && ints_get(s, 1, 0) == 1 ? 1 : 0);
fn chk_26(s:ints) -> ints =
  // Valid HEARTBEAT-ACK (type=5, len=4)
  let s0 = w1(w1(mk_hdr(s, 200, 16, 1, 2), 200, 12, 5), 200, 15, 4) in
  chk_26_r(run_sctp(s0, 200, 16));

fn chk_27_r(s:ints) -> ints =
  set_chk(s, 27, ints_get(s, 0, 0) == 1 && ints_get(s, 1, 0) == 1 ? 1 : 0);
fn chk_27(s:ints) -> ints =
  // Valid SHUTDOWN (type=7, vtag!=0, len=8)
  let s0 = w1(w1(mk_hdr(s, 200, 20, 1, 2), 200, 12, 7), 200, 15, 8) in
  chk_27_r(run_sctp(s0, 200, 20));

fn chk_28_r(s:ints) -> ints =
  set_chk(s, 28, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 5 ? 1 : 0);
fn chk_28(s:ints) -> ints =
  // Reject SHUTDOWN with vtag == 0
  let s0 = w1(w1(mk_hdr(s, 200, 20, 0, 0), 200, 12, 7), 200, 15, 8) in
  chk_28_r(run_sctp(s0, 200, 20));

fn chk_29_r(s:ints) -> ints =
  set_chk(s, 29, ints_get(s, 0, 0) == 1 && ints_get(s, 1, 0) == 1 ? 1 : 0);
fn chk_29(s:ints) -> ints =
  // Valid SHUTDOWN-ACK (type=8, len=4)
  let s0 = w1(w1(mk_hdr(s, 200, 16, 1, 2), 200, 12, 8), 200, 15, 4) in
  chk_29_r(run_sctp(s0, 200, 16));

fn chk_30_r(s:ints) -> ints =
  set_chk(s, 30, ints_get(s, 0, 0) == 1 && ints_get(s, 1, 0) == 2 ? 1 : 0);
fn chk_30(s:ints) -> ints =
  // Valid COOKIE-ECHO (10) + COOKIE-ACK (11) bundled
  let s0 = w1(w1(w1(w1(mk_hdr(s, 200, 20, 1, 2), 200, 12, 10), 200, 15, 4), 200, 16, 11), 200, 19, 4) in
  chk_30_r(run_sctp(s0, 200, 20));

fn chk_31_r(s:ints) -> ints =
  set_chk(s, 31, ints_get(s, 0, 0) == 1 && ints_get(s, 1, 0) == 1 ? 1 : 0);
fn chk_31(s:ints) -> ints =
  // Valid SHUTDOWN-COMPLETE (type=14, len=4)
  let s0 = w1(w1(mk_hdr(s, 200, 16, 1, 2), 200, 12, 14), 200, 15, 4) in
  chk_31_r(run_sctp(s0, 200, 16));

fn chk_32_r(s:ints) -> ints =
  set_chk(s, 32, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 6 ? 1 : 0);
fn chk_32(s:ints) -> ints =
  // Reject chunk length < 4 (length=3)
  let s0 = w1(w1(mk_hdr(s, 200, 16, 1, 2), 200, 12, 4), 200, 15, 3) in
  chk_32_r(run_sctp(s0, 200, 16));

fn chk_33_r(s:ints) -> ints =
  set_chk(s, 33, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 1 ? 1 : 0);
fn chk_33(s:ints) -> ints =
  // Reject chunk length exceeding packet bounds (claims 20, 8 bytes available)
  let s0 = w1(w1(mk_hdr(s, 200, 20, 1, 2), 200, 12, 4), 200, 15, 20) in
  chk_33_r(run_sctp(s0, 200, 20));

fn chk_34_r(s:ints) -> ints =
  set_chk(s, 34, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 7 ? 1 : 0);
fn chk_34(s:ints) -> ints =
  // Reject non-zero padding byte (DATA len=17, byte at offset 12+17=29 is 1)
  let s0 = w1(w1(w1(mk_hdr(s, 200, 32, 1, 2), 200, 12, 0), 200, 15, 17), 200, 29, 1) in
  chk_34_r(run_sctp(s0, 200, 32));

// ---- Checks 35..42: Unknown Chunk Action Bits & Anti-DoS ----

fn chk_35_r(s:ints) -> ints =
  set_chk(s, 35, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 8 ? 1 : 0);
fn chk_35(s:ints) -> ints =
  // Reject unknown chunk upper bits 00 (STOP, type=0x15=21)
  let s0 = w1(w1(mk_hdr(s, 200, 16, 1, 2), 200, 12, 21), 200, 15, 4) in
  chk_35_r(run_sctp(s0, 200, 16));

fn chk_36_r(s:ints) -> ints =
  set_chk(s, 36, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 9 ? 1 : 0);
fn chk_36(s:ints) -> ints =
  // Reject unknown chunk upper bits 01 (STOP+REPORT, type=0x55=85)
  let s0 = w1(w1(mk_hdr(s, 200, 16, 1, 2), 200, 12, 85), 200, 15, 4) in
  chk_36_r(run_sctp(s0, 200, 16));

fn chk_37_r(s:ints) -> ints =
  set_chk(s, 37, ints_get(s, 0, 0) == 1 && ints_get(s, 3, 0) == 1 && ints_get(s, 4, 0) == 0 ? 1 : 0);
fn chk_37(s:ints) -> ints =
  // Accept unknown chunk upper bits 10 (SKIP, type=0x95=149)
  let s0 = w1(w1(mk_hdr(s, 200, 16, 1, 2), 200, 12, 149), 200, 15, 4) in
  chk_37_r(run_sctp(s0, 200, 16));

fn chk_38_r(s:ints) -> ints =
  set_chk(s, 38, ints_get(s, 0, 0) == 1 && ints_get(s, 3, 0) == 1 && ints_get(s, 4, 0) == 1 ? 1 : 0);
fn chk_38(s:ints) -> ints =
  // Accept unknown chunk upper bits 11 (SKIP+REPORT, type=0xD5=213)
  let s0 = w1(w1(mk_hdr(s, 200, 16, 1, 2), 200, 12, 213), 200, 15, 4) in
  chk_38_r(run_sctp(s0, 200, 16));

fn chk_39_r(s:ints) -> ints =
  set_chk(s, 39, ints_get(s, 0, 0) == 1 && ints_get(s, 1, 0) == 2 && ints_get(s, 3, 0) == 1 ? 1 : 0);
fn chk_39(s:ints) -> ints =
  // Accept DATA + unknown SKIP chunk bundled
  let s0 = w1(w1(w1(w1(mk_hdr(s, 200, 32, 1, 2), 200, 12, 0), 200, 15, 16), 200, 28, 149), 200, 31, 4) in
  chk_39_r(run_sctp(s0, 200, 32));

fn chk_40_r(s:ints) -> ints =
  set_chk(s, 40, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 5 ? 1 : 0);
fn chk_40(s:ints) -> ints =
  // Reject ABORT with vtag == 0
  let s0 = w1(w1(mk_hdr(s, 200, 16, 0, 0), 200, 12, 6), 200, 15, 4) in
  chk_40_r(run_sctp(s0, 200, 16));

fn hb_fill_step(s:ints, i:int, base:int) -> ints =
  let off = 12 + (i * 4) in
  w1(w1(s, base, off, 4), base, off + 3, 4);

fn chk_41_r(s:ints) -> ints =
  set_chk(s, 41, ints_get(s, 0, 0) == 0 && ints_get(s, 2, 0) == 12 ? 1 : 0);
fn chk_41(s:ints) -> ints =
  // Reject 17 HEARTBEAT chunks (anti-DoS limit = 16)
  let s0 = iterate(hb_fill_step, 17, mk_hdr(s, 200, 80, 1, 2), 200) in
  chk_41_r(run_sctp(s0, 200, 80));

fn chk_42_r(s:ints) -> ints =
  set_chk(s, 42, ints_get(s, 0, 0) == 1 && ints_get(s, 1, 0) == 16 ? 1 : 0);
fn chk_42(s:ints) -> ints =
  // Accept exact max 16 HEARTBEAT chunks
  let s0 = iterate(hb_fill_step, 16, mk_hdr(s, 200, 76, 1, 2), 200) in
  chk_42_r(run_sctp(s0, 200, 76));

// ---- Finalize & main ----

fn sum_step_upd(s:ints, i:int, ok:int, passed:int, ff:int) -> ints =
  ok == 0 && ff == 0 ?
    ints_set(ints_set(s, 16001, passed + ok), 16003, i + 1)
  : ints_set(s, 16001, passed + ok);

fn sum_step(s:ints, i:int) -> ints =
  sum_step_upd(s, i, ints_get(s, 4096 + i, 0) == 1 ? 1 : 0, ints_get(s, 16001, 0), ints_get(s, 16003, 0));

fn grp_step(s:ints, i:int, start:int, dst:int) -> ints =
  ints_get(s, 4096 + start + i, 0) == 1 ? s : ints_set(s, dst, 0);

fn finalize_summary(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 16001, 0), 16002, 42), 16003, 0), 16007, 1396921393) in
  let s1 = ints_set(ints_set(ints_set(s0, 16004, 1), 16005, 1), 16006, 1) in
  let s2 = iterate(sum_step, 42, s1) in
  let s3 = iterate(grp_step, 10, s2, 0, 16004) in
  let s4 = iterate(grp_step, 24, s3, 10, 16005) in
  let s5 = iterate(grp_step, 8, s4, 34, 16006) in
  ints_set(s5, 16000, ints_get(s5, 16001, 0) == 42 ? 1 : 0);

fn main(s:ints) -> ints =
  let s01 = chk_01(s) in
  let s02 = chk_02(s01) in
  let s03 = chk_03(s02) in
  let s04 = chk_04(s03) in
  let s05 = chk_05(s04) in
  let s06 = chk_06(s05) in
  let s07 = chk_07(s06) in
  let s08 = chk_08(s07) in
  let s09 = chk_09(s08) in
  let s10 = chk_10(s09) in
  let s11 = chk_11(s10) in
  let s12 = chk_12(s11) in
  let s13 = chk_13(s12) in
  let s14 = chk_14(s13) in
  let s15 = chk_15(s14) in
  let s16 = chk_16(s15) in
  let s17 = chk_17(s16) in
  let s18 = chk_18(s17) in
  let s19 = chk_19(s18) in
  let s20 = chk_20(s19) in
  let s21 = chk_21(s20) in
  let s22 = chk_22(s21) in
  let s23 = chk_23(s22) in
  let s24 = chk_24(s23) in
  let s25 = chk_25(s24) in
  let s26 = chk_26(s25) in
  let s27 = chk_27(s26) in
  let s28 = chk_28(s27) in
  let s29 = chk_29(s28) in
  let s30 = chk_30(s29) in
  let s31 = chk_31(s30) in
  let s32 = chk_32(s31) in
  let s33 = chk_33(s32) in
  let s34 = chk_34(s33) in
  let s35 = chk_35(s34) in
  let s36 = chk_36(s35) in
  let s37 = chk_37(s36) in
  let s38 = chk_38(s37) in
  let s39 = chk_39(s38) in
  let s40 = chk_40(s39) in
  let s41 = chk_41(s40) in
  let s42 = chk_42(s41) in
  finalize_summary(s42);
