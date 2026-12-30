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

// Canonical bounded ULEB128, full unsigned 64-bit carrier.
// Every GS int is a valid bit pattern; negative carrier values denote u64
// values 2^63..2^64-1. Width is 1..10, never an error sentinel.
// Errors: -1 truncated; -2 tenth-byte overflow (terminal or continuation);
// -3 redundant terminal zero; -4 invalid geometry/capacity; -5 exact trailing.
// Input must be mapped for its declared readable extent, output for its
// writable extent. Probe is bounded to ten bytes; successful decode
// consumes only the first value and commits one carrier word after validation.

/// Maximum canonical width across all u64 bit patterns.
fn std_uleb128_u64_bits_max_bytes()->int = 10;

/// Return exact width 1..10 for every signed int carrier.
fn std_uleb128_u64_bits_len(bits:int)->int =
  bits<0 ? 10 : bits<128 ? 1 : bits<16384 ? 2 :
  bits<2097152 ? 3 : bits<268435456 ? 4 : bits<34359738368 ? 5 :
  bits<4398046511104 ? 6 : bits<562949953421312 ? 7 :
  bits<72057594037927936 ? 8 : 9;

/// Return exact canonical octet, or -1 for any index outside the encoded width.
fn std_uleb128_u64_bits_byte(bits:int,i:int)->int =
  let n=std_uleb128_u64_bits_len(bits) in
  i<0 || i>=n ? -1 :
  i==9 ? 1 : ((bits>>(7*i))&127)+(i+1<n ? 128 : 0);

/// Write a validated lane into the caller's bounded output buffer.
effect(mmap) fn uleb64_bits_write_step(p:int,i:int,bits:int)->int =
  let w=buf_set_byte(p,i,std_uleb128_u64_bits_byte(bits,i)) in p+(w&0);

/// Encode all carrier patterns; no output writes on null/capacity rejection.
effect(mmap) fn std_uleb128_u64_bits_encode(p:int,cap:int,bits:int)->int =
  let n=std_uleb128_u64_bits_len(bits) in
  p==0 || cap<n ? -4 : n+(iterate(uleb64_bits_write_step,n,p,bits)&0);

/// Parse structural grammar without reading any bytes after terminal/error.
effect(mmap) fn uleb64_bits_probe(state:int,i:int,p:int)->int =
  state!=0 ? state :
  let b=buf_byte(p,i)&255 in
  i==9 && b>1 ? -2 :
  std_varint_is_cont(b)==0 && i>0 && std_varint_payload7(b)==0 ? -3 :
  std_varint_is_cont(b)==0 ? i+1 : 0;

/// Validate one canonical prefix with bounded reads; return width or negative status.
effect(mmap) fn std_uleb128_u64_bits_prefix_len(p:int,n:int)->int =
  n<0 || (n>0 && p==0) ? -4 :
  let count=n<10 ? n : 10 in
  let state=count==0 ? 0 : iterate(uleb64_bits_probe,count,0,p) in
  state==0 ? -1 : state;

/// Collect a validated lane into a carrier without signed arithmetic overflow.
effect(mmap) fn uleb64_bits_value_step(bits:int,i:int,p:int)->int =
  bits|(std_varint_payload7(buf_byte(p,i)&255)<<(7*i));

/// Commit a fully validated value; all reads precede the single output-word write.
effect(mmap) fn uleb64_bits_commit(p:int,width:int,out:int)->int =
  let bits=iterate(uleb64_bits_value_step,width,0,p) in
  let w=buf_set_u64(out,0,bits) in width+(w&0);

/// Prefix decode accepts following bytes; output remains unchanged on every error.
effect(mmap) fn std_uleb128_u64_bits_decode_prefix(p:int,n:int,out:int)->int =
  out==0 ? -4 :
  let width=std_uleb128_u64_bits_prefix_len(p,n) in
  width<0 ? width : uleb64_bits_commit(p,width,out);

/// Exact decode rejects trailing bytes before publishing the caller-owned carrier.
effect(mmap) fn std_uleb128_u64_bits_decode_exact(p:int,n:int,out:int)->int =
  out==0 ? -4 :
  let width=std_uleb128_u64_bits_prefix_len(p,n) in
  width<0 ? width : width!=n ? -5 : uleb64_bits_commit(p,width,out);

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

