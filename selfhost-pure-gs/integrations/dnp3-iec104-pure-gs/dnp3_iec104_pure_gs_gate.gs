// Pure-GS Zero-Libc IEEE 1815 DNP3 & IEC 60870-5-104 SCADA Security Verifier Gate
// Subsystem: selfhost-pure-gs/integrations/dnp3-iec104-pure-gs/dnp3_iec104_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
//
// Single-region ABI (s: 4096 i32 words, 16384 bytes LE; stdin prefixed with u64 length 4096):
//   s[2048]       : magic 1145981251 ("DNIC")
//   s[2049]       : op
//                     1  = dnp3_verify   (frame=s[2064..], frame_len=s[2050])
//                     2  = iec104_verify (frame=s[2064..], frame_len=s[2050])
//                     3  = crc16_dnp3    (frame=s[2064..], frame_len=s[2050])
//                     99 = selftest      (44 internal positive/negative checks)
//   s[2050]       : frame_len
//   s[2064..2575] : frame bytes (0..255 each)
//   s[4000]       : selftest passed
//   s[4001]       : selftest total
//   s[4002]       : scratch err_code
//   s[4003]       : scratch crc16 / out_val
//   s[4010..4012] : CRC16 loop scratch (crc, off, len)
//   s[4013..4015] : DNP3 payload block scratch (base_off, full_blocks, rem_bytes)
//   s[4080]       : ok (1=PASS, 0=FAIL)
//   s[4081]       : err_code (0=OK, non-zero error)
//   s[4082]       : out_val (CRC16 or ctrl)
//   s[4083]       : selftest_passed
//   s[4084]       : selftest_total

fn di_magic() -> int = 1145981251;

fn di_u8_ok(b:int) -> int =
  (b >= 0 && b <= 255) ? 1 : 0;

fn di_le16(s:ints, off:int) -> int =
  ints_get(s, off, 0) + ints_get(s, off + 1, 0) * 256;

fn di_set_err(s:ints, err:int) -> ints =
  ints_set(s, 4002, err);

fn di_finish(s:ints, ok:int, err:int, outv:int, pass_n:int, tot_n:int) -> ints =
  let s1 = ints_set(s, 4080, ok) in
  let s2 = ints_set(s1, 4081, err) in
  let s3 = ints_set(s2, 4082, outv) in
  let s4 = ints_set(s3, 4083, pass_n) in
  ints_set(s4, 4084, tot_n);

fn di_chk_bytes_step(s:ints, i:int, off:int) -> ints =
  let cur = ints_get(s, 4002, 0) in
  let b = ints_get(s, off + i, -1) in
  cur != 0 ? s : (di_u8_ok(b) == 1 ? s : ints_set(s, 4002, 2));

fn di_chk_bytes_w(s:ints, off:int, len:int) -> ints =
  let s1 = ints_set(s, 4002, 0) in
  (len <= 0 || len > 512) ? ints_set(s1, 4002, 1) :
  iterate(di_chk_bytes_step, len, s1, off);

// CRC-16/DNP3: poly 0xA6BC (42684) reflected, init 0x0000, xorout 0xFFFF
fn dnp_crc_bit_step(s:ints, i:int, d:int) -> ints =
  let c = ints_get(s, 4010, 0) in
  let nc = u32_and(c, 1) == 1 ? u32_xor(u32_shr(c, 1), 42684) : u32_shr(c, 1) in
  ints_set(s, 4010, nc);

fn dnp_crc_byte_step(s:ints, i:int, d:int) -> ints =
  let off = ints_get(s, 4011, 2064) in
  let b = ints_get(s, off + i, 0) in
  let c = u32_xor(ints_get(s, 4010, 0), u32_and(b, 255)) in
  let s1 = ints_set(s, 4010, c) in
  iterate(dnp_crc_bit_step, 8, s1, 0);

fn dnp_crc16_w(s:ints, off:int, len:int) -> ints =
  let s1 = ints_set(s, 4010, 0) in
  let s2 = ints_set(s1, 4011, off) in
  let s3 = ints_set(s2, 4012, len) in
  let s4 = iterate(dnp_crc_byte_step, len, s3, 0) in
  let crc = u32_and(u32_xor(ints_get(s4, 4010, 0), 65535), 65535) in
  ints_set(s4, 4003, crc);

