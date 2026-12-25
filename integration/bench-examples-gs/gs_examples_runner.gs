// GS-CODE-REMAINING-BENCH-AND-EXAMPLES-PURE-GS
// Pure-GS zero-libc contract for examples/ observation, contract execution,
// manifest validation, and deterministic micro-benchmarking.
module bench_examples_gs

const O_NOFOLLOW = 0400000
const EXIT_GROUP = 231
const WALLET_SCENARIOS = 4
const MANIFEST_COUNT = 5

fn debit(balance: i64, amount: i64): i64 {
  if (amount < 0 || amount > balance) { return -1 }
  return balance - amount
}
