// Pure-GS deterministic core for examples/wallet/transfer.ts
// Batch 49 (legacy-convergence/b49)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn is_valid_transfer(balance:int, amount:int) -> int =
  (balance >= 0 && amount >= 0 && amount <= balance) ? 1 : 0;

fn transfer(balance:int, amount:int) -> int =
  (balance >= 0 && amount >= 0 && amount <= balance) ? (balance - amount) : (0 - 1);

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 4904 :
  s0 == 1 ? is_valid_transfer(s1, s2) :
  s0 == 2 ? transfer(s1, s2) :
  0 - 1;
