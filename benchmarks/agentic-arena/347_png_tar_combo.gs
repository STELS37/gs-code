import std/png
import std/tar

// Codec/Archive: PNG row stride geometry + USTAR tar safe typeflag allowlist.
fn solve(width:int, tflag:int) -> int =
  let pos = std_png_sig_bytes() == 8 && std_png_ihdr_bytes() == 13 && std_tar_is_safe_typeflag(tflag) == 1 && std_tar_block_size() == 512 in
  let neg = std_tar_is_safe_typeflag(50) == 0 in
  (pos && neg) ? (std_png_row_stride(width, 4) + tflag + 512) : -1;
