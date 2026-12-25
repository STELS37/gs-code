// std/gtpv1_hdr.gs — 3GPP TS 29.281 GTPv1-U Header Contract (Pure-GS)
// Validates version==1 (bits 7..5), PT==1 (bit 4), optional E/S/PN fields (+4 B if any set),
// and total header length against available bytes.

fn gtpv1_base_len() -> int = 8;
fn gtpv1_ext_len() -> int = 12;
fn gtpv1_ok() -> int = 0;
fn gtpv1_err_ver() -> int = -1;
fn gtpv1_err_pt() -> int = -2;
fn gtpv1_err_len() -> int = -3;
fn gtpv1_err_msg() -> int = -4;

fn gtpv1_hdr_len(flags: int) -> int =
  (flags & 7) != 0 ? gtpv1_ext_len() : gtpv1_base_len();

fn gtpv1_validate(flags: int, msg_type: int, payload_len: int, avail: int) -> int =
  ((flags >> 5) & 7) != 1 ? gtpv1_err_ver() :
  (((flags >> 4) & 1) != 1 ? gtpv1_err_pt() :
  (msg_type <= 0 || msg_type > 255 ? gtpv1_err_msg() :
  (payload_len < 0 || avail < gtpv1_hdr_len(flags) + payload_len ? gtpv1_err_len() : gtpv1_ok())));
