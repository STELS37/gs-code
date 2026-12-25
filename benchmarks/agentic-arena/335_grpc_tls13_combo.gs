import std/grpc_length_prefix
import std/tls13_record_framing

// Protocol: gRPC 5-byte length-prefix + TLS 1.3 record framing guard.
fn solve(grpc_len:int, enc_len:int) -> int =
  let pos = grpc_validate_frame(0, grpc_len, 256, 4096) == 0 && tls13rf_validate_record(23, 771, enc_len) == 0 in
  let neg = grpc_validate_frame(2, grpc_len, 256, 4096) == -1 && tls13rf_validate_record(23, 770, enc_len) == -2 in
  (pos && neg) ? (grpc_total_frame_bytes(grpc_len) + tls13rf_inner_plaintext_len(enc_len, 16)) : -1;
