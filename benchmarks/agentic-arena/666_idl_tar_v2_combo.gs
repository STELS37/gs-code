import std/idl_emitter
import std/tar

// Pillar 5 Zero-MD: IDL target mask allowlist + USTAR tar safe typeflag.
fn solve(full_mask:int, tflag:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_tar_is_safe_typeflag(tflag) == 1 && std_tar_block_size() == 512 in
  let neg = idl_target_mask_ok(0) == 0 && std_tar_is_safe_typeflag(50) == 0 in
  (pos && neg) ? (full_mask + tflag + 512) : -1;
