fn g(s: ints, i: int) -> int = ints_get(s, i, 0);
fn wr(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);
fn key_id(ln: int, hv1: int, hv2: int) -> int = ((ln == 7 && hv1 == 10870603 && hv2 == 8954940) ? 0 : ((ln == 12 && hv1 == 9535825 && hv2 == 960299) ? 1 : ((ln == 12 && hv1 == 10132543 && hv2 == 1974653) ? 2 : ((ln == 13 && hv1 == 15946891 && hv2 == 13232742) ? 3 : ((ln == 18 && hv1 == 13295266 && hv2 == 16256408) ? 4 : ((ln == 7 && hv1 == 9955719 && hv2 == 13225582) ? 5 : ((ln == 9 && hv1 == 10493549 && hv2 == 5707924) ? 6 : ((ln == 5 && hv1 == 10732769 && hv2 == 3537692) ? 7 : ((ln == 10 && hv1 == 1540870 && hv2 == 11500148) ? 8 : ((ln == 9 && hv1 == 11100301 && hv2 == 13453230) ? 9 : ((ln == 5 && hv1 == 7742120 && hv2 == 14313189) ? 10 : ((ln == 11 && hv1 == 3507196 && hv2 == 5669733) ? 11 : -1))))))))))));
fn key_bit(k: int) -> int = ((k == 0) ? 1 : ((k == 1) ? 2 : ((k == 2) ? 4 : ((k == 3) ? 8 : ((k == 4) ? 16 : ((k == 5) ? 32 : ((k == 6) ? 64 : ((k == 7) ? 128 : ((k == 8) ? 256 : ((k == 9) ? 512 : ((k == 10) ? 1024 : ((k == 11) ? 2048 : 0))))))))))));
fn is_bad_ctrl(b: int) -> int = ((b == 13 || b == 10) ? 0 : ((b < 32 || b == 127 || b > 126) ? 1 : 0));
fn init_parser(s: ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2000, 0), 2001, 0), 2002, 0), 2003, 0), 2004, 0), 2005, 0), 2006, 0), 2007, 0), 2008, 0), 2009, 0);
fn next_state(st0: int, is_cr: int, is_lf: int, is_sp: int, is_hash: int, is_eq: int) -> int = (is_cr == 1 ? st0 : (is_lf == 1 ? 0 : (st0 == 0 ? (is_sp == 1 ? 0 : (is_hash == 1 ? 4 : 1)) : (st0 == 1 ? (is_sp == 1 ? 2 : (is_eq == 1 ? 3 : 1)) : (st0 == 2 ? (is_sp == 1 ? 2 : (is_eq == 1 ? 3 : 2)) : (st0 == 3 ? 3 : 4))))));
fn step_main(s: ints, i: int, p: int) -> ints =
  let b = g(s, i) in
  let err0 = g(s, 2000) in
  let st0 = g(s, 2001) in
  let seen0 = g(s, 2002) in
  let pend0 = g(s, 2003) in
  let klen0 = g(s, 2004) in
  let kh10 = g(s, 2005) in
  let kh20 = g(s, 2006) in
  let pcr0 = g(s, 2007) in
  let vns0 = g(s, 2009) in
  let cr_bad = ((pcr0 == 1 && b != 10) ? 1 : 0) in
  let ctrl_bad = is_bad_ctrl(b) in
  let is_cr = (b == 13 ? 1 : 0) in
  let is_lf = (b == 10 ? 1 : 0) in
  let is_sp = (b == 32 ? 1 : 0) in
  let is_hash = (b == 35 ? 1 : 0) in
  let is_eq = (b == 61 ? 1 : 0) in
  let lf_bad = ((is_lf == 1 && (st0 == 1 || st0 == 2 || (st0 == 3 && vns0 == 0))) ? 1 : 0) in
  let key_done_eq = ((is_lf == 0 && is_cr == 0 && is_eq == 1 && (st0 == 1 || st0 == 2)) ? 1 : 0) in
  let kid = (key_done_eq == 1 ? key_id(klen0, kh10, kh20) : -1) in
  let kbit = ((key_done_eq == 1 && kid >= 0) ? key_bit(kid) : 0) in
  let dup_bad = ((key_done_eq == 1 && (kid < 0 || (seen0 & kbit) != 0)) ? 1 : 0) in
  let st0_eq_bad = ((is_lf == 0 && is_cr == 0 && st0 == 0 && is_eq == 1) ? 1 : 0) in
  let st2_bad = ((is_lf == 0 && is_cr == 0 && st0 == 2 && is_sp == 0 && is_eq == 0) ? 1 : 0) in
  let err1 = ((err0 != 0 || cr_bad != 0 || ctrl_bad != 0 || lf_bad != 0 || dup_bad != 0 || st0_eq_bad != 0 || st2_bad != 0) ? 1 : 0) in
  let st_next = next_state(st0, is_cr, is_lf, is_sp, is_hash, is_eq) in
  let seen_next = (is_lf == 1 ? (seen0 | pend0) : seen0) in
  let pend_next = (is_lf == 1 ? 0 : ((key_done_eq == 1 && kid >= 0) ? kbit : pend0)) in
  let add_kbyte = ((is_lf == 0 && is_cr == 0 && ((st0 == 0 && is_sp == 0 && is_hash == 0 && is_eq == 0) || (st0 == 1 && is_sp == 0 && is_eq == 0))) ? 1 : 0) in
  let klen_next = (is_lf == 1 ? 0 : (add_kbyte == 1 ? (klen0 + 1) : klen0)) in
  let kh1_next = (is_lf == 1 ? 0 : (add_kbyte == 1 ? (((kh10 * 31) + b) & 16777215) : kh10)) in
  let kh2_next = (is_lf == 1 ? 0 : (add_kbyte == 1 ? (((kh20 * 37) + b + 7) & 16777215) : kh20)) in
  let vns_next = (is_lf == 1 ? 0 : ((st0 == 3 && is_cr == 0 && is_sp == 0) ? 1 : vns0)) in
  wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2000, err1), 2001, st_next), 2002, seen_next), 2003, pend_next), 2004, klen_next), 2005, kh1_next), 2006, kh2_next), 2007, is_cr), 2009, vns_next);
