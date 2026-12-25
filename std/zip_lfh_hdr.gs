import std/crc32_ieee
// std/zip_lfh_hdr.gs — PKZIP Local File Header (30-Byte) & Zip-Slip Guard Contract (Pure-GS)
// Validates sig 0x04034b50, method in {0=STORE,8=DEFLATE}, safe path, and bounded sizes.

fn zip_lfh_sig() -> int = 67324752; // 0x04034b50
fn zip_lfh_min_len() -> int = 30;
fn zip_ok() -> int = 0;
fn zip_err_sig() -> int = -1;
fn zip_err_method() -> int = -2;
fn zip_err_path() -> int = -3;
fn zip_err_len() -> int = -4;

fn zip_validate_lfh(sig: int, method: int, fname_len: int, extra_len: int,
                    comp_size: int, avail: int, has_dotdot: bool, starts_slash: bool) -> int =
  sig != zip_lfh_sig() ? zip_err_sig() :
  (method != 0 && method != 8 ? zip_err_method() :
  (fname_len <= 0 || fname_len > 4096 || has_dotdot || starts_slash ? zip_err_path() :
  (extra_len < 0 || comp_size < 0 || avail < zip_lfh_min_len() + fname_len + extra_len ? zip_err_len() : zip_ok())));
