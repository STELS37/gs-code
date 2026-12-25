// std/gzip_hdr_parse.gs — RFC 1952 GZIP 10-Byte Member Header Contract (Pure-GS)
// Validates magic (id1=0x1F, id2=0x8B), compression method==8 (deflate),
// reserved flag bits (0xE0) zero, and avail >= 10 B.

fn gzip_hdr_min_len() -> int = 10;
fn gzip_ok() -> int = 0;
fn gzip_err_len() -> int = -1;
fn gzip_err_magic() -> int = -2;
fn gzip_err_cm() -> int = -3;
fn gzip_err_flags() -> int = -4;

fn gzip_hdr_validate(id1: int, id2: int, cm: int, flags: int, avail: int) -> int =
  avail < gzip_hdr_min_len() ? gzip_err_len() :
  ((id1 != 31 || id2 != 139) ? gzip_err_magic() :
  (cm != 8 ? gzip_err_cm() :
  ((flags & 224) != 0 ? gzip_err_flags() : gzip_ok())));
