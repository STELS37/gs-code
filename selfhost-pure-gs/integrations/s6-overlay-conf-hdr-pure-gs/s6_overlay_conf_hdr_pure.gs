fn g(s: ints, i: int) -> int = ints_get(s, i, 0);
fn wr(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);
fn key_id(ln: int, hv1: int, hv2: int) -> int = ((ln == 4 && hv1 == 3575610 && hv2 == 6410062) ? 0 : ((ln == 2 && hv1 == 3739 && hv2 == 4707) ? 1 : ((ln == 4 && hv1 == 3089570 && hv2 == 5586192) ? 2 : ((ln == 3 && hv1 == 113291 && hv2 == 170354) ? 3 : ((ln == 6 && hv1 == 625811 && hv2 == 6630691) ? 4 : ((ln == 12 && hv1 == 13350926 && hv2 == 6566720) ? 5 : ((ln == 12 && hv1 == 13605490 && hv2 == 12041216) ? 6 : ((ln == 13 && hv1 == 6702806 && hv2 == 5230395) ? 7 : ((ln == 10 && hv1 == 1991303 && hv2 == 12782487) ? 8 : ((ln == 12 && hv1 == 535950 && hv2 == 16507940) ? 9 : ((ln == 15 && hv1 == 4399594 && hv2 == 10345693) ? 10 : ((ln == 15 && hv1 == 8650976 && hv2 == 14662343) ? 11 : -1))))))))))));
fn key_bit(k: int) -> int = ((k == 0) ? 1 : ((k == 1) ? 2 : ((k == 2) ? 4 : ((k == 3) ? 8 : ((k == 4) ? 16 : ((k == 5) ? 32 : ((k == 6) ? 64 : ((k == 7) ? 128 : ((k == 8) ? 256 : ((k == 9) ? 512 : ((k == 10) ? 1024 : ((k == 11) ? 2048 : 0))))))))))));
fn is_bad_ctrl(b: int) -> int = ((b == 13 || b == 10) ? 0 : ((b < 32 || b == 127 || b > 126) ? 1 : 0));
fn init_parser(s: ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2000, 0), 2001, 0), 2002, 0), 2003, 0), 2004, 0), 2005, 0), 2006, 0), 2007, 0), 2008, 0);
fn next_state(st0: int, is_cr: int, is_lf: int, is_sp: int, is_hash: int) -> int = (is_cr == 1 ? st0 : (is_lf == 1 ? 0 : (st0 == 0 ? (is_sp == 1 ? 0 : (is_hash == 1 ? 4 : 1)) : (st0 == 1 ? (is_sp == 1 ? 2 : 1) : (st0 == 2 ? (is_sp == 1 ? 2 : 3) : (st0 == 3 ? 3 : 4))))));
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
  let cr_bad = ((pcr0 == 1 && b != 10) ? 1 : 0) in
  let ctrl_bad = is_bad_ctrl(b) in
  let is_cr = (b == 13 ? 1 : 0) in
  let is_lf = (b == 10 ? 1 : 0) in
  let is_sp = (b == 32 ? 1 : 0) in
  let is_hash = (b == 35 ? 1 : 0) in
  let lf_bad = ((is_lf == 1 && (st0 == 1 || st0 == 2)) ? 1 : 0) in
  let key_done_sp = ((is_lf == 0 && is_cr == 0 && is_sp == 1 && st0 == 1) ? 1 : 0) in
  let kid = (key_done_sp == 1 ? key_id(klen0, kh10, kh20) : -1) in
  let kbit = ((key_done_sp == 1 && kid >= 0) ? key_bit(kid) : 0) in
  let dup_bad = ((key_done_sp == 1 && (kid < 0 || (kbit != 0 && (seen0 & kbit) != 0))) ? 1 : 0) in
  let err1 = ((err0 != 0 || cr_bad != 0 || ctrl_bad != 0 || lf_bad != 0 || dup_bad != 0) ? 1 : 0) in
  let st_next = next_state(st0, is_cr, is_lf, is_sp, is_hash) in
  let seen_next = (is_lf == 1 ? (seen0 | pend0) : seen0) in
  let pend_next = (is_lf == 1 ? 0 : ((key_done_sp == 1 && kid >= 0) ? kbit : pend0)) in
  let add_kbyte = ((is_lf == 0 && is_cr == 0 && ((st0 == 0 && is_sp == 0 && is_hash == 0) || (st0 == 1 && is_sp == 0))) ? 1 : 0) in
  let klen_next = (is_lf == 1 ? 0 : (add_kbyte == 1 ? (klen0 + 1) : klen0)) in
  let kh1_next = (is_lf == 1 ? 0 : (add_kbyte == 1 ? (((kh10 * 31) + b) & 16777215) : kh10)) in
  let kh2_next = (is_lf == 1 ? 0 : (add_kbyte == 1 ? (((kh20 * 37) + b + 7) & 16777215) : kh20)) in
  wr(wr(wr(wr(wr(wr(wr(wr(s, 2000, err1), 2001, st_next), 2002, seen_next), 2003, pend_next), 2004, klen_next), 2005, kh1_next), 2006, kh2_next), 2007, is_cr);
