// std/tar_ustar_hdr.gs — POSIX.1-1988 USTAR 512-Byte Header Contract (Pure-GS)
// Validates block size == 512, magic=="ustar" flag, version=="00" flag,
// non-negative size, and typeflag in ASCII '0'..'7' (48..55) or NUL (0).

fn tar_block_size() -> int = 512;
fn tar_ok() -> int = 0;
fn tar_err_len() -> int = -1;
fn tar_err_magic() -> int = -2;
fn tar_err_ver() -> int = -3;
fn tar_err_size() -> int = -4;
fn tar_err_type() -> int = -5;

fn tar_ustar_validate(magic_ok: int, ver_ok: int, typeflag: int, size_bytes: int, avail: int) -> int =
  avail < tar_block_size() ? tar_err_len() :
  (magic_ok != 1 ? tar_err_magic() :
  (ver_ok != 1 ? tar_err_ver() :
  (size_bytes < 0 ? tar_err_size() :
  ((typeflag != 0 && (typeflag < 48 || typeflag > 55)) ? tar_err_type() : tar_ok()))));