// Strict read-only IEEE 1815 DNP3 data-link control byte policy
// PRM=1: allow FC=0 (FCV=0), FC=2 (FCV=1), FC=3 (FCV=1), FC=4 (FCV=0), FC=9 (FCV=0)
// PRM=0: require RES(bit4)=0; allow FC=0 (ACK), FC=1 (NACK), FC=11 (LINK_STATUS), FC=15 (NOT_SUPPORTED)
fn dnp_ctrl_ok(ctrl:int) -> int =
  let prm = u32_and(ctrl, 64) != 0 ? 1 : 0 in
  let fcv = u32_and(ctrl, 16) != 0 ? 1 : 0 in
  let fc = u32_and(ctrl, 15) in
  prm == 1 ?
    ((fc == 0 && fcv == 0) ||
     (fc == 2 && fcv == 1) ||
     (fc == 3 && fcv == 1) ||
     (fc == 4 && fcv == 0) ||
     (fc == 9 && fcv == 0) ? 1 : 0) :
  (fcv != 0 ? 0 :
   (fc == 0 || fc == 1 || fc == 11 || fc == 15) ? 1 : 0);

fn dnp_blk_step(s:ints, b:int, d:int) -> ints =
  let cur_err = ints_get(s, 4002, 0) in
  cur_err != 0 ? s :
  let base_off = ints_get(s, 4013, 2064) in
  let full_b = ints_get(s, 4014, 0) in
  let rem_b = ints_get(s, 4015, 0) in
  let blen = b < full_b ? 16 : rem_b in
  let b_off = base_off + 10 + b * 18 in
  let s1 = dnp_crc16_w(s, b_off, blen) in
  let calc_crc = ints_get(s1, 4003, -1) in
  let wire_crc = di_le16(s1, b_off + blen) in
  calc_crc == wire_crc ? s1 : di_set_err(s1, 16);

fn dnp_verify_payload(s:ints, off:int, ulen:int) -> ints =
  ulen == 0 ? di_set_err(s, 0) :
  let full_b = ulen / 16 in
  let rem_b = ulen % 16 in
  let nblk = full_b + (rem_b > 0 ? 1 : 0) in
  let s1 = ints_set(s, 4013, off) in
  let s2 = ints_set(s1, 4014, full_b) in
  let s3 = ints_set(s2, 4015, rem_b) in
  let s4 = ints_set(s3, 4002, 0) in
  iterate(dnp_blk_step, nblk, s4, 0);

fn dnp_verify_hdr(s:ints, off:int, len:int) -> ints =
  len < 10 ? di_set_err(s, 12) :
  let s0 = ints_get(s, off, 0) in
  let s1b = ints_get(s, off + 1, 0) in
  (s0 != 5 || s1b != 100) ? di_set_err(s, 10) :
  let dlen = ints_get(s, off + 2, 0) in
  (dlen < 5 || dlen > 255) ? di_set_err(s, 11) :
  let ulen = dlen - 5 in
  let full_b = ulen / 16 in
  let rem_b = ulen % 16 in
  let exp_wire = 10 + full_b * 18 + (rem_b > 0 ? rem_b + 2 : 0) in
  len != exp_wire ? di_set_err(s, 12) :
  let ctrl = ints_get(s, off + 3, 0) in
  let src = di_le16(s, off + 6) in
  dnp_ctrl_ok(ctrl) == 0 ? di_set_err(s, 13) :
  src == 65535 ? di_set_err(s, 14) :
  let s1 = dnp_crc16_w(s, off, 8) in
  let calc_hcrc = ints_get(s1, 4003, -1) in
  let wire_hcrc = di_le16(s1, off + 8) in
  calc_hcrc != wire_hcrc ? di_set_err(s1, 15) :
  dnp_verify_payload(s1, off, ulen);

fn dnp_verify_w(s:ints, off:int, len:int) -> ints =
  let s1 = di_chk_bytes_w(s, off, len) in
  ints_get(s1, 4002, 0) != 0 ? s1 : dnp_verify_hdr(s1, off, len);

// IEC 60870-5-104 APCI verifier
fn iec_u_allowed(c0:int) -> int =
  (c0 == 7 || c0 == 11 || c0 == 19 || c0 == 35 || c0 == 67 || c0 == 131) ? 1 : 0;

