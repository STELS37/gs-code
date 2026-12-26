// Pure-GS zero-libc RFC 8210 RPKI-RTR v1/v2 & ROA Origin-Validation Guard
// Strict linear s:ints, zero recursion, zero libc
// ABI: region=8192 int32s (32768 B), summary at s[7936..7943] (offset 31744)
// Summary: (err=0, passed, total, last_fail, adv_ok_cnt, abi_ver=1, magic=0x52545232 "RTR2", det_ok)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn be32(s:ints, off:int) -> int = (r(s, off) << 24) | (r(s, off + 1) << 16) | (r(s, off + 2) << 8) | r(s, off + 3);

fn is_bogon_v4(s:ints, off:int) -> int =
  (r(s, off) == 0 || r(s, off) == 10 || r(s, off) == 127 || r(s, off) >= 224 ||
   (r(s, off) == 100 && r(s, off + 1) >= 64 && r(s, off + 1) <= 127) ||
   (r(s, off) == 169 && r(s, off + 1) == 254) ||
   (r(s, off) == 172 && r(s, off + 1) >= 16 && r(s, off + 1) <= 31) ||
   (r(s, off) == 192 && r(s, off + 1) == 168)) ? 1 : 0;

fn z10(s:ints, off:int) -> int =
  (r(s,off)==0 && r(s,off+1)==0 && r(s,off+2)==0 && r(s,off+3)==0 && r(s,off+4)==0 &&
   r(s,off+5)==0 && r(s,off+6)==0 && r(s,off+7)==0 && r(s,off+8)==0 && r(s,off+9)==0) ? 1 : 0;

fn z15(s:ints, off:int) -> int =
  (z10(s,off)==1 && r(s,off+10)==0 && r(s,off+11)==0 && r(s,off+12)==0 && r(s,off+13)==0 && r(s,off+14)==0) ? 1 : 0;

fn is_bogon_v6(s:ints, off:int) -> int =
  ((r(s, off) & 254) == 252 ||
   (r(s, off) == 254 && (r(s, off + 1) & 192) == 128) ||
   r(s, off) == 255 ||
   (z15(s, off) == 1 && r(s, off + 15) <= 1) ||
   (z10(s, off) == 1 && r(s, off + 10) == 255 && r(s, off + 11) == 255)) ? 1 : 0;

fn val_v4_pdu(s:ints, ln:int) -> ints =
  ln != 20 ? w(s, 1002, 4) :
  (r(s, 11) != 0 ? w(s, 1002, 5) :
  ((r(s, 8) != 0 && r(s, 8) != 1) ? w(s, 1002, 7) :
  ((r(s, 9) > r(s, 10) || r(s, 10) > 32) ? w(s, 1002, 6) :
  ((r(s, 8) == 1 && be32(s, 16) == 0) ? w(s, 1002, 8) :
  (is_bogon_v4(s, 12) == 1 ? w(s, 1002, 9) : w(s, 1002, 0))))));

fn val_v6_pdu(s:ints, ln:int) -> ints =
  ln != 32 ? w(s, 1002, 4) :
  (r(s, 11) != 0 ? w(s, 1002, 5) :
  ((r(s, 8) != 0 && r(s, 8) != 1) ? w(s, 1002, 7) :
  ((r(s, 9) > r(s, 10) || r(s, 10) > 128) ? w(s, 1002, 6) :
  ((r(s, 8) == 1 && be32(s, 28) == 0) ? w(s, 1002, 8) :
  (is_bogon_v6(s, 12) == 1 ? w(s, 1002, 10) : w(s, 1002, 0))))));

fn val_err_pdu(s:ints, ln:int) -> ints =
  ln < 16 ? w(s, 1002, 4) :
  (12 + be32(s, 8) > ln ? w(s, 1002, 4) :
  ((16 + be32(s, 8) + be32(s, 12 + be32(s, 8)) != ln) ? w(s, 1002, 4) : w(s, 1002, 0)));

