// Pure-GS W1 multi-mode CLI: batch31/gs_greenchat_mjs_fee_policy.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch31/gs_greenchat_mjs_fee_policy.c
// Modes:
//   --selftest                 -> exit 0 if 7/7 checks pass (else 1)
//   --class <kind>             -> exit 0=gcoin, 1=stable, 2=demo, 3=other
//   --split-fee <cls> <fee>    -> exit rev (clamped 0..255; 2=invalid args)
//   --wd-total <c> <bp> <fl>   -> exit tot (clamped 0..255; 2=invalid args)
//   invalid argc/mode          -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn clamp255(v:int) -> int = v < 0 ? 0 : (v > 255 ? 255 : v);

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 && eq_b(ai, 8, 115) == 1 &&
  eq_b(ai, 9, 116) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_class_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 99) == 1 &&
  eq_b(ai, 3, 108) == 1 && eq_b(ai, 4, 97) == 1 && eq_b(ai, 5, 115) == 1 &&
  eq_b(ai, 6, 115) == 1 && eq_b(ai, 7, 0) == 1 ? 1 : 0;

fn is_split_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 112) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 105) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 45) == 1 && eq_b(ai, 8, 102) == 1 &&
  eq_b(ai, 9, 101) == 1 && eq_b(ai, 10, 101) == 1 && eq_b(ai, 11, 0) == 1 ? 1 : 0;

fn is_wd_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 119) == 1 &&
  eq_b(ai, 3, 100) == 1 && eq_b(ai, 4, 45) == 1 && eq_b(ai, 5, 116) == 1 &&
  eq_b(ai, 6, 111) == 1 && eq_b(ai, 7, 116) == 1 && eq_b(ai, 8, 97) == 1 &&
  eq_b(ai, 9, 108) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn fee_asset_class(ai:int) -> int =
  (eq_b(ai, 0, 103) == 1 && eq_b(ai, 1, 99) == 1 && eq_b(ai, 2, 111) == 1 &&
   eq_b(ai, 3, 105) == 1 && eq_b(ai, 4, 110) == 1 && eq_b(ai, 5, 0) == 1) ? 0 :
  (eq_b(ai, 0, 115) == 1 && eq_b(ai, 1, 116) == 1 && eq_b(ai, 2, 97) == 1 &&
   eq_b(ai, 3, 98) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 101) == 1 && eq_b(ai, 6, 0) == 1) ? 1 :
  (eq_b(ai, 0, 100) == 1 && eq_b(ai, 1, 101) == 1 && eq_b(ai, 2, 109) == 1 &&
   eq_b(ai, 3, 111) == 1 && eq_b(ai, 4, 0) == 1) ? 2 : 3;

fn parse_u64_7(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  let c1 = cli_argv_byte(ai, 1) in
  let c2 = cli_argv_byte(ai, 2) in
  let c3 = cli_argv_byte(ai, 3) in
  let c4 = cli_argv_byte(ai, 4) in
  let c5 = cli_argv_byte(ai, 5) in
  let c6 = cli_argv_byte(ai, 6) in
  is_dig(c0) == 0 ? 0 :
  let v0 = c0 - 48 in
  c1 == 0 ? v0 : (is_dig(c1) == 0 ? 0 :
  let v1 = v0 * 10 + (c1 - 48) in
  c2 == 0 ? v1 : (is_dig(c2) == 0 ? 0 :
  let v2 = v1 * 10 + (c2 - 48) in
  c3 == 0 ? v2 : (is_dig(c3) == 0 ? 0 :
  let v3 = v2 * 10 + (c3 - 48) in
  c4 == 0 ? v3 : (is_dig(c4) == 0 ? 0 :
  let v4 = v3 * 10 + (c4 - 48) in
  c5 == 0 ? v4 : (is_dig(c5) == 0 ? 0 :
  let v5 = v4 * 10 + (c5 - 48) in
  c6 == 0 ? v5 : (is_dig(c6) == 0 ? 0 : v5 * 10 + (c6 - 48)))))));

fn split_rev(cls:int, fee:int) -> int =
  fee <= 0 ? 0 : (cls == 2 ? 0 : (cls == 0 ? fee / 6 : fee / 5));

fn wd_total(cost:int, bp:int, floor_f:int) -> int =
  let tot = cost + (cost * bp) / 10000 in
  tot < floor_f ? floor_f : tot;

fn run_selftest(x:int) -> int =
  let r0 = split_rev(0, 150) in
  let r1 = split_rev(1, 150) in
  let r2 = split_rev(2, 150) in
  let r3 = split_rev(0, -5) in
  let w = wd_total(500000, 2500, 500) in
  let c = (r0 == 25 ? 1 : 0) + (150 - r0 == 125 ? 1 : 0) +
          (r1 == 30 ? 1 : 0) + (150 - r1 == 120 ? 1 : 0) +
          (r2 == 0 ? 1 : 0) + (r3 == 0 ? 1 : 0) +
          (w == 625000 ? 1 : 0) in
  c == 7 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let cf = ac == 3 ? is_class_flag(1) : 0 in
  let sf = ac == 4 ? is_split_flag(1) : 0 in
  let wf = ac == 5 ? is_wd_flag(1) : 0 in
  let cls = (cf == 1 || sf == 1) ? fee_asset_class(2) : 0 in
  let a2 = wf == 1 ? parse_u64_7(2) : 0 in
  let a3 = (sf == 1 || wf == 1) ? parse_u64_7(3) : 0 in
  let a4 = wf == 1 ? parse_u64_7(4) : 0 in
  sys_exit(ac < 2 ? 2 :
    (st == 1 ? run_selftest(0) :
    (cf == 1 ? cls :
    (sf == 1 ? clamp255(split_rev(cls, a3)) :
    (wf == 1 ? clamp255(wd_total(a2, a3, a4)) : 2)))));
