// Standalone Pure-GS Zero-Libc RFC 9562 UUID, ULID & Canonical Base64url/Base32/Base58 Gate
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, iterate only).
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16007]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (42)
//   s[16002] = checks_total (42)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = uuid_ok (1 = checks 1..14 PASS)
//   s[16005] = ulid_ok (1 = checks 15..24 PASS)
//   s[16006] = codec_ok (1 = checks 25..42 PASS)
//   s[16007] = magic (1431652676 = 0x55554944 "UUID")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (1..42)
//
// Error codes in s[2]:
//   0  = OK
//   1  = BAD_LEN
//   2  = BAD_HYPHEN
//   3  = BAD_CASE_OR_CHAR
//   4  = BAD_VERSION
//   5  = BAD_VARIANT
//   6  = ULID_AMBIGUOUS_CHAR (I/L/O/U)
//   7  = ULID_OVERFLOW (> 7ZZZZZZZZZZZZZZZZZZZZZZZZZ)
//   8  = BAD_PADDING
//   9  = NONZERO_PAD_BITS (malleability)
//   10 = BAD_ALPHABET

import std/binary

// ---- Helpers: memory clear / copy / compare ----

fn clr_step(s:ints, i:int, base:int) -> ints =
  ints_set(s, base + i, 0);

fn mem_clear(s:ints, base:int, n:int) -> ints =
  iterate(clr_step, n, s, base);

fn cpy_step(s:ints, i:int, dst:int, src:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0));

fn mem_copy(s:ints, dst:int, src:int, n:int) -> ints =
  iterate(cpy_step, n, s, dst, src);

fn cmp_step(s:ints, i:int, a:int, b:int) -> ints =
  let x = ints_get(s, a + i, 0) in
  let y = ints_get(s, b + i, 0) in
  x == y ? s : ints_set(s, 10, 0);

fn mem_eq(s:ints, a:int, b:int, n:int) -> ints =
  let s0 = ints_set(s, 10, 1) in
  iterate(cmp_step, n, s0, a, b);

fn set_err(s:ints, code:int) -> ints =
  ints_set(ints_set(s, 0, 0), 2, code);

fn set_chk(s:ints, cid:int, ok:int) -> ints =
  ints_set(s, 4096 + cid - 1, ok);

// ---- Character predicates & tables ----

fn hex_val_lc(c:int) -> int =
  c >= 48 && c <= 57 ? c - 48 :
  (c >= 97 && c <= 102 ? c - 87 : -1);

fn hex_char_lc(v:int) -> int =
  v >= 0 && v <= 9 ? 48 + v : 87 + v;

fn crock_val(c:int) -> int =
  c >= 48 && c <= 57 ? c - 48 :
  (c >= 65 && c <= 72 ? c - 55 :
  (c == 74 ? 18 :
  (c == 75 ? 19 :
  (c == 77 ? 20 :
  (c == 78 ? 21 :
  (c >= 80 && c <= 84 ? c - 58 :
  (c >= 86 && c <= 90 ? c - 59 :
  (c == 73 || c == 76 || c == 79 || c == 85 ? -2 : -1))))))));

fn crock_char(v:int) -> int =
  v < 10 ? 48 + v :
  (v < 18 ? 55 + v :
  (v == 18 ? 74 :
  (v == 19 ? 75 :
  (v == 20 ? 77 :
  (v == 21 ? 78 :
  (v < 27 ? 58 + v : 59 + v))))));

fn b64u_val(c:int) -> int =
  c >= 65 && c <= 90 ? c - 65 :
  (c >= 97 && c <= 122 ? c - 71 :
  (c >= 48 && c <= 57 ? c + 4 :
  (c == 45 ? 62 :
  (c == 95 ? 63 : -1))));

fn b64u_char(v:int) -> int =
  v < 26 ? 65 + v :
  (v < 52 ? 71 + v :
  (v < 62 ? v - 4 :
  (v == 62 ? 45 : 95)));

fn b32_val(c:int) -> int =
  c >= 65 && c <= 90 ? c - 65 :
  (c >= 50 && c <= 55 ? c - 24 : -1);

fn b32_char(v:int) -> int =
  v < 26 ? 65 + v : 24 + v;

fn b58_val(c:int) -> int =
  c >= 49 && c <= 57 ? c - 49 :
  (c >= 65 && c <= 72 ? c - 56 :
  (c >= 74 && c <= 78 ? c - 57 :
  (c >= 80 && c <= 90 ? c - 58 :
  (c >= 97 && c <= 107 ? c - 64 :
  (c >= 109 && c <= 122 ? c - 65 : -1)))));

fn b58_char(v:int) -> int =
  v < 9 ? 49 + v :
  (v < 17 ? 56 + v :
  (v < 22 ? 57 + v :
  (v < 33 ? 58 + v :
  (v < 44 ? 64 + v : 65 + v))));

// ---- Pure-GS 128-bit (16-byte) unsigned compare ----

fn cmp16_step(s:ints, i:int, a:int, b:int) -> ints =
  let done = ints_get(s, 9, 0) in
  done != 0 ? s :
  let x = ints_get(s, a + i, 0) in
  let y = ints_get(s, b + i, 0) in
  x < y ? ints_set(s, 9, -1) :
  (x > y ? ints_set(s, 9, 1) : s);

fn cmp16(s:ints, a:int, b:int) -> ints =
  let s0 = ints_set(s, 9, 0) in
  iterate(cmp16_step, 16, s0, a, b);

// ---- RFC 9562 UUID parser & canonical encoder ----

fn uuid_nib_step(s:ints, i:int, base:int, out:int) -> ints =
  let err = ints_get(s, 2, 0) in
  err != 0 ? s :
  let pos = i < 8 ? i :
            (i < 12 ? i + 1 :
            (i < 16 ? i + 2 :
            (i < 20 ? i + 3 : i + 4))) in
  let c = ints_get(s, base + pos, 0) in
  let v = hex_val_lc(c) in
  v < 0 ? set_err(s, 3) :
  let bi = i / 2 in
  let cur = ints_get(s, out + bi, 0) in
  let nv = (i % 2) == 0 ? (v * 16) : (cur + v) in
  ints_set(s, out + bi, nv);

fn uuid_chk_all(s:ints, i:int, out:int, target:int) -> ints =
  ints_get(s, out + i, 0) == target ? s : ints_set(s, 10, 0);

fn uuid_finish_meta(s:ints, out:int) -> ints =
  let s0 = ints_set(s, 10, 1) in
  let s1 = iterate(uuid_chk_all, 16, s0, out, 0) in
  let is_nil = ints_get(s1, 10, 0) in
  let s2 = ints_set(s1, 10, 1) in
  let s3 = iterate(uuid_chk_all, 16, s2, out, 255) in
  let is_max = ints_get(s3, 10, 0) in
  let b6 = ints_get(s3, out + 6, 0) in
  let b8 = ints_get(s3, out + 8, 0) in
  let ver = b6 / 16 in
  let vari = b8 / 64 in
  let t0 = ints_get(s3, out + 0, 0) in
  let t1 = ints_get(s3, out + 1, 0) in
  let t2 = ints_get(s3, out + 2, 0) in
  let t3 = ints_get(s3, out + 3, 0) in
  let t4 = ints_get(s3, out + 4, 0) in
  let t5 = ints_get(s3, out + 5, 0) in
  let ts_hi16 = (t0 * 256) + t1 in
  let ts_mid16 = (t2 * 256) + t3 in
  let ts_lo16 = (t4 * 256) + t5 in
  let s4 = ints_set(ints_set(ints_set(ints_set(s3, 3, ver), 4, vari), 5, is_nil), 6, is_max) in
  let s5 = ints_set(ints_set(ints_set(s4, 7, ts_hi16), 11, ts_mid16), 8, ts_lo16) in
  is_nil == 1 || is_max == 1 ? ints_set(s5, 0, 1) :
  (ver != 1 && ver != 4 && ver != 7 && ver != 8 ? set_err(s5, 4) :
  (vari != 2 ? set_err(s5, 5) : ints_set(s5, 0, 1)));

