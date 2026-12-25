import std/quic_varint_pkt
import std/tls13_record_framing

// Cross-module: QUIC long header fixed-bit + TLS 1.3 record framing guard.
fn solve(udp_len:int, enc_len:int) -> int =
  let pos = quic_validate_long_hdr(192, 8, 8, 0, udp_len) == 0 && tls13rf_validate_record(23, 771, enc_len) == 0 in
  let neg = quic_validate_long_hdr(64, 8, 8, 0, udp_len) == -4 && tls13rf_validate_record(23, 770, enc_len) == -2 in
  (pos && neg) ? (quic_varint_len_from_top2(2) + udp_len + tls13rf_inner_plaintext_len(enc_len, 16)) : -1;
