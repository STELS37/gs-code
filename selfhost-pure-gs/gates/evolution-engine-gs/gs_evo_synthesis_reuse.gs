// Pure-GS Zero-Libc Evolution Synthesis & Reuse Kernel (replaces gs_evo_synthesis_reuse.c)
// Covers 8 modules: chain, generalize, parametric, algorithm, component, composition, reuse, rewrite.
// Ring op encoding: 1=add, 2=sub, 3=mul (others rejected with rc=1).
// Scalar ABI (6 int64 inputs, 1 int64 result):
//   0  = PASS
//   1  = non-ring op (matches --is-ring rc=1)
//   2  = invalid schema (not in 1..11) or factor depth out of (0, max_iter] (matches rc=2)
//   18 = reserved caller collision
//   22 = invalid proof-lead hex64

fn gs_is_ring_op(op_tag:int) -> int
  = (op_tag == 1 || op_tag == 2 || op_tag == 3) ? 1 : 0;

fn gs_within_factor_depth(depth:int, max_iter:int) -> int
  = (depth > 0 && depth <= max_iter) ? 1 : 0;

fn gs_evo_synthesis_reuse_eval(
  synth_schema_tag:int,
  ring_op_tag:int,
  depth:int,
  max_iter:int,
  caller_reserved:int,
  lead_hex64_ok:int
) -> int
  ensures result == 0 || result == 1 || result == 2 || result == 18 || result == 22
  = (synth_schema_tag < 1 || synth_schema_tag > 11) ? 2 :
    (gs_is_ring_op(ring_op_tag) != 1 ? 1 :
    (gs_within_factor_depth(depth, max_iter) != 1 ? 2 :
    (caller_reserved != 0 ? 18 :
    (lead_hex64_ok != 1 ? 22 : 0))));
