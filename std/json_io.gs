// std/json_io.gs — std/kit Layer 2 JSON: json_get_str / json_get_i64 over Slice{ptr,len}
// and streaming JsonWriter (jw_kv_str, jw_kv_i64) over StrBuf.
// Pure-GS zero-libc; iterate(fn, n, acc, ctx).

effect(mmap)
fn j_key_match_s(bp:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 16) != 0 ? 0 :
    let key = k_get_u64_le(scr, 8) in
    let kc = kb(key, i) in
    kc == 0 ?
      (kb(bp, i) == 34 && kb(bp, i + 1) == 58 ?
        let _o = k_put_u32_le(scr, 20, i + 2) in k_put_u32_le(scr, 16, 1 + (_o & 0)) :
        k_put_u32_le(scr, 16, 2)) :
    kb(bp, i) != kc ? k_put_u32_le(scr, 16, 2) : 0 in
  bp + (_u & 0);

effect(mmap)
fn j_find_key_s(b:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 0) != 4294967295 ? 0 :
    let len = k_get_u32_le(scr, 4) in
    i + 3 >= len ? 0 :
    kb(b, i) != 34 ? 0 :
    let _a = k_put_u32_le(scr, 16, 0) in
    let _it = iterate(j_key_match_s, len - i, b + i + 1, scr + (_a & 0)) in
    k_get_u32_le(scr, 16 + (_it & 0)) == 1 ?
      k_put_u32_le(scr, 0, i + 1 + k_get_u32_le(scr, 20)) : 0 in
  b + (_u & 0);

effect(mmap)
fn json_find_val_off(sl:int, key:int, scr:int) -> int =
  let b = slice_ptr(sl) in
  let len = slice_len(sl) in
  let _0 = k_put_u32_le(scr, 0, 4294967295) in
  let _1 = k_put_u32_le(scr, 4, len) in
  let _2 = k_put_u64_le(scr, 8, key) in
  let _it = len > 0 ? iterate(j_find_key_s, len, b, scr + ((_0+_1+_2) & 0)) : 0 in
  let r = k_get_u32_le(scr, 0 + (_it & 0)) in
  r == 4294967295 ? (0 - 1) : r;

effect(mmap)
fn j_skip_ws_off_s(b:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 24) != 0 ? 0 :
    let p = k_get_u32_le(scr, 0) in
    let c = kb(b, p) in
    c == 32 || c == 9 || c == 10 || c == 13 ? k_put_u32_le(scr, 0, p + 1) :
    k_put_u32_le(scr, 24, 1) in
  b + (_u & 0);

effect(mmap)
fn j_skip_ws_at(b:int, off:int, end:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 0, off) in
  let _1 = k_put_u32_le(scr, 24, 0) in
  let n = end - off in
  let _it = n > 0 ? iterate(j_skip_ws_off_s, n < 16 ? n : 16, b, scr + ((_0+_1) & 0)) : 0 in
  k_get_u32_le(scr, 0 + (_it & 0));

effect(mmap)
fn json_get_i64(sl:int, key:int, scr:int) -> int =
  let _m = k_put_u32_le(scr, 28, 0) in
  let voff0 = json_find_val_off(sl, key, scr + (_m & 0)) in
  voff0 < 0 ? 0 :
  let b = slice_ptr(sl) in
  let len = slice_len(sl) in
  let voff = j_skip_ws_at(b, voff0, len, scr) in
  let v = k_parse_i64(b, voff, len - voff, scr) in
  let ok = k_get_u32_le(scr, 8) in
  let _h = k_put_u32_le(scr, 28, ok == 1 ? 1 : 0) in
  v + (_h & 0);

effect(mmap)
fn j_copy_qstr_s(src:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 12) != 0 ? 0 :
    let cap = k_get_u32_le(scr, 16) in
    let c = kb(src, i) in
    c == 34 ? k_put_u32_le(scr, 12, 1) :
    i >= cap ? k_put_u32_le(scr, 12, 2) :
    let dst = k_get_u64_le(scr, 0) in
    let _w = ksb(dst, i, c) in
    k_put_u32_le(scr, 20, i + 1 + (_w & 0)) in
  src + (_u & 0);

effect(mmap)
fn json_get_str(sl:int, key:int, out_buf:int, out_cap:int, scr:int) -> int =
  let voff0 = json_find_val_off(sl, key, scr) in
  voff0 < 0 ? (0 - 1) :
  let b = slice_ptr(sl) in
  let len = slice_len(sl) in
  let voff = j_skip_ws_at(b, voff0, len, scr) in
  voff >= len || kb(b, voff) != 34 ? (0 - 1) :
  let _0 = k_put_u64_le(scr, 0, out_buf) in
  let _1 = k_put_u32_le(scr, 12, 0) in
  let _2 = k_put_u32_le(scr, 16, out_cap) in
  let _3 = k_put_u32_le(scr, 20, 0) in
  let _it = iterate(j_copy_qstr_s, len - voff - 1, b + voff + 1, scr + ((_0+_1+_2+_3) & 0)) in
  k_get_u32_le(scr, 12 + (_it & 0)) != 1 ? (0 - 1) :
  let ln = k_get_u32_le(scr, 20) in
  let _z = ln < out_cap ? ksb(out_buf, ln, 0) : 0 in
  ln + (_z & 0);

// --- Streaming JsonWriter over StrBuf ---
effect(mmap) fn jw_obj_open(sb:int) -> int = sb_push_byte(sb, 123);
effect(mmap) fn jw_obj_close(sb:int) -> int = sb_push_byte(sb, 125);
effect(mmap) fn jw_comma(sb:int) -> int = sb_push_byte(sb, 44);

effect(mmap)
fn jw_push_qstr(sb:int, s:int, scr:int) -> int =
  let _0 = sb_push_byte(sb, 34) in
  let _1 = sb_push_cstr(sb + (_0 & 0), s, scr) in
  sb_push_byte(sb + (_1 & 0), 34);

effect(mmap)
fn jw_kv_str(sb:int, key:int, val:int, scr:int) -> int =
  let _0 = jw_push_qstr(sb, key, scr) in
  let _1 = sb_push_byte(sb + (_0 & 0), 58) in
  jw_push_qstr(sb + (_1 & 0), val, scr);

effect(mmap)
fn jw_kv_i64(sb:int, key:int, val:int, scr:int) -> int =
  let _0 = jw_push_qstr(sb, key, scr) in
  let _1 = sb_push_byte(sb + (_0 & 0), 58) in
  sb_push_i64(sb + (_1 & 0), val, scr);
