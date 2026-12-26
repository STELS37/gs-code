// Standalone Pure-GS Zero-Libc RFC 2661 L2TPv2 & RFC 1661 PPP/LCP Guard
// Subsystem: selfhost-pure-gs/integrations/l2tp-ppp-pure-gs/l2tp_ppp_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Zero edits to std/.
// Strict single-use linear s:ints passing and pure iterate(...) loops (zero recursion)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn fill_step(s:ints, i:int, off:int, base:int, step:int) -> ints =
  w(s, off + i, (base + i * step) & 255);
fn fill_seq(s:ints, off:int, n:int, base:int, step:int) -> ints =
  iterate(fill_step, n, s, off, base, step);

fn write_be16(s:ints, o:int, v:int) -> ints =
  w(w(s, o, (v >> 8) & 255), o + 1, v & 255);
fn read_be16(s:ints, o:int) -> int =
  ((r(s, o) & 255) << 8) | (r(s, o + 1) & 255);

fn write_be32(s:ints, o:int, v:int) -> ints =
  put4(s, o, (v >> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255);
fn read_be32(s:ints, o:int) -> int =
  ((r(s, o) & 255) << 24) | ((r(s, o + 1) & 255) << 16) | ((r(s, o + 2) & 255) << 8) | (r(s, o + 3) & 255);

fn set_res(s:ints, ok:int, err:int, aux:int, out_len:int) -> ints =
  put4(s, 4096, ok, err, aux, out_len);

fn __l_rec_write(s:ints, idx:int, ok:int, passed:int, total:int, prev_fail:int, g1:int, g2:int, g3:int) -> ints =
  w(w(w(w(w(w(w(s, 7944 + (idx - 1), ok), 7937, passed + ok), 7938, total + 1),
    7939, (ok == 0 && prev_fail == 0) ? idx : prev_fail),
    7940, (idx <= 16 && ok == 0) ? 0 : g1),
    7941, (idx > 16 && idx <= 28 && ok == 0) ? 0 : g2),
    7942, (idx > 28 && ok == 0) ? 0 : g3);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec_write(s, idx, ok, r(s, 7937), r(s, 7938), r(s, 7939), r(s, 7940), r(s, 7941), r(s, 7942));

fn rec_res(s:ints, idx:int, exp_ok:int) -> ints =
  rec(s, idx, r(s, 4096) == exp_ok ? 1 : 0);

// Loop slots:
// 4200: cur_off
// 4201: end_off
// 4202: ok_flag (1=running, 0=err, 2=done)
// 4203: err_code
// 4204: count
// 4205: strict_flag
// 4206: hdr_end

fn __l_fail(s:ints, err:int) -> ints = w(w(s, 4202, 0), 4203, err);

// === L2TPv2 AVP table (vendor_id == 0) ===
fn known_l2tp_avp(vendor:int, attr:int) -> int =
  vendor != 0 ? 0 :
    ((attr == 0 || attr == 2 || attr == 7 || attr == 8 || attr == 9 || attr == 10 || attr == 14 || attr == 15) ? 1 : 0);

fn __l_avp_check(s:ints, o:int, end_off:int) -> ints =
  o == end_off ? w(s, 4202, 2) :
    ((o + 6) > end_off ? __l_fail(s, 21) :
      (let flen = read_be16(s, o) in
       let m_bit = (flen & 32768) != 0 ? 1 : 0 in
       let h_bit = (flen & 16384) != 0 ? 1 : 0 in
       let rsv = flen & 15360 in
       let alen = flen & 1023 in
       let vendor = read_be16(s, o + 2) in
       let attr = read_be16(s, o + 4) in
       rsv != 0 ? __l_fail(s, 22) :
         ((alen < 6 || alen > (end_off - o)) ? __l_fail(s, 23) :
           ((h_bit == 1 && alen < 8) ? __l_fail(s, 24) :
             ((m_bit == 1 && known_l2tp_avp(vendor, attr) == 0) ? __l_fail(s, 25) :
               w(w(s, 4200, o + alen), 4204, r(s, 4204) + 1))))));

fn avp_step(s:ints, _i:int) -> ints =
  r(s, 4202) != 1 ? s : __l_avp_check(s, r(s, 4200), r(s, 4201));

fn __l_l2tp_ctrl_fin(s:ints) -> ints =
  (r(s, 4202) == 2 && r(s, 4204) >= 1) ? set_res(s, 1, 0, r(s, 4204), r(s, 4201)) :
    (r(s, 4202) == 0 ? set_res(s, 0, r(s, 4203), r(s, 4200), 0) :
      set_res(s, 0, 26, r(s, 4204), 0));

// === L2TPv2 RFC 2661 header + payload parser ===
fn __l_l2tp_after_hdr(s:ints, off:int, len:int, t_bit:int, l_bit:int, o_bit:int, hdr_len:int, tid:int, sid:int) -> ints =
  let end_off = off + len in
  (hdr_len > len) ? set_res(s, 0, 14, hdr_len, 0) :
    ((l_bit == 1 && read_be16(s, off + 2) != len) ? set_res(s, 0, 15, read_be16(s, off + 2), 0) :
      (t_bit == 1 ?
        ((sid != 0 && tid == 0) ? set_res(s, 0, 16, sid, 0) :
          __l_l2tp_ctrl_fin(iterate(avp_step, 16, put4(w(s, 4204, 0), 4200, off + hdr_len, end_off, 1, 0)))) :
        ((tid == 0 || sid == 0) ? set_res(s, 0, 17, tid, 0) :
          (o_bit == 1 ?
            (read_be16(s, off + hdr_len - 2) > (len - hdr_len) ? set_res(s, 0, 18, read_be16(s, off + hdr_len - 2), 0) :
              set_res(s, 1, 0, 0, len)) :
            set_res(s, 1, 0, 0, len)))));

fn parse_l2tp(s:ints, off:int, len:int) -> ints =
  len < 6 ? set_res(s, 0, 11, len, 0) :
    (let w0 = read_be16(s, off) in
     let t_bit = (w0 & 32768) != 0 ? 1 : 0 in
     let l_bit = (w0 & 16384) != 0 ? 1 : 0 in
     let s_bit = (w0 & 2048) != 0 ? 1 : 0 in
     let o_bit = (w0 & 512) != 0 ? 1 : 0 in
     let p_bit = (w0 & 256) != 0 ? 1 : 0 in
     let rsv = w0 & 13552 in
     let ver = w0 & 15 in
     let hdr_len = 6 + (l_bit == 1 ? 2 : 0) + (s_bit == 1 ? 4 : 0) + (o_bit == 1 ? 2 : 0) in
     let tid_off = off + 2 + (l_bit == 1 ? 2 : 0) in
     ver != 2 ? set_res(s, 0, 11, ver, 0) :
       (rsv != 0 ? set_res(s, 0, 12, rsv, 0) :
         ((t_bit == 1 && (l_bit != 1 || s_bit != 1 || o_bit != 0 || p_bit != 0)) ? set_res(s, 0, 13, w0, 0) :
           (len < (tid_off - off + 4) ? set_res(s, 0, 14, len, 0) :
             __l_l2tp_after_hdr(s, off, len, t_bit, l_bit, o_bit, hdr_len, read_be16(s, tid_off), read_be16(s, tid_off + 2))))));

// === PPP RFC 1661 & LCP Configure-Request parser ===
fn valid_ppp_proto(p:int) -> int =
  ((p & 1) == 1 && (((p >> 8) & 1) == 0)) ? 1 : 0;

fn __l_lcp_opt_auth(s:ints, o:int, olen:int, strict:int) -> ints =
  olen < 4 ? __l_fail(s, 35) :
    (let ap = read_be16(s, o + 2) in
     ap == 49187 ? // 0xC023 PAP
       ((strict == 1 || olen != 4) ? __l_fail(s, 36) : s) :
       (ap == 49699 ? // 0xC223 CHAP
         ((olen < 5 || r(s, o + 4) == 0) ? __l_fail(s, 37) : s) :
         (ap == 49703 ? // 0xC227 EAP
           (olen != 4 ? __l_fail(s, 37) : s) :
           __l_fail(s, 37))));

fn __l_lcp_opt_check(s:ints, o:int, end_off:int, strict:int) -> ints =
  o == end_off ? w(s, 4202, 2) :
    ((o + 2) > end_off ? __l_fail(s, 33) :
      (let otype = r(s, o) & 255 in
       let olen = r(s, o + 1) & 255 in
       (olen < 2 || olen > (end_off - o)) ? __l_fail(s, 33) :
         (let s1 =
            otype == 1 ? // MRU
              ((olen != 4 || read_be16(s, o + 2) < 68 || read_be16(s, o + 2) > 1500) ? __l_fail(s, 34) : s) :
            (otype == 3 ? // Auth-Protocol
              __l_lcp_opt_auth(s, o, olen, strict) :
            (otype == 5 ? // Magic-Number
              ((olen != 6 || read_be32(s, o + 2) == 0) ? __l_fail(s, 38) : s) : s)) in
          r(s1, 4202) == 0 ? s1 :
            w(w(s1, 4200, o + olen), 4204, r(s1, 4204) + 1))));

fn lcp_opt_step(s:ints, _i:int) -> ints =
  r(s, 4202) != 1 ? s : __l_lcp_opt_check(s, r(s, 4200), r(s, 4201), r(s, 4205));

fn __l_lcp_fin(s:ints) -> ints =
  (r(s, 4202) == 2 && r(s, 4204) >= 1) ? set_res(s, 1, 0, r(s, 4204), r(s, 4201)) :
    (r(s, 4202) == 0 ? set_res(s, 0, r(s, 4203), r(s, 4200), 0) :
      set_res(s, 0, 39, r(s, 4204), 0));

fn __l_ppp_after_proto(s:ints, p_off:int, end_off:int, proto:int, strict:int) -> ints =
  valid_ppp_proto(proto) == 0 ? set_res(s, 0, 31, proto, 0) :
    (proto == 49185 ? // 0xC021 LCP
      ((p_off + 4) > end_off ? set_res(s, 0, 32, proto, 0) :
        (r(s, p_off) != 1 ? set_res(s, 0, 32, r(s, p_off), 0) :
          (read_be16(s, p_off + 2) != (end_off - p_off) ? set_res(s, 0, 32, read_be16(s, p_off + 2), 0) :
            __l_lcp_fin(iterate(lcp_opt_step, 16, w(put4(w(s, 4204, 0), 4200, p_off + 4, end_off, 1, 0), 4205, strict)))))) :
      set_res(s, 1, 0, proto, end_off));

fn parse_ppp(s:ints, off:int, len:int, strict:int) -> ints =
  len < 2 ? set_res(s, 0, 30, len, 0) :
    ((r(s, off) == 255 && r(s, off + 1) == 3) ?
      (len < 4 ? set_res(s, 0, 30, len, 0) :
        __l_ppp_after_proto(s, off + 4, off + len, read_be16(s, off + 2), strict)) :
      __l_ppp_after_proto(s, off + 2, off + len, read_be16(s, off), strict));

// === Fixture builders ===
fn build_l2tp_ctrl(s:ints, o:int, w0:int, decl_len:int, tid:int, sid:int) -> ints =
  write_be16(write_be16(write_be16(write_be16(write_be16(write_be16(s, o, w0), o + 2, decl_len), o + 4, tid), o + 6, sid), o + 8, 1), o + 10, 0);

fn build_avp(s:ints, o:int, flen:int, vendor:int, attr:int, val:int) -> ints =
  write_be16(write_be16(write_be16(write_be16(s, o, flen), o + 2, vendor), o + 4, attr), o + 6, val);

fn build_l2tp_data(s:ints, o:int, w0:int, decl_len:int, tid:int, sid:int) -> ints =
  let l_bit = (w0 & 16384) != 0 ? 1 : 0 in
  let o_bit = (w0 & 512) != 0 ? 1 : 0 in
  let s0 = write_be16(s, o, w0) in
  let s1 = l_bit == 1 ? write_be16(s0, o + 2, decl_len) : s0 in
  let t = o + 2 + (l_bit == 1 ? 2 : 0) in
  let s2 = write_be16(write_be16(s1, t, tid), t + 2, sid) in
  o_bit == 1 ? write_be16(s2, t + 4, 2) : s2;

fn build_lcp_hdr(s:ints, o:int, proto:int, code:int, id:int, lcp_len:int) -> ints =
  write_be16(w(w(write_be16(w(w(s, o, 255), o + 1, 3), o + 2, proto), o + 4, code), o + 5, id), o + 6, lcp_len);

fn build_lcp_mru(s:ints, o:int, mru:int) -> ints =
  write_be16(w(w(s, o, 1), o + 1, 4), o + 2, mru);

fn build_lcp_auth(s:ints, o:int, olen:int, ap:int, alg:int) -> ints =
  olen == 5 ? w(write_be16(w(w(s, o, 3), o + 1, 5), o + 2, ap), o + 4, alg) :
    write_be16(w(w(s, o, 3), o + 1, olen), o + 2, ap);

fn build_lcp_magic(s:ints, o:int, val:int) -> ints =
  write_be32(w(w(s, o, 5), o + 1, 6), o + 2, val);

// === Group 1: L2TPv2 header & control/data framing (checks 1..16) ===
fn run_g1_a(s:ints) -> ints =
  // 1: Valid L2TPv2 control (T=1,L=1,S=1,ver=2 -> 0xC802) + 1 AVP (12 + 8 = 20)
  let s1 = rec_res(parse_l2tp(build_avp(build_l2tp_ctrl(s, 256, 51202, 20, 0, 0), 268, 32776, 0, 0, 1), 256, 20), 1, 1) in
  // 2: Valid L2TPv2 control + 2 AVPs (12 + 8 + 8 = 28)
  let s2 = rec_res(parse_l2tp(build_avp(build_avp(build_l2tp_ctrl(s1, 256, 51202, 28, 10, 0), 268, 32776, 0, 0, 2), 276, 32776, 0, 9, 100), 256, 28), 2, 1) in
  // 3: Valid L2TPv2 data (T=0,L=0,ver=2 -> 0x0002), 6B hdr + 4B payload = 10
  let s3 = rec_res(parse_l2tp(fill_seq(build_l2tp_data(s2, 256, 2, 0, 10, 20), 262, 4, 1, 1), 256, 10), 3, 1) in
  // 4: Valid L2TPv2 data with L=1 (0x4002), 8B hdr + 4B payload = 12
  let s4 = rec_res(parse_l2tp(fill_seq(build_l2tp_data(s3, 256, 16386, 12, 10, 20), 264, 4, 1, 1), 256, 12), 4, 1) in
  // 5: Valid L2TPv2 data with O=1 (0x0202), 8B hdr + 2B offset + 4B payload = 14
  let s5 = rec_res(parse_l2tp(fill_seq(build_l2tp_data(s4, 256, 514, 0, 10, 20), 264, 6, 1, 1), 256, 14), 5, 1) in
  // 6: Reject wrong version (ver=3 -> 0xC803)
  let s6 = rec_res(parse_l2tp(build_avp(build_l2tp_ctrl(s5, 256, 51203, 20, 0, 0), 268, 32776, 0, 0, 1), 256, 20), 6, 0) in
  // 7: Reject reserved bits set (0xD802)
  let s7 = rec_res(parse_l2tp(build_avp(build_l2tp_ctrl(s6, 256, 55298, 20, 0, 0), 268, 32776, 0, 0, 1), 256, 20), 7, 0) in
  // 8: Reject control with L=0 (0x8802)
  rec_res(parse_l2tp(build_avp(build_l2tp_ctrl(s7, 256, 34818, 20, 0, 0), 268, 32776, 0, 0, 1), 256, 20), 8, 0);

fn run_g1_b(s:ints) -> ints =
  // 9: Reject control with S=0 (0xC002)
  let s1 = rec_res(parse_l2tp(build_avp(build_l2tp_ctrl(s, 256, 49154, 20, 0, 0), 268, 32776, 0, 0, 1), 256, 20), 9, 0) in
  // 10: Reject control with O=1 (0xCA02)
  let s2 = rec_res(parse_l2tp(build_avp(build_l2tp_ctrl(s1, 256, 51714, 20, 0, 0), 268, 32776, 0, 0, 1), 256, 20), 10, 0) in
  // 11: Reject control with P=1 (0xC902)
  let s3 = rec_res(parse_l2tp(build_avp(build_l2tp_ctrl(s2, 256, 51458, 20, 0, 0), 268, 32776, 0, 0, 1), 256, 20), 11, 0) in
  // 12: Reject declared length mismatch (hdr=24, buf=20)
  let s4 = rec_res(parse_l2tp(build_avp(build_l2tp_ctrl(s3, 256, 51202, 24, 0, 0), 268, 32776, 0, 0, 1), 256, 20), 12, 0) in
  // 13: Reject truncated header (len=5)
  let s5 = rec_res(parse_l2tp(build_l2tp_data(s4, 256, 2, 0, 1, 1), 256, 5), 13, 0) in
  // 14: Reject control with tid=0 and sid!=0
  let s6 = rec_res(parse_l2tp(build_avp(build_l2tp_ctrl(s5, 256, 51202, 20, 0, 5), 268, 32776, 0, 0, 1), 256, 20), 14, 0) in
  // 15: Reject data with sid=0
  let s7 = rec_res(parse_l2tp(build_l2tp_data(s6, 256, 2, 0, 10, 0), 256, 10), 15, 0) in
  // 16: Reject data with offset_size > payload (offset=2, payload=1)
  rec_res(parse_l2tp(build_l2tp_data(s7, 256, 514, 0, 10, 20), 256, 9), 16, 0);

// === Group 2: L2TPv2 AVP TLV framing & M=1 guard (checks 17..28) ===
fn run_g2_a(s:ints) -> ints =
  // 17: Valid optional unknown AVP (M=0, vendor=0, attr=99 -> 0x0008)
  let s1 = rec_res(parse_l2tp(build_avp(build_l2tp_ctrl(s, 256, 51202, 20, 1, 0), 268, 8, 0, 99, 7), 256, 20), 17, 1) in
  // 18: Reject unknown mandatory AVP (M=1, vendor=0, attr=99 -> 0x8008)
  let s2 = rec_res(parse_l2tp(build_avp(build_l2tp_ctrl(s1, 256, 51202, 20, 1, 0), 268, 32776, 0, 99, 7), 256, 20), 18, 0) in
  // 19: Reject unknown vendor mandatory AVP (M=1, vendor=9, attr=0 -> 0x8008)
  let s3 = rec_res(parse_l2tp(build_avp(build_l2tp_ctrl(s2, 256, 51202, 20, 1, 0), 268, 32776, 9, 0, 1), 256, 20), 19, 0) in
  // 20: Reject zero-length AVP (len=0 -> 0x8000)
  let s4 = rec_res(parse_l2tp(build_avp(build_l2tp_ctrl(s3, 256, 51202, 20, 1, 0), 268, 32768, 0, 0, 1), 256, 20), 20, 0) in
  // 21: Reject AVP len < 6 (len=5 -> 0x8005)
  let s5 = rec_res(parse_l2tp(build_avp(build_l2tp_ctrl(s4, 256, 51202, 20, 1, 0), 268, 32773, 0, 0, 1), 256, 20), 21, 0) in
  // 22: Reject AVP len > remaining (len=12 in 8B remaining -> 0x800C)
  rec_res(parse_l2tp(build_avp(build_l2tp_ctrl(s5, 256, 51202, 20, 1, 0), 268, 32780, 0, 0, 1), 256, 20), 22, 0);

fn run_g2_b(s:ints) -> ints =
  // 23: Reject AVP reserved bits set (0x8408)
  let s1 = rec_res(parse_l2tp(build_avp(build_l2tp_ctrl(s, 256, 51202, 20, 1, 0), 268, 33800, 0, 0, 1), 256, 20), 23, 0) in
  // 24: Reject Hidden AVP (H=1) with len < 8 (len=6 -> 0xC006)
  let s2 = rec_res(parse_l2tp(build_avp(build_l2tp_ctrl(s1, 256, 51202, 18, 1, 0), 268, 49158, 0, 0, 1), 256, 18), 24, 0) in
  // 25: Valid Hidden AVP (H=1, len=8 -> 0xC008)
  let s3 = rec_res(parse_l2tp(build_avp(build_l2tp_ctrl(s2, 256, 51202, 20, 1, 0), 268, 49160, 0, 0, 1), 256, 20), 25, 1) in
  // 26: Reject control message with 0 AVPs (12B only)
  let s4 = rec_res(parse_l2tp(build_l2tp_ctrl(s3, 256, 51202, 12, 1, 0), 256, 12), 26, 0) in
  // 27: Reject trailing 3 bytes after valid AVP
  let s5 = rec_res(parse_l2tp(build_avp(build_l2tp_ctrl(s4, 256, 51202, 23, 1, 0), 268, 32776, 0, 0, 1), 256, 23), 27, 0) in
  // 28: Valid known AVP pair (Assigned Tunnel ID=9, Receive Window=10)
  rec_res(parse_l2tp(build_avp(build_avp(build_l2tp_ctrl(s5, 256, 51202, 28, 1, 0), 268, 32776, 0, 9, 42), 276, 32776, 0, 10, 4), 256, 28), 28, 1);

// === Group 3: PPP RFC 1661 & LCP auth downgrade guard (checks 29..42) ===
fn run_g3_a(s:ints) -> ints =
  // 29: Valid PPP IPv4 (0xFF 0x03 0x0021 + payload)
  let s1 = rec_res(parse_ppp(fill_seq(write_be16(w(w(s, 256, 255), 257, 3), 258, 33), 260, 8, 1, 1), 256, 12, 1), 29, 1) in
  // 30: Valid PPP LCP Configure-Request (strict=1): MRU=1492 + Auth=CHAP(5) + Magic
  let s2 = rec_res(parse_ppp(build_lcp_magic(build_lcp_auth(build_lcp_mru(build_lcp_hdr(s1, 256, 49185, 1, 1, 19), 264, 1492), 268, 5, 49699, 5), 273, 305419896), 256, 23, 1), 30, 1) in
  // 31: Valid PPP LCP Configure-Request (strict=1): MRU=1500 + Auth=EAP
  let s3 = rec_res(parse_ppp(build_lcp_auth(build_lcp_mru(build_lcp_hdr(s2, 256, 49185, 1, 2, 12), 264, 1500), 268, 4, 49703, 0), 256, 16, 1), 31, 1) in
  // 32: Allow PAP (0xC023) in non-strict mode (strict=0)
  let s4 = rec_res(parse_ppp(build_lcp_auth(build_lcp_hdr(s3, 256, 49185, 1, 3, 8), 264, 4, 49187, 0), 256, 12, 0), 32, 1) in
  // 33: Reject PAP (0xC023) downgrade in strict mode (strict=1)
  let s5 = rec_res(parse_ppp(build_lcp_auth(build_lcp_hdr(s4, 256, 49185, 1, 3, 8), 264, 4, 49187, 0), 256, 12, 1), 33, 0) in
  // 34: Reject invalid PPP protocol parity (0x0020)
  let s6 = rec_res(parse_ppp(write_be16(w(w(s5, 256, 255), 257, 3), 258, 32), 256, 8, 1), 34, 0) in
  // 35: Reject LCP MRU < 68 (MRU=64)
  rec_res(parse_ppp(build_lcp_mru(build_lcp_hdr(s6, 256, 49185, 1, 4, 8), 264, 64), 256, 12, 1), 35, 0);

fn run_g3_b(s:ints) -> ints =
  // 36: Reject LCP MRU > 1500 (MRU=1501)
  let s1 = rec_res(parse_ppp(build_lcp_mru(build_lcp_hdr(s, 256, 49185, 1, 5, 8), 264, 1501), 256, 12, 1), 36, 0) in
  // 37: Reject LCP Magic-Number == 0
  let s2 = rec_res(parse_ppp(build_lcp_magic(build_lcp_hdr(s1, 256, 49185, 1, 6, 10), 264, 0), 256, 14, 1), 37, 0) in
  // 38: Reject LCP option len < 2 (len=0)
  let s3 = rec_res(parse_ppp(w(w(build_lcp_hdr(s2, 256, 49185, 1, 7, 8), 264, 1), 265, 0), 256, 12, 1), 38, 0) in
  // 39: Reject LCP option len > remaining
  let s4 = rec_res(parse_ppp(w(w(build_lcp_hdr(s3, 256, 49185, 1, 8, 8), 264, 1), 265, 12), 256, 12, 1), 39, 0) in
  // 40: Reject LCP declared length mismatch (hdr=10, actual=8)
  let s5 = rec_res(parse_ppp(build_lcp_mru(build_lcp_hdr(s4, 256, 49185, 1, 9, 10), 264, 1492), 256, 12, 1), 40, 0) in
  // 41: Reject LCP Auth-Protocol CHAP missing algorithm byte (olen=4)
  let s6 = rec_res(parse_ppp(build_lcp_auth(build_lcp_hdr(s5, 256, 49185, 1, 10, 8), 264, 4, 49699, 0), 256, 12, 1), 41, 0) in
  // 42: Reject PPP truncated frame (len=1)
  rec_res(parse_ppp(s6, 256, 1, 1), 42, 0);

fn finalize(s:ints) -> ints =
  let overall = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(s, 7936, overall), 7943, 1278366800); // 0x4C325450 ("L2TP")

fn main(s:ints) -> ints =
  let s0 = w(put4(s, 7936, 0, 0, 0, 0), 7940, 1) in
  let s1 = w(w(s0, 7941, 1), 7942, 1) in
  finalize(run_g3_b(run_g3_a(run_g2_b(run_g2_a(run_g1_b(run_g1_a(s1)))))));