fn uuid_parse(s:ints, base:int, len:int, out:int) -> ints =
  let s0 = mem_clear(ints_set(ints_set(ints_set(s, 0, 0), 2, 0), 1, 0), out, 16) in
  len != 36 ? set_err(s0, 1) :
  (ints_get(s0, base + 8, 0) != 45 ||
   ints_get(s0, base + 13, 0) != 45 ||
   ints_get(s0, base + 18, 0) != 45 ||
   ints_get(s0, base + 23, 0) != 45 ? set_err(s0, 2) :
  let s1 = iterate(uuid_nib_step, 32, s0, base, out) in
  ints_get(s1, 2, 0) != 0 ? s1 : uuid_finish_meta(s1, out));

fn uuid_enc_step(s:ints, i:int, src:int, dst:int) -> ints =
  let b = ints_get(s, src + i, 0) in
  let hi = hex_char_lc(b / 16) in
  let lo = hex_char_lc(b % 16) in
  let pos = i < 4 ? i * 2 :
            (i < 6 ? i * 2 + 1 :
            (i < 8 ? i * 2 + 2 :
            (i < 10 ? i * 2 + 3 : i * 2 + 4))) in
  ints_set(ints_set(s, dst + pos, hi), dst + pos + 1, lo);

fn uuid_encode(s:ints, src:int, dst:int) -> ints =
  let s0 = iterate(uuid_enc_step, 16, s, src, dst) in
  let s1 = ints_set(ints_set(s0, dst + 8, 45), dst + 13, 45) in
  let s2 = ints_set(ints_set(s1, dst + 18, 45), dst + 23, 45) in
  ints_set(s2, 1, 36);

// ---- ULID (Crockford Base32, 26 chars -> 16 bytes) ----

fn ulid_dec_step(s:ints, i:int, base:int, out:int) -> ints =
  let err = ints_get(s, 2, 0) in
  err != 0 ? s :
  let c = ints_get(s, base + i, 0) in
  let v = crock_val(c) in
  v == -2 ? set_err(s, 6) :
  (v < 0 ? set_err(s, 3) :
  let acc = (ints_get(s, 16, 0) * 32) + v in
  let bits = ints_get(s, 17, 0) + 5 in
  bits >= 8 ?
    let nbits = bits - 8 in
    let sh = nbits == 0 ? 1 : (nbits == 1 ? 2 : (nbits == 2 ? 4 : (nbits == 3 ? 8 : (nbits == 4 ? 16 : (nbits == 5 ? 32 : 64))))) in
    let bv = (acc / sh) % 256 in
    let nacc = acc % sh in
    let nout = ints_get(s, 19, 0) in
    ints_set(ints_set(ints_set(ints_set(s, out + nout, bv), 19, nout + 1), 16, nacc), 17, nbits)
  : ints_set(ints_set(s, 16, acc), 17, bits));

fn ulid_finish_meta(s:ints, out:int) -> ints =
  let t0 = ints_get(s, out + 0, 0) in
  let t1 = ints_get(s, out + 1, 0) in
  let t2 = ints_get(s, out + 2, 0) in
  let t3 = ints_get(s, out + 3, 0) in
  let t4 = ints_get(s, out + 4, 0) in
  let t5 = ints_get(s, out + 5, 0) in
  let ts_hi16 = (t0 * 256) + t1 in
  let ts_mid16 = (t2 * 256) + t3 in
  let ts_lo16 = (t4 * 256) + t5 in
  ints_set(ints_set(ints_set(ints_set(s, 7, ts_hi16), 11, ts_mid16), 8, ts_lo16), 0, 1);

fn ulid_parse(s:ints, base:int, len:int, out:int) -> ints =
  let s0 = mem_clear(ints_set(ints_set(ints_set(s, 0, 0), 2, 0), 19, 0), out, 16) in
  len != 26 ? set_err(s0, 1) :
  let c0 = ints_get(s0, base, 0) in
  let v0 = crock_val(c0) in
  v0 == -2 ? set_err(s0, 6) :
  (v0 < 0 ? set_err(s0, 3) :
  (v0 > 7 ? set_err(s0, 7) :
  let s1 = ints_set(ints_set(s0, 16, v0), 17, 3) in
  let s2 = iterate(ulid_dec_step, 25, s1, base + 1, out) in
  ints_get(s2, 2, 0) != 0 ? s2 : ulid_finish_meta(s2, out)));

fn ulid_enc_step(s:ints, i:int, src:int, dst:int) -> ints =
  let bv = ints_get(s, src + i, 0) in
  let acc = (ints_get(s, 16, 0) * 256) + bv in
  let bits = ints_get(s, 17, 0) + 8 in
  bits >= 10 ?
    let b1 = bits - 5 in
    let sh1 = b1 == 5 ? 32 : (b1 == 6 ? 64 : (b1 == 7 ? 128 : (b1 == 8 ? 256 : (b1 == 9 ? 512 : 1024)))) in
    let v1 = (acc / sh1) % 32 in
    let a1 = acc % sh1 in
    let b2 = b1 - 5 in
    let sh2 = b2 == 0 ? 1 : (b2 == 1 ? 2 : (b2 == 2 ? 4 : (b2 == 3 ? 8 : 16))) in
    let v2 = (a1 / sh2) % 32 in
    let a2 = a1 % sh2 in
    let nout = ints_get(s, 19, 0) in
    let s1 = ints_set(ints_set(s, dst + nout, crock_char(v1)), dst + nout + 1, crock_char(v2)) in
    ints_set(ints_set(ints_set(s1, 19, nout + 2), 16, a2), 17, b2)
  :
    let b1 = bits - 5 in
    let sh1 = b1 == 0 ? 1 : (b1 == 1 ? 2 : (b1 == 2 ? 4 : (b1 == 3 ? 8 : 16))) in
    let v1 = (acc / sh1) % 32 in
    let a1 = acc % sh1 in
    let nout = ints_get(s, 19, 0) in
    ints_set(ints_set(ints_set(ints_set(s, dst + nout, crock_char(v1)), 19, nout + 1), 16, a1), 17, b1);

fn ulid_encode(s:ints, src:int, dst:int) -> ints =
  // First 3 bits of byte 0 -> first char (0..7)
  let s0 = ints_set(ints_set(ints_set(s, 16, 0), 17, 2), 19, 0) in
  let s1 = iterate(ulid_enc_step, 16, s0, src, dst) in
  ints_set(s1, 1, 26);

// ---- Canonical Base64url (RFC 4648 §5) ----

fn b64u_enc_step(s:ints, i:int, src:int, len:int, dst:int) -> ints =
  let bi = i * 3 in
  bi >= len ? s :
  let b0 = ints_get(s, src + bi, 0) in
  let rem = len - bi in
  let b1 = rem > 1 ? ints_get(s, src + bi + 1, 0) : 0 in
  let b2 = rem > 2 ? ints_get(s, src + bi + 2, 0) : 0 in
  let c0 = b64u_char(b0 / 4) in
  let c1 = b64u_char(((b0 % 4) * 16) + (b1 / 16)) in
  let c2 = b64u_char(((b1 % 16) * 4) + (b2 / 64)) in
  let c3 = b64u_char(b2 % 64) in
  let nout = ints_get(s, 19, 0) in
  let s1 = ints_set(ints_set(s, dst + nout, c0), dst + nout + 1, c1) in
  rem == 1 ? ints_set(s1, 19, nout + 2) :
  (rem == 2 ? ints_set(ints_set(s1, dst + nout + 2, c2), 19, nout + 3) :
  ints_set(ints_set(ints_set(s1, dst + nout + 2, c2), dst + nout + 3, c3), 19, nout + 4));

