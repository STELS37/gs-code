fn g(s: ints, i: int) -> int = ints_get(s, i, 0);
fn wr(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);
fn key_id(ln: int, hv1: int, hv2: int) -> int = ((ln == 3 && hv1 == 113291 && hv2 == 170354) ? 0 : ((ln == 4 && hv1 == 3552645 && hv2 == 6377323) ? 1 : ((ln == 7 && hv1 == 4441781 && hv2 == 10993446) ? 2 : ((ln == 3 && hv1 == 115193 && hv2 == 173066) ? 3 : ((ln == 7 && hv1 == 13194408 && hv2 == 14383193) ? 4 : ((ln == 3 && hv1 == 113762 && hv2 == 171137) ? 5 : ((ln == 8 && hv1 == 5619673 && hv2 == 1186269) ? 6 : ((ln == 4 && hv1 == 3208616 && hv2 == 5788662) ? 7 : ((ln == 7 && hv1 == 14768686 && hv2 == 3962175) ? 8 : ((ln == 3 && hv1 == 107332 && hv2 == 161911) ? 9 : ((ln == 7 && hv1 == 4637687 && hv2 == 573776) ? 10 : ((ln == 6 && hv1 == 11256457 && hv2 == 5271711) ? 11 : -1))))))))))));
fn key_bit(k: int) -> int = ((k == 6) ? 1 : ((k == 7) ? 2 : ((k == 8) ? 4 : ((k == 9) ? 8 : ((k == 10) ? 16 : ((k == 11) ? 32 : 0))))));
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
fn vec_0(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 117), 2, 110), 3, 32), 4, 97), 5, 114), 6, 103), 7, 48), 8, 10), 9), 0, 1);
fn vec_1(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 97), 2, 115), 3, 107), 4, 32), 5, 97), 6, 114), 7, 103), 8, 48), 9, 10), 10), 1, 1);
fn vec_2(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 101), 2, 114), 3, 118), 4, 105), 5, 99), 6, 101), 7, 32), 8, 97), 9, 114), 10, 103), 11, 48), 12, 10), 13), 2, 1);
fn vec_3(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 116), 2, 121), 3, 32), 4, 97), 5, 114), 6, 103), 7, 48), 8, 10), 9), 3, 1);
fn vec_4(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 105), 1, 110), 2, 99), 3, 108), 4, 117), 5, 100), 6, 101), 7, 32), 8, 97), 9, 114), 10, 103), 11, 48), 12, 10), 13), 4, 1);
fn vec_5(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 101), 2, 116), 3, 32), 4, 97), 5, 114), 6, 103), 7, 48), 8, 10), 9), 5, 1);
fn vec_6(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 117), 2, 110), 3, 108), 4, 101), 5, 118), 6, 101), 7, 108), 8, 32), 9, 97), 10, 114), 11, 103), 12, 48), 13, 10), 14), 6, 1);
fn vec_7(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 104), 1, 111), 2, 115), 3, 116), 4, 32), 5, 97), 6, 114), 7, 103), 8, 48), 9, 10), 10), 7, 1);
fn vec_8(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 110), 1, 101), 2, 116), 3, 119), 4, 111), 5, 114), 6, 107), 7, 32), 8, 97), 9, 114), 10, 103), 11, 48), 12, 10), 13), 8, 1);
fn vec_9(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 108), 1, 111), 2, 103), 3, 32), 4, 97), 5, 114), 6, 103), 7, 48), 8, 10), 9), 9, 1);
fn vec_10(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 103), 2, 114), 3, 111), 4, 117), 5, 112), 6, 115), 7, 32), 8, 97), 9, 114), 10, 103), 11, 48), 12, 10), 13), 10, 1);
fn vec_11(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 108), 2, 105), 3, 109), 4, 105), 5, 116), 6, 32), 7, 97), 8, 114), 9, 103), 10, 48), 11, 10), 12), 11, 1);
fn vec_12(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 47), 3, 101), 4, 116), 5, 99), 6, 47), 7, 102), 8, 105), 9, 110), 10, 105), 11, 116), 12, 46), 13, 99), 14, 111), 15, 110), 16, 102), 17, 10), 18, 10), 19, 104), 20, 111), 21, 115), 22, 116), 23, 32), 24, 109), 25, 121), 26, 98), 27, 111), 28, 120), 29, 10), 30, 114), 31, 117), 32, 110), 33, 108), 34, 101), 35, 118), 36, 101), 37, 108), 38, 32), 39, 50), 40, 10), 41, 110), 42, 101), 43, 116), 44, 119), 45, 111), 46, 114), 47, 107), 48, 32), 49, 101), 50, 116), 51, 104), 52, 48), 53, 10), 54, 108), 55, 111), 56, 103), 57, 32), 58, 115), 59, 105), 60, 122), 61, 101), 62, 58), 63, 49), 64, 48), 65, 48), 66, 107), 67, 10), 68, 99), 69, 103), 70, 114), 71, 111), 72, 117), 73, 112), 74, 115), 75, 32), 76, 109), 77, 101), 78, 109), 79, 111), 80, 114), 81, 121), 82, 10), 83, 114), 84, 108), 85, 105), 86, 109), 87, 105), 88, 116), 89, 32), 90, 110), 91, 111), 92, 102), 93, 105), 94, 108), 95, 101), 96, 32), 97, 52), 98, 48), 99, 57), 100, 54), 101, 10), 102, 115), 103, 101), 104, 116), 105, 32), 106, 80), 107, 65), 108, 84), 109, 72), 110, 61), 111, 47), 112, 115), 113, 98), 114, 105), 115, 110), 116, 58), 117, 47), 118, 98), 119, 105), 120, 110), 121, 10), 122, 105), 123, 110), 124, 99), 125, 108), 126, 117), 127, 100), 128, 101), 129, 32), 130, 47), 131, 101), 132, 116), 133, 99), 134, 47), 135, 102), 136, 105), 137, 110), 138, 105), 139, 116), 140, 46), 141, 100), 142, 47), 143, 42), 144, 46), 145, 99), 146, 111), 147, 110), 148, 102), 149, 10), 150, 114), 151, 117), 152, 110), 153, 32), 154, 47), 155, 115), 156, 98), 157, 105), 158, 110), 159, 47), 160, 104), 161, 119), 162, 99), 163, 108), 164, 111), 165, 99), 166, 107), 167, 10), 168, 116), 169, 97), 170, 115), 171, 107), 172, 32), 173, 47), 174, 98), 175, 105), 176, 110), 177, 47), 178, 101), 179, 99), 180, 104), 181, 111), 182, 32), 183, 111), 184, 107), 185, 10), 186, 115), 187, 101), 188, 114), 189, 118), 190, 105), 191, 99), 192, 101), 193, 32), 194, 47), 195, 115), 196, 98), 197, 105), 198, 110), 199, 47), 200, 115), 201, 121), 202, 115), 203, 108), 204, 111), 205, 103), 206, 100), 207, 10), 208, 116), 209, 116), 210, 121), 211, 32), 212, 47), 213, 100), 214, 101), 215, 118), 216, 47), 217, 116), 218, 116), 219, 121), 220, 49), 221, 10), 222), 12, 1);
fn vec_13(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 117), 2, 110), 3, 32), 4, 47), 5, 98), 6, 105), 7, 110), 8, 47), 9, 97), 10, 10), 11, 114), 12, 117), 13, 110), 14, 32), 15, 47), 16, 98), 17, 105), 18, 110), 19, 47), 20, 98), 21, 10), 22, 116), 23, 97), 24, 115), 25, 107), 26, 32), 27, 47), 28, 98), 29, 105), 30, 110), 31, 47), 32, 99), 33, 10), 34, 116), 35, 97), 36, 115), 37, 107), 38, 32), 39, 47), 40, 98), 41, 105), 42, 110), 43, 47), 44, 100), 45, 10), 46, 115), 47, 101), 48, 114), 49, 118), 50, 105), 51, 99), 52, 101), 53, 32), 54, 47), 55, 98), 56, 105), 57, 110), 58, 47), 59, 101), 60, 10), 61, 115), 62, 101), 63, 114), 64, 118), 65, 105), 66, 99), 67, 101), 68, 32), 69, 47), 70, 98), 71, 105), 72, 110), 73, 47), 74, 102), 75, 10), 76, 116), 77, 116), 78, 121), 79, 32), 80, 47), 81, 100), 82, 101), 83, 118), 84, 47), 85, 116), 86, 116), 87, 121), 88, 49), 89, 10), 90, 116), 91, 116), 92, 121), 93, 32), 94, 47), 95, 100), 96, 101), 97, 118), 98, 47), 99, 116), 100, 116), 101, 121), 102, 50), 103, 10), 104, 105), 105, 110), 106, 99), 107, 108), 108, 117), 109, 100), 110, 101), 111, 32), 112, 47), 113, 101), 114, 116), 115, 99), 116, 47), 117, 97), 118, 46), 119, 99), 120, 111), 121, 110), 122, 102), 123, 10), 124, 105), 125, 110), 126, 99), 127, 108), 128, 117), 129, 100), 130, 101), 131, 32), 132, 47), 133, 101), 134, 116), 135, 99), 136, 47), 137, 98), 138, 46), 139, 99), 140, 111), 141, 110), 142, 102), 143, 10), 144, 115), 145, 101), 146, 116), 147, 32), 148, 65), 149, 61), 150, 49), 151, 10), 152, 115), 153, 101), 154, 116), 155, 32), 156, 66), 157, 61), 158, 50), 159, 10), 160), 13, 1);
fn vec_14(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 104), 3, 101), 4, 97), 5, 100), 6, 101), 7, 114), 8, 13), 9, 10), 10, 104), 11, 111), 12, 115), 13, 116), 14, 32), 15, 119), 16, 101), 17, 98), 18, 48), 19, 49), 20, 13), 21, 10), 22, 114), 23, 117), 24, 110), 25, 108), 26, 101), 27, 118), 28, 101), 29, 108), 30, 32), 31, 51), 32, 13), 33, 10), 34, 115), 35, 101), 36, 114), 37, 118), 38, 105), 39, 99), 40, 101), 41, 32), 42, 47), 43, 115), 44, 98), 45, 105), 46, 110), 47, 47), 48, 115), 49, 115), 50, 104), 51, 100), 52, 13), 53, 10), 54), 14, 1);
fn vec_15(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 32), 1, 32), 2, 35), 3, 32), 4, 105), 5, 110), 6, 100), 7, 101), 8, 110), 9, 116), 10, 101), 11, 100), 12, 10), 13, 32), 14, 32), 15, 115), 16, 101), 17, 114), 18, 118), 19, 105), 20, 99), 21, 101), 22, 32), 23, 47), 24, 115), 25, 98), 26, 105), 27, 110), 28, 47), 29, 110), 30, 116), 31, 112), 32, 100), 33, 32), 34, 45), 35, 110), 36, 10), 37), 15, 1);
fn vec_16(s: ints) -> ints = record_one(run_vec(s, 0), 16, 1);
fn vec_17(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 111), 3, 110), 4, 101), 5, 10), 6, 10), 7, 35), 8, 32), 9, 116), 10, 119), 11, 111), 12, 13), 13, 10), 14, 32), 15, 32), 16, 32), 17, 10), 18), 17, 1);
fn vec_18(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 108), 2, 105), 3, 109), 4, 105), 5, 116), 6, 32), 7, 32), 8, 32), 9, 110), 10, 111), 11, 102), 12, 105), 13, 108), 14, 101), 15, 32), 16, 54), 17, 53), 18, 53), 19, 51), 20, 54), 21, 10), 22), 18, 1);
fn vec_19(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 104), 1, 111), 2, 115), 3, 116), 4, 32), 5, 110), 6, 111), 7, 100), 8, 101), 9, 49), 10), 19, 1);
fn vec_20(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 104), 1, 111), 2, 115), 3, 116), 4, 32), 5, 97), 6, 13), 7, 10), 8, 114), 9, 117), 10, 110), 11, 108), 12, 101), 13, 118), 14, 101), 15, 108), 16, 32), 17, 50), 18, 10), 19, 115), 20, 101), 21, 114), 22, 118), 23, 105), 24, 99), 25, 101), 26, 32), 27, 47), 28, 115), 29, 98), 30, 105), 31, 110), 32, 47), 33, 99), 34, 114), 35, 111), 36, 110), 37, 100), 38, 13), 39, 10), 40), 20, 1);
fn vec_21(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 110), 1, 101), 2, 116), 3, 119), 4, 111), 5, 114), 6, 107), 7, 32), 8, 108), 9, 111), 10, 32), 11, 32), 12, 32), 13, 10), 14), 21, 1);
fn vec_22(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 102), 1, 111), 2, 111), 3, 98), 4, 97), 5, 114), 6, 32), 7, 97), 8, 114), 9, 103), 10, 10), 11), 22, 0);
fn vec_23(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(s, 0, 104), 1, 111), 2, 115), 3, 116), 4, 10), 5), 23, 0);
fn vec_24(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 117), 2, 110), 3, 108), 4, 101), 5, 118), 6, 101), 7, 108), 8, 32), 9, 32), 10, 32), 11, 10), 12), 24, 0);
fn vec_25(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 101), 2, 114), 3, 118), 4, 105), 5, 99), 6, 101), 7), 25, 0);
fn vec_26(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 101), 2, 114), 3, 118), 4, 105), 5, 99), 6, 101), 7, 32), 8, 32), 9, 32), 10), 26, 0);
fn vec_27(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 117), 2, 110), 3, 108), 4, 101), 5, 118), 6, 101), 7, 108), 8, 32), 9, 50), 10, 10), 11, 114), 12, 117), 13, 110), 14, 108), 15, 101), 16, 118), 17, 101), 18, 108), 19, 32), 20, 51), 21, 10), 22), 27, 0);
fn vec_28(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 104), 1, 111), 2, 115), 3, 116), 4, 32), 5, 97), 6, 10), 7, 115), 8, 101), 9, 114), 10, 118), 11, 105), 12, 99), 13, 101), 14, 32), 15, 47), 16, 98), 17, 105), 18, 110), 19, 47), 20, 120), 21, 10), 22, 104), 23, 111), 24, 115), 25, 116), 26, 32), 27, 98), 28, 10), 29), 28, 0);
fn vec_29(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 110), 1, 101), 2, 116), 3, 119), 4, 111), 5, 114), 6, 107), 7, 32), 8, 101), 9, 116), 10, 104), 11, 48), 12, 13), 13, 10), 14, 110), 15, 101), 16, 116), 17, 119), 18, 111), 19, 114), 20, 107), 21, 32), 22, 101), 23, 116), 24, 104), 25, 49), 26, 13), 27, 10), 28), 29, 0);
fn vec_30(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 108), 1, 111), 2, 103), 3, 32), 4, 97), 5, 10), 6, 108), 7, 111), 8, 103), 9, 32), 10, 98), 11), 30, 0);
fn vec_31(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 103), 2, 114), 3, 111), 4, 117), 5, 112), 6, 115), 7, 32), 8, 97), 9, 10), 10, 99), 11, 103), 12, 114), 13, 111), 14, 117), 15, 112), 16, 115), 17, 32), 18, 98), 19, 10), 20), 31, 0);
fn vec_32(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 108), 2, 105), 3, 109), 4, 105), 5, 116), 6, 32), 7, 110), 8, 111), 9, 102), 10, 105), 11, 108), 12, 101), 13, 32), 14, 49), 15, 48), 16, 50), 17, 52), 18, 10), 19, 114), 20, 108), 21, 105), 22, 109), 23, 105), 24, 116), 25, 32), 26, 99), 27, 111), 28, 114), 29, 101), 30, 32), 31, 48), 32, 10), 33), 32, 0);
fn vec_33(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 104), 1, 111), 2, 115), 3, 116), 4, 32), 5, 97), 6, 0), 7, 10), 8), 33, 0);
fn vec_34(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 104), 1, 111), 2, 115), 3, 116), 4, 32), 5, 97), 6, 1), 7, 98), 8, 10), 9), 34, 0);
fn vec_35(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 104), 1, 111), 2, 115), 3, 116), 4, 9), 5, 109), 6, 121), 7, 98), 8, 111), 9, 120), 10, 10), 11), 35, 0);
fn vec_36(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 101), 2, 114), 3, 118), 4, 105), 5, 99), 6, 101), 7, 32), 8, 47), 9, 115), 10, 98), 11, 105), 12, 110), 13, 47), 14, 120), 15, 9), 16, 45), 17, 102), 18, 10), 19), 36, 0);
fn vec_37(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 98), 3, 97), 4, 100), 5, 9), 6, 99), 7, 111), 8, 109), 9, 109), 10, 101), 11, 110), 12, 116), 13, 10), 14), 37, 0);
fn vec_38(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 104), 1, 111), 2, 115), 3, 116), 4, 32), 5, 97), 6, 127), 7, 10), 8), 38, 0);
fn vec_39(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 104), 1, 111), 2, 115), 3, 116), 4, 32), 5, 97), 6, 13), 7, 108), 8, 111), 9, 103), 10, 32), 11, 98), 12, 10), 13), 39, 0);
fn vec_40(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(s, 0, 104), 1, 111), 2, 115), 3, 116), 4, 32), 5, 97), 6, 13), 7), 40, 0);
fn vec_41(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(s, 0, 72), 1, 79), 2, 83), 3, 84), 4, 32), 5, 97), 6, 10), 7), 41, 0);
fn vec_42(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 101), 2, 114), 3, 118), 4, 32), 5, 47), 6, 98), 7, 105), 8, 110), 9, 47), 10, 120), 11, 10), 12), 42, 0);
fn vec_43(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 104), 1, 111), 2, 115), 3, 116), 4, 115), 5, 32), 6, 97), 7, 10), 8), 43, 0);
fn vec_44(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 104), 1, 111), 2, 115), 3, 116), 4, 32), 5, 195), 6, 169), 7, 10), 8), 44, 0);
fn vec_45(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(s, 0, 108), 1, 111), 2, 103), 3, 32), 4, 97), 5, 11), 6, 10), 7), 45, 0);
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
  let p = g(st, 2010) in
  let f = g(st, 2011) in
  let t = g(st, 2012) in
  let ok = ((f == 0 && p == t) ? 1 : 0) in
  let ff = g(st, 2013) + 1 in
  let fg = g(st, 2014) in
  let fe = g(st, 2015) in
  wr(wr(wr(wr(wr(wr(wr(wr(st, 0, 1179209300), 1, p), 2, f), 3, t), 4, ok), 5, ff), 6, fg), 7, fe);
fn main(s: ints) -> ints = run_all(s);