// Versioned canonical signed varint wire: ZigZag v2 + bounded ULEB128.
// i64 accepts all signed int values and exactly 1..10 encoded bytes.
// i32 accepts [-2^31,2^31-1], exactly 1..5 bytes, fifth terminal payload 1..15.
// Status is encoded/consumed length or: -1 truncated, -2 width overflow,
// -3 nonminimal terminal zero, -4 invalid argument/capacity, -5 exact trailing.
// Output is one signed int word, never a status-valued result.
// Every rejecting operation leaves caller output unchanged.

/// Signed varint wire ABI identifier; legacy ZigZag expressions are not this wire.
fn std_svarint_abi_v2()->int = 2;

/// Maximum canonical signed i32 wire width.
fn std_svarint_i32_v2_max_bytes()->int = 5;

/// Maximum canonical signed i64 wire width.
fn std_svarint_i64_v2_max_bytes()->int = 10;

/// Canonical i32 wire width; zero for a value outside signed i32.
fn std_svarint_i32_v2_len(n:int)->int =
  let u=std_zigzag_i32_encode_v2(n) in
  u<0 ? 0 : std_uleb128_u64_bits_len(u);

/// Canonical i64 wire width for every signed int.
fn std_svarint_i64_v2_len(n:int)->int =
  std_uleb128_u64_bits_len(std_zigzag_i64_encode_bits_v2(n));

/// Checked signed i32 canonical octet, or -1 on invalid value/index.
fn std_svarint_i32_v2_byte(n:int,i:int)->int =
  let u=std_zigzag_i32_encode_v2(n) in
  u<0 ? -1 : std_uleb128_u64_bits_byte(u,i);

/// Signed i64 canonical octet, or -1 on invalid index.
fn std_svarint_i64_v2_byte(n:int,i:int)->int =
  std_uleb128_u64_bits_byte(std_zigzag_i64_encode_bits_v2(n),i);

/// Checked i32 encoder: validate value before capacity or any output mutation.
effect(mmap) fn std_svarint_i32_v2_encode(p:int,cap:int,n:int)->int =
  let u=std_zigzag_i32_encode_v2(n) in
  u<0 ? -4 : std_uleb128_u64_bits_encode(p,cap,u);

/// Total i64 encoder, retaining the high-bit carrier rather than rejecting it.
effect(mmap) fn std_svarint_i64_v2_encode(p:int,cap:int,n:int)->int =
  std_uleb128_u64_bits_encode(p,cap,std_zigzag_i64_encode_bits_v2(n));

/// i32 structural prefix: no read beyond lane five; fifth continuation is overflow,
/// not truncation, and terminal payload >15 cannot fit the unsigned 32-bit map.
effect(mmap) fn std_svarint_i32_v2_prefix_len(p:int,n:int)->int =
  let bound=n<5 ? n : 5 in
  let width=std_uleb128_u64_bits_prefix_len(p,bound) in
  width==-1 && n>=5 ? -2 :
  width==5 && (buf_byte(p,4)&255)>15 ? -2 : width;

/// i64 structural prefix: inherit the canonical complete u64 carrier grammar.
effect(mmap) fn std_svarint_i64_v2_prefix_len(p:int,n:int)->int =
  std_uleb128_u64_bits_prefix_len(p,n);

/// Convert a validated unsigned carrier into its signed integer and commit once.
/// The i32 prefix contract restricts this same mapping to exactly the i32 range.
effect(mmap) fn svarint_v2_commit(p:int,width:int,out:int)->int =
  let u=iterate(uleb64_bits_value_step,width,0,p) in
  let n=std_zigzag_i64_decode_bits_v2(u) in
  let w=buf_set_u64(out,0,n) in width+(w&0);

/// Decode one signed i32 prefix; range/grammar errors never publish a value.
effect(mmap) fn std_svarint_i32_v2_decode_prefix(p:int,n:int,out:int)->int =
  out==0 ? -4 :
  let width=std_svarint_i32_v2_prefix_len(p,n) in
  width<0 ? width : svarint_v2_commit(p,width,out);

/// Decode one exact signed i32 value; reject trailing bytes before publication.
effect(mmap) fn std_svarint_i32_v2_decode_exact(p:int,n:int,out:int)->int =
  out==0 ? -4 :
  let width=std_svarint_i32_v2_prefix_len(p,n) in
  width<0 ? width : width!=n ? -5 : svarint_v2_commit(p,width,out);

/// Decode one signed i64 prefix; every canonical unsigned carrier has a signed inverse.
effect(mmap) fn std_svarint_i64_v2_decode_prefix(p:int,n:int,out:int)->int =
  out==0 ? -4 :
  let width=std_svarint_i64_v2_prefix_len(p,n) in
  width<0 ? width : svarint_v2_commit(p,width,out);

