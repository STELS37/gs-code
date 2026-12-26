// Autonomous deterministic Pure-GS zero-libc Apache Avro OCF parser & security guard.
// Strict linear s:ints: no recursion, iterate loops only, single-use bindings.
// No signed i32 bit-31 shifts; canonical zigzag varint decoding capped safely.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..511]     : input bytes
//   s[1000]       : ok (1/0)
//   s[1001]       : err_code (0=OK)
//   s[1002]       : var_u (raw unsigned varint)
//   s[1003]       : var_pos (next offset after varint)
//   s[1004]       : var_neg (1 if zigzag negative)
//   s[1005]       : meta_cnt
//   s[1006]       : has_schema
//   s[1007]       : has_codec
//   s[1008]       : sync_off
//   s[1009]       : block_cnt
//   s[1010]       : pos
//   s[1011]       : total_items
//   s[1012..1015] : scratch slots
//   s[1200..1215] : metadata key offsets (max 8)
//   s[1216..1231] : metadata key lengths (max 8)
//   s[7936..7943] : summary ABI
//     7936: overall_ok, 7937: passed, 7938: total (44), 7939: first_fail
//     7940: magic_varint_ok (1..16), 7941: meta_codec_ok (17..30), 7942: block_sync_ok (31..44)
//     7943: magic (0x4156524F = 1096176207 "AVRO")
//   s[7944..7987] : per-check flags (1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_err(s:ints, code:int) -> ints = w(w(s, 1000, 0), 1001, code);
fn is_ctrl(b:int) -> int = (b < 32 || b == 127) ? 1 : 0;

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn reset_st(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    1000, 1), 1001, 0), 1002, 0), 1003, 0),
    1004, 0), 1005, 0), 1006, 0), 1007, 0),
    1008, 0), 1009, 0), 1010, 0), 1011, 0),
    1012, 0), 1013, 0), 1014, 0), 1015, 0);

// === Canonical zigzag varint decoder (up to 4 bytes, safe < 2^28) ===
fn varint_b4(s:ints, pos:int, end:int, acc:int) -> ints =
  pos >= end
    ? set_err(s, 4)
    : ((r(s, pos) & 128) != 0
        ? set_err(s, 4)
        : (r(s, pos) == 0
            ? set_err(s, 3)
            : w(w(w(s, 1002, acc + (r(s, pos) * 2097152)), 1003, pos + 1), 1004, acc % 2)));

fn varint_b3(s:ints, pos:int, end:int, acc:int) -> ints =
  pos >= end
    ? set_err(s, 4)
    : ((r(s, pos) & 128) == 0
        ? (r(s, pos) == 0
            ? set_err(s, 3)
            : w(w(w(s, 1002, acc + (r(s, pos) * 16384)), 1003, pos + 1), 1004, acc % 2))
        : varint_b4(s, pos + 1, end, acc + ((r(s, pos) & 127) * 16384)));

fn varint_b2(s:ints, pos:int, end:int, acc:int) -> ints =
  pos >= end
    ? set_err(s, 4)
    : ((r(s, pos) & 128) == 0
        ? (r(s, pos) == 0
            ? set_err(s, 3)
            : w(w(w(s, 1002, acc + (r(s, pos) * 128)), 1003, pos + 1), 1004, acc % 2))
        : varint_b3(s, pos + 1, end, acc + ((r(s, pos) & 127) * 128)));

fn decode_varint(s:ints, pos:int, end:int) -> ints =
  pos >= end
    ? set_err(s, 4)
    : ((r(s, pos) & 128) == 0
        ? w(w(w(s, 1002, r(s, pos)), 1003, pos + 1), 1004, r(s, pos) % 2)
        : varint_b2(s, pos + 1, end, r(s, pos) & 127));

