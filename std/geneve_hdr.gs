// std/geneve_hdr.gs — RFC 8926 Geneve Header Contract (Pure-GS)
// Validates version==0 (bits 7..6 of b0), opt_len (bits 5..0, 4-byte words),
// reserved bits zero, non-zero protocol type, and 24-bit VNI.

import std/hdr_status
fn geneve_base_len() -> int = 8;

fn geneve_hdr_len(ver_opt: int) -> int =
  geneve_base_len() + ((ver_opt & 63) * 4);

fn geneve_validate(ver_opt: int, flags: int, proto: int, vni: int, rsv2: int, avail: int) -> int =
  ((ver_opt >> 6) & 3) != 0 ? gs_hdr_err1() :
  (((flags & 63) != 0 || rsv2 != 0) ? gs_hdr_err2() :
  (proto <= 0 || proto > 65535 ? gs_hdr_err3() :
  (vni < 0 || vni > 16777215 ? gs_hdr_err4() :
  (avail < geneve_hdr_len(ver_opt) ? gs_hdr_err5() : gs_hdr_ok()))));