fn iec_verify_inner(s:ints, off:int, len:int) -> ints =
  len < 6 ? di_set_err(s, 22) :
  len > 255 ? di_set_err(s, 22) :
  let start = ints_get(s, off, 0) in
  let alen = ints_get(s, off + 1, 0) in
  start != 104 ? di_set_err(s, 20) :
  (alen < 4 || alen > 253) ? di_set_err(s, 21) :
  len != 2 + alen ? di_set_err(s, 22) :
  let c0 = ints_get(s, off + 2, 0) in
  let c1 = ints_get(s, off + 3, 0) in
  let c2 = ints_get(s, off + 4, 0) in
  let c3 = ints_get(s, off + 5, 0) in
  let kind = u32_and(c0, 3) in
  u32_and(c0, 1) == 0 ?
    (u32_and(c2, 1) != 0 ? di_set_err(s, 23) : di_set_err(s, 0)) :
  kind == 1 ?
    ((alen != 4 || c0 != 1 || c1 != 0 || u32_and(c2, 1) != 0) ? di_set_err(s, 24) : di_set_err(s, 0)) :
  kind == 3 ?
    ((alen != 4 || c1 != 0 || c2 != 0 || c3 != 0 || iec_u_allowed(c0) == 0) ? di_set_err(s, 25) : di_set_err(s, 0)) :
  di_set_err(s, 24);

fn iec_verify_w(s:ints, off:int, len:int) -> ints =
  let s1 = di_chk_bytes_w(s, off, len) in
  ints_get(s1, 4002, 0) != 0 ? s1 : iec_verify_inner(s1, off, len);

// Selftest helpers
fn st_clr_step(s:ints, i:int, d:int) -> ints = ints_set(s, 2064 + i, 0);
fn st_clr(s:ints) -> ints = iterate(st_clr_step, 48, s, 0);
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

fn st_put_dnp_crc(s:ints, start_idx:int, data_len:int) -> ints =
  let s1 = dnp_crc16_w(s, 2064 + start_idx, data_len) in
  let crc = ints_get(s1, 4003, 0) in
  let s2 = ints_set(s1, 2064 + start_idx + data_len, u32_and(crc, 255)) in
  ints_set(s2, 2064 + start_idx + data_len + 1, u32_and(u32_shr(crc, 8), 255));

fn st_dnp_hdr(s:ints, dlen:int, ctrl:int, dst_lo:int, dst_hi:int, src_lo:int, src_hi:int) -> ints =
  let s1 = st_w(s, 0, 5) in
  let s2 = st_w(s1, 1, 100) in
  let s3 = st_w(s2, 2, dlen) in
  let s4 = st_w(s3, 3, ctrl) in
  let s5 = st_w(s4, 4, dst_lo) in
  let s6 = st_w(s5, 5, dst_hi) in
  let s7 = st_w(s6, 6, src_lo) in
  let s8 = st_w(s7, 7, src_hi) in
  st_put_dnp_crc(s8, 0, 8);