// === Metadata key/value helpers ===
fn key_ctrl_step(s:ints, i:int, base:int, _u:int) -> ints =
  r(s, 1000) == 0 ? s : (is_ctrl(r(s, base + i)) == 1 ? set_err(s, 7) : s);

fn eq_bytes_step(s:ints, i:int, a:int, b:int) -> ints =
  r(s, 1012) == 0 ? s : (r(s, a + i) == r(s, b + i) ? s : w(s, 1012, 0));

fn __l_eq_ret(s:ints) -> int = r(s, 1012);

fn dup_key_step(s:ints, i:int, koff:int, klen:int) -> ints =
  r(s, 1000) == 0
    ? s
    : (r(s, 1216 + i) != klen
        ? s
        : (r(iterate(eq_bytes_step, klen, w(s, 1012, 1), r(s, 1200 + i), koff), 1012) == 1
            ? set_err(s, 8)
            : s));

// Compare s[off..off+len] against "avro.schema" (11B)
fn is_avro_schema(s:ints, o:int, l:int) -> int =
  (l == 11 && r(s, o) == 97 && r(s, o + 1) == 118 && r(s, o + 2) == 114 && r(s, o + 3) == 111 &&
   r(s, o + 4) == 46 && r(s, o + 5) == 115 && r(s, o + 6) == 99 && r(s, o + 7) == 104 &&
   r(s, o + 8) == 101 && r(s, o + 9) == 109 && r(s, o + 10) == 97) ? 1 : 0;

// Compare s[off..off+len] against "avro.codec" (10B)
fn is_avro_codec(s:ints, o:int, l:int) -> int =
  (l == 10 && r(s, o) == 97 && r(s, o + 1) == 118 && r(s, o + 2) == 114 && r(s, o + 3) == 111 &&
   r(s, o + 4) == 46 && r(s, o + 5) == 99 && r(s, o + 6) == 111 && r(s, o + 7) == 100 &&
   r(s, o + 8) == 101 && r(s, o + 9) == 99) ? 1 : 0;

// Allowlist codecs: null(4), deflate(7), snappy(6), zstandard(9)
fn is_valid_codec(s:ints, o:int, l:int) -> int =
  (l == 4 && r(s, o) == 110 && r(s, o + 1) == 117 && r(s, o + 2) == 108 && r(s, o + 3) == 108) ? 1 :
  ((l == 7 && r(s, o) == 100 && r(s, o + 1) == 101 && r(s, o + 2) == 102 && r(s, o + 3) == 108 &&
    r(s, o + 4) == 97 && r(s, o + 5) == 116 && r(s, o + 6) == 101) ? 1 :
  ((l == 6 && r(s, o) == 115 && r(s, o + 1) == 110 && r(s, o + 2) == 97 && r(s, o + 3) == 112 &&
    r(s, o + 4) == 112 && r(s, o + 5) == 121) ? 1 :
  ((l == 9 && r(s, o) == 122 && r(s, o + 1) == 115 && r(s, o + 2) == 116 && r(s, o + 3) == 97 &&
    r(s, o + 4) == 110 && r(s, o + 5) == 100 && r(s, o + 6) == 97 && r(s, o + 7) == 114 && r(s, o + 8) == 100) ? 1 : 0)));

fn __l_meta_val_check(s:ints, koff:int, klen:int, voff:int, vlen:int) -> ints =
  is_avro_schema(s, koff, klen) == 1
    ? (vlen < 2 ? set_err(s, 9) : w(w(s, 1006, 1), 1010, voff + vlen))
    : (is_avro_codec(s, koff, klen) == 1
        ? (is_valid_codec(s, voff, vlen) == 0 ? set_err(s, 10) : w(w(s, 1007, 1), 1010, voff + vlen))
        : w(s, 1010, voff + vlen));

