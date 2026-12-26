fn g(s: ints, i: int) -> int = ints_get(s, i, 0);
fn wr(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);
fn key_id(ln: int, hv1: int, hv2: int) -> int = ((ln == 11 && hv1 == 7714901 && hv2 == 16532802) ? 0 : ((ln == 14 && hv1 == 4618708 && hv2 == 5371428) ? 1 : ((ln == 8 && hv1 == 15771298 && hv2 == 2285448) ? 2 : ((ln == 10 && hv1 == 10448591 && hv2 == 9523141) ? 3 : ((ln == 9 && hv1 == 9812830 && hv2 == 15020511) ? 4 : ((ln == 11 && hv1 == 11038350 && hv2 == 13312459) ? 5 : ((ln == 12 && hv1 == 5515497 && hv2 == 10776067) ? 6 : ((ln == 7 && hv1 == 14969316 && hv2 == 5245645) ? 7 : ((ln == 6 && hv1 == 2654841 && hv2 == 4686255) ? 8 : ((ln == 8 && hv1 == 15879758 && hv2 == 2023958) ? 9 : ((ln == 9 && hv1 == 16254285 && hv2 == 7443170) ? 10 : ((ln == 10 && hv1 == 5292691 && hv2 == 3046435) ? 11 : -1))))))))))));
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
fn vec_0(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 112), 4, 97), 5, 114), 6, 97), 7, 108), 8, 108), 9, 101), 10, 108), 11, 61), 12, 121), 13, 101), 14, 115), 15, 10), 16), 0, 1);
fn vec_1(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 105), 4, 110), 5, 116), 6, 101), 7, 114), 8, 97), 9, 99), 10, 116), 11, 105), 12, 118), 13, 101), 14, 61), 15, 121), 16, 101), 17, 115), 18, 10), 19), 1, 1);
fn vec_2(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 115), 4, 104), 5, 101), 6, 108), 7, 108), 8, 61), 9, 121), 10, 101), 11, 115), 12, 10), 13), 2, 1);
fn vec_3(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 117), 4, 110), 5, 105), 6, 99), 7, 111), 8, 100), 9, 101), 10, 61), 11, 121), 12, 101), 13, 115), 14, 10), 15), 3, 1);
fn vec_4(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 108), 4, 111), 5, 103), 6, 103), 7, 101), 8, 114), 9, 61), 10, 121), 11, 101), 12, 115), 13, 10), 14), 4, 1);
fn vec_5(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 108), 4, 111), 5, 103), 6, 95), 7, 112), 8, 97), 9, 116), 10, 104), 11, 61), 12, 121), 13, 101), 14, 115), 15, 10), 16), 5, 1);
fn vec_6(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 101), 4, 110), 5, 118), 6, 95), 7, 97), 8, 108), 9, 108), 10, 111), 11, 119), 12, 61), 13, 121), 14, 101), 15, 115), 16, 10), 17), 6, 1);
fn vec_7(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 110), 4, 101), 5, 101), 6, 100), 7, 61), 8, 121), 9, 101), 10, 115), 11, 10), 12), 7, 1);
fn vec_8(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 117), 4, 115), 5, 101), 6, 61), 7, 121), 8, 101), 9, 115), 10, 10), 11), 8, 1);
fn vec_9(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 97), 4, 102), 5, 116), 6, 101), 7, 114), 8, 61), 9, 121), 10, 101), 11, 115), 12, 10), 13), 9, 1);
fn vec_10(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 98), 4, 101), 5, 102), 6, 111), 7, 114), 8, 101), 9, 61), 10, 121), 11, 101), 12, 115), 13, 10), 14), 10, 1);
fn vec_11(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 112), 4, 114), 5, 111), 6, 118), 7, 105), 8, 100), 9, 101), 10, 61), 11, 121), 12, 101), 13, 115), 14, 10), 15), 11, 1);
fn vec_12(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 79), 3, 112), 4, 101), 5, 110), 6, 82), 7, 67), 8, 32), 9, 47), 10, 101), 11, 116), 12, 99), 13, 47), 14, 114), 15, 99), 16, 46), 17, 99), 18, 111), 19, 110), 20, 102), 21, 10), 22, 10), 23, 114), 24, 99), 25, 95), 26, 112), 27, 97), 28, 114), 29, 97), 30, 108), 31, 108), 32, 101), 33, 108), 34, 61), 35, 89), 36, 69), 37, 83), 38, 10), 39, 114), 40, 99), 41, 95), 42, 105), 43, 110), 44, 116), 45, 101), 46, 114), 47, 97), 48, 99), 49, 116), 50, 105), 51, 118), 52, 101), 53, 61), 54, 78), 55, 79), 56, 10), 57, 114), 58, 99), 59, 95), 60, 115), 61, 104), 62, 101), 63, 108), 64, 108), 65, 61), 66, 47), 67, 98), 68, 105), 69, 110), 70, 47), 71, 115), 72, 104), 73, 10), 74, 114), 75, 99), 76, 95), 77, 117), 78, 110), 79, 105), 80, 99), 81, 111), 82, 100), 83, 101), 84, 61), 85, 89), 86, 69), 87, 83), 88, 10), 89, 114), 90, 99), 91, 95), 92, 108), 93, 111), 94, 103), 95, 103), 96, 101), 97, 114), 98, 61), 99, 89), 100, 69), 101, 83), 102, 10), 103, 114), 104, 99), 105, 95), 106, 108), 107, 111), 108, 103), 109, 95), 110, 112), 111, 97), 112, 116), 113, 104), 114, 61), 115, 47), 116, 118), 117, 97), 118, 114), 119, 47), 120, 108), 121, 111), 122, 103), 123, 47), 124, 114), 125, 99), 126, 46), 127, 108), 128, 111), 129, 103), 130, 10), 131, 114), 132, 99), 133, 95), 134, 101), 135, 110), 136, 118), 137, 95), 138, 97), 139, 108), 140, 108), 141, 111), 142, 119), 143, 61), 144, 84), 145, 69), 146, 82), 147, 77), 148, 10), 149, 114), 150, 99), 151, 95), 152, 110), 153, 101), 154, 101), 155, 100), 156, 61), 157, 110), 158, 101), 159, 116), 160, 10), 161, 114), 162, 99), 163, 95), 164, 117), 165, 115), 166, 101), 167, 61), 168, 108), 169, 111), 170, 103), 171, 103), 172, 101), 173, 114), 174, 10), 175, 114), 176, 99), 177, 95), 178, 97), 179, 102), 180, 116), 181, 101), 182, 114), 183, 61), 184, 99), 185, 108), 186, 111), 187, 99), 188, 107), 189, 10), 190, 114), 191, 99), 192, 95), 193, 98), 194, 101), 195, 102), 196, 111), 197, 114), 198, 101), 199, 61), 200, 108), 201, 111), 202, 99), 203, 97), 204, 108), 205, 10), 206, 114), 207, 99), 208, 95), 209, 112), 210, 114), 211, 111), 212, 118), 213, 105), 214, 100), 215, 101), 216, 61), 217, 105), 218, 110), 219, 105), 220, 116), 221, 10), 222), 12, 1);
fn vec_13(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 99), 3, 111), 4, 109), 5, 109), 6, 101), 7, 110), 8, 116), 9, 13), 10, 10), 11, 114), 12, 99), 13, 95), 14, 112), 15, 97), 16, 114), 17, 97), 18, 108), 19, 108), 20, 101), 21, 108), 22, 61), 23, 89), 24, 69), 25, 83), 26, 13), 27, 10), 28, 114), 29, 99), 30, 95), 31, 108), 32, 111), 33, 103), 34, 103), 35, 101), 36, 114), 37, 61), 38, 78), 39, 79), 40, 13), 41, 10), 42, 114), 43, 99), 44, 95), 45, 108), 46, 111), 47, 103), 48, 95), 49, 112), 50, 97), 51, 116), 52, 104), 53, 61), 54, 47), 55, 118), 56, 97), 57, 114), 58, 47), 59, 108), 60, 111), 61, 103), 62, 47), 63, 114), 64, 99), 65, 46), 66, 108), 67, 111), 68, 103), 69, 13), 70, 10), 71), 13, 1);
fn vec_14(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 112), 4, 97), 5, 114), 6, 97), 7, 108), 8, 108), 9, 101), 10, 108), 11, 32), 12, 61), 13, 32), 14, 89), 15, 69), 16, 83), 17, 10), 18, 114), 19, 99), 20, 95), 21, 117), 22, 110), 23, 105), 24, 99), 25, 111), 26, 100), 27, 101), 28, 32), 29, 61), 30, 32), 31, 78), 32, 79), 33, 10), 34), 14, 1);
fn vec_15(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 32), 1, 32), 2, 114), 3, 99), 4, 95), 5, 110), 6, 101), 7, 101), 8, 100), 9, 61), 10, 108), 11, 111), 12, 99), 13, 97), 14, 108), 15, 109), 16, 111), 17, 117), 18, 110), 19, 116), 20, 10), 21, 32), 22, 32), 23, 35), 24, 32), 25, 105), 26, 110), 27, 100), 28, 101), 29, 110), 30, 116), 31, 101), 32, 100), 33, 32), 34, 99), 35, 111), 36, 109), 37, 109), 38, 101), 39, 110), 40, 116), 41, 10), 42), 15, 1);
fn vec_16(s: ints) -> ints = record_one(run_vec(s, 0), 16, 1);
fn vec_17(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 111), 3, 110), 4, 101), 5, 10), 6, 10), 7, 35), 8, 32), 9, 116), 10, 119), 11, 111), 12, 13), 13, 10), 14, 32), 15, 32), 16, 32), 17, 10), 18), 17, 1);
fn vec_18(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 101), 4, 110), 5, 118), 6, 95), 7, 97), 8, 108), 9, 108), 10, 111), 11, 119), 12, 61), 13, 34), 14, 84), 15, 69), 16, 82), 17, 77), 18, 32), 19, 76), 20, 65), 21, 78), 22, 71), 23, 34), 24, 10), 25, 114), 26, 99), 27, 95), 28, 97), 29, 102), 30, 116), 31, 101), 32, 114), 33, 61), 34, 34), 35, 110), 36, 101), 37, 116), 38, 32), 39, 108), 40, 111), 41, 103), 42, 103), 43, 101), 44, 114), 45, 34), 46, 10), 47), 18, 1);
fn vec_19(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 112), 4, 97), 5, 114), 6, 97), 7, 108), 8, 108), 9, 101), 10, 108), 11, 61), 12, 89), 13, 69), 14, 83), 15), 19, 1);
fn vec_20(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 112), 4, 97), 5, 114), 6, 97), 7, 108), 8, 108), 9, 101), 10, 108), 11, 61), 12, 89), 13, 69), 14, 83), 15, 13), 16, 10), 17, 114), 18, 99), 19, 95), 20, 108), 21, 111), 22, 103), 23, 103), 24, 101), 25, 114), 26, 61), 27, 78), 28, 79), 29, 10), 30, 114), 31, 99), 32, 95), 33, 117), 34, 110), 35, 105), 36, 99), 37, 111), 38, 100), 39, 101), 40, 61), 41, 89), 42, 69), 43, 83), 44, 13), 45, 10), 46), 20, 1);
fn vec_21(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 115), 4, 104), 5, 101), 6, 108), 7, 108), 8, 61), 9, 47), 10, 98), 11, 105), 12, 110), 13, 47), 14, 115), 15, 104), 16, 32), 17, 32), 18, 32), 19, 10), 20), 21, 1);
fn vec_22(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 108), 4, 111), 5, 103), 6, 95), 7, 112), 8, 97), 9, 116), 10, 104), 11, 61), 12, 47), 13, 118), 14, 97), 15, 114), 16, 47), 17, 108), 18, 111), 19, 103), 20, 47), 21, 111), 22, 112), 23, 101), 24, 110), 25, 114), 26, 99), 27, 45), 28, 98), 29, 111), 30, 111), 31, 116), 32, 46), 33, 108), 34, 111), 35, 103), 36, 10), 37, 114), 38, 99), 39, 95), 40, 112), 41, 114), 42, 111), 43, 118), 44, 105), 45, 100), 46, 101), 47, 61), 48, 109), 49, 121), 50, 46), 51, 115), 52, 118), 53, 99), 54, 95), 55, 49), 56, 10), 57), 22, 1);
fn vec_23(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 117), 4, 110), 5, 107), 6, 110), 7, 111), 8, 119), 9, 110), 10, 61), 11, 121), 12, 101), 13, 115), 14, 10), 15), 23, 0);
fn vec_24(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 112), 4, 97), 5, 114), 6, 97), 7, 108), 8, 108), 9, 101), 10, 108), 11, 32), 12, 89), 13, 69), 14, 83), 15, 10), 16), 24, 0);
fn vec_25(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 112), 4, 97), 5, 114), 6, 97), 7, 108), 8, 108), 9, 101), 10, 108), 11, 61), 12, 10), 13), 25, 0);
fn vec_26(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 112), 4, 97), 5, 114), 6, 97), 7, 108), 8, 108), 9, 101), 10, 108), 11, 61), 12, 32), 13, 32), 14, 32), 15, 10), 16), 26, 0);
fn vec_27(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 112), 4, 97), 5, 114), 6, 97), 7, 108), 8, 108), 9, 101), 10, 108), 11, 61), 12, 89), 13, 69), 14, 83), 15, 10), 16, 114), 17, 99), 18, 95), 19, 112), 20, 97), 21, 114), 22, 97), 23, 108), 24, 108), 25, 101), 26, 108), 27, 61), 28, 78), 29, 79), 30, 10), 31), 27, 0);
fn vec_28(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 112), 4, 114), 5, 111), 6, 118), 7, 105), 8, 100), 9, 101), 10, 61), 11, 97), 12, 10), 13, 114), 14, 99), 15, 95), 16, 108), 17, 111), 18, 103), 19, 103), 20, 101), 21, 114), 22, 61), 23, 89), 24, 69), 25, 83), 26, 10), 27, 114), 28, 99), 29, 95), 30, 112), 31, 114), 32, 111), 33, 118), 34, 105), 35, 100), 36, 101), 37, 61), 38, 98), 39, 10), 40), 28, 0);
fn vec_29(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 110), 4, 101), 5, 101), 6, 100), 7, 61), 8, 97), 9, 13), 10, 10), 11, 114), 12, 99), 13, 95), 14, 117), 15, 115), 16, 101), 17, 61), 18, 98), 19, 13), 20, 10), 21, 114), 22, 99), 23, 95), 24, 110), 25, 101), 26, 101), 27, 100), 28, 61), 29, 99), 30, 13), 31, 10), 32), 29, 0);
fn vec_30(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 117), 4, 110), 5, 105), 6, 99), 7, 111), 8, 100), 9, 101), 10, 61), 11, 89), 12, 69), 13, 83), 14, 10), 15, 114), 16, 99), 17, 95), 18, 117), 19, 110), 20, 105), 21, 99), 22, 111), 23, 100), 24, 101), 25, 61), 26, 78), 27, 79), 28), 30, 0);
fn vec_31(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 112), 4, 97), 5, 114), 6, 97), 7, 108), 8, 108), 9, 101), 10, 108), 11, 61), 12, 89), 13, 69), 14, 83), 15, 0), 16, 10), 17), 31, 0);
fn vec_32(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 112), 4, 97), 5, 114), 6, 97), 7, 108), 8, 108), 9, 101), 10, 108), 11, 61), 12, 89), 13, 1), 14, 83), 15, 10), 16), 32, 0);
fn vec_33(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 112), 4, 97), 5, 114), 6, 97), 7, 108), 8, 108), 9, 101), 10, 108), 11, 9), 12, 61), 13, 89), 14, 69), 15, 83), 16, 10), 17), 33, 0);
fn vec_34(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 112), 4, 97), 5, 114), 6, 97), 7, 108), 8, 108), 9, 101), 10, 108), 11, 61), 12, 89), 13, 69), 14, 83), 15, 9), 16, 78), 17, 79), 18, 10), 19), 34, 0);
fn vec_35(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 98), 3, 97), 4, 100), 5, 9), 6, 99), 7, 111), 8, 109), 9, 109), 10, 101), 11, 110), 12, 116), 13, 10), 14), 35, 0);
fn vec_36(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 112), 4, 97), 5, 114), 6, 97), 7, 108), 8, 108), 9, 101), 10, 108), 11, 61), 12, 89), 13, 69), 14, 83), 15, 127), 16, 10), 17), 36, 0);
fn vec_37(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 112), 4, 97), 5, 114), 6, 97), 7, 108), 8, 108), 9, 101), 10, 108), 11, 61), 12, 89), 13, 69), 14, 83), 15, 13), 16, 114), 17, 99), 18, 95), 19, 108), 20, 111), 21, 103), 22, 103), 23, 101), 24, 114), 25, 61), 26, 78), 27, 79), 28, 10), 29), 37, 0);
fn vec_38(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 112), 4, 97), 5, 114), 6, 97), 7, 108), 8, 108), 9, 101), 10, 108), 11, 61), 12, 89), 13, 69), 14, 83), 15, 13), 16), 38, 0);
fn vec_39(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(s, 0, 61), 1, 121), 2, 101), 3, 115), 4, 10), 5), 39, 0);
fn vec_40(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 82), 1, 67), 2, 95), 3, 80), 4, 65), 5, 82), 6, 65), 7, 76), 8, 76), 9, 69), 10, 76), 11, 61), 12, 89), 13, 69), 14, 83), 15, 10), 16), 40, 0);
fn vec_41(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 108), 4, 111), 5, 103), 6, 61), 7, 121), 8, 101), 9, 115), 10, 10), 11), 41, 0);
fn vec_42(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 112), 4, 97), 5, 114), 6, 97), 7, 108), 8, 108), 9, 101), 10, 108), 11, 115), 12, 61), 13, 121), 14, 101), 15, 115), 16, 10), 17), 42, 0);
fn vec_43(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 112), 4, 97), 5, 114), 6, 97), 7, 108), 8, 108), 9, 101), 10, 108), 11, 61), 12, 89), 13, 195), 14, 169), 15, 10), 16), 43, 0);
fn vec_44(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 95), 3, 108), 4, 111), 5, 103), 6, 103), 7, 101), 8, 114), 9, 61), 10, 89), 11, 69), 12, 83), 13, 11), 14, 10), 15), 44, 0);
fn vec_45(s: ints) -> ints = record_one(run_vec(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 99), 2, 45), 3, 112), 4, 97), 5, 114), 6, 97), 7, 108), 8, 108), 9, 101), 10, 108), 11, 61), 12, 89), 13, 69), 14, 83), 15, 10), 16), 45, 0);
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
  wr(wr(wr(wr(wr(wr(wr(wr(st, 0, 1330791241), 1, p), 2, f), 3, t), 4, ok), 5, ff), 6, fg), 7, fe);
fn main(s: ints) -> ints = run_all(s);