fn val_rtr_type(s:ints, ptype:int, ln:int) -> ints =
  (ptype == 0 || ptype == 1) ? (ln == 12 ? w(s, 1002, 0) : w(s, 1002, 4)) :
  ((ptype == 2 || ptype == 3 || ptype == 8) ? (ln == 8 ? w(s, 1002, 0) : w(s, 1002, 4)) :
  (ptype == 4 ? val_v4_pdu(s, ln) :
  (ptype == 6 ? val_v6_pdu(s, ln) :
  (ptype == 7 ? (ln == 24 ? w(s, 1002, 0) : w(s, 1002, 4)) :
  (ptype == 10 ? val_err_pdu(s, ln) : w(s, 1002, 3))))));

fn validate_rtr(s:ints, n:int) -> ints =
  n < 8 ? w(s, 1002, 1) :
  ((r(s, 0) != 1 && r(s, 0) != 2) ? w(s, 1002, 2) :
  (be32(s, 4) != n ? w(s, 1002, 4) :
    val_rtr_type(s, r(s, 1), be32(s, 4))));

fn v4_byte_match(a:int, b:int, bits:int) -> int =
  bits <= 0 ? 1 : (bits >= 8 ? (a == b ? 1 : 0) : (((a >> (8 - bits)) == (b >> (8 - bits))) ? 1 : 0));

fn v4_covers(s:ints, roa_off:int, rt_off:int, plen:int) -> int =
  (v4_byte_match(r(s, roa_off), r(s, rt_off), plen) == 1 &&
   v4_byte_match(r(s, roa_off + 1), r(s, rt_off + 1), plen - 8) == 1 &&
   v4_byte_match(r(s, roa_off + 2), r(s, rt_off + 2), plen - 16) == 1 &&
   v4_byte_match(r(s, roa_off + 3), r(s, rt_off + 3), plen - 24) == 1) ? 1 : 0;

fn validate_roa(s:ints, n:int) -> ints =
  n != 19 ? w(s, 1002, 4) :
  ((r(s, 14) < r(s, 4) || v4_covers(s, 0, 10, r(s, 4)) == 0) ? w(s, 1002, 32) :
  ((be32(s, 6) == 0 || r(s, 14) > r(s, 5) || be32(s, 15) != be32(s, 6)) ? w(s, 1002, 31) : w(s, 1002, 30)));

fn dispatch(s:ints, mode:int, n:int) -> ints =
  mode == 0 ? validate_rtr(s, n) : validate_roa(s, n);

fn record_chk(s:ints, idx:int, exp:int) -> ints =
  r(s, 1002) == exp ?
    w(w(w(s, 1051, r(s, 1051) + 1), 1052, r(s, 1052) + 1), 1054, (exp != 0 && exp != 30) ? r(s, 1054) + 1 : r(s, 1054)) :
    w(w(s, 1052, r(s, 1052) + 1), 1053, idx);

fn run_chk(s:ints, idx:int, mode:int, n:int, exp:int) -> ints =
  record_chk(dispatch(s, mode, n), idx, exp);

