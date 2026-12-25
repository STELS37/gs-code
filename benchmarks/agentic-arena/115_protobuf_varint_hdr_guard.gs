import std/protobuf_varint_hdr

// Protobuf LEB128 varint tag positive + fail-closed reserved-field-number guard.
fn solve(field_num:int, vbytes:int) -> int =
  let pos = pb_varint_validate(field_num, 0, vbytes) in
  let neg = pb_varint_validate(19500, 0, vbytes) in
  (pos == 0 && neg == -2) ? (field_num + vbytes) : -1;
