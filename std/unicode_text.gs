// Consolidated pure-GS domain module: std/unicode_text.gs
// Members: std/char-class.gs, std/unicode-nfc.gs, std/unicode.gs, std/utf16.gs, std/utf8.gs, std/quoted_printable.gs

// === begin std/char-class.gs ===
// Canonical GS Standard Library: std/char-class (ABI v1)
// Shared pure-integer ASCII character-class and byte predicates (zero-libc).
// These 0/1 results are predicate values, not status codes or general Unicode properties.
// The legacy control predicates explicitly include negative signed inputs; callers
// requiring a byte-domain check must validate that domain separately.

/// Return 1 if b < 32 and b is not HTAB (9), or b is DEL (127); otherwise return 0.
/// The legacy comparison returns 1 for negative signed integers too. In the byte domain LF/CR are controls; this is not byte-domain validation.
fn std_cc_is_ctrl(b:int) -> int =
  (b < 32 && b != 9) || b == 127 ? 1 : 0;

/// Return 1 for ASCII A-Z, a-z, 0-9, underscore or hyphen; return 0 for every other signed input.
/// This is a key-character predicate, not an identifier start/continue or Unicode property check.
fn std_cc_is_key_char(b:int) -> int =
  ((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 95 || b == 45) ? 1 : 0;

/// Return 1 for ASCII digits 0-9 (48..57); return 0 for every other signed integer, not a numeric digit value.
fn std_cc_is_digit(c:int) -> int =
  c >= 48 && c <= 57 ? 1 : 0;

/// Return 1 for ASCII 0-9 or lowercase a-f; return 0 for uppercase A-F and every other signed integer.
/// This is a predicate, not a decoded hexadecimal nibble.
fn std_cc_is_hex_lower(c:int) -> int =
  (c >= 48 && c <= 57) || (c >= 97 && c <= 102) ? 1 : 0;

/// Return 1 for a UTF-8 continuation-byte value 128..191 (0x80..0xBF), otherwise 0 for every signed integer.
/// This checks the byte range only, not a complete UTF-8 sequence or Unicode scalar.
fn std_cc_is_cont_byte(b:int) -> int =
  (b >= 128 && b <= 191) ? 1 : 0;

/// Return 1 for ASCII SP (32) or HTAB (9), otherwise 0 for every signed integer.
/// LF, CR and non-ASCII whitespace are not included; this is not a Unicode whitespace property.
fn std_cc_is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;

/// Return 1 for the legacy control policy b < 32 except HTAB/LF/CR (9/10/13), or DEL (127); otherwise 0.
/// NUL and negative signed inputs return 1. This is a predicate, not byte-domain validation or a Unicode control category.
fn std_cc_is_bad_ctrl(b:int) -> int =
  (b == 0 || (b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;
// === end std/char-class.gs ===

// === begin std/unicode-nfc.gs ===
// Canonical GS Standard Library: std/unicode-nfc (ABI v1)
// Retained logical module identity: Hangul constants and a syllable-range predicate,
// plus the legacy NFC status-code getters below. No normalization operation is exposed.
// ABI v1 denotes the GS module interface, not a Unicode normalization data version.

/// Return 44032 (U+AC00), the first precomposed Hangul syllable code point. This is a constant, not a status code.
fn std_nfc_hangul_sbase() -> int = 44032;
/// Return 11172, the number of precomposed Hangul syllable code points U+AC00..U+D7A3 inclusive.
fn std_nfc_hangul_scount() -> int = 11172;

/// Return 1 if c is in the precomposed Hangul syllable range U+AC00..U+D7A3 inclusive; return 0 for every other signed integer.
/// This is a scalar range predicate, not an NFC normalization check or a normalization operation.
fn std_nfc_is_hangul_syllable(c:int) -> int =
  (std_unicode_is_bmp(c) != 0 && c >= std_nfc_hangul_sbase() && c < std_nfc_hangul_sbase() + std_nfc_hangul_scount()) ? 1 : 0;
// === end std/unicode-nfc.gs ===

// === begin std/unicode.gs ===
// Canonical GS Standard Library: std/unicode (ABI v1)
// Retained logical module identity for scalar range predicates, not general Unicode properties.
// The compiler's separate src/selfhost/unicode.gs declares Unicode 17.0 XID identifier classes;
// these scalar predicates do not consult that identifier table.

/// Return 1114111 (U+10FFFF), the largest Unicode scalar value. This is a constant, not a status code.
fn std_unicode_max_scalar() -> int = 1114111;
/// Return 1 if c is in the ASCII scalar range U+0000..U+007F; otherwise return 0 for every other signed integer.
/// This is a range predicate, not a printability or character assignment check.
fn std_unicode_is_ascii(c:int) -> int = (c >= 0 && c < 128) ? 1 : 0;

/// Return 1 if c is a Unicode scalar in the Basic Multilingual Plane (U+0000..U+FFFF excluding U+D800..U+DFFF); otherwise return 0.
/// This is a scalar predicate, not an assigned-character or UTF-16 sequence validity check.
fn std_unicode_is_bmp(c:int) -> int =
  (std_utf8_valid_scalar(c) != 0 && c <= 65535) ? 1 : 0;
// === end std/unicode.gs ===

// === begin std/utf16.gs ===
// Canonical GS Standard Library: std/utf16 (ABI v1)
// RFC 2781 UTF-16 surrogate pair codec, validator & byte-stream engine.
// Zero heap, rejects lone surrogates, truncated pairs & code points > 0x10FFFF.
//
// Region ABI (2048 i32 words):
//   Encode (utf16_encode_cp_stream):
//     s[0..507]     : input Unicode scalar code points (0..0x10FFFF)
//     s[1024..2039] : output UTF-16 bytes (LE or BE, max 1016 bytes)
//     s[2040]       : ok (1=success, 0=error)
//     s[2041]       : out_len (bytes)
//     s[2042]       : err_code (0=ok, -1=surrogate, -2=range, -4=bad_len)
//   Decode (utf16_decode_byte_stream):
//     s[0..1023]    : input UTF-16 bytes (0..255, must be even length)
//     s[1024..1535] : output Unicode scalar code points
//     s[2040]       : ok (1=success, 0=error)
//     s[2041]       : out_len (code points)
//     s[2042]       : err_code (0=ok, -1=surrogate, -3=truncated, -4=bad_len, -5=bad_byte)
//     s[2043]       : internal cursor (units consumed)
import "std/math.gs"
import "std/codec_base.gs"
/// [unicode text] utf16 high start. Params: (none). Returns: int (negative/non-zero signals contract error).
fn utf16_high_start() -> int = 55296;
/// [unicode text] utf16 high end. Params: (none). Returns: int (negative/non-zero signals contract error).
fn utf16_high_end() -> int = 56319;
/// [unicode text] utf16 low start. Params: (none). Returns: int (negative/non-zero signals contract error).
fn utf16_low_start() -> int = 56320;
/// [unicode text] utf16 low end. Params: (none). Returns: int (negative/non-zero signals contract error).
fn utf16_low_end() -> int = 57343;

/// Return 1 for UTF-16 high surrogate code units (U+D800..U+DBFF), otherwise 0.
fn utf16_is_high_surrogate(cp:int) -> int =
  (cp >= utf16_high_start() && cp <= utf16_high_end()) ? 1 : 0;

/// Return 1 for UTF-16 low surrogate code units (U+DC00..U+DFFF), otherwise 0.
fn utf16_is_low_surrogate(cp:int) -> int =
  (cp >= utf16_low_start() && cp <= utf16_low_end()) ? 1 : 0;

/// [unicode text] utf16 encode units. Params: (cp). Returns: int (negative/non-zero signals contract error).
fn utf16_encode_units(cp:int) -> int =
  (cp < 0 || cp > 1114111) ? -2 :
  ((cp >= 55296 && cp <= 57343) ? -1 :
  (cp < 65536 ? 1 : 2));

/// [unicode text] utf16 encode hi. Params: (cp). Returns: int (negative/non-zero signals contract error).
fn utf16_encode_hi(cp:int) -> int =
  (cp >= 65536 && cp <= 1114111) ? (55296 + ((cp - 65536) / 1024)) : -1;

/// [unicode text] utf16 encode lo. Params: (cp). Returns: int (negative/non-zero signals contract error).
fn utf16_encode_lo(cp:int) -> int =
  (cp >= 65536 && cp <= 1114111) ? (56320 + ((cp - 65536) % 1024)) : -1;

/// [unicode text] utf16 decode pair. Params: (hi, lo). Returns: int (negative/non-zero signals contract error).
fn utf16_decode_pair(hi:int, lo:int) -> int =
  (utf16_is_high_surrogate(hi) == 1 && utf16_is_low_surrogate(lo) == 1) ?
    (65536 + (hi - 55296) * 1024 + (lo - 56320)) : -1;

// ---- Byte-stream RFC 2781 UTF-16LE/BE engine ----

/// [unicode text] utf16 write unit. Params: (s, off, u, be). Returns: ints (fail-closed on invalid input).
fn utf16_write_unit(s:ints, off:int, u:int, be:int) -> ints =
  let b0 = be == 1 ? ((u / 256) % 256) : (u % 256) in
  let b1 = be == 1 ? (u % 256) : ((u / 256) % 256) in
  ints_set(ints_set(s, off, b0), off + 1, b1);

/// [unicode text] utf16 read unit. Params: (s, off, be). Returns: int (negative/non-zero signals contract error).
fn utf16_read_unit(s:ints, off:int, be:int) -> int =
  let b0 = ints_get(s, off, -1) in
  let b1 = ints_get(s, off + 1, -1) in
  (b0 < 0 || b0 > 255 || b1 < 0 || b1 > 255) ? -1 :
  (be == 1 ? (b0 * 256 + b1) : (b1 * 256 + b0));

/// [unicode text] utf16 enc step. Params: (s, i, be). Returns: ints (fail-closed on invalid input).
fn utf16_enc_step(s:ints, i:int, be:int) -> ints =
  ints_get(s, 2042, 0) != 0 ? s :
  let cp = ints_get(s, i, -1) in
  let out_pos = ints_get(s, 2041, 0) in
  cp < 0 || cp > 1114111 ? std_base64_fail(s, -2) :
  (cp >= 55296 && cp <= 57343) ? std_base64_fail(s, -1) :
  cp < 65536 ? (
    out_pos + 2 > 1016 ? std_base64_fail(s, -4) :
    ints_set(utf16_write_unit(s, 1024 + out_pos, cp, be), 2041, out_pos + 2)
  ) : (
    out_pos + 4 > 1016 ? std_base64_fail(s, -4) :
    let hi = 55296 + ((cp - 65536) / 1024) in
    let lo = 56320 + ((cp - 65536) % 1024) in
    let s1 = utf16_write_unit(s, 1024 + out_pos, hi, be) in
    let s2 = utf16_write_unit(s1, 1024 + out_pos + 2, lo, be) in
    ints_set(s2, 2041, out_pos + 4)
  );

/// [unicode text] utf16 encode cp stream. Params: (s, cp_len, big_endian). Returns: ints (fail-closed on invalid input).
fn utf16_encode_cp_stream(s:ints, cp_len:int, big_endian:int) -> ints =
  ints_len(s) < 2048 ? std_base64_fail(s, -4) :
  (cp_len < 0 || cp_len > 508) ? std_base64_fail(s, -4) :
  let be = big_endian == 1 ? 1 : 0 in
  let s0 = ints_set(ints_set(ints_set(s, 2040, 1), 2041, 0), 2042, 0) in
  iterate(utf16_enc_step, cp_len, s0, be);

/// [unicode text] utf16 dec step. Params: (s, k, total_units, be). Returns: ints (fail-closed on invalid input).
fn utf16_dec_step(s:ints, k:int, total_units:int, be:int) -> ints =
  ints_get(s, 2042, 0) != 0 ? s :
  let cur = ints_get(s, 2043, 0) in
  cur >= total_units ? s :
  let u0 = utf16_read_unit(s, cur * 2, be) in
  u0 < 0 ? std_base64_fail(s, -5) :
  utf16_is_low_surrogate(u0) == 1 ? std_base64_fail(s, -1) :
  utf16_is_high_surrogate(u0) == 1 ? (
    cur + 1 >= total_units ? std_base64_fail(s, -3) :
    let u1 = utf16_read_unit(s, (cur + 1) * 2, be) in
    u1 < 0 ? std_base64_fail(s, -5) :
    utf16_is_low_surrogate(u1) == 0 ? std_base64_fail(s, -1) :
    let out_pos = ints_get(s, 2041, 0) in
    let cp = utf16_decode_pair(u0, u1) in
    ints_set(
      ints_set(
        ints_set(s, 1024 + out_pos, cp),
        2041, out_pos + 1),
      2043, cur + 2)
  ) : (
    let out_pos = ints_get(s, 2041, 0) in
    ints_set(
      ints_set(
        ints_set(s, 1024 + out_pos, u0),
        2041, out_pos + 1),
      2043, cur + 1)
  );

/// [unicode text] utf16 decode byte stream. Params: (s, byte_len, big_endian). Returns: ints (fail-closed on invalid input).
fn utf16_decode_byte_stream(s:ints, byte_len:int, big_endian:int) -> ints =
  ints_len(s) < 2048 ? std_base64_fail(s, -4) :
  (byte_len < 0 || byte_len > 1024) ? std_base64_fail(s, -4) :
  (byte_len % 2) != 0 ? std_base64_fail(s, -3) :
  let be = big_endian == 1 ? 1 : 0 in
  let total_units = byte_len / 2 in
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 2040, 1), 2041, 0), 2042, 0), 2043, 0) in
  iterate(utf16_dec_step, total_units, s0, total_units, be);