/// Decode one exact signed i64 value; reject trailing bytes before publication.
effect(mmap) fn std_svarint_i64_v2_decode_exact(p:int,n:int,out:int)->int =
  out==0 ? -4 :
  let width=std_svarint_i64_v2_prefix_len(p,n) in
  width<0 ? width : width!=n ? -5 : svarint_v2_commit(p,width,out);

/// Restored Wave 10 helper `ber_max_len_bytes` verbatim from 4e6e0510e:std/tlv_ber.gs.
fn ber_max_len_bytes() -> int = 4;

/// Restored Wave 10 helper `ber_ok` verbatim from 4e6e0510e:std/tlv_ber.gs.
fn ber_ok() -> int = 0;

/// Restored Wave 10 PQC-safe std helper `zigzag_bijective_tag` (verbatim from dfaee1897 std/zigzag.gs).
fn zigzag_bijective_tag() -> int = 1;

// Canonical bounded ULEB128 for nonnegative signed i64 (u63) values.
// Domain 0..9223372036854775807, maximum 9 bytes. This intentionally does
// not reinterpret signed bit patterns as unsigned u64; legacy u64/zigzag
// contracts and 10-byte maximum remain unchanged.
// Encoder/decoders write caller output only after full argument, capacity,
// structural and canonicality validation. Borrowed input remains immutable
// through the operation; output result is a single signed i64 word.
// Errors: -1 truncated input, -2 9th-byte continuation/overflow,
// -3 nonminimal terminal zero, -4 invalid arguments/capacity,
// -5 trailing bytes in exact decoder. Prefix decoder accepts trailing bytes
// and returns the number consumed by the first canonical value.

/// Maximum canonical width of a nonnegative signed-i64 ULEB128 value.
fn std_uleb128_u63_max_bytes()->int = 9;

/// Exact positional factor for lanes zero through eight; internal known index.
fn uleb63_factor(i:int)->int =
  i==0 ? 1 : i==1 ? 128 : i==2 ? 16384 : i==3 ? 2097152 :
  i==4 ? 268435456 : i==5 ? 34359738368 : i==6 ? 4398046511104 :
  i==7 ? 562949953421312 : 72057594037927936;

/// Return canonical width 1..9, or zero for every negative i64.
fn std_uleb128_u63_len(v:int)->int =
  v<0 ? 0 : v<128 ? 1 : v<16384 ? 2 : v<2097152 ? 3 :
  v<268435456 ? 4 : v<34359738368 ? 5 : v<4398046511104 ? 6 :
  v<562949953421312 ? 7 : v<72057594037927936 ? 8 : 9;

/// Return canonical encoded byte at index or -1 for invalid value/index.
fn std_uleb128_u63_byte(v:int,i:int)->int =
  let n=std_uleb128_u63_len(v) in
  i<0 || i>=n ? -1 : (v/uleb63_factor(i))%128+(i+1<n ? 128 : 0);

/// Emit one already-validated canonical lane.
effect(mmap) fn uleb63_write_step(p:int,i:int,v:int)->int =
  let w=buf_set_byte(p,i,std_uleb128_u63_byte(v,i)) in p+(w&0);

/// Encode a value atomically with respect to argument/capacity rejection.
effect(mmap) fn std_uleb128_u63_encode(p:int,cap:int,v:int)->int =
  let n=std_uleb128_u63_len(v) in
  p==0 || cap<0 || n==0 || cap<n ? -4 :
  n+(iterate(uleb63_write_step,n,p,v)&0);

/// Inspect one lane without accumulating a value; stop observing after terminal/error.
effect(mmap) fn uleb63_probe(state:int,i:int,p:int)->int =
  state!=0 ? state :
  let b=buf_byte(p,i)&255 in let cont=std_varint_is_cont(b) in
  i==8 && cont==1 ? -2 :
  cont==0 && i>0 && std_varint_payload7(b)==0 ? -3 :
  cont==0 ? i+1 : 0;

/// Validate canonical first-value structure using at most nine readable input bytes.
effect(mmap) fn std_uleb128_u63_prefix_len(p:int,n:int)->int =
  n<0 || (n>0 && p==0) ? -4 :
  let count=n<9 ? n : 9 in
  let state=count==0 ? 0 : iterate(uleb63_probe,count,0,p) in
  state==0 ? -1 : state;

/// Accumulate one validated lane; all nine lanes together fit signed positive i64.
effect(mmap) fn uleb63_value_step(acc:int,i:int,p:int)->int =
  acc+std_varint_payload7(buf_byte(p,i)&255)*uleb63_factor(i);

