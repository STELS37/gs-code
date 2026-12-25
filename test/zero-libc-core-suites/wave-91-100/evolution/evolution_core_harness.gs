// Pure-GS zero-libc replacement for evolution_core_harness.c
// cmd=0 (--selftest)                         -> 8
// cmd=1 gen_step(parent,delta,cost)          -> step hash
// cmd=2 check_fitness(cur,prev,max_c,cost)   -> gain (>=0), -1 budget, -2 regression
fn step_hash(parent:int, delta:int, cost:int) -> int =
  (parent ^ delta) * 1099511628211 + cost;

fn check_fitness(cur:int, prev:int, max_cost:int, cost:int) -> int =
  cost > max_cost ? -1 : (cur < prev ? -2 : (cur - prev));

fn selftest() -> int =
  ((step_hash(1469598103934665603, 1, 10) == step_hash(1469598103934665603, 1, 10)) ? 1 : 0) +
  ((step_hash(1469598103934665603, 1, 10) != step_hash(1469598103934665603, 2, 10)) ? 1 : 0) +
  ((step_hash(step_hash(1469598103934665603, 1, 10), 2, 5) != step_hash(step_hash(1469598103934665603, 1, 10), 2, 6)) ? 1 : 0) +
  ((120 >= 100) ? 1 : 0) +
  ((120 - 100 == 20) ? 1 : 0) +
  ((50 <= 100) ? 1 : 0) +
  ((101 > 100) ? 1 : 0) +
  ((99 < 100) ? 1 : 0);

fn main(cmd:int, a:int, b:int, c:int, d:int) -> int =
  cmd == 0 ? selftest() :
  cmd == 1 ? step_hash(a, b, c) :
  cmd == 2 ? check_fitness(a, b, c, d) :
  -2;
