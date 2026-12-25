// Pure-GS W1 multi-mode CLI: batch11/gs_greenchat_mjs_yield_policy.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch11/gs_greenchat_mjs_yield_policy.c
// Modes:
//   --selftest                 -> exit 0 if 5/5 checks pass (else 1)
//   --deployable <5 ints>      -> exit deployable (clamped 0..255; 255=invalid)
//   --target-apr <8 ints>      -> exit apr_bp (clamped 0..255; 255=invalid)
//   --user-reward <6 ints>     -> exit user_reward (clamped 0..255; 255=invalid)
//   --platform-rev <6 ints>    -> exit platform_rev (clamped 0..255; 255=invalid)
//   --borrow-apr <6 ints>      -> exit borrow_apr_bp (clamped 0..255; 255=invalid)
//   invalid argc/mode          -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn imin(a:int, b:int) -> int = a < b ? a : b;
fn imax(a:int, b:int) -> int = a > b ? a : b;
fn clamp255(v:int) -> int = v < 0 ? 255 : (v > 255 ? 255 : v);

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 && eq_b(ai, 8, 115) == 1 &&
  eq_b(ai, 9, 116) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_dep_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 100) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 112) == 1 && eq_b(ai, 5, 108) == 1 &&
  eq_b(ai, 6, 111) == 1 && eq_b(ai, 7, 121) == 1 && eq_b(ai, 8, 97) == 1 &&
  eq_b(ai, 9, 98) == 1 && eq_b(ai, 10, 108) == 1 && eq_b(ai, 11, 101) == 1 &&
  eq_b(ai, 12, 0) == 1 ? 1 : 0;

fn is_tgt_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 116) == 1 &&
  eq_b(ai, 3, 97) == 1 && eq_b(ai, 4, 114) == 1 && eq_b(ai, 5, 103) == 1 &&
  eq_b(ai, 6, 101) == 1 && eq_b(ai, 7, 116) == 1 && eq_b(ai, 8, 45) == 1 &&
  eq_b(ai, 9, 97) == 1 && eq_b(ai, 10, 112) == 1 && eq_b(ai, 11, 114) == 1 &&
  eq_b(ai, 12, 0) == 1 ? 1 : 0;

fn is_rew_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 117) == 1 &&
  eq_b(ai, 3, 115) == 1 && eq_b(ai, 4, 101) == 1 && eq_b(ai, 5, 114) == 1 &&
  eq_b(ai, 6, 45) == 1 && eq_b(ai, 7, 114) == 1 && eq_b(ai, 8, 101) == 1 &&
  eq_b(ai, 9, 119) == 1 && eq_b(ai, 10, 97) == 1 && eq_b(ai, 11, 114) == 1 &&
  eq_b(ai, 12, 100) == 1 && eq_b(ai, 13, 0) == 1 ? 1 : 0;

fn is_rev_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 112) == 1 &&
  eq_b(ai, 3, 108) == 1 && eq_b(ai, 4, 97) == 1 && eq_b(ai, 5, 116) == 1 &&
  eq_b(ai, 6, 102) == 1 && eq_b(ai, 7, 111) == 1 && eq_b(ai, 8, 114) == 1 &&
  eq_b(ai, 9, 109) == 1 && eq_b(ai, 10, 45) == 1 && eq_b(ai, 11, 114) == 1 &&
  eq_b(ai, 12, 101) == 1 && eq_b(ai, 13, 118) == 1 && eq_b(ai, 14, 0) == 1 ? 1 : 0;

fn is_bor_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 98) == 1 &&
  eq_b(ai, 3, 111) == 1 && eq_b(ai, 4, 114) == 1 && eq_b(ai, 5, 114) == 1 &&
  eq_b(ai, 6, 111) == 1 && eq_b(ai, 7, 119) == 1 && eq_b(ai, 8, 45) == 1 &&
  eq_b(ai, 9, 97) == 1 && eq_b(ai, 10, 112) == 1 && eq_b(ai, 11, 114) == 1 &&
  eq_b(ai, 12, 0) == 1 ? 1 : 0;

