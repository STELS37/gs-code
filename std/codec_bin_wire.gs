// Consolidated pure-GS domain module: std/codec_bin_wire.gs
// Members: std/cbor.gs, std/grpc_length_prefix.gs, std/lz4.gs, std/msgpack.gs, std/protobuf_wire.gs, std/quic_varint_pkt.gs

// === begin std/cbor.gs ===
// Canonical GS Standard Library: std/cbor (ABI v1)
// RFC 8949 deterministic CBOR core contracts (uint/nint/bstr/tstr/array/map/bool/null).
import "std/hdr_status.gs"
import "std/bits.gs"

/// [codec bin wire] std cbor major. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_cbor_major(b:int) -> int = (b >> 5) & 7;
/// [codec bin wire] std cbor ai. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_cbor_ai(b:int) -> int = b & 31;
/// [codec bin wire] std cbor true. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_cbor_true() -> int = 245;
/// [codec bin wire] std cbor false. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_cbor_false() -> int = 244;
/// [codec bin wire] std cbor null. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_cbor_null() -> int = 246;
// === end std/cbor.gs ===

// === begin std/grpc_length_prefix.gs ===
// std/grpc_length_prefix.gs — Canonical gRPC Length-Prefixed-Message 5-Byte Framing Contract (Pure-GS)
// Validates compressed flag (0 or 1), bounded payload size (<=4 MiB default), and total frame bytes.

/// [codec bin wire] grpc default max msg. Params: (none). Returns: int (negative/non-zero signals contract error).
fn grpc_default_max_msg() -> int = 4194304; // 4 MiB

/// [codec bin wire] grpc validate frame. Params: (compressed, msg_len, avail_bytes, max_msg). Returns: int (negative/non-zero signals contract error).
fn grpc_validate_frame(compressed: int, msg_len: int, avail_bytes: int, max_msg: int) -> int =
  compressed != 0 && compressed != 1 ? gs_hdr_err1() :
  (msg_len < 0 || msg_len > max_msg || max_msg > grpc_default_max_msg() * 4 ? gs_hdr_err2() :
  (avail_bytes < gs_c_5() + msg_len ? gs_hdr_err3() : gs_hdr_ok()));

/// [codec bin wire] grpc total frame bytes. Params: (msg_len). Returns: int (negative/non-zero signals contract error).
fn grpc_total_frame_bytes(msg_len: int) -> int =
  msg_len < 0 ? gs_hdr_err2() : gs_c_5() + msg_len;

// Fixed 4 MiB default form (merged from grpc_frame_hdr.gs; maps truncated -> gs_hdr_err2()).
/// [codec bin wire] grpc validate. Params: (compressed, msg_len, avail). Returns: int (negative/non-zero signals contract error).
fn grpc_validate(compressed: int, msg_len: int, avail: int) -> int =
  let rc = grpc_validate_frame(compressed, msg_len, avail, grpc_default_max_msg()) in
  rc == gs_hdr_err3() ? gs_hdr_err2() : rc;
// === end std/grpc_length_prefix.gs ===

// === begin std/lz4.gs ===
// Canonical GS Standard Library: std/lz4 (ABI v1)
// LZ4 block format bounded encoder/decoder contracts (offset>=1, zero-heap, OOB-safe).

/// [codec bin wire] std lz4 offset ok. Params: (offset, out_pos). Returns: int (negative/non-zero signals contract error).
fn std_lz4_offset_ok(offset:int, out_pos:int) -> int =
  (offset >= 1 && offset <= 65535 && offset <= out_pos) ? 1 : 0;
// === end std/lz4.gs ===

// === begin std/msgpack.gs ===
// Canonical GS Standard Library: std/msgpack (ABI v1)
// MessagePack binary serialization core contracts (fixint/fixmap/fixarray/fixstr/nil/bool/uint/bin/str/array/map).
import "std/crypto_asn1_x509.gs"

/// [codec bin wire] std msgpack is pos fixint. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_msgpack_is_pos_fixint(b:int) -> int = std_asn1_der_len_is_short(b);
/// [codec bin wire] std msgpack is neg fixint. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_msgpack_is_neg_fixint(b:int) -> int = (b >= 224 && b <= 255) ? 1 : 0;
/// [codec bin wire] std msgpack is fixmap. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_msgpack_is_fixmap(b:int) -> int = (b >= 128 && b <= 143) ? 1 : 0;
/// [codec bin wire] std msgpack is fixarray. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_msgpack_is_fixarray(b:int) -> int = (b >= 144 && b <= 159) ? 1 : 0;
/// [codec bin wire] std msgpack is fixstr. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_msgpack_is_fixstr(b:int) -> int = (b >= 160 && b <= 191) ? 1 : 0;
/// [codec bin wire] std msgpack is never used. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_msgpack_is_never_used(b:int) -> int = (b == 193) ? 1 : 0;
// === end std/msgpack.gs ===

// === begin std/protobuf_wire.gs ===
import "std/codec_varint.gs"
// std/protobuf_wire.gs — Canonical Protocol Buffers Wire Tag & Varint Contract (Pure-GS)
// Validates field_num in [1..536870911] (excl reserved 19000..19999), wire_type in {0,1,2,5}, and varint len.

/// [codec bin wire] pb max field. Params: (none). Returns: int (negative/non-zero signals contract error).
fn pb_max_field() -> int = 536870911; // 2^29 - 1

