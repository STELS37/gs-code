// std/zstd_frame_hdr.gs — RFC 8878 Zstandard Frame Header Contract (Pure-GS)
// Validates magic 0xFD2FB528, skippable frame range 0x184D2A50..0x184D2A5F, window_log in [10..31].

import std/hdr_status
fn zstd_magic() -> int = 4247762216; // 0xFD2FB528

fn zstd_is_skippable(magic: int) -> bool =
  magic >= 407710288 && magic <= 407710303;

fn zstd_validate_hdr(magic: int, fhd_reserved_bit: int, window_log: int) -> int =
  magic != zstd_magic() && !zstd_is_skippable(magic) ? gs_hdr_err1() :
  (zstd_is_skippable(magic) ? gs_hdr_ok() :
  (fhd_reserved_bit != 0 ? gs_hdr_err3() :
  (window_log < 10 || window_log > 31 ? gs_hdr_err2() : gs_hdr_ok())));
