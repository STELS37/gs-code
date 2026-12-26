// Standalone Pure-GS Zero-Libc IEEE 1588-2019 PTPv2 Parser & Security Verifier Gate
// Subsystem: selfhost-pure-gs/integrations/ptp-ieee1588-pure-gs/ptp_ieee1588_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Zero edits to std/.
// Strict single-use linear s:ints parameter threading (fn __l_*, zero recursion, zero nested iterate,
// zero multi-use `let` bindings on `ints`, zero signed i32 bit-31 shifts)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Memory map (geo = 8192):
//   s[0..7]     : summary ABI
//     0: overall_ok (1 iff passed == total && total >= 40)
//     1: passed
//     2: total (44)
//     3: first_fail (0 if none)
//     4: hdr_ok (checks 1..24)
//     5: ann_ok (checks 25..38)
//     6: tlv_ok (checks 39..44)
//     7: magic (0x50545032 = 1347702834 "PTP2")
//   s[32..75]   : per-check pass flags (1..44)
//   s[128..143] : parser registers
//     128: ok (1/0), 129: err, 130: majorSdoId, 131: messageType
//     132: versionPTP, 133: messageLength, 134: domainNumber, 135: controlField
//     136: stepsRemoved, 137: priority1, 138: clockClass, 139: priority2
//     140: tlv_count, 141: corr_ns, 142: corr_ok, 143: tlv_pos
//   s[144]      : tlv_end
//   s[256..511] : packet byte buffer (one byte per slot)
//
// Error codes:
//   0  = OK
//   1  = ERR_TRUNCATED_HDR (buf_len < 34)
//   2  = ERR_BAD_VERSION (versionPTP != 2)
//   3  = ERR_DISALLOWED_MSG_TYPE (not in 0x0,0x1,0x2,0x3,0x8,0x9,0xB)
//   4  = ERR_LEN_MISMATCH (messageLength != buf_len)
//   5  = ERR_BAD_DOMAIN (domainNumber > 127)
//   6  = ERR_BAD_CTRL (controlField inconsistent with messageType)
//   7  = ERR_CORR_JUMP (extreme correctionField step jump)
//   8  = ERR_TRUNCATED_BODY (buf_len < base_len)
//   9  = ERR_BAD_TS_NS (originTimestamp nanoseconds >= 1000000000)
//   10 = ERR_BAD_PRIO1 (priority1 outside 1..254)
//   11 = ERR_BAD_PRIO2 (priority2 outside 1..254)
//   12 = ERR_BAD_CLOCK_CLASS (clockClass == 0 || clockClass == 255 || clockClass > 248)
//   13 = ERR_BAD_GM_ID (grandmasterIdentity all-zero or all-0xFF)
//   14 = ERR_STEPS_REMOVED (stepsRemoved > 255)
//   15 = ERR_TLV_TRUNC_HDR (pos + 4 > end_off)
//   16 = ERR_TLV_ZERO_LEN (lengthField == 0)
//   17 = ERR_TLV_ODD_LEN ((lengthField & 1) != 0)
//   18 = ERR_TLV_TRUNC_VAL (pos + 4 + lengthField > end_off)
//   19 = ERR_TLV_COUNT_OVERFLOW (> 8 TLVs)
//   20 = ERR_ANN_RESERVED_NONZERO (Announce byte 46 != 0)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn be16(s:ints, off:int) -> int =
  (r(s, off) * 256) + r(s, off + 1);

fn wr_be16(s:ints, off:int, v:int) -> ints =
  w(w(s, off, (v / 256) & 255), off + 1, v & 255);

fn set_err(s:ints, code:int) -> ints =
  w(w(s, 128, 0), 129, code);

fn msg_type_allowed(mt:int) -> int =
  (mt == 0 || mt == 1 || mt == 2 || mt == 3 || mt == 8 || mt == 9 || mt == 11) ? 1 : 0;

fn expected_ctrl(mt:int) -> int =
  mt == 0 ? 0 :
  mt == 1 ? 1 :
  mt == 8 ? 2 :
  mt == 9 ? 3 :
  5;

fn base_msg_len(mt:int) -> int =
  (mt == 0 || mt == 1 || mt == 8) ? 44 :
  (mt == 2 || mt == 3 || mt == 9) ? 54 :
  mt == 11 ? 64 :
  34;

fn check_ts_ns_vals(b0:int, b1:int, b2:int, b3:int) -> int =
  b0 >= 60 ? 0 :
  (((b0 * 16777216) + (b1 * 65536) + (b2 * 256) + b3) < 1000000000 ? 1 : 0);