/// Decode validated canonical value into one output word, returning its consumed width.
effect(mmap) fn uleb63_commit(p:int,width:int,out:int)->int =
  let v=iterate(uleb63_value_step,width,0,p) in
  let w=buf_set_u64(out,0,v) in width+(w&0);

/// Prefix decode: trailing bytes remain unread by the first-value grammar.
effect(mmap) fn std_uleb128_u63_decode_prefix(p:int,n:int,out:int)->int =
  out==0 ? -4 :
  let width=std_uleb128_u63_prefix_len(p,n) in
  width<0 ? width : uleb63_commit(p,width,out);

/// Exact decode: reject trailing bytes before publishing the single value.
effect(mmap) fn std_uleb128_u63_decode_exact(p:int,n:int,out:int)->int =
  out==0 ? -4 :
  let width=std_uleb128_u63_prefix_len(p,n) in
  width<0 ? width : width!=n ? -5 : uleb63_commit(p,width,out);

// Incremental canonical varint cursor, caller-owned 48-byte state.
// Mode 0=u63, 1=u64 bit carrier, 2=signed i32 v2, 3=signed i64 v2.
// Status 0=need more; 1..10=completed width; -1=EOF truncation;
// -2=width overflow; -3=nonminimal terminal zero; -4=invalid API geometry.
// feed returns bytes accepted from this chunk (including a valid terminal,
// excluding the first impossible octet), or -4 for invalid API geometry.
// Query status to distinguish a zero-byte retry, completion, or sticky error.
// No trailing bytes are read; each inspected octet is read once. The sink is
// one word, published only after canonical terminal, or explicit copy_value.
// Caller supplies initialized writable context and readable chunk / writable
// sink extents. Context, chunk and sink must be disjoint. No hidden heap.

/// Exact caller-owned storage size in bytes.
fn std_varint_cursor_bytes()->int = 48;

/// Select nonnegative signed-i64 ULEB mode.
fn std_varint_cursor_mode_u63()->int = 0;

/// Select complete unsigned-u64 bit carrier ULEB mode.
fn std_varint_cursor_mode_u64_bits()->int = 1;

/// Select canonical signed i32 ZigZag v2 wire mode.
fn std_varint_cursor_mode_i32_v2()->int = 2;

/// Select canonical signed i64 ZigZag v2 wire mode.
fn std_varint_cursor_mode_i64_v2()->int = 3;

/// Reuse bounded one-shot width contracts; return zero for an unknown mode.
fn varint_cursor_limit(mode:int)->int =
  mode==0 ? std_uleb128_u63_max_bytes() :
  mode==1 ? std_uleb128_u64_bits_max_bytes() :
  mode==2 ? std_svarint_i32_v2_max_bytes() :
  mode==3 ? std_svarint_i64_v2_max_bytes() : 0;

/// Internal state write with explicit effect order in the caller-owned record.
effect(mmap) fn varint_cursor_put(c:int,off:int,v:int)->int =
  let w=buf_set_u64(c,off,v) in c+(w&0);

/// Initialize/reset mode and absolute origin; reject insufficient storage or offset overflow.
/// Absolute next offset remains representable after every accepted terminal.
effect(mmap) fn std_varint_cursor_init(c:int,capacity:int,mode:int,base:int)->int =
  let limit=varint_cursor_limit(mode) in
  c==0 || capacity<48 || limit==0 || base<0 || base>9223372036854775807-limit ? -4 :
  let a=varint_cursor_put(c,0,mode) in let b=varint_cursor_put(a,8,0) in
  let d=varint_cursor_put(b,16,base) in let e=varint_cursor_put(d,24,0) in
  let f=varint_cursor_put(e,32,0) in varint_cursor_put(f,40,-1)&0;

/// Sticky grammar/lifecycle status, separate from signed or unsigned carrier data.
effect(mmap) fn std_varint_cursor_status(c:int)->int =
  c==0 ? -4 : buf_u64(c,8);

/// Number of valid accepted bytes from the value start, including a valid terminal.
effect(mmap) fn std_varint_cursor_consumed(c:int)->int =
  c==0 ? -4 : buf_u64(c,24);

/// Absolute offset of the next unaccepted byte (or end of a completed prefix).
effect(mmap) fn std_varint_cursor_next_offset(c:int)->int =
  c==0 ? -4 : buf_u64(c,16)+buf_u64(c,24);

