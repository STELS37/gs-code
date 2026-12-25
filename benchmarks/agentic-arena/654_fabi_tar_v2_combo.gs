import std/frame-abi
import std/tar

// Pillar 5 ABI v2: Frame ABI v1 header + USTAR tar safe typeflag allowlist.
fn solve(hdr_words:int, tflag:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_tar_is_safe_typeflag(tflag) == 1 && std_tar_block_size() == 512 in
  let neg = fabi_err_bad_magic() == 1 && std_tar_is_safe_typeflag(50) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + tflag + 512) : -1;