// === end std/utf16.gs ===

// === begin std/utf8.gs ===
// Canonical GS Standard Library: std/utf8 (ABI v1)
// Scalar contract facade matching src/selfhost/utf8.gs plus strict RFC 3629
// sequence-length, continuation-byte, overlong, and surrogate rejection primitives.
import "std/hdr_status.gs"

/// Return 1 for a Unicode scalar value in 0..0x10FFFF, excluding U+D800..U+DFFF.
/// Return 0 for every other signed integer input; these are predicate values, not error codes.
fn std_utf8_valid_scalar(c:int) -> int =
  (c >= 0 && c <= 1114111 && (c < 55296 || c > 57343)) ? 1 : 0;

/// Return six header words plus nonnegative item count, or -1 if not representable.
fn std_utf8_workspace_words(output_items:int) -> int =
  output_items>9223372036854775801 ? -1 : gs_c_6() + std_max(0, output_items);

/// Return canonical UTF-8 encoded width of a Unicode scalar, or zero for any invalid i64.
fn std_utf8_scalar_len(cp:int)->int =
  std_utf8_valid_scalar(cp)==0 ? 0 :
  cp<128 ? 1 : cp<2048 ? 2 : cp<65536 ? 3 : 4;

/// Return the exact byte at a scalar's canonical UTF-8 index, or -1 for invalid inputs.
fn std_utf8_scalar_byte(cp:int,index:int)->int =
  let width=std_utf8_scalar_len(cp) in
  index<0 || index>=width ? -1 :
  width==1 ? cp :
  let remaining=width-index in
  let divisor=remaining==4 ? 262144 : remaining==3 ? 4096 : remaining==2 ? 64 : 1 in
  index==0 ? (width==2 ? 192 : width==3 ? 224 : 240)+cp/divisor :
    128+(cp/divisor)%64;

