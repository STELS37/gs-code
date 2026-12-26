// Pure-GS zero-libc LevelDB / RocksDB SSTable 48-byte Footer & BlockHandle guard gate
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..1023     : SSTable image buffer (1 byte per int slot, 0..255)
//   1024..1055  : parser output summary
//     1024: ok (1=valid, 0=invalid)
//     1025: err_code (0=OK, 1..20=specific rejection)
//     1026: meta_off
//     1027: meta_size
//     1028: idx_off
//     1029: idx_size
//     1030: meta_comp (0..4)
//     1031: idx_comp (0..4)
//     1032: pad_bytes (zero-padding bytes verified)
//     1033: footer_off (buf_len - 48)
//     1034: handle_end_rel (bytes consumed by both BlockHandles, <= 40)
//   7936..7985  : test harness result slots
//     7936: overall (1/0)
//     7937: passed
//     7938: total (42)
//     7939: first_fail (1-based or 0)
//     7940: g1 (footer magic, varint64 handles, zero-padding)
//     7941: g2 (block bounds, non-overlap, compression & CRC32c trailer)
//     7942: g3 (anti-bomb, overlong/overflow varint, truncation, security)
//     7943: magic (0x53535446 = 1397970006 "SSTF")
//     7944..7985: per-test ok (1/0)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn put2(s:ints, off:int, b0:int, b1:int) -> ints =
  let s1 = w(s, off, b0) in
  w(s1, off + 1, b1);