fn b64u_encode(s:ints, src:int, len:int, dst:int, pad:int) -> ints =
  let groups = (len + 2) / 3 in
  let s0 = ints_set(s, 19, 0) in
  let s1 = iterate(b64u_enc_step, groups, s0, src, len, dst) in
  let nout = ints_get(s1, 19, 0) in
  pad == 0 ? ints_set(s1, 1, nout) :
  let m = nout % 4 in
  m == 0 ? ints_set(s1, 1, nout) :
  (m == 2 ? ints_set(ints_set(ints_set(s1, dst + nout, 61), dst + nout + 1, 61), 1, nout + 2) :
  ints_set(ints_set(s1, dst + nout, 61), 1, nout + 1));

fn b64u_dec_step(s:ints, i:int, src:int, ulen:int, dst:int) -> ints =
  let err = ints_get(s, 2, 0) in
  err != 0 ? s :
  let gi = i * 4 in
  let rem = ulen - gi in
  let c0 = ints_get(s, src + gi, 0) in
  let c1 = ints_get(s, src + gi + 1, 0) in
  let v0 = b64u_val(c0) in
  let v1 = b64u_val(c1) in
  v0 < 0 || v1 < 0 ? set_err(s, 10) :
  let nout = ints_get(s, 19, 0) in
  rem == 2 ?
    ((v1 % 16) != 0 ? set_err(s, 9) :
    ints_set(ints_set(s, dst + nout, (v0 * 4) + (v1 / 16)), 19, nout + 1))
  :
    let c2 = ints_get(s, src + gi + 2, 0) in
    let v2 = b64u_val(c2) in
    v2 < 0 ? set_err(s, 10) :
    (rem == 3 ?
      ((v2 % 4) != 0 ? set_err(s, 9) :
      let s1 = ints_set(s, dst + nout, (v0 * 4) + (v1 / 16)) in
      let s2 = ints_set(s1, dst + nout + 1, ((v1 % 16) * 16) + (v2 / 4)) in
      ints_set(s2, 19, nout + 2))
    :
      let c3 = ints_get(s, src + gi + 3, 0) in
      let v3 = b64u_val(c3) in
      v3 < 0 ? set_err(s, 10) :
      let s1 = ints_set(s, dst + nout, (v0 * 4) + (v1 / 16)) in
      let s2 = ints_set(s1, dst + nout + 1, ((v1 % 16) * 16) + (v2 / 4)) in
      let s3 = ints_set(s2, dst + nout + 2, ((v2 % 4) * 64) + v3) in
      ints_set(s3, 19, nout + 3));

fn b64u_decode(s:ints, src:int, len:int, dst:int, expect_pad:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 0, 0), 2, 0), 1, 0), 19, 0) in
  let p1 = len > 0 && ints_get(s0, src + len - 1, 0) == 61 ? 1 : 0 in
  let p2 = len > 1 && p1 == 1 && ints_get(s0, src + len - 2, 0) == 61 ? 1 : 0 in
  let pc = p1 + p2 in
  let ulen = len - pc in
  expect_pad == 1 && (len % 4) != 0 ? set_err(s0, 8) :
  (expect_pad == 0 && pc != 0 ? set_err(s0, 8) :
  ((ulen % 4) == 1 ? set_err(s0, 1) :
  (expect_pad == 1 && pc > 2 ? set_err(s0, 8) :
  let groups = (ulen + 3) / 4 in
  let s1 = iterate(b64u_dec_step, groups, s0, src, ulen, dst) in
  ints_get(s1, 2, 0) != 0 ? s1 :
  ints_set(ints_set(s1, 0, 1), 1, ints_get(s1, 19, 0)))));

// ---- Canonical Base32 (RFC 4648 §6) ----

fn b32_enc_byte_step(s:ints, i:int, src:int, dst:int) -> ints =
  let bv = ints_get(s, src + i, 0) in
  let acc = (ints_get(s, 16, 0) * 256) + bv in
  let bits = ints_get(s, 17, 0) + 8 in
  bits >= 10 ?
    let b1 = bits - 5 in
    let sh1 = b1 == 5 ? 32 : (b1 == 6 ? 64 : (b1 == 7 ? 128 : (b1 == 8 ? 256 : 512))) in
    let v1 = (acc / sh1) % 32 in
    let a1 = acc % sh1 in
    let b2 = b1 - 5 in
    let sh2 = b2 == 0 ? 1 : (b2 == 1 ? 2 : (b2 == 2 ? 4 : (b2 == 3 ? 8 : 16))) in
    let v2 = (a1 / sh2) % 32 in
    let a2 = a1 % sh2 in
    let nout = ints_get(s, 19, 0) in
    let s1 = ints_set(ints_set(s, dst + nout, b32_char(v1)), dst + nout + 1, b32_char(v2)) in
    ints_set(ints_set(ints_set(s1, 19, nout + 2), 16, a2), 17, b2)
  :
    let b1 = bits - 5 in
    let sh1 = b1 == 0 ? 1 : (b1 == 1 ? 2 : (b1 == 2 ? 4 : (b1 == 3 ? 8 : 16))) in
    let v1 = (acc / sh1) % 32 in
    let a1 = acc % sh1 in
    let nout = ints_get(s, 19, 0) in
    ints_set(ints_set(ints_set(ints_set(s, dst + nout, b32_char(v1)), 19, nout + 1), 16, a1), 17, b1);

fn b32_pad_step(s:ints, i:int, dst:int, start:int) -> ints =
  ints_set(s, dst + start + i, 61);

fn b32_encode(s:ints, src:int, len:int, dst:int, pad:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(s, 16, 0), 17, 0), 19, 0) in
  let s1 = iterate(b32_enc_byte_step, len, s0, src, dst) in
  let rem_bits = ints_get(s1, 17, 0) in
  let acc = ints_get(s1, 16, 0) in
  let nout = ints_get(s1, 19, 0) in
  let s2 = rem_bits > 0 ?
    let sh = rem_bits == 1 ? 16 : (rem_bits == 2 ? 8 : (rem_bits == 3 ? 4 : 2)) in
    ints_set(ints_set(s1, dst + nout, b32_char((acc * sh) % 32)), 19, nout + 1)
  : s1 in
  let ulen = ints_get(s2, 19, 0) in
  pad == 0 ? ints_set(s2, 1, ulen) :
  let m = ulen % 8 in
  m == 0 ? ints_set(s2, 1, ulen) :
  let pc = 8 - m in
  ints_set(iterate(b32_pad_step, pc, s2, dst, ulen), 1, ulen + pc);

fn b32_dec_step(s:ints, i:int, src:int, dst:int) -> ints =
  let err = ints_get(s, 2, 0) in
  err != 0 ? s :
  let c = ints_get(s, src + i, 0) in
  let v = b32_val(c) in
  v < 0 ? set_err(s, 10) :
  let acc = (ints_get(s, 16, 0) * 32) + v in
  let bits = ints_get(s, 17, 0) + 5 in
  bits >= 8 ?
    let nbits = bits - 8 in
    let sh = nbits == 0 ? 1 : (nbits == 1 ? 2 : (nbits == 2 ? 4 : (nbits == 3 ? 8 : (nbits == 4 ? 16 : (nbits == 5 ? 32 : 64))))) in
    let bv = (acc / sh) % 256 in
    let nacc = acc % sh in
    let nout = ints_get(s, 19, 0) in
    ints_set(ints_set(ints_set(ints_set(s, dst + nout, bv), 19, nout + 1), 16, nacc), 17, nbits)
  : ints_set(ints_set(s, 16, acc), 17, bits);

