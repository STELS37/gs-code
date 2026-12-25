// Pure-GS zero-libc port of GreenChat gs_greenchat_mjs_guard_hub.c
// 11-route HTTP/1.1 Guard Hub stdio core.

effect(mmap)
fn sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap)
fn gb(b:int, o:int) -> int = buf_byte(b, o) & 255;

effect(mmap)
fn rd16(b:int, o:int) -> int = gb(b, o) | (gb(b, o + 1) << 8);
effect(mmap)
fn wr16(b:int, o:int, v:int) -> int = sb(b, o, v) + sb(b, o + 1, v >> 8);
effect(mmap)
fn rd32(b:int, o:int) -> int = rd16(b, o) | (rd16(b, o + 2) << 16);
effect(mmap)
fn wr32(b:int, o:int, v:int) -> int = wr16(b, o, v) + wr16(b, o + 2, v >> 16);
effect(mmap)
fn rd64(b:int, o:int) -> int = rd32(b, o) | (rd32(b, o + 4) << 32);
effect(mmap)
fn wr64(b:int, o:int, v:int) -> int = wr32(b, o, v) + wr32(b, o + 4, v >> 32);

effect(mmap)
fn a1(b:int, p:int, c0:int) -> int =
  let u = sb(b, p, c0) in u >= (0 - 1000000) ? p + 1 : p + 1;
effect(mmap)
fn a2(b:int, p:int, c0:int, c1:int) -> int =
  a1(b, a1(b, p, c0), c1);
effect(mmap)
fn a4(b:int, p:int, c0:int, c1:int, c2:int, c3:int) -> int =
  a2(b, a2(b, p, c0, c1), c2, c3);
