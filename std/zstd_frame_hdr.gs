// std/zstd_frame_hdr.gs — RFC 8878 Zstandard Frame Header Contract (Pure-GS)
// Validates magic 0xFD2FB528, skippable frame range 0x184D2A50..0x184D2A5F, window_log in [10..31].

fn zstd_magic() -> int = 4247762216; // 0xFD2FB528
fn zstd_ok() -> int = 0;
fn zstd_err_magic() -> int = -1;
fn zstd_err_win() -> int = -2;
fn zstd_err_fhd() -> int = -3;

fn zstd_is_skippable(magic: int) -> bool =
  magic >= 407710288 && magic <= 407710303;

fn zstd_validate_hdr(magic: int, fhd_reserved_bit: int, window_log: int) -> int =
  magic != zstd_magic() && !zstd_is_skippable(magic) ? zstd_err_magic() :
  (zstd_is_skippable(magic) ? zstd_ok() :
  (fhd_reserved_bit != 0 ? zstd_err_fhd() :
  (window_log < 10 || window_log > 31 ? zstd_err_win() : zstd_ok())));
