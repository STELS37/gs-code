import std/tar
import std/ini

// Archive/Parser: USTAR tar safe typeflag allowlist + INI comment/ctrl guard.
fn solve(tflag:int, cmt:int) -> int =
  let pos = std_tar_is_safe_typeflag(tflag) == 1 && std_tar_block_size() == 512 && std_ini_is_comment(cmt) == 1 && std_ini_err_ok() == 0 in
  let neg = std_tar_is_safe_typeflag(50) == 0 && std_ini_is_ctrl(1) == 1 in
  (pos && neg) ? (tflag + 512 + cmt) : -1;