fn check_ts_ns(s:ints, off:int) -> int =
  check_ts_ns_vals(r(s, off), r(s, off + 1), r(s, off + 2), r(s, off + 3));

fn check_gm_vals(b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int) -> int =
  ((b0 == 0 && b1 == 0 && b2 == 0 && b3 == 0 && b4 == 0 && b5 == 0 && b6 == 0 && b7 == 0) ||
   (b0 == 255 && b1 == 255 && b2 == 255 && b3 == 255 && b4 == 255 && b5 == 255 && b6 == 255 && b7 == 255)) ? 0 : 1;

fn check_gm_id(s:ints, off:int) -> int =
  check_gm_vals(
    r(s, off), r(s, off + 1), r(s, off + 2), r(s, off + 3),
    r(s, off + 4), r(s, off + 5), r(s, off + 6), r(s, off + 7)
  );

fn __l_corr_eval(s:ints, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int, max_corr_ns:int) -> ints =
  (b0 == 0 && b1 == 0 && b2 == 0 && b3 <= 200) ?
    ((((b3 * 65536) + (b4 * 256) + b5) <= max_corr_ns) ?
      w(w(s, 141, (b3 * 65536) + (b4 * 256) + b5), 142, 1) :
      w(w(s, 141, 0), 142, 0)) :
  (b0 == 255 && b1 == 255 && b2 == 255 && b3 >= 55) ?
    (((((255 - b3) * 65536) + ((255 - b4) * 256) + (255 - b5) + ((b6 == 0 && b7 == 0) ? 1 : 0)) <= max_corr_ns) ?
      w(w(s, 141, 0 - (((255 - b3) * 65536) + ((255 - b4) * 256) + (255 - b5) + ((b6 == 0 && b7 == 0) ? 1 : 0))), 142, 1) :
      w(w(s, 141, 0), 142, 0)) :
  w(w(s, 141, 0), 142, 0);

fn check_corr(s:ints, off:int, max_corr_ns:int) -> ints =
  __l_corr_eval(
    s,
    r(s, off), r(s, off + 1), r(s, off + 2), r(s, off + 3),
    r(s, off + 4), r(s, off + 5), r(s, off + 6), r(s, off + 7),
    max_corr_ns
  );

fn __l_tlv_adv(s:ints, next_pos:int, cnt:int) -> ints =
  w(w(s, 143, next_pos), 140, cnt + 1);

fn __l_tlv_do(s:ints, pos:int, end_off:int, tlen:int, cnt:int) -> ints =
  tlen == 0 ? set_err(s, 16) :
  (tlen & 1) != 0 ? set_err(s, 17) :
  (pos + 4 + tlen) > end_off ? set_err(s, 18) :
  cnt >= 8 ? set_err(s, 19) :
  __l_tlv_adv(s, pos + 4 + tlen, cnt);

fn __l_tlv_body(s:ints, pos:int, end_off:int, ok:int) -> ints =
  (ok == 0 || pos >= end_off) ? s :
  (pos + 4) > end_off ? set_err(s, 15) :
  __l_tlv_do(s, pos, end_off, be16(s, pos + 2), r(s, 140));

fn tlv_step(s:ints, _i:int) -> ints =
  __l_tlv_body(s, r(s, 143), r(s, 144), r(s, 128));

fn clear_res_step(s:ints, i:int) -> ints =
  w(s, 128 + i, 0);

fn clear_res(s:ints) -> ints =
  w(iterate(clear_res_step, 17, s), 128, 1);

fn __l_run_tlvs(s:ints, start_off:int, end_off:int) -> ints =
  iterate(tlv_step, 10, w(w(w(s, 143, start_off), 144, end_off), 140, 0));

fn __l_ann_body(s:ints, off:int, buf_len:int, p1:int, cls:int, p2:int, steps:int, resb:int, ts_ok:int, gm_ok:int) -> ints =
  ts_ok == 0 ? set_err(s, 9) :
  resb != 0 ? set_err(s, 20) :
  (p1 < 1 || p1 > 254) ? set_err(s, 10) :
  (p2 < 1 || p2 > 254) ? set_err(s, 11) :
  (cls == 0 || cls == 255 || cls > 248) ? set_err(s, 12) :
  gm_ok == 0 ? set_err(s, 13) :
  steps > 255 ? set_err(s, 14) :
  __l_run_tlvs(
    w(w(w(w(s, 136, steps), 137, p1), 138, cls), 139, p2),
    off + 64,
    off + buf_len
  );

