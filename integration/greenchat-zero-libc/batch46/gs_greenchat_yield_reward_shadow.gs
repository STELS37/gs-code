// Pure-GS zero-libc replacement of gs_greenchat_yield_reward_shadow.c (batch46)
fn valid_req(p0: int, p1: int, p2: int, p3: int, p4: int,
             p5: int, p6: int, p7: int, p8: int) -> int =
  (p0 >= 0 && p0 <= 31536000 &&
   p1 >= 0 && p1 <= 20000 &&
   p2 >= 0 && p2 <= 20000 &&
   p3 >= 0 && p3 <= 5000000 &&
   p4 >= 0 && p4 <= 31536000 &&
   p5 >= 0 && p5 <= 20000 &&
   p6 >= 0 && p6 <= 20000 &&
   p7 >= 0 && p7 <= 5000000 &&
   p8 >= 0 && p8 <= 100000000) ? 1 : 0;

fn check_shadow(p0: int, p1: int, p2: int, p3: int, p4: int,
                p5: int, p6: int, p7: int, p8: int,
                exp_acc: int, exp_rem: int) -> int =
  (valid_req(p0, p1, p2, p3, p4, p5, p6, p7, p8) == 0)
    ? ((exp_acc == (0 - 1) && exp_rem == (0 - 1)) ? 1 : 0)
    : (let denom = 315360000000 in
       let num1 = p3 * (p0 * (p1 + p2)) in
       let rew1 = num1 / denom in
       let rem1 = num1 % denom in
       let num2 = rem1 + p7 * (p4 * (p5 + p6)) in
       let rew2 = num2 / denom in
       let rem2 = num2 % denom in
       let acc = p8 + rew1 + rew2 in
       (acc == exp_acc && rem2 == exp_rem) ? 1 : 0);

fn gs_greenchat_yield_reward_shadow_main() -> int =
  let ok =
    check_shadow(31536000, 1000, 0, 100000, 0, 0, 0, 0, 50, 10050, 0) +
    check_shadow(0 - 1, 0, 0, 0, 0, 0, 0, 0, 0, 0 - 1, 0 - 1)
  in
  (ok == 2) ? 0 : 1;