fn b32_count_pad(s:ints, i:int, src:int, len:int) -> ints =
  let stop = ints_get(s, 20, 0) in
  stop != 0 ? s :
  ints_get(s, src + len - 1 - i, 0) == 61 ?
    ints_set(s, 14, ints_get(s, 14, 0) + 1)
  : ints_set(s, 20, 1);

fn b32_decode(s:ints, src:int, len:int, dst:int, expect_pad:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 0), 2, 0), 1, 0), 14, 0), 20, 0) in
  let s1 = iterate(b32_count_pad, len, s0, src, len) in
  let pc = ints_get(s1, 14, 0) in
  let ulen = len - pc in
  let um = ulen % 8 in
  expect_pad == 1 && (len % 8) != 0 ? set_err(s1, 8) :
  (expect_pad == 0 && pc != 0 ? set_err(s1, 8) :
  (um == 1 || um == 3 || um == 6 ? set_err(s1, 1) :
  let s2 = ints_set(ints_set(ints_set(s1, 16, 0), 17, 0), 19, 0) in
  let s3 = iterate(b32_dec_step, ulen, s2, src, dst) in
  ints_get(s3, 2, 0) != 0 ? s3 :
  (ints_get(s3, 16, 0) != 0 ? set_err(s3, 9) :
  ints_set(ints_set(s3, 0, 1), 1, ints_get(s3, 19, 0)))));

// ---- Canonical Base58 (Bitcoin alphabet) ----

fn b58_cnt_lz_b(s:ints, i:int, src:int) -> ints =
  ints_get(s, 20, 0) != 0 ? s :
  ints_get(s, src + i, 0) == 0 ? ints_set(s, 15, ints_get(s, 15, 0) + 1) :
  ints_set(s, 20, 1);

fn b58_cnt_lz_c(s:ints, i:int, src:int) -> ints =
  ints_get(s, 20, 0) != 0 ? s :
  ints_get(s, src + i, 0) == 49 ? ints_set(s, 15, ints_get(s, 15, 0) + 1) :
  ints_set(s, 20, 1);

fn b58_mul256_step(s:ints, j:int) -> ints =
  let k = 63 - j in
  let d = ints_get(s, 500 + k, 0) in
  let carry = ints_get(s, 16, 0) in
  let t = (d * 256) + carry in
  ints_set(ints_set(s, 500 + k, t % 58), 16, t / 58);

fn b58_enc_byte_step(s:ints, i:int, src:int) -> ints =
  let bv = ints_get(s, src + i, 0) in
  let s0 = ints_set(s, 16, bv) in
  iterate(b58_mul256_step, 64, s0);

fn b58_find_start(s:ints, i:int) -> ints =
  ints_get(s, 20, 0) != 0 ? s :
  ints_get(s, 500 + i, 0) != 0 ? ints_set(ints_set(s, 18, i), 20, 1) : s;

fn b58_emit_ones(s:ints, i:int, dst:int) -> ints =
  ints_set(s, dst + i, 49);

fn b58_emit_digits(s:ints, i:int, dst:int, lz:int, st:int) -> ints =
  ints_set(s, dst + lz + i, b58_char(ints_get(s, 500 + st + i, 0)));

fn b58_encode(s:ints, src:int, len:int, dst:int) -> ints =
  let s0 = mem_clear(ints_set(ints_set(ints_set(s, 15, 0), 20, 0), 18, 64), 500, 64) in
  let s1 = iterate(b58_cnt_lz_b, len, s0, src) in
  let lz = ints_get(s1, 15, 0) in
  let s2 = iterate(b58_enc_byte_step, len, s1, src) in
  let s3 = ints_set(s2, 20, 0) in
  let s4 = iterate(b58_find_start, 64, s3) in
  let st = ints_get(s4, 18, 0) in
  let nd = 64 - st in
  let s5 = iterate(b58_emit_ones, lz, s4, dst) in
  let s6 = iterate(b58_emit_digits, nd, s5, dst, lz, st) in
  ints_set(s6, 1, lz + nd);

fn b58_mul58_step(s:ints, j:int) -> ints =
  let k = 63 - j in
  let d = ints_get(s, 500 + k, 0) in
  let carry = ints_get(s, 16, 0) in
  let t = (d * 58) + carry in
  ints_set(ints_set(s, 500 + k, t % 256), 16, t / 256);

fn b58_dec_char_step(s:ints, i:int, src:int) -> ints =
  let err = ints_get(s, 2, 0) in
  err != 0 ? s :
  let c = ints_get(s, src + i, 0) in
  let v = b58_val(c) in
  v < 0 ? set_err(s, 10) :
  let s0 = ints_set(s, 16, v) in
  iterate(b58_mul58_step, 64, s0);

fn b58_emit_zeros(s:ints, i:int, dst:int) -> ints =
  ints_set(s, dst + i, 0);

fn b58_emit_bytes(s:ints, i:int, dst:int, lz:int, st:int) -> ints =
  ints_set(s, dst + lz + i, ints_get(s, 500 + st + i, 0));

fn b58_decode(s:ints, src:int, len:int, dst:int) -> ints =
  let s0 = mem_clear(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 0), 2, 0), 15, 0), 20, 0), 18, 64), 500, 64) in
  let s1 = iterate(b58_cnt_lz_c, len, s0, src) in
  let lz = ints_get(s1, 15, 0) in
  let s2 = iterate(b58_dec_char_step, len, s1, src) in
  ints_get(s2, 2, 0) != 0 ? s2 :
  let s3 = ints_set(s2, 20, 0) in
  let s4 = iterate(b58_find_start, 64, s3) in
  let st = ints_get(s4, 18, 0) in
  let nd = 64 - st in
  let s5 = iterate(b58_emit_zeros, lz, s4, dst) in
  let s6 = iterate(b58_emit_bytes, nd, s5, dst, lz, st) in
  ints_set(ints_set(s6, 0, 1), 1, lz + nd);

// ---- Helper to write ASCII strings into scratch buffer ----

fn w1(s:ints, b:int, i:int, c:int) -> ints = ints_set(s, b + i, c);

fn put_uuid_v4(s:ints, b:int) -> ints =
  // "550e8400-e29b-41d4-a716-446655440000"
  let s1 = w1(w1(w1(w1(w1(w1(w1(w1(w1(s, b,0,53), b,1,53), b,2,48), b,3,101), b,4,56), b,5,52), b,6,48), b,7,48), b,8,45) in
  let s2 = w1(w1(w1(w1(w1(w1(w1(w1(w1(s1, b,9,101), b,10,50), b,11,57), b,12,98), b,13,45), b,14,52), b,15,49), b,16,100), b,17,52) in
  let s3 = w1(w1(w1(w1(w1(w1(w1(w1(w1(s2, b,18,45), b,19,97), b,20,55), b,21,49), b,22,54), b,23,45), b,24,52), b,25,52), b,26,54) in
  w1(w1(w1(w1(w1(w1(w1(w1(w1(s3, b,27,54), b,28,53), b,29,53), b,30,52), b,31,52), b,32,48), b,33,48), b,34,48), b,35,48);