effect(mmap)
fn a8(b:int, p:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  a4(b, a4(b, p, c0, c1, c2, c3), c4, c5, c6, c7);

effect(mmap)
fn e4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (gb(b, o) == c0 && gb(b, o + 1) == c1 && gb(b, o + 2) == c2 && gb(b, o + 3) == c3) ? 1 : 0;

effect(mmap)
fn buf_u64_step(b:int, step:int) -> int =
  let v = rd64(b, 17728) in
  let k = rd64(b, 17736) in
  v == 0 ? b :
  let u = sb(b, 17744 + k, 48 + (v % 10)) + wr64(b, 17728, v / 10) + wr64(b, 17736, k + 1) in
  u >= (0 - 1000000) ? b : b;

effect(mmap)
fn buf_u64_rev(b:int, step:int) -> int =
  let k = rd64(b, 17736) in
  let p = rd64(b, 17784) in
  let i = rd64(b, 17792) in
  i >= k ? b :
  let u = sb(b, p + i, gb(b, 17744 + k - 1 - i)) + wr64(b, 17792, i + 1) in
  u >= (0 - 1000000) ? b : b;

effect(mmap)
fn buf_u64(b:int, p:int, v:int) -> int =
  v == 0 ? a1(b, p, 48) :
  let u0 = wr64(b, 17728, v) + wr64(b, 17736, 0) + wr64(b, 17784, p) + wr64(b, 17792, 0) in
  let b1 = iterate(buf_u64_step, 24, u0 >= (0 - 1000000) ? b : b) in
  let b2 = iterate(buf_u64_rev, 24, b1) in
  p + rd64(b2, 17736);

effect(mmap, write)
fn w_buf_step(b:int, step:int) -> int =
  let i = rd64(b, 17904) in
  let n = rd64(b, 17912) in
  let o = rd64(b, 17920) in
  i >= n ? b :
  let w = sys_write_byte(1, gb(b, o + i)) + wr64(b, 17904, i + 1) in
  w >= (0 - 1000000) ? b : b;

effect(mmap, write)
fn w_buf(b:int, o:int, n:int) -> int =
  let u = wr64(b, 17904, 0) + wr64(b, 17912, n) + wr64(b, 17920, o) in
  iterate(w_buf_step, n, u >= (0 - 1000000) ? b : b);

effect(mmap, write)
fn send_http(b:int, status:int, jlen:int) -> int =
  let h = 16384 in
  let p0 = a1(b, a8(b, h, 72, 84, 84, 80, 47, 49, 46, 49), 32) in
  let p1 = a1(b, buf_u64(b, p0, status), 32) in
  let p2 = status == 200 ? a2(b, p1, 79, 75) :
    (status == 400 ? a1(b, a8(b, a2(b, p1, 66, 97), 100, 32, 82, 101, 113, 117, 101, 115), 116) :
    (status == 404 ? a8(b, a1(b, p1, 78), 111, 116, 32, 70, 111, 117, 110, 100) :
    a4(b, a8(b, a8(b, p1, 85, 110, 112, 114, 111, 99, 101, 115), 115, 97, 98, 108, 101, 32, 69, 110), 116, 105, 116, 121))) in
  let p3 = a8(b, p2, 13, 10, 67, 111, 110, 116, 101, 110) in
  let p4 = a8(b, p3, 116, 45, 84, 121, 112, 101, 58, 32) in
  let p5 = a8(b, p4, 97, 112, 112, 108, 105, 99, 97, 116) in
  let p6 = a8(b, p5, 105, 111, 110, 47, 106, 115, 111, 110) in
  let p7 = a8(b, p6, 13, 10, 67, 111, 110, 116, 101, 110) in
  let p8 = a2(b, a8(b, p7, 116, 45, 76, 101, 110, 103, 116, 104), 58, 32) in
  let p9 = buf_u64(b, p8, jlen) in
  let p10 = a8(b, p9, 13, 10, 67, 111, 110, 110, 101, 99) in
  let p11 = a8(b, p10, 116, 105, 111, 110, 58, 32, 99, 108) in
  let p12 = a1(b, a4(b, a2(b, p11, 111, 115), 101, 13, 10, 13), 10) in
  let b1 = w_buf(b, h, p12 - h) in
  w_buf(b1, 16896, jlen);

effect(mmap, write)
fn send_ok_false(b:int) -> int =
  let j = 16896 in
  let p = a4(b, a8(b, j, 123, 34, 111, 107, 34, 58, 102, 97), 108, 115, 101, 125) in
  send_http(b, 400, p - j);

effect(mmap, write)
fn send_bad_req(b:int) -> int =
  let j = 16896 in
  let p = a2(b, a8(b, a8(b, a8(b, a8(b, j, 123, 34, 111, 107, 34, 58, 102, 97), 108, 115, 101, 44, 34, 101, 114, 114), 111, 114, 34, 58, 34, 98, 97, 100), 95, 114, 101, 113, 117, 101, 115, 116), 34, 125) in
  send_http(b, 400, p - j);

effect(mmap, write)
fn send_not_found(b:int) -> int =
  let j = 16896 in
  let p = a8(b, a8(b, a8(b, a8(b, j, 123, 34, 111, 107, 34, 58, 102, 97), 108, 115, 101, 44, 34, 101, 114, 114), 111, 114, 34, 58, 34, 110, 111, 116), 95, 102, 111, 117, 110, 100, 34, 125) in
  send_http(b, 404, p - j);

effect(mmap, write)
fn send_inv_img(b:int) -> int =
  let j = 16896 in
  let p = a4(b, a8(b, a8(b, a8(b, a8(b, j, 123, 34, 111, 107, 34, 58, 102, 97), 108, 115, 101, 44, 34, 101, 114, 114), 111, 114, 34, 58, 34, 105, 110, 118), 97, 108, 105, 100, 95, 105, 109, 97), 103, 101, 34, 125) in
  send_http(b, 422, p - j);

effect(mmap, read)
fn read_stdin_step(b:int, step:int) -> int =
  let done = rd64(b, 17808) in
  let tot = rd64(b, 17800) in
  (done != 0 || tot >= 16384) ? b :
  let r = sys_read(0, b + tot, 16384 - tot) in
  r <= 0 ? (wr64(b, 17808, 1) >= (0 - 1000000) ? b : b) :
  (wr64(b, 17800, tot + r) >= (0 - 1000000) ? b : b);

effect(mmap, read)
fn read_all_stdin(b:int) -> int =
  let u = wr64(b, 17800, 0) + wr64(b, 17808, 0) in
  let b1 = iterate(read_stdin_step, 16384, u >= (0 - 1000000) ? b : b) in
  rd64(b1, 17800);

fn is_selftest_arg(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 && cli_argv_byte(ai, 1) == 45 &&
  cli_argv_byte(ai, 2) == 115 && cli_argv_byte(ai, 3) == 101 &&
  cli_argv_byte(ai, 4) == 108 && cli_argv_byte(ai, 5) == 102 &&
  cli_argv_byte(ai, 6) == 116 && cli_argv_byte(ai, 7) == 101 &&
  cli_argv_byte(ai, 8) == 115 && cli_argv_byte(ai, 9) == 116 &&
  cli_argv_byte(ai, 10) == 0 ? 1 : 0;

// parse_u64_fields scratch: 17600=fail, 17601=idx, 17602=any, 17608=v, 17616=i, 17624=off, 17632=len, 17640=sep, 17648=dst, 17656=count
effect(mmap)
fn puf_step(b:int, step:int) -> int =
  let i = rd64(b, 17616) in
  let len = rd64(b, 17632) in
  let off = rd64(b, 17624) in
  let sep = rd64(b, 17640) in
  let dst = rd64(b, 17648) in
  let cnt = rd64(b, 17656) in
  (gb(b, 17600) != 0 || i >= len) ? b :
  let c = gb(b, off + i) in
  c == sep ?
    (let idx = gb(b, 17601) in
     let any = gb(b, 17602) in
     (any == 0 || idx + 1 >= cnt) ? (sb(b, 17600, 1) >= (0 - 1000000) ? b : b) :
     ((wr64(b, dst + idx * 8, rd64(b, 17608)) + sb(b, 17601, idx + 1) +
       sb(b, 17602, 0) + wr64(b, 17608, 0) + wr64(b, 17616, i + 1)) >= (0 - 1000000) ? b : b)) :
  (c < 48 || c > 57) ? (sb(b, 17600, 1) >= (0 - 1000000) ? b : b) :
  ((wr64(b, 17608, rd64(b, 17608) * 10 + (c - 48)) + sb(b, 17602, 1) + wr64(b, 17616, i + 1)) >= (0 - 1000000) ? b : b);

effect(mmap)
fn parse_u64_fields(b:int, off:int, len:int, sep:int, dst:int, cnt:int) -> int =
  len <= 0 ? 0 :
  let z = sb(b, 17600, 0) + sb(b, 17601, 0) + sb(b, 17602, 0) + wr64(b, 17608, 0) +
          wr64(b, 17616, 0) + wr64(b, 17624, off) + wr64(b, 17632, len) +
          wr64(b, 17640, sep) + wr64(b, 17648, dst) + wr64(b, 17656, cnt) in
  let b1 = iterate(puf_step, len, z >= (0 - 1000000) ? b : b) in
  (gb(b1, 17600) != 0 || gb(b1, 17602) == 0 || gb(b1, 17601) != cnt - 1) ? 0 :
  (wr64(b1, dst + (cnt - 1) * 8, rd64(b1, 17608)) >= (0 - 1000000) ? 1 : 1);

// PNG + GIF87a/GIF89a only (exact match to batch54 C)
effect(mmap)
fn parse_imagesize(b:int, off:int, len:int) -> int =
  (len >= 24 && e4(b, off, 137, 80, 78, 71) == 1 && e4(b, off + 4, 13, 10, 26, 10) == 1 &&
   e4(b, off + 12, 73, 72, 68, 82) == 1) ?
    (let w = gb(b, off + 16) * 16777216 + gb(b, off + 17) * 65536 + gb(b, off + 18) * 256 + gb(b, off + 19) in
     let h = gb(b, off + 20) * 16777216 + gb(b, off + 21) * 65536 + gb(b, off + 22) * 256 + gb(b, off + 23) in
     (w > 0 && h > 0) ? ((wr64(b, 17456, w) + wr64(b, 17464, h)) >= (0 - 1000000) ? 1 : 1) : 0) :
  (len >= 10 && e4(b, off, 71, 73, 70, 56) == 1 && (gb(b, off + 4) == 55 || gb(b, off + 4) == 57) && gb(b, off + 5) == 97) ?
    (let w = gb(b, off + 6) + gb(b, off + 7) * 256 in
     let h = gb(b, off + 8) + gb(b, off + 9) * 256 in
     (w > 0 && h > 0) ? ((wr64(b, 17456, w) + wr64(b, 17464, h)) >= (0 - 1000000) ? 1 : 1) : 0) : 0;

effect(mmap)
fn v4_step(b:int, step:int) -> int =
  let i = rd64(b, 17424) in
  let len = rd64(b, 17432) in
  let off = rd64(b, 17440) in
  (gb(b, 17408) != 0 || i >= len) ? b :
  let c = gb(b, off + i) in
  c == 46 ?
    (let parts = gb(b, 17409) in
     let pl = gb(b, 17410) in
     let cur = gb(b, 17411) in
     (pl == 0 || parts >= 3 || i + 1 == len) ? (sb(b, 17408, 1) >= (0 - 1000000) ? b : b) :
     ((sb(b, 17412 + parts, cur) + sb(b, 17409, parts + 1) + sb(b, 17410, 0) +
       sb(b, 17411, 0) + wr64(b, 17424, i + 1)) >= (0 - 1000000) ? b : b)) :
  (c < 48 || c > 57) ? (sb(b, 17408, 1) >= (0 - 1000000) ? b : b) :
  let pl = gb(b, 17410) in
  let cur = gb(b, 17411) in
  (pl >= 3 || (pl == 1 && cur == 0)) ? (sb(b, 17408, 1) >= (0 - 1000000) ? b : b) :
  let nv = cur * 10 + (c - 48) in
  nv > 255 ? (sb(b, 17408, 1) >= (0 - 1000000) ? b : b) :
  ((sb(b, 17410, pl + 1) + sb(b, 17411, nv) + wr64(b, 17424, i + 1)) >= (0 - 1000000) ? b : b);

effect(mmap)
fn parse_v4(b:int, off:int, len:int) -> int =
  len <= 0 ? (0 - 1) :
  let z = sb(b, 17408, 0) + sb(b, 17409, 0) + sb(b, 17410, 0) + sb(b, 17411, 0) +
          sb(b, 17412, 0) + sb(b, 17413, 0) + sb(b, 17414, 0) + sb(b, 17415, 0) +
          wr64(b, 17424, 0) + wr64(b, 17432, len) + wr64(b, 17440, off) in
  let b1 = iterate(v4_step, len, z >= (0 - 1000000) ? b : b) in
  (gb(b1, 17408) != 0 || gb(b1, 17409) != 3 || gb(b1, 17410) == 0) ? (0 - 1) :
  gb(b1, 17412) * 16777216 + gb(b1, 17413) * 65536 + gb(b1, 17414) * 256 + gb(b1, 17411);

fn is_forb_v4(n:int) -> int =
  let o0 = (n / 16777216) & 255 in
  let o1 = (n / 65536) & 255 in
  let o2 = (n / 256) & 255 in
  (o0 == 0 || o0 == 10 || o0 == 127 || o0 >= 224) ? 1 :
  ((o0 == 100 && o1 >= 64 && o1 <= 127) ? 1 :
  ((o0 == 169 && o1 == 254) ? 1 :
  ((o0 == 172 && o1 >= 16 && o1 <= 31) ? 1 :
  ((o0 == 192 && o1 == 0 && (o2 == 0 || o2 == 2)) ? 1 :
  ((o0 == 192 && o1 == 168) ? 1 :
  ((o0 == 198 && (o1 == 18 || o1 == 19)) ? 1 :
  ((o0 == 198 && o1 == 51 && o2 == 100) ? 1 :
  ((o0 == 203 && o1 == 0 && o2 == 113) ? 1 : 0))))))));

effect(mmap)
fn has_colon_step(b:int, step:int) -> int =
  let i = rd64(b, 17424) in
  let len = rd64(b, 17432) in
  let off = rd64(b, 17440) in
  i >= len ? b :
  let u = (gb(b, off + i) == 58 ? wr64(b, 17448, 1) : 0) + wr64(b, 17424, i + 1) in
  u >= (0 - 1000000) ? b : b;

// Exact match to batch54 C: IPv4 or ::ffff:<v4>; other IPv6 -> 0
effect(mmap)
fn is_forb_ip(b:int, off:int, len:int) -> int =
  len <= 0 ? 1 :
  let u = wr64(b, 17424, 0) + wr64(b, 17432, len) + wr64(b, 17440, off) + wr64(b, 17448, 0) in
  let b1 = iterate(has_colon_step, len, u >= (0 - 1000000) ? b : b) in
  rd64(b1, 17448) == 0 ?
    (let v4 = parse_v4(b1, off, len) in v4 >= 0 ? is_forb_v4(v4) : 1) :
  ((len >= 7 && e4(b1, off, 58, 58, 102, 102) == 1 && gb(b1, off + 4) == 102 && gb(b1, off + 5) == 102 && gb(b1, off + 6) == 58) ?
    (let v4 = parse_v4(b1, off + 7, len - 7) in v4 >= 0 ? is_forb_v4(v4) : 1) : 0);

effect(mmap)
fn find_byte_step(b:int, step:int) -> int =
  let i = rd64(b, 17728) in
  let len = rd64(b, 17736) in
  let off = rd64(b, 17744) in
  let tgt = rd64(b, 17752) in
  let fnd = rd64(b, 17760) in
  (fnd < len || i >= len) ? b :
  gb(b, off + i) == tgt ? (wr64(b, 17760, i) >= (0 - 1000000) ? b : b) :
  (wr64(b, 17728, i + 1) >= (0 - 1000000) ? b : b);

effect(mmap)
fn find_byte(b:int, off:int, start:int, len:int, tgt:int) -> int =
  let u = wr64(b, 17728, start) + wr64(b, 17736, len) + wr64(b, 17744, off) + wr64(b, 17752, tgt) + wr64(b, 17760, len) in
  let b1 = iterate(find_byte_step, len - start, u >= (0 - 1000000) ? b : b) in
  rd64(b1, 17760);

effect(mmap)
fn find_hdr_step(b:int, step:int) -> int =
  let i = rd64(b, 17728) in
  let rlen = rd64(b, 17736) in
  let he = rd64(b, 17744) in
  (he < rlen || i + 3 >= rlen) ? b :
  (gb(b, i) == 13 && gb(b, i + 1) == 10 && gb(b, i + 2) == 13 && gb(b, i + 3) == 10) ?
    (wr64(b, 17744, i + 4) >= (0 - 1000000) ? b : b) :
    (wr64(b, 17728, i + 1) >= (0 - 1000000) ? b : b);

effect(mmap)
fn sanitize_step(b:int, step:int) -> int =
  let i = rd64(b, 17728) in
  let len = rd64(b, 17736) in
  let off = rd64(b, 17744) in
  let fl = rd64(b, 17752) in
  i >= len ? b :
  let c = gb(b, off + i) in
  (c < 32 || c == 127) ?
    ((wr64(b, 17752, fl + 1) + wr64(b, 17728, i + 1)) >= (0 - 1000000) ? b : b) :
  (c == 226 && i + 2 < len && gb(b, off + i + 1) == 128 && gb(b, off + i + 2) == 174) ?
    ((wr64(b, 17752, fl + 1) + wr64(b, 17728, i + 3)) >= (0 - 1000000) ? b : b) :
  (wr64(b, 17728, i + 1) >= (0 - 1000000) ? b : b);

effect(mmap)
fn app_bool(b:int, p:int, v:int) -> int =
  v != 0 ? a4(b, p, 116, 114, 117, 101) : a1(b, a4(b, p, 102, 97, 108, 115), 101);

effect(mmap, write)
fn h_fee_split(b:int, bo:int, blen:int) -> int =
  let col = find_byte(b, bo, 0, blen, 58) in
  let fa = 17664 in
  (col >= blen || parse_u64_fields(b, bo + col + 1, blen - col - 1, 58, fa, 1) == 0) ? send_ok_false(b) :
  let amt = rd64(b, fa) in
  let rev = (col == 5 && e4(b, bo, 103, 99, 111, 105) == 1 && gb(b, bo + 4) == 110) ? amt / 6 :
            ((col == 6 && e4(b, bo, 115, 116, 97, 98) == 1 && gb(b, bo + 4) == 108 && gb(b, bo + 5) == 101) ? amt / 5 :
            ((col == 4 && e4(b, bo, 100, 101, 109, 111) == 1) ? 0 : (0 - 1))) in
  rev < 0 ? send_ok_false(b) :
  let j = 16896 in
  let p0 = a2(b, a8(b, j, 123, 34, 116, 111, 70, 101, 101, 115), 34, 58) in
  let p1 = buf_u64(b, p0, amt - rev) in
  let p2 = a1(b, a4(b, a8(b, p1, 44, 34, 116, 111, 82, 101, 118, 101), 110, 117, 101, 34), 58) in
  let p3 = a1(b, buf_u64(b, p2, rev), 125) in
  send_http(b, 200, p3 - j);

effect(mmap, write)
fn h_yield(b:int, bo:int, blen:int) -> int =
  let fa = 17664 in
  parse_u64_fields(b, bo, blen, 58, fa, 5) == 0 ? send_ok_false(b) :
  let bal = rd64(b, fa) in
  let minb = rd64(b, fa + 8) in
  let days = rd64(b, fa + 16) in
  let kyc = rd64(b, fa + 24) in
  let susp = rd64(b, fa + 32) in
  let reason = susp != 0 ? 1 : (kyc < 1 ? 2 : (bal < minb ? 3 : 0)) in
  let elig = reason == 0 ? 1 : 0 in
  let tier = elig == 0 ? 0 : ((days >= 90 && kyc >= 2) ? 3 : (days >= 30 ? 2 : 1)) in
  let j = 16896 in
  // {"eligible":
  let p0 = a4(b, a8(b, j, 123, 34, 101, 108, 105, 103, 105, 98), 108, 101, 34, 58) in
  let p1 = app_bool(b, p0, elig) in
  let p2 = a8(b, p1, 44, 34, 116, 105, 101, 114, 34, 58) in
  let p3 = buf_u64(b, p2, tier) in
  let p4 = a2(b, a8(b, p3, 44, 34, 114, 101, 97, 115, 111, 110), 34, 58) in
  let p5 = a1(b, buf_u64(b, p4, reason), 125) in
  send_http(b, 200, p5 - j);

effect(mmap, write)
fn h_evm_fees(b:int, bo:int, blen:int) -> int =
  let fa = 17664 in
  parse_u64_fields(b, bo, blen, 58, fa, 5) == 0 ? send_ok_false(b) :
  let base = rd64(b, fa) in
  let maxf = rd64(b, fa + 8) in
  let prio = rd64(b, fa + 16) in
  let gas = rd64(b, fa + 24) in
  let bal = rd64(b, fa + 32) in
  (maxf < base || maxf < prio) ?
    (let j = 16896 in
     // {"ok":false,"effectiveGasPrice":0,"maxCost":0}
     let p0 = a8(b, j, 123, 34, 111, 107, 34, 58, 102, 97) in
     let p1 = a8(b, p0, 108, 115, 101, 44, 34, 101, 102, 102) in
     let p2 = a8(b, p1, 101, 99, 116, 105, 118, 101, 71, 97) in
     let p3 = a8(b, p2, 115, 80, 114, 105, 99, 101, 34, 58) in
     let p4 = a8(b, p3, 48, 44, 34, 109, 97, 120, 67, 111) in
     let p5 = a2(b, a4(b, p4, 115, 116, 34, 58), 48, 125) in
     send_http(b, 200, p5 - j)) :
  let eff = (base + prio < maxf) ? (base + prio) : maxf in
  let cost = maxf * gas in
  let ok = cost <= bal ? 1 : 0 in
  let j = 16896 in
  let p0 = a4(b, a2(b, j, 123, 34), 111, 107, 34, 58) in
  let p1 = app_bool(b, p0, ok) in
  let p2 = a8(b, p1, 44, 34, 101, 102, 102, 101, 99, 116) in
  let p3 = a8(b, p2, 105, 118, 101, 71, 97, 115, 80, 114) in
  let p4 = a4(b, a1(b, p3, 105), 99, 101, 34, 58) in
  let p5 = buf_u64(b, p4, eff) in
  let p6 = a2(b, a8(b, p5, 44, 34, 109, 97, 120, 67, 111, 115), 116, 34) in
  let p7 = a1(b, buf_u64(b, a1(b, p6, 58), cost), 125) in
  send_http(b, 200, p7 - j);

effect(mmap, write)
fn h_econ(b:int, bo:int, blen:int) -> int =
  let fa = 17664 in
  parse_u64_fields(b, bo, blen, 58, fa, 4) == 0 ? send_ok_false(b) :
  let a0 = rd64(b, fa) in
  let a1x = rd64(b, fa + 8) in
  let a2x = rd64(b, fa + 16) in
  let a3 = rd64(b, fa + 24) in
  let par = a0 == a1x ? 1 : 0 in
  let fee = par == 1 ? 0 : ((a2x * a3) / 10000) in
  let net = a2x - fee in
  let j = 16896 in
  // {"parSwap":
  let p0 = a1(b, a2(b, a8(b, j, 123, 34, 112, 97, 114, 83, 119, 97), 112, 34), 58) in
  let p1 = app_bool(b, p0, par) in
  let p2 = a2(b, a4(b, a1(b, p1, 44), 34, 102, 101, 101), 34, 58) in
  let p3 = buf_u64(b, p2, fee) in
  let p4 = a2(b, a4(b, a1(b, p3, 44), 34, 110, 101, 116), 34, 58) in
  let p5 = a1(b, buf_u64(b, p4, net), 125) in
  send_http(b, 200, p5 - j);

effect(mmap, write)
fn h_social(b:int, bo:int, blen:int) -> int =
  let fa = 17664 in
  parse_u64_fields(b, bo, blen, 58, fa, 5) == 0 ? send_ok_false(b) :
  let w = rd64(b, fa + 8) in
  let h = rd64(b, fa + 16) in
  let dur = rd64(b, fa + 24) in
  let sz = rd64(b, fa + 32) in
  let aok = (w > 0 && h > 0 && w * 16 >= h * 4 && h * 16 >= w * 4) ? 1 : 0 in
  let ok = (aok == 1 && dur <= 60000 && sz <= 50000000) ? 1 : 0 in
  let j = 16896 in
  let p0 = a4(b, a2(b, j, 123, 34), 111, 107, 34, 58) in
  let p1 = app_bool(b, p0, ok) in
  // ,"aspectOk":
  let p2 = a4(b, a8(b, p1, 44, 34, 97, 115, 112, 101, 99, 116), 79, 107, 34, 58) in
  let p3 = a1(b, app_bool(b, p2, aok), 125) in
  send_http(b, 200, p3 - j);

effect(mmap, write)
fn h_conf_auth(b:int, bo:int, blen:int) -> int =
  let bar = find_byte(b, bo, 0, blen, 124) in
  let fa = 17664 in
  (bar >= blen || parse_u64_fields(b, bo + bar + 1, blen - bar - 1, 124, fa, 1) == 0) ? send_ok_false(b) :
  let ttl = rd64(b, fa) in
  // "https://meet.greenchat.cc" (25) or prefix "http://localhost" (16)
  let m1 = (bar == 25 && e4(b, bo, 104, 116, 116, 112) == 1 && e4(b, bo + 4, 115, 58, 47, 47) == 1 &&
            e4(b, bo + 8, 109, 101, 101, 116) == 1 && e4(b, bo + 12, 46, 103, 114, 101) == 1 &&
            e4(b, bo + 16, 101, 110, 99, 104) == 1 && e4(b, bo + 20, 97, 116, 46, 99) == 1 &&
            gb(b, bo + 24) == 99) ? 1 : 0 in
  let m2 = (bar >= 16 && e4(b, bo, 104, 116, 116, 112) == 1 && e4(b, bo + 4, 58, 47, 47, 108) == 1 &&
            e4(b, bo + 8, 111, 99, 97, 108) == 1 && e4(b, bo + 12, 104, 111, 115, 116) == 1) ? 1 : 0 in
  let allowed = (m1 == 1 || m2 == 1) ? 1 : 0 in
  let cl = ttl < 30 ? 30 : (ttl > 3600 ? 3600 : ttl) in
  let j = 16896 in
  // {"allowed":
  let p0 = a2(b, a1(b, a8(b, j, 123, 34, 97, 108, 108, 111, 119, 101), 100), 34, 58) in
  let p1 = app_bool(b, p0, allowed) in
  // ,"ttlClamped":
  let p2 = a2(b, a4(b, a8(b, p1, 44, 34, 116, 116, 108, 67, 108, 97), 109, 112, 101, 100), 34, 58) in
  let p3 = a1(b, buf_u64(b, p2, cl), 125) in
  send_http(b, 200, p3 - j);

effect(mmap, write)
fn h_sanitize(b:int, bo:int, blen:int) -> int =
  let u = wr64(b, 17728, 0) + wr64(b, 17736, blen) + wr64(b, 17744, bo) + wr64(b, 17752, 0) in
  let b1 = iterate(sanitize_step, blen, u >= (0 - 1000000) ? b : b) in
  let fl = rd64(b1, 17752) in
  let j = 16896 in
  // {"clean":
  let p0 = a1(b1, a8(b1, j, 123, 34, 99, 108, 101, 97, 110, 34), 58) in
  let p1 = app_bool(b1, p0, fl == 0 ? 1 : 0) in
  // ,"flagged":
  let p2 = a2(b1, a1(b1, a8(b1, p1, 44, 34, 102, 108, 97, 103, 103, 101), 100), 34, 58) in
  let p3 = buf_u64(b1, p2, fl) in
  let p4 = a2(b1, a4(b1, a1(b1, p3, 44), 34, 108, 101, 110), 34, 58) in
  let p5 = a1(b1, buf_u64(b1, p4, blen), 125) in
  send_http(b1, 200, p5 - j);

effect(mmap, write)
fn h_offgrid(b:int, bo:int, blen:int) -> int =
  let bar = find_byte(b, bo, 0, blen, 124) in
  let fa = 17664 in
  let ok = (bar < blen && parse_u64_fields(b, bo + bar + 1, blen - bar - 1, 124, fa, 1) == 1) ?
    (let ttl = rd64(b, fa) in (bar >= 8 && bar <= 64 && ttl >= 60 && ttl <= 604800) ? 1 : 0) : 0 in
  let j = 16896 in
  let p0 = a1(b, a8(b, j, 123, 34, 118, 97, 108, 105, 100, 34), 58) in
  let p1 = a1(b, app_bool(b, p0, ok), 125) in
  send_http(b, 200, p1 - j);

effect(mmap, write)
fn handle_req(b:int, rlen:int) -> int =
  let u = wr64(b, 17728, 0) + wr64(b, 17736, rlen) + wr64(b, 17744, rlen) in
  let b1 = iterate(find_hdr_step, rlen, u >= (0 - 1000000) ? b : b) in
  let he = rd64(b1, 17744) in
  let sp1 = find_byte(b1, 0, 0, he, 32) in
  let sp2 = sp1 + 1 >= he ? he : find_byte(b1, 0, sp1 + 1, he, 32) in
  (sp1 == 0 || sp2 <= sp1 + 1 || sp2 >= he) ? send_bad_req(b1) :
  let mlen = sp1 in
  let po = sp1 + 1 in
  let plen = sp2 - po in
  let bo = he in
  let blen = he <= rlen ? rlen - he : 0 in
  // GET /health
  (mlen == 3 && gb(b1, 0) == 71 && gb(b1, 1) == 69 && gb(b1, 2) == 84 &&
   plen == 7 && e4(b1, po, 47, 104, 101, 97) == 1 && gb(b1, po + 4) == 108 && gb(b1, po + 5) == 116 && gb(b1, po + 6) == 104) ?
    (let j = 16896 in
     // {"ok":true,"service":"greenchat-guard-hub","version":2,"routes":11,"runtime":"gs-elf"}
     let p0 = a8(b1, j, 123, 34, 111, 107, 34, 58, 116, 114) in
     let p1 = a8(b1, p0, 117, 101, 44, 34, 115, 101, 114, 118) in
     let p2 = a8(b1, p1, 105, 99, 101, 34, 58, 34, 103, 114) in
     let p3 = a8(b1, p2, 101, 101, 110, 99, 104, 97, 116, 45) in
     let p4 = a8(b1, p3, 103, 117, 97, 114, 100, 45, 104, 117) in
     let p5 = a8(b1, p4, 98, 34, 44, 34, 118, 101, 114, 115) in
     let p6 = a8(b1, p5, 105, 111, 110, 34, 58, 50, 44, 34) in
     let p7 = a8(b1, p6, 114, 111, 117, 116, 101, 115, 34, 58) in
     let p8 = a8(b1, p7, 49, 49, 44, 34, 114, 117, 110, 116) in
     let p9 = a8(b1, p8, 105, 109, 101, 34, 58, 34, 103, 115) in
     let p10 = a2(b1, a4(b1, p9, 45, 101, 108, 102), 34, 125) in
     send_http(b1, 200, p10 - j)) :
  (mlen != 4 || e4(b1, 0, 80, 79, 83, 84) == 0 || e4(b1, po, 47, 118, 49, 47) == 0) ? send_not_found(b1) :
  // POST /v1/imagesize (13)
  (plen == 13 && e4(b1, po + 4, 105, 109, 97, 103) == 1 && e4(b1, po + 8, 101, 115, 105, 122) == 1 && gb(b1, po + 12) == 101) ?
    (parse_imagesize(b1, bo, blen) == 0 ? send_inv_img(b1) :
     let j = 16896 in
     let p0 = a1(b1, a2(b1, a8(b1, a8(b1, j, 123, 34, 111, 107, 34, 58, 116, 114), 117, 101, 44, 34, 119, 105, 100, 116), 104, 34), 58) in
     let p1 = buf_u64(b1, p0, rd64(b1, 17456)) in
     let p2 = a2(b1, a8(b1, p1, 44, 34, 104, 101, 105, 103, 104, 116), 34, 58) in
     let p3 = a1(b1, buf_u64(b1, p2, rd64(b1, 17464)), 125) in
     send_http(b1, 200, p3 - j)) :
  // POST /v1/netguard (12)
  (plen == 12 && e4(b1, po + 4, 110, 101, 116, 103) == 1 && e4(b1, po + 8, 117, 97, 114, 100) == 1) ?
    (let j = 16896 in
     let p0 = a4(b1, a8(b1, j, 123, 34, 102, 111, 114, 98, 105, 100), 100, 101, 110, 34) in
     let p1 = a1(b1, app_bool(b1, a1(b1, p0, 58), is_forb_ip(b1, bo, blen)), 125) in
     send_http(b1, 200, p1 - j)) :
  // POST /v1/fee-split (13)
  (plen == 13 && e4(b1, po + 4, 102, 101, 101, 45) == 1 && e4(b1, po + 8, 115, 112, 108, 105) == 1 && gb(b1, po + 12) == 116) ?
    h_fee_split(b1, bo, blen) :
  // POST /v1/yield-eligibility (21)
  (plen == 21 && e4(b1, po + 4, 121, 105, 101, 108) == 1 && e4(b1, po + 8, 100, 45, 101, 108) == 1 &&
   e4(b1, po + 12, 105, 103, 105, 98) == 1 && e4(b1, po + 16, 105, 108, 105, 116) == 1 && gb(b1, po + 20) == 121) ?
    h_yield(b1, bo, blen) :
  // POST /v1/evm-fees (12)
  (plen == 12 && e4(b1, po + 4, 101, 118, 109, 45) == 1 && e4(b1, po + 8, 102, 101, 101, 115) == 1) ?
    h_evm_fees(b1, bo, blen) :
  // POST /v1/economic-policy (19)
  (plen == 19 && e4(b1, po + 4, 101, 99, 111, 110) == 1 && e4(b1, po + 8, 111, 109, 105, 99) == 1 &&
   e4(b1, po + 12, 45, 112, 111, 108) == 1 && gb(b1, po + 16) == 105 && gb(b1, po + 17) == 99 && gb(b1, po + 18) == 121) ?
    h_econ(b1, bo, blen) :
  // POST /v1/social-media (16)
  (plen == 16 && e4(b1, po + 4, 115, 111, 99, 105) == 1 && e4(b1, po + 8, 97, 108, 45, 109) == 1 &&
   e4(b1, po + 12, 101, 100, 105, 97) == 1) ?
    h_social(b1, bo, blen) :
  // POST /v1/conference-auth (19)
  (plen == 19 && e4(b1, po + 4, 99, 111, 110, 102) == 1 && e4(b1, po + 8, 101, 114, 101, 110) == 1 &&
   e4(b1, po + 12, 99, 101, 45, 97) == 1 && gb(b1, po + 16) == 117 && gb(b1, po + 17) == 116 && gb(b1, po + 18) == 104) ?
    h_conf_auth(b1, bo, blen) :
  // POST /v1/sanitize-text (17)
  (plen == 17 && e4(b1, po + 4, 115, 97, 110, 105) == 1 && e4(b1, po + 8, 116, 105, 122, 101) == 1 &&
   e4(b1, po + 12, 45, 116, 101, 120) == 1 && gb(b1, po + 16) == 116) ?
    h_sanitize(b1, bo, blen) :
  // POST /v1/offgrid-key (15)
  (plen == 15 && e4(b1, po + 4, 111, 102, 102, 103) == 1 && e4(b1, po + 8, 114, 105, 100, 45) == 1 &&
   gb(b1, po + 12) == 107 && gb(b1, po + 13) == 101 && gb(b1, po + 14) == 121) ?
    h_offgrid(b1, bo, blen) :
  send_not_found(b1);

effect(mmap, write, exit_group)
fn run_selftest(b:int) -> int =
  // "5000:1000:90:2:0" (16)
  let p1 = a8(b, a8(b, 18000, 53, 48, 48, 48, 58, 49, 48, 48), 48, 58, 57, 48, 58, 50, 58, 48) in
  // "169.254.169.254" (15)
  let p2 = a2(b, a1(b, a4(b, a8(b, 18032, 49, 54, 57, 46, 50, 53, 52, 46), 49, 54, 57, 46), 50), 53, 52) in
  // "8.8.8.8" (7)
  let p3 = a2(b, a1(b, a4(b, 18064, 56, 46, 56, 46), 56), 46, 56) in
  // "::ffff:10.0.0.1" (15)
  let p4 = a2(b, a1(b, a4(b, a8(b, 18096, 58, 58, 102, 102, 102, 102, 58, 49), 48, 46, 48, 46), 48), 46, 49) in
  let fa = 18200 in
  let ok = (p1 + p2 + p3 + p4 >= 0 &&
            parse_u64_fields(b, 18000, 16, 58, fa, 5) == 1 && rd64(b, fa) == 5000 && rd64(b, fa + 32) == 0 &&
            is_forb_ip(b, 18032, 15) == 1 && is_forb_ip(b, 18064, 7) == 0 &&
            is_forb_ip(b, 18096, 15) == 1) ? 1 : 0 in
  ok == 1 ?
    (let p = a8(b, a8(b, 16896, 83, 69, 76, 70, 84, 69, 83, 84), 95, 79, 75, 61, 51, 47, 51, 10) in
     let w = w_buf(b, 16896, p - 16896) in
     sys_exit(w >= 0 ? 0 : 99)) :
    (let w = sys_write_byte(2, 83) + sys_write_byte(2, 69) + sys_write_byte(2, 76) + sys_write_byte(2, 70) +
             sys_write_byte(2, 84) + sys_write_byte(2, 69) + sys_write_byte(2, 83) + sys_write_byte(2, 84) +
             sys_write_byte(2, 95) + sys_write_byte(2, 70) + sys_write_byte(2, 65) + sys_write_byte(2, 73) +
             sys_write_byte(2, 76) + sys_write_byte(2, 10) in
     sys_exit(w >= 0 ? 1 : 99));

effect(mmap, read, write, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(32768) in
  let argc = cli_argc() in
  argc >= 2 ?
    (is_selftest_arg(1) == 1 ? run_selftest(b) : sys_exit(2)) :
    (let total = read_all_stdin(b) in
     total == 0 ? sys_exit(2) :
     let w = handle_req(b, total) in
     sys_exit(w >= 0 ? 0 : 99));
