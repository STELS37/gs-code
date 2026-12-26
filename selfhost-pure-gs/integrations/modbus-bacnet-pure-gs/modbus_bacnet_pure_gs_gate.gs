// Pure-GS Zero-Libc Modbus TCP/RTU & BACnet/IP Security Verifier Gate
// Subsystem: selfhost-pure-gs/integrations/modbus-bacnet-pure-gs/modbus_bacnet_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
//
// Single-region ABI (s: 4096 i32 words, 16384 bytes LE; stdin prefixed with u64 length 4096):
//   s[2048]       : magic 1296187970 ("MBBN")
//   s[2049]       : op
//                     1  = modbus_tcp_verify (frame=s[2064..], frame_len=s[2050])
//                     2  = modbus_rtu_verify (frame=s[2064..], frame_len=s[2050])
//                     3  = bacnet_ip_verify  (frame=s[2064..], frame_len=s[2050])
//                     4  = crc16_modbus      (frame=s[2064..], frame_len=s[2050])
//                     99 = selftest          (44 internal positive/negative checks)
//   s[2050]       : frame_len
//   s[2064..2575] : frame bytes (0..255 each)
//   s[4000]       : selftest passed
//   s[4001]       : selftest total
//   s[4002]       : scratch err_code
//   s[4003]       : scratch crc16 / out_val
//   s[4010..4012] : CRC16 loop scratch (crc, off, len)
//   s[4080]       : ok (1=PASS, 0=FAIL)
//   s[4081]       : err_code (0=OK, non-zero error)
//   s[4082]       : out_val (CRC16 or FC/BVLC func)
//   s[4083]       : selftest_passed
//   s[4084]       : selftest_total

fn mb_magic() -> int = 1296187970;

fn mb_u8_ok(b:int) -> int =
  (b >= 0 && b <= 255) ? 1 : 0;

fn mb_be16(s:ints, off:int) -> int =
  ints_get(s, off, 0) * 256 + ints_get(s, off + 1, 0);

fn mb_le16(s:ints, off:int) -> int =
  ints_get(s, off, 0) + ints_get(s, off + 1, 0) * 256;

fn mb_set_err(s:ints, err:int) -> ints =
  ints_set(s, 4002, err);

fn mb_finish(s:ints, ok:int, err:int, outv:int, pass_n:int, tot_n:int) -> ints =
  let s1 = ints_set(s, 4080, ok) in
  let s2 = ints_set(s1, 4081, err) in
  let s3 = ints_set(s2, 4082, outv) in
  let s4 = ints_set(s3, 4083, pass_n) in
  ints_set(s4, 4084, tot_n);

fn mb_chk_bytes_step(s:ints, i:int, off:int) -> ints =
  let cur = ints_get(s, 4002, 0) in
  let b = ints_get(s, off + i, -1) in
  cur != 0 ? s : (mb_u8_ok(b) == 1 ? s : ints_set(s, 4002, 2));

fn mb_chk_bytes_w(s:ints, off:int, len:int) -> ints =
  let s1 = ints_set(s, 4002, 0) in
  (len <= 0 || len > 512) ? ints_set(s1, 4002, 1) :
  iterate(mb_chk_bytes_step, len, s1, off);

fn mb_crc_bit_step(s:ints, i:int, d:int) -> ints =
  let c = ints_get(s, 4010, 65535) in
  let nc = u32_and(c, 1) == 1 ? u32_xor(u32_shr(c, 1), 40961) : u32_shr(c, 1) in
  ints_set(s, 4010, nc);

fn mb_crc_byte_step(s:ints, i:int, d:int) -> ints =
  let off = ints_get(s, 4011, 2064) in
  let b = ints_get(s, off + i, 0) in
  let c = u32_xor(ints_get(s, 4010, 65535), u32_and(b, 255)) in
  let s1 = ints_set(s, 4010, c) in
  iterate(mb_crc_bit_step, 8, s1, 0);