fn __l_after_body(s:ints, off:int, buf_len:int, mt:int, blen:int) -> ints =
  buf_len < blen ? set_err(s, 8) :
  mt == 11 ?
    __l_ann_body(
      s, off, buf_len,
      r(s, off + 47), r(s, off + 48), r(s, off + 52), be16(s, off + 61),
      r(s, off + 46), check_ts_ns(s, off + 40), check_gm_id(s, off + 53)
    ) :
  check_ts_ns(s, off + 40) == 0 ? set_err(s, 9) :
  __l_run_tlvs(s, off + blen, off + buf_len);

fn __l_after_corr(s:ints, off:int, buf_len:int, mt:int) -> ints =
  r(s, 142) == 0 ? set_err(s, 7) :
  __l_after_body(s, off, buf_len, mt, base_msg_len(mt));

fn __l_hdr_do(s:ints, off:int, buf_len:int, max_corr_ns:int, b0:int, b1:int, mlen:int, dom:int, ctrl:int) -> ints =
  let mt = b0 & 15 in
  let major = (b0 / 16) & 15 in
  let ver = b1 & 15 in
  ver != 2 ? set_err(s, 2) :
  msg_type_allowed(mt) == 0 ? set_err(s, 3) :
  mlen != buf_len ? set_err(s, 4) :
  dom > 127 ? set_err(s, 5) :
  ctrl != expected_ctrl(mt) ? set_err(s, 6) :
  __l_after_corr(
    check_corr(
      w(w(w(w(w(w(s, 130, major), 131, mt), 132, ver), 133, mlen), 134, dom), 135, ctrl),
      off + 8,
      max_corr_ns
    ),
    off,
    buf_len,
    mt
  );

fn __l_verify_inner(s:ints, off:int, buf_len:int, max_corr_ns:int) -> ints =
  buf_len < 34 ? set_err(s, 1) :
  __l_hdr_do(s, off, buf_len, max_corr_ns,
    r(s, off), r(s, off + 1), be16(s, off + 2), r(s, off + 4), r(s, off + 32));

fn verify_ptp(s:ints, off:int, buf_len:int, max_corr_ns:int) -> ints =
  __l_verify_inner(clear_res(s), off, buf_len, max_corr_ns);

// ---------- Packet builders (write into s[256..]) ----------

fn zero_step(s:ints, i:int) -> ints =
  w(s, 256 + i, 0);

fn zero_pkt(s:ints) -> ints =
  iterate(zero_step, 128, s);

fn wr_hdr(s:ints, mt:int, ver:int, mlen:int, dom:int, ctrl:int) -> ints =
  w(w(wr_be16(w(w(s, 256, mt & 15), 257, ver & 15), 258, mlen), 260, dom & 255), 288, ctrl & 255);

fn build_sync(s:ints, mlen:int, dom:int, ctrl:int) -> ints =
  wr_hdr(zero_pkt(s), 0, 2, mlen, dom, ctrl);

fn build_ann(s:ints, total_len:int, p1:int, cls:int, p2:int, steps:int) -> ints =
  wr_be16(
    w(w(w(w(w(
      wr_hdr(zero_pkt(s), 11, 2, total_len, 0, 5),
      256 + 47, p1), 256 + 48, cls), 256 + 52, p2), 256 + 53, 170), 256 + 60, 187),
    256 + 61, steps
  );

// ---------- Gate check helpers ----------

fn __l_rec(s:ints, idx:int, ok:int, passed:int, total:int, prev_fail:int) -> ints =
  w(w(w(w(s, 32 + (idx - 1), ok), 1, passed + ok), 2, total + 1), 3,
    (ok == 0 && prev_fail == 0) ? idx : prev_fail);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec(s, idx, ok, r(s, 1), r(s, 2), r(s, 3));

fn __l_chk_ok(s:ints, idx:int) -> ints =
  rec(s, idx, (r(s, 128) == 1 && r(s, 129) == 0) ? 1 : 0);

fn __l_chk_ok_corr(s:ints, idx:int, exp_corr:int) -> ints =
  rec(s, idx, (r(s, 128) == 1 && r(s, 129) == 0 && r(s, 141) == exp_corr) ? 1 : 0);

fn __l_chk_ok_tlv(s:ints, idx:int, exp_cnt:int) -> ints =
  rec(s, idx, (r(s, 128) == 1 && r(s, 129) == 0 && r(s, 140) == exp_cnt) ? 1 : 0);

fn __l_chk_err(s:ints, idx:int, exp_err:int) -> ints =
  rec(s, idx, (r(s, 128) == 0 && r(s, 129) == exp_err) ? 1 : 0);

