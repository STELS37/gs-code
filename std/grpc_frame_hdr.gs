// std/grpc_frame_hdr.gs — gRPC Length-Prefixed 5-Byte Message Frame Contract (Pure-GS)
// Validates compressed flag in {0,1}, msg_len in 0..4194304 (4 MiB default max),
// and avail >= 5 + msg_len.

fn grpc_hdr_len() -> int = 5;
fn grpc_max_msg() -> int = 4194304;
fn grpc_ok() -> int = 0;
fn grpc_err_flag() -> int = -1;
fn grpc_err_len() -> int = -2;

fn grpc_validate(compressed: int, msg_len: int, avail: int) -> int =
  (compressed != 0 && compressed != 1) ? grpc_err_flag() :
  ((msg_len < 0 || msg_len > grpc_max_msg() || avail < grpc_hdr_len() + msg_len) ? grpc_err_len() : grpc_ok());
