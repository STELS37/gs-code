// Pure-GS W1 multi-mode CLI: batch44/gs_greenchat_mjs_utxo.gs
// Upgraded from selftest-only stub to real cli_argc/cli_argv_byte/sys_exit parity.
// Reference C: git show cbb534a9^:integration/greenchat-mjs-zero-libc/batch44/gs_greenchat_mjs_utxo.c
// Modes:
//   --selftest                                    -> exit 0 if 7/7 checks pass (else 1)
//   --fee <in> <out> <rate> <dust> <iv> <ov> <oh> -> exit fee (clamped 0..254; 255=ERR)
//   --select <amt> <rate> <dust> <iv> <ov> <oh> <v1> [v2 v3] -> exit selected count (1..3) or 255=ERR
//   invalid argc/mode                             -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn is_selftest(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 102) == 1 &&
  eq_b(ai, 6, 116) == 1 && eq_b(ai, 7, 101) == 1 && eq_b(ai, 8, 115) == 1 &&
  eq_b(ai, 9, 116) == 1 && eq_b(ai, 10, 0) == 1 ? 1 : 0;

fn is_fee_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 102) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 101) == 1 && eq_b(ai, 5, 0) == 1 ? 1 : 0;

fn is_sel_flag(ai:int) -> int =
  eq_b(ai, 0, 45) == 1 && eq_b(ai, 1, 45) == 1 && eq_b(ai, 2, 115) == 1 &&
  eq_b(ai, 3, 101) == 1 && eq_b(ai, 4, 108) == 1 && eq_b(ai, 5, 101) == 1 &&
  eq_b(ai, 6, 99) == 1 && eq_b(ai, 7, 116) == 1 && eq_b(ai, 8, 0) == 1 ? 1 : 0;

fn parse_u64_7(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  let c1 = cli_argv_byte(ai, 1) in
  let c2 = cli_argv_byte(ai, 2) in
  let c3 = cli_argv_byte(ai, 3) in
  let c4 = cli_argv_byte(ai, 4) in
  let c5 = cli_argv_byte(ai, 5) in
  let c6 = cli_argv_byte(ai, 6) in
  c0 == 45 ? -1 :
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

fn tx_fee(inp:int, outp:int, rate:int, dust:int, iv:int, ov:int, oh:int) -> int =
  (inp < 1 || outp < 1 || rate < 1 || dust < 0 || iv < 1 || ov < 1 || oh < 1) ? -1 :
  rate * (oh + inp * iv + outp * ov);

fn sel_ok_at(tot:int, cnt:int, amt:int, rate:int, dust:int, iv:int, ov:int, oh:int) -> int =
  let f2 = tx_fee(cnt, 2, rate, dust, iv, ov, oh) in
  let f1 = tx_fee(cnt, 1, rate, dust, iv, ov, oh) in
  f2 < 0 ? 0 :
  (tot - amt - f2 >= dust ? 1 : (tot - amt - f1 >= 0 && tot - amt - f1 < dust ? 1 : 0));

fn select_cnt(amt:int, rate:int, dust:int, iv:int, ov:int, oh:int,
              v0:int, v1:int, v2:int) -> int =
  amt <= 0 ? 255 :
  (v0 > 0 && sel_ok_at(v0, 1, amt, rate, dust, iv, ov, oh) == 1) ? 1 :
  (v1 > 0 && sel_ok_at(v0 + v1, 2, amt, rate, dust, iv, ov, oh) == 1) ? 2 :
  (v2 > 0 && sel_ok_at(v0 + v1 + v2, 3, amt, rate, dust, iv, ov, oh) == 1) ? 3 : 255;

fn run_selftest(x:int) -> int =
  let c1 = tx_fee(2, 2, 10, 546, 68, 31, 11) == 2090 ? 1 : 0 in
  let c2 = tx_fee(1, 1, 1, 546, 68, 31, 11) == 110 ? 1 : 0 in
  let c3 = tx_fee(0, 2, 10, 546, 68, 31, 11) == -1 ? 1 : 0 in
  let c4 = tx_fee(1, 2, 0, 546, 68, 31, 11) == -1 ? 1 : 0 in
  let c5 = tx_fee(1, 2, 10, -1, 68, 31, 11) == -1 ? 1 : 0 in
  let c6 = select_cnt(1000, 10, 546, 68, 31, 11, 50000, 50000, 10000) == 1 ? 1 : 0 in
  let c7 = select_cnt(200000, 10, 546, 68, 31, 11, 50000, 50000, 10000) == 255 ? 1 : 0 in
  c1 + c2 + c3 + c4 + c5 + c6 + c7 == 7 ? 0 : 1;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_selftest(1) : 0 in
  let ff = ac == 9 ? is_fee_flag(1) : 0 in
  let sf = (ac >= 9 && ac <= 11) ? is_sel_flag(1) : 0 in
  let anym = (ff == 1 || sf == 1) ? 1 : 0 in
  let a0 = anym == 1 ? parse_u64_7(2) : 0 in
  let a1 = anym == 1 ? parse_u64_7(3) : 0 in
  let a2 = anym == 1 ? parse_u64_7(4) : 0 in
  let a3 = anym == 1 ? parse_u64_7(5) : 0 in
  let a4 = anym == 1 ? parse_u64_7(6) : 0 in
  let a5 = anym == 1 ? parse_u64_7(7) : 0 in
  let a6 = anym == 1 ? parse_u64_7(8) : 0 in
  let v1 = (sf == 1 && ac >= 10) ? parse_u64_7(9) : 0 in
  let v2 = (sf == 1 && ac >= 11) ? parse_u64_7(10) : 0 in
  let f = ff == 1 ? tx_fee(a0, a1, a2, a3, a4, a5, a6) : 0 in
  sys_exit(ac < 2 ? 2 :
    (st == 1 ? run_selftest(0) :
    (ff == 1 ? (f < 0 ? 255 : (f > 254 ? 254 : f)) :
    (sf == 1 ? select_cnt(a0, a1, a2, a3, a4, a5, a6, v1, v2) : 2))));