// ---------- Group 1: Header & framing checks (1..16) ----------

fn run_hdr_a(s:ints) -> ints =
  __l_chk_err(verify_ptp(build_sync(
    __l_chk_ok(verify_ptp(build_ann(
      __l_chk_ok_corr(verify_ptp(
        w(w(w(w(w(w(
          wr_hdr(zero_pkt(
            __l_chk_ok_corr(verify_ptp(
              w(w(wr_hdr(zero_pkt(
                __l_chk_ok(verify_ptp(wr_hdr(zero_pkt(
                  __l_chk_ok(verify_ptp(wr_hdr(zero_pkt(
                    __l_chk_ok(verify_ptp(wr_hdr(zero_pkt(
                      __l_chk_ok(verify_ptp(build_sync(s, 44, 0, 0), 256, 44, 10000000), 1)
                    ), 1, 2, 44, 24, 1), 256, 44, 10000000), 2)
                  ), 2, 2, 54, 0, 5), 256, 54, 10000000), 3)
                ), 3, 2, 54, 0, 5), 256, 54, 10000000), 4)
              ), 8, 2, 44, 0, 2), 256 + 12, 4), 256 + 13, 210),
              256, 44, 10000000), 5, 1234)
          ), 9, 2, 54, 0, 3),
          256+8, 255), 256+9, 255), 256+10, 255), 256+11, 255), 256+12, 254), 256+13, 12),
        256, 54, 10000000), 6, -500)
    , 64, 128, 6, 128, 2), 256, 64, 10000000), 7)
  , 33, 0, 0), 256, 33, 10000000), 8, 1);

fn run_hdr_b(s:ints) -> ints =
  __l_chk_err(verify_ptp(wr_hdr(zero_pkt(
    __l_chk_err(verify_ptp(wr_hdr(zero_pkt(
      __l_chk_err(verify_ptp(wr_hdr(zero_pkt(
        __l_chk_err(verify_ptp(wr_hdr(zero_pkt(
          __l_chk_err(verify_ptp(wr_hdr(zero_pkt(
            __l_chk_err(verify_ptp(wr_hdr(zero_pkt(
              __l_chk_err(verify_ptp(wr_hdr(zero_pkt(
                __l_chk_err(verify_ptp(s, 256, 0, 10000000), 9, 1)
              ), 0, 1, 44, 0, 0), 256, 44, 10000000), 10, 2)
            ), 0, 3, 44, 0, 0), 256, 44, 10000000), 11, 2)
          ), 0, 0, 44, 0, 0), 256, 44, 10000000), 12, 2)
        ), 12, 2, 44, 0, 5), 256, 44, 10000000), 13, 3)
      ), 13, 2, 44, 0, 4), 256, 44, 10000000), 14, 3)
    ), 10, 2, 54, 0, 5), 256, 54, 10000000), 15, 3)
  ), 15, 2, 44, 0, 5), 256, 44, 10000000), 16, 3);

// ---------- Group 2: Header consistency (17..24) ----------

fn run_hdr_c(s:ints) -> ints =
  __l_chk_err(verify_ptp(wr_hdr(zero_pkt(
    __l_chk_err(verify_ptp(wr_hdr(zero_pkt(
      __l_chk_err(verify_ptp(wr_hdr(zero_pkt(
        __l_chk_err(verify_ptp(build_sync(
          __l_chk_err(verify_ptp(build_sync(
            __l_chk_err(verify_ptp(build_sync(
              __l_chk_err(verify_ptp(build_sync(
                __l_chk_err(verify_ptp(build_sync(s, 44, 0, 0), 256, 48, 10000000), 17, 4)
              , 50, 0, 0), 256, 44, 10000000), 18, 4)
            , 44, 128, 0), 256, 44, 10000000), 19, 5)
          , 44, 255, 0), 256, 44, 10000000), 20, 5)
        , 44, 0, 1), 256, 44, 10000000), 21, 6)
      ), 8, 2, 44, 0, 0), 256, 44, 10000000), 22, 6)
    ), 11, 2, 64, 0, 2), 256, 64, 10000000), 23, 6)
  ), 1, 2, 44, 0, 5), 256, 44, 10000000), 24, 6);

fn __l_mark_hdr(s:ints) -> ints =
  w(s, 4, r(s, 1) == 24 ? 1 : 0);

// ---------- Group 3: Announce / jump / body bounds (25..38) ----------

