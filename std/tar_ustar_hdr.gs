// std/tar_ustar_hdr.gs — POSIX.1-1988 USTAR 512-Byte Header Contract (Pure-GS)
// Validates block size == 512, magic=="ustar" flag, version=="00" flag,
// non-negative size, and typeflag in ASCII '0'..'7' (48..55) or NUL (0).

import std/hdr_status
fn tar_block_size() -> int = 512;

fn tar_ustar_validate(magic_ok: int, ver_ok: int, typeflag: int, size_bytes: int, avail: int) -> int =
  avail < tar_block_size() ? gs_hdr_err1() :
  (magic_ok != 1 ? gs_hdr_err2() :
  (ver_ok != 1 ? gs_hdr_err3() :
  (size_bytes < 0 ? gs_hdr_err4() :
  ((typeflag != 0 && (typeflag < 48 || typeflag > 55)) ? gs_hdr_err5() : gs_hdr_ok()))));
