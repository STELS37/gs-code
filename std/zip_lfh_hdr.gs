// std/zip_lfh_hdr.gs — PKZIP Local File Header (30-Byte Fixed) Contract (Pure-GS)
// Validates signature==0x04034B50 (67324752), version_needed in 10..63,
// method in {0=store, 8=deflate}, and avail >= 30 + name_len + extra_len.

fn zip_lfh_base_len() -> int = 30;
fn zip_lfh_sig() -> int = 67324752; // 0x04034B50
fn zip_ok() -> int = 0;
fn zip_err_sig() -> int = -1;
fn zip_err_ver() -> int = -2;
fn zip_err_method() -> int = -3;
fn zip_err_len() -> int = -4;

fn zip_lfh_validate(sig: int, ver: int, method: int, name_len: int, extra_len: int, avail: int) -> int =
  sig != zip_lfh_sig() ? zip_err_sig() :
  (ver < 10 || ver > 63 ? zip_err_ver() :
  ((method != 0 && method != 8) ? zip_err_method() :
  ((name_len < 0 || extra_len < 0 || avail < zip_lfh_base_len() + name_len + extra_len) ? zip_err_len() : zip_ok())));