fn __l_meta_val_after_len(s:ints, koff:int, klen:int, blen:int) -> ints =
  let vlen = r(s, 1002) / 2 in
  let voff = r(s, 1003) in
  r(s, 1000) == 0
    ? s
    : (r(s, 1004) == 1 || vlen > 256
        ? set_err(s, 18)
        : ((voff + vlen) > blen
            ? set_err(s, 6)
            : __l_meta_val_check(s, koff, klen, voff, vlen)));

fn __l_meta_key_ok(s:ints, koff:int, klen:int, blen:int, midx:int) -> ints =
  let s1 = midx == 0 ? s : iterate(dup_key_step, midx, s, koff, klen) in
  r(s1, 1000) == 0
    ? s1
    : __l_meta_val_after_len(
        decode_varint(w(w(w(s1, 1200 + midx, koff), 1216 + midx, klen), 1005, midx + 1), koff + klen, blen),
        koff, klen, blen);

fn __l_meta_key_after_len(s:ints, blen:int, midx:int) -> ints =
  let klen = r(s, 1002) / 2 in
  let koff = r(s, 1003) in
  r(s, 1000) == 0
    ? s
    : ((r(s, 1004) == 1 || klen == 0 || klen > 64)
        ? set_err(s, 7)
        : ((koff + klen) > blen
            ? set_err(s, 6)
            : (r(iterate(key_ctrl_step, klen, s, koff, 0), 1000) == 0
                ? set_err(s, 7)
                : __l_meta_key_ok(s, koff, klen, blen, midx))));

fn meta_entry_step(s:ints, _i:int, blen:int, _u:int) -> ints =
  r(s, 1000) == 0 || r(s, 1013) == 0
    ? s
    : __l_meta_key_after_len(
        decode_varint(w(s, 1013, r(s, 1013) - 1), r(s, 1010), blen),
        blen,
        r(s, 1005));

fn __l_meta_block_go(s:ints, blen:int) -> ints =
  let cnt = r(s, 1002) / 2 in
  let pos = r(s, 1003) in
  r(s, 1000) == 0
    ? s
    : (r(s, 1004) == 1
        ? set_err(s, 5)
        : (cnt == 0
            ? w(w(s, 1010, pos), 1014, 1)
            : ((r(s, 1005) + cnt) > 8
                ? set_err(s, 6)
                : iterate(meta_entry_step, cnt, w(w(s, 1010, pos), 1013, cnt), blen, 0))));

fn meta_loop_step(s:ints, _i:int, blen:int, _u:int) -> ints =
  r(s, 1000) == 0 || r(s, 1014) == 1
    ? s
    : __l_meta_block_go(decode_varint(s, r(s, 1010), blen), blen);

// === Data block & 16-byte sync marker verifier ===
fn sync_eq_step(s:ints, i:int, a:int, b:int) -> ints =
  r(s, 1000) == 0 ? s : (r(s, a + i) == r(s, b + i) ? s : set_err(s, 17));

fn __l_blk_size_go(s:ints, blen:int) -> ints =
  let bsz = r(s, 1002) / 2 in
  let pos = r(s, 1003) in
  r(s, 1000) == 0
    ? s
    : (r(s, 1004) == 1
        ? set_err(s, 14)
        : (bsz > 65536
            ? set_err(s, 15)
            : ((pos + bsz + 16) > blen
                ? set_err(s, 16)
                : w(
                    iterate(sync_eq_step, 16, w(s, 1009, r(s, 1009) + 1), r(s, 1008), pos + bsz),
                    1010,
                    pos + bsz + 16))));

fn __l_blk_cnt_go(s:ints, blen:int) -> ints =
  let cnt = r(s, 1002) / 2 in
  let pos = r(s, 1003) in
  r(s, 1000) == 0
    ? s
    : (r(s, 1004) == 1
        ? set_err(s, 12)
        : (cnt > 10000
            ? set_err(s, 13)
            : __l_blk_size_go(decode_varint(w(s, 1011, r(s, 1011) + cnt), pos, blen), blen)));