/// Return the expected UTF-8 sequence width in bytes from a leading byte: 1 for 00..7F, 2 for C2..DF, 3 for E0..EF, or 4 for F0..F4 (hex).
/// Return 0 for all other signed integer inputs, including continuation bytes. This checks the lead only, not the remaining bytes or full scalar.
fn std_utf8_seq_len(lead:int) -> int =
  (lead >= 0 && lead <= 127) ? 1 :
  ((lead >= 194 && lead <= 223) ? 2 :
  ((lead >= 224 && lead <= 239) ? 3 :
  ((lead >= 240 && lead <= 244) ? 4 : 0)));

/// Return one only for the exact canonical UTF-8 width of a valid scalar.
fn std_utf8_not_overlong(seq_len:int, cp:int) -> int =
  seq_len>0 && std_utf8_scalar_len(cp)==seq_len ? 1 : 0;
// === end std/utf8.gs ===

// === begin std/quoted_printable.gs ===
// std/quoted_printable.gs — RFC 2045 Quoted-Printable strict validator contract (S1-native pure GS)
// Zero heap, strict uppercase =XX hex, soft line break =\r\n / =\n.


/// Return 1 for ASCII digits 0-9 or uppercase A-F; return 0 for lowercase a-f and all other signed inputs.
/// This quoted-printable predicate classifies a byte value, not a decoded hexadecimal nibble.
fn qp_is_upper_hex(c: int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 70)) ? 1 : 0;
// === end std/quoted_printable.gs ===

/// Return legacy NFC ABI success-code constant 1 (restored from dfaee189); this getter performs no normalization.
fn std_nfc_status_ok() -> int = 1;

/// Restored Wave 6 (29d335895): UTF-8 malformed status code.
fn std_utf8_status_malformed() -> int = 2;

/// Return legacy NFC ABI out-of-memory code constant 3 (restored from dfaee1897); this getter performs no allocation or normalization.
fn std_nfc_status_oom() -> int = 3;

/// Restored Wave 10 helper `qp_len_ok` verbatim from 2907418e9:std/quoted_printable.gs.
fn qp_len_ok(n: int) -> int =
  (n >= 0 && n <= 65536) ? 1 : 0;

/// Restored Wave 10 helper `utf16_max_cp` verbatim from 4e6e0510e:std/utf16.gs.
fn utf16_max_cp() -> int = 1114111;

/// Restored Wave 10 helper `utf16_ok_code` verbatim from 4e6e0510e:std/utf16.gs.
fn utf16_ok_code() -> int = 0;

/// Restored Wave 10 helper `utf16_err_surr` verbatim from 4e6e0510e:std/utf16.gs.
fn utf16_err_surr() -> int = -1;

// Native UTF-8 scalar stream ABI v1.
// 64-byte context of signed i64 words: status, consumed absolute byte offset,
// remaining continuation bytes, partial scalar, sequence width, lead byte,
// receipts emitted by last feed, successfully consumed bytes by last feed.
// Each 24-byte receipt: Unicode scalar, absolute byte start, encoded width.
// Status 0 active, 1 finalized, -1 malformed byte, -2 incomplete EOF,
// -3 absolute byte offset overflow. API argument/capacity errors -4 leave
// initialized context untouched. First parse failure sticky; offending byte
// not consumed. No pointer retained and no allocation. Input, context and
// output receipts are caller-owned non-overlapping, correctly sized buffers.

/// Return stream context bytes.
fn std_utf8_stream_context_size()->int = 64;
/// Return scalar receipt stride in bytes.
fn std_utf8_scalar_receipt_size()->int = 24;

/// Store one context/receipt word and return pointer for effect sequencing.
effect(mmap) fn utf8s_put(p:int,o:int,v:int)->int =
  let w=buf_set_u64(p,o,v) in p+(w&0);