fn mb_crc16_w(s:ints, off:int, len:int) -> ints =
  let s1 = ints_set(s, 4010, 65535) in
  let s2 = ints_set(s1, 4011, off) in
  let s3 = ints_set(s2, 4012, len) in
  let s4 = iterate(mb_crc_byte_step, len, s3, 0) in
  let crc = u32_and(ints_get(s4, 4010, 0), 65535) in
  ints_set(s4, 4003, crc);

fn mb_fc_allowed(fc:int) -> int =
  (fc == 1 || fc == 2 || fc == 3 || fc == 4 || fc == 5 || fc == 6 || fc == 15 || fc == 16) ? 1 : 0;

fn mb_pdu_check(s:ints, pdu_off:int, pdu_len:int) -> int =
  pdu_len < 1 ? 15 :
  let fc = ints_get(s, pdu_off, 0) in
  mb_fc_allowed(fc) == 0 ? 14 :
  (fc == 1 || fc == 2) ?
    (pdu_len != 5 ? 15 :
     let addr = mb_be16(s, pdu_off + 1) in
     let qty = mb_be16(s, pdu_off + 3) in
     (qty < 1 || qty > 2000 || addr + qty > 65536) ? 16 : 0) :
  (fc == 3 || fc == 4) ?
    (pdu_len != 5 ? 15 :
     let addr = mb_be16(s, pdu_off + 1) in
     let qty = mb_be16(s, pdu_off + 3) in
     (qty < 1 || qty > 125 || addr + qty > 65536) ? 16 : 0) :
  fc == 5 ?
    (pdu_len != 5 ? 15 :
     let val = mb_be16(s, pdu_off + 3) in
     (val != 0 && val != 65280) ? 17 : 0) :
  fc == 6 ?
    (pdu_len != 5 ? 15 : 0) :
  fc == 15 ?
    (pdu_len < 7 ? 15 :
     let addr = mb_be16(s, pdu_off + 1) in
     let qty = mb_be16(s, pdu_off + 3) in
     let bc = ints_get(s, pdu_off + 5, 0) in
     let exp_bc = (qty + 7) / 8 in
     (qty < 1 || qty > 1968 || addr + qty > 65536) ? 16 :
     (bc != exp_bc || pdu_len != 6 + bc) ? 18 : 0) :
  fc == 16 ?
    (pdu_len < 8 ? 15 :
     let addr = mb_be16(s, pdu_off + 1) in
     let qty = mb_be16(s, pdu_off + 3) in
     let bc = ints_get(s, pdu_off + 5, 0) in
     let exp_bc = qty * 2 in
     (qty < 1 || qty > 123 || addr + qty > 65536) ? 16 :
     (bc != exp_bc || pdu_len != 6 + bc) ? 18 : 0) :
  14;

fn mb_tcp_verify_inner(s:ints, off:int, len:int) -> ints =
  len < 8 ? mb_set_err(s, 1) :
  len > 260 ? mb_set_err(s, 1) :
  let proto = mb_be16(s, off + 2) in
  let mbap_len = mb_be16(s, off + 4) in
  let unit = ints_get(s, off + 6, 255) in
  proto != 0 ? mb_set_err(s, 10) :
  (mbap_len < 2 || mbap_len > 254) ? mb_set_err(s, 11) :
  len != 6 + mbap_len ? mb_set_err(s, 12) :
  (unit < 0 || unit > 247) ? mb_set_err(s, 13) :
  mb_set_err(s, mb_pdu_check(s, off + 7, mbap_len - 1));

fn mb_tcp_verify_w(s:ints, off:int, len:int) -> ints =
  let s1 = mb_chk_bytes_w(s, off, len) in
  let b_err = ints_get(s1, 4002, 0) in
  b_err != 0 ? s1 : mb_tcp_verify_inner(s1, off, len);

