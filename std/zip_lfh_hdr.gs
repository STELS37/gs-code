// std/zip_lfh_hdr.gs — PKZIP Local File Header (30-Byte Fixed) Contract (Pure-GS)
// Validates signature==0x04034B50 (67324752), version_needed in 10..63,
// method in {0=store, 8=deflate}, and avail >= 30 + name_len + extra_len.

import std/hdr_status
fn zip_lfh_base_len() -> int = 30;
fn zip_lfh_sig() -> int = 67324752; // 0x04034B50

fn zip_lfh_validate(sig: int, ver: int, method: int, name_len: int, extra_len: int, avail: int) -> int =
  sig != zip_lfh_sig() ? gs_hdr_err1() :
  (ver < 10 || ver > 63 ? gs_hdr_err2() :
  ((method != 0 && method != 8) ? gs_hdr_err3() :
  ((name_len < 0 || extra_len < 0 || avail < zip_lfh_base_len() + name_len + extra_len) ? gs_hdr_err4() : gs_hdr_ok())));
