// Pure-GS zero-libc ASHRAE 135 BACnet/IP BVLC/NPDU/APDU Security Guard
// Strict linear s:ints, zero recursion, zero nested iterate, zero libc.
// ABI: region=8192 int32s (32768 B), summary at s[7936..7943] (offset 31744)
// Summary: (err=0, total, passed, failed, max_err_code=19, abi_ver=1, magic=0x4241434e "BACN", det_ok)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b_at(s:ints, base:int, off:int) -> int = r(s, base + off);
fn be16(s:ints, base:int, off:int) -> int = b_at(s, base, off) * 256 + b_at(s, base, off + 1);

fn bvlc_func_ok(f:int) -> int =
  (f == 0 || f == 4 || f == 9 || f == 10 || f == 11) ? 1 : 0;

fn pdu_type_ok(t:int) -> int =
  (t == 0 || t == 1 || t == 2 || t == 3 || t == 5 || t == 6 || t == 7) ? 1 : 0;

fn is_ro_blocked_svc(svc:int) -> int =
  (svc == 11 || svc == 15 || svc == 16 || svc == 17 || svc == 20) ? 1 : 0;

fn check_svc(ro_mode:int, svc:int) -> int =
  (ro_mode == 1) ? ((is_ro_blocked_svc(svc) == 1) ? 19 : 0) : 0;

fn check_confirmed_req(s:ints, base:int, off:int, end:int, ro_mode:int, seg:int) -> int =
  (seg == 0) ? ((off + 4 > end) ? 18 : check_svc(ro_mode, b_at(s, base, off + 3))) :
  ((off + 6 > end) ? 18 : check_svc(ro_mode, b_at(s, base, off + 5)));

fn check_apdu_type(s:ints, base:int, off:int, end:int, ro_mode:int, pt:int, seg:int) -> int =
  (pdu_type_ok(pt) == 0) ? 17 :
  (pt == 0 ? check_confirmed_req(s, base, off, end, ro_mode, seg) :
  (pt == 1 ? ((off + 2 > end) ? 18 : 0) : 0));

fn check_apdu_hdr(s:ints, base:int, off:int, end:int, ro_mode:int, b0:int) -> int =
  check_apdu_type(s, base, off, end, ro_mode, (b0 / 16) % 16, (b0 / 8) % 2);

fn check_apdu(s:ints, base:int, off:int, end:int, ro_mode:int) -> int =
  (off >= end) ? 16 : check_apdu_hdr(s, base, off, end, ro_mode, b_at(s, base, off));

fn check_npdu_payload(s:ints, base:int, off:int, end:int, ro_mode:int, net_msg:int) -> int =
  (net_msg == 1) ? ((off + 1 > end) ? 15 : 0) : check_apdu(s, base, off, end, ro_mode);

fn check_npdu_tail(s:ints, base:int, off:int, end:int, ro_mode:int, net_msg:int, dspec:int) -> int =
  (dspec == 1) ?
    ((off + 1 > end) ? 14 :
     (b_at(s, base, off) > 255 ? 14 :
     check_npdu_payload(s, base, off + 1, end, ro_mode, net_msg))) :
  check_npdu_payload(s, base, off, end, ro_mode, net_msg);

fn check_npdu_slen(s:ints, base:int, off:int, end:int, ro_mode:int, net_msg:int, dspec:int, slen:int) -> int =
  (slen == 0 || slen > 6) ? 13 :
  ((off + 3 + slen > end) ? 12 : check_npdu_tail(s, base, off + 3 + slen, end, ro_mode, net_msg, dspec));

fn check_npdu_sspec(s:ints, base:int, off:int, end:int, ro_mode:int, net_msg:int, dspec:int, sspec:int) -> int =
  (sspec == 1) ?
    ((off + 3 > end) ? 12 : check_npdu_slen(s, base, off, end, ro_mode, net_msg, dspec, b_at(s, base, off + 2))) :
  check_npdu_tail(s, base, off, end, ro_mode, net_msg, dspec);

fn check_npdu_dlen(s:ints, base:int, off:int, end:int, ro_mode:int, net_msg:int, dspec:int, sspec:int, dlen:int) -> int =
  (dlen > 6) ? 11 :
  ((off + 3 + dlen > end) ? 10 : check_npdu_sspec(s, base, off + 3 + dlen, end, ro_mode, net_msg, dspec, sspec));