/// Initialize an empty scalar stream context.
effect(mmap) fn std_utf8_stream_init(c:int)->int =
  c==0 ? -4 :
  let a=utf8s_put(c,0,0) in let b=utf8s_put(a,8,0) in
  let d=utf8s_put(b,16,0) in let e=utf8s_put(d,24,0) in
  let f=utf8s_put(e,32,0) in let g=utf8s_put(f,40,0) in
  let h=utf8s_put(g,48,0) in utf8s_put(h,56,0)&0;

/// Return terminal status or active status.
effect(mmap) fn std_utf8_stream_status(c:int)->int =
  c==0 ? -4 : buf_u64(c,0);

/// Return successfully consumed bytes from stream start.
effect(mmap) fn std_utf8_stream_offset(c:int)->int =
  c==0 ? -4 : buf_u64(c,8);

/// Return receipt count produced by last nonnegative feed; finish preserves it.
effect(mmap) fn std_utf8_stream_last_scalars(c:int)->int =
  c==0 ? -4 : buf_u64(c,48);

/// Return minimum possible first continuation for a multibyte lead, else -1.
fn std_utf8_first_tail_min(lead:int)->int =
  std_utf8_seq_len(lead)<2 ? -1 : lead==224 ? 160 : lead==240 ? 144 : 128;

/// Return maximum possible first continuation for a multibyte lead, else -1.
fn std_utf8_first_tail_max(lead:int)->int =
  std_utf8_seq_len(lead)<2 ? -1 : lead==237 ? 159 : lead==244 ? 143 : 191;

/// Total-domain first continuation predicate: arbitrary i64 lead/byte inputs.
/// Non-multibyte leads and impossible prefixes are rejected immediately.
fn std_utf8_first_tail_ok(lead:int,b:int)->int =
  let low=std_utf8_first_tail_min(lead) in
  low<0 ? 0 : b>=low && b<=std_utf8_first_tail_max(lead) ? 1 : 0;

/// Write a complete scalar receipt and clear pending sequence state.
effect(mmap) fn utf8s_emit(c:int,out:int,cp:int,width:int)->int =
  let count=buf_u64(c,48) in let row=out+count*24 in
  let a=utf8s_put(row,0,cp) in let b=utf8s_put(a,8,buf_u64(c,8)-width) in
  let d=utf8s_put(b,16,width) in let e=utf8s_put(c+(d&0),48,count+1) in
  let f=utf8s_put(e,16,0) in let g=utf8s_put(f,24,0) in
  let h=utf8s_put(g,32,0) in utf8s_put(h,40,0);

/// Accept a byte and update both local and absolute consumed positions.
effect(mmap) fn utf8s_accept(c:int,i:int)->int =
  let a=utf8s_put(c,8,buf_u64(c,8)+1) in utf8s_put(a,56,i+1);

/// Consume a leading ASCII byte or establish a pending multi-byte scalar.
effect(mmap) fn utf8s_lead(c:int,i:int,b:int,out:int)->int =
  let width=std_utf8_seq_len(b) in
  width==0 ? utf8s_put(c,0,-1) :
  let a=utf8s_accept(c,i) in
  width==1 ? utf8s_emit(a,out,b,1) :
  let base=width==2 ? 192 : width==3 ? 224 : 240 in
  let d=utf8s_put(a,16,width-1) in let e=utf8s_put(d,24,b-base) in
  let f=utf8s_put(e,32,width) in utf8s_put(f,40,b);

/// Consume one continuation, reusing the canonical scalar/overlong checks.
effect(mmap) fn utf8s_tail(c:int,i:int,b:int,out:int)->int =
  let remaining=buf_u64(c,16) in let width=buf_u64(c,32) in let lead=buf_u64(c,40) in
  std_cc_is_cont_byte(b)==0 || (remaining==width-1 && std_utf8_first_tail_ok(lead,b)==0) ?
    utf8s_put(c,0,-1) :
  let cp=buf_u64(c,24)*64+b-128 in
  remaining==1 && std_utf8_not_overlong(width,cp)==0 ? utf8s_put(c,0,-1) :
  let a=utf8s_accept(c,i) in
  remaining==1 ? utf8s_emit(a,out,cp,width) :
  let d=utf8s_put(a,16,remaining-1) in utf8s_put(d,24,cp);

/// Incremental decoder transition; stop reading bytes after first failure.
effect(mmap) fn utf8s_step(c:int,i:int,p:int,out:int)->int =
  buf_u64(c,0)!=0 ? c :
  buf_u64(c,8)>=9223372036854775807 ? utf8s_put(c,0,-3) :
  let b=buf_byte(p,i)&255 in
  buf_u64(c,16)==0 ? utf8s_lead(c,i,b,out) : utf8s_tail(c,i,b,out);

/// Consume at most min(n,capacity) bytes; at most one receipt per byte.
/// Returns consumed prefix. Read status for a parse failure. Empty input
/// is not EOF; a rejected argument or prior error returns a negative code.
effect(mmap) fn std_utf8_stream_feed(c:int,p:int,n:int,out:int,capacity:int)->int =
  c==0 || n<0 || capacity<0 || capacity>384307168202282325 ||
    (n>0 && (p==0 || out==0 || capacity==0)) ? -4 :
  let st=buf_u64(c,0) in st==1 ? -4 : st<0 ? st :
  let a=utf8s_put(c,48,0) in let b=utf8s_put(a,56,0) in
  let steps=n<capacity ? n : capacity in
  let d=steps==0 ? b : iterate(utf8s_step,steps,b,p,out) in buf_u64(d,56);

/// Mark EOF. An incomplete sequence is sticky -2 at the consumed offset.
/// Successful finish is idempotent; BOM and NUL are ordinary data.
/// Finalization is not a feed: retain its last receipt count and consumed bytes.
effect(mmap) fn std_utf8_stream_finish(c:int)->int =
  c==0 ? -4 :
  let st=buf_u64(c,0) in st<0 ? st :
  buf_u64(c,16)!=0 ? (utf8s_put(c,0,-2)&0)-2 : (utf8s_put(c,0,1)&0);

// Native UTF8/UTF16 streaming transcode ABI v1.
// Direction 1 UTF8 -> UTF16, 2 UTF16 -> UTF8; endian 0 LE, 1 BE.
// BOM and NUL are data: no autodetection, insertion or stripping.
// 176-byte caller-owned context, no retained input/output pointers.
// Status 0 active,1 finalized,-1 first impossible input byte,
// -2 incomplete sequence at EOF,-3 absolute offset overflow.
// -4 rejected API arguments/backpressure without mutation.
// Feed consumes at most min(n,output_cap/4) bytes; each byte can complete
// at most one scalar and produce at most four bytes. A nonempty feed needs
// capacity >=4, no partial output scalar. Last written/consumed counters
// report valid prefix even when parse status becomes sticky negative.
// For UTF16 BE, impossible surrogate high-byte prefixes are rejected
// before their second byte; LE may only know on the second byte.
// Input, output and context are non-overlapping caller-owned regions.

