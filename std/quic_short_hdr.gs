// std/quic_short_hdr.gs — RFC 9000 QUIC 1-RTT Short Header Contract (Pure-GS)
// Validates header form bit==0 (bit 7), fixed bit==1 (bit 6), DCID len in 0..20,
// pkt_num_len in 1..4, and avail >= 1 + dcid_len + pkt_num_len.

fn quic_ok() -> int = 0;
fn quic_err_form() -> int = -1;
fn quic_err_fixed() -> int = -2;
fn quic_err_dcid() -> int = -3;
fn quic_err_pn() -> int = -4;
fn quic_err_len() -> int = -5;

fn quic_short_validate(b0: int, dcid_len: int, avail: int) -> int =
  let pn_len = (b0 & 3) + 1 in
  ((b0 >> 7) & 1) != 0 ? quic_err_form() :
  (((b0 >> 6) & 1) != 1 ? quic_err_fixed() :
  ((dcid_len < 0 || dcid_len > 20) ? quic_err_dcid() :
  ((pn_len < 1 || pn_len > 4) ? quic_err_pn() :
  (avail < 1 + dcid_len + pn_len ? quic_err_len() : quic_ok()))));
