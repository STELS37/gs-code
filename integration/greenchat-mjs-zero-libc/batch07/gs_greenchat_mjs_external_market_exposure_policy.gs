// Pure-GS W1 multi-mode CLI: batch07/gs_greenchat_mjs_external_market_exposure_policy.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch07/gs_greenchat_mjs_external_market_exposure_policy.c
// Modes:
//   --selftest                  -> exit 0 if 4/4 checks pass (else 1)
//   --decision <13 ints>        -> exit decision code (1, 2, 10..15; 255=invalid)
//   --reserve-after <13 ints>   -> exit reserve (clamped 0..254; 255=invalid)
//   invalid argc/mode           -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn imax(a:int, b:int) -> int = a >= b ? a : b;

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 && eq_b(ai, 8, 115) == 1 &&
  eq_b(ai, 9, 116) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_dec_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 100) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 99) == 1 && eq_b(ai, 5, 105) == 1 &&
  eq_b(ai, 6, 115) == 1 && eq_b(ai, 7, 105) == 1 && eq_b(ai, 8, 111) == 1 &&
  eq_b(ai, 9, 110) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_res_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 114) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 115) == 1 && eq_b(ai, 5, 101) == 1 &&
  eq_b(ai, 6, 114) == 1 && eq_b(ai, 7, 118) == 1 && eq_b(ai, 8, 101) == 1 &&
  eq_b(ai, 9, 45) == 1 && eq_b(ai, 10, 97) == 1 && eq_b(ai, 11, 102) == 1 &&
  eq_b(ai, 12, 116) == 1 && eq_b(ai, 13, 101) == 1 && eq_b(ai, 14, 114) == 1 &&
  eq_b(ai, 15, 0) == 1 ? 1 : 0;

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

fn uncov(liab:int, back:int) -> int = liab > back ? liab - back : 0;

fn req_res(u:int, pb:int, pq:int, sbp:int) -> int =
  (u <= 0 || pb < 1 || pq < 1 || sbp < 0 || sbp > 5000) ? 0 :
  let den = pb * 10000 in
  (u * pq * (10000 + sbp) + den - 1) / den;

fn dec_buy(r0:int, r1:int, r2:int, r3:int, r4:int, r5:int, r6:int,
           r7:int, r8:int, r9:int, r10:int, r12:int) -> int =
  let la = r0 + r12 in
  let rb = req_res(uncov(r0, r1), r5, r6, r10) in
  let ra = req_res(uncov(la, r1), r5, r6, r10) in
  let rl = (r2 * r8) / 10000 in
  let sl = (r2 * r9) / 10000 in
  let ca = imax(ra, r3) in
  let add = ra > r3 ? ra - r3 : 0 in
  la > r7 ? 11 :
  r3 < rb ? 12 :
  r4 + r3 > rl ? 13 :
  r4 + ca > rl ? 14 :
  add > sl ? 15 : 2;

fn decision(r0:int, r1:int, r2:int, r3:int, r4:int, r5:int, r6:int,
            r7:int, r8:int, r9:int, r10:int, r11:int, r12:int) -> int =
  (r0 < 0 || r1 < 0 || r2 < 0 || r3 < 0 || r4 < 0 || r5 < 1 || r6 < 1 || r12 < 0) ? 255 :
  r11 == 1 ? (r12 > r0 ? 10 : 1) :
  dec_buy(r0, r1, r2, r3, r4, r5, r6, r7, r8, r9, r10, r12);

fn res_after(r0:int, r1:int, r5:int, r6:int, r10:int, r11:int, r12:int) -> int =
  (r0 < 0 || r1 < 0 || r5 < 1 || r6 < 1 || r12 < 0) ? -1 :
  r11 == 1 ? (r12 > r0 ? -1 : req_res(uncov(r0 - r12, r1), r5, r6, r10)) :
  req_res(uncov(r0 + r12, r1), r5, r6, r10);

fn run_selftest(x:int) -> int =
  let c1 = decision(1000, 500, 1000000, 60000, 0, 100, 10000, 5000, 8000, 5000, 1000, 0, 200) == 2 ? 1 : 0 in
  let c2 = res_after(1000, 500, 100, 10000, 1000, 0, 200) == 77000 ? 1 : 0 in
  let c3 = decision(1000, 500, 1000000, 60000, 0, 100, 10000, 5000, 8000, 5000, 1000, 1, 300) == 1 ? 1 : 0 in
  let c4 = decision(1000, 500, 1000000, 60000, 0, 100, 10000, 5000, 8000, 5000, 1000, 1, 2000) == 10 ? 1 : 0 in
  c1 + c2 + c3 + c4 == 4 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let df = ac == 15 ? is_dec_flag(1) : 0 in
  let rf = ac == 15 ? is_res_flag(1) : 0 in
  let anym = (df == 1 || rf == 1) ? 1 : 0 in
  let r0 = anym == 1 ? parse_u64_7(2) : 0 in
  let r1 = anym == 1 ? parse_u64_7(3) : 0 in
  let r2 = df == 1 ? parse_u64_7(4) : 0 in
  let r3 = df == 1 ? parse_u64_7(5) : 0 in
  let r4 = df == 1 ? parse_u64_7(6) : 0 in
  let r5 = anym == 1 ? parse_u64_7(7) : 0 in
  let r6 = anym == 1 ? parse_u64_7(8) : 0 in
  let r7 = df == 1 ? parse_u64_7(9) : 0 in
  let r8 = df == 1 ? parse_u64_7(10) : 0 in
  let r9 = df == 1 ? parse_u64_7(11) : 0 in
  let r10 = anym == 1 ? parse_u64_7(12) : 0 in
  let r11 = anym == 1 ? parse_u64_7(13) : 0 in
  let r12 = anym == 1 ? parse_u64_7(14) : 0 in
  let rv = rf == 1 ? res_after(r0, r1, r5, r6, r10, r11, r12) : 0 in
  sys_exit(ac < 2 ? 2 :
    (st == 1 ? run_selftest(0) :
    (df == 1 ? decision(r0, r1, r2, r3, r4, r5, r6, r7, r8, r9, r10, r11, r12) :
    (rf == 1 ? (rv < 0 ? 255 : (rv > 254 ? 254 : rv)) : 2))));