fn block_step(s:ints, _i:int, blen:int, _u:int) -> ints =
  r(s, 1000) == 0 || r(s, 1010) >= blen
    ? s
    : __l_blk_cnt_go(decode_varint(s, r(s, 1010), blen), blen);

fn __l_after_meta(s:ints, blen:int) -> ints =
  r(s, 1000) == 0
    ? s
    : (r(s, 1014) == 0
        ? set_err(s, 6)
        : (r(s, 1006) == 0
            ? set_err(s, 9)
            : ((r(s, 1010) + 16) > blen
                ? set_err(s, 11)
                : iterate(
                    block_step,
                    16,
                    w(w(s, 1008, r(s, 1010)), 1010, r(s, 1010) + 16),
                    blen,
                    0))));

fn parse_avro_ocf(s:ints, blen:int) -> ints =
  let s0 = w(w(w(reset_st(s), 1010, 4), 1014, 0), 1013, 0) in
  blen < 4
    ? set_err(s0, 1)
    : ((r(s0, 0) != 79 || r(s0, 1) != 98 || r(s0, 2) != 106 || r(s0, 3) != 1)
        ? set_err(s0, 2)
        : __l_after_meta(iterate(meta_loop_step, 10, s0, blen, 0), blen));

// === Test recording (strict single-use linear bindings) ===
fn __l_rec2(s:ints, idx:int, ok:int) -> ints =
  ok == 1
    ? w(s, 7937, r(s, 7937) + 1)
    : (r(s, 7939) == 0 ? w(s, 7939, idx) : s);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec2(w(w(s, 7943 + idx, ok), 7938, r(s, 7938) + 1), idx, ok);

fn var_ok(s:ints, idx:int, blen:int, exp_u:int, exp_neg:int) -> ints =
  let s1 = decode_varint(reset_st(s), 0, blen) in
  rec(s1, idx, (r(s1, 1000) == 1 && r(s1, 1002) == exp_u && r(s1, 1004) == exp_neg) ? 1 : 0);

fn var_err(s:ints, idx:int, blen:int, exp_err:int) -> ints =
  let s1 = decode_varint(reset_st(s), 0, blen) in
  rec(s1, idx, (r(s1, 1000) == 0 && r(s1, 1001) == exp_err) ? 1 : 0);

fn avro_ok(s:ints, idx:int, blen:int, exp_blocks:int) -> ints =
  let s1 = parse_avro_ocf(s, blen) in
  rec(s1, idx, (r(s1, 1000) == 1 && r(s1, 1001) == 0 && r(s1, 1009) == exp_blocks) ? 1 : 0);

fn avro_err(s:ints, idx:int, blen:int, exp_err:int) -> ints =
  let s1 = parse_avro_ocf(s, blen) in
  rec(s1, idx, (r(s1, 1000) == 0 && r(s1, 1001) == exp_err) ? 1 : 0);

// Helpers to build minimal valid Avro OCF headers:
//   magic(4B) + map_count=1(zz=2) + key="avro.schema"(zz=22, 11B) + val="{}"(zz=4, 2B) + map_end(0) + sync(16B, 0xA1..0xB0)
// Total header length = 4 + 1 + 1 + 11 + 1 + 2 + 1 + 16 = 37 bytes!
fn put_sync(s:ints, o:int) -> ints =
  put8(put8(s, o, 161, 162, 163, 164, 165, 166, 167, 168), o + 8, 169, 170, 171, 172, 173, 174, 175, 176);

fn put_min_hdr(s:ints) -> ints =
  put_sync(
    put8(put8(put8(s,
      0, 79, 98, 106, 1, 2, 22, 97, 118),
      8, 114, 111, 46, 115, 99, 104, 101, 109),
      16, 97, 4, 123, 125, 0, 0, 0, 0),
    21);

