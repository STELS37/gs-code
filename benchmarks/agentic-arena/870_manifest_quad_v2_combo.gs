import std/amqp_frame_hdr
import std/grpc_length_prefix
import std/elf
import std/binary
import std/base64-url
import std/bloom
import std/cbor

// Arena v2 expansion (870_manifest_quad_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ok = amqp_validate(1, 0, 0, 206, 8) == 0 && grpc_hdr_len() == 5 && std_elf64_total_size(a) == 320 && std_binary_blocks(b) == 1 && std_b64_encoded_len(9, 0) == 12 && std_bloom_params_ok(64, 3) == 1 && std_cbor_true() == 245 in
  ok ? (std_elf64_total_size(a) + b + amqp_hdr_len() + grpc_hdr_len() + std_cbor_true()) : -1;