/// [codec bin wire] pb valid wtype. Params: (wt). Returns: bool (negative/non-zero signals contract error).
fn pb_valid_wtype(wt: int) -> bool =
  wt == 0 || wt == 1 || wt == 2 || wt == 5;

/// [codec bin wire] pb validate tag. Params: (tag). Returns: int (negative/non-zero signals contract error).
fn pb_validate_tag(tag: int) -> int =
  tag <= 0 ? gs_hdr_err1() :
  (!pb_valid_wtype(tag & 7) ? gs_hdr_err2() :
  ((tag >> 3) < 1 || (tag >> 3) > pb_max_field() ? gs_hdr_err1() :
  ((tag >> 3) >= 19000 && (tag >> 3) <= 19999 ? gs_hdr_err3() : gs_hdr_ok())));

/// [codec bin wire] pb encode tag. Params: (field_num, wt). Returns: int (negative/non-zero signals contract error).
fn pb_encode_tag(field_num: int, wt: int) -> int =
  field_num < 1 || field_num > pb_max_field() ? gs_hdr_err1() :
  (!pb_valid_wtype(wt) ? gs_hdr_err2() : (field_num << 3) | wt);

/// [codec bin wire] pb fixed payload len. Params: (wt). Returns: int (negative/non-zero signals contract error).
fn pb_fixed_payload_len(wt: int) -> int =
  wt == 1 ? 8 : (wt == 5 ? 4 : gs_hdr_err4());

// Varint tag + byte-length form (merged from protobuf_varint_hdr.gs; preserves -1 wire/-2 field/-3 vlen codes).
/// [codec bin wire] pb varint validate. Params: (field_num, wire_type, vbytes). Returns: int (negative/non-zero signals contract error).
fn pb_varint_validate(field_num: int, wire_type: int, vbytes: int) -> int =
  !pb_valid_wtype(wire_type) ? -1 :
  ((field_num < 1 || field_num > pb_max_field() || (field_num >= 19000 && field_num <= 19999)) ? -2 :
  ((vbytes < 1 || vbytes > 10) ? -3 : gs_hdr_ok()));
// === end std/protobuf_wire.gs ===

// === begin std/quic_varint_pkt.gs ===
// std/quic_varint_pkt.gs — Canonical RFC 9000 QUIC VarInt, Long & Short Header Contract (Pure-GS)
// Validates 2-bit length prefix (1/2/4/8B), minimal encoding, DCID/SCID<=20 bytes, and 1-RTT short header.

/// [codec bin wire] quic min initial udp. Params: (none). Returns: int (negative/non-zero signals contract error).
fn quic_min_initial_udp() -> int = 1200;
/// [codec bin wire] quic varint len from top2. Params: (top2). Returns: int (negative/non-zero signals contract error).
fn quic_varint_len_from_top2(top2: int) -> int =
  top2 == 0 ? 1 : (top2 == 1 ? 2 : (top2 == 2 ? 4 : (top2 == 3 ? 8 : gs_hdr_err1())));

/// [codec bin wire] quic varint min bytes. Params: (val). Returns: int (negative/non-zero signals contract error).
fn quic_varint_min_bytes(val: int) -> int =
  val < 0 ? gs_hdr_err3() :
  (val <= 63 ? 1 : (val <= 16383 ? 2 : (val <= 1073741823 ? 4 : 8)));

/// [codec bin wire] quic validate long hdr. Params: (first_byte, dcid_len, scid_len, pkt_type, udp_len). Returns: int (negative/non-zero signals contract error).
fn quic_validate_long_hdr(first_byte: int, dcid_len: int, scid_len: int, pkt_type: int, udp_len: int) -> int =
  (first_byte & 192) != 192 ? gs_hdr_err4() :
  (dcid_len < 0 || dcid_len > gs_c_20() || scid_len < 0 || scid_len > gs_c_20() ? gs_hdr_err2() :
  (pkt_type == 0 && udp_len < quic_min_initial_udp() ? gs_hdr_err3() : 0));

// 1-RTT Short Header validator (merged from quic_short_hdr.gs; preserves -1 form/-2 fixed/-3 dcid/-4 pn/-5 len codes).
/// [codec bin wire] quic short validate. Params: (b0, dcid_len, avail). Returns: int (negative/non-zero signals contract error).
fn quic_short_validate(b0: int, dcid_len: int, avail: int) -> int =
  let pn_len = (b0 & 3) + 1 in
  ((b0 >> 7) & 1) != 0 ? -1 :
  (((b0 >> 6) & 1) != 1 ? -2 :
  ((dcid_len < 0 || dcid_len > gs_c_20()) ? -3 :
  ((pn_len < 1 || pn_len > 4) ? -4 :
  (avail < 1 + dcid_len + pn_len ? -5 : 0))));
// === end std/quic_varint_pkt.gs ===

/// Restored Wave 6 (29d335895): LZ4 minimum match length.
fn std_lz4_min_match() -> int = 4;
/// Restored Wave 6 (dfaee1897): compression out-of-memory status code.
fn std_compression_status_oom() -> int = 3;
/// Restored Wave 6 (dfaee1897): compression ok status code.
fn std_compression_status_ok() -> int = 1;

/// Restored Wave 9 PQC-safe std helper `grpc_hdr_len`.
fn grpc_hdr_len() -> int = 5;