// Header with avro.schema="{}" + avro.codec=val (at offset 33, total before sync = 33+len, sync at 33+len+1)
fn put_codec_hdr(s:ints, c_len:int) -> ints =
  put8(put8(put8(put8(put4(s,
    0, 79, 98, 106, 1),
    4, 4, 22, 97, 118, 114, 111, 46, 115),
    12, 99, 104, 101, 109, 97, 4, 123, 125),
    20, 20, 97, 118, 114, 111, 46, 99, 111),
    28, 100, 101, 99, c_len * 2, 0, 0, 0, 0);

// Append a 1-block data payload after sync at `o`: count=2(zz=4), byte_size=4(zz=8), 4B data, 16B sync
fn put_blk(s:ints, o:int) -> ints =
  put_sync(put8(s, o, 4, 8, 1, 2, 3, 4, 0, 0), o + 6);

// --- Checks 1..16: Magic & Canonical Zigzag Varint ---
fn run_mv(s:ints) -> ints =
  // 1. Valid varint 0 (0x00)
  let c1 = var_ok(w(s, 0, 0), 1, 1, 0, 0) in
  // 2. Valid varint 1 (0x01 -> neg=1)
  let c2 = var_ok(w(c1, 0, 1), 2, 1, 1, 1) in
  // 3. Valid varint 2 (0x02 -> val=1, neg=0)
  let c3 = var_ok(w(c2, 0, 2), 3, 1, 1 * 2, 0) in
  // 4. Valid 2-byte varint 128 (0x80 0x01)
  let c4 = var_ok(put4(c3, 0, 128, 1, 0, 0), 4, 2, 128, 0) in
  // 5. Valid 3-byte varint 16384 (0x80 0x80 0x01)
  let c5 = var_ok(put4(c4, 0, 128, 128, 1, 0), 5, 3, 16384, 0) in
  // 6. Reject overlong 2-byte varint (0x81 0x00)
  let c6 = var_err(put4(c5, 0, 129, 0, 0, 0), 6, 2, 3) in
  // 7. Reject overlong 3-byte varint (0x80 0x80 0x00)
  let c7 = var_err(put4(c6, 0, 128, 128, 0, 0), 7, 3, 3) in
  // 8. Reject truncated varint (0x80, blen=1)
  let c8 = var_err(w(c7, 0, 128), 8, 1, 4) in
  // 9. Reject 5-byte varint overflow (0x80 0x80 0x80 0x80 0x01)
  let c9 = var_err(put8(c8, 0, 128, 128, 128, 128, 1, 0, 0, 0), 9, 5, 4) in
  // 10. Reject empty buffer < 4B
  let c10 = avro_err(c9, 10, 3, 1) in
  // 11. Reject bad magic "Obj\x02"
  let c11 = avro_err(w(put_min_hdr(c10), 3, 2), 11, 37, 2) in
  // 12. Reject bad magic "OBJ\x01"
  let c12 = avro_err(w(put_min_hdr(c11), 1, 66), 12, 37, 2) in
  // 13. Valid minimal Avro OCF (schema only, 0 blocks, 37B)
  let c13 = avro_ok(put_min_hdr(c12), 13, 37, 0) in
  // 14. Reject truncated header sync marker (36B)
  let c14 = avro_err(put_min_hdr(c13), 14, 36, 11) in
  // 15. Reject negative metadata map count (zz=1 -> -1)
  let c15 = avro_err(w(put_min_hdr(c14), 4, 1), 15, 37, 5) in
  // 16. Reject metadata map count > 8 (cnt=9, zz=18)
  avro_err(w(put_min_hdr(c15), 4, 18), 16, 37, 6);