/// Earliest impossible absolute byte, or next expected byte at EOF; -1 before error.
effect(mmap) fn std_varint_cursor_error_offset(c:int)->int =
  c==0 ? -4 : buf_u64(c,40);

/// Last admissible octet under each one-shot lane contract.
fn varint_cursor_last_octet(mode:int)->int =
  mode==0 ? 127 : mode==2 ? 15 : 1;

/// Canonical one-octet transition; positive width terminal, zero continuation, negative reject.
fn varint_cursor_transition(mode:int,index:int,b:int)->int =
  index+1==varint_cursor_limit(mode) && b>varint_cursor_last_octet(mode) ? -2 :
  std_varint_is_cont(b)==0 && index>0 && std_varint_payload7(b)==0 ? -3 :
  std_varint_is_cont(b)==0 ? index+1 : 0;

/// Commit sticky earliest error without accepting the offending byte or publishing output.
effect(mmap) fn varint_cursor_fail(c:int,status:int)->int =
  let a=varint_cursor_put(c,40,std_varint_cursor_next_offset(c)) in
  varint_cursor_put(a,8,status);

/// Convert retained carrier to its mode's exact output convention.
fn varint_cursor_result(mode:int,bits:int)->int =
  mode>=2 ? std_zigzag_i64_decode_bits_v2(bits) : bits;

/// Accept a valid octet once, update opaque state, and publish only a terminal result.
effect(mmap) fn varint_cursor_accept(c:int,out:int,b:int,status:int)->int =
  let index=buf_u64(c,24) in let mode=buf_u64(c,0) in
  let bits=buf_u64(c,32)|(std_varint_payload7(b)<<(7*index)) in
  let a=varint_cursor_put(c,32,bits) in let d=varint_cursor_put(a,24,index+1) in
  status==0 ? d :
  let w=buf_set_u64(out,0,varint_cursor_result(mode,bits)) in
  varint_cursor_put(d+(w&0),8,status);

/// One bounded step reads exactly one input octet while the cursor is active.
effect(mmap) fn varint_cursor_step(accepted:int,i:int,c:int,p:int,out:int)->int =
  buf_u64(c,8)!=0 ? accepted :
  let mode=buf_u64(c,0) in let index=buf_u64(c,24) in
  let b=buf_byte(p,i)&255 in let status=varint_cursor_transition(mode,index,b) in
  status<0 ? accepted+(varint_cursor_fail(c,status)&0) :
  accepted+1+(varint_cursor_accept(c,out,b,status)&0);

/// Feed an arbitrary chunk; sticky completion/error consumes nothing on later calls.
/// Runtime is bounded by remaining canonical lanes, not the declared chunk length.
effect(mmap) fn std_varint_cursor_feed(c:int,p:int,n:int,out:int)->int =
  c==0 || out==0 || n<0 || (n>0 && p==0) ? -4 :
  buf_u64(c,8)!=0 || n==0 ? 0 :
  let remain=varint_cursor_limit(buf_u64(c,0))-buf_u64(c,24) in
  let count=n<remain ? n : remain in
  iterate(varint_cursor_step,count,0,c,p,out);

/// Finish at physical EOF: incomplete prefix becomes sticky truncation at next offset.
effect(mmap) fn std_varint_cursor_finish(c:int)->int =
  c==0 ? -4 :
  let status=buf_u64(c,8) in status!=0 ? status :
  -1+(varint_cursor_fail(c,-1)&0);

/// Explicitly retrieve a completed value into a new sink; inactive/error never publishes.
effect(mmap) fn std_varint_cursor_copy_value(c:int,out:int)->int =
  c==0 || out==0 ? -4 :
  let status=buf_u64(c,8) in status<=0 ? status :
  let w=buf_set_u64(out,0,varint_cursor_result(buf_u64(c,0),buf_u64(c,32))) in
  status+(w&0);

// Ordered mixed-mode varint sequence prefix, caller-owned 112-byte context.
// Immutable schema is one mode octet per expected output (cursor mode 0..3).
// Status: 0 active, 1 all values complete, -1 EOF truncation, -2 overflow,
// -3 nonminimal wire. Invalid API geometry returns -4 without state changes.
// feed returns accepted input bytes and last_written reports committed words
// from that call. Each output is a full signed/u64-carrier 8-byte word.
// Output capacity is in words. With zero slots, no input (even a partial
// current value) is inspected or accepted. If active and accepted < n,
// remaining input is backpressured; retry identical suffix with more slots.
// Valid terminal values commit individually; a later malformed value never
// rolls them back or publishes a partial result. Trailing input after the
// final expected value is unconsumed. Schema, context, input and output
// extents must be mapped, disjoint, and schema immutable until reset.