fn st_iec(s:ints, alen:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  let s1 = st_w(s, 0, 104) in
  let s2 = st_w(s1, 1, alen) in
  let s3 = st_w(s2, 2, c0) in
  let s4 = st_w(s3, 3, c1) in
  let s5 = st_w(s4, 4, c2) in
  st_w(s5, 5, c3);

fn st_run_dnp3(s:ints) -> ints =
  let s1 = st_chk_val(dnp_crc16_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_w(st_clr(s), 0, 49), 1, 50), 2, 51), 3, 52), 4, 53), 5, 54), 6, 55), 7, 56), 8, 57), 2064, 9), 60034) in
  let s2 = st_chk(dnp_verify_w(st_dnp_hdr(st_clr(s1), 5, 192, 1, 0, 4, 0), 2064, 10), 0) in
  let s3 = st_chk(dnp_verify_w(st_dnp_hdr(st_clr(s2), 5, 201, 1, 0, 4, 0), 2064, 10), 0) in
  let s4 = st_chk(dnp_verify_w(st_dnp_hdr(st_clr(s3), 5, 242, 1, 0, 4, 0), 2064, 10), 0) in
  let s5 = st_chk(dnp_verify_w(st_dnp_hdr(st_clr(s4), 5, 0, 4, 0, 1, 0), 2064, 10), 0) in
  let s6 = st_chk(dnp_verify_w(st_dnp_hdr(st_clr(s5), 5, 1, 4, 0, 1, 0), 2064, 10), 0) in
  let s7 = st_chk(dnp_verify_w(st_dnp_hdr(st_clr(s6), 5, 11, 4, 0, 1, 0), 2064, 10), 0) in
  let s8 = st_chk(dnp_verify_w(st_dnp_hdr(st_clr(s7), 5, 15, 4, 0, 1, 0), 2064, 10), 0) in
  let s9 = st_chk(dnp_verify_w(st_put_dnp_crc(st_w(st_w(st_w(st_w(st_w(st_dnp_hdr(st_clr(s8), 10, 196, 1, 0, 4, 0), 10, 192), 11, 192), 12, 1), 13, 60), 14, 2), 10, 5), 2064, 17), 0) in
  let s10 = st_chk(dnp_verify_w(st_put_dnp_crc(st_put_dnp_crc(st_dnp_hdr(st_clr(s9), 23, 211, 1, 0, 4, 0), 10, 16), 28, 2), 2064, 32), 0) in
  let s11 = st_chk(dnp_verify_w(st_w(st_dnp_hdr(st_clr(s10), 5, 192, 1, 0, 4, 0), 1, 101), 2064, 10), 10) in
  let s12 = st_chk(dnp_verify_w(st_dnp_hdr(st_clr(s11), 4, 192, 1, 0, 4, 0), 2064, 10), 11) in
  let s13 = st_chk(dnp_verify_w(st_dnp_hdr(st_clr(s12), 5, 192, 1, 0, 4, 0), 2064, 9), 12) in
  let s14 = st_chk(dnp_verify_w(st_dnp_hdr(st_clr(s13), 10, 196, 1, 0, 4, 0), 2064, 10), 12) in
  let s15 = st_chk(dnp_verify_w(st_dnp_hdr(st_clr(s14), 5, 193, 1, 0, 4, 0), 2064, 10), 13) in
  let s16 = st_chk(dnp_verify_w(st_dnp_hdr(st_clr(s15), 5, 200, 1, 0, 4, 0), 2064, 10), 13) in
  let s17 = st_chk(dnp_verify_w(st_dnp_hdr(st_clr(s16), 5, 208, 1, 0, 4, 0), 2064, 10), 13) in
  let s18 = st_chk(dnp_verify_w(st_dnp_hdr(st_clr(s17), 5, 194, 1, 0, 4, 0), 2064, 10), 13) in
  let s19 = st_chk(dnp_verify_w(st_dnp_hdr(st_clr(s18), 5, 16, 4, 0, 1, 0), 2064, 10), 13) in
  let s20 = st_chk(dnp_verify_w(st_dnp_hdr(st_clr(s19), 5, 2, 4, 0, 1, 0), 2064, 10), 13) in
  let s21 = st_chk(dnp_verify_w(st_dnp_hdr(st_clr(s20), 5, 192, 1, 0, 255, 255), 2064, 10), 14) in
  let s22 = st_chk(dnp_verify_w(st_w(st_dnp_hdr(st_clr(s21), 5, 192, 1, 0, 4, 0), 8, 0), 2064, 10), 15) in
  let s23 = st_chk(dnp_verify_w(st_w(st_put_dnp_crc(st_dnp_hdr(st_clr(s22), 10, 196, 1, 0, 4, 0), 10, 5), 16, 123), 2064, 17), 16) in
  st_chk(dnp_verify_w(st_w(st_put_dnp_crc(st_put_dnp_crc(st_dnp_hdr(st_clr(s23), 23, 211, 1, 0, 4, 0), 10, 16), 28, 2), 31, 99), 2064, 32), 16);

