// Standalone Pure-GS Zero-Libc RFC 4960 SCTP & RFC 6347/6479 DTLS Record Guard Gate
// Subsystem: selfhost-pure-gs/integrations/sctp-dtls-pure-gs/sctp_dtls_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Pure iterate(...) loops (zero recursion)
// and strict single-use linear s:ints passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.

fn r(s:ints, i:int) -> int =
  ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints =
  ints_set(s, i, v);
fn b(s:ints, i:int) -> int =
  r(s, i) & 255;

fn w4(s:ints, o:int, a:int, b0:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b0), o + 2, c), o + 3, d);

fn w8(s:ints, o:int, a:int, b0:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  w4(w4(s, o, a, b0, c, d), o + 4, e, f, g, h);

fn bxor(a:int, c:int) -> int =
  (a | c) - (a & c);

fn shr1(x:int) -> int =
  (x >> 1) & 2147483647;

fn shr8(x:int) -> int =
  (x >> 8) & 16777215;

fn u16be(s:ints, o:int) -> int =
  (b(s, o) << 8) | b(s, o + 1);

fn u24be(s:ints, o:int) -> int =
  (b(s, o) << 16) | (b(s, o + 1) << 8) | b(s, o + 2);

// CRC32C Castagnoli (poly 0x1EDC6F41, reflected 0x82F63B78 = -2097792136)
fn crc32c_step(c:int) -> int =
  (c & 1) != 0 ?
  bxor(shr1(c), -2097792136) :
  shr1(c);

fn crc32c_entry(idx:int) -> int =
  crc32c_step(crc32c_step(crc32c_step(crc32c_step(
  crc32c_step(crc32c_step(crc32c_step(crc32c_step(idx))))))));

fn crc32c_tbl_iter(s:ints, i:int) -> ints =
  w(s, 2048 + i, crc32c_entry(i));

fn crc32c_init(s:ints) -> ints =
  iterate(crc32c_tbl_iter, 256, s);

fn crc32c_buf_iter(s:ints, i:int, base:int) -> ints =
  let c = r(s, 4120) in
  let tbl = r(s, 2048 + (bxor(c, b(s, base + i)) & 255)) in
  w(s, 4120, bxor(shr8(c), tbl));

fn crc_finish(s1:ints) -> ints =
  w(s1, 4120, bxor(r(s1, 4120), -1));

fn crc32c_buf_compute(s:ints, base:int, n:int) -> ints =
  crc_finish(iterate(crc32c_buf_iter, n, w(s, 4120, -1), base));

fn crc32c_sctp_iter(s:ints, i:int) -> ints =
  let c = r(s, 4120) in
  let bv = (i >= 8 && i < 12) ? 0 : b(s, i) in
  let tbl = r(s, 2048 + (bxor(c, bv) & 255)) in
  w(s, 4120, bxor(shr8(c), tbl));

fn crc32c_sctp_compute(s:ints, n:int) -> ints =
  crc_finish(iterate(crc32c_sctp_iter, n, w(s, 4120, -1)));

// RFC 4960 SCTP Validator
fn sctp_min_len(ctype:int) -> int =
  ctype == 1 ? 20 :
  ctype == 0 ? 16 :
  ctype == 3 ? 16 :
  ctype == 4 ? 4 :
  ctype == 6 ? 4 :
  -1;

fn sctp_flags_ok(ctype:int, cflags:int) -> int =
  ctype == 1 ? (cflags == 0 ? 1 : 0) :
  ctype == 0 ? ((cflags & 248) == 0 ? 1 : 0) :
  ctype == 3 ? (cflags == 0 ? 1 : 0) :
  ctype == 4 ? (cflags == 0 ? 1 : 0) :
  ctype == 6 ? ((cflags & 254) == 0 ? 1 : 0) :
  0;

fn pad_check_iter(s:ints, i:int, start:int) -> ints =
  b(s, start + i) != 0 ?
  w(s, 4126, 1) :
  s;

fn sctp_chk_step2(s:ints, ctype:int, cflags:int, clen:int, padded_end:int) -> ints =
  let min_l = sctp_min_len(ctype) in
  let saw_init = r(s, 4124) in
  let count = r(s, 4123) in
  let expected_vtag = r(s, 4125) in
  r(s, 4126) != 0 ?
  w(w(s, 4096, 108), 4122, 1) :
  min_l < 0 ?
  w(w(s, 4096, 109), 4122, 1) :
  sctp_flags_ok(ctype, cflags) == 0 ?
  w(w(s, 4096, 110), 4122, 1) :
  clen < min_l ?
  w(w(s, 4096, 111), 4122, 1) :
  saw_init != 0 ?
  w(w(s, 4096, 112), 4122, 1) :
  (ctype == 1 && count != 0) ?
  w(w(s, 4096, 112), 4122, 1) :
  (ctype == 1 && r(s, 4099) != 0) ?
  w(w(s, 4096, 104), 4122, 1) :
  (ctype != 1 && r(s, 4099) != expected_vtag) ?
  w(w(s, 4096, 105), 4122, 1) :
  w(w(w(w(w(w(s, 4103, ctype), 4104, cflags), 4105, clen), 4121, padded_end), 4123, count + 1), 4124, ctype == 1 ? 1 : saw_init);

fn sctp_chunk_iter(s:ints, i:int, pkt_len:int) -> ints =
  r(s, 4122) != 0 ?
  s :
  let off = r(s, 4121) in
  off == pkt_len ?
  (r(s, 4123) == 0 ?
    w(w(s, 4096, 113), 4122, 1) :
    w(w(w(s, 4096, 0), 4102, r(s, 4123)), 4122, 1)) :
  off + 4 > pkt_len ?
  w(w(s, 4096, 106), 4122, 1) :
  let ctype = b(s, off) in
  let cflags = b(s, off + 1) in
  let clen = u16be(s, off + 2) in
  let pad = (4 - (clen & 3)) & 3 in
  let padded_end = off + clen + pad in
  clen < 4 ?
  w(w(s, 4096, 107), 4122, 1) :
  off + clen > pkt_len ?
  w(w(s, 4096, 106), 4122, 1) :
  padded_end > pkt_len ?
  w(w(s, 4096, 114), 4122, 1) :
  pad > 0 ?
  sctp_chk_step2(iterate(pad_check_iter, pad, w(s, 4126, 0), off + clen), ctype, cflags, clen, padded_end) :
  sctp_chk_step2(w(s, 4126, 0), ctype, cflags, clen, padded_end);

fn crc_matches(s:ints) -> int =
  let c = r(s, 4120) in
  (b(s, 8) == (c & 255) &&
   b(s, 9) == ((c >> 8) & 255) &&
   b(s, 10) == ((c >> 16) & 255) &&
   b(s, 11) == ((c >> 24) & 255)) ? 1 : 0;

fn sctp_save_sport(s:ints) -> ints = w(s, 4097, u16be(s, 0));
fn sctp_save_dport(s:ints) -> ints = w(s, 4098, u16be(s, 2));
fn sctp_save_vtag(s:ints) -> ints = w(s, 4099, (b(s, 4) << 24) | (b(s, 5) << 16) | (b(s, 6) << 8) | b(s, 7));
fn sctp_save_pcrc(s:ints) -> ints = w(s, 4100, b(s, 8) | (b(s, 9) << 8));
fn sctp_save_ccrc(s:ints) -> ints = w(s, 4101, r(s, 4120) & 65535);

fn sctp_after_crc_check(s:ints, pkt_len:int) -> ints =
  (r(s, 4097) == 0 || r(s, 4098) == 0) ?
  w(s, 4096, 102) :
  crc_matches(s) == 0 ?
  w(s, 4096, 103) :
  iterate(sctp_chunk_iter, pkt_len + 1,
    w(w(w(w(w(w(s, 4096, 0), 4106, pkt_len), 4121, 12), 4122, 0), 4123, 0), 4124, 0),
    pkt_len);

fn sctp_after_crc(s:ints, pkt_len:int, expected_vtag:int) -> ints =
  sctp_after_crc_check(
    sctp_save_ccrc(sctp_save_pcrc(sctp_save_vtag(sctp_save_dport(sctp_save_sport(s))))),
    pkt_len);

fn sctp_validate(s:ints, pkt_len:int, expected_vtag:int) -> ints =
  (pkt_len < 12 || pkt_len > 1024) ?
  w(s, 4096, 101) :
  sctp_after_crc(w(crc32c_sctp_compute(s, pkt_len), 4125, expected_vtag), pkt_len, expected_vtag);

// RFC 6347 DTLS 1.2/1.3 Record Framing + RFC 6479 64-bit Anti-Replay (4x16-bit words)
fn dtls_reset_iter(s:ints, i:int) -> ints =
  w(s, 3072 + i, 0);

fn dtls_reset(s:ints) -> ints =
  iterate(dtls_reset_iter, 64, w(w(s, 4116, 0), 4117, 0));

fn dtls_ct_ok(ct:int) -> int =
  (ct == 20 || ct == 21 || ct == 22 || ct == 23) ? 1 : 0;

fn dtls_ver_ok(ver:int) -> int =
  (ver == 65277 || ver == 65279) ? 1 : 0;

fn seq_cmp(a_hi:int, a_lo:int, b_hi:int, b_lo:int) -> int =
  a_hi > b_hi ? 1 :
  a_hi < b_hi ? -1 :
  a_lo > b_lo ? 1 :
  a_lo < b_lo ? -1 :
  0;

fn seq_diff_clamped(a_hi:int, a_lo:int, b_hi:int, b_lo:int) -> int =
  a_hi == b_hi ?
  ((a_lo - b_lo) >= 64 ? 64 : (a_lo - b_lo)) :
  a_hi == b_hi + 1 ?
  (((16777216 - b_lo) + a_lo) >= 64 ? 64 : ((16777216 - b_lo) + a_lo)) :
  64;

fn win4_test(s:ints, base:int, delta:int) -> int =
  (delta < 0 || delta >= 64) ? 0 :
  delta < 16 ? ((r(s, base + 3) >> delta) & 1) :
  delta < 32 ? ((r(s, base + 4) >> (delta - 16)) & 1) :
  delta < 48 ? ((r(s, base + 5) >> (delta - 32)) & 1) :
  ((r(s, base + 6) >> (delta - 48)) & 1);

fn win4_set(s:ints, base:int, delta:int) -> ints =
  delta < 16 ? w(s, base + 3, r(s, base + 3) | (1 << delta)) :
  delta < 32 ? w(s, base + 4, r(s, base + 4) | (1 << (delta - 16))) :
  delta < 48 ? w(s, base + 5, r(s, base + 5) | (1 << (delta - 32))) :
  w(s, base + 6, r(s, base + 6) | (1 << (delta - 48)));

fn win_shl_iter(s:ints, i:int) -> ints =
  let w0 = r(s, 4128) in
  let w1 = r(s, 4129) in
  let w2 = r(s, 4130) in
  let w3 = r(s, 4131) in
  let nw0 = (w0 << 1) & 65535 in
  let nw1 = ((w1 << 1) | ((w0 >> 15) & 1)) & 65535 in
  let nw2 = ((w2 << 1) | ((w1 >> 15) & 1)) & 65535 in
  let nw3 = ((w3 << 1) | ((w2 >> 15) & 1)) & 65535 in
  w(w(w(w(s, 4128, nw0), 4129, nw1), 4130, nw2), 4131, nw3);

fn dtls_write_shifted(s:ints, base:int, epoch:int, seq_hi:int, seq_lo:int) -> ints =
  let nw0 = r(s, 4128) | 1 in
  let nw1 = r(s, 4129) in
  let nw2 = r(s, 4130) in
  let nw3 = r(s, 4131) in
  w(w(w(w(w(w(w(w(s,
    base + 1, seq_hi), base + 2, seq_lo),
    base + 3, nw0), base + 4, nw1), base + 5, nw2), base + 6, nw3),
    4116, epoch), 4096, 0);

fn dtls_replay_apply(s:ints, epoch:int, seq_hi:int, seq_lo:int) -> ints =
  let base = 3072 + epoch * 8 in
  let init = r(s, base) in
  init == 0 ?
  w(w(w(w(w(w(w(w(w(w(s,
    base, 1), base + 1, seq_hi), base + 2, seq_lo),
    base + 3, 1), base + 4, 0), base + 5, 0), base + 6, 0),
    4116, epoch), 4117, 1), 4096, 0) :
  let max_hi = r(s, base + 1) in
  let max_lo = r(s, base + 2) in
  let cmp = seq_cmp(seq_hi, seq_lo, max_hi, max_lo) in
  cmp > 0 ?
  (let diff = seq_diff_clamped(seq_hi, seq_lo, max_hi, max_lo) in
   diff >= 64 ?
   w(w(w(w(w(w(w(w(s, base + 1, seq_hi), base + 2, seq_lo),
     base + 3, 1), base + 4, 0), base + 5, 0), base + 6, 0),
     4116, epoch), 4096, 0) :
   dtls_write_shifted(
     iterate(win_shl_iter, diff,
       w(w(w(w(s, 4128, r(s, base + 3)), 4129, r(s, base + 4)), 4130, r(s, base + 5)), 4131, r(s, base + 6))),
     base, epoch, seq_hi, seq_lo)) :
  (let diff = seq_diff_clamped(max_hi, max_lo, seq_hi, seq_lo) in
   diff >= 64 ?
   w(s, 4096, 208) :
   win4_test(s, base, diff) != 0 ?
   w(s, 4096, 207) :
   w(win4_set(s, base, diff), 4096, 0));

fn dtls_validate(s:ints, rec_len:int, check_trunc:int) -> ints =
  (rec_len < 13 || rec_len > 1024) ?
  w(s, 4096, 201) :
  let ct = b(s, 1024) in
  let ver = u16be(s, 1025) in
  let epoch = u16be(s, 1027) in
  let seq_hi = u24be(s, 1029) in
  let seq_lo = u24be(s, 1032) in
  let frag_len = u16be(s, 1035) in
  let cur_ep = r(s, 4116) in
  let cur_init = r(s, 4117) in
  dtls_ct_ok(ct) == 0 ?
  w(s, 4096, 202) :
  dtls_ver_ok(ver) == 0 ?
  w(s, 4096, 203) :
  epoch >= 8 ?
  w(s, 4096, 204) :
  frag_len > 16640 ?
  w(s, 4096, 205) :
  (check_trunc != 0 && 13 + frag_len > rec_len) ?
  w(s, 4096, 209) :
  (cur_init != 0 && epoch < cur_ep) ?
  w(s, 4096, 206) :
  dtls_replay_apply(
    w(w(w(w(w(w(s, 4110, ct), 4111, ver), 4112, epoch), 4113, seq_hi), 4114, seq_lo), 4115, frag_len),
    epoch, seq_hi, seq_lo);

// Test Vector Loaders
fn ld_crc_123(s:ints) -> ints =
  w(w8(s,0,49,50,51,52,53,54,55,56),8,57);
fn ld_crc_str(s:ints) -> ints =
  w(w(w(w4(w8(s,0,115,99,116,112,45,99,97,115),8,116,97,103,110),12,111),13,108),14,105);
fn ld_sctp_init_ok(s:ints) -> ints =
  w8(w8(w8(w8(s,0,19,136,23,112,0,0,0,0),8,138,216,175,209,1,0,0,20),16,170,187,204,221,0,1,0,0),24,0,10,0,10,0,0,0,1);
fn ld_sctp_data_4(s:ints) -> ints =
  w8(w8(w8(w8(s,0,19,136,23,112,18,52,86,120),8,115,84,173,255,0,3,0,20),16,0,0,0,1,0,0,0,0),24,0,0,0,0,65,66,67,68);
fn ld_sctp_data_1(s:ints) -> ints =
  w8(w8(w8(w8(s,0,19,136,23,112,18,52,86,120),8,207,95,0,120,0,3,0,17),16,0,0,0,2,0,0,0,1),24,0,0,0,0,88,0,0,0);
fn ld_sctp_data_2(s:ints) -> ints =
  w8(w8(w8(w8(s,0,19,136,23,112,18,52,86,120),8,138,94,135,155,0,3,0,18),16,0,0,0,3,0,0,0,2),24,0,0,0,0,88,89,0,0);
fn ld_sctp_data_3(s:ints) -> ints =
  w8(w8(w8(w8(s,0,19,136,23,112,18,52,86,120),8,117,57,224,216,0,3,0,19),16,0,0,0,4,0,0,0,3),24,0,0,0,0,88,89,90,0);
fn ld_sctp_sack_ok(s:ints) -> ints =
  w4(w8(w8(w8(s,0,19,136,23,112,18,52,86,120),8,63,120,136,149,3,0,0,16),16,0,0,0,1,0,1,0,0),24,0,0,0,0);
fn ld_sctp_hb_ok(s:ints) -> ints =
  w4(w8(w8(s,0,19,136,23,112,18,52,86,120),8,135,96,70,187,4,0,0,8),16,0,1,0,4);
fn ld_sctp_abort_0(s:ints) -> ints =
  w8(w8(s,0,19,136,23,112,18,52,86,120),8,43,148,218,147,6,0,0,4);
fn ld_sctp_abort_1(s:ints) -> ints =
  w8(w8(s,0,19,136,23,112,18,52,86,120),8,85,6,155,54,6,1,0,4);
fn ld_sctp_multi(s:ints) -> ints =
  w8(w8(w8(w8(w8(w8(w8(s,0,19,136,23,112,18,52,86,120),8,139,92,87,62,3,0,0,16),16,0,0,0,1,0,1,0,0),24,0,0,0,0,0,3,0,20),32,0,0,0,1,0,0,0,0),40,0,0,0,0,65,66,67,68),48,4,0,0,8,0,1,0,4);
fn ld_sctp_trunc11(s:ints) -> ints =
  w(w(w(w8(s,0,19,136,23,112,18,52,86,120),8,0),9,0),10,0);
fn ld_sctp_zsrc(s:ints) -> ints =
  w8(w8(s,0,0,0,23,112,18,52,86,120),8,223,5,68,142,6,0,0,4);
fn ld_sctp_zdst(s:ints) -> ints =
  w8(w8(s,0,19,136,0,0,18,52,86,120),8,148,227,111,97,6,0,0,4);
fn ld_sctp_badcrc_p(s:ints) -> ints =
  w8(w8(w8(w8(s,0,19,136,23,112,18,52,86,120),8,115,84,173,255,0,3,0,20),16,0,0,0,1,0,0,0,0),24,0,0,0,0,65,66,67,69);
fn ld_sctp_badcrc_c(s:ints) -> ints =
  w8(w8(w8(w8(s,0,19,136,23,112,18,52,86,120),8,114,84,173,255,0,3,0,20),16,0,0,0,1,0,0,0,0),24,0,0,0,0,65,66,67,68);
fn ld_sctp_init_vtag(s:ints) -> ints =
  w8(w8(w8(w8(s,0,19,136,23,112,18,52,86,120),8,232,99,242,109,1,0,0,20),16,170,187,204,221,0,1,0,0),24,0,10,0,10,0,0,0,1);
fn ld_sctp_data_vtag(s:ints) -> ints =
  w8(w8(w8(w8(s,0,19,136,23,112,1,2,3,4),8,0,227,184,147,0,3,0,20),16,0,0,0,1,0,0,0,0),24,0,0,0,0,65,66,67,68);
fn ld_sctp_hdronly(s:ints) -> ints =
  w4(w8(s,0,19,136,23,112,18,52,86,120),8,251,160,139,65);
fn ld_sctp_zlen(s:ints) -> ints =
  w8(w8(s,0,19,136,23,112,18,52,86,120),8,52,3,64,84,6,0,0,0);
fn ld_sctp_short3(s:ints) -> ints =
  w8(w8(s,0,19,136,23,112,18,52,86,120),8,192,240,16,71,6,0,0,3);
fn ld_sctp_trunc_chk(s:ints) -> ints =
  w4(w8(w8(s,0,19,136,23,112,18,52,86,120),8,21,44,74,158,0,3,0,32),16,0,0,0,0);
fn ld_sctp_badpad(s:ints) -> ints =
  w8(w8(w8(w8(s,0,19,136,23,112,18,52,86,120),8,181,3,155,231,0,3,0,17),16,0,0,0,2,0,0,0,1),24,0,0,0,0,88,255,255,255);
fn ld_sctp_unktype(s:ints) -> ints =
  w8(w8(s,0,19,136,23,112,18,52,86,120),8,36,167,60,45,127,0,0,4);
fn ld_sctp_badflags(s:ints) -> ints =
  w8(w8(w8(w8(s,0,19,136,23,112,18,52,86,120),8,15,47,201,212,1,1,0,20),16,170,187,204,221,0,1,0,0),24,0,10,0,10,0,0,0,1);
fn ld_sctp_short_data(s:ints) -> ints =
  w8(w8(w8(s,0,19,136,23,112,18,52,86,120),8,18,83,61,91,0,3,0,12),16,49,50,51,52,53,54,55,56);
fn ld_sctp_short_sack(s:ints) -> ints =
  w8(w8(w8(s,0,19,136,23,112,18,52,86,120),8,240,65,209,180,3,0,0,12),16,49,50,51,52,53,54,55,56);
fn ld_sctp_init_trail(s:ints) -> ints =
  w4(w8(w8(w8(w8(w8(w8(s,0,19,136,23,112,0,0,0,0),8,254,223,87,34,1,0,0,20),16,170,187,204,221,0,1,0,0),24,0,10,0,10,0,0,0,1),32,0,3,0,20,0,0,0,1),40,0,0,0,0,0,0,0,0),48,65,66,67,68);
fn ld_dtls_12_hs_0_1(s:ints) -> ints =
  w(w(w(w4(w8(w8(s,1024,22,254,253,0,0,0,0,0),1032,0,0,1,0,10,1,1,1),1040,1,1,1,1),1044,1),1045,1),1046,1);
fn ld_dtls_13_ad_0_2(s:ints) -> ints =
  w(w8(w8(s,1024,23,254,255,0,0,0,0,0),1032,0,0,2,0,4,84,69,83),1040,84);
fn ld_dtls_0_5(s:ints) -> ints =
  w(w(w(w4(w8(s,1024,23,254,253,0,0,0,0,0),1032,0,0,5,0),1036,2),1037,79),1038,75);
fn ld_dtls_0_3(s:ints) -> ints =
  w(w(w(w4(w8(s,1024,23,254,253,0,0,0,0,0),1032,0,0,3,0),1036,2),1037,79),1038,75);
fn ld_dtls_0_64(s:ints) -> ints =
  w(w(w(w4(w8(s,1024,23,254,253,0,0,0,0,0),1032,0,0,64,0),1036,2),1037,79),1038,75);
fn ld_dtls_maxfrag(s:ints) -> ints =
  w(w4(w8(s,1024,23,254,253,0,0,0,0,0),1032,0,0,65,65),1036,0);
fn ld_dtls_ep1_0(s:ints) -> ints =
  w(w8(w8(s,1024,23,254,253,0,1,0,0,0),1032,0,0,0,0,4,78,69,87),1040,49);
fn ld_dtls_trunc12(s:ints) -> ints =
  w4(w8(s,1024,22,254,253,0,0,0,0,0),1032,0,0,1,0);
fn ld_dtls_badct(s:ints) -> ints =
  w(w(w(w4(w8(s,1024,24,254,253,0,1,0,0,0),1032,0,0,3,0),1036,2),1037,88),1038,88);
fn ld_dtls_badver(s:ints) -> ints =
  w(w(w(w4(w8(s,1024,22,3,3,0,1,0,0,0),1032,0,0,4,0),1036,2),1037,88),1038,88);
fn ld_dtls_overfrag(s:ints) -> ints =
  w(w4(w8(s,1024,23,254,253,0,1,0,0,0),1032,0,0,5,65),1036,1);
fn ld_dtls_ep_down(s:ints) -> ints =
  w(w(w(w4(w8(s,1024,23,254,253,0,0,0,0,0),1032,0,0,70,0),1036,2),1037,88),1038,88);
fn ld_dtls_ep1_100(s:ints) -> ints =
  w(w(w(w4(w8(s,1024,23,254,253,0,1,0,0,0),1032,0,0,100,0),1036,2),1037,79),1038,75);
fn ld_dtls_ep1_36(s:ints) -> ints =
  w(w(w(w4(w8(s,1024,23,254,253,0,1,0,0,0),1032,0,0,36,0),1036,2),1037,88),1038,88);


// Check Recording Helpers
fn rec(s:ints, idx:int, ok:int) -> ints =
  w(w(w(s, 7943 + idx, ok), 7937, r(s, 7937) + ok), 7939, ok == 0 ? idx : r(s, 7939));

fn chk_err(s:ints, idx:int, want:int) -> ints =
  rec(s, idx, r(s, 4096) == want ? 1 : 0);

fn chk_crc(s:ints, idx:int, want:int) -> ints =
  rec(s, idx, r(s, 4120) == want ? 1 : 0);

fn run_crc_checks(s:ints) -> ints =
  chk_crc(crc32c_buf_compute(ld_crc_str(
  chk_crc(crc32c_buf_compute(
  chk_crc(crc32c_buf_compute(ld_crc_123(crc32c_init(s)), 0, 9), 1, -486108541),
    0, 0), 2, 0)), 0, 15), 3, -1956901417);

fn run_sctp_pos(s:ints) -> ints =
  chk_err(sctp_validate(ld_sctp_multi(
  chk_err(sctp_validate(ld_sctp_abort_1(
  chk_err(sctp_validate(ld_sctp_abort_0(
  chk_err(sctp_validate(ld_sctp_hb_ok(
  chk_err(sctp_validate(ld_sctp_sack_ok(
  chk_err(sctp_validate(ld_sctp_data_3(
  chk_err(sctp_validate(ld_sctp_data_2(
  chk_err(sctp_validate(ld_sctp_data_1(
  chk_err(sctp_validate(ld_sctp_data_4(
  chk_err(sctp_validate(ld_sctp_init_ok(s), 32, 305419896), 4, 0)),
    32, 305419896), 5, 0)),
    32, 305419896), 6, 0)),
    32, 305419896), 7, 0)),
    32, 305419896), 8, 0)),
    28, 305419896), 9, 0)),
    20, 305419896), 10, 0)),
    16, 305419896), 11, 0)),
    16, 305419896), 12, 0)),
    56, 305419896), 13, 0);

fn run_sctp_neg_a(s:ints) -> ints =
  chk_err(sctp_validate(ld_sctp_hdronly(
  chk_err(sctp_validate(ld_sctp_data_vtag(
  chk_err(sctp_validate(ld_sctp_init_vtag(
  chk_err(sctp_validate(ld_sctp_badcrc_c(
  chk_err(sctp_validate(ld_sctp_badcrc_p(
  chk_err(sctp_validate(ld_sctp_zdst(
  chk_err(sctp_validate(ld_sctp_zsrc(
  chk_err(sctp_validate(
  chk_err(sctp_validate(ld_sctp_trunc11(s), 11, 305419896), 14, 101),
    0, 305419896), 15, 101)),
    16, 305419896), 16, 102)),
    16, 305419896), 17, 102)),
    32, 305419896), 18, 103)),
    32, 305419896), 19, 103)),
    32, 305419896), 20, 104)),
    32, 305419896), 21, 105)),
    12, 305419896), 22, 113);

fn run_sctp_neg_b(s:ints) -> ints =
  chk_err(sctp_validate(ld_sctp_init_trail(
  chk_err(sctp_validate(ld_sctp_short_sack(
  chk_err(sctp_validate(ld_sctp_short_data(
  chk_err(sctp_validate(ld_sctp_badflags(
  chk_err(sctp_validate(ld_sctp_unktype(
  chk_err(sctp_validate(ld_sctp_badpad(
  chk_err(sctp_validate(ld_sctp_trunc_chk(
  chk_err(sctp_validate(ld_sctp_short3(
  chk_err(sctp_validate(ld_sctp_zlen(s), 16, 305419896), 23, 107)),
    16, 305419896), 24, 107)),
    20, 305419896), 25, 106)),
    32, 305419896), 26, 108)),
    16, 305419896), 27, 109)),
    32, 305419896), 28, 110)),
    24, 305419896), 29, 111)),
    24, 305419896), 30, 111)),
    52, 305419896), 31, 112);

fn run_dtls_pos(s:ints) -> ints =
  chk_err(dtls_validate(ld_dtls_ep1_0(
  chk_err(dtls_validate(ld_dtls_maxfrag(
  chk_err(dtls_validate(ld_dtls_0_64(
  chk_err(dtls_validate(ld_dtls_0_3(
  chk_err(dtls_validate(ld_dtls_0_5(
  chk_err(dtls_validate(ld_dtls_13_ad_0_2(
  chk_err(dtls_validate(ld_dtls_12_hs_0_1(dtls_reset(s)), 23, 1), 32, 0)),
    17, 1), 33, 0)),
    15, 1), 34, 0)),
    15, 1), 35, 0)),
    15, 1), 36, 0)),
    13, 0), 37, 0)),
    17, 1), 38, 0);

fn run_dtls_neg(s:ints) -> ints =
  chk_err(dtls_validate(ld_dtls_ep1_36(
  chk_err(dtls_validate(ld_dtls_ep1_100(
  chk_err(dtls_validate(ld_dtls_ep1_0(
  chk_err(dtls_validate(ld_dtls_ep_down(
  chk_err(dtls_validate(ld_dtls_overfrag(
  chk_err(dtls_validate(ld_dtls_badver(
  chk_err(dtls_validate(ld_dtls_badct(
  chk_err(dtls_validate(ld_dtls_trunc12(s), 12, 1), 39, 201)),
    15, 1), 40, 202)),
    15, 1), 41, 203)),
    13, 0), 42, 205)),
    15, 1), 43, 206)),
    17, 1), 44, 207)),
    15, 1), 45, 0)),
    15, 1), 46, 208);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let ok = passed == 46 ? 1 : 0 in
  w(w(w(w(w(w(w(s,
    7936, ok),
    7938, 46),
    7940, ok),
    7941, ok),
    7942, ok),
    7943, 1396921412),
    4096, ok == 1 ? 0 : r(s, 7939));

fn main(s:ints) -> ints =
  finalize(run_dtls_neg(run_dtls_pos(run_sctp_neg_b(run_sctp_neg_a(run_sctp_pos(run_crc_checks(w(w(s, 7937, 0), 7939, 0))))))));