// --- Checks 17..30: Metadata Map, Schema & Codec Allowlist ---
fn run_meta(s:ints) -> ints =
  // 17. Valid codec "null" (header ends at 32+4=36, map_end=36, sync=37..52 -> 53B)
  let c17 = avro_ok(put_sync(w(put4(put_codec_hdr(s, 4), 32, 110, 117, 108, 108), 36, 0), 37), 17, 53, 0) in
  // 18. Valid codec "deflate" (7B -> map_end=39, sync=40..55 -> 56B)
  let c18 = avro_ok(put_sync(put8(put_codec_hdr(c17, 7), 32, 100, 101, 102, 108, 97, 116, 101, 0), 40), 18, 56, 0) in
  // 19. Valid codec "snappy" (6B -> map_end=38, sync=39..54 -> 55B)
  let c19 = avro_ok(put_sync(put8(put_codec_hdr(c18, 6), 32, 115, 110, 97, 112, 112, 121, 0, 0), 39), 19, 55, 0) in
  // 20. Valid codec "zstandard" (9B -> map_end=41, sync=42..57 -> 58B)
  let c20 = avro_ok(put_sync(w(w(put8(put_codec_hdr(c19, 9), 32, 122, 115, 116, 97, 110, 100, 97, 114), 40, 100), 41, 0), 42), 20, 58, 0) in
  // 21. Reject unknown codec "bzip2" (5B)
  let c21 = avro_err(put_sync(put8(put_codec_hdr(c20, 5), 32, 98, 122, 105, 112, 50, 0, 0, 0), 38), 21, 54, 10) in
  // 22. Reject empty codec "" (0B)
  let c22 = avro_err(put_sync(w(put_codec_hdr(c21, 0), 32, 0), 33), 22, 49, 10) in
  // 23. Reject missing avro.schema (empty map 0x00 + sync)
  let c23 = avro_err(put_sync(put8(c22, 0, 79, 98, 106, 1, 0, 0, 0, 0), 5), 23, 21, 9) in
  // 24. Reject empty avro.schema value ("", len=0)
  let c24 = avro_err(put_sync(put8(put8(put8(c23, 0, 79, 98, 106, 1, 2, 22, 97, 118), 8, 114, 111, 46, 115, 99, 104, 101, 109), 16, 97, 0, 0, 0, 0, 0, 0, 0), 19), 24, 35, 9) in
  // 25. Reject duplicate metadata key "avro.schema"
  let c25 = avro_err(
    put_sync(
      put8(put8(put8(put8(put4(c24, 0, 79, 98, 106, 1),
        4, 4, 22, 97, 118, 114, 111, 46, 115),
        12, 99, 104, 101, 109, 97, 4, 123, 125),
        20, 22, 97, 118, 114, 111, 46, 115, 99),
        28, 104, 101, 109, 97, 4, 123, 125, 0),
      36),
    25, 52, 8) in
  // 26. Reject empty metadata key (klen=0)
  let c26 = avro_err(put_sync(put8(c25, 0, 79, 98, 106, 1, 2, 0, 4, 123), 8), 26, 24, 7) in
  // 27. Reject metadata key with control byte ('\n' = 10)
  let c27 = avro_err(w(put_min_hdr(c26), 8, 10), 27, 37, 7) in
  // 28. Reject negative metadata key length (zz=1)
  let c28 = avro_err(w(put_min_hdr(c27), 5, 1), 28, 37, 7) in
  // 29. Reject negative metadata value length (zz=1)
  let c29 = avro_err(w(put_min_hdr(c28), 17, 1), 29, 37, 18) in
  // 30. Reject metadata value > 256 (len=257 -> zz=514 = 0x82 0x04)
  avro_err(put4(put_min_hdr(c29), 17, 130, 4, 0, 0), 30, 37, 18);

