// Consolidated pure-GS domain module: std/codec_varint.gs
// Members: std/netstring.gs, std/tlv_ber.gs, std/varint.gs, std/zigzag.gs, std/uuid.gs

// === begin std/netstring.gs ===
// Canonical GS Standard Library: std/netstring (ABI v1)
// djb Netstrings canonical <len>:<bytes>, framing contracts (zero heap, strict bounds).
import std/math
// === end std/netstring.gs ===

// === begin std/tlv_ber.gs ===
// std/tlv_ber.gs — ITU-T X.690 BER/TLV length & tag validator contract (S1-native pure GS)
// Zero heap, rejects indefinite (0x80) & overlong length.

fn ber_tag_class(tag: int) -> int = (tag >> 6) & 3;

fn ber_tag_constructed(tag: int) -> int =
  ((tag & 32) != 0) ? 1 : 0;

fn ber_len_bytes_ok(n: int) -> int =
  (n >= 1 && n <= 4) ? 1 : 0;
// === end std/tlv_ber.gs ===

// === begin std/varint.gs ===
// Canonical GS Standard Library: std/varint (ABI v1)
// Unsigned LEB128 + ZigZag signed varint encode/decode with strict overflow & non-canonical rejection.
import std/hdr_status
import std/bits

fn std_varint_zigzag_encode_i32(v:int) -> int = (v << 1) ^ (v >> 31);
fn std_varint_is_cont(b:int) -> int = (b & 128) != 0 ? 1 : 0;
fn std_varint_payload7(b:int) -> int = b & 127;
// === end std/varint.gs ===

// === begin std/zigzag.gs ===
// std/zigzag.gs — Signed integer ZigZag 32/64-bit codec (protobuf/varint)
// Pure GS module contract: reuses std/varint, zero heap, branchless bijection.

import std/math
import std/varint

fn zigzag32_encode(n:int) -> int = std_varint_zigzag_encode_i32(n);

fn zigzag64_encode(n:int) -> int = (n << 1) ^ (n >> 63);
// === end std/zigzag.gs ===

// === begin std/uuid.gs ===
// Canonical GS Standard Library: std/uuid (ABI v1)
// RFC 4122/9562 strict UUID parse, version/variant validation & canonical lowercase format.
import std/hdr_status
import std/hex

import std/char-class
fn std_uuid_is_dash_pos(i:int) -> int = (i == 8 || i == 13 || i == 18 || i == 23) ? 1 : 0;
fn std_uuid_version_valid(v:int) -> int = (v >= 1 && v <= 8) ? 1 : 0;
fn std_uuid_variant_rfc4122(b8:int) -> int = std_cc_is_cont_byte(b8);
// === end std/uuid.gs ===