fn mb_rtu_verify_inner(s:ints, off:int, len:int) -> ints =
  len < 4 ? mb_set_err(s, 1) :
  len > 256 ? mb_set_err(s, 1) :
  let s1 = mb_crc16_w(s, off, len - 2) in
  let calc_crc = ints_get(s1, 4003, -1) in
  let frame_crc = mb_le16(s1, off + len - 2) in
  let unit = ints_get(s1, off, 255) in
  calc_crc != frame_crc ? mb_set_err(s1, 19) :
  (unit < 0 || unit > 247) ? mb_set_err(s1, 13) :
  mb_set_err(s1, mb_pdu_check(s1, off + 1, len - 3));

fn mb_rtu_verify_w(s:ints, off:int, len:int) -> ints =
  let s1 = mb_chk_bytes_w(s, off, len) in
  let b_err = ints_get(s1, 4002, 0) in
  b_err != 0 ? s1 : mb_rtu_verify_inner(s1, off, len);

fn bn_func_allowed(f:int) -> int =
  (f == 10 || f == 11 || f == 4 || f == 5) ? 1 : 0;

fn bn_npdu_check(s:ints, npdu_off:int, end_off:int) -> int =
  npdu_off + 2 > end_off ? 24 :
  let ver = ints_get(s, npdu_off, 0) in
  let ctrl = ints_get(s, npdu_off + 1, 0) in
  ver != 1 ? 23 :
  let has_d = u32_and(ctrl, 32) != 0 ? 1 : 0 in
  let has_s = u32_and(ctrl, 8) != 0 ? 1 : 0 in
  let pos0 = npdu_off + 2 in
  has_d == 1 ?
    (pos0 + 3 > end_off ? 24 :
     let dnet = mb_be16(s, pos0) in
     let dlen = ints_get(s, pos0 + 2, 0) in
     let pos1 = pos0 + 3 + dlen in
     (dnet == 0 || dlen > 6 || pos1 > end_off) ? 25 :
     has_s == 1 ?
       (pos1 + 3 > end_off ? 24 :
        let snet = mb_be16(s, pos1) in
        let slen = ints_get(s, pos1 + 2, 0) in
        let pos2 = pos1 + 3 + slen in
        (snet == 0 || snet == 65535 || slen < 1 || slen > 6 || pos2 + 1 > end_off) ? 25 :
        let hop = ints_get(s, pos2, 0) in
        (hop < 1 || hop > 255) ? 26 : 0) :
     (pos1 + 1 > end_off ? 24 :
      let hop = ints_get(s, pos1, 0) in
      (hop < 1 || hop > 255) ? 26 : 0)) :
  has_s == 1 ?
    (pos0 + 3 > end_off ? 24 :
     let snet = mb_be16(s, pos0) in
     let slen = ints_get(s, pos0 + 2, 0) in
     let pos1 = pos0 + 3 + slen in
     (snet == 0 || snet == 65535 || slen < 1 || slen > 6 || pos1 > end_off) ? 25 : 0) :
  0;

fn bn_verify_inner(s:ints, off:int, len:int) -> ints =
  len < 4 ? mb_set_err(s, 22) :
  len > 1498 ? mb_set_err(s, 22) :
  let btype = ints_get(s, off, 0) in
  let bfunc = ints_get(s, off + 1, 0) in
  let blen = mb_be16(s, off + 2) in
  btype != 129 ? mb_set_err(s, 20) :
  bn_func_allowed(bfunc) == 0 ? mb_set_err(s, 21) :
  (blen != len || blen < 4) ? mb_set_err(s, 22) :
  bfunc == 4 ?
    (len < 12 ? mb_set_err(s, 22) : mb_set_err(s, bn_npdu_check(s, off + 10, off + len))) :
  (len < 6 ? mb_set_err(s, 22) : mb_set_err(s, bn_npdu_check(s, off + 4, off + len)));

fn bn_verify_w(s:ints, off:int, len:int) -> ints =
  let s1 = mb_chk_bytes_w(s, off, len) in
  let b_err = ints_get(s1, 4002, 0) in
  b_err != 0 ? s1 : bn_verify_inner(s1, off, len);