fn finalize_verdict(s: ints) -> ints =
  let err0 = g(s, 2000) in
  let st0 = g(s, 2001) in
  let pcr0 = g(s, 2007) in
  let vns0 = g(s, 2009) in
  let eof_bad = ((pcr0 == 1 || st0 == 1 || st0 == 2 || (st0 == 3 && vns0 == 0)) ? 1 : 0) in
  let ok = ((err0 == 0 && eof_bad == 0) ? 1 : 0) in
  wr(s, 2008, ok);
fn run_vec(s: ints, ln: int) -> ints = finalize_verdict(iterate(step_main, ln, init_parser(s), 0));
fn record_one(s: ints, tid: int, exp: int) -> ints =
  let got = g(s, 2008) in
  let ok = (got == exp ? 1 : 0) in
  let p0 = g(s, 2010) in
  let f0 = g(s, 2011) in
  let t0 = g(s, 2012) in
  let ff0 = g(s, 2013) in
  let fg0 = g(s, 2014) in
  let fe0 = g(s, 2015) in
  let p1 = (ok == 1 ? (p0 + 1) : p0) in
  let f1 = (ok == 0 ? (f0 + 1) : f0) in
  let ff1 = ((ok == 0 && ff0 < 0) ? tid : ff0) in
  let fg1 = ((ok == 0 && ff0 < 0) ? got : fg0) in
  let fe1 = ((ok == 0 && ff0 < 0) ? exp : fe0) in
  wr(wr(wr(wr(wr(wr(s, 2010, p1), 2011, f1), 2012, t0 + 1), 2013, ff1), 2014, fg1), 2015, fe1);
