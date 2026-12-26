fn g(s: ints, i: int) -> int = ints_get(s, i, 0);
fn wr(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);
fn key_id(ln: int, hv1: int, hv2: int) -> int = ((ln == 8 && hv1 == 2360818 && hv2 == 13125856) ? 0 : ((ln == 11 && hv1 == 11066435 && hv2 == 1084206) ? 1 : ((ln == 5 && hv1 == 9094242 && hv2 == 143913) ? 2 : ((ln == 4 && hv1 == 3540994 && hv2 == 6352538) ? 3 : ((ln == 7 && hv1 == 6868264 && hv2 == 13741125) ? 4 : ((ln == 13 && hv1 == 12693206 && hv2 == 6084451) ? 5 : ((ln == 13 && hv1 == 5184670 && hv2 == 7664107) ? 6 : ((ln == 8 && hv1 == 10051073 && hv2 == 3830045) ? 7 : ((ln == 17 && hv1 == 4039377 && hv2 == 2976030) ? 8 : ((ln == 21 && hv1 == 8541757 && hv2 == 12308978) ? 9 : ((ln == 4 && hv1 == 3599307 && hv2 == 6452107) ? 10 : ((ln == 5 && hv1 == 14743167 && hv2 == 11126380) ? 11 : -1))))))))))));
fn key_bit(k: int) -> int = ((k == 0) ? 1 : ((k == 1) ? 2 : ((k == 2) ? 4 : ((k == 3) ? 8 : ((k == 4) ? 16 : ((k == 5) ? 32 : ((k == 6) ? 64 : ((k == 7) ? 128 : ((k == 8) ? 256 : ((k == 9) ? 512 : ((k == 10) ? 1024 : ((k == 11) ? 2048 : 0))))))))))));
fn is_bad_ctrl(b: int) -> int = ((b == 13 || b == 10) ? 0 : ((b < 32 || b == 127 || b > 126) ? 1 : 0));
fn init_parser(s: ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 2000, 0), 2001, 0), 2002, 0), 2003, 0), 2004, 0), 2005, 0), 2006, 0), 2007, 0), 2008, 0);
fn next_state(st0: int, is_cr: int, is_lf: int, is_sp: int, is_cmt: int) -> int = (is_cr == 1 ? st0 : (is_lf == 1 ? 0 : (st0 == 0 ? (is_sp == 1 ? 0 : (is_cmt == 1 ? 4 : 1)) : (st0 == 1 ? (is_sp == 1 ? 2 : 1) : (st0 == 2 ? (is_sp == 1 ? 2 : 3) : (st0 == 3 ? 3 : 4))))));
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
  let is_cmt = ((b == 35 || b == 59) ? 1 : 0) in
  let lf_bad = ((is_lf == 1 && (st0 == 1 || st0 == 2)) ? 1 : 0) in
  let key_done_sp = ((is_lf == 0 && is_cr == 0 && is_sp == 1 && st0 == 1) ? 1 : 0) in
  let kid = (key_done_sp == 1 ? key_id(klen0, kh10, kh20) : -1) in
  let kbit = ((key_done_sp == 1 && kid >= 0) ? key_bit(kid) : 0) in
  let dup_bad = ((key_done_sp == 1 && (kid < 0 || (kbit != 0 && (seen0 & kbit) != 0))) ? 1 : 0) in
  let err1 = ((err0 != 0 || cr_bad != 0 || ctrl_bad != 0 || lf_bad != 0 || dup_bad != 0) ? 1 : 0) in
  let st_next = next_state(st0, is_cr, is_lf, is_sp, is_cmt) in
  let seen_next = (is_lf == 1 ? (seen0 | pend0) : seen0) in
  let pend_next = (is_lf == 1 ? 0 : ((key_done_sp == 1 && kid >= 0) ? kbit : pend0)) in
  let add_kbyte = ((is_lf == 0 && is_cr == 0 && ((st0 == 0 && is_sp == 0 && is_cmt == 0) || (st0 == 1 && is_sp == 0))) ? 1 : 0) in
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
fn vec_0(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 114), 2, 111), 3, 118), 4, 105), 5, 100), 6, 101), 7, 115), 8, 32), 9, 97), 10, 114), 11, 103), 12, 48), 13, 10), 14), 0, 1);
fn vec_1(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 101), 2, 113), 3, 117), 4, 105), 5, 114), 6, 101), 7, 109), 8, 101), 9, 110), 10, 116), 11, 32), 12, 97), 13, 114), 14, 103), 15, 48), 16, 10), 17), 1, 1);
fn vec_2(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 116), 2, 97), 3, 114), 4, 116), 5, 32), 6, 97), 7, 114), 8, 103), 9, 48), 10, 10), 11), 2, 1);
fn vec_3(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 116), 2, 111), 3, 112), 4, 32), 5, 97), 6, 114), 7, 103), 8, 48), 9, 10), 10), 3, 1);
fn vec_4(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 101), 2, 115), 3, 112), 4, 97), 5, 119), 6, 110), 7, 32), 8, 97), 9, 114), 10, 103), 11, 48), 12, 10), 13), 4, 1);
fn vec_5(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 101), 2, 115), 3, 112), 4, 97), 5, 119), 6, 110), 7, 45), 8, 108), 9, 105), 10, 109), 11, 105), 12, 116), 13, 32), 14, 97), 15, 114), 16, 103), 17, 48), 18, 10), 19), 5, 1);
fn vec_6(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 101), 2, 115), 3, 112), 4, 97), 5, 119), 6, 110), 7, 45), 8, 100), 9, 101), 10, 108), 11, 97), 12, 121), 13, 32), 14, 97), 15, 114), 16, 103), 17, 48), 18, 10), 19), 6, 1);
fn vec_7(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 111), 1, 110), 2, 101), 3, 45), 4, 115), 5, 104), 6, 111), 7, 116), 8, 32), 9, 97), 10, 114), 11, 103), 12, 48), 13, 10), 14), 7, 1);
fn vec_8(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 119), 1, 111), 2, 114), 3, 107), 4, 105), 5, 110), 6, 103), 7, 45), 8, 100), 9, 105), 10, 114), 11, 101), 12, 99), 13, 116), 14, 111), 15, 114), 16, 121), 17, 32), 18, 97), 19, 114), 20, 103), 21, 48), 22, 10), 23), 8, 1);
fn vec_9(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 101), 1, 110), 2, 118), 3, 105), 4, 114), 5, 111), 6, 110), 7, 109), 8, 101), 9, 110), 10, 116), 11, 45), 12, 118), 13, 97), 14, 114), 15, 105), 16, 97), 17, 98), 18, 108), 19, 101), 20, 115), 21, 32), 22, 97), 23, 114), 24, 103), 25, 48), 26, 10), 27), 9, 1);
fn vec_10(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 117), 1, 115), 2, 101), 3, 114), 4, 32), 5, 97), 6, 114), 7, 103), 8, 48), 9, 10), 10), 10, 1);
fn vec_11(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 103), 1, 114), 2, 111), 3, 117), 4, 112), 5, 32), 6, 97), 7, 114), 8, 103), 9, 48), 10, 10), 11), 11, 1);
fn vec_12(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 71), 3, 78), 4, 85), 5, 32), 6, 83), 7, 104), 8, 101), 9, 112), 10, 104), 11, 101), 12, 114), 13, 100), 14, 32), 15, 115), 16, 101), 17, 114), 18, 118), 19, 105), 20, 99), 21, 101), 22, 32), 23, 99), 24, 111), 25, 110), 26, 102), 27, 105), 28, 103), 29, 10), 30, 59), 31, 32), 32, 115), 33, 101), 34, 109), 35, 105), 36, 99), 37, 111), 38, 108), 39, 111), 40, 110), 41, 32), 42, 99), 43, 111), 44, 109), 45, 109), 46, 101), 47, 110), 48, 116), 49, 10), 50, 10), 51, 112), 52, 114), 53, 111), 54, 118), 55, 105), 56, 100), 57, 101), 58, 115), 59, 32), 60, 115), 61, 115), 62, 104), 63, 100), 64, 10), 65, 114), 66, 101), 67, 113), 68, 117), 69, 105), 70, 114), 71, 101), 72, 109), 73, 101), 74, 110), 75, 116), 76, 32), 77, 110), 78, 101), 79, 116), 80, 119), 81, 111), 82, 114), 83, 107), 84, 105), 85, 110), 86, 103), 87, 10), 88, 115), 89, 116), 90, 97), 91, 114), 92, 116), 93, 32), 94, 47), 95, 117), 96, 115), 97, 114), 98, 47), 99, 115), 100, 98), 101, 105), 102, 110), 103, 47), 104, 115), 105, 115), 106, 104), 107, 100), 108, 32), 109, 45), 110, 68), 111, 10), 112, 115), 113, 116), 114, 111), 115, 112), 116, 32), 117, 107), 118, 105), 119, 108), 120, 108), 121, 45), 122, 100), 123, 101), 124, 115), 125, 116), 126, 114), 127, 117), 128, 99), 129, 116), 130, 111), 131, 114), 132, 10), 133, 114), 134, 101), 135, 115), 136, 112), 137, 97), 138, 119), 139, 110), 140, 32), 141, 116), 142, 114), 143, 117), 144, 101), 145, 10), 146, 114), 147, 101), 148, 115), 149, 112), 150, 97), 151, 119), 152, 110), 153, 45), 154, 108), 155, 105), 156, 109), 157, 105), 158, 116), 159, 32), 160, 53), 161, 32), 162, 54), 163, 48), 164, 10), 165, 114), 166, 101), 167, 115), 168, 112), 169, 97), 170, 119), 171, 110), 172, 45), 173, 100), 174, 101), 175, 108), 176, 97), 177, 121), 178, 32), 179, 50), 180, 10), 181, 111), 182, 110), 183, 101), 184, 45), 185, 115), 186, 104), 187, 111), 188, 116), 189, 32), 190, 102), 191, 97), 192, 108), 193, 115), 194, 101), 195, 10), 196, 119), 197, 111), 198, 114), 199, 107), 200, 105), 201, 110), 202, 103), 203, 45), 204, 100), 205, 105), 206, 114), 207, 101), 208, 99), 209, 116), 210, 111), 211, 114), 212, 121), 213, 32), 214, 47), 215, 118), 216, 97), 217, 114), 218, 47), 219, 101), 220, 109), 221, 112), 222, 116), 223, 121), 224, 10), 225, 101), 226, 110), 227, 118), 228, 105), 229, 114), 230, 111), 231, 110), 232, 109), 233, 101), 234, 110), 235, 116), 236, 45), 237, 118), 238, 97), 239, 114), 240, 105), 241, 97), 242, 98), 243, 108), 244, 101), 245, 115), 246, 32), 247, 80), 248, 65), 249, 84), 250, 72), 251, 61), 252, 47), 253, 117), 254, 115), 255, 114), 256, 47), 257, 98), 258, 105), 259, 110), 260, 10), 261, 117), 262, 115), 263, 101), 264, 114), 265, 32), 266, 114), 267, 111), 268, 111), 269, 116), 270, 10), 271, 103), 272, 114), 273, 111), 274, 117), 275, 112), 276, 32), 277, 114), 278, 111), 279, 111), 280, 116), 281, 10), 282), 12, 1);
fn vec_13(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 59), 1, 32), 2, 104), 3, 101), 4, 97), 5, 100), 6, 101), 7, 114), 8, 13), 9, 10), 10, 112), 11, 114), 12, 111), 13, 118), 14, 105), 15, 100), 16, 101), 17, 115), 18, 32), 19, 99), 20, 114), 21, 111), 22, 110), 23, 13), 24, 10), 25, 115), 26, 116), 27, 97), 28, 114), 29, 116), 30, 32), 31, 47), 32, 117), 33, 115), 34, 114), 35, 47), 36, 115), 37, 98), 38, 105), 39, 110), 40, 47), 41, 99), 42, 114), 43, 111), 44, 110), 45, 100), 46, 13), 47, 10), 48, 117), 49, 115), 50, 101), 51, 114), 52, 32), 53, 114), 54, 111), 55, 111), 56, 116), 57, 13), 58, 10), 59), 13, 1);
fn vec_14(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 99), 3, 111), 4, 109), 5, 109), 6, 101), 7, 110), 8, 116), 9, 32), 10, 49), 11, 10), 12, 35), 13, 32), 14, 99), 15, 111), 16, 109), 17, 109), 18, 101), 19, 110), 20, 116), 21, 32), 22, 50), 23, 10), 24, 112), 25, 114), 26, 111), 27, 118), 28, 105), 29, 100), 30, 101), 31, 115), 32, 32), 33, 100), 34, 98), 35, 117), 36, 115), 37, 10), 38), 14, 1);
fn vec_15(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 59), 1, 32), 2, 99), 3, 111), 4, 109), 5, 109), 6, 101), 7, 110), 8, 116), 9, 32), 10, 49), 11, 10), 12, 32), 13, 32), 14, 59), 15, 32), 16, 105), 17, 110), 18, 100), 19, 101), 20, 110), 21, 116), 22, 101), 23, 100), 24, 32), 25, 99), 26, 111), 27, 109), 28, 109), 29, 101), 30, 110), 31, 116), 32, 10), 33, 112), 34, 114), 35, 111), 36, 118), 37, 105), 38, 100), 39, 101), 40, 115), 41, 32), 42, 117), 43, 100), 44, 101), 45, 118), 46, 10), 47), 15, 1);
fn vec_16(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 32), 1, 32), 2, 112), 3, 114), 4, 111), 5, 118), 6, 105), 7, 100), 8, 101), 9, 115), 10, 32), 11, 110), 12, 116), 13, 112), 14, 100), 15, 10), 16, 32), 17, 32), 18, 103), 19, 114), 20, 111), 21, 117), 22, 112), 23, 32), 24, 110), 25, 116), 26, 112), 27, 10), 28), 16, 1);
fn vec_17(s: ints) -> ints = record_one(run_vec(s, 0), 17, 1);
fn vec_18(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 111), 3, 110), 4, 101), 5, 10), 6, 59), 7, 32), 8, 116), 9, 119), 10, 111), 11, 13), 12, 10), 13, 32), 14, 32), 15, 32), 16, 10), 17), 18, 1);
fn vec_19(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 119), 1, 111), 2, 114), 3, 107), 4, 105), 5, 110), 6, 103), 7, 45), 8, 100), 9, 105), 10, 114), 11, 101), 12, 99), 13, 116), 14, 111), 15, 114), 16, 121), 17, 32), 18, 32), 19, 32), 20, 47), 21, 115), 22, 114), 23, 118), 24, 47), 25, 97), 26, 112), 27, 112), 28, 10), 29), 19, 1);
fn vec_20(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 114), 2, 111), 3, 118), 4, 105), 5, 100), 6, 101), 7, 115), 8, 32), 9, 97), 10, 112), 11, 112), 12), 20, 1);
fn vec_21(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 114), 2, 111), 3, 118), 4, 105), 5, 100), 6, 101), 7, 115), 8, 32), 9, 97), 10, 13), 11, 10), 12, 117), 13, 115), 14, 101), 15, 114), 16, 32), 17, 114), 18, 111), 19, 111), 20, 116), 21, 10), 22, 103), 23, 114), 24, 111), 25, 117), 26, 112), 27, 32), 28, 119), 29, 104), 30, 101), 31, 101), 32, 108), 33, 13), 34, 10), 35), 21, 1);
fn vec_22(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 101), 2, 115), 3, 112), 4, 97), 5, 119), 6, 110), 7, 45), 8, 100), 9, 101), 10, 108), 11, 97), 12, 121), 13, 32), 14, 49), 15, 48), 16, 32), 17, 32), 18, 32), 19, 10), 20), 22, 1);
fn vec_23(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 117), 1, 110), 2, 107), 3, 110), 4, 111), 5, 119), 6, 110), 7, 32), 8, 118), 9, 97), 10, 108), 11, 10), 12), 23, 0);
fn vec_24(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 114), 2, 111), 3, 118), 4, 105), 5, 100), 6, 101), 7, 115), 8, 10), 9), 24, 0);
fn vec_25(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 116), 2, 97), 3, 114), 4, 116), 5, 32), 6, 32), 7, 32), 8, 10), 9), 25, 0);
fn vec_26(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(s, 0, 117), 1, 115), 2, 101), 3, 114), 4), 26, 0);
fn vec_27(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 103), 1, 114), 2, 111), 3, 117), 4, 112), 5, 32), 6, 32), 7, 32), 8), 27, 0);
fn vec_28(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 114), 2, 111), 3, 118), 4, 105), 5, 100), 6, 101), 7, 115), 8, 32), 9, 97), 10, 10), 11, 112), 12, 114), 13, 111), 14, 118), 15, 105), 16, 100), 17, 101), 18, 115), 19, 32), 20, 98), 21, 10), 22), 28, 0);
fn vec_29(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 101), 2, 113), 3, 117), 4, 105), 5, 114), 6, 101), 7, 109), 8, 101), 9, 110), 10, 116), 11, 32), 12, 97), 13, 10), 14, 117), 15, 115), 16, 101), 17, 114), 18, 32), 19, 114), 20, 111), 21, 111), 22, 116), 23, 10), 24, 114), 25, 101), 26, 113), 27, 117), 28, 105), 29, 114), 30, 101), 31, 109), 32, 101), 33, 110), 34, 116), 35, 32), 36, 98), 37, 10), 38), 29, 0);
fn vec_30(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 116), 2, 97), 3, 114), 4, 116), 5, 32), 6, 47), 7, 98), 8, 105), 9, 110), 10, 47), 11, 97), 12, 13), 13, 10), 14, 115), 15, 116), 16, 111), 17, 112), 18, 32), 19, 47), 20, 98), 21, 105), 22, 110), 23, 47), 24, 98), 25, 13), 26, 10), 27, 115), 28, 116), 29, 97), 30, 114), 31, 116), 32, 32), 33, 47), 34, 98), 35, 105), 36, 110), 37, 47), 38, 99), 39, 13), 40, 10), 41), 30, 0);
fn vec_31(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 116), 2, 111), 3, 112), 4, 32), 5, 47), 6, 98), 7, 105), 8, 110), 9, 47), 10, 97), 11, 10), 12, 115), 13, 116), 14, 111), 15, 112), 16, 32), 17, 47), 18, 98), 19, 105), 20, 110), 21, 47), 22, 98), 23), 31, 0);
fn vec_32(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 101), 2, 115), 3, 112), 4, 97), 5, 119), 6, 110), 7, 32), 8, 116), 9, 114), 10, 117), 11, 101), 12, 10), 13, 114), 14, 101), 15, 115), 16, 112), 17, 97), 18, 119), 19, 110), 20, 32), 21, 102), 22, 97), 23, 108), 24, 115), 25, 101), 26, 10), 27), 32, 0);
fn vec_33(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 101), 2, 115), 3, 112), 4, 97), 5, 119), 6, 110), 7, 45), 8, 108), 9, 105), 10, 109), 11, 105), 12, 116), 13, 32), 14, 51), 15, 32), 16, 49), 17, 48), 18, 10), 19, 114), 20, 101), 21, 115), 22, 112), 23, 97), 24, 119), 25, 110), 26, 45), 27, 108), 28, 105), 29, 109), 30, 105), 31, 116), 32, 32), 33, 53), 34, 32), 35, 50), 36, 48), 37, 10), 38), 33, 0);
fn vec_34(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 117), 1, 115), 2, 101), 3, 114), 4, 32), 5, 97), 6, 10), 7, 117), 8, 115), 9, 101), 10, 114), 11, 32), 12, 98), 13, 10), 14), 34, 0);
fn vec_35(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 103), 1, 114), 2, 111), 3, 117), 4, 112), 5, 32), 6, 97), 7, 10), 8, 103), 9, 114), 10, 111), 11, 117), 12, 112), 13, 32), 14, 98), 15, 10), 16), 35, 0);
fn vec_36(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 114), 2, 111), 3, 118), 4, 105), 5, 100), 6, 101), 7, 115), 8, 32), 9, 97), 10, 0), 11, 10), 12), 36, 0);
fn vec_37(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 114), 2, 111), 3, 118), 4, 105), 5, 100), 6, 101), 7, 115), 8, 32), 9, 97), 10, 1), 11, 98), 12, 10), 13), 37, 0);
fn vec_38(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 114), 2, 111), 3, 118), 4, 105), 5, 100), 6, 101), 7, 115), 8, 9), 9, 97), 10, 10), 11), 38, 0);
fn vec_39(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 116), 2, 97), 3, 114), 4, 116), 5, 32), 6, 47), 7, 98), 8, 105), 9, 110), 10, 47), 11, 120), 12, 9), 13, 45), 14, 102), 15, 10), 16), 39, 0);
fn vec_40(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 98), 3, 97), 4, 100), 5, 9), 6, 99), 7, 111), 8, 109), 9, 109), 10, 101), 11, 110), 12, 116), 13, 10), 14), 40, 0);
fn vec_41(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 59), 1, 32), 2, 98), 3, 97), 4, 100), 5, 9), 6, 99), 7, 111), 8, 109), 9, 109), 10, 101), 11, 110), 12, 116), 13, 10), 14), 41, 0);
fn vec_42(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 114), 2, 111), 3, 118), 4, 105), 5, 100), 6, 101), 7, 115), 8, 32), 9, 97), 10, 127), 11, 10), 12), 42, 0);
fn vec_43(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 114), 2, 111), 3, 118), 4, 105), 5, 100), 6, 101), 7, 115), 8, 32), 9, 97), 10, 13), 11, 117), 12, 115), 13, 101), 14, 114), 15, 32), 16, 114), 17, 111), 18, 111), 19, 116), 20, 10), 21), 43, 0);
fn vec_44(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 114), 2, 111), 3, 118), 4, 105), 5, 100), 6, 101), 7, 115), 8, 32), 9, 97), 10, 13), 11), 44, 0);
fn vec_45(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 80), 1, 82), 2, 79), 3, 86), 4, 73), 5, 68), 6, 69), 7, 83), 8, 32), 9, 97), 10, 10), 11), 45, 0);
fn vec_46(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 114), 2, 111), 3, 118), 4, 32), 5, 97), 6, 10), 7), 46, 0);
fn vec_47(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 117), 1, 115), 2, 101), 3, 114), 4, 115), 5, 32), 6, 114), 7, 111), 8, 111), 9, 116), 10, 10), 11), 47, 0);
fn vec_48(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 114), 2, 111), 3, 118), 4, 105), 5, 100), 6, 101), 7, 115), 8, 32), 9, 195), 10, 169), 11, 10), 12), 48, 0);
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
  let p = g(st, 2010) in
  let f = g(st, 2011) in
  let t = g(st, 2012) in
  let ok = ((f == 0 && p == t) ? 1 : 0) in
  let ff = g(st, 2013) + 1 in
  let fg = g(st, 2014) in
  let fe = g(st, 2015) in
  wr(wr(wr(wr(wr(wr(wr(wr(st, 0, 1397248068), 1, p), 2, f), 3, t), 4, ok), 5, ff), 6, fg), 7, fe);
fn main(s: ints) -> ints = run_all(s);
