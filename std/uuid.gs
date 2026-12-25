// Canonical GS Standard Library: std/uuid (ABI v1)
// RFC 4122/9562 strict UUID parse, version/variant validation & canonical lowercase format.
//
// Region ABI (>= 256 i32 words; caller input placed at offsets >= 128):
//   s[0..15]  : decoded 16 binary bytes
//   s[16..51] : canonical lowercase 36-byte ASCII output
//   s[64]     : ok (1=valid, 0=error)
//   s[65]     : err (0=ok, 1=format, 2=hex, 3=bad_region, 4=bad_version, 5=bad_variant)
//   s[66]     : version (high nibble of byte 6, 0..15)
//   s[67]     : variant (0=NCS, 1=RFC4122/9562, 2=Microsoft, 3=Future)
//   s[68]     : is_nil (1 if all 16 bytes == 0)
//   s[69]     : is_max (1 if all 16 bytes == 255)
//   s[70]     : is_lower_canonical (1 if input matches lowercase canonical)
//   s[71]     : out_len (36 on ok, 0 on fail)
import std/hex
import std/char-class

fn std_uuid_str_len() -> int = 36;
fn std_uuid_is_dash_pos(i:int) -> int = (i == 8 || i == 13 || i == 18 || i == 23) ? 1 : 0;
fn std_uuid_version_valid(v:int) -> int = (v >= 1 && v <= 8) ? 1 : 0;
fn std_uuid_err_ok() -> int = 0;
fn std_uuid_err_format() -> int = 1;
fn std_uuid_err_hex() -> int = 2;

// ---- Byte-stream RFC 4122/9562 UUID engine ----

fn std_uuid_fail(s:ints, err:int) -> ints =
  ints_set(ints_set(ints_set(s, 64, 0), 65, err), 71, 0);

fn std_uuid_pos_to_nibble_idx(i:int) -> int =
  i < 8 ? i :
  (i < 13 ? i - 1 :
  (i < 18 ? i - 2 :
  (i < 23 ? i - 3 : i - 4)));

fn std_uuid_variant_of(b8:int) -> int =
  (b8 & 128) == 0 ? 0 :
  ((b8 & 192) == 128 ? 1 :
  ((b8 & 224) == 192 ? 2 : 3));

fn std_uuid_parse_step(s:ints, i:int, off:int) -> ints =
  ints_get(s, 65, 0) != 0 ? s :
  let ch = ints_get(s, off + i, -1) in
  std_uuid_is_dash_pos(i) == 1 ? (
    ch == 45 ? ints_set(s, 16 + i, 45) : std_uuid_fail(s, 1)
  ) : (
    let n = std_hex_nibble_val(ch) in
    n < 0 ? std_uuid_fail(s, 2) :
    let lo = std_hex_encode_nibble_lo(n) in
    let s1 = ints_set(s, 16 + i, lo) in
    let s2 = ch != lo ? ints_set(s1, 70, 0) : s1 in
    let ni = std_uuid_pos_to_nibble_idx(i) in
    let bi = ni / 2 in
    (ni % 2) == 0 ? ints_set(s2, bi, n * 16) :
      ints_set(s2, bi, ints_get(s2, bi, 0) + n)
  );

fn std_uuid_classify_step(s:ints, i:int) -> ints =
  let b = ints_get(s, i, 0) in
  let s1 = b != 0 ? ints_set(s, 68, 0) : s in
  b != 255 ? ints_set(s1, 69, 0) : s1;

fn std_uuid_finalize(s:ints) -> ints =
  let s1 = ints_set(ints_set(s, 68, 1), 69, 1) in
  let s2 = iterate(std_uuid_classify_step, 16, s1) in
  let b6 = ints_get(s2, 6, 0) in
  let b8 = ints_get(s2, 8, 0) in
  let s3 = ints_set(s2, 66, (b6 >> 4) & 15) in
  let s4 = ints_set(s3, 67, std_uuid_variant_of(b8)) in
  ints_set(ints_set(ints_set(s4, 64, 1), 65, 0), 71, 36);

fn std_uuid_parse_run(s:ints, off:int, len:int) -> ints =
  ints_len(s) < 128 ? std_uuid_fail(s, 3) :
  (off < 128 || off + len > ints_len(s)) ? std_uuid_fail(s, 3) :
  len != 36 ? std_uuid_fail(s, 1) :
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 64, 0), 65, 0), 70, 1), 71, 0) in
  let s1 = iterate(std_uuid_parse_step, 36, s0, off) in
  ints_get(s1, 65, 0) != 0 ? s1 : std_uuid_finalize(s1);

fn std_uuid_parse_strict_rfc_run(s:ints, off:int, len:int) -> ints =
  let s1 = std_uuid_parse_run(s, off, len) in
  ints_get(s1, 64, 0) != 1 ? s1 :
  (ints_get(s1, 68, 0) == 1 || ints_get(s1, 69, 0) == 1) ? s1 :
  std_uuid_version_valid(ints_get(s1, 66, 0)) != 1 ? std_uuid_fail(s1, 4) :
  ints_get(s1, 67, 0) != 1 ? std_uuid_fail(s1, 5) : s1;

fn std_uuid_fmt_step(s:ints, i:int, bin_off:int) -> ints =
  ints_get(s, 65, 0) != 0 ? s :
  let b = ints_get(s, bin_off + i, -1) in
  (b < 0 || b > 255) ? std_uuid_fail(s, 2) :
  let s1 = ints_set(s, i, b) in
  let hi = std_hex_encode_nibble_lo((b >> 4) & 15) in
  let lo = std_hex_encode_nibble_lo(b & 15) in
  let p = i < 4 ? i * 2 :
          (i < 6 ? i * 2 + 1 :
          (i < 8 ? i * 2 + 2 :
          (i < 10 ? i * 2 + 3 : i * 2 + 4))) in
  ints_set(ints_set(s1, 16 + p, hi), 16 + p + 1, lo);

fn std_uuid_format_bytes_run(s:ints, bin_off:int) -> ints =
  (ints_len(s) < 128 || bin_off < 128 || bin_off + 16 > ints_len(s)) ? std_uuid_fail(s, 3) :
  let s0 = ints_set(ints_set(ints_set(s, 64, 0), 65, 0), 70, 1) in
  let sd = ints_set(ints_set(ints_set(ints_set(s0, 24, 45), 29, 45), 34, 45), 39, 45) in
  let s1 = iterate(std_uuid_fmt_step, 16, sd, bin_off) in
  ints_get(s1, 65, 0) != 0 ? s1 : std_uuid_finalize(s1);
fn std_uuid_variant_rfc4122(b8:int) -> int =
  std_cc_is_cont_byte(b8);
