import std/idl_emitter

// IDL target bitmask invariant + out-of-range mask reject witness.
fn solve(full_mask:int, sub_mask:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(sub_mask) == 1 in
  let neg = idl_target_mask_ok(0) == 0 && idl_target_mask_ok(16) == 0 in
  (pos && neg) ? (full_mask + sub_mask) : -1;
