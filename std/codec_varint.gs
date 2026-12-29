// Consolidated pure-GS domain module: std/codec_varint.gs
// Members: std/netstring.gs, std/tlv_ber.gs, std/varint.gs, std/zigzag.gs, std/uuid.gs

// === begin std/netstring.gs ===
// Canonical GS Standard Library: std/netstring (ABI v1)
// djb Netstrings canonical <len>:<bytes>, framing contracts (zero heap, strict bounds).
// === end std/netstring.gs ===

// === begin std/tlv_ber.gs ===
// std/tlv_ber.gs — ITU-T X.690 BER/TLV length & tag validator contract (S1-native pure GS)
// Zero heap, rejects indefinite (0x80) & overlong length.

/// [codec varint] ber tag class. Params: (tag). Returns: int (negative/non-zero signals contract error).
fn ber_tag_class(tag: int) -> int = (tag >> 6) & 3;

/// [codec varint] ber tag constructed. Params: (tag). Returns: int (negative/non-zero signals contract error).
fn ber_tag_constructed(tag: int) -> int =
  ((tag & 32) != 0) ? 1 : 0;

/// [codec varint] ber len bytes ok. Params: (n). Returns: int (negative/non-zero signals contract error).
fn ber_len_bytes_ok(n: int) -> int =
  (n >= 1 && n <= 4) ? 1 : 0;
// === end std/tlv_ber.gs ===

// === begin std/varint.gs ===
// Canonical GS Standard Library: std/varint (ABI v1)
// Unsigned LEB128 + ZigZag signed varint encode/decode with strict overflow & non-canonical rejection.
import "std/bits.gs"

/// Legacy i32 encode-only expression; preserved for ABI compatibility, not a canonical negative-input mapping.
fn std_varint_zigzag_encode_i32(v:int) -> int = (v << 1) ^ (v >> 31);
/// [codec varint] std varint is cont. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_varint_is_cont(b:int) -> int = (b & 128) != 0 ? 1 : 0;
/// [codec varint] std varint payload7. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_varint_payload7(b:int) -> int = b & 127;
// === end std/varint.gs ===

// === begin std/zigzag.gs ===
// std/zigzag.gs — Signed integer ZigZag 32/64-bit codec (protobuf/varint)
// Legacy encode-only expressions preserved for ABI compatibility. Use v2 below for canonical signed mappings.


/// Legacy i32 encoder; for checked canonical bit patterns use std_zigzag_i32_encode_v2.
fn zigzag32_encode(n:int) -> int = std_varint_zigzag_encode_i32(n);

/// Legacy i64 encoder; for canonical bit patterns use std_zigzag_i64_encode_bits_v2.
fn zigzag64_encode(n:int) -> int = (n << 1) ^ (n >> 63);
// ABI v2: ZigZag maps each signed integer bijectively to a fixed-width
// unsigned bit pattern. Legacy encode-only helpers above are preserved;
// they relied on signed right-shift behavior and are not a wire contract for
// negative inputs. Select v2 explicitly; never reinterpret legacy bytes.
// All v2 i64 bit patterns use the GS signed int carrier (negative is data).

/// ZigZag ABI identifier; select version 2 for canonical signed wire mappings.
fn std_zigzag_abi_v2() -> int = 2;

/// i64 -> unsigned 64-bit ZigZag bit pattern in an int carrier; total, no error sentinel.
/// The sign branch makes the mapping independent of signed right shift.
fn std_zigzag_i64_encode_bits_v2(n:int) -> int =
  n<0 ? ((n<<1)^-1) : (n<<1);

/// Unsigned 64-bit ZigZag bit pattern -> i64; every int carrier value is valid.
/// Mask the shifted half for both logical and arithmetic right-shift backends.
fn std_zigzag_i64_decode_bits_v2(bits:int) -> int =
  let half=(bits>>1)&9223372036854775807 in
  (bits&1)==0 ? half : 0-half-1;

/// Checked i32 -> unsigned 32-bit pattern as nonnegative int; -1 if outside i32.
fn std_zigzag_i32_encode_v2(n:int) -> int =
  n<(-2147483648) || n>2147483647 ? -1 : std_zigzag_i64_encode_bits_v2(n);

/// Invalid i32 decode sentinel; outside every legitimate signed i32 result.
fn std_zigzag_i32_decode_invalid_v2() -> int = -2147483649;

/// Checked nonnegative u32 pattern -> i32; outside u32 return the invalid sentinel.
fn std_zigzag_i32_decode_v2(bits:int) -> int =
  bits<0 || bits>4294967295 ? std_zigzag_i32_decode_invalid_v2() : std_zigzag_i64_decode_bits_v2(bits);

// === end std/zigzag.gs ===

// === begin std/uuid.gs ===
// Canonical GS Standard Library: std/uuid (ABI v1)
// RFC 4122/9562 strict UUID parse, version/variant validation & canonical lowercase format.
import "std/codec_base.gs"

import "std/unicode_text.gs"
/// [codec varint] std uuid is dash pos. Params: (i). Returns: int (negative/non-zero signals contract error).
fn std_uuid_is_dash_pos(i:int) -> int = (i == 8 || i == 13 || i == 18 || i == 23) ? 1 : 0;
/// [codec varint] std uuid version valid. Params: (v). Returns: int (negative/non-zero signals contract error).
fn std_uuid_version_valid(v:int) -> int = (v >= 1 && v <= 8) ? 1 : 0;
/// [codec varint] std uuid variant rfc4122. Params: (b8). Returns: int (negative/non-zero signals contract error).
fn std_uuid_variant_rfc4122(b8:int) -> int = std_cc_is_cont_byte(b8);
// === end std/uuid.gs ===

/// [codec varint] Restored public zero-arg const getter (Wave 2, from 29d33589).
fn std_uuid_str_len() -> int = 36;
/// [codec varint] Restored public zero-arg const getter (Wave 2, from 4e6e0510).
fn std_varint_max_bytes_u64() -> int = 10;

/// Restored Wave 8 PQC-safe std helper `std_varint_err_ok`.
fn std_varint_err_ok() -> int = 0;
/// Restored Wave 8 PQC-safe std helper `std_varint_err_overflow`.
fn std_varint_err_overflow() -> int = 2;
/// Restored Wave 8 PQC-safe std helper `std_varint_err_truncated`.
fn std_varint_err_truncated() -> int = 1;

/// Restored Wave 10 helper `ber_max_len_bytes` verbatim from 4e6e0510e:std/tlv_ber.gs.
fn ber_max_len_bytes() -> int = 4;

/// Restored Wave 10 helper `ber_ok` verbatim from 4e6e0510e:std/tlv_ber.gs.
fn ber_ok() -> int = 0;

/// Restored Wave 10 PQC-safe std helper `zigzag_bijective_tag` (verbatim from dfaee1897 std/zigzag.gs).
fn zigzag_bijective_tag() -> int = 1;
