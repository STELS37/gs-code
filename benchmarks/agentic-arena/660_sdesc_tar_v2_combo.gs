import std/service_descriptor
import std/tar

// Pillar 5 Zero-MD: GSD4 service descriptor + USTAR tar safe typeflag.
fn solve(max_bytes:int, tflag:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_tar_is_safe_typeflag(tflag) == 1 && std_tar_block_size() == 512 in
  let neg = std_tar_is_safe_typeflag(50) == 0 in
  (pos && neg) ? (max_bytes + tflag + 512) : -1;
