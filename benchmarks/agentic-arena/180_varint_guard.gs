import std/varint

// Protobuf base-128 varint max-bytes + continuation-bit/payload7 guard.
fn solve(max_bytes:int, cont_byte:int) -> int =
  let pos = std_varint_max_bytes_u64() == max_bytes && std_varint_is_cont(cont_byte) == 1 in
  let neg = std_varint_is_cont(5) == 0 && std_varint_err_overflow() == 2 in
  (pos && neg) ? (max_bytes + std_varint_payload7(cont_byte)) : -1;
