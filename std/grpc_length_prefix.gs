// std/grpc_length_prefix.gs — Canonical gRPC Length-Prefixed-Message 5-Byte Framing Contract (Pure-GS)
// Validates compressed flag (0 or 1), bounded payload size (<=4 MiB default), and total frame bytes.

fn grpc_prefix_len() -> int = 5;
fn grpc_default_max_msg() -> int = 4194304; // 4 MiB

fn grpc_ok() -> int = 0;
fn grpc_err_flag() -> int = -1;
fn grpc_err_len() -> int = -2;
fn grpc_err_trunc() -> int = -3;

fn grpc_validate_frame(compressed: int, msg_len: int, avail_bytes: int, max_msg: int) -> int =
  compressed != 0 && compressed != 1 ? grpc_err_flag() :
  (msg_len < 0 || msg_len > max_msg || max_msg > grpc_default_max_msg() * 4 ? grpc_err_len() :
  (avail_bytes < grpc_prefix_len() + msg_len ? grpc_err_trunc() : grpc_ok()));

fn grpc_total_frame_bytes(msg_len: int) -> int =
  msg_len < 0 ? grpc_err_len() : grpc_prefix_len() + msg_len;

// Fixed 4 MiB default form (merged from grpc_frame_hdr.gs; maps truncated -> grpc_err_len()).
fn grpc_validate(compressed: int, msg_len: int, avail: int) -> int =
  let rc = grpc_validate_frame(compressed, msg_len, avail, grpc_default_max_msg()) in
  rc == grpc_err_trunc() ? grpc_err_len() : rc;
