// Pure-GS zero-libc replacement for batch29/gs_greenchat_yield_margin_retention.c
// Compiled via scripts/gs-selfhost-compile.sh to standalone ELF64 (0 libc, 0 C).
//
// mode 0 = residual, mode 1 = mask, mode 2 = published, mode 3 = shortfall; invalid = -1.

fn yield_margin_retention(
  mode:int,
  p0:int, p1:int, p2:int, p3:int, p4:int, p5:int,
  p6:int, p7:int, p8:int, p9:int, p10:int, p11:int,
  p12:int, p13:int, p14:int, p15:int, p16:int, p17:int
) -> int =
  let ok = (p0 >= 0 && p0 <= 100000000 &&
            p1 >= 0 && p1 <= 100000 &&
            p2 >= 0 && p2 <= 100000 &&
            p3 >= 0 && p3 <= 100000 &&
            p4 >= 0 && p4 <= 100000 &&
            p5 >= 0 && p5 <= 100000 &&
            p6 >= 0 && p6 <= 10000 &&
            p7 >= 0 && p7 <= 100000 &&
            p8 >= 1 && p8 <= 100000000 &&
            p9 >= 0 && p9 <= 100000 &&
            p10 >= 0 && p10 <= 100000 &&
            p11 >= 0 && p11 <= 100000 &&
            p12 >= 0 && p12 <= 100000000 &&
            p13 >= 0 && p13 <= 100000000 &&
            p14 >= 0 && p14 <= 100000 &&
            p15 >= 0 && p15 <= 1 &&
            p16 >= 0 && p16 <= 10000 &&
            p17 >= 0 && p17 <= 100000000) ? 1 : 0 in
  ok == 0 ? -1 :
  (let retained = (p15 == 1 && p17 <= p0 && (p0 - p17) <= p8) ? ((p12 * p16) / 10000) : 0 in
   let r_raw = (p12 <= 0 || p12 > 100000000 || p13 < 0 || p13 > 100000000) ? 0 : ((p13 * 10000) / p12) in
   let ratio = r_raw < 10000 ? r_raw : 10000 in
   let loyalty = (p11 * ratio) / 10000 in
   let competitive = p1 + p9 + p14 + loyalty in
   let ac_raw = p2 - p3 - p4 in
   let after_charges = ac_raw > 0 ? ac_raw : 0 in
   let affordable = p10 < after_charges ? p10 : after_charges in
   let published = competitive < affordable ? competitive : affordable in
   let sf_raw = competitive - published in
   let shortfall = sf_raw > 0 ? sf_raw : 0 in
   let pool_yield = (retained * p2) / 10000 in
   let user_reward = (retained * published) / 10000 in
   let risk_charge = (retained * p3) / 10000 in
   let min_margin = (retained * p4) / 10000 in
   let res_raw = pool_yield - user_reward - risk_charge in
   let residual = res_raw > 0 ? res_raw : 0 in
   let port_ret_bp = p12 == 0 ? 10000 : ((retained * 10000) / p12) in
   let w_shortfall = retained == 0 ? 0 : shortfall in
   let m0 = p9 < p5 ? 1 : 0 in
   let m1 = (p15 == 0 && p12 > 0) ? 2 : 0 in
   let m2 = (p15 == 1 && p17 > p0) ? 4 : 0 in
   let m3 = (p15 == 1 && p17 <= p0 && (p0 - p17) > p8) ? 8 : 0 in
   let m4 = (retained > 0 && residual < min_margin) ? 16 : 0 in
   let m5 = port_ret_bp < p6 ? 32 : 0 in
   let m6 = w_shortfall > p7 ? 64 : 0 in
   let m7 = p12 == 0 ? 128 : 0 in
   let mask = m0 + m1 + m2 + m3 + m4 + m5 + m6 + m7 in
   mode == 0 ? residual :
   (mode == 1 ? mask :
    (mode == 2 ? published :
     (mode == 3 ? shortfall : -1))));