fn put_uuid_v1(s:ints, b:int) -> ints =
  // "6ba7b810-9dad-11d1-80b4-00c04fd430c8"
  let s1 = w1(w1(w1(w1(w1(w1(w1(w1(w1(s, b,0,54), b,1,98), b,2,97), b,3,55), b,4,98), b,5,56), b,6,49), b,7,48), b,8,45) in
  let s2 = w1(w1(w1(w1(w1(w1(w1(w1(w1(s1, b,9,57), b,10,100), b,11,97), b,12,100), b,13,45), b,14,49), b,15,49), b,16,100), b,17,49) in
  let s3 = w1(w1(w1(w1(w1(w1(w1(w1(w1(s2, b,18,45), b,19,56), b,20,48), b,21,98), b,22,52), b,23,45), b,24,48), b,25,48), b,26,99) in
  w1(w1(w1(w1(w1(w1(w1(w1(w1(s3, b,27,48), b,28,52), b,29,102), b,30,100), b,31,52), b,32,51), b,33,48), b,34,99), b,35,56);

fn put_uuid_v7_a(s:ints, b:int) -> ints =
  // "018f2b1c-8a00-7abc-8def-0123456789ab"
  let s1 = w1(w1(w1(w1(w1(w1(w1(w1(w1(s, b,0,48), b,1,49), b,2,56), b,3,102), b,4,50), b,5,98), b,6,49), b,7,99), b,8,45) in
  let s2 = w1(w1(w1(w1(w1(w1(w1(w1(w1(s1, b,9,56), b,10,97), b,11,48), b,12,48), b,13,45), b,14,55), b,15,97), b,16,98), b,17,99) in
  let s3 = w1(w1(w1(w1(w1(w1(w1(w1(w1(s2, b,18,45), b,19,56), b,20,100), b,21,101), b,22,102), b,23,45), b,24,48), b,25,49), b,26,50) in
  w1(w1(w1(w1(w1(w1(w1(w1(w1(s3, b,27,51), b,28,52), b,29,53), b,30,54), b,31,55), b,32,56), b,33,57), b,34,97), b,35,98);

fn put_uuid_v7_b(s:ints, b:int) -> ints =
  // "018f2b1c-8a01-7abc-8def-0123456789ab"
  let s1 = put_uuid_v7_a(s, b) in
  w1(s1, b, 12, 49);

fn put_uuid_v8(s:ints, b:int) -> ints =
  // "01234567-89ab-8cde-9f01-23456789abcd"
  let s1 = w1(w1(w1(w1(w1(w1(w1(w1(w1(s, b,0,48), b,1,49), b,2,50), b,3,51), b,4,52), b,5,53), b,6,54), b,7,55), b,8,45) in
  let s2 = w1(w1(w1(w1(w1(w1(w1(w1(w1(s1, b,9,56), b,10,57), b,11,97), b,12,98), b,13,45), b,14,56), b,15,99), b,16,100), b,17,101) in
  let s3 = w1(w1(w1(w1(w1(w1(w1(w1(w1(s2, b,18,45), b,19,57), b,20,102), b,21,48), b,22,49), b,23,45), b,24,50), b,25,51), b,26,52) in
  w1(w1(w1(w1(w1(w1(w1(w1(w1(s3, b,27,53), b,28,54), b,29,55), b,30,56), b,31,57), b,32,97), b,33,98), b,34,99), b,35,100);

fn fill_char_step(s:ints, i:int, b:int, c:int) -> ints =
  ints_set(s, b + i, c);

fn put_uuid_fill(s:ints, b:int, c:int) -> ints =
  let s0 = iterate(fill_char_step, 36, s, b, c) in
  let s1 = ints_set(ints_set(s0, b + 8, 45), b + 13, 45) in
  ints_set(ints_set(s1, b + 18, 45), b + 23, 45);

fn put_ulid_a(s:ints, b:int) -> ints =
  // "01ARZ3NDEKTSV4RRFFQ69G5FAV"
  let s1 = w1(w1(w1(w1(w1(w1(w1(w1(w1(s, b,0,48), b,1,49), b,2,65), b,3,82), b,4,90), b,5,51), b,6,78), b,7,68), b,8,69) in
  let s2 = w1(w1(w1(w1(w1(w1(w1(w1(w1(s1, b,9,75), b,10,84), b,11,83), b,12,86), b,13,52), b,14,82), b,15,82), b,16,70), b,17,70) in
  w1(w1(w1(w1(w1(w1(w1(w1(s2, b,18,81), b,19,54), b,20,57), b,21,71), b,22,53), b,23,70), b,24,65), b,25,86);

fn put_foobar(s:ints, b:int) -> ints =
  // "foobar"
  w1(w1(w1(w1(w1(w1(s, b,0,102), b,1,111), b,2,111), b,3,98), b,4,97), b,5,114);

// ---- Checks 1..14: RFC 9562 UUID ----

fn chk_01(s:ints) -> ints =
  let s0 = uuid_parse(put_uuid_v4(s, 240), 240, 36, 100) in
  let ok = ints_get(s0, 0, 0) == 1 && ints_get(s0, 3, 0) == 4 && ints_get(s0, 4, 0) == 2 ? 1 : 0 in
  set_chk(s0, 1, ok);

fn chk_02(s:ints) -> ints =
  let s0 = uuid_parse(put_uuid_v4(s, 240), 240, 36, 100) in
  let s1 = uuid_encode(s0, 100, 160) in
  let s2 = mem_eq(s1, 240, 160, 36) in
  set_chk(s2, 2, ints_get(s2, 10, 0) == 1 && ints_get(s2, 1, 0) == 36 ? 1 : 0);

fn chk_03(s:ints) -> ints =
  let s0 = uuid_parse(put_uuid_v1(s, 240), 240, 36, 100) in
  let ok = ints_get(s0, 0, 0) == 1 && ints_get(s0, 3, 0) == 1 && ints_get(s0, 4, 0) == 2 ? 1 : 0 in
  set_chk(s0, 3, ok);

fn chk_04(s:ints) -> ints =
  let s0 = uuid_parse(put_uuid_v7_a(s, 240), 240, 36, 100) in
  let ok = ints_get(s0, 0, 0) == 1 && ints_get(s0, 3, 0) == 7 && ints_get(s0, 4, 0) == 2 ? 1 : 0 in
  set_chk(s0, 4, ok);

fn chk_05(s:ints) -> ints =
  let s0 = uuid_parse(put_uuid_v7_a(s, 240), 240, 36, 100) in
  let ok = ints_get(s0, 7, 0) == 399 && ints_get(s0, 11, 0) == 11036 && ints_get(s0, 8, 0) == 35328 ? 1 : 0 in
  set_chk(s0, 5, ok);

fn chk_06(s:ints) -> ints =
  let s0 = uuid_parse(put_uuid_v8(s, 240), 240, 36, 100) in
  let ok = ints_get(s0, 0, 0) == 1 && ints_get(s0, 3, 0) == 8 && ints_get(s0, 4, 0) == 2 ? 1 : 0 in
  set_chk(s0, 6, ok);

fn chk_07(s:ints) -> ints =
  let s0 = uuid_parse(put_uuid_fill(s, 240, 48), 240, 36, 100) in
  let ok = ints_get(s0, 0, 0) == 1 && ints_get(s0, 5, 0) == 1 && ints_get(s0, 3, 0) == 0 ? 1 : 0 in
  set_chk(s0, 7, ok);

fn chk_08(s:ints) -> ints =
  let s0 = uuid_parse(put_uuid_fill(s, 240, 102), 240, 36, 100) in
  let ok = ints_get(s0, 0, 0) == 1 && ints_get(s0, 6, 0) == 1 && ints_get(s0, 3, 0) == 15 ? 1 : 0 in
  set_chk(s0, 8, ok);

