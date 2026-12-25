import std/tls13_record_framing
import std/websocket_frame

// Protocol: TLS 1.3 record framing + WebSocket RFC 6455 RSV/mask guard.
fn solve(enc_len:int, ws_len:int) -> int =
  let pos = tls13rf_validate_record(23, 771, enc_len) == 0 && wsf_validate_header(1, 0, 1, 1, ws_len, true, 4096) == 0 in
  let neg = tls13rf_validate_record(23, 770, enc_len) == -2 && wsf_validate_header(1, 1, 1, 1, ws_len, true, 4096) == -1 in
  (pos && neg) ? (tls13rf_inner_plaintext_len(enc_len, 16) + wsf_wire_header_len(ws_len, 1) + ws_len) : -1;