/// Size of native transcode context in bytes.
fn std_utf_transcode_context_size()->int = 176;

/// Initialize explicit direction/endian policy and all pending state.
effect(mmap) fn std_utf_transcode_init(c:int,direction:int,endian:int)->int =
  c==0 || (direction!=1 && direction!=2) || (endian!=0 && endian!=1) ? -4 :
  let a=utf8s_put(c,0,0) in let b=utf8s_put(a,8,0) in
  let d=utf8s_put(b,16,direction) in let e=utf8s_put(d,24,endian) in
  let f=utf8s_put(e,32,0) in let g=utf8s_put(f,40,0) in
  let h=utf8s_put(g,48,0) in let j=utf8s_put(h,56,0) in
  let k=utf8s_put(j,64,0) in std_utf8_stream_init(k+80)&0;

/// Return active/finalized/first sticky parse status.
effect(mmap) fn std_utf_transcode_status(c:int)->int = c==0 ? -4 : buf_u64(c,0);
/// Return absolute successfully consumed input byte count.
effect(mmap) fn std_utf_transcode_offset(c:int)->int = c==0 ? -4 : buf_u64(c,8);
/// Return output byte count from last nonnegative feed.
effect(mmap) fn std_utf_transcode_last_bytes(c:int)->int = c==0 ? -4 : buf_u64(c,32);

/// Accept one input byte and update absolute and chunk-prefix offsets.
effect(mmap) fn utrans_accept(c:int,i:int)->int =
  let a=utf8s_put(c,8,buf_u64(c,8)+1) in utf8s_put(a,40,i+1);

/// Write one output byte; the feed's conservative capacity bounds guarantee room.
effect(mmap) fn utrans_outb(c:int,out:int,b:int)->int =
  let n=buf_u64(c,32) in let w=buf_set_byte(out,n,b) in utf8s_put(c+(w&0),32,n+1);

/// Encode an explicit-endian UTF16 code unit as exactly two bytes.
effect(mmap) fn utrans_out16(c:int,out:int,u:int)->int =
  let be=buf_u64(c,24) in
  let a=utrans_outb(c,out,be==1 ? u/256 : u%256) in
  utrans_outb(a,out,be==1 ? u%256 : u/256);

/// Emit one scalar as UTF16 using canonical pair helpers.
effect(mmap) fn utrans_emit16(c:int,out:int,cp:int)->int =
  let n=utf16_encode_units(cp) in
  n<0 ? utf8s_put(c,0,-1) :
  n==1 ? utrans_out16(c,out,cp) :
  let a=utrans_out16(c,out,utf16_encode_hi(cp)) in utrans_out16(a,out,utf16_encode_lo(cp));

/// Emit one canonical UTF8 byte from a valid scalar.
effect(mmap) fn utrans_emit8_step(c:int,i:int,out:int,cp:int)->int =
  utrans_outb(c,out,std_utf8_scalar_byte(cp,i));

/// Emit one scalar as UTF8 using the canonical total-domain byte encoder.
effect(mmap) fn utrans_emit8(c:int,out:int,cp:int)->int =
  let n=std_utf8_scalar_len(cp) in n==0 ? utf8s_put(c,0,-1) :
  iterate(utrans_emit8_step,n,c,out,cp);

/// Consume one UTF8 source byte through the shared native scalar decoder.
effect(mmap) fn utrans_from8(c:int,i:int,p:int,out:int)->int =
  let got=std_utf8_stream_feed(c+80,p+i,1,c+144,1) in
  got!=1 ? utf8s_put(c,0,std_utf8_stream_status(c+80)) :
  let a=utrans_accept(c,i) in
  std_utf8_stream_last_scalars(c+80)==0 ? a : utrans_emit16(a,out,buf_u64(c+144,0));

/// First byte of UTF16 unit; BE knows surrogate class before the second byte.
effect(mmap) fn utrans_first16(c:int,i:int,b:int)->int =
  let high=buf_u64(c,64) in let lowclass=b>=220 && b<=223 in
  buf_u64(c,24)==1 && ((high==0 && lowclass) || (high!=0 && lowclass==false)) ?
    utf8s_put(c,0,-1) :
  let a=utrans_accept(c,i) in let d=utf8s_put(a,48,1) in utf8s_put(d,56,b);

/// Finish a UTF16 code unit, rejecting unpaired surrogates before consumption.
effect(mmap) fn utrans_second16(c:int,i:int,b:int,out:int)->int =
  let first=buf_u64(c,56) in let high=buf_u64(c,64) in
  let unit=buf_u64(c,24)==1 ? first*256+b : first+b*256 in
  (high!=0 && utf16_is_low_surrogate(unit)==0) ||
    (high==0 && utf16_is_low_surrogate(unit)==1) ? utf8s_put(c,0,-1) :
  let a=utrans_accept(c,i) in let d=utf8s_put(a,48,0) in
  high!=0 ?
    let e=utf8s_put(d,64,0) in utrans_emit8(e,out,utf16_decode_pair(high,unit)) :
  utf16_is_high_surrogate(unit)==1 ? utf8s_put(d,64,unit) : utrans_emit8(d,out,unit);

/// Consume one UTF16 source byte with explicit endian policy.
effect(mmap) fn utrans_from16(c:int,i:int,p:int,out:int)->int =
  let b=buf_byte(p,i)&255 in
  buf_u64(c,48)==0 ? utrans_first16(c,i,b) : utrans_second16(c,i,b,out);

/// Process one byte, avoiding all later reads after failure.
effect(mmap) fn utrans_step(c:int,i:int,p:int,out:int)->int =
  buf_u64(c,0)<0 ? c :
  buf_u64(c,8)>=9223372036854775807 ? utf8s_put(c,0,-3) :
  buf_u64(c,16)==1 ? utrans_from8(c,i,p,out) : utrans_from16(c,i,p,out);

/// Feed bounded input and return consumed prefix; output byte count is queried separately.
/// Zero bytes are not EOF; nonempty feed requires at least four output bytes of capacity.
effect(mmap) fn std_utf_transcode_feed(c:int,p:int,n:int,out:int,cap:int)->int =
  c==0 || n<0 || cap<0 || (n>0 && (p==0 || out==0 || cap<4)) ? -4 :
  let st=buf_u64(c,0) in st==1 ? -4 : st<0 ? st :
  let a=utf8s_put(c,32,0) in let b=utf8s_put(a,40,0) in
  let maxn=cap/4 in let steps=n<maxn ? n : maxn in
  let d=steps==0 ? b : iterate(utrans_step,steps,b,p,out) in buf_u64(d,40);

