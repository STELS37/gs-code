// Pure-GS zero-libc replacement for integration/greenchat-standalone/gc_evm_recent_tip_proof_gate.c
// Modes:
//   validate <isTx> <chain> <fromBlock> <nextBlock> <hash> <now>
//   guard <isTx> <chain> <fromBlock> <nextBlock> <hash> <now> <oldNext> <oldHash> <oldUpdatedAt>
// Exit codes: 0=OK, 2=ERR_USAGE, 10=ERR_NO_TX, 11=ERR_INVALID_CHAIN, 12=ERR_INVALID_RANGE,
//             13=ERR_INVALID_HASH, 14=ERR_INVALID_NOW, 15=ERR_STALE_PROOF.

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_lhex(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

// st: done(1) | ai(5) | len(8)
fn cstr_len_step(st:int, i:int) -> int =
  (st & 1) != 0 ? st :
  let ai = (st >> 1) & 31 in
  cli_argv_byte(ai, i) == 0 ? ((i << 6) | (ai << 1) | 1) : st;

fn arg_len(ai:int) -> int =
  let r = iterate(cstr_len_step, 128, ai << 1) in
  (r & 1) != 0 ? (r >> 6) : 128;

// st: done(1) | eq(1) | a(5) | b(5)
fn eq_step(st:int, i:int) -> int =
  (st & 1) != 0 ? st :
  let a = (st >> 2) & 31 in
  let b = (st >> 7) & 31 in
  let ca = cli_argv_byte(a, i) in
  let cb = cli_argv_byte(b, i) in
  ca != cb ? ((b << 7) | (a << 2) | 1) :
  (ca == 0 ? ((b << 7) | (a << 2) | 3) : st);

fn arg_eq(a:int, b:int) -> int =
  ((iterate(eq_step, 128, (b << 7) | (a << 2) | 2) >> 1) & 1);

fn is_validate(ai:int) -> int =
  eq_b(ai,0,118)==1 && eq_b(ai,1,97)==1 && eq_b(ai,2,108)==1 && eq_b(ai,3,105)==1 &&
  eq_b(ai,4,100)==1 && eq_b(ai,5,97)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,0)==1 ? 1 : 0;

fn is_guard(ai:int) -> int =
  eq_b(ai,0,103)==1 && eq_b(ai,1,117)==1 && eq_b(ai,2,97)==1 && eq_b(ai,3,114)==1 &&
  eq_b(ai,4,100)==1 && eq_b(ai,5,0)==1 ? 1 : 0;

fn d_acc(val:int, ai:int, i:int, n:int) -> int =
  (val < 0 || i >= n) ? val :
  let c = cli_argv_byte(ai, i) in
  is_dig(c) == 0 ? -1 :
  let d = c - 48 in
  val > (9007199254740991 - d) / 10 ? -1 :
  val * 10 + d;

fn parse_safe_u64(ai:int) -> int =
  let n = arg_len(ai) in
  (n <= 0 || n > 16) ? -1 :
  let v0 = d_acc(0, ai, 0, n) in
  let v1 = d_acc(v0, ai, 1, n) in
  let v2 = d_acc(v1, ai, 2, n) in
  let v3 = d_acc(v2, ai, 3, n) in
  let v4 = d_acc(v3, ai, 4, n) in
  let v5 = d_acc(v4, ai, 5, n) in
  let v6 = d_acc(v5, ai, 6, n) in
  let v7 = d_acc(v6, ai, 7, n) in
  let v8 = d_acc(v7, ai, 8, n) in
  let v9 = d_acc(v8, ai, 9, n) in
  let v10 = d_acc(v9, ai, 10, n) in
  let v11 = d_acc(v10, ai, 11, n) in
  let v12 = d_acc(v11, ai, 12, n) in
  let v13 = d_acc(v12, ai, 13, n) in
  let v14 = d_acc(v13, ai, 14, n) in
  d_acc(v14, ai, 15, n);

// st: ok(1) | ai(5) | n(5)
fn all_dig_step(st:int, i:int) -> int =
  (st & 1) == 0 ? st :
  let ai = (st >> 1) & 31 in
  let n = (st >> 6) & 31 in
  i >= n ? st :
  (is_dig(cli_argv_byte(ai, 4 + i)) == 1 ? st : (st & -2));

fn is_valid_chain(ai:int) -> int =
  let n = arg_len(ai) in
  n < 5 ? 0 :
  (eq_b(ai,0,101)==0 || eq_b(ai,1,118)==0 || eq_b(ai,2,109)==0 || eq_b(ai,3,58)==0) ? 0 :
  let rlen = n - 4 in
  (rlen == 3 && eq_b(ai,4,101)==1 && eq_b(ai,5,116)==1 && eq_b(ai,6,104)==1) ? 1 :
  (rlen < 1 || rlen > 12) ? 0 :
  (iterate(all_dig_step, 12, (rlen << 6) | (ai << 1) | 1) & 1);

// st: ok(1) | ai(5)
fn lhex_step(st:int, i:int) -> int =
  (st & 1) == 0 ? st :
  let ai = (st >> 1) & 31 in
  (is_lhex(cli_argv_byte(ai, 2 + i)) == 1 ? st : (st & -2));

fn is_valid_hash(ai:int) -> int =
  arg_len(ai) != 66 ? 0 :
  (eq_b(ai,0,48)==0 || eq_b(ai,1,120)==0) ? 0 :
  (iterate(lhex_step, 64, (ai << 1) | 1) & 1);

