// Canonical GS Standard Library: std/varint (ABI v1)
// Unsigned LEB128 + ZigZag signed varint encode/decode with strict overflow & non-canonical rejection.
import std/bits

fn std_varint_max_bytes_u64() -> int = 10;
fn std_varint_zigzag_encode_i32(v:int) -> int = (v << 1) ^ (v >> 31);
fn std_varint_is_cont(b:int) -> int = (b & 128) != 0 ? 1 : 0;
fn std_varint_payload7(b:int) -> int = b & 127;
fn std_varint_err_ok() -> int = 0;
fn std_varint_err_truncated() -> int = 1;
fn std_varint_err_overflow() -> int = 2;
fn std_varint_err_noncanonical() -> int = 3;
