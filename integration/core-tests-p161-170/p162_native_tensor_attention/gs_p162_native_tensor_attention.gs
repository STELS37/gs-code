// Pure-GS contract for p162_native_tensor_attention (replaces gs_p162_native_tensor_attention.c)
// causal_mask: -1 on invalid arg, 1 masked, 0 unmasked
fn p162_causal_mask(i:int, j:int, off:int) -> int =
  (i < 0 || j < 0) ? -1 : (j - i > off ? 1 : 0);

// fuse_eligible: demand 1=y_only -> 1, 2=with_weights -> 0, else 3 (ERR_DEMAND)
fn p162_fuse_eligible(demand:int) -> int =
  demand == 1 ? 1 : demand == 2 ? 0 : 3;

fn gs_p162_native_tensor_attention() -> int =
  let c0 = p162_causal_mask(0, 2, 1) == 1 ? 1 : 0 in
  let c1 = c0 + (p162_causal_mask(2, 2, 0) == 0 ? 1 : 0) in
  let c2 = c1 + (p162_causal_mask(3, 1, 0) == 0 ? 1 : 0) in
  let c3 = c2 + (p162_causal_mask(-1, 0, 0) == -1 ? 1 : 0) in
  let c4 = c3 + (p162_fuse_eligible(1) == 1 && p162_fuse_eligible(2) == 0 && p162_fuse_eligible(9) == 3 ? 1 : 0) in
  c4 == 5 ? 0 : 3;