/// Exact caller-owned sequence context size, including the one-value cursor.
fn std_varint_sequence_bytes()->int = 112;

/// Validate a mode schema and sum its worst-case widths without signed overflow.
effect(mmap) fn varseq_schema_step(sum:int,i:int,modes:int)->int =
  sum<0 ? sum :
  let mode=buf_byte(modes,i)&255 in let limit=varint_cursor_limit(mode) in
  limit==0 || sum>9223372036854775807-limit ? -1 : sum+limit;

/// Initialize the sequence only after the full immutable schema is validated.
effect(mmap) fn std_varint_sequence_init(c:int,cap:int,modes:int,count:int,base:int)->int =
  c==0 || cap<112 || count<0 || base<0 || (count>0 && modes==0) ? -4 :
  let sum=count==0 ? 0 : iterate(varseq_schema_step,count,0,modes) in
  sum<0 || base>9223372036854775807-sum ? -4 :
  let a=varint_cursor_put(c,0,modes) in let b=varint_cursor_put(a,8,count) in
  let d=varint_cursor_put(b,16,0) in let e=varint_cursor_put(d,24,count==0 ? 1 : 0) in
  let f=varint_cursor_put(e,32,0) in let g=varint_cursor_put(f,40,base) in
  let h=varint_cursor_put(g,48,base) in let j=varint_cursor_put(h,56,-1) in
  count==0 ? std_varint_cursor_init(j+64,48,0,0) :
  std_varint_cursor_init(j+64,48,buf_byte(modes,0)&255,base);

/// Sticky sequence lifecycle status: active, complete, or first wire/EOF error.
effect(mmap) fn std_varint_sequence_status(c:int)->int = c==0 ? -4 : buf_u64(c,24);

/// Total fully committed values; also index of current/failed value.
effect(mmap) fn std_varint_sequence_completed(c:int)->int = c==0 ? -4 : buf_u64(c,16);

/// Number of output words published during the most recent valid feed call.
effect(mmap) fn std_varint_sequence_last_written(c:int)->int = c==0 ? -4 : buf_u64(c,32);

/// Total accepted wire bytes since sequence initialization.
effect(mmap) fn std_varint_sequence_consumed(c:int)->int =
  c==0 ? -4 : buf_u64(c,48)-buf_u64(c,40);

/// Absolute offset of next unaccepted input byte.
effect(mmap) fn std_varint_sequence_next_offset(c:int)->int = c==0 ? -4 : buf_u64(c,48);

/// Absolute earliest wire/EOF error offset, or -1 before an error.
effect(mmap) fn std_varint_sequence_error_offset(c:int)->int = c==0 ? -4 : buf_u64(c,56);

/// Transfer the embedded cursor's sticky earliest error to the sequence.
effect(mmap) fn varseq_fail(c:int,status:int)->int =
  let a=varint_cursor_put(c,56,std_varint_cursor_error_offset(c+64)) in
  varint_cursor_put(a,24,status);

/// Complete a value and initialize the next immutable mode at the exact next offset.
effect(mmap) fn varseq_advance(c:int)->int =
  let done=buf_u64(c,16)+1 in let written=buf_u64(c,32)+1 in
  let a=varint_cursor_put(c,16,done) in let b=varint_cursor_put(a,32,written) in
  done==buf_u64(b,8) ? varint_cursor_put(b,24,1) :
  let mode=buf_byte(buf_u64(b,0),done)&255 in
  let rc=std_varint_cursor_init(b+64,48,mode,buf_u64(b,48)) in b+(rc&0);

/// Each iteration reserves one output slot and feeds only the current unconsumed suffix.
/// The embedded cursor reads each inspected octet once and performs atomic word publication.
effect(mmap) fn varseq_step(used:int,i:int,args:int)->int =
  let c=buf_u64(args,0) in let p=buf_u64(args,8) in
  let n=buf_u64(args,16) in let out=buf_u64(args,24) in
  buf_u64(c,24)!=0 || used>=n ? used :
  let slot=buf_u64(c,32) in
  let got=std_varint_cursor_feed(c+64,p+used,n-used,out+slot*8) in
  let inner=c+64+(got&0) in let status=std_varint_cursor_status(inner) in
  let a=varint_cursor_put(c,48,std_varint_cursor_next_offset(inner)) in
  status<0 ? used+got+(varseq_fail(a,status)&0) :
  status>0 ? used+got+(varseq_advance(a)&0) : used+got;