/// Finish at EOF; incomplete pending bytes/pairs are distinct from malformed input.
/// Success is idempotent and emits no additional bytes.
effect(mmap) fn std_utf_transcode_finish(c:int)->int =
  c==0 ? -4 :
  let st=buf_u64(c,0) in st<0 ? st :
  let a=utf8s_put(c,32,0) in let b=utf8s_put(a,40,0) in
  let err=buf_u64(b,16)==1 ? std_utf8_stream_finish(b+80) :
    (buf_u64(b,48)!=0 || buf_u64(b,64)!=0 ? -2 : 0) in
  err<0 ? (utf8s_put(b,0,err)&0)+err : utf8s_put(b,0,1)&0;

// Exact atomic-scalar output backpressure v1, separate ABI from the conservative
// 176-byte transcode context. First 176 bytes preserve the strict shared decoder;
// +176 last output bytes, +184 last consumed input prefix, +192 pending byte count,
// +200 one complete scalar's encoded bytes (<=4), +208 scheduled transition bound.
// A pending scalar is consumed once and cached until the entire encoding fits;
// no partial scalar output, no input replay, no retained caller pointer.
// Empty input can drain pending output. Capacity 0 is valid and may stage
// one complete scalar; insufficient pending capacity returns 0 with pending_bytes>0.
// Finish returns retryable -4 while any output remains pending.
// Output-window proof: each completed scalar consumes <=4 input bytes and emits
// >=1 output byte. A call can complete at most available_output_bytes+1 scalars
// before pending backpressure, so min(n,4*(remaining+1)) iterations suffice,
// with saturated checked arithmetic. At most 64-byte blocks use the conservative
// bulk transition wherever safe, then the exact scalar scratch slow path.
// No-op tail steps are bounded by useful work;
// terminal failures never cause a subsequent scan. Existing malformed/EOF offsets
// and explicit endian/BOM policy are unchanged.

/// Size of exact-capacity transcode context, including one scalar receipt.
fn std_utf_transcode_exact_context_size()->int = 216;

/// Initialize exact-capacity state without changing the conservative ABI.
effect(mmap) fn std_utf_transcode_exact_init(c:int,direction:int,endian:int)->int =
  c==0 ? -4 :
  let r=std_utf_transcode_init(c,direction,endian) in r!=0 ? r :
  let a=utf8s_put(c+(r&0),176,0) in let b=utf8s_put(a,184,0) in
  let d=utf8s_put(b,192,0) in utf8s_put(d,208,0)&0;

/// Return exact decoder status; pending backpressure is active status, not an error.
effect(mmap) fn std_utf_transcode_exact_status(c:int)->int = std_utf_transcode_status(c);
/// Return absolute consumed input byte offset, excluding the first offending byte.
effect(mmap) fn std_utf_transcode_exact_offset(c:int)->int = std_utf_transcode_offset(c);
/// Return complete output bytes emitted in the last nonnegative exact feed.
effect(mmap) fn std_utf_transcode_exact_last_bytes(c:int)->int =
  c==0 ? -4 : buf_u64(c,176);
/// Return bytes required to drain the single already-consumed pending scalar.
effect(mmap) fn std_utf_transcode_exact_pending_bytes(c:int)->int =
  c==0 ? -4 : buf_u64(c,192);
/// Return scheduled transition bound for last nonnegative feed (includes no-op tail).
effect(mmap) fn std_utf_transcode_exact_last_steps(c:int)->int =
  c==0 ? -4 : buf_u64(c,208);

/// Safe saturated input window for an output byte budget.
fn utrans_exact_budget(cap:int)->int =
  cap>=2305843009213693951 ? 9223372036854775807 : 4*(cap+1);

/// Flush one cached scalar if its full encoding fits; never consume input while blocked.
effect(mmap) fn utrans_exact_drain(c:int,out:int,cap:int)->int =
  let n=buf_u64(c,192) in n==0 || n>cap ? c :
  let w=buf_copy(out,c+200,n) in
  let a=utf8s_put(c+(w&0),176,n) in utf8s_put(a,192,0);

/// Accept one input byte exactly once using the shared strict decoder transition.
/// Write directly when four bytes fit; otherwise use the fixed scalar scratch.
effect(mmap) fn utrans_exact_step(c:int,i:int,p:int,out:int,cap:int)->int =
  buf_u64(c,0)<0 || buf_u64(c,192)>0 ? c :
  let written=buf_u64(c,176) in let rem=cap-written in
  let dest=rem>=4 ? out+written : c+200 in
  let a=utf8s_put(c,32,0) in let b=utrans_step(a,i,p,dest) in
  buf_u64(b,0)<0 ? b :
  let d=utf8s_put(b,184,buf_u64(b,184)+1) in let n=buf_u64(d,32) in
  n==0 ? d :
  n>rem ? utf8s_put(d,192,n) :
  let copied=rem>=4 ? 0 : buf_copy(out+written,c+200,n) in
  utf8s_put(d+(copied&0),176,written+n);


/// A safe bulk prefix uses the established conservative parser without per-byte wrapper overhead.
effect(mmap) fn utrans_exact_bulk(c:int,p:int,n:int,out:int,cap:int)->int =
  let scheduled=utf8s_put(c,208,buf_u64(c,208)+n) in
  let got=std_utf_transcode_feed(scheduled,p,n,out,cap) in
  got<0 ? scheduled :
  let a=utf8s_put(scheduled,184,buf_u64(scheduled,184)+got) in
  utf8s_put(a,176,buf_u64(a,176)+std_utf_transcode_last_bytes(a));

/// Bound no-op work to one 64-byte block after backpressure or terminal error.
/// Reuse conservative bulk processing for the guaranteed-fit prefix, then exact tail.
effect(mmap) fn utrans_exact_block(c:int,i:int,p:int,out:int,cap:int,limit:int)->int =
  let pos=buf_u64(c,184) in
  buf_u64(c,0)<0 || buf_u64(c,192)>0 || pos>=limit ? c :
  let block=limit-pos<64 ? limit-pos : 64 in
  let written=buf_u64(c,176) in let room=cap-written in
  let safe=room/4<block ? room/4 : block in
  let a=safe==0 ? c : utrans_exact_bulk(c,p+pos,safe,out+written,room) in
  buf_u64(a,0)<0 ? a :
  let start=buf_u64(a,184) in let left=block-(start-pos) in
  left<=0 ? a :
  let b=utf8s_put(a,208,buf_u64(a,208)+left) in
  iterate(utrans_exact_step,left,b,p+start,out,cap);

