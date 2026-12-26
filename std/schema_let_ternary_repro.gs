// Minimal regression test & compiler reproducer for Phase 2.1d/2.1e/2.1f.
//
// ROOT CAUSE ISOLATED (Phase 2.1f):
//   In both bootstrap/stages/gs_launcher_p2.elf and S1-S5 shell pipeline
//   (GS_NO_FAST_LAUNCHER=1), applying ints_set(...) or a second user function
//   call directly to the return value of a user function returning `ints`
//   (e.g. `f2(f1(r0))`, `ints_set(f1(r0), 1, 20)`, `let a = f1(r0) in ints_set(a, 1, 20)`)
//   silently drops the outer write(s) and keeps only the first inner write!
//
//   Verified minimal 3-line matrix (geo=16 and geo=1024, rc=0):
//     f2(f1(r0))                        -> nonzero=[(0, 10)]          (DROP s[1]=20)
//     ints_set(f1(r0), 1, 20)           -> nonzero=[(0, 10)]          (DROP s[1]=20)
//     let a = f1(r0) in ints_set(a,1,20)-> nonzero=[(0, 10)]          (DROP s[1]=20)
//     ints_set(ints_set(s,0,10),1,20)   -> nonzero=[(0, 10), (1, 20)] (OK)
//
//   That explains why Phase 2.1e `std/schema_let_ternary_repro.gs` returned
//   `(1, 1, 0, 0, 0, 0, 0, 0)`: `sch_repro_parse_line` set s[0]=1, s[1]=1,
//   and every subsequent mutation on its returned `ints` (s[2..7]) was dropped.
//
//   Fix for compiler/lowering team: check `ints` return-value linear/alias
//   threading in S2 (`gs_launcher_p2.elf` and `native-source-inventory-resolver`).
//
// ABI: --regions 1 --scalars 0 --bool-mask 0 --geo 16,0,0,0,0,0,0,0 --region-result
// Input: 16 i32 words (all zeros).
// Expected once compiler bug is fixed:
//   s[0] = 10 (inner write from f1)
//   s[1] = 20 (outer write from f2)
// Current buggy output (both gs_launcher_p2.elf and GS_NO_FAST_LAUNCHER=1):
//   s[0] = 10, s[1] = 0 (outer write dropped).

fn repro_f1(s: ints) -> ints = ints_set(s, 0, 10);
fn repro_f2(s: ints) -> ints = ints_set(s, 1, 20);
fn main(r0: ints) -> ints = repro_f2(repro_f1(r0));