fn parse_u64_7(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  let c1 = cli_argv_byte(ai, 1) in
  let c2 = cli_argv_byte(ai, 2) in
  let c3 = cli_argv_byte(ai, 3) in
  let c4 = cli_argv_byte(ai, 4) in
  let c5 = cli_argv_byte(ai, 5) in
  let c6 = cli_argv_byte(ai, 6) in
  is_dig(c0) == 0 ? -1 :
  let v0 = c0 - 48 in
  c1 == 0 ? v0 : (is_dig(c1) == 0 ? -1 :
  let v1 = v0 * 10 + (c1 - 48) in
  c2 == 0 ? v1 : (is_dig(c2) == 0 ? -1 :
  let v2 = v1 * 10 + (c2 - 48) in
  c3 == 0 ? v2 : (is_dig(c3) == 0 ? -1 :
  let v3 = v2 * 10 + (c3 - 48) in
  c4 == 0 ? v3 : (is_dig(c4) == 0 ? -1 :
  let v4 = v3 * 10 + (c4 - 48) in
  c5 == 0 ? v4 : (is_dig(c5) == 0 ? -1 :
  let v5 = v4 * 10 + (c5 - 48) in
  c6 == 0 ? v5 : (is_dig(c6) == 0 ? -1 : v5 * 10 + (c6 - 48)))))));

fn deployable(liab:int, pend:int, stress:int, ops:int, fbp:int) -> int =
  (liab < 0 || pend < 0 || stress < 0 || ops < 0 || fbp < 0 || fbp > 10000) ? -1 :
  liab - imin(liab, imax((liab * fbp + 9999) / 10000, pend + stress + ops));

fn target_apr(r0:int, r1:int, r2:int, r3:int, r4:int, r5:int, r6:int, r7:int) -> int =
  (r0 < 0 || r1 < 0 || r2 < 0 || r3 < 0 || r4 < 0 || r5 < 0 || r6 < 0 || r7 < 0) ? -1 :
  imin(r0 + r1 + r2 + r3, imin(r4, imax(0, r5 - r6 - r7)));

fn user_reward(real:int, tgt:int, sav:int, slim:int, rbp:int, mbp:int) -> int =
  (real < 0 || tgt < 0 || sav < 0 || slim < 0 || rbp < 0 || mbp < 0 || rbp + mbp > 10000) ? -1 :
  let ocap = real - (real * rbp) / 10000 - (real * mbp) / 10000 in
  let ousr = imin(tgt, ocap) in
  ousr + imin(tgt - ousr, imin(sav, slim));

fn platform_rev(real:int, tgt:int, rbp:int, mbp:int) -> int =
  (real < 0 || tgt < 0 || rbp < 0 || mbp < 0 || rbp + mbp > 10000) ? -1 :
  let rres = (real * rbp) / 10000 in
  let ousr = imin(tgt, real - rres - (real * mbp) / 10000) in
  real - rres - ousr;

fn borrow_apr(u:int, opt:int, base:int, bef:int, aft:int, mx:int) -> int =
  (u < 0 || u > 10000 || opt <= 0 || opt >= 10000 || base < 0 || bef < 0 || aft < 0 || mx < 0) ? -1 :
  imin(u <= opt ? (base + (bef * u) / opt) : (base + bef + (aft * (u - opt)) / (10000 - opt)), mx);

fn run_selftest(x:int) -> int =
  let c1 = deployable(100000, 10000, 5000, 2000, 1000) == 83000 ? 1 : 0 in
  let c2 = target_apr(400, 50, 25, 25, 600, 800, 100, 150) == 500 ? 1 : 0 in
  let c3 = user_reward(10000, 8000, 500, 400, 1000, 1500) == 7900 ? 1 : 0 in
  let c4 = platform_rev(10000, 8000, 1000, 1500) == 1500 ? 1 : 0 in
  let c5 = borrow_apr(4000, 8000, 200, 400, 1000, 1500) == 400 ? 1 : 0 in
  c1 + c2 + c3 + c4 + c5 == 5 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let df = ac == 7 ? is_dep_flag(1) : 0 in
  let tf = ac == 10 ? is_tgt_flag(1) : 0 in
  let wf = ac == 8 ? is_rew_flag(1) : 0 in
  let vf = ac == 8 ? is_rev_flag(1) : 0 in
  let bf = ac == 8 ? is_bor_flag(1) : 0 in
  let anym = (df == 1 || tf == 1 || wf == 1 || vf == 1 || bf == 1) ? 1 : 0 in
  let a0 = anym == 1 ? parse_u64_7(2) : 0 in
  let a1 = anym == 1 ? parse_u64_7(3) : 0 in
  let a2 = anym == 1 ? parse_u64_7(4) : 0 in
  let a3 = anym == 1 ? parse_u64_7(5) : 0 in
  let a4 = anym == 1 ? parse_u64_7(6) : 0 in
  let a5 = (tf == 1 || wf == 1 || vf == 1 || bf == 1) ? parse_u64_7(7) : 0 in
  let a6 = tf == 1 ? parse_u64_7(8) : 0 in
  let a7 = tf == 1 ? parse_u64_7(9) : 0 in
  sys_exit(ac < 2 ? 2 :
    (st == 1 ? run_selftest(0) :
    (df == 1 ? clamp255(deployable(a0, a1, a2, a3, a4)) :
    (tf == 1 ? clamp255(target_apr(a0, a1, a2, a3, a4, a5, a6, a7)) :
    (wf == 1 ? clamp255(user_reward(a0, a1, a2, a3, a4, a5)) :
    (vf == 1 ? clamp255(platform_rev(a0, a1, a4, a5)) :
    (bf == 1 ? clamp255(borrow_apr(a0, a1, a2, a3, a4, a5)) : 2)))))));