// Selftest helpers
fn st_clr_step(s:ints, i:int, d:int) -> ints = ints_set(s, 2064 + i, 0);
fn st_clr(s:ints) -> ints = iterate(st_clr_step, 32, s, 0);

fn st_w(s:ints, idx:int, v:int) -> ints = ints_set(s, 2064 + idx, v);

fn st_inc_pass(s:ints) -> ints =
  let cur_p = ints_get(s, 4000, 0) in
  ints_set(s, 4000, cur_p + 1);

fn st_inc_tot(s:ints) -> ints =
  let cur_t = ints_get(s, 4001, 0) in
  ints_set(s, 4001, cur_t + 1);

fn st_chk(s:ints, exp_err:int) -> ints =
  let got = ints_get(s, 4002, -1) in
  let s1 = got == exp_err ? st_inc_pass(s) : s in
  st_inc_tot(s1);

fn st_chk_val(s:ints, exp_v:int) -> ints =
  let got = ints_get(s, 4003, -1) in
  let s1 = got == exp_v ? st_inc_pass(s) : s in
  st_inc_tot(s1);

fn st_append_crc(s:ints, plen:int) -> ints =
  let s1 = mb_crc16_w(s, 2064, plen) in
  let crc = ints_get(s1, 4003, 0) in
  let lo = u32_and(crc, 255) in
  let hi = u32_and(u32_shr(crc, 8), 255) in
  let s2 = ints_set(s1, 2064 + plen, lo) in
  ints_set(s2, 2064 + plen + 1, hi);

fn st_set_mbap(s:ints, tid_hi:int, tid_lo:int, pid_hi:int, pid_lo:int, l_hi:int, l_lo:int, uid:int) -> ints =
  let s1 = st_w(s, 0, tid_hi) in
  let s2 = st_w(s1, 1, tid_lo) in
  let s3 = st_w(s2, 2, pid_hi) in
  let s4 = st_w(s3, 3, pid_lo) in
  let s5 = st_w(s4, 4, l_hi) in
  let s6 = st_w(s5, 5, l_lo) in
  st_w(s6, 6, uid);

fn st_set_pdu5(s:ints, off:int, fc:int, a_hi:int, a_lo:int, q_hi:int, q_lo:int) -> ints =
  let s1 = st_w(s, off, fc) in
  let s2 = st_w(s1, off + 1, a_hi) in
  let s3 = st_w(s2, off + 2, a_lo) in
  let s4 = st_w(s3, off + 3, q_hi) in
  st_w(s4, off + 4, q_lo);

