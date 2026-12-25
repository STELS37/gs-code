// Wave 3 #6 (pure-GS zero-libc): Token-bucket rate limiter
// Region 0 (out: ints): [exit_code, status_code, value, ...]
//   status_code: 0 = ALLOW (value = rem), 1 = THROTTLE (value = wait_s), 3 = ERR_BAD_INPUT
// Region 1 (args: ints): [tokens, cap, refill, elapsed, cost, ...]
// Scalar 0 (mode: int): 0 = selftest, 1 = eval

fn pack_res(out: ints, rc: int, code: int, val: int) -> ints =
  let r0 = ints_set(out, 0, rc) in
  let r1 = ints_set(r0, 1, code) in
  ints_set(r1, 2, val);

fn rl_calc_added(cap: int, refill: int, elapsed: int) -> int =
  (elapsed > 0 && refill > 0) ? (elapsed > cap / refill ? cap : refill * elapsed) : 0;

fn rl_calc_wait(refill: int, deficit: int) -> int =
  refill == 0 ? 999999 : (deficit + refill - 1) / refill;

fn rl_decide(out: ints, avail: int, cost: int, refill: int) -> ints =
  avail >= cost
    ? pack_res(out, 0, 0, avail - cost)
    : pack_res(out, 1, 1, rl_calc_wait(refill, cost - avail));

fn rl_eval(out: ints, tokens: int, cap: int, refill: int, elapsed: int, cost: int) -> ints =
  tokens < 0 || cap <= 0 || refill < 0 || elapsed < 0 || cost < 0 ? pack_res(out, 2, 3, 0) :
  let added = rl_calc_added(cap, refill, elapsed) in
  let avail = tokens <= cap - added ? tokens + added : cap in
  rl_decide(out, avail, cost, refill);

fn gc_io3_rate_limit_bucket_main(out: ints, args: ints, mode: int) -> ints =
  mode == 0 ? pack_res(out, 0, 0, 1) :
  (mode != 1 ? pack_res(out, 2, 3, 0) :
  rl_eval(out, ints_get(args, 0, 0), ints_get(args, 1, 0), ints_get(args, 2, 0), ints_get(args, 3, 0), ints_get(args, 4, 0)));