fn check_npdu_dspec(s:ints, base:int, off:int, end:int, ro_mode:int, net_msg:int, dspec:int, sspec:int) -> int =
  (dspec == 1) ?
    ((off + 3 > end) ? 10 : check_npdu_dlen(s, base, off, end, ro_mode, net_msg, dspec, sspec, b_at(s, base, off + 2))) :
  check_npdu_sspec(s, base, off, end, ro_mode, net_msg, dspec, sspec);

fn check_npdu_ctrl(s:ints, base:int, off:int, end:int, ro_mode:int, ctrl:int) -> int =
  (((ctrl / 64) % 2) != 0 || ((ctrl / 16) % 2) != 0) ? 9 :
  check_npdu_dspec(s, base, off, end, ro_mode, (ctrl / 128) % 2, (ctrl / 32) % 2, (ctrl / 8) % 2);

fn check_npdu(s:ints, base:int, off:int, end:int, ro_mode:int) -> int =
  (off >= end) ? 7 :
  (b_at(s, base, off) != 1 ? 8 :
  (off + 2 > end ? 7 : check_npdu_ctrl(s, base, off + 2, end, ro_mode, b_at(s, base, off + 1))));

fn verify_bvlc_func(s:ints, base:int, length:int, ro_mode:int, func:int, blen:int) -> int =
  (bvlc_func_ok(func) == 0) ? 3 :
  ((blen < 4 || blen != length) ? 4 :
  (func == 0 ? (blen != 6 ? 5 : 0) :
  (func == 4 ? (blen < 10 ? 6 : check_npdu(s, base, 10, blen, ro_mode)) :
  check_npdu(s, base, 4, blen, ro_mode))));

fn verify_bacnet(s:ints, base:int, length:int, ro_mode:int) -> int =
  (length < 4) ? 1 :
  (b_at(s, base, 0) != 129 ? 2 :
  verify_bvlc_func(s, base, length, ro_mode, b_at(s, base, 1), be16(s, base, 2)));

fn record_res_b(s:ints, i:int, ok:int) -> ints =
  w(w(w(s, 7700 + i, ok), 7938, r(s, 7938) + ok), 7939, r(s, 7939) + (1 - ok));

fn record_res(s:ints, i:int, got:int, exp:int) -> ints =
  record_res_b(w(s, 7600 + i, got), i, (got == exp) ? 1 : 0);