fn st_run_mb_tcp(s:ints) -> ints =
  let s1 = st_chk(mb_tcp_verify_w(st_set_pdu5(st_set_mbap(st_clr(s), 0, 1, 0, 0, 0, 6, 1), 7, 3, 0, 0, 0, 10), 2064, 12), 0) in
  let s2 = st_chk(mb_tcp_verify_w(st_set_pdu5(st_set_mbap(st_clr(s1), 0, 2, 0, 0, 0, 6, 247), 7, 1, 0, 0, 7, 208), 2064, 12), 0) in
  let s3 = st_chk(mb_tcp_verify_w(st_set_pdu5(st_set_mbap(st_clr(s2), 0, 3, 0, 0, 0, 6, 0), 7, 2, 0, 5, 0, 1), 2064, 12), 0) in
  let s4 = st_chk(mb_tcp_verify_w(st_set_pdu5(st_set_mbap(st_clr(s3), 0, 4, 0, 0, 0, 6, 1), 7, 4, 0, 0, 0, 125), 2064, 12), 0) in
  let s5 = st_chk(mb_tcp_verify_w(st_set_pdu5(st_set_mbap(st_clr(s4), 0, 5, 0, 0, 0, 6, 1), 7, 5, 0, 172, 255, 0), 2064, 12), 0) in
  let s6 = st_chk(mb_tcp_verify_w(st_set_pdu5(st_set_mbap(st_clr(s5), 0, 6, 0, 0, 0, 6, 1), 7, 5, 0, 172, 0, 0), 2064, 12), 0) in
  let s7 = st_chk(mb_tcp_verify_w(st_set_pdu5(st_set_mbap(st_clr(s6), 0, 7, 0, 0, 0, 6, 1), 7, 6, 0, 1, 0, 42), 2064, 12), 0) in
  let s8 = st_chk(mb_tcp_verify_w(st_w(st_w(st_w(st_set_pdu5(st_set_mbap(st_clr(s7), 0, 8, 0, 0, 0, 9, 1), 7, 15, 0, 19, 0, 9), 12, 2), 13, 205), 14, 1), 2064, 15), 0) in
  let s9 = st_chk(mb_tcp_verify_w(st_w(st_w(st_w(st_w(st_w(st_set_pdu5(st_set_mbap(st_clr(s8), 0, 9, 0, 0, 0, 11, 1), 7, 16, 0, 1, 0, 2), 12, 4), 13, 0), 14, 10), 15, 1), 16, 2), 2064, 17), 0) in
  let s10 = st_chk(mb_tcp_verify_w(st_set_pdu5(st_set_mbap(st_clr(s9), 0, 1, 0, 1, 0, 6, 1), 7, 3, 0, 0, 0, 10), 2064, 12), 10) in
  let s11 = st_chk(mb_tcp_verify_w(st_set_pdu5(st_set_mbap(st_clr(s10), 0, 1, 0, 0, 0, 1, 1), 7, 3, 0, 0, 0, 10), 2064, 12), 11) in
  let s12 = st_chk(mb_tcp_verify_w(st_set_pdu5(st_set_mbap(st_clr(s11), 0, 1, 0, 0, 0, 255, 1), 7, 3, 0, 0, 0, 10), 2064, 12), 11) in
  let s13 = st_chk(mb_tcp_verify_w(st_set_pdu5(st_set_mbap(st_clr(s12), 0, 1, 0, 0, 0, 7, 1), 7, 3, 0, 0, 0, 10), 2064, 12), 12) in
  let s14 = st_chk(mb_tcp_verify_w(st_set_pdu5(st_set_mbap(st_clr(s13), 0, 1, 0, 0, 0, 6, 248), 7, 3, 0, 0, 0, 10), 2064, 12), 13) in
  let s15 = st_chk(mb_tcp_verify_w(st_set_pdu5(st_set_mbap(st_clr(s14), 0, 1, 0, 0, 0, 6, 1), 7, 8, 0, 0, 0, 0), 2064, 12), 14) in
  let s16 = st_chk(mb_tcp_verify_w(st_set_pdu5(st_set_mbap(st_clr(s15), 0, 1, 0, 0, 0, 6, 1), 7, 17, 0, 0, 0, 0), 2064, 12), 14) in
  let s17 = st_chk(mb_tcp_verify_w(st_set_pdu5(st_set_mbap(st_clr(s16), 0, 1, 0, 0, 0, 6, 1), 7, 43, 0, 0, 0, 0), 2064, 12), 14) in
  let s18 = st_chk(mb_tcp_verify_w(st_set_pdu5(st_set_mbap(st_clr(s17), 0, 1, 0, 0, 0, 6, 1), 7, 3, 0, 0, 0, 126), 2064, 12), 16) in
  let s19 = st_chk(mb_tcp_verify_w(st_set_pdu5(st_set_mbap(st_clr(s18), 0, 1, 0, 0, 0, 6, 1), 7, 3, 0, 0, 0, 0), 2064, 12), 16) in
  let s20 = st_chk(mb_tcp_verify_w(st_set_pdu5(st_set_mbap(st_clr(s19), 0, 1, 0, 0, 0, 6, 1), 7, 3, 255, 250, 0, 10), 2064, 12), 16) in
  let s21 = st_chk(mb_tcp_verify_w(st_set_pdu5(st_set_mbap(st_clr(s20), 0, 1, 0, 0, 0, 6, 1), 7, 1, 0, 0, 7, 209), 2064, 12), 16) in
  let s22 = st_chk(mb_tcp_verify_w(st_set_pdu5(st_set_mbap(st_clr(s21), 0, 1, 0, 0, 0, 6, 1), 7, 5, 0, 1, 0, 1), 2064, 12), 17) in
  let s23 = st_chk(mb_tcp_verify_w(st_w(st_w(st_w(st_set_pdu5(st_set_mbap(st_clr(s22), 0, 1, 0, 0, 0, 9, 1), 7, 15, 0, 19, 0, 9), 12, 1), 13, 205), 14, 1), 2064, 15), 18) in
  let s24 = st_chk(mb_tcp_verify_w(st_w(st_w(st_w(st_w(st_w(st_set_pdu5(st_set_mbap(st_clr(s23), 0, 1, 0, 0, 0, 11, 1), 7, 16, 0, 1, 0, 2), 12, 2), 13, 0), 14, 10), 15, 1), 16, 2), 2064, 17), 18) in
  st_chk(mb_tcp_verify_w(st_set_mbap(st_clr(s24), 0, 1, 0, 0, 0, 6, 1), 2064, 7), 1);