fn pkt_1(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 12), 8, 0), 9, 0), 10, 0), 11, 42);
fn chk_1(s:ints) -> ints = run_chk(pkt_1(s), 1, 0, 12, 0);
fn pkt_2(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 2), 1, 0), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 12), 8, 0), 9, 0), 10, 0), 11, 42);
fn chk_2(s:ints) -> ints = run_chk(pkt_2(s), 2, 0, 12, 0);
fn pkt_3(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 1), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 12), 8, 0), 9, 0), 10, 0), 11, 42);
fn chk_3(s:ints) -> ints = run_chk(pkt_3(s), 3, 0, 12, 0);
fn pkt_4(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 2), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_4(s:ints) -> ints = run_chk(pkt_4(s), 4, 0, 8, 0);
fn pkt_5(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 2), 1, 2), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_5(s:ints) -> ints = run_chk(pkt_5(s), 5, 0, 8, 0);
fn pkt_6(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 3), 2, 0), 3, 7), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_6(s:ints) -> ints = run_chk(pkt_6(s), 6, 0, 8, 0);
fn pkt_7(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 4), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 20), 8, 1), 9, 24), 10, 24), 11, 0), 12, 198), 13, 51), 14, 100), 15, 0), 16, 0), 17, 0), 18, 251), 19, 240);
fn chk_7(s:ints) -> ints = run_chk(pkt_7(s), 7, 0, 20, 0);
fn pkt_8(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 2), 1, 4), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 20), 8, 0), 9, 24), 10, 28), 11, 0), 12, 198), 13, 51), 14, 100), 15, 0), 16, 0), 17, 0), 18, 0), 19, 0);
fn chk_8(s:ints) -> ints = run_chk(pkt_8(s), 8, 0, 20, 0);
fn pkt_9(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 6), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 32), 8, 1), 9, 32), 10, 48), 11, 0), 12, 32), 13, 1), 14, 13), 15, 184), 16, 0), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 0), 28, 0), 29, 0), 30, 251), 31, 241);
fn chk_9(s:ints) -> ints = run_chk(pkt_9(s), 9, 0, 32, 0);
fn pkt_10(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 7), 2, 0), 3, 7), 4, 0), 5, 0), 6, 0), 7, 24), 8, 0), 9, 0), 10, 0), 11, 99), 12, 0), 13, 0), 14, 14), 15, 16), 16, 0), 17, 0), 18, 2), 19, 88), 20, 0), 21, 0), 22, 28), 23, 32);
fn chk_10(s:ints) -> ints = run_chk(pkt_10(s), 10, 0, 24, 0);
fn pkt_11(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 2), 1, 8), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_11(s:ints) -> ints = run_chk(pkt_11(s), 11, 0, 8, 0);
fn pkt_12(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 10), 2, 0), 3, 2), 4, 0), 5, 0), 6, 0), 7, 27), 8, 0), 9, 0), 10, 0), 11, 8), 12, 1), 13, 2), 14, 0), 15, 0), 16, 0), 17, 0), 18, 0), 19, 8), 20, 0), 21, 0), 22, 0), 23, 3), 24, 98), 25, 97), 26, 100);
fn chk_12(s:ints) -> ints = run_chk(pkt_12(s), 12, 0, 27, 0);
fn pkt_13(s:ints) -> ints = s;
fn chk_13(s:ints) -> ints = run_chk(pkt_13(s), 13, 0, 0, 1);
fn pkt_14(s:ints) -> ints = w(w(w(w(w(w(s, 0, 1), 1, 2), 2, 0), 3, 0), 4, 0), 5, 0);
fn chk_14(s:ints) -> ints = run_chk(pkt_14(s), 14, 0, 6, 1);
fn pkt_15(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 0), 1, 2), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_15(s:ints) -> ints = run_chk(pkt_15(s), 15, 0, 8, 2);
fn pkt_16(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 3), 1, 2), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_16(s:ints) -> ints = run_chk(pkt_16(s), 16, 0, 8, 2);
fn pkt_17(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 5), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_17(s:ints) -> ints = run_chk(pkt_17(s), 17, 0, 8, 3);
fn pkt_18(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 9), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_18(s:ints) -> ints = run_chk(pkt_18(s), 18, 0, 8, 3);
fn pkt_19(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 1), 1, 0), 2, 0), 3, 1), 4, 0), 5, 0), 6, 0), 7, 8);
fn chk_19(s:ints) -> ints = run_chk(pkt_19(s), 19, 0, 8, 4);
fn pkt_20(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 2), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 12), 8, 0), 9, 0), 10, 0), 11, 0);
fn chk_20(s:ints) -> ints = run_chk(pkt_20(s), 20, 0, 12, 4);
fn pkt_21(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 4), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 24), 8, 1), 9, 24), 10, 24), 11, 0), 12, 198), 13, 51), 14, 100), 15, 0), 16, 0), 17, 0), 18, 251), 19, 240);
fn chk_21(s:ints) -> ints = run_chk(pkt_21(s), 21, 0, 20, 4);
fn pkt_22(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 10), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 16), 8, 0), 9, 0), 10, 0), 11, 4), 12, 0), 13, 0), 14, 0), 15, 0);
fn chk_22(s:ints) -> ints = run_chk(pkt_22(s), 22, 0, 16, 4);
fn pkt_23(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 4), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 20), 8, 1), 9, 24), 10, 24), 11, 1), 12, 198), 13, 51), 14, 100), 15, 0), 16, 0), 17, 0), 18, 251), 19, 240);
fn chk_23(s:ints) -> ints = run_chk(pkt_23(s), 23, 0, 20, 5);
fn pkt_24(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 6), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 32), 8, 1), 9, 32), 10, 48), 11, 2), 12, 32), 13, 1), 14, 13), 15, 184), 16, 0), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 0), 28, 0), 29, 0), 30, 251), 31, 241);
fn chk_24(s:ints) -> ints = run_chk(pkt_24(s), 24, 0, 32, 5);
fn pkt_25(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 4), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 20), 8, 1), 9, 25), 10, 24), 11, 0), 12, 198), 13, 51), 14, 100), 15, 0), 16, 0), 17, 0), 18, 251), 19, 240);
fn chk_25(s:ints) -> ints = run_chk(pkt_25(s), 25, 0, 20, 6);
fn pkt_26(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 4), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 20), 8, 1), 9, 24), 10, 33), 11, 0), 12, 198), 13, 51), 14, 100), 15, 0), 16, 0), 17, 0), 18, 251), 19, 240);
fn chk_26(s:ints) -> ints = run_chk(pkt_26(s), 26, 0, 20, 6);
fn pkt_27(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 6), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 32), 8, 1), 9, 49), 10, 48), 11, 0), 12, 32), 13, 1), 14, 13), 15, 184), 16, 0), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 0), 28, 0), 29, 0), 30, 251), 31, 241);
fn chk_27(s:ints) -> ints = run_chk(pkt_27(s), 27, 0, 32, 6);
fn pkt_28(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 6), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 32), 8, 1), 9, 32), 10, 129), 11, 0), 12, 32), 13, 1), 14, 13), 15, 184), 16, 0), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 0), 28, 0), 29, 0), 30, 251), 31, 241);
fn chk_28(s:ints) -> ints = run_chk(pkt_28(s), 28, 0, 32, 6);
fn pkt_29(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 4), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 20), 8, 2), 9, 24), 10, 24), 11, 0), 12, 198), 13, 51), 14, 100), 15, 0), 16, 0), 17, 0), 18, 251), 19, 240);
fn chk_29(s:ints) -> ints = run_chk(pkt_29(s), 29, 0, 20, 7);
fn pkt_30(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 4), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 20), 8, 1), 9, 24), 10, 24), 11, 0), 12, 198), 13, 51), 14, 100), 15, 0), 16, 0), 17, 0), 18, 0), 19, 0);
fn chk_30(s:ints) -> ints = run_chk(pkt_30(s), 30, 0, 20, 8);
fn pkt_31(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 4), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 20), 8, 1), 9, 8), 10, 8), 11, 0), 12, 0), 13, 0), 14, 0), 15, 0), 16, 0), 17, 0), 18, 251), 19, 240);
fn chk_31(s:ints) -> ints = run_chk(pkt_31(s), 31, 0, 20, 9);
fn pkt_32(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 4), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 20), 8, 1), 9, 8), 10, 8), 11, 0), 12, 10), 13, 0), 14, 0), 15, 0), 16, 0), 17, 0), 18, 251), 19, 240);
fn chk_32(s:ints) -> ints = run_chk(pkt_32(s), 32, 0, 20, 9);
fn pkt_33(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 4), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 20), 8, 1), 9, 8), 10, 8), 11, 0), 12, 127), 13, 0), 14, 0), 15, 0), 16, 0), 17, 0), 18, 251), 19, 240);
fn chk_33(s:ints) -> ints = run_chk(pkt_33(s), 33, 0, 20, 9);
fn pkt_34(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 4), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 20), 8, 1), 9, 16), 10, 16), 11, 0), 12, 192), 13, 168), 14, 0), 15, 0), 16, 0), 17, 0), 18, 251), 19, 240);
fn chk_34(s:ints) -> ints = run_chk(pkt_34(s), 34, 0, 20, 9);
fn pkt_35(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 4), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 20), 8, 1), 9, 4), 10, 4), 11, 0), 12, 224), 13, 0), 14, 0), 15, 0), 16, 0), 17, 0), 18, 251), 19, 240);
fn chk_35(s:ints) -> ints = run_chk(pkt_35(s), 35, 0, 20, 9);
fn pkt_36(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 6), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 32), 8, 1), 9, 128), 10, 128), 11, 0), 12, 0), 13, 0), 14, 0), 15, 0), 16, 0), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 1), 28, 0), 29, 0), 30, 251), 31, 241);
fn chk_36(s:ints) -> ints = run_chk(pkt_36(s), 36, 0, 32, 10);
fn pkt_37(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 1), 1, 6), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 32), 8, 1), 9, 10), 10, 10), 11, 0), 12, 254), 13, 128), 14, 0), 15, 0), 16, 0), 17, 0), 18, 0), 19, 0), 20, 0), 21, 0), 22, 0), 23, 0), 24, 0), 25, 0), 26, 0), 27, 0), 28, 0), 29, 0), 30, 251), 31, 241);
fn chk_37(s:ints) -> ints = run_chk(pkt_37(s), 37, 0, 32, 10);
fn pkt_38(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 198), 1, 51), 2, 100), 3, 0), 4, 24), 5, 25), 6, 0), 7, 0), 8, 251), 9, 240), 10, 198), 11, 51), 12, 100), 13, 128), 14, 25), 15, 0), 16, 0), 17, 251), 18, 240);
fn chk_38(s:ints) -> ints = run_chk(pkt_38(s), 38, 1, 19, 30);
fn pkt_39(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 198), 1, 51), 2, 100), 3, 0), 4, 24), 5, 24), 6, 0), 7, 0), 8, 251), 9, 240), 10, 198), 11, 51), 12, 100), 13, 128), 14, 25), 15, 0), 16, 0), 17, 251), 18, 240);
fn chk_39(s:ints) -> ints = run_chk(pkt_39(s), 39, 1, 19, 31);
fn pkt_40(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 198), 1, 51), 2, 100), 3, 0), 4, 24), 5, 25), 6, 0), 7, 0), 8, 251), 9, 240), 10, 198), 11, 51), 12, 100), 13, 128), 14, 25), 15, 0), 16, 0), 17, 251), 18, 243);
fn chk_40(s:ints) -> ints = run_chk(pkt_40(s), 40, 1, 19, 31);
fn pkt_41(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 198), 1, 51), 2, 100), 3, 0), 4, 24), 5, 25), 6, 0), 7, 0), 8, 0), 9, 0), 10, 198), 11, 51), 12, 100), 13, 128), 14, 25), 15, 0), 16, 0), 17, 251), 18, 240);
fn chk_41(s:ints) -> ints = run_chk(pkt_41(s), 41, 1, 19, 31);
fn pkt_42(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 198), 1, 51), 2, 100), 3, 0), 4, 24), 5, 25), 6, 0), 7, 0), 8, 251), 9, 240), 10, 203), 11, 0), 12, 113), 13, 0), 14, 24), 15, 0), 16, 0), 17, 251), 18, 240);
fn chk_42(s:ints) -> ints = run_chk(pkt_42(s), 42, 1, 19, 32);

fn run_all(s:ints) -> ints = chk_42(chk_41(chk_40(chk_39(chk_38(chk_37(chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(chk_10(chk_9(chk_8(chk_7(chk_6(chk_5(chk_4(chk_3(chk_2(chk_1(w(w(w(w(s, 1051, 0), 1052, 0), 1053, 0), 1054, 0)))))))))))))))))))))))))))))))))))))))))));

fn write_summary(s:ints) -> ints =
  w(w(w(w(w(w(w(w(s, 7936, 0), 7937, r(s, 1051)), 7938, r(s, 1052)), 7939, r(s, 1053)), 7940, r(s, 1054)), 7941, 1), 7942, 1381257778), 7943, r(s, 1051) == r(s, 1052) ? 1 : 0);

fn main(s:ints) -> ints = write_summary(run_all(s));