/// Feed bounded chunks with exact output-word backpressure and no trailing inspection.
/// Attempts are bounded by available input bytes, output slots, and remaining values.
effect(mmap) fn std_varint_sequence_feed(c:int,p:int,n:int,out:int,capacity:int)->int =
  c==0 || n<0 || capacity<0 || capacity>1152921504606846975 ||
    (n>0 && p==0) || (capacity>0 && out==0) ? -4 :
  let a=varint_cursor_put(c,32,0) in
  buf_u64(a,24)!=0 || n==0 || capacity==0 ? 0 :
  let remain=buf_u64(a,8)-buf_u64(a,16) in
  let slots=capacity<remain ? capacity : remain in let attempts=slots<n ? slots : n in
  let args=syscall6(9,0,4096,3,34,-1,0) in
  let w0=varint_cursor_put(args,0,a) in let w1=varint_cursor_put(w0,8,p) in
  let w2=varint_cursor_put(w1,16,n) in let w3=varint_cursor_put(w2,24,out) in
  let res=iterate(varseq_step,attempts,0,w3) in
  let un=syscall2(11,args,4096) in res+(un&0);

/// Finish at EOF: if any schema value is missing or incomplete, fail at its next offset.
/// Previously committed outputs remain visible; repeated finish is idempotent.
effect(mmap) fn std_varint_sequence_finish(c:int)->int =
  c==0 ? -4 :
  let status=buf_u64(c,24) in status!=0 ? status :
  let rc=std_varint_cursor_finish(c+64) in rc+(varseq_fail(c,rc)&0);

// Ordered mixed-mode varint sequence encoder, caller-owned 72-byte context.
// Schema is the same immutable mode-octet array as sequence decode (0..3).
// Feed takes caller-owned 8-byte value words and an output byte capacity.
// Returns accepted input words, last_written gives published wire bytes.
// Every value is encoded whole or not at all; earlier committed values remain
// visible. Zero capacity performs no value inspection. If a valid next value
// is too wide for remaining capacity, required_bytes reports its full width;
// retry the same unaccepted value suffix with fresh output capacity.
// Status 0 active, 1 complete, -1 missing value at finish, -6 typed value
// outside its mode domain. Invalid API geometry -4 never mutates state/sink.
// Error offset is absolute next output position; completed is failed index.
// Schema/context/value/output mapped extents must be disjoint; schema immutable.

/// Exact caller-owned sequence encoder storage.
fn std_varint_sequence_encode_bytes()->int = 72;

/// Return canonical width of one value under mode; zero on invalid mode/range.
fn std_varint_sequence_encode_value_len(mode:int,v:int)->int =
  mode==0 ? std_uleb128_u63_len(v) :
  mode==1 ? std_uleb128_u64_bits_len(v) :
  mode==2 ? std_svarint_i32_v2_len(v) :
  mode==3 ? std_svarint_i64_v2_len(v) : 0;

/// Initialize only after the entire schema and cumulative absolute-width bound validate.
effect(mmap) fn std_varint_sequence_encode_init(c:int,cap:int,modes:int,count:int,base:int)->int =
  c==0 || cap<72 || count<0 || base<0 || (count>0 && modes==0) ? -4 :
  let sum=count==0 ? 0 : iterate(varseq_schema_step,count,0,modes) in
  sum<0 || base>9223372036854775807-sum ? -4 :
  let a=varint_cursor_put(c,0,modes) in let b=varint_cursor_put(a,8,count) in
  let d=varint_cursor_put(b,16,0) in let e=varint_cursor_put(d,24,count==0 ? 1 : 0) in
  let f=varint_cursor_put(e,32,0) in let g=varint_cursor_put(f,40,base) in
  let h=varint_cursor_put(g,48,base) in let j=varint_cursor_put(h,56,-1) in
  varint_cursor_put(j,64,0)&0;

/// Sticky encoding lifecycle status.
effect(mmap) fn std_varint_sequence_encode_status(c:int)->int = c==0 ? -4 : buf_u64(c,24);

/// Total accepted input value words; index of next or failed value.
effect(mmap) fn std_varint_sequence_encode_completed(c:int)->int = c==0 ? -4 : buf_u64(c,16);

/// Number of output bytes emitted on most recent valid feed.
effect(mmap) fn std_varint_sequence_encode_last_written(c:int)->int = c==0 ? -4 : buf_u64(c,32);