fn st_run_mb_rtu(s:ints) -> ints =
  let s1 = st_chk_val(mb_crc16_w(st_set_pdu5(st_w(st_clr(s), 0, 1), 1, 3, 0, 0, 0, 10), 2064, 6), 52677) in
  let s2 = st_chk(mb_rtu_verify_w(st_w(st_w(st_set_pdu5(st_w(st_clr(s1), 0, 1), 1, 3, 0, 0, 0, 10), 6, 197), 7, 205), 2064, 8), 0) in
  let s3 = st_chk(mb_rtu_verify_w(st_append_crc(st_w(st_w(st_w(st_w(st_w(st_set_pdu5(st_w(st_clr(s2), 0, 10), 1, 16, 0, 1, 0, 2), 6, 4), 7, 0), 8, 10), 9, 1), 10, 2), 11), 2064, 13), 0) in
  let s4 = st_chk(mb_rtu_verify_w(st_w(st_w(st_set_pdu5(st_w(st_clr(s3), 0, 1), 1, 3, 0, 0, 0, 10), 6, 196), 7, 205), 2064, 8), 19) in
  let s5 = st_chk(mb_rtu_verify_w(st_append_crc(st_set_pdu5(st_w(st_clr(s4), 0, 250), 1, 3, 0, 0, 0, 10), 6), 2064, 8), 13) in
  let s6 = st_chk(mb_rtu_verify_w(st_append_crc(st_set_pdu5(st_w(st_clr(s5), 0, 1), 1, 8, 0, 0, 0, 0), 6), 2064, 8), 14) in
  st_chk(mb_rtu_verify_w(st_clr(s6), 2064, 3), 1);