fn st_run_iec104(s:ints) -> ints =
  let s1 = st_chk(iec_verify_w(st_iec(st_clr(s), 4, 7, 0, 0, 0), 2064, 6), 0) in
  let s2 = st_chk(iec_verify_w(st_iec(st_clr(s1), 4, 11, 0, 0, 0), 2064, 6), 0) in
  let s3 = st_chk(iec_verify_w(st_iec(st_clr(s2), 4, 19, 0, 0, 0), 2064, 6), 0) in
  let s4 = st_chk(iec_verify_w(st_iec(st_clr(s3), 4, 35, 0, 0, 0), 2064, 6), 0) in
  let s5 = st_chk(iec_verify_w(st_iec(st_clr(s4), 4, 67, 0, 0, 0), 2064, 6), 0) in
  let s6 = st_chk(iec_verify_w(st_iec(st_clr(s5), 4, 131, 0, 0, 0), 2064, 6), 0) in
  let s7 = st_chk(iec_verify_w(st_iec(st_clr(s6), 4, 1, 0, 4, 0), 2064, 6), 0) in
  let s8 = st_chk(iec_verify_w(st_iec(st_clr(s7), 4, 0, 0, 0, 0), 2064, 6), 0) in
  let s9 = st_chk(iec_verify_w(st_iec(st_clr(s8), 10, 2, 0, 4, 0), 2064, 12), 0) in
  let s10 = st_chk(iec_verify_w(st_iec(st_clr(s9), 4, 254, 255, 254, 255), 2064, 6), 0) in
  let s11 = st_chk(iec_verify_w(st_w(st_iec(st_clr(s10), 4, 7, 0, 0, 0), 0, 105), 2064, 6), 20) in
  let s12 = st_chk(iec_verify_w(st_iec(st_clr(s11), 3, 7, 0, 0, 0), 2064, 6), 21) in
  let s13 = st_chk(iec_verify_w(st_iec(st_clr(s12), 254, 7, 0, 0, 0), 2064, 6), 21) in
  let s14 = st_chk(iec_verify_w(st_iec(st_clr(s13), 6, 0, 0, 0, 0), 2064, 6), 22) in
  let s15 = st_chk(iec_verify_w(st_iec(st_clr(s14), 4, 7, 0, 0, 0), 2064, 5), 22) in
  let s16 = st_chk(iec_verify_w(st_iec(st_clr(s15), 4, 0, 0, 1, 0), 2064, 6), 23) in
  let s17 = st_chk(iec_verify_w(st_iec(st_clr(s16), 5, 1, 0, 0, 0), 2064, 7), 24) in
  let s18 = st_chk(iec_verify_w(st_iec(st_clr(s17), 4, 5, 0, 0, 0), 2064, 6), 24) in
  let s19 = st_chk(iec_verify_w(st_iec(st_clr(s18), 4, 3, 0, 0, 0), 2064, 6), 25) in
  st_chk(iec_verify_w(st_iec(st_clr(s19), 4, 7, 1, 0, 0), 2064, 6), 25);

fn st_selftest(s:ints) -> ints =
  let s0 = ints_set(ints_set(s, 4000, 0), 4001, 0) in
  let s1 = st_run_dnp3(s0) in
  let s2 = st_run_iec104(s1) in
  let pass_n = ints_get(s2, 4000, 0) in
  let tot_n = ints_get(s2, 4001, 0) in
  let ok = (pass_n == tot_n && tot_n == 44) ? 1 : 0 in
  di_finish(s2, ok, ok == 1 ? 0 : 90, 0, pass_n, tot_n);

fn di_finish_err(s:ints) -> ints =
  let err = ints_get(s, 4002, 99) in
  di_finish(s, err == 0 ? 1 : 0, err, ints_get(s, 2064, 0), 0, 0);

fn di_dispatch(s:ints, op:int) -> ints =
  let flen = ints_get(s, 2050, 0) in
  op == 99 ? st_selftest(s) :
  op == 1 ? di_finish_err(dnp_verify_w(s, 2064, flen)) :
  op == 2 ? di_finish_err(iec_verify_w(s, 2064, flen)) :
  op == 3 ?
    let s1 = di_chk_bytes_w(s, 2064, flen) in
    ints_get(s1, 4002, 0) != 0 ? di_finish_err(s1) :
    let s2 = dnp_crc16_w(s1, 2064, flen) in
    di_finish(s2, 1, 0, ints_get(s2, 4003, 0), 0, 0) :
  di_finish(s, 0, 99, 0, 0, 0);

fn dnp3_iec104_pure_gs_gate_main(s:ints) -> ints =
  ints_len(s) < 4096 ? s :
  ints_get(s, 2048, 0) != di_magic() ? di_finish(s, 0, 99, 0, 0, 0) :
  di_dispatch(s, ints_get(s, 2049, 0));
