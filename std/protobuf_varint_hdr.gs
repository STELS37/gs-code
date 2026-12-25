// std/protobuf_varint_hdr.gs — Protobuf LEB128 Varint Tag & Bounds Contract (Pure-GS)
// Validates wire_type in {0,1,2,5}, field_number in 1..536870911 (excluding reserved 19000..19999),
// and varint byte count in 1..10.

fn pb_max_field() -> int = 536870911;
fn pb_ok() -> int = 0;
fn pb_err_wire() -> int = -1;
fn pb_err_field() -> int = -2;
fn pb_err_vlen() -> int = -3;

fn pb_varint_validate(field_num: int, wire_type: int, vbytes: int) -> int =
  (wire_type != 0 && wire_type != 1 && wire_type != 2 && wire_type != 5) ? pb_err_wire() :
  ((field_num < 1 || field_num > pb_max_field() || (field_num >= 19000 && field_num <= 19999)) ? pb_err_field() :
  ((vbytes < 1 || vbytes > 10) ? pb_err_vlen() : pb_ok()));
