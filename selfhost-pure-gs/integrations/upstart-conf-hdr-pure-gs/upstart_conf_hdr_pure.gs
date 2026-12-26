fn g(s: ints, i: int) -> int = ints_get(s, i, 0);
fn wr(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);
fn key_id(ln: int, hv1: int, hv2: int) -> int = ((ln == 3 && hv1 == 100589 && hv2 == 152306) ? 0 : ((ln == 5 && hv1 == 2313147 && hv2 == 3260914) ? 1 : ((ln == 7 && hv1 == 6868264 && hv2 == 13741125) ? 2 : ((ln == 11 && hv1 == 3507196 && hv2 == 5669733) ? 3 : ((ln == 6 && hv1 == 2957707 && hv2 == 1470353) ? 4 : ((ln == 5 && hv1 == 9094242 && hv2 == 143913) ? 5 : ((ln == 4 && hv1 == 3540994 && hv2 == 6352538) ? 6 : ((ln == 4 && hv1 == 3127441 && hv2 == 5648489) ? 7 : ((ln == 6 && hv1 == 15061195 && hv2 == 7867231) ? 8 : ((ln == 5 && hv1 == 10740232 && hv2 == 3107705) ? 9 : ((ln == 6 && hv1 == 201902 && hv2 == 11733012) ? 10 : ((ln == 6 && hv1 == 188448 && hv2 == 11713846) ? 11 : -1))))))))))));
fn key_bit(k: int) -> int = ((k == 3) ? 1 : ((k == 4) ? 2 : ((k == 5) ? 4 : ((k == 6) ? 8 : ((k == 7) ? 16 : ((k == 8) ? 32 : ((k == 9) ? 64 : ((k == 10) ? 128 : ((k == 11) ? 256 : 0)))))))));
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
fn vec_0(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 101), 1, 110), 2, 118), 3, 32), 4, 97), 5, 114), 6, 103), 7, 48), 8, 10), 9), 0, 1);
fn vec_1(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 108), 1, 105), 2, 109), 3, 105), 4, 116), 5, 32), 6, 97), 7, 114), 8, 103), 9, 48), 10, 10), 11), 1, 1);
fn vec_2(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 101), 2, 115), 3, 112), 4, 97), 5, 119), 6, 110), 7, 32), 8, 97), 9, 114), 10, 103), 11, 48), 12, 10), 13), 2, 1);
fn vec_3(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 100), 1, 101), 2, 115), 3, 99), 4, 114), 5, 105), 6, 112), 7, 116), 8, 105), 9, 111), 10, 110), 11, 32), 12, 97), 13, 114), 14, 103), 15, 48), 16, 10), 17), 3, 1);
fn vec_4(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 117), 2, 116), 3, 104), 4, 111), 5, 114), 6, 32), 7, 97), 8, 114), 9, 103), 10, 48), 11, 10), 12), 4, 1);
fn vec_5(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 116), 2, 97), 3, 114), 4, 116), 5, 32), 6, 97), 7, 114), 8, 103), 9, 48), 10, 10), 11), 5, 1);
fn vec_6(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 116), 2, 111), 3, 112), 4, 32), 5, 97), 6, 114), 7, 103), 8, 48), 9, 10), 10), 6, 1);
fn vec_7(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 101), 1, 120), 2, 101), 3, 99), 4, 32), 5, 97), 6, 114), 7, 103), 8, 48), 9, 10), 10), 7, 1);
fn vec_8(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 99), 2, 114), 3, 105), 4, 112), 5, 116), 6, 32), 7, 97), 8, 114), 9, 103), 10, 48), 11, 10), 12), 8, 1);
fn vec_9(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 104), 2, 100), 3, 105), 4, 114), 5, 32), 6, 97), 7, 114), 8, 103), 9, 48), 10, 10), 11), 9, 1);
fn vec_10(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 101), 2, 116), 3, 117), 4, 105), 5, 100), 6, 32), 7, 97), 8, 114), 9, 103), 10, 48), 11, 10), 12), 10, 1);
fn vec_11(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 101), 2, 116), 3, 103), 4, 105), 5, 100), 6, 32), 7, 97), 8, 114), 9, 103), 10, 48), 11, 10), 12), 11, 1);
fn vec_12(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 85), 3, 112), 4, 115), 5, 116), 6, 97), 7, 114), 8, 116), 9, 32), 10, 106), 11, 111), 12, 98), 13, 32), 14, 99), 15, 111), 16, 110), 17, 102), 18, 105), 19, 103), 20, 10), 21, 10), 22, 100), 23, 101), 24, 115), 25, 99), 26, 114), 27, 105), 28, 112), 29, 116), 30, 105), 31, 111), 32, 110), 33, 32), 34, 109), 35, 121), 36, 32), 37, 115), 38, 101), 39, 114), 40, 118), 41, 105), 42, 99), 43, 101), 44, 10), 45, 97), 46, 117), 47, 116), 48, 104), 49, 111), 50, 114), 51, 32), 52, 111), 53, 112), 54, 115), 55, 10), 56, 115), 57, 116), 58, 97), 59, 114), 60, 116), 61, 32), 62, 111), 63, 110), 64, 32), 65, 114), 66, 117), 67, 110), 68, 108), 69, 101), 70, 118), 71, 101), 72, 108), 73, 32), 74, 91), 75, 50), 76, 51), 77, 52), 78, 53), 79, 93), 80, 10), 81, 115), 82, 116), 83, 111), 84, 112), 85, 32), 86, 111), 87, 110), 88, 32), 89, 114), 90, 117), 91, 110), 92, 108), 93, 101), 94, 118), 95, 101), 96, 108), 97, 32), 98, 91), 99, 33), 100, 50), 101, 51), 102, 52), 103, 53), 104, 93), 105, 10), 106, 114), 107, 101), 108, 115), 109, 112), 110, 97), 111, 119), 112, 110), 113, 32), 114, 108), 115, 105), 116, 109), 117, 105), 118, 116), 119, 32), 120, 53), 121, 32), 122, 54), 123, 48), 124, 10), 125, 108), 126, 105), 127, 109), 128, 105), 129, 116), 130, 32), 131, 110), 132, 111), 133, 102), 134, 105), 135, 108), 136, 101), 137, 32), 138, 52), 139, 48), 140, 57), 141, 54), 142, 32), 143, 56), 144, 49), 145, 57), 146, 50), 147, 10), 148, 101), 149, 110), 150, 118), 151, 32), 152, 70), 153, 79), 154, 79), 155, 61), 156, 98), 157, 97), 158, 114), 159, 10), 160, 101), 161, 110), 162, 118), 163, 32), 164, 66), 165, 65), 166, 90), 167, 61), 168, 113), 169, 117), 170, 120), 171, 10), 172, 99), 173, 104), 174, 100), 175, 105), 176, 114), 177, 32), 178, 47), 179, 115), 180, 114), 181, 118), 182, 47), 183, 97), 184, 112), 185, 112), 186, 10), 187, 115), 188, 101), 189, 116), 190, 117), 191, 105), 192, 100), 193, 32), 194, 119), 195, 119), 196, 119), 197, 45), 198, 100), 199, 97), 200, 116), 201, 97), 202, 10), 203, 115), 204, 101), 205, 116), 206, 103), 207, 105), 208, 100), 209, 32), 210, 119), 211, 119), 212, 119), 213, 45), 214, 100), 215, 97), 216, 116), 217, 97), 218, 10), 219, 101), 220, 120), 221, 101), 222, 99), 223, 32), 224, 47), 225, 117), 226, 115), 227, 114), 228, 47), 229, 98), 230, 105), 231, 110), 232, 47), 233, 97), 234, 112), 235, 112), 236, 10), 237), 12, 1);
fn vec_13(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 101), 1, 110), 2, 118), 3, 32), 4, 65), 5, 61), 6, 49), 7, 10), 8, 101), 9, 110), 10, 118), 11, 32), 12, 66), 13, 61), 14, 50), 15, 10), 16, 108), 17, 105), 18, 109), 19, 105), 20, 116), 21, 32), 22, 110), 23, 111), 24, 102), 25, 105), 26, 108), 27, 101), 28, 32), 29, 49), 30, 48), 31, 50), 32, 52), 33, 32), 34, 50), 35, 48), 36, 52), 37, 56), 38, 10), 39, 108), 40, 105), 41, 109), 42, 105), 43, 116), 44, 32), 45, 99), 46, 111), 47, 114), 48, 101), 49, 32), 50, 48), 51, 32), 52, 48), 53, 10), 54, 114), 55, 101), 56, 115), 57, 112), 58, 97), 59, 119), 60, 110), 61, 32), 62, 108), 63, 105), 64, 109), 65, 105), 66, 116), 67, 32), 68, 51), 69, 32), 70, 49), 71, 48), 72, 10), 73, 114), 74, 101), 75, 115), 76, 112), 77, 97), 78, 119), 79, 110), 80, 32), 81, 110), 82, 111), 83, 114), 84, 109), 85, 97), 86, 108), 87, 10), 88), 13, 1);
fn vec_14(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 104), 3, 101), 4, 97), 5, 100), 6, 101), 7, 114), 8, 13), 9, 10), 10, 100), 11, 101), 12, 115), 13, 99), 14, 114), 15, 105), 16, 112), 17, 116), 18, 105), 19, 111), 20, 110), 21, 32), 22, 100), 23, 101), 24, 109), 25, 111), 26, 13), 27, 10), 28, 101), 29, 120), 30, 101), 31, 99), 32, 32), 33, 47), 34, 98), 35, 105), 36, 110), 37, 47), 38, 100), 39, 97), 40, 101), 41, 109), 42, 111), 43, 110), 44, 13), 45, 10), 46, 115), 47, 101), 48, 116), 49, 117), 50, 105), 51, 100), 52, 32), 53, 114), 54, 111), 55, 111), 56, 116), 57, 13), 58, 10), 59), 14, 1);
fn vec_15(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 32), 1, 32), 2, 35), 3, 32), 4, 105), 5, 110), 6, 100), 7, 101), 8, 110), 9, 116), 10, 101), 11, 100), 12, 10), 13, 32), 14, 32), 15, 100), 16, 101), 17, 115), 18, 99), 19, 114), 20, 105), 21, 112), 22, 116), 23, 105), 24, 111), 25, 110), 26, 32), 27, 115), 28, 112), 29, 97), 30, 99), 31, 101), 32, 100), 33, 10), 34), 15, 1);
fn vec_16(s: ints) -> ints = record_one(run_vec(s, 0), 16, 1);
fn vec_17(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 111), 3, 110), 4, 101), 5, 10), 6, 10), 7, 35), 8, 32), 9, 116), 10, 119), 11, 111), 12, 13), 13, 10), 14, 32), 15, 32), 16, 32), 17, 10), 18), 17, 1);
fn vec_18(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 104), 2, 100), 3, 105), 4, 114), 5, 32), 6, 32), 7, 32), 8, 47), 9, 118), 10, 97), 11, 114), 12, 47), 13, 108), 14, 105), 15, 98), 16, 47), 17, 97), 18, 112), 19, 112), 20, 10), 21), 18, 1);
fn vec_19(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 100), 1, 101), 2, 115), 3, 99), 4, 114), 5, 105), 6, 112), 7, 116), 8, 105), 9, 111), 10, 110), 11, 32), 12, 115), 13, 118), 14, 99), 15), 19, 1);
fn vec_20(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 100), 1, 101), 2, 115), 3, 99), 4, 114), 5, 105), 6, 112), 7, 116), 8, 105), 9, 111), 10, 110), 11, 32), 12, 97), 13, 13), 14, 10), 15, 115), 16, 101), 17, 116), 18, 117), 19, 105), 20, 100), 21, 32), 22, 114), 23, 111), 24, 111), 25, 116), 26, 10), 27, 115), 28, 101), 29, 116), 30, 103), 31, 105), 32, 100), 33, 32), 34, 114), 35, 111), 36, 111), 37, 116), 38, 13), 39, 10), 40), 20, 1);
fn vec_21(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 117), 2, 116), 3, 104), 4, 111), 5, 114), 6, 32), 7, 100), 8, 101), 9, 118), 10, 32), 11, 32), 12, 32), 13, 10), 14), 21, 1);
fn vec_22(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 117), 1, 110), 2, 107), 3, 110), 4, 111), 5, 119), 6, 110), 7, 32), 8, 118), 9, 97), 10, 108), 11, 10), 12), 22, 0);
fn vec_23(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 100), 1, 101), 2, 115), 3, 99), 4, 114), 5, 105), 6, 112), 7, 116), 8, 105), 9, 111), 10, 110), 11, 10), 12), 23, 0);
fn vec_24(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 101), 1, 120), 2, 101), 3, 99), 4, 32), 5, 32), 6, 32), 7, 10), 8), 24, 0);
fn vec_25(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 101), 2, 116), 3, 117), 4, 105), 5, 100), 6), 25, 0);
fn vec_26(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 101), 2, 116), 3, 103), 4, 105), 5, 100), 6, 32), 7, 32), 8, 32), 9), 26, 0);
fn vec_27(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 100), 1, 101), 2, 115), 3, 99), 4, 114), 5, 105), 6, 112), 7, 116), 8, 105), 9, 111), 10, 110), 11, 32), 12, 97), 13, 10), 14, 100), 15, 101), 16, 115), 17, 99), 18, 114), 19, 105), 20, 112), 21, 116), 22, 105), 23, 111), 24, 110), 25, 32), 26, 98), 27, 10), 28), 27, 0);
fn vec_28(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 117), 2, 116), 3, 104), 4, 111), 5, 114), 6, 32), 7, 97), 8, 10), 9, 115), 10, 101), 11, 116), 12, 117), 13, 105), 14, 100), 15, 32), 16, 114), 17, 111), 18, 111), 19, 116), 20, 10), 21, 97), 22, 117), 23, 116), 24, 104), 25, 111), 26, 114), 27, 32), 28, 98), 29, 10), 30), 28, 0);
fn vec_29(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 116), 2, 97), 3, 114), 4, 116), 5, 32), 6, 111), 7, 110), 8, 32), 9, 97), 10, 13), 11, 10), 12, 115), 13, 116), 14, 111), 15, 112), 16, 32), 17, 111), 18, 110), 19, 32), 20, 98), 21, 13), 22, 10), 23, 115), 24, 116), 25, 97), 26, 114), 27, 116), 28, 32), 29, 111), 30, 110), 31, 32), 32, 99), 33, 13), 34, 10), 35), 29, 0);
fn vec_30(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 116), 2, 111), 3, 112), 4, 32), 5, 111), 6, 110), 7, 32), 8, 97), 9, 10), 10, 115), 11, 116), 12, 111), 13, 112), 14, 32), 15, 111), 16, 110), 17, 32), 18, 98), 19), 30, 0);
fn vec_31(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 101), 1, 120), 2, 101), 3, 99), 4, 32), 5, 47), 6, 98), 7, 105), 8, 110), 9, 47), 10, 97), 11, 10), 12, 101), 13, 120), 14, 101), 15, 99), 16, 32), 17, 47), 18, 98), 19, 105), 20, 110), 21, 47), 22, 98), 23, 10), 24), 31, 0);
fn vec_32(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 99), 2, 114), 3, 105), 4, 112), 5, 116), 6, 32), 7, 97), 8, 10), 9, 115), 10, 99), 11, 114), 12, 105), 13, 112), 14, 116), 15, 32), 16, 98), 17, 10), 18), 32, 0);
fn vec_33(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 104), 2, 100), 3, 105), 4, 114), 5, 32), 6, 47), 7, 97), 8, 10), 9, 99), 10, 104), 11, 100), 12, 105), 13, 114), 14, 32), 15, 47), 16, 98), 17, 10), 18), 33, 0);
fn vec_34(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 101), 2, 116), 3, 117), 4, 105), 5, 100), 6, 32), 7, 97), 8, 10), 9, 115), 10, 101), 11, 116), 12, 117), 13, 105), 14, 100), 15, 32), 16, 98), 17, 10), 18), 34, 0);
fn vec_35(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 101), 2, 116), 3, 103), 4, 105), 5, 100), 6, 32), 7, 97), 8, 10), 9, 115), 10, 101), 11, 116), 12, 103), 13, 105), 14, 100), 15, 32), 16, 98), 17, 10), 18), 35, 0);
fn vec_36(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 100), 1, 101), 2, 115), 3, 99), 4, 114), 5, 105), 6, 112), 7, 116), 8, 105), 9, 111), 10, 110), 11, 32), 12, 97), 13, 0), 14, 10), 15), 36, 0);
fn vec_37(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 100), 1, 101), 2, 115), 3, 99), 4, 114), 5, 105), 6, 112), 7, 116), 8, 105), 9, 111), 10, 110), 11, 32), 12, 97), 13, 1), 14, 98), 15, 10), 16), 37, 0);
fn vec_38(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 101), 1, 120), 2, 101), 3, 99), 4, 9), 5, 47), 6, 98), 7, 105), 8, 110), 9, 47), 10, 97), 11, 10), 12), 38, 0);
fn vec_39(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 101), 1, 120), 2, 101), 3, 99), 4, 32), 5, 47), 6, 98), 7, 105), 8, 110), 9, 47), 10, 120), 11, 9), 12, 45), 13, 102), 14, 10), 15), 39, 0);
fn vec_40(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 98), 3, 97), 4, 100), 5, 9), 6, 99), 7, 111), 8, 109), 9, 109), 10, 101), 11, 110), 12, 116), 13, 10), 14), 40, 0);
fn vec_41(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 117), 2, 116), 3, 104), 4, 111), 5, 114), 6, 32), 7, 97), 8, 127), 9, 10), 10), 41, 0);
fn vec_42(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 117), 2, 116), 3, 104), 4, 111), 5, 114), 6, 32), 7, 97), 8, 13), 9, 101), 10, 120), 11, 101), 12, 99), 13, 32), 14, 47), 15, 98), 16, 105), 17, 110), 18, 47), 19, 98), 20, 10), 21), 42, 0);
fn vec_43(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 117), 2, 116), 3, 104), 4, 111), 5, 114), 6, 32), 7, 97), 8, 13), 9), 43, 0);
fn vec_44(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 69), 1, 88), 2, 69), 3, 67), 4, 32), 5, 47), 6, 98), 7, 105), 8, 110), 9, 47), 10, 97), 11, 10), 12), 44, 0);
fn vec_45(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(s, 0, 100), 1, 101), 2, 115), 3, 99), 4, 32), 5, 97), 6, 10), 7), 45, 0);
fn vec_46(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 104), 2, 100), 3, 105), 4, 114), 5, 115), 6, 32), 7, 47), 8, 97), 9, 10), 10), 46, 0);
fn vec_47(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 117), 2, 116), 3, 104), 4, 111), 5, 114), 6, 32), 7, 195), 8, 169), 9, 10), 10), 47, 0);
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
  let p = g(st, 2010) in
  let f = g(st, 2011) in
  let t = g(st, 2012) in
  let ok = ((f == 0 && p == t) ? 1 : 0) in
  let ff = g(st, 2013) + 1 in
  let fg = g(st, 2014) in
  let fe = g(st, 2015) in
  wr(wr(wr(wr(wr(wr(wr(wr(st, 0, 1431327572), 1, p), 2, f), 3, t), 4, ok), 5, ff), 6, fg), 7, fe);
fn main(s: ints) -> ints = run_all(s);
