// Pure-GS zero-libc replacement of gs_greenchat_yield_policy.c (batch30)
fn imin(a: int, b: int) -> int = (a < b) ? a : b;
fn imax(a: int, b: int) -> int = (a > b) ? a : b;

fn deployable(liab: int, pend: int, str: int, op: int, floor_bp: int) -> int =
  (liab < 0 || liab > 100000000 || pend < 0 || pend > 100000000 ||
   str < 0 || str > 100000000 || op < 0 || op > 100000000 ||
   floor_bp < 0 || floor_bp > 10000) ? (0 - 1) :
  let floor_res = (liab * floor_bp + 9999) / 10000 in
  let wd_res = pend + str + op in
  let reserve = imin(liab, imax(floor_res, wd_res)) in
  liab - reserve;

fn target_apr(mkt: int, prem: int, vip: int, loy: int, adv: int, pool: int, risk: int, margin: int) -> int =
  (mkt < 0 || mkt > 100000 || prem < 0 || prem > 100000 || vip < 0 || vip > 100000 ||
   loy < 0 || loy > 100000 || adv < 0 || adv > 100000 || pool < 0 || pool > 100000 ||
   risk < 0 || risk > 100000 || margin < 0 || margin > 100000) ? (0 - 1) :
  let comp = mkt + prem + vip + loy in
  let after_ch = imax(0, pool - risk - margin) in
  let afford = imin(adv, after_ch) in
  imin(comp, afford);

fn settle_user(real: int, targ: int, sm_avail: int, sm_lim: int, res_bp: int, min_plat_bp: int) -> int =
  (real < 0 || real > 100000000 || targ < 0 || targ > 100000000 ||
   sm_avail < 0 || sm_avail > 100000000 || sm_lim < 0 || sm_lim > 100000000 ||
   res_bp < 0 || res_bp > 10000 || min_plat_bp < 0 || min_plat_bp > 10000 ||
   (res_bp + min_plat_bp) > 10000) ? (0 - 1) :
  let risk_res = (real * res_bp) / 10000 in
  let min_plat = (real * min_plat_bp) / 10000 in
  let org_cap = real - risk_res - min_plat in
  let org_user = imin(targ, org_cap) in
  let rem = targ - org_user in
  let draw = imin(rem, imin(sm_avail, sm_lim)) in
  org_user + draw;

fn settle_plat(real: int, targ: int, res_bp: int, min_plat_bp: int) -> int =
  (real < 0 || real > 100000000 || targ < 0 || targ > 100000000 ||
   res_bp < 0 || res_bp > 10000 || min_plat_bp < 0 || min_plat_bp > 10000 ||
   (res_bp + min_plat_bp) > 10000) ? (0 - 1) :
  let risk_res = (real * res_bp) / 10000 in
  let min_plat = (real * min_plat_bp) / 10000 in
  let org_cap = real - risk_res - min_plat in
  let org_user = imin(targ, org_cap) in
  real - risk_res - org_user;

fn borrow_apr(util: int, opt: int, base: int, bef: int, aft: int, max_bp: int) -> int =
  (util < 0 || util > 10000 || opt <= 0 || opt >= 10000 ||
   base < 0 || base > 100000 || bef < 0 || bef > 100000 ||
   aft < 0 || aft > 100000 || max_bp < 0 || max_bp > 100000) ? (0 - 1) :
  let raw = (util <= opt) ?
    (base + (bef * util) / opt) :
    (base + bef + (aft * (util - opt)) / (10000 - opt))
  in
  imin(raw, max_bp);

fn gs_greenchat_yield_policy_main() -> int =
  let ok =
    ((deployable(10000, 500, 300, 200, 1500) == 8500) ? 1 : 0) +
    ((target_apr(400, 200, 100, 50, 900, 1000, 100, 100) == 750) ? 1 : 0) +
    ((settle_user(10000, 9000, 500, 300, 1000, 1000) == 8300) ? 1 : 0) +
    ((settle_plat(10000, 9000, 1000, 1000) == 1000) ? 1 : 0) +
    ((borrow_apr(5000, 8000, 200, 800, 5000, 4000) == 700) ? 1 : 0)
  in
  (ok == 5) ? 0 : 1;
