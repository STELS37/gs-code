import std/crc32_ieee
// std/gzip_header.gs — Canonical RFC 1952 GZIP 10-Byte Member Header Contract (Pure-GS)
// Validates magic 0x1f 0x8b, compression method==8 (DEFLATE), reserved FLG bits 5..7 == 0, and avail >= 10 B.

fn gz_id1() -> int = 31;  // 0x1f
fn gz_id2() -> int = 139; // 0x8b
fn gz_method_deflate() -> int = 8;
fn gz_min_hdr() -> int = 10;
fn gz_trailer_len() -> int = 8;

fn gz_ok() -> int = 0;
fn gz_err_magic() -> int = -1;
fn gz_err_method() -> int = -2;
fn gz_err_flags() -> int = -3;
fn gz_err_len() -> int = -4;

fn gz_validate_header(id1: int, id2: int, cm: int, flg: int, avail: int) -> int =
  avail < gz_min_hdr() ? gz_err_len() :
  (id1 != gz_id1() || id2 != gz_id2() ? gz_err_magic() :
  (cm != gz_method_deflate() ? gz_err_method() :
  ((flg & 224) != 0 ? gz_err_flags() : gz_ok())));

// Legacy error-code order wrapper (merged from gzip_hdr_parse.gs: -1 len/-2 magic/-3 cm/-4 flags).
fn gzip_hdr_validate(id1: int, id2: int, cm: int, flags: int, avail: int) -> int =
  let rc = gz_validate_header(id1, id2, cm, flags, avail) in
  rc == gz_err_len() ? -1 :
  (rc == gz_err_magic() ? -2 :
  (rc == gz_err_method() ? -3 :
  (rc == gz_err_flags() ? -4 : gz_ok())));
