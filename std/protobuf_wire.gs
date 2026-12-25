import std/varint
import std/zigzag
// std/protobuf_wire.gs — Canonical Protocol Buffers Wire Tag & Varint Contract (Pure-GS)
// Validates field_num in [1..536870911] (excl reserved 19000..19999), wire_type in {0,1,2,5}, and varint len.

fn pb_max_field() -> int = 536870911; // 2^29 - 1
fn pb_ok() -> int = 0;
fn pb_err_field() -> int = -1;
fn pb_err_wtype() -> int = -2;
fn pb_err_reserved() -> int = -3;
fn pb_err_len() -> int = -4;

fn pb_valid_wtype(wt: int) -> bool =
  wt == 0 || wt == 1 || wt == 2 || wt == 5;

fn pb_validate_tag(tag: int) -> int =
  tag <= 0 ? pb_err_field() :
  (!pb_valid_wtype(tag & 7) ? pb_err_wtype() :
  ((tag >> 3) < 1 || (tag >> 3) > pb_max_field() ? pb_err_field() :
  ((tag >> 3) >= 19000 && (tag >> 3) <= 19999 ? pb_err_reserved() : pb_ok())));

fn pb_encode_tag(field_num: int, wt: int) -> int =
  field_num < 1 || field_num > pb_max_field() ? pb_err_field() :
  (!pb_valid_wtype(wt) ? pb_err_wtype() : (field_num << 3) | wt);

fn pb_fixed_payload_len(wt: int) -> int =
  wt == 1 ? 8 : (wt == 5 ? 4 : pb_err_len());

// Varint tag + byte-length form (merged from protobuf_varint_hdr.gs; preserves -1 wire/-2 field/-3 vlen codes).
fn pb_varint_validate(field_num: int, wire_type: int, vbytes: int) -> int =
  !pb_valid_wtype(wire_type) ? -1 :
  ((field_num < 1 || field_num > pb_max_field() || (field_num >= 19000 && field_num <= 19999)) ? -2 :
  ((vbytes < 1 || vbytes > 10) ? -3 : pb_ok()));