fn eval_common(u:int) -> int =
  let is_tx = parse_safe_u64(2) in
  is_tx != 1 ? 10 :
  is_valid_chain(3) == 0 ? 11 :
  let from_b = parse_safe_u64(4) in
  let next_b = parse_safe_u64(5) in
  (from_b < 0 || next_b < 0 || next_b <= from_b) ? 12 :
  is_valid_hash(6) == 0 ? 13 :
  parse_safe_u64(7) < 0 ? 14 : 0;

fn eval_guard(u:int) -> int =
  let rc = eval_common(0) in
  rc != 0 ? rc :
  let old_next = parse_safe_u64(8) in
  let old_now = parse_safe_u64(10) in
  (old_next < 0 || is_valid_hash(9) == 0 || old_now < 0) ? 2 :
  let next_b = parse_safe_u64(5) in
  let now_v = parse_safe_u64(7) in
  (next_b > old_next && now_v >= old_now) ? 0 :
  ((next_b == old_next && (now_v > old_now || (now_v == old_now && arg_eq(6, 9) == 1))) ? 0 : 15);

effect(write)
fn emit_msg(rc:int) -> int =
  rc == 0 ?
    sys_write_byte(1, 79) + sys_write_byte(1, 75) + sys_write_byte(1, 10) :
  rc == 2 ?
    sys_write_byte(2, 69) + sys_write_byte(2, 82) + sys_write_byte(2, 82) + sys_write_byte(2, 95) +
    sys_write_byte(2, 85) + sys_write_byte(2, 83) + sys_write_byte(2, 65) + sys_write_byte(2, 71) +
    sys_write_byte(2, 69) + sys_write_byte(2, 10) :
  rc == 10 ?
    sys_write_byte(2, 69) + sys_write_byte(2, 82) + sys_write_byte(2, 82) + sys_write_byte(2, 95) +
    sys_write_byte(2, 78) + sys_write_byte(2, 79) + sys_write_byte(2, 95) + sys_write_byte(2, 84) +
    sys_write_byte(2, 88) + sys_write_byte(2, 10) :
  rc == 11 ?
    sys_write_byte(2, 69) + sys_write_byte(2, 82) + sys_write_byte(2, 82) + sys_write_byte(2, 95) +
    sys_write_byte(2, 73) + sys_write_byte(2, 78) + sys_write_byte(2, 86) + sys_write_byte(2, 65) +
    sys_write_byte(2, 76) + sys_write_byte(2, 73) + sys_write_byte(2, 68) + sys_write_byte(2, 95) +
    sys_write_byte(2, 67) + sys_write_byte(2, 72) + sys_write_byte(2, 65) + sys_write_byte(2, 73) +
    sys_write_byte(2, 78) + sys_write_byte(2, 10) :
  rc == 12 ?
    sys_write_byte(2, 69) + sys_write_byte(2, 82) + sys_write_byte(2, 82) + sys_write_byte(2, 95) +
    sys_write_byte(2, 73) + sys_write_byte(2, 78) + sys_write_byte(2, 86) + sys_write_byte(2, 65) +
    sys_write_byte(2, 76) + sys_write_byte(2, 73) + sys_write_byte(2, 68) + sys_write_byte(2, 95) +
    sys_write_byte(2, 82) + sys_write_byte(2, 65) + sys_write_byte(2, 78) + sys_write_byte(2, 71) +
    sys_write_byte(2, 69) + sys_write_byte(2, 10) :
  rc == 13 ?
    sys_write_byte(2, 69) + sys_write_byte(2, 82) + sys_write_byte(2, 82) + sys_write_byte(2, 95) +
    sys_write_byte(2, 73) + sys_write_byte(2, 78) + sys_write_byte(2, 86) + sys_write_byte(2, 65) +
    sys_write_byte(2, 76) + sys_write_byte(2, 73) + sys_write_byte(2, 68) + sys_write_byte(2, 95) +
    sys_write_byte(2, 72) + sys_write_byte(2, 65) + sys_write_byte(2, 83) + sys_write_byte(2, 72) +
    sys_write_byte(2, 10) :
  rc == 14 ?
    sys_write_byte(2, 69) + sys_write_byte(2, 82) + sys_write_byte(2, 82) + sys_write_byte(2, 95) +
    sys_write_byte(2, 73) + sys_write_byte(2, 78) + sys_write_byte(2, 86) + sys_write_byte(2, 65) +
    sys_write_byte(2, 76) + sys_write_byte(2, 73) + sys_write_byte(2, 68) + sys_write_byte(2, 95) +
    sys_write_byte(2, 78) + sys_write_byte(2, 79) + sys_write_byte(2, 87) + sys_write_byte(2, 10) :
    sys_write_byte(2, 69) + sys_write_byte(2, 82) + sys_write_byte(2, 82) + sys_write_byte(2, 95) +
    sys_write_byte(2, 83) + sys_write_byte(2, 84) + sys_write_byte(2, 65) + sys_write_byte(2, 76) +
    sys_write_byte(2, 69) + sys_write_byte(2, 95) + sys_write_byte(2, 80) + sys_write_byte(2, 82) +
    sys_write_byte(2, 79) + sys_write_byte(2, 79) + sys_write_byte(2, 70) + sys_write_byte(2, 10);

effect(write, exit_group)
fn main(x:int) -> int =
  let ac = cli_argc() in
  let rc =
    ac < 2 ? 2 :
    (is_validate(1) == 1 ? (ac != 8 ? 2 : eval_common(0)) :
    (is_guard(1) == 1 ? (ac != 11 ? 2 : eval_guard(0)) : 2)) in
  let w = emit_msg(rc) in
  sys_exit(w >= 0 ? rc : 1);
