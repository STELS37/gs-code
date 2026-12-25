import std/grpc_length_prefix
// std/grpc_frame_hdr.gs — Thin compatibility shim; canonical implementation lives in std/grpc_length_prefix.gs.
fn grpc_hdr_len() -> int = 5;
