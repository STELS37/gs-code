// Minimal regression test for returned-`ints` mutation chaining (Phase 2.1d–2.1h).
//
// STATUS: FIXED & VERIFIED on origin/main (Phase 2.1g @ 29f4161, locked in Phase 2.1h).
//
// Prior Phase 2.1f failure (f9011496, 2,106 B):
//   Applying ints_set(...) or a second user function call to a returned `ints`
//   dropped the outer write and returned (10, 0, 0, 0, ...).
//
// Verified passing matrix (rc=0, DET=1 across gs_launcher_p2.elf,
// bootstrap/gs-seed.x86_64.elf --det-compile, and GS_NO_FAST_LAUNCHER=1 S1-S5):
//   f2(f1(r0))                         -> (10, 20, 0, 0) [2,250 B, 17c2325eb911...]
//   ints_set(f1(r0), 1, 20)            -> (10, 20, 0, 0) [e4e415a17b94...]
//   let a = f1(r0) in ints_set(a,1,20) -> (10, 20, 0, 0) [e4e415a17b94...]
//   ints_set(ints_set(r0,0,10),1,20)   -> (10, 20, 0, 0) [01074ec6b04e...]
//
// Phase 2.1h eager-ternary audit (record-projector.gs tp_op_go k==5):
//   Scalar ternary `cond ? a : b` emits short-circuit `jz L0 / jmp L1` branches
//   (verified: `(c == 1) ? 42 : ((c + 1) / (c - 1))` returns 42 without div0 trap).
//   Keep branchless mux / explicit helpers for side-effecting `ints` branches
//   where linear buffer aliasing applies.
//
// ABI: --regions 1 --scalars 0 --bool-mask 0 --geo 16,0,0,0,0,0,0,0 --region-result
// Stdin wire format: struct.pack('<8I', 16, 0, 0, 0, 0, 0, 0, 0) + b'\x00' * 64
// Expected stdout (64 B, 16×i32 LE):
//   s[0] = 10 (inner write from repro_f1)
//   s[1] = 20 (outer write from repro_f2)
//   s[2..15] = 0

fn repro_f1(s: ints) -> ints = ints_set(s, 0, 10);
fn repro_f2(s: ints) -> ints = ints_set(s, 1, 20);
fn main(r0: ints) -> ints = repro_f2(repro_f1(r0));
