import std/frame-abi
import std/idl_emitter

// Pillar 5 ABI v2: Frame ABI v1 constants + IDL target mask allowlist.
fn solve(hdr_words:int, full_mask:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 in
  let neg = fabi_err_bad_magic() == 1 && idl_target_mask_ok(0) == 0 && idl_target_mask_ok(16) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + full_mask + 1) : -1;