fn finalize_verdict(s: ints) -> ints =
  let err0 = g(s, 2000) in
  let st0 = g(s, 2001) in
  let pcr0 = g(s, 2007) in
  let eof_bad = ((pcr0 == 1 || st0 == 1 || st0 == 2) ? 1 : 0) in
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
fn vec_0(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 121), 2, 112), 3, 101), 4, 32), 5, 97), 6, 114), 7, 103), 8, 48), 9, 10), 10), 0, 1);
fn vec_1(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 117), 1, 112), 2, 32), 3, 97), 4, 114), 5, 103), 6, 48), 7, 10), 8), 1, 1);
fn vec_2(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 100), 1, 111), 2, 119), 3, 110), 4, 32), 5, 97), 6, 114), 7, 103), 8, 48), 9, 10), 10), 2, 1);
fn vec_3(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 117), 2, 110), 3, 32), 4, 97), 5, 114), 6, 103), 7, 48), 8, 10), 9), 3, 1);
fn vec_4(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 102), 1, 105), 2, 110), 3, 105), 4, 115), 5, 104), 6, 32), 7, 97), 8, 114), 9, 103), 10, 48), 11, 10), 12), 4, 1);
fn vec_5(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 114), 2, 111), 3, 100), 4, 117), 5, 99), 6, 101), 7, 114), 8, 45), 9, 102), 10, 111), 11, 114), 12, 32), 13, 97), 14, 114), 15, 103), 16, 48), 17, 10), 18), 5, 1);
fn vec_6(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 110), 3, 115), 4, 117), 5, 109), 6, 101), 7, 114), 8, 45), 9, 102), 10, 111), 11, 114), 12, 32), 13, 97), 14, 114), 15, 103), 16, 48), 17, 10), 18), 6, 1);
fn vec_7(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 105), 2, 112), 3, 101), 4, 108), 5, 105), 6, 110), 7, 101), 8, 45), 9, 110), 10, 97), 11, 109), 12, 101), 13, 32), 14, 97), 15, 114), 16, 103), 17, 48), 18, 10), 19), 7, 1);
fn vec_8(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 105), 2, 109), 3, 101), 4, 111), 5, 117), 6, 116), 7, 45), 8, 117), 9, 112), 10, 32), 11, 97), 12, 114), 13, 103), 14, 48), 15, 10), 16), 8, 1);
fn vec_9(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 105), 2, 109), 3, 101), 4, 111), 5, 117), 6, 116), 7, 45), 8, 100), 9, 111), 10, 119), 11, 110), 12, 32), 13, 97), 14, 114), 15, 103), 16, 48), 17, 10), 18), 9, 1);
fn vec_10(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 109), 1, 97), 2, 120), 3, 45), 4, 100), 5, 101), 6, 97), 7, 116), 8, 104), 9, 45), 10, 116), 11, 97), 12, 108), 13, 108), 14, 121), 15, 32), 16, 97), 17, 114), 18, 103), 19, 48), 20, 10), 21), 10, 1);
fn vec_11(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 110), 1, 111), 2, 116), 3, 105), 4, 102), 5, 105), 6, 99), 7, 97), 8, 116), 9, 105), 10, 111), 11, 110), 12, 45), 13, 102), 14, 100), 15, 32), 16, 97), 17, 114), 18, 103), 19, 48), 20, 10), 21), 11, 1);
fn vec_12(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 115), 3, 54), 4, 45), 5, 111), 6, 118), 7, 101), 8, 114), 9, 108), 10, 97), 11, 121), 12, 32), 13, 118), 14, 51), 15, 32), 16, 115), 17, 101), 18, 114), 19, 118), 20, 105), 21, 99), 22, 101), 23, 32), 24, 99), 25, 111), 26, 110), 27, 102), 28, 105), 29, 103), 30, 10), 31, 10), 32, 116), 33, 121), 34, 112), 35, 101), 36, 32), 37, 108), 38, 111), 39, 110), 40, 103), 41, 114), 42, 117), 43, 110), 44, 10), 45, 117), 46, 112), 47, 32), 48, 47), 49, 101), 50, 116), 51, 99), 52, 47), 53, 115), 54, 54), 55, 45), 56, 111), 57, 118), 58, 101), 59, 114), 60, 108), 61, 97), 62, 121), 63, 47), 64, 115), 65, 99), 66, 114), 67, 105), 68, 112), 69, 116), 70, 115), 71, 47), 72, 117), 73, 112), 74, 10), 75, 100), 76, 111), 77, 119), 78, 110), 79, 32), 80, 47), 81, 101), 82, 116), 83, 99), 84, 47), 85, 115), 86, 54), 87, 45), 88, 111), 89, 118), 90, 101), 91, 114), 92, 108), 93, 97), 94, 121), 95, 47), 96, 115), 97, 99), 98, 114), 99, 105), 100, 112), 101, 116), 102, 115), 103, 47), 104, 100), 105, 111), 106, 119), 107, 110), 108, 10), 109, 114), 110, 117), 111, 110), 112, 32), 113, 47), 114, 117), 115, 115), 116, 114), 117, 47), 118, 115), 119, 98), 120, 105), 121, 110), 122, 47), 123, 110), 124, 103), 125, 105), 126, 110), 127, 120), 128, 32), 129, 45), 130, 103), 131, 32), 132, 100), 133, 97), 134, 101), 135, 109), 136, 111), 137, 110), 138, 45), 139, 111), 140, 102), 141, 102), 142, 10), 143, 102), 144, 105), 145, 110), 146, 105), 147, 115), 148, 104), 149, 32), 150, 47), 151, 101), 152, 116), 153, 99), 154, 47), 155, 115), 156, 54), 157, 45), 158, 111), 159, 118), 160, 101), 161, 114), 162, 108), 163, 97), 164, 121), 165, 47), 166, 115), 167, 99), 168, 114), 169, 105), 170, 112), 171, 116), 172, 115), 173, 47), 174, 102), 175, 105), 176, 110), 177, 105), 178, 115), 179, 104), 180, 10), 181, 112), 182, 114), 183, 111), 184, 100), 185, 117), 186, 99), 187, 101), 188, 114), 189, 45), 190, 102), 191, 111), 192, 114), 193, 32), 194, 110), 195, 103), 196, 105), 197, 110), 198, 120), 199, 45), 200, 108), 201, 111), 202, 103), 203, 10), 204, 99), 205, 111), 206, 110), 207, 115), 208, 117), 209, 109), 210, 101), 211, 114), 212, 45), 213, 102), 214, 111), 215, 114), 216, 32), 217, 110), 218, 103), 219, 105), 220, 110), 221, 120), 222, 45), 223, 115), 224, 114), 225, 99), 226, 10), 227, 112), 228, 105), 229, 112), 230, 101), 231, 108), 232, 105), 233, 110), 234, 101), 235, 45), 236, 110), 237, 97), 238, 109), 239, 101), 240, 32), 241, 119), 242, 101), 243, 98), 244, 45), 245, 112), 246, 105), 247, 112), 248, 101), 249, 108), 250, 105), 251, 110), 252, 101), 253, 10), 254, 116), 255, 105), 256, 109), 257, 101), 258, 111), 259, 117), 260, 116), 261, 45), 262, 117), 263, 112), 264, 32), 265, 53), 266, 48), 267, 48), 268, 48), 269, 10), 270, 116), 271, 105), 272, 109), 273, 101), 274, 111), 275, 117), 276, 116), 277, 45), 278, 100), 279, 111), 280, 119), 281, 110), 282, 32), 283, 51), 284, 48), 285, 48), 286, 48), 287, 10), 288, 109), 289, 97), 290, 120), 291, 45), 292, 100), 293, 101), 294, 97), 295, 116), 296, 104), 297, 45), 298, 116), 299, 97), 300, 108), 301, 108), 302, 121), 303, 32), 304, 49), 305, 48), 306, 10), 307, 110), 308, 111), 309, 116), 310, 105), 311, 102), 312, 105), 313, 99), 314, 97), 315, 116), 316, 105), 317, 111), 318, 110), 319, 45), 320, 102), 321, 100), 322, 32), 323, 51), 324, 10), 325), 12, 1);
fn vec_13(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 104), 3, 101), 4, 97), 5, 100), 6, 101), 7, 114), 8, 13), 9, 10), 10, 116), 11, 121), 12, 112), 13, 101), 14, 32), 15, 111), 16, 110), 17, 101), 18, 115), 19, 104), 20, 111), 21, 116), 22, 13), 23, 10), 24, 117), 25, 112), 26, 32), 27, 47), 28, 98), 29, 105), 30, 110), 31, 47), 32, 116), 33, 114), 34, 117), 35, 101), 36, 13), 37, 10), 38, 116), 39, 105), 40, 109), 41, 101), 42, 111), 43, 117), 44, 116), 45, 45), 46, 117), 47, 112), 48, 32), 49, 49), 50, 48), 51, 48), 52, 48), 53, 13), 54, 10), 55), 13, 1);
fn vec_14(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 32), 1, 32), 2, 35), 3, 32), 4, 105), 5, 110), 6, 100), 7, 101), 8, 110), 9, 116), 10, 101), 11, 100), 12, 10), 13, 32), 14, 32), 15, 116), 16, 121), 17, 112), 18, 101), 19, 32), 20, 98), 21, 117), 22, 110), 23, 100), 24, 108), 25, 101), 26, 10), 27), 14, 1);
fn vec_15(s: ints) -> ints = record_one(run_vec(s, 0), 15, 1);
fn vec_16(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 111), 3, 110), 4, 101), 5, 10), 6, 10), 7, 35), 8, 32), 9, 116), 10, 119), 11, 111), 12, 13), 13, 10), 14, 32), 15, 32), 16, 32), 17, 10), 18), 16, 1);
fn vec_17(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 110), 1, 111), 2, 116), 3, 105), 4, 102), 5, 105), 6, 99), 7, 97), 8, 116), 9, 105), 10, 111), 11, 110), 12, 45), 13, 102), 14, 100), 15, 32), 16, 32), 17, 32), 18, 52), 19, 10), 20), 17, 1);
fn vec_18(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 121), 2, 112), 3, 101), 4, 32), 5, 108), 6, 111), 7, 110), 8, 103), 9, 114), 10, 117), 11, 110), 12), 18, 1);
fn vec_19(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 121), 2, 112), 3, 101), 4, 32), 5, 108), 6, 111), 7, 110), 8, 103), 9, 114), 10, 117), 11, 110), 12, 13), 13, 10), 14, 114), 15, 117), 16, 110), 17, 32), 18, 47), 19, 98), 20, 105), 21, 110), 22, 47), 23, 97), 24, 112), 25, 112), 26, 10), 27, 116), 28, 105), 29, 109), 30, 101), 31, 111), 32, 117), 33, 116), 34, 45), 35, 100), 36, 111), 37, 119), 38, 110), 39, 32), 40, 50), 41, 48), 42, 48), 43, 48), 44, 13), 45, 10), 46), 19, 1);
fn vec_20(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 109), 1, 97), 2, 120), 3, 45), 4, 100), 5, 101), 6, 97), 7, 116), 8, 104), 9, 45), 10, 116), 11, 97), 12, 108), 13, 108), 14, 121), 15, 32), 16, 53), 17, 32), 18, 32), 19, 32), 20, 10), 21), 20, 1);
fn vec_21(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 117), 1, 110), 2, 107), 3, 110), 4, 111), 5, 119), 6, 110), 7, 32), 8, 118), 9, 97), 10, 108), 11, 10), 12), 21, 0);
fn vec_22(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(s, 0, 116), 1, 121), 2, 112), 3, 101), 4, 10), 5), 22, 0);
fn vec_23(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 117), 2, 110), 3, 32), 4, 32), 5, 32), 6, 10), 7), 23, 0);
fn vec_24(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(s, 0, 102), 1, 105), 2, 110), 3, 105), 4, 115), 5, 104), 6), 24, 0);
fn vec_25(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(s, 0, 117), 1, 112), 2, 32), 3, 32), 4, 32), 5), 25, 0);
fn vec_26(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 121), 2, 112), 3, 101), 4, 32), 5, 108), 6, 111), 7, 110), 8, 103), 9, 114), 10, 117), 11, 110), 12, 10), 13, 116), 14, 121), 15, 112), 16, 101), 17, 32), 18, 111), 19, 110), 20, 101), 21, 115), 22, 104), 23, 111), 24, 116), 25, 10), 26), 26, 0);
fn vec_27(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 117), 1, 112), 2, 32), 3, 47), 4, 98), 5, 105), 6, 110), 7, 47), 8, 97), 9, 10), 10, 114), 11, 117), 12, 110), 13, 32), 14, 47), 15, 98), 16, 105), 17, 110), 18, 47), 19, 120), 20, 10), 21, 117), 22, 112), 23, 32), 24, 47), 25, 98), 26, 105), 27, 110), 28, 47), 29, 98), 30, 10), 31), 27, 0);
fn vec_28(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 100), 1, 111), 2, 119), 3, 110), 4, 32), 5, 47), 6, 98), 7, 105), 8, 110), 9, 47), 10, 97), 11, 13), 12, 10), 13, 102), 14, 105), 15, 110), 16, 105), 17, 115), 18, 104), 19, 32), 20, 47), 21, 98), 22, 105), 23, 110), 24, 47), 25, 98), 26, 13), 27, 10), 28, 100), 29, 111), 30, 119), 31, 110), 32, 32), 33, 47), 34, 98), 35, 105), 36, 110), 37, 47), 38, 99), 39, 13), 40, 10), 41), 28, 0);
fn vec_29(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 117), 2, 110), 3, 32), 4, 47), 5, 98), 6, 105), 7, 110), 8, 47), 9, 97), 10, 10), 11, 114), 12, 117), 13, 110), 14, 32), 15, 47), 16, 98), 17, 105), 18, 110), 19, 47), 20, 98), 21), 29, 0);
fn vec_30(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 102), 1, 105), 2, 110), 3, 105), 4, 115), 5, 104), 6, 32), 7, 47), 8, 98), 9, 105), 10, 110), 11, 47), 12, 97), 13, 10), 14, 102), 15, 105), 16, 110), 17, 105), 18, 115), 19, 104), 20, 32), 21, 47), 22, 98), 23, 105), 24, 110), 25, 47), 26, 98), 27, 10), 28), 30, 0);
fn vec_31(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 114), 2, 111), 3, 100), 4, 117), 5, 99), 6, 101), 7, 114), 8, 45), 9, 102), 10, 111), 11, 114), 12, 32), 13, 97), 14, 10), 15, 112), 16, 114), 17, 111), 18, 100), 19, 117), 20, 99), 21, 101), 22, 114), 23, 45), 24, 102), 25, 111), 26, 114), 27, 32), 28, 98), 29, 10), 30), 31, 0);
fn vec_32(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 110), 3, 115), 4, 117), 5, 109), 6, 101), 7, 114), 8, 45), 9, 102), 10, 111), 11, 114), 12, 32), 13, 97), 14, 10), 15, 99), 16, 111), 17, 110), 18, 115), 19, 117), 20, 109), 21, 101), 22, 114), 23, 45), 24, 102), 25, 111), 26, 114), 27, 32), 28, 98), 29, 10), 30), 32, 0);
fn vec_33(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 105), 2, 112), 3, 101), 4, 108), 5, 105), 6, 110), 7, 101), 8, 45), 9, 110), 10, 97), 11, 109), 12, 101), 13, 32), 14, 97), 15, 10), 16, 112), 17, 105), 18, 112), 19, 101), 20, 108), 21, 105), 22, 110), 23, 101), 24, 45), 25, 110), 26, 97), 27, 109), 28, 101), 29, 32), 30, 98), 31, 10), 32), 33, 0);
fn vec_34(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 105), 2, 109), 3, 101), 4, 111), 5, 117), 6, 116), 7, 45), 8, 117), 9, 112), 10, 32), 11, 49), 12, 10), 13, 116), 14, 105), 15, 109), 16, 101), 17, 111), 18, 117), 19, 116), 20, 45), 21, 117), 22, 112), 23, 32), 24, 50), 25, 10), 26), 34, 0);
fn vec_35(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 105), 2, 109), 3, 101), 4, 111), 5, 117), 6, 116), 7, 45), 8, 100), 9, 111), 10, 119), 11, 110), 12, 32), 13, 49), 14, 10), 15, 116), 16, 105), 17, 109), 18, 101), 19, 111), 20, 117), 21, 116), 22, 45), 23, 100), 24, 111), 25, 119), 26, 110), 27, 32), 28, 50), 29, 10), 30), 35, 0);
fn vec_36(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 109), 1, 97), 2, 120), 3, 45), 4, 100), 5, 101), 6, 97), 7, 116), 8, 104), 9, 45), 10, 116), 11, 97), 12, 108), 13, 108), 14, 121), 15, 32), 16, 49), 17, 10), 18, 109), 19, 97), 20, 120), 21, 45), 22, 100), 23, 101), 24, 97), 25, 116), 26, 104), 27, 45), 28, 116), 29, 97), 30, 108), 31, 108), 32, 121), 33, 32), 34, 50), 35, 10), 36), 36, 0);
fn vec_37(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 110), 1, 111), 2, 116), 3, 105), 4, 102), 5, 105), 6, 99), 7, 97), 8, 116), 9, 105), 10, 111), 11, 110), 12, 45), 13, 102), 14, 100), 15, 32), 16, 51), 17, 10), 18, 110), 19, 111), 20, 116), 21, 105), 22, 102), 23, 105), 24, 99), 25, 97), 26, 116), 27, 105), 28, 111), 29, 110), 30, 45), 31, 102), 32, 100), 33, 32), 34, 52), 35, 10), 36), 37, 0);
fn vec_38(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 121), 2, 112), 3, 101), 4, 32), 5, 108), 6, 111), 7, 110), 8, 103), 9, 114), 10, 117), 11, 110), 12, 0), 13, 10), 14), 38, 0);
fn vec_39(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 121), 2, 112), 3, 101), 4, 32), 5, 108), 6, 111), 7, 110), 8, 103), 9, 1), 10, 114), 11, 117), 12, 110), 13, 10), 14), 39, 0);
fn vec_40(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 121), 2, 112), 3, 101), 4, 9), 5, 108), 6, 111), 7, 110), 8, 103), 9, 114), 10, 117), 11, 110), 12, 10), 13), 40, 0);
fn vec_41(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 117), 2, 110), 3, 32), 4, 47), 5, 98), 6, 105), 7, 110), 8, 47), 9, 120), 10, 9), 11, 45), 12, 102), 13, 10), 14), 41, 0);
fn vec_42(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 98), 3, 97), 4, 100), 5, 9), 6, 99), 7, 111), 8, 109), 9, 109), 10, 101), 11, 110), 12, 116), 13, 10), 14), 42, 0);
fn vec_43(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 121), 2, 112), 3, 101), 4, 32), 5, 108), 6, 111), 7, 110), 8, 103), 9, 114), 10, 117), 11, 110), 12, 127), 13, 10), 14), 43, 0);
fn vec_44(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 121), 2, 112), 3, 101), 4, 32), 5, 108), 6, 111), 7, 110), 8, 103), 9, 114), 10, 117), 11, 110), 12, 13), 13, 102), 14, 105), 15, 110), 16, 105), 17, 115), 18, 104), 19, 32), 20, 47), 21, 98), 22, 105), 23, 110), 24, 47), 25, 98), 26, 10), 27), 44, 0);
fn vec_45(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 121), 2, 112), 3, 101), 4, 32), 5, 108), 6, 111), 7, 110), 8, 103), 9, 114), 10, 117), 11, 110), 12, 13), 13), 45, 0);
fn vec_46(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 84), 1, 89), 2, 80), 3, 69), 4, 32), 5, 108), 6, 111), 7, 110), 8, 103), 9, 114), 10, 117), 11, 110), 12, 10), 13), 46, 0);
fn vec_47(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 121), 2, 112), 3, 32), 4, 108), 5, 111), 6, 110), 7, 103), 8, 114), 9, 117), 10, 110), 11, 10), 12), 47, 0);
fn vec_48(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 121), 2, 112), 3, 101), 4, 115), 5, 32), 6, 108), 7, 111), 8, 110), 9, 103), 10, 114), 11, 117), 12, 110), 13, 10), 14), 48, 0);
fn vec_49(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 121), 2, 112), 3, 101), 4, 32), 5, 195), 6, 169), 7, 10), 8), 49, 0);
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
  let p = g(st, 2010) in
  let f = g(st, 2011) in
  let t = g(st, 2012) in
  let ok = ((f == 0 && p == t) ? 1 : 0) in
  let ff = g(st, 2013) + 1 in
  let fg = g(st, 2014) in
  let fe = g(st, 2015) in
  wr(wr(wr(wr(wr(wr(wr(wr(st, 0, 1396068182), 1, p), 2, f), 3, t), 4, ok), 5, ff), 6, fg), 7, fe);
fn main(s: ints) -> ints = run_all(s);
