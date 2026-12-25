import std/quic_varint_pkt
import std/grpc_length_prefix

// Cross-module: QUIC long header fixed-bit + gRPC 5-byte length-prefix guard.
fn solve(udp_len:int, grpc_len:int) -> int =
  let pos = quic_validate_long_hdr(192, 8, 8, 0, udp_len) == 0 && grpc_validate_frame(0, grpc_len, 256, 4096) == 0 in
  let neg = quic_validate_long_hdr(64, 8, 8, 0, udp_len) == -4 && grpc_validate_frame(2, grpc_len, 256, 4096) == -1 in
  (pos && neg) ? (quic_varint_len_from_top2(2) + udp_len + grpc_total_frame_bytes(grpc_len)) : -1;