/// Total canonical bytes published since initialization.
effect(mmap) fn std_varint_sequence_encode_written(c:int)->int =
  c==0 ? -4 : buf_u64(c,48)-buf_u64(c,40);

/// Absolute next output byte.
effect(mmap) fn std_varint_sequence_encode_next_offset(c:int)->int = c==0 ? -4 : buf_u64(c,48);

/// First range/missing-value error's absolute output position; -1 before error.
effect(mmap) fn std_varint_sequence_encode_error_offset(c:int)->int = c==0 ? -4 : buf_u64(c,56);

/// Full canonical width of the first inspected value blocked by short capacity.
/// Zero if none inspected (including zero capacity, exact exhaustion and completion).
effect(mmap) fn std_varint_sequence_encode_required_bytes(c:int)->int = c==0 ? -4 : buf_u64(c,64);

/// Encode a validated value using its canonical one-shot typed codec.
effect(mmap) fn varseq_enc_emit(mode:int,p:int,cap:int,v:int)->int =
  mode==0 ? std_uleb128_u63_encode(p,cap,v) :
  mode==1 ? std_uleb128_u64_bits_encode(p,cap,v) :
  mode==2 ? std_svarint_i32_v2_encode(p,cap,v) : std_svarint_i64_v2_encode(p,cap,v);

/// Persist first error without modifying previously published output.
effect(mmap) fn varseq_enc_fail(c:int,status:int)->int =
  let a=varint_cursor_put(c,56,buf_u64(c,48)) in varint_cursor_put(a,24,status);

/// Commit counters only after an entire value's canonical output has been written.
effect(mmap) fn varseq_enc_advance(c:int,width:int)->int =
  let done=buf_u64(c,16)+1 in let written=buf_u64(c,32)+width in
  let a=varint_cursor_put(c,16,done) in let b=varint_cursor_put(a,32,written) in
  let d=varint_cursor_put(b,48,buf_u64(b,48)+width) in
  done==buf_u64(d,8) ? varint_cursor_put(d,24,1) : d;

/// Inspect only when positive capacity remains; never accept a partial or invalid value.
effect(mmap) fn varseq_enc_step(accepted:int,i:int,args:int)->int =
  let c=buf_u64(args,0) in let values=buf_u64(args,8) in
  let out=buf_u64(args,16) in let cap=buf_u64(args,24) in
  buf_u64(c,24)!=0 || buf_u64(c,64)!=0 || buf_u64(c,32)>=cap ? accepted :
  let written=buf_u64(c,32) in let index=buf_u64(c,16) in
  let mode=buf_byte(buf_u64(c,0),index)&255 in let v=buf_u64(values,accepted*8) in
  let width=std_varint_sequence_encode_value_len(mode,v) in
  width==0 ? accepted+(varseq_enc_fail(c,-6)&0) :
  width>cap-written ? accepted+(varint_cursor_put(c,64,width)&0) :
  let got=varseq_enc_emit(mode,out+written,width,v) in
  accepted+1+(varseq_enc_advance(c+(got&0),got)&0);

/// Encode a bounded input batch into byte-capacity output, one whole value at a time.
/// Valid feed resets last_written and required_bytes; invalid geometry does not.
effect(mmap) fn std_varint_sequence_encode_feed(c:int,values:int,count:int,out:int,capacity:int)->int =
  c==0 || count<0 || count>1152921504606846975 || capacity<0 ||
    (count>0 && values==0) || (capacity>0 && out==0) ? -4 :
  let a=varint_cursor_put(c,32,0) in let b=varint_cursor_put(a,64,0) in
  buf_u64(b,24)!=0 || count==0 || capacity==0 ? 0 :
  let remain=buf_u64(b,8)-buf_u64(b,16) in
  let slots=count<remain ? count : remain in let attempts=slots<capacity ? slots : capacity in
  let args=syscall6(9,0,4096,3,34,-1,0) in
  let w0=varint_cursor_put(args,0,b) in let w1=varint_cursor_put(w0,8,values) in
  let w2=varint_cursor_put(w1,16,out) in let w3=varint_cursor_put(w2,24,capacity) in
  let res=iterate(varseq_enc_step,attempts,0,w3) in
  let un=syscall2(11,args,4096) in res+(un&0);

/// Finish at input EOF; missing schema values fail at next output position.
effect(mmap) fn std_varint_sequence_encode_finish(c:int)->int =
  c==0 ? -4 :
  let status=buf_u64(c,24) in status!=0 ? status : -1+(varseq_enc_fail(c,-1)&0);
