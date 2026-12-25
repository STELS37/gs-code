// std/grpc_length_prefix.gs — Canonical gRPC Length-Prefixed-Message 5-Byte Framing Contract (Pure-GS)
// Validates compressed flag (0 or 1), bounded payload size (<=4 MiB default), and total frame bytes.

import std/hdr_status
fn grpc_prefix_len() -> int = 5;
fn grpc_default_max_msg() -> int = 4194304; // 4 MiB

fn grpc_validate_frame(compressed: int, msg_len: int, avail_bytes: int, max_msg: int) -> int =
  compressed != 0 && compressed != 1 ? gs_hdr_err1() :
  (msg_len < 0 || msg_len > max_msg || max_msg > grpc_default_max_msg() * 4 ? gs_hdr_err2() :
  (avail_bytes < grpc_prefix_len() + msg_len ? gs_hdr_err3() : gs_hdr_ok()));

fn grpc_total_frame_bytes(msg_len: int) -> int =
  msg_len < 0 ? gs_hdr_err2() : grpc_prefix_len() + msg_len;

// Fixed 4 MiB default form (merged from grpc_frame_hdr.gs; maps truncated -> gs_hdr_err2()).
fn grpc_validate(compressed: int, msg_len: int, avail: int) -> int =
  let rc = grpc_validate_frame(compressed, msg_len, avail, grpc_default_max_msg()) in
  rc == gs_hdr_err3() ? gs_hdr_err2() : rc;