fn st_run_bacnet(s:ints) -> ints =
  let s1 = st_chk(bn_verify_w(st_w(st_w(st_w(st_w(st_w(st_w(st_clr(s), 0, 129), 1, 10), 2, 0), 3, 6), 4, 1), 5, 0), 2064, 6), 0) in
  let s2 = st_chk(bn_verify_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_clr(s1), 0, 129), 1, 11), 2, 0), 3, 10), 4, 1), 5, 32), 6, 255), 7, 255), 8, 0), 9, 255), 2064, 10), 0) in
  let s3 = st_chk(bn_verify_w(st_w(st_w(st_w(st_w(st_w(st_w(st_clr(s2), 0, 129), 1, 4), 2, 0), 3, 12), 10, 1), 11, 0), 2064, 12), 0) in
  let s4 = st_chk(bn_verify_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_clr(s3), 0, 129), 1, 5), 2, 0), 3, 14), 4, 1), 5, 40), 6, 0), 7, 10), 8, 0), 9, 0), 10, 20), 11, 1), 12, 1), 13, 10), 2064, 14), 0) in
  let s5 = st_chk(bn_verify_w(st_w(st_w(st_w(st_w(st_w(st_w(st_clr(s4), 0, 130), 1, 10), 2, 0), 3, 6), 4, 1), 5, 0), 2064, 6), 20) in
  let s6 = st_chk(bn_verify_w(st_w(st_w(st_w(st_w(st_w(st_w(st_clr(s5), 0, 129), 1, 9), 2, 0), 3, 6), 4, 1), 5, 0), 2064, 6), 21) in
  let s7 = st_chk(bn_verify_w(st_w(st_w(st_w(st_w(st_w(st_w(st_clr(s6), 0, 129), 1, 10), 2, 0), 3, 7), 4, 1), 5, 0), 2064, 6), 22) in
  let s8 = st_chk(bn_verify_w(st_clr(s7), 2064, 3), 22) in
  let s9 = st_chk(bn_verify_w(st_w(st_w(st_w(st_w(st_w(st_w(st_clr(s8), 0, 129), 1, 10), 2, 0), 3, 6), 4, 2), 5, 0), 2064, 6), 23) in
  let s10 = st_chk(bn_verify_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_clr(s9), 0, 129), 1, 10), 2, 0), 3, 10), 4, 1), 5, 32), 6, 0), 7, 0), 8, 0), 9, 10), 2064, 10), 25) in
  let s11 = st_chk(bn_verify_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_clr(s10), 0, 129), 1, 10), 2, 0), 3, 10), 4, 1), 5, 32), 6, 255), 7, 255), 8, 0), 9, 0), 2064, 10), 26) in
  st_chk(bn_verify_w(st_w(st_w(st_w(st_w(st_w(st_w(st_clr(s11), 0, 129), 1, 10), 2, 0), 3, 6), 4, 1), 5, 32), 2064, 6), 24);

fn st_selftest(s:ints) -> ints =
  let s0 = ints_set(ints_set(s, 4000, 0), 4001, 0) in
  let s1 = st_run_mb_tcp(s0) in
  let s2 = st_run_mb_rtu(s1) in
  let s3 = st_run_bacnet(s2) in
  let pass_n = ints_get(s3, 4000, 0) in
  let tot_n = ints_get(s3, 4001, 0) in
  let ok = (pass_n == tot_n && tot_n == 44) ? 1 : 0 in
  mb_finish(s3, ok, ok == 1 ? 0 : 90, 0, pass_n, tot_n);

fn mb_finish_err(s:ints) -> ints =
  let err = ints_get(s, 4002, 99) in
  mb_finish(s, err == 0 ? 1 : 0, err, ints_get(s, 2064, 0), 0, 0);

fn mb_dispatch(s:ints, op:int) -> ints =
  let flen = ints_get(s, 2050, 0) in
  op == 99 ? st_selftest(s) :
  op == 1 ? mb_finish_err(mb_tcp_verify_w(s, 2064, flen)) :
  op == 2 ? mb_finish_err(mb_rtu_verify_w(s, 2064, flen)) :
  op == 3 ? mb_finish_err(bn_verify_w(s, 2064, flen)) :
  op == 4 ?
    let s1 = mb_chk_bytes_w(s, 2064, flen) in
    ints_get(s1, 4002, 0) != 0 ? mb_finish_err(s1) :
    let s2 = mb_crc16_w(s1, 2064, flen) in
    mb_finish(s2, 1, 0, ints_get(s2, 4003, 0), 0, 0) :
  mb_finish(s, 0, 99, 0, 0, 0);

fn modbus_bacnet_pure_gs_gate_main(s:ints) -> ints =
  ints_len(s) < 4096 ? s :
  ints_get(s, 2048, 0) != mb_magic() ? mb_finish(s, 0, 99, 0, 0, 0) :
  mb_dispatch(s, ints_get(s, 2049, 0));