/// Exact-capacity feed. Return accepted input prefix; query emitted and pending bytes.
/// Positive capacity needs a writable output, nonempty input needs a readable source.
/// Capacity <=3 is supported; a zero-consumed call either drains output, reports
/// a pending scalar's exact byte requirement, has no input, or reports sticky failure.
effect(mmap) fn std_utf_transcode_exact_feed(c:int,p:int,n:int,out:int,cap:int)->int =
  c==0 || n<0 || cap<0 || (n>0 && p==0) || (cap>0 && out==0) ? -4 :
  let st=buf_u64(c,0) in st==1 ? -4 : st<0 ? st :
  let a=utf8s_put(c,176,0) in let b=utf8s_put(a,184,0) in
  let d=utf8s_put(b,208,0) in let e=utrans_exact_drain(d,out,cap) in
  buf_u64(e,192)>0 ? 0 :
  let budget=utrans_exact_budget(cap-buf_u64(e,176)) in
  let steps=n<budget ? n : budget in
  let blocks=steps/64+(steps%64==0 ? 0 : 1) in
  let g=blocks==0 ? e : iterate(utrans_exact_block,blocks,e,p,out,cap,steps) in
  buf_u64(g,184);

/// Finish only after pending scalar output has been drained.
/// Retryable -4 preserves pending bytes and active state; parser EOF errors remain sticky.
effect(mmap) fn std_utf_transcode_exact_finish(c:int)->int =
  c==0 ? -4 :
  let st=buf_u64(c,0) in st<0 ? st :
  buf_u64(c,192)>0 ? -4 :
  let a=utf8s_put(c,176,0) in let b=utf8s_put(a,184,0) in
  let d=utf8s_put(b,208,0) in std_utf_transcode_finish(d);

// Strict UTF-8 scalar/byte boundary views, opt-in ABI v1. A lookup validates
// the entire supplied byte slice, including data after a requested location.
// The caller supplies 144 writable bytes of scratch, disjoint from the input.
// No allocation, retained pointers, normalization or grapheme semantics.
// The first seven signed i64 result words (offsets in bytes) are:
//   +0 consumed input bytes (error position, excluding first impossible byte)
//   +8 number of complete scalars in the consumed prefix
//   +16 scalar index, +24 byte start, +32 byte end (exclusive), +40 scalar value
//   +48 status (same as return value).
// Status 0 exact scalar/byte boundary; index==count or byte offset==input length
// is the EOF boundary (empty span, scalar -1). Status 1 query beyond end,
// 2 byte offset strictly within one scalar (containing span is still reported).
// -1 malformed byte, -2 truncated sequence at EOF, -3 decoder offset overflow;
// these and status 1 set all four match words to -1. Invalid arguments return
// -4 without touching scratch. Byte offsets are never UTF-16 units. NUL, BOM,
// combining marks and noncharacters are ordinary scalar data.

/// Return required caller-owned scratch bytes for either UTF-8 boundary lookup.
fn std_utf8_view_workspace_size()->int = 144;

/// Set the four match words and status; general decoder state remains private.
effect(mmap) fn utf8v_match(w:int,status:int,index:int,start:int,end:int,cp:int)->int =
  let a=utf8s_put(w,16,index) in let b=utf8s_put(a,24,start) in
  let d=utf8s_put(b,32,end) in let e=utf8s_put(d,40,cp) in
  utf8s_put(e,48,status);

/// Inspect exactly one accepted byte through the canonical strict decoder.
effect(mmap) fn utf8v_step(w:int,i:int,p:int,mode:int,query:int)->int =
  let c=w+56 in std_utf8_stream_status(c)!=0 ? w :
  let n=std_utf8_stream_feed(c,p+i,1,w+120,1) in
  n!=1 || std_utf8_stream_last_scalars(c)==0 ? w :
  let index=buf_u64(w,8) in let a=utf8s_put(w,8,index+1) in
  let cp=buf_u64(a,120) in let start=buf_u64(a,128) in
  let end=start+buf_u64(a,136) in
  mode==1 && query==index ? utf8v_match(a,0,index,start,end,cp) :
  mode==2 && query>=start && query<end ?
    utf8v_match(a,query==start ? 0 : 2,index,start,end,cp) : a;

/// Common whole-slice lookup; only fully validated UTF-8 can publish a match.
effect(mmap) fn utf8v_scan(w:int,p:int,n:int,mode:int,query:int)->int =
  w==0 || n<0 || query<0 || (n>0 && p==0) ? -4 :
  let a=utf8s_put(w,0,0) in let b=utf8s_put(a,8,0) in
  let d=utf8v_match(b,1,-1,-1,-1,-1) in
  let z=std_utf8_stream_init(d+56) in
  let e=n==0 ? d+(z&0) : iterate(utf8v_step,n,d+(z&0),p,mode,query) in
  let st=std_utf8_stream_finish(e+56) in
  let f=utf8s_put(e+(st&0),0,std_utf8_stream_offset(e+56)) in
  let count=buf_u64(f,8) in
  st<0 ? (utf8v_match(f,st,-1,-1,-1,-1)&0)+st :
  (mode==1 && query==count) || (mode==2 && query==n) ?
    utf8v_match(f,0,count,n,n,-1)&0 : buf_u64(f,48);

/// Look up zero-based scalar index in the complete n-byte UTF-8 slice p; grapheme and UTF-16 indices are not accepted.
/// Caller supplies 144 writable disjoint scratch bytes w. Return 0 for an exact span or EOF, 1 beyond the scalar count,
/// -1 for malformed UTF-8, -2 for truncated EOF, -3 for offset overflow, or -4 for invalid arguments (scratch untouched).
/// Result words +0/+8 are consumed bytes/completed scalar count, +16/+24/+32/+40 are index/start/end-exclusive/scalar,
/// and +48 is status. At EOF index equals count, start=end=n, scalar=-1; status 1 or parse error clears all four match words.
effect(mmap) fn std_utf8_view_scalar(w:int,p:int,n:int,index:int)->int =
  utf8v_scan(w,p,n,1,index);

