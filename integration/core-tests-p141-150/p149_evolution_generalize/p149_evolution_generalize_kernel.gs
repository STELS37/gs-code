// Pure-GS zero-libc replacement for gs_p149_evolution_generalize.c
// ABI: stdin <3q> LE64 (f1, f2, contracts_ok) -> stdout <q> LE64
//   30 = ERR_BOOL (rc=3), 31 = ERR_CONTRACT (rc=3)
//   1 = selected=fragment_1 (rc=0), 2 = selected=fragment_2 (rc=0), 0 = selected=none (rc=0)
fn p149_is_bool(x:int) -> bool = x == 0 || x == 1;

fn p149_rank_apply(f1:int, f2:int, contracts_ok:int) -> int
  ensures result == 0 || result == 1 || result == 2 || result == 30 || result == 31
  = (!p149_is_bool(f1) || !p149_is_bool(f2) || !p149_is_bool(contracts_ok)) ? 30
  : (contracts_ok == 0 ? 31
  : (f1 == 1 ? 1
  : (f2 == 1 ? 2 : 0)));