fn put4(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s1 = put2(s, off, b0, b1) in
  put2(s1, off + 2, b2, b3);

fn clr_step(s:ints, i:int, dummy:int) -> ints = w(s, i, 0);
fn clr_buf(s:ints) -> ints = iterate(clr_step, 1056, s, 0);

// LevelDB SSTable LE64 magic: 0xdb4775248b80fb57
// bytes: 0x57(87) 0xFB(251) 0x80(128) 0x8B(139) 0x24(36) 0x75(117) 0x47(71) 0xDB(219)
fn is_sst_magic(s:ints, off:int) -> int =
  r(s, off) == 87 ? (r(s, off + 1) == 251 ? (r(s, off + 2) == 128 ? (r(s, off + 3) == 139 ?
  (r(s, off + 4) == 36 ? (r(s, off + 5) == 117 ? (r(s, off + 6) == 71 ? (r(s, off + 7) == 219 ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0;

// Canonical LEB128 varint (1..4 bytes, positive 28-bit i32).
// Rejects non-canonical trailing 0x00 on multi-byte encodings and 5+ byte overflow.
fn leb_len(s:ints, off:int, end_off:int) -> int =
  off >= end_off ? 0 :
  let b0 = r(s, off) in
  (b0 & 128) == 0 ? 1 :
  (off + 1 >= end_off ? 0 :
  let b1 = r(s, off + 1) in
  (b1 & 128) == 0 ? (b1 == 0 ? 0 : 2) :
  (off + 2 >= end_off ? 0 :
  let b2 = r(s, off + 2) in
  (b2 & 128) == 0 ? (b2 == 0 ? 0 : 3) :
  (off + 3 >= end_off ? 0 :
  let b3 = r(s, off + 3) in
  (b3 & 128) == 0 ? (b3 == 0 ? 0 : 4) : 0)));

fn leb_val(s:ints, off:int, n:int) -> int =
  n == 1 ? (r(s, off) & 127) :
  n == 2 ? ((r(s, off) & 127) | ((r(s, off + 1) & 127) << 7)) :
  n == 3 ? ((r(s, off) & 127) | ((r(s, off + 1) & 127) << 7) | ((r(s, off + 2) & 127) << 14)) :
  n == 4 ? ((r(s, off) & 127) | ((r(s, off + 1) & 127) << 7) | ((r(s, off + 2) & 127) << 14) | ((r(s, off + 3) & 127) << 21)) :
  0;

// Check that bytes [h_end, 40) relative to footer offset are strictly 0x00.
fn pad_step(s:ints, i:int, foff:int) -> ints =
  let h_end = r(s, 1034) in
  i < h_end ? s :
  i >= 40 ? s :
  r(s, foff + i) != 0 ? w(s, 1040, 1) : s;

fn check_pad_zero(s:ints, foff:int) -> ints =
  let s1 = w(s, 1040, 0) in
  iterate(pad_step, 40, s1, foff);

fn is_valid_comp(c:int) -> int =
  (c >= 0 ? (c <= 4 ? 1 : 0) : 0);

fn crc_nonzero(s:ints, off:int) -> int =
  (r(s, off) | r(s, off + 1) | r(s, off + 2) | r(s, off + 3)) != 0 ? 1 : 0;

fn __l_fail(s:ints, code:int) -> ints =
  let s1 = w(s, 1024, 0) in
  w(s1, 1025, code);

fn __l_store_ok(s:ints, mo:int, ms:int, io:int, isz:int, mc:int, ic:int, padb:int, foff:int, hend:int) -> ints =
  let s1 = w(s, 1024, 1) in
  let s2 = w(s1, 1025, 0) in
  let s3 = w(s2, 1026, mo) in
  let s4 = w(s3, 1027, ms) in
  let s5 = w(s4, 1028, io) in
  let s6 = w(s5, 1029, isz) in
  let s7 = w(s6, 1030, mc) in
  let s8 = w(s7, 1031, ic) in
  let s9 = w(s8, 1032, padb) in
  let s10 = w(s9, 1033, foff) in
  w(s10, 1034, hend);

fn __l_check_blocks(s:ints, foff:int, mo:int, ms:int, io:int, isz:int, hend:int) -> ints =
  r(s, 1040) != 0 ? __l_fail(s, 7) :
  ms > 512 ? __l_fail(s, 8) :
  isz > 512 ? __l_fail(s, 9) :
  let mend = mo + ms + 5 in
  let iend = io + isz + 5 in
  (mo < 0 || ms < 0 || mend > foff) ? __l_fail(s, 10) :
  (io < 0 || isz < 0 || iend > foff) ? __l_fail(s, 11) :
  let no_ov = (mend <= io ? 1 : (iend <= mo ? 1 : 0)) in
  no_ov == 0 ? __l_fail(s, 12) :
  let mtr = mo + ms in
  let itr = io + isz in
  let mc = r(s, mtr) in
  let ic = r(s, itr) in
  is_valid_comp(mc) == 0 ? __l_fail(s, 13) :
  is_valid_comp(ic) == 0 ? __l_fail(s, 14) :
  crc_nonzero(s, mtr + 1) == 0 ? __l_fail(s, 15) :
  crc_nonzero(s, itr + 1) == 0 ? __l_fail(s, 16) :
  __l_store_ok(s, mo, ms, io, isz, mc, ic, 40 - hend, foff, hend);

fn __l_parse_handles_p2(s:ints, foff:int, hend_bound:int, mo:int, ms:int, off2:int) -> ints =
  let l_io = leb_len(s, off2, hend_bound) in
  l_io == 0 ? __l_fail(s, 5) :
  let io = leb_val(s, off2, l_io) in
  let off3 = off2 + l_io in
  let l_is = leb_len(s, off3, hend_bound) in
  l_is == 0 ? __l_fail(s, 6) :
  let isz = leb_val(s, off3, l_is) in
  let hend = (off3 + l_is) - foff in
  let s1 = w(s, 1034, hend) in
  let s2 = check_pad_zero(s1, foff) in
  __l_check_blocks(s2, foff, mo, ms, io, isz, hend);

fn __l_parse_handles(s:ints, foff:int) -> ints =
  let hb = foff + 40 in
  let l_mo = leb_len(s, foff, hb) in
  l_mo == 0 ? __l_fail(s, 3) :
  let mo = leb_val(s, foff, l_mo) in
  let off1 = foff + l_mo in
  let l_ms = leb_len(s, off1, hb) in
  l_ms == 0 ? __l_fail(s, 4) :
  let ms = leb_val(s, off1, l_ms) in
  __l_parse_handles_p2(s, foff, hb, mo, ms, off1 + l_ms);

fn parse_sst(s:ints, buf_len:int) -> ints =
  buf_len < 48 ? __l_fail(s, 1) :
  let foff = buf_len - 48 in
  is_sst_magic(s, foff + 40) == 0 ? __l_fail(s, 2) :
  __l_parse_handles(s, foff);

// =========================================================================
// Test harness builders (slots 0..1023)
// =========================================================================

fn put_sst_magic(s:ints, off:int) -> ints =
  let s1 = put4(s, off, 87, 251, 128, 139) in
  put4(s1, off + 4, 36, 117, 71, 219);

fn put_trailer(s:ints, off:int, comp:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  let s1 = w(s, off, comp) in
  put4(s1, off + 1, c0, c1, c2, c3);

fn mk_valid_sst(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = put_trailer(s0, 10, 0, 17, 34, 51, 68) in
  let s2 = put_trailer(s1, 35, 1, 170, 187, 204, 221) in
  let s3 = put4(s2, 52, 0, 10, 15, 20) in
  put_sst_magic(s3, 92);

fn __l_rec_write(s:ints, tid:int, ok:int, tot:int, p:int, ff:int) -> ints =
  let s1 = w(s, 7943 + tid, ok) in
  let s2 = w(s1, 7938, tot + 1) in
  let s3 = w(s2, 7937, p + ok) in
  (ok == 0 ? (ff == 0 ? w(s3, 7939, tid) : s3) : s3);

fn rec_res(s:ints, tid:int, ok:int) -> ints =
  let tot = r(s, 7938) in
  let p = r(s, 7937) in
  let ff = r(s, 7939) in
  __l_rec_write(s, tid, ok, tot, p, ff);

fn __l_chk_ok(s:ints, tid:int) -> ints =
  let ok = r(s, 1024) == 1 ? (r(s, 1025) == 0 ? 1 : 0) : 0 in
  rec_res(s, tid, ok);

fn __l_chk_slot(s:ints, tid:int, slot:int, exp:int) -> ints =
  let ok = r(s, 1024) == 1 ? (r(s, slot) == exp ? 1 : 0) : 0 in
  rec_res(s, tid, ok);

fn __l_chk_err(s:ints, tid:int, exp:int) -> ints =
  let ok = r(s, 1024) == 0 ? (r(s, 1025) == exp ? 1 : 0) : 0 in
  rec_res(s, tid, ok);

fn ch_ok(s:ints, tid:int, len:int) -> ints = __l_chk_ok(parse_sst(s, len), tid);
fn ch_slot(s:ints, tid:int, len:int, slot:int, exp:int) -> ints = __l_chk_slot(parse_sst(s, len), tid, slot, exp);
fn ch_err(s:ints, tid:int, len:int, exp:int) -> ints = __l_chk_err(parse_sst(s, len), tid, exp);

// Group 1: Footer magic, varint handles, zero-padding (tests 1..14)
fn run_g1_a(s:ints) -> ints =
  let s1 = ch_ok(mk_valid_sst(s), 1, 100) in
  let s2 = ch_slot(mk_valid_sst(s1), 2, 100, 1026, 0) in
  let s3 = ch_slot(mk_valid_sst(s2), 3, 100, 1027, 10) in
  let s4 = ch_slot(mk_valid_sst(s3), 4, 100, 1028, 15) in
  let s5 = ch_slot(mk_valid_sst(s4), 5, 100, 1029, 20) in
  let s6 = ch_slot(mk_valid_sst(s5), 6, 100, 1032, 36) in
  ch_slot(mk_valid_sst(s6), 7, 100, 1034, 4);

fn run_g1_b(s:ints) -> ints =
  let s8 = ch_err(mk_valid_sst(s), 8, 47, 1) in
  let s9 = ch_err(w(mk_valid_sst(s8), 92, 0), 9, 100, 2) in
  let s10 = ch_err(w(mk_valid_sst(s9), 99, 0), 10, 100, 2) in
  let s11 = ch_err(w(mk_valid_sst(s10), 56, 1), 11, 100, 7) in
  let s12 = ch_err(w(mk_valid_sst(s11), 91, 255), 12, 100, 7) in
  let s13a = clr_buf(s12) in
  let s13b = put_trailer(s13a, 10, 0, 1, 0, 0, 0) in
  let s13c = put_trailer(s13b, 138, 0, 2, 0, 0, 0) in
  let s13d = put4(s13c, 160, 0, 10, 128, 1) in
  let s13e = w(s13d, 164, 10) in
  let s13 = ch_slot(put_sst_magic(s13e, 200), 13, 208, 1028, 128) in
  let s14a = clr_buf(s13) in
  let s14b = put_trailer(s14a, 0, 0, 1, 0, 0, 0) in
  let s14c = put_trailer(s14b, 5, 0, 1, 0, 0, 0) in
  let s14d = put4(s14c, 10, 0, 0, 5, 0) in
  ch_ok(put_sst_magic(s14d, 50), 14, 58);

// Group 2: Block bounds, non-overlap, compression & CRC32c trailer (tests 15..28)
fn run_g2_a(s:ints) -> ints =
  let s15 = ch_slot(w(mk_valid_sst(s), 10, 0), 15, 100, 1030, 0) in
  let s16 = ch_slot(w(mk_valid_sst(s15), 10, 1), 16, 100, 1030, 1) in
  let s17 = ch_slot(w(mk_valid_sst(s16), 10, 2), 17, 100, 1030, 2) in
  let s18 = ch_slot(w(mk_valid_sst(s17), 10, 3), 18, 100, 1030, 3) in
  let s19 = ch_slot(w(mk_valid_sst(s18), 10, 4), 19, 100, 1030, 4) in
  let s20 = ch_slot(w(mk_valid_sst(s19), 35, 4), 20, 100, 1031, 4) in
  let s21a = clr_buf(s20) in
  let s21b = put_trailer(s21a, 20, 0, 1, 0, 0, 0) in
  let s21c = put_trailer(s21b, 35, 0, 2, 0, 0, 0) in
  let s21d = put4(s21c, 52, 25, 10, 0, 20) in
  ch_ok(put_sst_magic(s21d, 92), 21, 100);

fn run_g2_b(s:ints) -> ints =
  let s22a = clr_buf(s) in
  let s22b = put_trailer(s22a, 10, 0, 1, 0, 0, 0) in
  let s22c = put_trailer(s22b, 35, 0, 2, 0, 0, 0) in
  let s22d = put4(s22c, 40, 0, 10, 15, 20) in
  let s22 = ch_slot(put_sst_magic(s22d, 80), 22, 88, 1033, 40) in
  let s23 = ch_err(w(mk_valid_sst(s22), 10, 5), 23, 100, 13) in
  let s24 = ch_err(w(mk_valid_sst(s23), 35, 5), 24, 100, 14) in
  let s25 = ch_err(w(mk_valid_sst(s24), 10, 255), 25, 100, 13) in
  let s26 = ch_err(put4(mk_valid_sst(s25), 11, 0, 0, 0, 0), 26, 100, 15) in
  let s27 = ch_err(put4(mk_valid_sst(s26), 36, 0, 0, 0, 0), 27, 100, 16) in
  ch_ok(put4(mk_valid_sst(s27), 11, 0, 0, 0, 1), 28, 100);

// Group 3: Anti-bomb, overlong/overflow varints, overlap, truncation (tests 29..42)
fn run_g3_a(s:ints) -> ints =
  let s29a = put4(mk_valid_sst(s), 52, 0, 10, 10, 10) in
  let s29 = ch_err(s29a, 29, 100, 12) in
  let s30a = put4(mk_valid_sst(s29), 52, 0, 10, 0, 10) in
  let s30 = ch_err(s30a, 30, 100, 12) in
  let s31a = put4(mk_valid_sst(s30), 52, 40, 10, 15, 20) in
  let s31 = ch_err(s31a, 31, 100, 10) in
  let s32a = put4(mk_valid_sst(s31), 52, 0, 10, 30, 20) in
  let s32 = ch_err(s32a, 32, 100, 11) in
  let s33a = clr_buf(s32) in
  let s33b = put4(s33a, 52, 0, 129, 4, 0) in
  let s33 = ch_err(put_sst_magic(w(s33b, 56, 0), 92), 33, 100, 8) in
  let s34a = clr_buf(s33) in
  let s34b = put4(s34a, 52, 0, 10, 15, 129) in
  let s34 = ch_err(put_sst_magic(put2(s34b, 56, 4, 0), 92), 34, 100, 9) in
  let s35a = clr_buf(s34) in
  let s35b = put4(s35a, 52, 128, 0, 10, 15) in
  ch_err(put_sst_magic(w(s35b, 56, 20), 92), 35, 100, 3);

fn run_g3_b(s:ints) -> ints =
  let s36a = clr_buf(s) in
  let s36b = put4(s36a, 52, 0, 128, 0, 15) in
  let s36 = ch_err(put_sst_magic(w(s36b, 56, 20), 92), 36, 100, 4) in
  let s37a = clr_buf(s36) in
  let s37b = put4(s37a, 52, 0, 10, 128, 0) in
  let s37 = ch_err(put_sst_magic(w(s37b, 56, 20), 92), 37, 100, 5) in
  let s38a = clr_buf(s37) in
  let s38b = put4(s38a, 52, 0, 10, 15, 128) in
  let s38 = ch_err(put_sst_magic(w(s38b, 56, 0), 92), 38, 100, 6) in
  let s39a = clr_buf(s38) in
  let s39b = put4(s39a, 52, 129, 129, 129, 129) in
  let s39 = ch_err(put_sst_magic(w(s39b, 56, 1), 92), 39, 100, 3) in
  let s40a = clr_buf(s39) in
  let s40b = put_trailer(s40a, 512, 0, 1, 0, 0, 0) in
  let s40c = put_trailer(s40b, 522, 0, 2, 0, 0, 0) in
  let s40d = put4(s40c, 530, 0, 128, 4, 133) in
  let s40e = put2(s40d, 534, 4, 5) in
  let s40 = ch_slot(put_sst_magic(s40e, 570), 40, 578, 1027, 512) in
  let s41 = ch_err(clr_buf(s40), 41, 48, 2) in
  let s42a = put4(mk_valid_sst(s41), 52, 14, 10, 0, 10) in
  ch_err(s42a, 42, 100, 12);

fn grp_ok(s:ints, start:int) -> int =
  (r(s, start) & r(s, start + 1) & r(s, start + 2) & r(s, start + 3) &
   r(s, start + 4) & r(s, start + 5) & r(s, start + 6) & r(s, start + 7) &
   r(s, start + 8) & r(s, start + 9) & r(s, start + 10) & r(s, start + 11) &
   r(s, start + 12) & r(s, start + 13));

fn finalize(s:ints) -> ints =
  let g1 = grp_ok(s, 7944) in
  let g2 = grp_ok(s, 7958) in
  let g3 = grp_ok(s, 7972) in
  let tot = r(s, 7938) in
  let p = r(s, 7937) in
  let ov = tot == 42 ? (p == 42 ? (g1 == 1 ? (g2 == 1 ? (g3 == 1 ? 1 : 0) : 0) : 0) : 0) : 0 in
  let s1 = w(s, 7936, ov) in
  let s2 = w(s1, 7940, g1) in
  let s3 = w(s2, 7941, g2) in
  let s4 = w(s3, 7942, g3) in
  w(s4, 7943, 1397970006);

fn main(s:ints) -> ints =
  let s0 = w(s, 7936, 0) in
  let s0a = w(s0, 7937, 0) in
  let s0b = w(s0a, 7938, 0) in
  let s1 = w(s0b, 7939, 0) in
  let s2 = run_g1_a(s1) in
  let s3 = run_g1_b(s2) in
  let s4 = run_g2_a(s3) in
  let s5 = run_g2_b(s4) in
  let s6 = run_g3_a(s5) in
  let s7 = run_g3_b(s6) in
  finalize(s7);
