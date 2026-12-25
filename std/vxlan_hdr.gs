// std/vxlan_hdr.gs — RFC 7348 VXLAN 8-Byte Header Contract (Pure-GS)
// Validates length >= 8 B, I-flag (0x08) set, reserved bits zero, and 24-bit VNI.

import std/hdr_status
fn vxlan_hdr_len() -> int = 8;

fn vxlan_validate(flags: int, rsv1: int, vni: int, rsv2: int, avail: int) -> int =
  avail < vxlan_hdr_len() ? gs_hdr_err1() :
  (flags != 8 ? gs_hdr_err2() :
  ((rsv1 != 0 || rsv2 != 0) ? gs_hdr_err3() :
  ((vni < 0 || vni > 16777215) ? gs_hdr_err4() : gs_hdr_ok())));