// --- Checks 31..44: Data Blocks, Sync Match & Anti-DoS Bounds ---
fn run_blocks(s:ints) -> ints =
  // 31. Valid 1 data block (header 37B + count(1) + byte_size(1) + 4B payload + 16B sync = 59B)
  let c31 = avro_ok(put_blk(put_min_hdr(s), 37), 31, 59, 1) in
  // 32. Valid 2 data blocks (59B + 22B = 81B)
  let c32 = avro_ok(put_blk(put_blk(put_min_hdr(c31), 37), 59), 32, 81, 2) in
  // 33. Valid 0-object empty block (count=0, byte_size=0, 16B sync = 55B)
  let c33 = avro_ok(put_sync(put4(put_min_hdr(c32), 37, 0, 0, 0, 0), 39), 33, 55, 1) in
  // 34. Reject block sync marker mismatch (flip last byte)
  let c34 = avro_err(w(put_blk(put_min_hdr(c33), 37), 58, 255), 34, 59, 17) in
  // 35. Reject block sync marker mismatch (flip first byte)
  let c35 = avro_err(w(put_blk(put_min_hdr(c34), 37), 43, 0), 35, 59, 17) in
  // 36. Reject truncated block payload (58B < 59B)
  let c36 = avro_err(put_blk(put_min_hdr(c35), 37), 36, 58, 16) in
  // 37. Reject negative block count (zz=1)
  let c37 = avro_err(w(put_blk(put_min_hdr(c36), 37), 37, 1), 37, 59, 12) in
  // 38. Reject block count > 10000 (10001 -> zz=20002 = 0xA2 0x9C 0x01)
  let c38 = avro_err(put4(put_min_hdr(c37), 37, 162, 156, 1, 0), 38, 42, 13) in
  // 39. Reject negative block byte_size (zz=1)
  let c39 = avro_err(w(put_blk(put_min_hdr(c38), 37), 38, 1), 39, 59, 14) in
  // 40. Reject block byte_size > 65536 (65537 -> zz=131074 = 0x82 0x80 0x08)
  let c40 = avro_err(put4(put_min_hdr(c39), 37, 4, 130, 128, 8), 40, 42, 15) in
  // 41. Reject trailing garbage byte after valid header (38B)
  let c41 = avro_err(w(put_min_hdr(c40), 37, 4), 41, 38, 4) in
  // 42. Reject overlong block count varint (0x84 0x00)
  let c42 = avro_err(put4(put_min_hdr(c41), 37, 132, 0, 0, 0), 42, 42, 3) in
  // 43. Valid header with extra benign metadata key "x"="y" (header=43B)
  let c43 = avro_ok(
    put_sync(
      put8(put8(put8(put8(put4(c42, 0, 79, 98, 106, 1),
        4, 4, 22, 97, 118, 114, 111, 46, 115),
        12, 99, 104, 101, 109, 97, 4, 123, 125),
        20, 2, 120, 2, 121, 0, 0, 0, 0),
        28, 0, 0, 0, 0, 0, 0, 0, 0),
      25),
    43, 41, 0) in
  // 44. Valid codec "null" + 1 data block (53B + 22B = 75B)
  avro_ok(put_blk(put_sync(w(put4(put_codec_hdr(c43, 4), 32, 110, 117, 108, 108), 36, 0), 37), 53), 44, 75, 1);

fn group_ok_step(s:ints, i:int, base:int, slot:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, slot, 0);

fn __l_main_finish(s:ints, passed:int, total:int) -> ints =
  w(w(s, 7936, (passed == 44 && total == 44) ? 1 : 0), 7943, 1096176207);

fn __l_main_end(s:ints) -> ints =
  __l_main_finish(s, r(s, 7937), r(s, 7938));

fn main(s:ints) -> ints =
  let s0 = w(w(w(s, 7937, 0), 7938, 0), 7939, 0) in
  let s1 = run_blocks(run_meta(run_mv(s0))) in
  let s2 = iterate(group_ok_step, 16, w(s1, 7940, 1), 7944, 7940) in
  let s3 = iterate(group_ok_step, 14, w(s2, 7941, 1), 7960, 7941) in
  let s4 = iterate(group_ok_step, 14, w(s3, 7942, 1), 7974, 7942) in
  __l_main_end(s4);
