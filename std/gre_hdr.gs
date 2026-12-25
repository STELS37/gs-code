// std/gre_hdr.gs — RFC 2784/2890 GRE Header Contract (Pure-GS)
// Validates version==0, reserved zero bits (0x0FF8), optional C/K/S fields (4 B each),
// and computes exact header byte length (4..16 B) against available bytes.

fn gre_base_len() -> int = 4;
fn gre_ok() -> int = 0;
fn gre_err_ver() -> int = -1;
fn gre_err_rsv() -> int = -2;
fn gre_err_len() -> int = -3;
fn gre_err_proto() -> int = -4;

fn gre_hdr_len(flags_ver: int) -> int =
  gre_base_len() +
  (((flags_ver & 32768) != 0) ? 4 : 0) +
  (((flags_ver & 8192) != 0) ? 4 : 0) +
  (((flags_ver & 4096) != 0) ? 4 : 0);

fn gre_validate(flags_ver: int, proto: int, avail: int) -> int =
  (flags_ver & 7) != 0 ? gre_err_ver() :
  ((flags_ver & 4088) != 0 ? gre_err_rsv() :
  (proto == 0 ? gre_err_proto() :
  (avail < gre_hdr_len(flags_ver) ? gre_err_len() : gre_ok())));