fn run_ann_a(s:ints) -> ints =
  __l_chk_err(verify_ptp(wr_hdr(zero_pkt(
    __l_chk_err(verify_ptp(wr_hdr(zero_pkt(
      __l_chk_err(verify_ptp(build_sync(
        __l_chk_err(verify_ptp(w(build_sync(
          __l_chk_err(verify_ptp(w(w(w(w(build_sync(
            __l_chk_err(verify_ptp(w(build_sync(
              __l_chk_err(verify_ptp(w(build_sync(s, 44, 0, 0), 256 + 11, 160), 256, 44, 10000000), 25, 7)
            , 44, 0, 0), 256 + 8, 1), 256, 44, 10000000), 26, 7)
          , 44, 0, 0), 256+8, 255), 256+9, 255), 256+10, 255), 256+11, 10), 256, 44, 10000000), 27, 7)
        , 44, 0, 0), 256 + 8, 128), 256, 44, 10000000), 28, 7)
      , 43, 0, 0), 256, 43, 10000000), 29, 8)
    ), 9, 2, 53, 0, 3), 256, 53, 10000000), 30, 8)
  ), 11, 2, 63, 0, 5), 256, 63, 10000000), 31, 8);

fn run_ann_b(s:ints) -> ints =
  __l_chk_err(verify_ptp(build_ann(
    __l_chk_err(verify_ptp(w(w(build_ann(
      __l_chk_err(verify_ptp(build_ann(
        __l_chk_err(verify_ptp(build_ann(
          __l_chk_err(verify_ptp(build_ann(
            __l_chk_err(verify_ptp(build_ann(
              __l_chk_err(verify_ptp(
                w(w(w(w(build_sync(s, 44, 0, 0), 256+40, 59), 256+41, 154), 256+42, 202), 256+43, 0),
                256, 44, 10000000), 32, 9)
            , 64, 0, 6, 128, 1), 256, 64, 10000000), 33, 10)
          , 64, 128, 6, 0, 1), 256, 64, 10000000), 34, 11)
        , 64, 128, 0, 128, 1), 256, 64, 10000000), 35, 12)
      , 64, 128, 255, 128, 1), 256, 64, 10000000), 36, 12)
    , 64, 128, 6, 128, 1), 256+53, 0), 256+60, 0), 256, 64, 10000000), 37, 13)
  , 64, 128, 6, 128, 256), 256, 64, 10000000), 38, 14);

fn __l_mark_ann(s:ints) -> ints =
  w(s, 5, r(s, 1) == 38 ? 1 : 0);

// ---------- Group 4: Trailing TLV & boundary checks (39..44) ----------

fn run_tlv(s:ints) -> ints =
  __l_chk_ok(verify_ptp(build_ann(
    __l_chk_err(verify_ptp(wr_be16(wr_be16(build_ann(
      __l_chk_err(verify_ptp(wr_be16(wr_be16(build_ann(
        __l_chk_err(verify_ptp(wr_be16(wr_be16(build_ann(
          __l_chk_err(verify_ptp(build_ann(
            __l_chk_ok_tlv(verify_ptp(wr_be16(wr_be16(build_ann(s, 72, 128, 6, 128, 1), 256+64, 8), 256+66, 4), 256, 72, 10000000), 39, 1)
          , 66, 128, 6, 128, 1), 256, 66, 10000000), 40, 15)
        , 68, 128, 6, 128, 1), 256+64, 8), 256+66, 0), 256, 68, 10000000), 41, 16)
      , 71, 128, 6, 128, 1), 256+64, 8), 256+66, 3), 256, 71, 10000000), 42, 17)
    , 72, 128, 6, 128, 1), 256+64, 8), 256+66, 8), 256, 72, 10000000), 43, 18)
  , 64, 128, 6, 128, 255), 256, 64, 10000000), 44);

fn __l_finalize(s:ints, passed:int, total:int) -> ints =
  w(w(w(s, 6, passed == 44 ? 1 : 0), 0, (passed == total && total >= 40) ? 1 : 0), 7, 1347702834);

fn finalize(s:ints) -> ints =
  __l_finalize(s, r(s, 1), r(s, 2));

fn init_summary(s:ints) -> ints =
  w(w(w(w(w(w(w(s, 0, 0), 1, 0), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0);

fn main(s:ints) -> ints =
  finalize(
    run_tlv(
      __l_mark_ann(
        run_ann_b(
          run_ann_a(
            __l_mark_hdr(
              run_hdr_c(
                run_hdr_b(
                  run_hdr_a(
                    init_summary(s)
                  )
                )
              )
            )
          )
        )
      )
    )
  );