/// Look up zero-based UTF-8 byte offset in the complete n-byte UTF-8 slice p; UTF-16 code-unit offsets are not accepted.
/// Return 0 for an exact boundary (including EOF), 2 for an interior byte with its containing span, 1 beyond n,
/// -1 for malformed UTF-8, -2 for truncated EOF, -3 for offset overflow, or -4 for invalid arguments (scratch untouched).
/// Same 144-byte disjoint scratch and seven result words as std_utf8_view_scalar; validate the entire input before reporting a match.
effect(mmap) fn std_utf8_view_byte(w:int,p:int,n:int,offset:int)->int =
  utf8v_scan(w,p,n,2,offset);

// Strict half-open UTF-8 scalar/byte range views, separate opt-in ABI v1.
// 136 writable scratch bytes: +0 consumed, +8 complete scalar count, +16 status;
// private +24/+32 candidate endpoints, +40 mode, +48 strict decoder (64B),
// +112 one scalar receipt (24B). No allocation or retained pointers.
// Caller also supplies a separate writable 16-byte output pair:
// +0 start byte offset, +8 end-exclusive byte offset (NOT a ByteSlice header).
// Input n bytes, scratch and output are valid caller-owned disjoint regions.
// One complete strict scan; only rc0 writes both output words. On all errors
// output bytes remain unchanged; rc-4 also leaves entire scratch unchanged.
// 0 exact range (empty at any valid boundary incl EOF), 1 beyond valid text,
// 2 byte endpoint inside a multibyte scalar (no output), -1 malformed byte,
// -2 incomplete EOF, -3 decoder offset overflow, -4 invalid arguments,
// -5 internal endpoint invariant failure. Invalid shape first, then parse
// failure, beyond-domain, interior, exact. No grapheme or UTF16 index policy.
// Normal call-return publication only; no concurrent memory atomicity claim.

/// Return required caller-owned scratch bytes for either UTF-8 range lookup.
fn std_utf8_view_range_workspace_size()->int = 136;
/// Return output byte-pair size (relative byte offsets, not pointer/length).
fn std_utf8_view_range_output_size()->int = 16;

/// Recognize one requested endpoint on a complete strict scalar receipt.
/// Return -1 unresolved, -2 interior in byte mode, or a nonnegative exact byte offset.
fn utf8r_endpoint(mode:int,q:int,index:int,start:int,end:int)->int =
  mode==1 ? (q==index ? start : -1) :
  q==start ? start : q>start && q<end ? -2 : -1;

/// Reduce one decoder byte transition; remember BOTH requested endpoints.
effect(mmap) fn utf8r_step(w:int,i:int,p:int,lo:int,hi:int)->int =
  let c=w+48 in std_utf8_stream_status(c)!=0 ? w :
  let n=std_utf8_stream_feed(c,p+i,1,w+112,1) in
  n!=1 || std_utf8_stream_last_scalars(c)==0 ? w :
  let index=buf_u64(w,8) in let a=utf8s_put(w,8,index+1) in
  let start=buf_u64(a,120) in let end=std_utf8_stream_offset(c) in
  let mode=buf_u64(a,40) in
  let l=utf8r_endpoint(mode,lo,index,start,end) in
  let h=utf8r_endpoint(mode,hi,index,start,end) in
  let b=l==-1 ? a : utf8s_put(a,24,l) in
  h==-1 ? b : utf8s_put(b,32,h);

/// Publish diagnostic status without changing the separate range result.
effect(mmap) fn utf8r_status(w:int,st:int)->int =
  (utf8s_put(w,16,st)&0)+st;

/// Classify whole-text bounds and publish only a proven exact range.
effect(mmap) fn utf8r_finish_range(w:int,n:int,count:int,mode:int,lo:int,hi:int,out:int)->int =
  let domain=mode==1 ? count : n in
  hi>domain ? utf8r_status(w,1) :
  let a=lo==domain ? n : buf_u64(w,24) in
  let b=hi==domain ? n : buf_u64(w,32) in
  mode==2 && (a==-2 || b==-2) ? utf8r_status(w,2) :
  a<0 || b<a || b>n ? utf8r_status(w,-5) :
  let st=utf8r_status(w,0) in
  let x=buf_set_u64(out+(st&0),0,a) in buf_set_u64(out+(x&0),8,b)&0;

/// Common one-scan range reducer; no result store before strict EOF success.
effect(mmap) fn utf8r_scan(w:int,p:int,n:int,lo:int,hi:int,out:int,mode:int)->int =
  w==0 || out==0 || n<0 || lo<0 || hi<lo || (n>0 && p==0) ||
    (mode!=1 && mode!=2) ? -4 :
  let a=utf8s_put(w,0,0) in let b=utf8s_put(a,8,0) in
  let d=utf8s_put(b,16,0) in let e=utf8s_put(d,24,-1) in
  let f=utf8s_put(e,32,-1) in let g=utf8s_put(f,40,mode) in
  let z=std_utf8_stream_init(g+48) in
  let h=n==0 ? g+(z&0) : iterate(utf8r_step,n,g+(z&0),p,lo,hi) in
  let st=std_utf8_stream_finish(h+48) in
  let k=utf8s_put(h+(st&0),0,std_utf8_stream_offset(h+48)) in
  st<0 ? utf8r_status(k,st) :
  utf8r_finish_range(k,n,buf_u64(k,8),mode,lo,hi,out);

/// Look up half-open range [lo,hi) of zero-based Unicode scalar boundary indices in complete n-byte UTF8 input p.
/// w requires 136 disjoint writable bytes; out requires 16 disjoint writable bytes, relative byte start/end-exclusive.
/// Return 0 only for fully validated exact range incl empty/EOF, 1 beyond count, -1/-2/-3 decoder failure,
/// -4 invalid arguments, -5 internal invariant failure. Nonzero return preserves out; -4 also preserves w.
/// w+0/+8/+16 are consumed bytes/completed scalar count/status except after -4. Use actual return before reading out.
effect(mmap) fn std_utf8_view_scalar_range(w:int,p:int,n:int,lo:int,hi:int,out:int)->int =
  utf8r_scan(w,p,n,lo,hi,out,1);

/// Validate half-open UTF8 byte range [lo,hi) in complete n-byte input p, with NO rounding of endpoints.
/// Same workspace/result/status contract as std_utf8_view_scalar_range; return 2 for an interior byte endpoint.
/// Return 1 beyond n only after full valid EOF; parse failures take precedence over range bounds.
/// No nonzero status publishes either result word, including interior endpoints. Only rc0 permits use of output.
effect(mmap) fn std_utf8_view_byte_range(w:int,p:int,n:int,lo:int,hi:int,out:int)->int =
  utf8r_scan(w,p,n,lo,hi,out,2);