fn vec_0(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 61), 8, 118), 9, 97), 10, 108), 11, 48), 12, 10), 13), 0, 1);
fn vec_1(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 95), 8, 97), 9, 114), 10, 103), 11, 115), 12, 61), 13, 118), 14, 97), 15, 108), 16, 48), 17, 10), 18), 1, 1);
fn vec_2(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 95), 8, 117), 9, 115), 10, 101), 11, 114), 12, 61), 13, 118), 14, 97), 15, 108), 16, 48), 17, 10), 18), 2, 1);
fn vec_3(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 95), 8, 103), 9, 114), 10, 111), 11, 117), 12, 112), 13, 61), 14, 118), 15, 97), 16, 108), 17, 48), 18, 10), 19), 3, 1);
fn vec_4(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 95), 8, 98), 9, 97), 10, 99), 11, 107), 12, 103), 13, 114), 14, 111), 15, 117), 16, 110), 17, 100), 18, 61), 19, 118), 20, 97), 21, 108), 22, 48), 23, 10), 24), 4, 1);
fn vec_5(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 105), 2, 100), 3, 102), 4, 105), 5, 108), 6, 101), 7, 61), 8, 118), 9, 97), 10, 108), 11, 48), 12, 10), 13), 5, 1);
fn vec_6(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 100), 1, 105), 2, 114), 3, 101), 4, 99), 5, 116), 6, 111), 7, 114), 8, 121), 9, 61), 10, 118), 11, 97), 12, 108), 13, 48), 14, 10), 15), 6, 1);
fn vec_7(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 117), 1, 109), 2, 97), 3, 115), 4, 107), 5, 61), 6, 118), 7, 97), 8, 108), 9, 48), 10, 10), 11), 7, 1);
fn vec_8(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 111), 1, 117), 2, 116), 3, 112), 4, 117), 5, 116), 6, 95), 7, 108), 8, 111), 9, 103), 10, 61), 11, 118), 12, 97), 13, 108), 14, 48), 15, 10), 16), 8, 1);
fn vec_9(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 101), 1, 114), 2, 114), 3, 111), 4, 114), 5, 95), 6, 108), 7, 111), 8, 103), 9, 61), 10, 118), 11, 97), 12, 108), 13, 48), 14, 10), 15), 9, 1);
fn vec_10(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 101), 2, 116), 3, 114), 4, 121), 5, 61), 6, 118), 7, 97), 8, 108), 9, 48), 10, 10), 11), 10, 1);
fn vec_11(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 100), 1, 101), 2, 115), 3, 99), 4, 114), 5, 105), 6, 112), 7, 116), 8, 105), 9, 111), 10, 110), 11, 61), 12, 118), 13, 97), 14, 108), 15, 48), 16, 10), 17), 11, 1);
fn vec_12(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 79), 3, 112), 4, 101), 5, 110), 6, 82), 7, 67), 8, 32), 9, 115), 10, 101), 11, 114), 12, 118), 13, 105), 14, 99), 15, 101), 16, 32), 17, 99), 18, 111), 19, 110), 20, 102), 21, 46), 22, 100), 23, 10), 24, 10), 25, 99), 26, 111), 27, 109), 28, 109), 29, 97), 30, 110), 31, 100), 32, 61), 33, 47), 34, 117), 35, 115), 36, 114), 37, 47), 38, 115), 39, 98), 40, 105), 41, 110), 42, 47), 43, 110), 44, 103), 45, 105), 46, 110), 47, 120), 48, 10), 49, 99), 50, 111), 51, 109), 52, 109), 53, 97), 54, 110), 55, 100), 56, 95), 57, 97), 58, 114), 59, 103), 60, 115), 61, 61), 62, 45), 63, 103), 64, 32), 65, 100), 66, 97), 67, 101), 68, 109), 69, 111), 70, 110), 71, 45), 72, 111), 73, 102), 74, 102), 75, 10), 76, 99), 77, 111), 78, 109), 79, 109), 80, 97), 81, 110), 82, 100), 83, 95), 84, 117), 85, 115), 86, 101), 87, 114), 88, 61), 89, 110), 90, 103), 91, 105), 92, 110), 93, 120), 94, 10), 95, 99), 96, 111), 97, 109), 98, 109), 99, 97), 100, 110), 101, 100), 102, 95), 103, 103), 104, 114), 105, 111), 106, 117), 107, 112), 108, 61), 109, 110), 110, 103), 111, 105), 112, 110), 113, 120), 114, 10), 115, 99), 116, 111), 117, 109), 118, 109), 119, 97), 120, 110), 121, 100), 122, 95), 123, 98), 124, 97), 125, 99), 126, 107), 127, 103), 128, 114), 129, 111), 130, 117), 131, 110), 132, 100), 133, 61), 134, 116), 135, 114), 136, 117), 137, 101), 138, 10), 139, 112), 140, 105), 141, 100), 142, 102), 143, 105), 144, 108), 145, 101), 146, 61), 147, 47), 148, 114), 149, 117), 150, 110), 151, 47), 152, 110), 153, 103), 154, 105), 155, 110), 156, 120), 157, 46), 158, 112), 159, 105), 160, 100), 161, 10), 162, 100), 163, 105), 164, 114), 165, 101), 166, 99), 167, 116), 168, 111), 169, 114), 170, 121), 171, 61), 172, 47), 173, 118), 174, 97), 175, 114), 176, 47), 177, 119), 178, 119), 179, 119), 180, 10), 181, 117), 182, 109), 183, 97), 184, 115), 185, 107), 186, 61), 187, 48), 188, 48), 189, 50), 190, 55), 191, 10), 192, 111), 193, 117), 194, 116), 195, 112), 196, 117), 197, 116), 198, 95), 199, 108), 200, 111), 201, 103), 202, 61), 203, 47), 204, 118), 205, 97), 206, 114), 207, 47), 208, 108), 209, 111), 210, 103), 211, 47), 212, 110), 213, 103), 214, 105), 215, 110), 216, 120), 217, 46), 218, 111), 219, 117), 220, 116), 221, 10), 222, 101), 223, 114), 224, 114), 225, 111), 226, 114), 227, 95), 228, 108), 229, 111), 230, 103), 231, 61), 232, 47), 233, 118), 234, 97), 235, 114), 236, 47), 237, 108), 238, 111), 239, 103), 240, 47), 241, 110), 242, 103), 243, 105), 244, 110), 245, 120), 246, 46), 247, 101), 248, 114), 249, 114), 250, 10), 251, 114), 252, 101), 253, 116), 254, 114), 255, 121), 256, 61), 257, 84), 258, 69), 259, 82), 260, 77), 261, 47), 262, 51), 263, 48), 264, 47), 265, 75), 266, 73), 267, 76), 268, 76), 269, 47), 270, 53), 271, 10), 272, 100), 273, 101), 274, 115), 275, 99), 276, 114), 277, 105), 278, 112), 279, 116), 280, 105), 281, 111), 282, 110), 283, 61), 284, 78), 285, 103), 286, 105), 287, 110), 288, 120), 289, 32), 290, 72), 291, 84), 292, 84), 293, 80), 294, 32), 295, 115), 296, 101), 297, 114), 298, 118), 299, 101), 300, 114), 301, 10), 302), 12, 1);
fn vec_13(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 104), 3, 101), 4, 97), 5, 100), 6, 101), 7, 114), 8, 13), 9, 10), 10, 99), 11, 111), 12, 109), 13, 109), 14, 97), 15, 110), 16, 100), 17, 61), 18, 47), 19, 98), 20, 105), 21, 110), 22, 47), 23, 97), 24, 112), 25, 112), 26, 13), 27, 10), 28, 112), 29, 105), 30, 100), 31, 102), 32, 105), 33, 108), 34, 101), 35, 61), 36, 47), 37, 114), 38, 117), 39, 110), 40, 47), 41, 97), 42, 112), 43, 112), 44, 46), 45, 112), 46, 105), 47, 100), 48, 13), 49, 10), 50, 117), 51, 109), 52, 97), 53, 115), 54, 107), 55, 61), 56, 48), 57, 48), 58, 50), 59, 50), 60, 13), 61, 10), 62), 13, 1);
fn vec_14(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 32), 8, 61), 9, 32), 10, 47), 11, 98), 12, 105), 13, 110), 14, 47), 15, 97), 16, 112), 17, 112), 18, 10), 19, 114), 20, 101), 21, 116), 22, 114), 23, 121), 24, 32), 25, 61), 26, 32), 27, 49), 28, 48), 29, 10), 30), 14, 1);
fn vec_15(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 32), 1, 32), 2, 35), 3, 32), 4, 105), 5, 110), 6, 100), 7, 101), 8, 110), 9, 116), 10, 101), 11, 100), 12, 10), 13, 32), 14, 32), 15, 100), 16, 101), 17, 115), 18, 99), 19, 114), 20, 105), 21, 112), 22, 116), 23, 105), 24, 111), 25, 110), 26, 61), 27, 100), 28, 101), 29, 109), 30, 111), 31, 10), 32), 15, 1);
fn vec_16(s: ints) -> ints = record_one(run_vec(s, 0), 16, 1);
fn vec_17(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 111), 3, 110), 4, 101), 5, 10), 6, 10), 7, 35), 8, 32), 9, 116), 10, 119), 11, 111), 12, 13), 13, 10), 14, 32), 15, 32), 16, 32), 17, 10), 18), 17, 1);
fn vec_18(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 61), 8, 47), 9, 98), 10, 105), 11, 110), 12, 47), 13, 97), 14, 112), 15, 112), 16), 18, 1);
fn vec_19(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 61), 8, 47), 9, 98), 10, 105), 11, 110), 12, 47), 13, 97), 14, 13), 15, 10), 16, 99), 17, 111), 18, 109), 19, 109), 20, 97), 21, 110), 22, 100), 23, 95), 24, 117), 25, 115), 26, 101), 27, 114), 28, 61), 29, 114), 30, 111), 31, 111), 32, 116), 33, 10), 34, 100), 35, 105), 36, 114), 37, 101), 38, 99), 39, 116), 40, 111), 41, 114), 42, 121), 43, 61), 44, 47), 45, 116), 46, 109), 47, 112), 48, 13), 49, 10), 50), 19, 1);
fn vec_20(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 117), 1, 109), 2, 97), 3, 115), 4, 107), 5, 61), 6, 48), 7, 48), 8, 55), 9, 55), 10, 32), 11, 32), 12, 32), 13, 10), 14), 20, 1);
fn vec_21(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 95), 8, 97), 9, 114), 10, 103), 11, 115), 12, 61), 13, 34), 14, 45), 15, 45), 16, 112), 17, 111), 18, 114), 19, 116), 20, 32), 21, 56), 22, 48), 23, 56), 24, 48), 25, 32), 26, 45), 27, 45), 28, 119), 29, 111), 30, 114), 31, 107), 32, 101), 33, 114), 34, 115), 35, 32), 36, 52), 37, 34), 38, 10), 39), 21, 1);
fn vec_22(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 117), 1, 110), 2, 107), 3, 110), 4, 111), 5, 119), 6, 110), 7, 61), 8, 49), 9, 10), 10), 22, 0);
fn vec_23(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 32), 8, 47), 9, 98), 10, 105), 11, 110), 12, 47), 13, 97), 14, 112), 15, 112), 16, 10), 17), 23, 0);
fn vec_24(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 61), 8, 10), 9), 24, 0);
fn vec_25(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 61), 8, 32), 9, 32), 10, 32), 11, 10), 12), 25, 0);
fn vec_26(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 61), 8, 47), 9, 97), 10, 10), 11, 99), 12, 111), 13, 109), 14, 109), 15, 97), 16, 110), 17, 100), 18, 61), 19, 47), 20, 98), 21, 10), 22), 26, 0);
fn vec_27(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 95), 8, 97), 9, 114), 10, 103), 11, 115), 12, 61), 13, 97), 14, 10), 15, 112), 16, 105), 17, 100), 18, 102), 19, 105), 20, 108), 21, 101), 22, 61), 23, 47), 24, 120), 25, 10), 26, 99), 27, 111), 28, 109), 29, 109), 30, 97), 31, 110), 32, 100), 33, 95), 34, 97), 35, 114), 36, 103), 37, 115), 38, 61), 39, 98), 40, 10), 41), 27, 0);
fn vec_28(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 95), 8, 117), 9, 115), 10, 101), 11, 114), 12, 61), 13, 97), 14, 13), 15, 10), 16, 117), 17, 109), 18, 97), 19, 115), 20, 107), 21, 61), 22, 48), 23, 48), 24, 50), 25, 50), 26, 13), 27, 10), 28, 99), 29, 111), 30, 109), 31, 109), 32, 97), 33, 110), 34, 100), 35, 95), 36, 117), 37, 115), 38, 101), 39, 114), 40, 61), 41, 98), 42, 13), 43, 10), 44), 28, 0);
fn vec_29(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 95), 8, 103), 9, 114), 10, 111), 11, 117), 12, 112), 13, 61), 14, 97), 15, 10), 16, 99), 17, 111), 18, 109), 19, 109), 20, 97), 21, 110), 22, 100), 23, 95), 24, 103), 25, 114), 26, 111), 27, 117), 28, 112), 29, 61), 30, 98), 31), 29, 0);
fn vec_30(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 95), 8, 98), 9, 97), 10, 99), 11, 107), 12, 103), 13, 114), 14, 111), 15, 117), 16, 110), 17, 100), 18, 61), 19, 116), 20, 114), 21, 117), 22, 101), 23, 10), 24, 99), 25, 111), 26, 109), 27, 109), 28, 97), 29, 110), 30, 100), 31, 95), 32, 98), 33, 97), 34, 99), 35, 107), 36, 103), 37, 114), 38, 111), 39, 117), 40, 110), 41, 100), 42, 61), 43, 102), 44, 97), 45, 108), 46, 115), 47, 101), 48, 10), 49), 30, 0);
fn vec_31(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 105), 2, 100), 3, 102), 4, 105), 5, 108), 6, 101), 7, 61), 8, 47), 9, 97), 10, 10), 11, 112), 12, 105), 13, 100), 14, 102), 15, 105), 16, 108), 17, 101), 18, 61), 19, 47), 20, 98), 21, 10), 22), 31, 0);
fn vec_32(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 100), 1, 105), 2, 114), 3, 101), 4, 99), 5, 116), 6, 111), 7, 114), 8, 121), 9, 61), 10, 47), 11, 97), 12, 10), 13, 100), 14, 105), 15, 114), 16, 101), 17, 99), 18, 116), 19, 111), 20, 114), 21, 121), 22, 61), 23, 47), 24, 98), 25, 10), 26), 32, 0);
fn vec_33(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 117), 1, 109), 2, 97), 3, 115), 4, 107), 5, 61), 6, 48), 7, 48), 8, 50), 9, 50), 10, 10), 11, 117), 12, 109), 13, 97), 14, 115), 15, 107), 16, 61), 17, 48), 18, 48), 19, 55), 20, 55), 21, 10), 22), 33, 0);
fn vec_34(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 111), 1, 117), 2, 116), 3, 112), 4, 117), 5, 116), 6, 95), 7, 108), 8, 111), 9, 103), 10, 61), 11, 47), 12, 97), 13, 10), 14, 111), 15, 117), 16, 116), 17, 112), 18, 117), 19, 116), 20, 95), 21, 108), 22, 111), 23, 103), 24, 61), 25, 47), 26, 98), 27, 10), 28), 34, 0);
fn vec_35(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 101), 1, 114), 2, 114), 3, 111), 4, 114), 5, 95), 6, 108), 7, 111), 8, 103), 9, 61), 10, 47), 11, 97), 12, 10), 13, 101), 14, 114), 15, 114), 16, 111), 17, 114), 18, 95), 19, 108), 20, 111), 21, 103), 22, 61), 23, 47), 24, 98), 25, 10), 26), 35, 0);
fn vec_36(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 101), 2, 116), 3, 114), 4, 121), 5, 61), 6, 53), 7, 10), 8, 114), 9, 101), 10, 116), 11, 114), 12, 121), 13, 61), 14, 49), 15, 48), 16, 10), 17), 36, 0);
fn vec_37(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 100), 1, 101), 2, 115), 3, 99), 4, 114), 5, 105), 6, 112), 7, 116), 8, 105), 9, 111), 10, 110), 11, 61), 12, 97), 13, 10), 14, 100), 15, 101), 16, 115), 17, 99), 18, 114), 19, 105), 20, 112), 21, 116), 22, 105), 23, 111), 24, 110), 25, 61), 26, 98), 27, 10), 28), 37, 0);
fn vec_38(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 61), 8, 47), 9, 97), 10, 0), 11, 10), 12), 38, 0);
fn vec_39(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 61), 8, 47), 9, 97), 10, 1), 11, 98), 12, 10), 13), 39, 0);
fn vec_40(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 9), 8, 61), 9, 47), 10, 97), 11, 10), 12), 40, 0);
fn vec_41(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 61), 8, 47), 9, 97), 10, 9), 11, 98), 12, 10), 13), 41, 0);
fn vec_42(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 98), 3, 97), 4, 100), 5, 9), 6, 99), 7, 111), 8, 109), 9, 109), 10, 101), 11, 110), 12, 116), 13, 10), 14), 42, 0);
fn vec_43(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 61), 8, 47), 9, 97), 10, 127), 11, 10), 12), 43, 0);
fn vec_44(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 61), 8, 47), 9, 97), 10, 13), 11, 114), 12, 101), 13, 116), 14, 114), 15, 121), 16, 61), 17, 53), 18, 10), 19), 44, 0);
fn vec_45(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 61), 8, 47), 9, 97), 10, 13), 11), 45, 0);
fn vec_46(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(s, 0, 61), 1, 118), 2, 97), 3, 108), 4, 10), 5), 46, 0);
fn vec_47(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 67), 1, 79), 2, 77), 3, 77), 4, 65), 5, 78), 6, 68), 7, 61), 8, 47), 9, 97), 10, 10), 11), 47, 0);
fn vec_48(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 61), 5, 47), 6, 97), 7, 10), 8), 48, 0);
fn vec_49(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 115), 8, 61), 9, 47), 10, 97), 11, 10), 12), 49, 0);
fn vec_50(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 109), 3, 109), 4, 97), 5, 110), 6, 100), 7, 61), 8, 195), 9, 169), 10, 10), 11), 50, 0);
fn run_all(s0: ints) -> ints =
  let st = wr(wr(wr(wr(wr(wr(s0, 2010, 0), 2011, 0), 2012, 0), 2013, -1), 2014, 0), 2015, 0) in
  let st = vec_0(st) in
  let st = vec_1(st) in
  let st = vec_2(st) in
  let st = vec_3(st) in
  let st = vec_4(st) in
  let st = vec_5(st) in
  let st = vec_6(st) in
  let st = vec_7(st) in
  let st = vec_8(st) in
  let st = vec_9(st) in
  let st = vec_10(st) in
  let st = vec_11(st) in
  let st = vec_12(st) in
  let st = vec_13(st) in
  let st = vec_14(st) in
  let st = vec_15(st) in
  let st = vec_16(st) in
  let st = vec_17(st) in
  let st = vec_18(st) in
  let st = vec_19(st) in
  let st = vec_20(st) in
  let st = vec_21(st) in
  let st = vec_22(st) in
  let st = vec_23(st) in
  let st = vec_24(st) in
  let st = vec_25(st) in
  let st = vec_26(st) in
  let st = vec_27(st) in
  let st = vec_28(st) in
  let st = vec_29(st) in
  let st = vec_30(st) in
  let st = vec_31(st) in
  let st = vec_32(st) in
  let st = vec_33(st) in
  let st = vec_34(st) in
  let st = vec_35(st) in
  let st = vec_36(st) in
  let st = vec_37(st) in
  let st = vec_38(st) in
  let st = vec_39(st) in
  let st = vec_40(st) in
  let st = vec_41(st) in
  let st = vec_42(st) in
  let st = vec_43(st) in
  let st = vec_44(st) in
  let st = vec_45(st) in
  let st = vec_46(st) in
  let st = vec_47(st) in
  let st = vec_48(st) in
  let st = vec_49(st) in
  let st = vec_50(st) in
  let p = g(st, 2010) in
  let f = g(st, 2011) in
  let t = g(st, 2012) in
  let ok = ((f == 0 && p == t) ? 1 : 0) in
  let ff = g(st, 2013) + 1 in
  let fg = g(st, 2014) in
  let fe = g(st, 2015) in
  wr(wr(wr(wr(wr(wr(wr(wr(st, 0, 1330795350), 1, p), 2, f), 3, t), 4, ok), 5, ff), 6, fg), 7, fe);
fn main(s: ints) -> ints = run_all(s);
