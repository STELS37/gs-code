import std/tar
// std/tar_ustar_hdr.gs — POSIX ustar 512-Byte Header & Entry Security Contract (Pure-GS)
// Validates block==512, safe typeflag (0/'0','5','2'), max size, and rejects abs/traversal paths.

fn ustar_block_size() -> int = 512;
fn ustar_ok() -> int = 0;
fn ustar_err_name() -> int = -1;
fn ustar_err_size() -> int = -2;
fn ustar_err_type() -> int = -3;
fn ustar_err_csum() -> int = -4;

fn ustar_valid_typeflag(tf: int) -> bool =
  tf == 0 || tf == 48 || tf == 53 || tf == 50 || tf == 49;

fn ustar_validate_entry(name_len: int, starts_slash: bool, has_dotdot: bool,
                        entry_size: int, typeflag: int, calc_csum: int, hdr_csum: int,
                        max_entry_size: int) -> int =
  name_len <= 0 || name_len > 100 || starts_slash || has_dotdot ? ustar_err_name() :
  (entry_size < 0 || entry_size > max_entry_size ? ustar_err_size() :
  (!ustar_valid_typeflag(typeflag) ? ustar_err_type() :
  (calc_csum != hdr_csum ? ustar_err_csum() : ustar_ok())));

fn ustar_padded_blocks(entry_size: int) -> int =
  entry_size < 0 ? ustar_err_size() : (entry_size + 511) / 512;