fn chk_09(s:ints) -> ints =
  let s0 = uuid_parse(put_uuid_v7_a(s, 240), 240, 36, 100) in
  let s1 = uuid_parse(put_uuid_v7_b(s0, 240), 240, 36, 120) in
  let s2 = cmp16(s1, 100, 120) in
  let c1 = ints_get(s2, 9, 0) in
  let s3 = cmp16(s2, 100, 100) in
  let c2 = ints_get(s3, 9, 0) in
  let s4 = cmp16(s3, 120, 100) in
  let c3 = ints_get(s4, 9, 0) in
  set_chk(s4, 9, c1 == -1 && c2 == 0 && c3 == 1 ? 1 : 0);

fn chk_10(s:ints) -> ints =
  let s0 = uuid_parse(w1(put_uuid_v4(s, 240), 240, 3, 69), 240, 36, 100) in
  set_chk(s0, 10, ints_get(s0, 0, 0) == 0 && ints_get(s0, 2, 0) == 3 ? 1 : 0);

fn chk_11(s:ints) -> ints =
  let s0 = uuid_parse(w1(put_uuid_v4(s, 240), 240, 8, 48), 240, 36, 100) in
  set_chk(s0, 11, ints_get(s0, 0, 0) == 0 && ints_get(s0, 2, 0) == 2 ? 1 : 0);

fn chk_12(s:ints) -> ints =
  let s0 = uuid_parse(put_uuid_v4(s, 240), 240, 35, 100) in
  set_chk(s0, 12, ints_get(s0, 0, 0) == 0 && ints_get(s0, 2, 0) == 1 ? 1 : 0);

fn chk_13(s:ints) -> ints =
  // Bad variant 'c' (1100)
  let s0 = uuid_parse(w1(put_uuid_v4(s, 240), 240, 19, 99), 240, 36, 100) in
  set_chk(s0, 13, ints_get(s0, 0, 0) == 0 && ints_get(s0, 2, 0) == 5 ? 1 : 0);

fn chk_14(s:ints) -> ints =
  // Disallowed version '3'
  let s0 = uuid_parse(w1(put_uuid_v4(s, 240), 240, 14, 51), 240, 36, 100) in
  set_chk(s0, 14, ints_get(s0, 0, 0) == 0 && ints_get(s0, 2, 0) == 4 ? 1 : 0);

// ---- Checks 15..24: ULID ----

fn chk_15(s:ints) -> ints =
  let s0 = ulid_parse(put_ulid_a(s, 240), 240, 26, 100) in
  set_chk(s0, 15, ints_get(s0, 0, 0) == 1 && ints_get(s0, 2, 0) == 0 ? 1 : 0);

fn chk_16(s:ints) -> ints =
  let s0 = ulid_parse(put_ulid_a(s, 240), 240, 26, 100) in
  let s1 = ulid_encode(s0, 100, 160) in
  let s2 = mem_eq(s1, 240, 160, 26) in
  set_chk(s2, 16, ints_get(s2, 10, 0) == 1 && ints_get(s2, 1, 0) == 26 ? 1 : 0);

fn chk_17(s:ints) -> ints =
  // "7ZZZZZZZZZZZZZZZZZZZZZZZZZ" -> 16 bytes of 0xFF
  let s0 = w1(iterate(fill_char_step, 26, s, 240, 90), 240, 0, 55) in
  let s1 = ulid_parse(s0, 240, 26, 100) in
  let s2 = ints_set(s1, 10, 1) in
  let s3 = iterate(uuid_chk_all, 16, s2, 100, 255) in
  set_chk(s3, 17, ints_get(s3, 0, 0) == 1 && ints_get(s3, 10, 0) == 1 ? 1 : 0);

fn chk_18(s:ints) -> ints =
  // "00000000000000000000000000" -> 16 bytes of 0x00
  let s0 = iterate(fill_char_step, 26, s, 240, 48) in
  let s1 = ulid_parse(s0, 240, 26, 100) in
  let s2 = ints_set(s1, 10, 1) in
  let s3 = iterate(uuid_chk_all, 16, s2, 100, 0) in
  set_chk(s3, 18, ints_get(s3, 0, 0) == 1 && ints_get(s3, 10, 0) == 1 ? 1 : 0);

fn chk_19(s:ints) -> ints =
  let s0 = ulid_parse(put_ulid_a(s, 240), 240, 26, 100) in
  let s1 = ulid_parse(w1(put_ulid_a(s0, 240), 240, 25, 87), 240, 26, 120) in
  let s2 = cmp16(s1, 100, 120) in
  set_chk(s2, 19, ints_get(s2, 9, 0) == -1 ? 1 : 0);

fn chk_20(s:ints) -> ints =
  // Verify ULID timestamp 48-bit consistency between two parses with different random tail
  let s0 = ulid_parse(put_ulid_a(s, 240), 240, 26, 100) in
  let hi1 = ints_get(s0, 7, 0) in
  let mid1 = ints_get(s0, 11, 0) in
  let lo1 = ints_get(s0, 8, 0) in
  let s1 = ulid_parse(w1(put_ulid_a(s0, 240), 240, 25, 87), 240, 26, 120) in
  let hi2 = ints_get(s1, 7, 0) in
  let mid2 = ints_get(s1, 11, 0) in
  let lo2 = ints_get(s1, 8, 0) in
  set_chk(s1, 20, hi1 == hi2 && mid1 == mid2 && lo1 == lo2 && (hi1 > 0 || mid1 > 0 || lo1 > 0) ? 1 : 0);

fn chk_21(s:ints) -> ints =
  // Overflow: '8' at index 0
  let s0 = w1(iterate(fill_char_step, 26, s, 240, 48), 240, 0, 56) in
  let s1 = ulid_parse(s0, 240, 26, 100) in
  set_chk(s1, 21, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 7 ? 1 : 0);

fn chk_22(s:ints) -> ints =
  // Ambiguous chars: I(73), L(76), O(79), U(85)
  let s0 = ulid_parse(w1(put_ulid_a(s, 240), 240, 5, 73), 240, 26, 100) in
  let r0 = ints_get(s0, 0, 0) == 0 && ints_get(s0, 2, 0) == 6 ? 1 : 0 in
  let s1 = ulid_parse(w1(put_ulid_a(s0, 240), 240, 5, 76), 240, 26, 100) in
  let r1 = ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 6 ? 1 : 0 in
  let s2 = ulid_parse(w1(put_ulid_a(s1, 240), 240, 5, 79), 240, 26, 100) in
  let r2 = ints_get(s2, 0, 0) == 0 && ints_get(s2, 2, 0) == 6 ? 1 : 0 in
  let s3 = ulid_parse(w1(put_ulid_a(s2, 240), 240, 5, 85), 240, 26, 100) in
  let r3 = ints_get(s3, 0, 0) == 0 && ints_get(s3, 2, 0) == 6 ? 1 : 0 in
  set_chk(s3, 22, r0 == 1 && r1 == 1 && r2 == 1 && r3 == 1 ? 1 : 0);

fn chk_23(s:ints) -> ints =
  // Lowercase reject
  let s0 = ulid_parse(w1(put_ulid_a(s, 240), 240, 2, 97), 240, 26, 100) in
  set_chk(s0, 23, ints_get(s0, 0, 0) == 0 && ints_get(s0, 2, 0) == 3 ? 1 : 0);

fn chk_24(s:ints) -> ints =
  // Wrong length (25)
  let s0 = ulid_parse(put_ulid_a(s, 240), 240, 25, 100) in
  set_chk(s0, 24, ints_get(s0, 0, 0) == 0 && ints_get(s0, 2, 0) == 1 ? 1 : 0);

// ---- Checks 25..42: Canonical Base64url / Base32 / Base58 ----