fn wr_c1(s:ints) -> ints = w(w(w(w(w(w(s, 0, 129), 1, 0), 2, 0), 3, 6), 4, 0), 5, 0);
fn run_c1(s:ints) -> ints = record_res(s, 0, verify_bacnet(s, 0, 6, 1), 0);
fn step_1(s:ints) -> ints = run_c1(wr_c1(s));
fn wr_c2(s:ints) -> ints = w(w(w(w(w(w(s, 0, 129), 1, 0), 2, 0), 3, 6), 4, 0), 5, 16);
fn run_c2(s:ints) -> ints = record_res(s, 1, verify_bacnet(s, 0, 6, 1), 0);
fn step_2(s:ints) -> ints = run_c2(wr_c2(s));
fn wr_c3(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 10), 4, 1), 5, 4), 6, 0), 7, 5), 8, 1), 9, 12);
fn run_c3(s:ints) -> ints = record_res(s, 2, verify_bacnet(s, 0, 10, 1), 0);
fn step_3(s:ints) -> ints = run_c3(wr_c3(s));
fn wr_c4(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 129), 1, 11), 2, 0), 3, 8), 4, 1), 5, 0), 6, 16), 7, 8);
fn run_c4(s:ints) -> ints = record_res(s, 3, verify_bacnet(s, 0, 8, 1), 0);
fn step_4(s:ints) -> ints = run_c4(wr_c4(s));
fn wr_c5(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 129), 1, 9), 2, 0), 3, 8), 4, 1), 5, 0), 6, 16), 7, 0);
fn run_c5(s:ints) -> ints = record_res(s, 4, verify_bacnet(s, 0, 8, 1), 0);
fn step_5(s:ints) -> ints = run_c5(wr_c5(s));
fn wr_c6(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 4), 2, 0), 3, 14), 4, 192), 5, 168), 6, 1), 7, 10), 8, 186), 9, 192), 10, 1), 11, 0), 12, 16), 13, 8);
fn run_c6(s:ints) -> ints = record_res(s, 5, verify_bacnet(s, 0, 14, 1), 0);
fn step_6(s:ints) -> ints = run_c6(wr_c6(s));
fn wr_c7(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 9), 4, 1), 5, 0), 6, 32), 7, 1), 8, 12);
fn run_c7(s:ints) -> ints = record_res(s, 6, verify_bacnet(s, 0, 9, 1), 0);
fn step_7(s:ints) -> ints = run_c7(wr_c7(s));
fn wr_c8(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 9), 4, 1), 5, 0), 6, 48), 7, 1), 8, 12);
fn run_c8(s:ints) -> ints = record_res(s, 7, verify_bacnet(s, 0, 9, 1), 0);
fn step_8(s:ints) -> ints = run_c8(wr_c8(s));
fn wr_c9(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 9), 4, 1), 5, 0), 6, 80), 7, 1), 8, 12);
fn run_c9(s:ints) -> ints = record_res(s, 8, verify_bacnet(s, 0, 9, 1), 0);
fn step_9(s:ints) -> ints = run_c9(wr_c9(s));
fn wr_c10(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 9), 4, 1), 5, 0), 6, 96), 7, 1), 8, 0);
fn run_c10(s:ints) -> ints = record_res(s, 9, verify_bacnet(s, 0, 9, 1), 0);
fn step_10(s:ints) -> ints = run_c10(wr_c10(s));
fn wr_c11(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 9), 4, 1), 5, 0), 6, 112), 7, 1), 8, 0);
fn run_c11(s:ints) -> ints = record_res(s, 10, verify_bacnet(s, 0, 9, 1), 0);
fn step_11(s:ints) -> ints = run_c11(wr_c11(s));
fn wr_c12(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 11), 2, 0), 3, 12), 4, 1), 5, 32), 6, 255), 7, 255), 8, 0), 9, 255), 10, 16), 11, 8);
fn run_c12(s:ints) -> ints = record_res(s, 11, verify_bacnet(s, 0, 12, 1), 0);
fn step_12(s:ints) -> ints = run_c12(wr_c12(s));
fn wr_c13(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 20), 4, 1), 5, 36), 6, 0), 7, 1), 8, 6), 9, 1), 10, 2), 11, 3), 12, 4), 13, 5), 14, 6), 15, 10), 16, 0), 17, 5), 18, 1), 19, 12);
fn run_c13(s:ints) -> ints = record_res(s, 12, verify_bacnet(s, 0, 20, 1), 0);
fn step_13(s:ints) -> ints = run_c13(wr_c13(s));
fn wr_c14(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 19), 4, 1), 5, 12), 6, 0), 7, 2), 8, 6), 9, 10), 10, 20), 11, 30), 12, 40), 13, 50), 14, 60), 15, 0), 16, 5), 17, 1), 18, 12);
fn run_c14(s:ints) -> ints = record_res(s, 13, verify_bacnet(s, 0, 19, 1), 0);
fn step_14(s:ints) -> ints = run_c14(wr_c14(s));
fn wr_c15(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 20), 4, 1), 5, 44), 6, 0), 7, 1), 8, 2), 9, 170), 10, 187), 11, 0), 12, 2), 13, 1), 14, 85), 15, 5), 16, 0), 17, 5), 18, 1), 19, 12);
fn run_c15(s:ints) -> ints = record_res(s, 14, verify_bacnet(s, 0, 20, 1), 0);
fn step_15(s:ints) -> ints = run_c15(wr_c15(s));
fn wr_c16(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 129), 1, 11), 2, 0), 3, 7), 4, 1), 5, 128), 6, 0);
fn run_c16(s:ints) -> ints = record_res(s, 15, verify_bacnet(s, 0, 7, 1), 0);
fn step_16(s:ints) -> ints = run_c16(wr_c16(s));
fn wr_c17(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 12), 4, 1), 5, 4), 6, 8), 7, 5), 8, 1), 9, 0), 10, 4), 11, 12);
fn run_c17(s:ints) -> ints = record_res(s, 16, verify_bacnet(s, 0, 12, 1), 0);
fn step_17(s:ints) -> ints = run_c17(wr_c17(s));
fn wr_c18(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 10), 4, 1), 5, 4), 6, 0), 7, 5), 8, 1), 9, 15);
fn run_c18(s:ints) -> ints = record_res(s, 17, verify_bacnet(s, 0, 10, 0), 0);
fn step_18(s:ints) -> ints = run_c18(wr_c18(s));
fn wr_c19(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 10), 4, 1), 5, 4), 6, 0), 7, 5), 8, 1), 9, 20);
fn run_c19(s:ints) -> ints = record_res(s, 18, verify_bacnet(s, 0, 10, 0), 0);
fn step_19(s:ints) -> ints = run_c19(wr_c19(s));
fn wr_c20(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 10), 4, 1), 5, 4), 6, 0), 7, 5), 8, 1), 9, 11);
fn run_c20(s:ints) -> ints = record_res(s, 19, verify_bacnet(s, 0, 10, 0), 0);
fn step_20(s:ints) -> ints = run_c20(wr_c20(s));
fn wr_c21(s:ints) -> ints = w(w(w(s, 0, 129), 1, 10), 2, 0);
fn run_c21(s:ints) -> ints = record_res(s, 20, verify_bacnet(s, 0, 3, 1), 1);
fn step_21(s:ints) -> ints = run_c21(wr_c21(s));
fn wr_c22(s:ints) -> ints = w(w(w(w(w(w(s, 0, 130), 1, 0), 2, 0), 3, 6), 4, 0), 5, 0);
fn run_c22(s:ints) -> ints = record_res(s, 21, verify_bacnet(s, 0, 6, 1), 2);
fn step_22(s:ints) -> ints = run_c22(wr_c22(s));
fn wr_c23(s:ints) -> ints = w(w(w(w(w(w(s, 0, 0), 1, 0), 2, 0), 3, 6), 4, 0), 5, 0);
fn run_c23(s:ints) -> ints = record_res(s, 22, verify_bacnet(s, 0, 6, 1), 2);
fn step_23(s:ints) -> ints = run_c23(wr_c23(s));
fn wr_c24(s:ints) -> ints = w(w(w(w(w(w(s, 0, 129), 1, 12), 2, 0), 3, 6), 4, 0), 5, 0);
fn run_c24(s:ints) -> ints = record_res(s, 23, verify_bacnet(s, 0, 6, 1), 3);
fn step_24(s:ints) -> ints = run_c24(wr_c24(s));
fn wr_c25(s:ints) -> ints = w(w(w(w(w(w(s, 0, 129), 1, 1), 2, 0), 3, 6), 4, 0), 5, 0);
fn run_c25(s:ints) -> ints = record_res(s, 24, verify_bacnet(s, 0, 6, 1), 3);
fn step_25(s:ints) -> ints = run_c25(wr_c25(s));
fn wr_c26(s:ints) -> ints = w(w(w(w(w(w(s, 0, 129), 1, 5), 2, 0), 3, 6), 4, 0), 5, 60);
fn run_c26(s:ints) -> ints = record_res(s, 25, verify_bacnet(s, 0, 6, 1), 3);
fn step_26(s:ints) -> ints = run_c26(wr_c26(s));
fn wr_c27(s:ints) -> ints = w(w(w(w(s, 0, 129), 1, 0), 2, 0), 3, 3);
fn run_c27(s:ints) -> ints = record_res(s, 26, verify_bacnet(s, 0, 4, 1), 4);
fn step_27(s:ints) -> ints = run_c27(wr_c27(s));
fn wr_c28(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 129), 1, 0), 2, 0), 3, 6), 4, 0), 5, 0), 6, 153), 7, 136);
fn run_c28(s:ints) -> ints = record_res(s, 27, verify_bacnet(s, 0, 8, 1), 4);
fn step_28(s:ints) -> ints = run_c28(wr_c28(s));
fn wr_c29(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 129), 1, 0), 2, 0), 3, 12), 4, 0), 5, 0), 6, 0), 7, 0);
fn run_c29(s:ints) -> ints = record_res(s, 28, verify_bacnet(s, 0, 8, 1), 4);
fn step_29(s:ints) -> ints = run_c29(wr_c29(s));
fn wr_c30(s:ints) -> ints = w(w(w(w(s, 0, 129), 1, 0), 2, 0), 3, 4);
fn run_c30(s:ints) -> ints = record_res(s, 29, verify_bacnet(s, 0, 4, 1), 5);
fn step_30(s:ints) -> ints = run_c30(wr_c30(s));
fn wr_c31(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 4), 2, 0), 3, 9), 4, 192), 5, 168), 6, 1), 7, 10), 8, 186);
fn run_c31(s:ints) -> ints = record_res(s, 30, verify_bacnet(s, 0, 9, 1), 6);
fn step_31(s:ints) -> ints = run_c31(wr_c31(s));
fn wr_c32(s:ints) -> ints = w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 4);
fn run_c32(s:ints) -> ints = record_res(s, 31, verify_bacnet(s, 0, 4, 1), 7);
fn step_32(s:ints) -> ints = run_c32(wr_c32(s));
fn wr_c33(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 8), 4, 2), 5, 0), 6, 16), 7, 8);
fn run_c33(s:ints) -> ints = record_res(s, 32, verify_bacnet(s, 0, 8, 1), 8);
fn step_33(s:ints) -> ints = run_c33(wr_c33(s));
fn wr_c34(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 8), 4, 1), 5, 64), 6, 16), 7, 8);
fn run_c34(s:ints) -> ints = record_res(s, 33, verify_bacnet(s, 0, 8, 1), 9);
fn step_34(s:ints) -> ints = run_c34(wr_c34(s));
fn wr_c35(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 8), 4, 1), 5, 16), 6, 16), 7, 8);
fn run_c35(s:ints) -> ints = record_res(s, 34, verify_bacnet(s, 0, 8, 1), 9);
fn step_35(s:ints) -> ints = run_c35(wr_c35(s));
fn wr_c36(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 10), 4, 1), 5, 32), 6, 0), 7, 1), 8, 2), 9, 170);
fn run_c36(s:ints) -> ints = record_res(s, 35, verify_bacnet(s, 0, 10, 1), 10);
fn step_36(s:ints) -> ints = run_c36(wr_c36(s));
fn wr_c37(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 19), 4, 1), 5, 32), 6, 0), 7, 1), 8, 7), 9, 1), 10, 2), 11, 3), 12, 4), 13, 5), 14, 6), 15, 7), 16, 5), 17, 16), 18, 8);
fn run_c37(s:ints) -> ints = record_res(s, 36, verify_bacnet(s, 0, 19, 1), 11);
fn step_37(s:ints) -> ints = run_c37(wr_c37(s));
fn wr_c38(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 10), 4, 1), 5, 8), 6, 0), 7, 2), 8, 2), 9, 170);
fn run_c38(s:ints) -> ints = record_res(s, 37, verify_bacnet(s, 0, 10, 1), 12);
fn step_38(s:ints) -> ints = run_c38(wr_c38(s));
fn wr_c39(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 18), 4, 1), 5, 8), 6, 0), 7, 2), 8, 7), 9, 1), 10, 2), 11, 3), 12, 4), 13, 5), 14, 6), 15, 7), 16, 16), 17, 8);
fn run_c39(s:ints) -> ints = record_res(s, 38, verify_bacnet(s, 0, 18, 1), 13);
fn step_39(s:ints) -> ints = run_c39(wr_c39(s));
fn wr_c40(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 11), 4, 1), 5, 8), 6, 0), 7, 2), 8, 0), 9, 16), 10, 8);
fn run_c40(s:ints) -> ints = record_res(s, 39, verify_bacnet(s, 0, 11, 1), 13);
fn step_40(s:ints) -> ints = run_c40(wr_c40(s));
fn wr_c41(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 9), 4, 1), 5, 32), 6, 255), 7, 255), 8, 0);
fn run_c41(s:ints) -> ints = record_res(s, 40, verify_bacnet(s, 0, 9, 1), 14);
fn step_41(s:ints) -> ints = run_c41(wr_c41(s));
fn wr_c42(s:ints) -> ints = w(w(w(w(w(w(s, 0, 129), 1, 11), 2, 0), 3, 6), 4, 1), 5, 128);
fn run_c42(s:ints) -> ints = record_res(s, 41, verify_bacnet(s, 0, 6, 1), 15);
fn step_42(s:ints) -> ints = run_c42(wr_c42(s));
fn wr_c43(s:ints) -> ints = w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 6), 4, 1), 5, 0);
fn run_c43(s:ints) -> ints = record_res(s, 42, verify_bacnet(s, 0, 6, 1), 16);
fn step_43(s:ints) -> ints = run_c43(wr_c43(s));
fn wr_c44(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 8), 4, 1), 5, 0), 6, 64), 7, 1);
fn run_c44(s:ints) -> ints = record_res(s, 43, verify_bacnet(s, 0, 8, 1), 17);
fn step_44(s:ints) -> ints = run_c44(wr_c44(s));
fn wr_c45(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 8), 4, 1), 5, 0), 6, 128), 7, 1);
fn run_c45(s:ints) -> ints = record_res(s, 44, verify_bacnet(s, 0, 8, 1), 17);
fn step_45(s:ints) -> ints = run_c45(wr_c45(s));
fn wr_c46(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 9), 4, 1), 5, 4), 6, 0), 7, 5), 8, 1);
fn run_c46(s:ints) -> ints = record_res(s, 45, verify_bacnet(s, 0, 9, 1), 18);
fn step_46(s:ints) -> ints = run_c46(wr_c46(s));
fn wr_c47(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 11), 4, 1), 5, 4), 6, 8), 7, 5), 8, 1), 9, 0), 10, 4);
fn run_c47(s:ints) -> ints = record_res(s, 46, verify_bacnet(s, 0, 11, 1), 18);
fn step_47(s:ints) -> ints = run_c47(wr_c47(s));
fn wr_c48(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 10), 4, 1), 5, 4), 6, 0), 7, 5), 8, 1), 9, 11);
fn run_c48(s:ints) -> ints = record_res(s, 47, verify_bacnet(s, 0, 10, 1), 19);
fn step_48(s:ints) -> ints = run_c48(wr_c48(s));
fn wr_c49(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 10), 4, 1), 5, 4), 6, 0), 7, 5), 8, 1), 9, 15);
fn run_c49(s:ints) -> ints = record_res(s, 48, verify_bacnet(s, 0, 10, 1), 19);
fn step_49(s:ints) -> ints = run_c49(wr_c49(s));
fn wr_c50(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 10), 4, 1), 5, 4), 6, 0), 7, 5), 8, 1), 9, 16);
fn run_c50(s:ints) -> ints = record_res(s, 49, verify_bacnet(s, 0, 10, 1), 19);
fn step_50(s:ints) -> ints = run_c50(wr_c50(s));
fn wr_c51(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 10), 4, 1), 5, 4), 6, 0), 7, 5), 8, 1), 9, 17);
fn run_c51(s:ints) -> ints = record_res(s, 50, verify_bacnet(s, 0, 10, 1), 19);
fn step_51(s:ints) -> ints = run_c51(wr_c51(s));
fn wr_c52(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 10), 4, 1), 5, 4), 6, 0), 7, 5), 8, 1), 9, 20);
fn run_c52(s:ints) -> ints = record_res(s, 51, verify_bacnet(s, 0, 10, 1), 19);
fn step_52(s:ints) -> ints = run_c52(wr_c52(s));
fn wr_c53(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 129), 1, 10), 2, 0), 3, 12), 4, 1), 5, 4), 6, 8), 7, 5), 8, 1), 9, 0), 10, 4), 11, 15);
fn run_c53(s:ints) -> ints = record_res(s, 52, verify_bacnet(s, 0, 12, 1), 19);
fn step_53(s:ints) -> ints = run_c53(wr_c53(s));
fn grp_0(s:ints) -> ints = step_10(step_9(step_8(step_7(step_6(step_5(step_4(step_3(step_2(step_1(s))))))))));
fn grp_1(s:ints) -> ints = step_20(step_19(step_18(step_17(step_16(step_15(step_14(step_13(step_12(step_11(s))))))))));
fn grp_2(s:ints) -> ints = step_30(step_29(step_28(step_27(step_26(step_25(step_24(step_23(step_22(step_21(s))))))))));
fn grp_3(s:ints) -> ints = step_40(step_39(step_38(step_37(step_36(step_35(step_34(step_33(step_32(step_31(s))))))))));
fn grp_4(s:ints) -> ints = step_50(step_49(step_48(step_47(step_46(step_45(step_44(step_43(step_42(step_41(s))))))))));
fn grp_5(s:ints) -> ints = step_53(step_52(step_51(s)));

fn finalize(s:ints) -> ints =
  w(w(w(w(w(w(s, 7936, r(s, 7939) == 0 ? 0 : 1), 7937, 53), 7940, 19), 7941, 1), 7942, 1111573326), 7943, 1);

fn run_all(s:ints) -> ints = finalize(grp_5(grp_4(grp_3(grp_2(grp_1(grp_0(s)))))));

fn main(s:ints) -> ints = run_all(w(w(s, 7938, 0), 7939, 0));
