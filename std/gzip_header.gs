import std/hdr_status
import std/crc32_ieee
// std/gzip_header.gs — Canonical RFC 1952 GZIP 10-Byte Member Header Contract (Pure-GS)
// Validates magic 0x1f 0x8b, compression method==8 (DEFLATE), reserved FLG bits 5..7 == 0, and avail >= 10 B.

fn gz_id1() -> int = 31;  // 0x1f
fn gz_id2() -> int = 139; // 0x8b
fn gz_method_deflate() -> int = 8;
fn gz_min_hdr() -> int = 10;
fn gz_trailer_len() -> int = 8;

fn gz_validate_header(id1: int, id2: int, cm: int, flg: int, avail: int) -> int =
  avail < gz_min_hdr() ? gs_hdr_err4() :
  (id1 != gz_id1() || id2 != gz_id2() ? gs_hdr_err1() :
  (cm != gz_method_deflate() ? gs_hdr_err2() :
  ((flg & 224) != 0 ? gs_hdr_err3() : gs_hdr_ok())));

// Legacy error-code order wrapper (merged from gzip_hdr_parse.gs: -1 len/-2 magic/-3 cm/-4 flags).
fn gzip_hdr_validate(id1: int, id2: int, cm: int, flags: int, avail: int) -> int =
  let rc = gz_validate_header(id1, id2, cm, flags, avail) in
  rc == gs_hdr_err4() ? -1 :
  (rc == gs_hdr_err1() ? -2 :
  (rc == gs_hdr_err2() ? -3 :
  (rc == gs_hdr_err3() ? -4 : gs_hdr_ok())));
