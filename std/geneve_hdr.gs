// std/geneve_hdr.gs — RFC 8926 Geneve Header Contract (Pure-GS)
// Validates version==0 (bits 7..6 of b0), opt_len (bits 5..0, 4-byte words),
// reserved bits zero, non-zero protocol type, and 24-bit VNI.

fn geneve_base_len() -> int = 8;
fn geneve_ok() -> int = 0;
fn geneve_err_ver() -> int = -1;
fn geneve_err_rsv() -> int = -2;
fn geneve_err_proto() -> int = -3;
fn geneve_err_vni() -> int = -4;
fn geneve_err_len() -> int = -5;

fn geneve_hdr_len(ver_opt: int) -> int =
  geneve_base_len() + ((ver_opt & 63) * 4);

fn geneve_validate(ver_opt: int, flags: int, proto: int, vni: int, rsv2: int, avail: int) -> int =
  ((ver_opt >> 6) & 3) != 0 ? geneve_err_ver() :
  (((flags & 63) != 0 || rsv2 != 0) ? geneve_err_rsv() :
  (proto <= 0 || proto > 65535 ? geneve_err_proto() :
  (vni < 0 || vni > 16777215 ? geneve_err_vni() :
  (avail < geneve_hdr_len(ver_opt) ? geneve_err_len() : geneve_ok()))));