fn chk_25(s:ints) -> ints =
  // Base64url "f" -> "Zg" -> "f"
  let s0 = w1(s, 240, 0, 102) in
  let s1 = b64u_encode(s0, 240, 1, 400, 0) in
  let ok_enc = ints_get(s1, 1, 0) == 2 && ints_get(s1, 400, 0) == 90 && ints_get(s1, 401, 0) == 103 ? 1 : 0 in
  let s2 = b64u_decode(s1, 400, 2, 320, 0) in
  let ok_dec = ints_get(s2, 0, 0) == 1 && ints_get(s2, 1, 0) == 1 && ints_get(s2, 320, 0) == 102 ? 1 : 0 in
  set_chk(s2, 25, ok_enc == 1 && ok_dec == 1 ? 1 : 0);

fn chk_26(s:ints) -> ints =
  // Base64url "fo" -> "Zm8" -> "fo"
  let s0 = w1(w1(s, 240, 0, 102), 240, 1, 111) in
  let s1 = b64u_encode(s0, 240, 2, 400, 0) in
  let ok_enc = ints_get(s1, 1, 0) == 3 && ints_get(s1, 400, 0) == 90 && ints_get(s1, 401, 0) == 109 && ints_get(s1, 402, 0) == 56 ? 1 : 0 in
  let s2 = b64u_decode(s1, 400, 3, 320, 0) in
  let s3 = mem_eq(s2, 240, 320, 2) in
  set_chk(s3, 26, ok_enc == 1 && ints_get(s3, 0, 0) == 1 && ints_get(s3, 1, 0) == 2 && ints_get(s3, 10, 0) == 1 ? 1 : 0);

fn chk_27(s:ints) -> ints =
  // Base64url "foo" -> "Zm9v" -> "foo"
  let s0 = w1(w1(w1(s, 240, 0, 102), 240, 1, 111), 240, 2, 111) in
  let s1 = b64u_encode(s0, 240, 3, 400, 0) in
  let ok_enc = ints_get(s1, 1, 0) == 4 && ints_get(s1, 400, 0) == 90 && ints_get(s1, 403, 0) == 118 ? 1 : 0 in
  let s2 = b64u_decode(s1, 400, 4, 320, 0) in
  let s3 = mem_eq(s2, 240, 320, 3) in
  set_chk(s3, 27, ok_enc == 1 && ints_get(s3, 0, 0) == 1 && ints_get(s3, 1, 0) == 3 && ints_get(s3, 10, 0) == 1 ? 1 : 0);

fn chk_28(s:ints) -> ints =
  // Base64url "foobar" -> "Zm9vYmFy" -> "foobar"
  let s0 = put_foobar(s, 240) in
  let s1 = b64u_encode(s0, 240, 6, 400, 0) in
  let ok_enc = ints_get(s1, 1, 0) == 8 && ints_get(s1, 404, 0) == 89 && ints_get(s1, 407, 0) == 121 ? 1 : 0 in
  let s2 = b64u_decode(s1, 400, 8, 320, 0) in
  let s3 = mem_eq(s2, 240, 320, 6) in
  set_chk(s3, 28, ok_enc == 1 && ints_get(s3, 0, 0) == 1 && ints_get(s3, 1, 0) == 6 && ints_get(s3, 10, 0) == 1 ? 1 : 0);

fn chk_29(s:ints) -> ints =
  // Base64url padded "f" -> "Zg==" -> "f"
  let s0 = w1(s, 240, 0, 102) in
  let s1 = b64u_encode(s0, 240, 1, 400, 1) in
  let ok_enc = ints_get(s1, 1, 0) == 4 && ints_get(s1, 402, 0) == 61 && ints_get(s1, 403, 0) == 61 ? 1 : 0 in
  let s2 = b64u_decode(s1, 400, 4, 320, 1) in
  set_chk(s2, 29, ok_enc == 1 && ints_get(s2, 0, 0) == 1 && ints_get(s2, 320, 0) == 102 ? 1 : 0);

fn chk_30(s:ints) -> ints =
  // Reject non-zero unused pad bits: "Zh" and "Zh=="
  let s0 = w1(w1(s, 240, 0, 90), 240, 1, 104) in
  let s1 = b64u_decode(s0, 240, 2, 320, 0) in
  let r0 = ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 9 ? 1 : 0 in
  let s2 = w1(w1(s1, 240, 2, 61), 240, 3, 61) in
  let s3 = b64u_decode(s2, 240, 4, 320, 1) in
  let r1 = ints_get(s3, 0, 0) == 0 && ints_get(s3, 2, 0) == 9 ? 1 : 0 in
  set_chk(s3, 30, r0 == 1 && r1 == 1 ? 1 : 0);

fn chk_31(s:ints) -> ints =
  // Reject '+' and '/' in base64url
  let s0 = w1(w1(w1(w1(s, 240, 0, 65), 240, 1, 43), 240, 2, 65), 240, 3, 65) in
  let s1 = b64u_decode(s0, 240, 4, 320, 0) in
  let r0 = ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 10 ? 1 : 0 in
  let s2 = b64u_decode(w1(s1, 240, 1, 47), 240, 4, 320, 0) in
  let r1 = ints_get(s2, 0, 0) == 0 && ints_get(s2, 2, 0) == 10 ? 1 : 0 in
  set_chk(s2, 31, r0 == 1 && r1 == 1 ? 1 : 0);

fn chk_32(s:ints) -> ints =
  // Reject len % 4 == 1 ("Z")
  let s0 = b64u_decode(w1(s, 240, 0, 90), 240, 1, 320, 0) in
  set_chk(s0, 32, ints_get(s0, 0, 0) == 0 && ints_get(s0, 2, 0) == 1 ? 1 : 0);

fn chk_33(s:ints) -> ints =
  // Base32 "f" -> "MY" -> "f"
  let s0 = w1(s, 240, 0, 102) in
  let s1 = b32_encode(s0, 240, 1, 400, 0) in
  let ok_enc = ints_get(s1, 1, 0) == 2 && ints_get(s1, 400, 0) == 77 && ints_get(s1, 401, 0) == 89 ? 1 : 0 in
  let s2 = b32_decode(s1, 400, 2, 320, 0) in
  set_chk(s2, 33, ok_enc == 1 && ints_get(s2, 0, 0) == 1 && ints_get(s2, 1, 0) == 1 && ints_get(s2, 320, 0) == 102 ? 1 : 0);

fn chk_34(s:ints) -> ints =
  // Base32 "foo" -> "MZXW6" -> "foo"
  let s0 = w1(w1(w1(s, 240, 0, 102), 240, 1, 111), 240, 2, 111) in
  let s1 = b32_encode(s0, 240, 3, 400, 0) in
  let ok_enc = ints_get(s1, 1, 0) == 5 && ints_get(s1, 400, 0) == 77 && ints_get(s1, 404, 0) == 54 ? 1 : 0 in
  let s2 = b32_decode(s1, 400, 5, 320, 0) in
  let s3 = mem_eq(s2, 240, 320, 3) in
  set_chk(s3, 34, ok_enc == 1 && ints_get(s3, 0, 0) == 1 && ints_get(s3, 1, 0) == 3 && ints_get(s3, 10, 0) == 1 ? 1 : 0);

fn chk_35(s:ints) -> ints =
  // Base32 "foobar" -> "MZXW6YTBOI" -> "foobar"
  let s0 = put_foobar(s, 240) in
  let s1 = b32_encode(s0, 240, 6, 400, 0) in
  let ok_enc = ints_get(s1, 1, 0) == 10 && ints_get(s1, 405, 0) == 89 && ints_get(s1, 409, 0) == 73 ? 1 : 0 in
  let s2 = b32_decode(s1, 400, 10, 320, 0) in
  let s3 = mem_eq(s2, 240, 320, 6) in
  set_chk(s3, 35, ok_enc == 1 && ints_get(s3, 0, 0) == 1 && ints_get(s3, 1, 0) == 6 && ints_get(s3, 10, 0) == 1 ? 1 : 0);

