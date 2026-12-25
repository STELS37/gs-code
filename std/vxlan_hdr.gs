// std/vxlan_hdr.gs — RFC 7348 VXLAN 8-Byte Header Contract (Pure-GS)
// Validates length >= 8 B, I-flag (0x08) set, reserved bits zero, and 24-bit VNI.

fn vxlan_hdr_len() -> int = 8;
fn vxlan_ok() -> int = 0;
fn vxlan_err_len() -> int = -1;
fn vxlan_err_flags() -> int = -2;
fn vxlan_err_rsv() -> int = -3;
fn vxlan_err_vni() -> int = -4;

fn vxlan_validate(flags: int, rsv1: int, vni: int, rsv2: int, avail: int) -> int =
  avail < vxlan_hdr_len() ? vxlan_err_len() :
  (flags != 8 ? vxlan_err_flags() :
  ((rsv1 != 0 || rsv2 != 0) ? vxlan_err_rsv() :
  ((vni < 0 || vni > 16777215) ? vxlan_err_vni() : vxlan_ok())));