fn chk_36(s:ints) -> ints =
  // Base32 padded "f" -> "MY======" -> "f"
  let s0 = w1(s, 240, 0, 102) in
  let s1 = b32_encode(s0, 240, 1, 400, 1) in
  let ok_enc = ints_get(s1, 1, 0) == 8 && ints_get(s1, 402, 0) == 61 && ints_get(s1, 407, 0) == 61 ? 1 : 0 in
  let s2 = b32_decode(s1, 400, 8, 320, 1) in
  set_chk(s2, 36, ok_enc == 1 && ints_get(s2, 0, 0) == 1 && ints_get(s2, 320, 0) == 102 ? 1 : 0);

fn chk_37(s:ints) -> ints =
  // Base32 reject non-zero unused pad bit: "MZ"
  let s0 = w1(w1(s, 240, 0, 77), 240, 1, 90) in
  let s1 = b32_decode(s0, 240, 2, 320, 0) in
  set_chk(s1, 37, ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 9 ? 1 : 0);

fn chk_38(s:ints) -> ints =
  // Base32 reject '0' and lowercase 'm'
  let s0 = w1(w1(s, 240, 0, 77), 240, 1, 48) in
  let s1 = b32_decode(s0, 240, 2, 320, 0) in
  let r0 = ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 10 ? 1 : 0 in
  let s2 = w1(w1(s1, 240, 0, 109), 240, 1, 121) in
  let s3 = b32_decode(s2, 240, 2, 320, 0) in
  let r1 = ints_get(s3, 0, 0) == 0 && ints_get(s3, 2, 0) == 10 ? 1 : 0 in
  set_chk(s3, 38, r0 == 1 && r1 == 1 ? 1 : 0);

fn chk_39(s:ints) -> ints =
  // Base58 "Hello" -> "9Ajdvzr" -> "Hello"
  let s0 = w1(w1(w1(w1(w1(s, 240, 0, 72), 240, 1, 101), 240, 2, 108), 240, 3, 108), 240, 4, 111) in
  let s1 = b58_encode(s0, 240, 5, 400) in
  let ok_enc = ints_get(s1, 1, 0) == 7 && ints_get(s1, 400, 0) == 57 && ints_get(s1, 401, 0) == 65 && ints_get(s1, 406, 0) == 114 ? 1 : 0 in
  let s2 = b58_decode(s1, 400, 7, 320) in
  let s3 = mem_eq(s2, 240, 320, 5) in
  set_chk(s3, 39, ok_enc == 1 && ints_get(s3, 0, 0) == 1 && ints_get(s3, 1, 0) == 5 && ints_get(s3, 10, 0) == 1 ? 1 : 0);

fn chk_40(s:ints) -> ints =
  // Base58 leading zero preservation [0, 0, 1] -> "112" -> [0, 0, 1]
  let s0 = w1(w1(w1(s, 240, 0, 0), 240, 1, 0), 240, 2, 1) in
  let s1 = b58_encode(s0, 240, 3, 400) in
  let ok_enc = ints_get(s1, 1, 0) == 3 && ints_get(s1, 400, 0) == 49 && ints_get(s1, 401, 0) == 49 && ints_get(s1, 402, 0) == 50 ? 1 : 0 in
  let s2 = b58_decode(s1, 400, 3, 320) in
  let s3 = mem_eq(s2, 240, 320, 3) in
  set_chk(s3, 40, ok_enc == 1 && ints_get(s3, 0, 0) == 1 && ints_get(s3, 1, 0) == 3 && ints_get(s3, 10, 0) == 1 ? 1 : 0);

fn chk_41(s:ints) -> ints =
  // Base58 all zeros [0, 0, 0] -> "111" -> [0, 0, 0]
  let s0 = w1(w1(w1(s, 240, 0, 0), 240, 1, 0), 240, 2, 0) in
  let s1 = b58_encode(s0, 240, 3, 400) in
  let ok_enc = ints_get(s1, 1, 0) == 3 && ints_get(s1, 400, 0) == 49 && ints_get(s1, 401, 0) == 49 && ints_get(s1, 402, 0) == 49 ? 1 : 0 in
  let s2 = b58_decode(s1, 400, 3, 320) in
  let s3 = mem_eq(s2, 240, 320, 3) in
  set_chk(s3, 41, ok_enc == 1 && ints_get(s3, 0, 0) == 1 && ints_get(s3, 1, 0) == 3 && ints_get(s3, 10, 0) == 1 ? 1 : 0);

fn chk_42(s:ints) -> ints =
  // Base58 reject ambiguous chars '0'(48), 'O'(79), 'I'(73), 'l'(108)
  let s0 = b58_decode(w1(s, 240, 0, 48), 240, 1, 320) in
  let r0 = ints_get(s0, 0, 0) == 0 && ints_get(s0, 2, 0) == 10 ? 1 : 0 in
  let s1 = b58_decode(w1(s0, 240, 0, 79), 240, 1, 320) in
  let r1 = ints_get(s1, 0, 0) == 0 && ints_get(s1, 2, 0) == 10 ? 1 : 0 in
  let s2 = b58_decode(w1(s1, 240, 0, 73), 240, 1, 320) in
  let r2 = ints_get(s2, 0, 0) == 0 && ints_get(s2, 2, 0) == 10 ? 1 : 0 in
  let s3 = b58_decode(w1(s2, 240, 0, 108), 240, 1, 320) in
  let r3 = ints_get(s3, 0, 0) == 0 && ints_get(s3, 2, 0) == 10 ? 1 : 0 in
  set_chk(s3, 42, r0 == 1 && r1 == 1 && r2 == 1 && r3 == 1 ? 1 : 0);

// ---- Finalize & main ----

fn sum_step(s:ints, i:int) -> ints =
  let ok = ints_get(s, 4096 + i, 0) == 1 ? 1 : 0 in
  let passed = ints_get(s, 16001, 0) in
  let ff = ints_get(s, 16003, 0) in
  let s1 = ints_set(s, 16001, passed + ok) in
  ok == 0 && ff == 0 ? ints_set(s1, 16003, i + 1) : s1;

fn group_ok_step(s:ints, i:int, start:int, out_reg:int) -> ints =
  ints_get(s, start + i, 0) == 1 ? s : ints_set(s, out_reg, 0);

fn finalize(s:ints) -> ints =
  let s0 = mem_clear(s, 16000, 8) in
  let s1 = iterate(sum_step, 42, s0) in
  let s2 = ints_set(s1, 16002, 42) in
  let s3 = ints_set(ints_set(ints_set(s2, 16004, 1), 16005, 1), 16006, 1) in
  let s4 = iterate(group_ok_step, 14, s3, 4096, 16004) in
  let s5 = iterate(group_ok_step, 10, s4, 4110, 16005) in
  let s6 = iterate(group_ok_step, 18, s5, 4120, 16006) in
  let all_ok = ints_get(s6, 16001, 0) == 42 ? 1 : 0 in
  ints_set(ints_set(s6, 16000, all_ok), 16007, 1431652676);

fn main(s:ints) -> ints =
  let s1 = chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))) in
  let s2 = chk_14(chk_13(chk_12(chk_11(chk_10(chk_09(chk_08(s1))))))) in
  let s3 = chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(s2))))))) in
  let s4 = chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(s3))))))) in
  let s5 = chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(s4))))))) in
  let s6 = chk_42(chk_41(chk_40(chk_39(chk_38(chk_37(chk_36(s5))))))) in
  finalize(s6);
