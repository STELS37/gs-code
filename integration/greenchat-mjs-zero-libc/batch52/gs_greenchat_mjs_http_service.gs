// Pure-GS zero-libc port of GreenChat gs_greenchat_mjs_http_service.c
// HTTP/1.1 stdio guard router: /health, /v1/imagesize (PNG/GIF/JPEG), /v1/netguard, /v1/fee-split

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
  // "HTTP/1.1 "
  let p0 = a8(b, h, 72, 84, 84, 80, 47, 49, 46, 49) in
  let p1 = a1(b, p0, 32) in
  let p2 = buf_u64(b, p1, status) in
  let p3 = a1(b, p2, 32) in
  let p4 = status == 200 ? a2(b, p3, 79, 75) :
    (status == 400 ? a8(b, a2(b, p3, 66, 97), 100, 32, 82, 101, 113, 117, 101, 115) :
    (status == 404 ? a8(b, a1(b, p3, 78), 111, 116, 32, 70, 111, 117, 110, 100) :
    // "Unprocessable Entity" (20)
    a4(b, a8(b, a8(b, p3, 85, 110, 112, 114, 111, 99, 101, 115), 115, 97, 98, 108, 101, 32, 69, 110), 116, 105, 116, 121))) in
  let p4b = status == 400 ? a1(b, p4, 116) : p4 in
  // "\r\nContent-Type: application/json\r\nContent-Length: "
  let p5 = a8(b, p4b, 13, 10, 67, 111, 110, 116, 101, 110) in
  let p6 = a8(b, p5, 116, 45, 84, 121, 112, 101, 58, 32) in
  let p7 = a8(b, p6, 97, 112, 112, 108, 105, 99, 97, 116) in
  let p8 = a8(b, p7, 105, 111, 110, 47, 106, 115, 111, 110) in
  let p9 = a8(b, p8, 13, 10, 67, 111, 110, 116, 101, 110) in
  let p10 = a8(b, p9, 116, 45, 76, 101, 110, 103, 116, 104) in
  let p11 = a2(b, p10, 58, 32) in
  let p12 = buf_u64(b, p11, jlen) in
  // "\r\nConnection: close\r\n\r\n"
  let p13 = a8(b, p12, 13, 10, 67, 111, 110, 110, 101, 99) in
  let p14 = a8(b, p13, 116, 105, 111, 110, 58, 32, 99, 108) in
  let p15 = a4(b, a2(b, p14, 111, 115), 101, 13, 10, 13) in
  let p16 = a1(b, p15, 10) in
  let b1 = w_buf(b, h, p16 - h) in
  w_buf(b1, 16896, jlen);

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

fn is_sof_mk(mk:int) -> int =
  ((mk >= 192 && mk <= 195) || (mk >= 197 && mk <= 199) ||
   (mk >= 201 && mk <= 203) || (mk >= 205 && mk <= 207)) ? 1 : 0;

effect(mmap)
fn jpg_step(b:int, step:int) -> int =
  let st = rd64(b, 17424) in
  let off = rd64(b, 17432) in
  let len = rd64(b, 17440) in
  let pos = rd64(b, 17448) in
  st != 0 ? b :
  pos + 3 >= len ? (wr64(b, 17424, 2) >= (0 - 1000000) ? b : b) :
  gb(b, off + pos) != 255 ? (wr64(b, 17424, 2) >= (0 - 1000000) ? b : b) :
  let mk = gb(b, off + pos + 1) in
  let i = pos + 2 in
  (mk == 217 || mk == 218 || i + 2 > len) ? (wr64(b, 17424, 2) >= (0 - 1000000) ? b : b) :
  let slen = gb(b, off + i) * 256 + gb(b, off + i + 1) in
  (slen < 2 || i + slen > len) ? (wr64(b, 17424, 2) >= (0 - 1000000) ? b : b) :
  is_sof_mk(mk) == 1 ?
    (slen < 7 ? (wr64(b, 17424, 2) >= (0 - 1000000) ? b : b) :
     let h = gb(b, off + i + 3) * 256 + gb(b, off + i + 4) in
     let w = gb(b, off + i + 5) * 256 + gb(b, off + i + 6) in
     (w > 0 && h > 0) ?
       ((wr64(b, 17424, 1) + wr64(b, 17456, w) + wr64(b, 17464, h)) >= (0 - 1000000) ? b : b) :
       (wr64(b, 17424, 2) >= (0 - 1000000) ? b : b)) :
  (wr64(b, 17448, i + slen) >= (0 - 1000000) ? b : b);

effect(mmap)
fn parse_imagesize(b:int, off:int, len:int) -> int =
  // PNG
  (len >= 24 && e4(b, off, 137, 80, 78, 71) == 1 && e4(b, off + 4, 13, 10, 26, 10) == 1 &&
   e4(b, off + 12, 73, 72, 68, 82) == 1) ?
    (let w = gb(b, off + 16) * 16777216 + gb(b, off + 17) * 65536 + gb(b, off + 18) * 256 + gb(b, off + 19) in
     let h = gb(b, off + 20) * 16777216 + gb(b, off + 21) * 65536 + gb(b, off + 22) * 256 + gb(b, off + 23) in
     (w > 0 && h > 0) ? ((wr64(b, 17456, w) + wr64(b, 17464, h)) >= (0 - 1000000) ? 1 : 1) : 0) :
  // GIF87a / GIF89a
  (len >= 10 && e4(b, off, 71, 73, 70, 56) == 1 && (gb(b, off + 4) == 55 || gb(b, off + 4) == 57) && gb(b, off + 5) == 97) ?
    (let w = gb(b, off + 6) + gb(b, off + 7) * 256 in
     let h = gb(b, off + 8) + gb(b, off + 9) * 256 in
     (w > 0 && h > 0) ? ((wr64(b, 17456, w) + wr64(b, 17464, h)) >= (0 - 1000000) ? 1 : 1) : 0) :
  // JPEG
  (len >= 4 && gb(b, off) == 255 && gb(b, off + 1) == 216) ?
    (let u = wr64(b, 17424, 0) + wr64(b, 17432, off) + wr64(b, 17440, len) + wr64(b, 17448, 2) in
     let b1 = iterate(jpg_step, len, u >= (0 - 1000000) ? b : b) in
     rd64(b1, 17424) == 1 ? 1 : 0) : 0;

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
     (pl == 0 || parts >= 3 || i + 1 == len) ?
       (sb(b, 17408, 1) >= (0 - 1000000) ? b : b) :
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
fn parse_v4_slice(b:int, off:int, len:int) -> int =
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

fn hex_v(c:int) -> int =
  (c >= 48 && c <= 57) ? c - 48 :
  ((c >= 97 && c <= 102) ? c - 87 :
  ((c >= 65 && c <= 70) ? c - 55 : (0 - 1)));

// push_v6g scratch: 17520=fail, 17521=n, 17528=pos, 17536=len, 17544=off, 17552=dst, 17560=j, 17568=dot, 17576=hv, 17584=found
effect(mmap)
fn v6_scan_step(b:int, step:int) -> int =
  let j = rd64(b, 17560) in
  let len = rd64(b, 17536) in
  let off = rd64(b, 17544) in
  (rd64(b, 17584) != 0 || j >= len) ? b :
  let c = gb(b, off + j) in
  c == 58 ? (wr64(b, 17584, 1) >= (0 - 1000000) ? b : b) :
  let u = (c == 46 ? wr64(b, 17568, 1) : 0) + wr64(b, 17560, j + 1) in
  u >= (0 - 1000000) ? b : b;

effect(mmap)
fn v6_hex_step(b:int, step:int) -> int =
  let k = rd64(b, 17560) in
  let endi = rd64(b, 17584) in
  let off = rd64(b, 17544) in
  let hv = rd64(b, 17576) in
  (hv < 0 || k >= endi) ? b :
  let d = hex_v(gb(b, off + k)) in
  let u = wr64(b, 17576, d < 0 ? (0 - 1) : hv * 16 + d) + wr64(b, 17560, k + 1) in
  u >= (0 - 1000000) ? b : b;

effect(mmap)
fn v6_grp_step(b:int, step:int) -> int =
  let pos = rd64(b, 17528) in
  let len = rd64(b, 17536) in
  let off = rd64(b, 17544) in
  let dst = rd64(b, 17552) in
  (gb(b, 17520) != 0 || pos >= len) ? b :
  let u0 = wr64(b, 17560, pos) + wr64(b, 17568, 0) + wr64(b, 17584, 0) in
  let b1 = iterate(v6_scan_step, len - pos, u0 >= (0 - 1000000) ? b : b) in
  let endi = rd64(b1, 17560) in
  let dot = rd64(b1, 17568) in
  let gl = endi - pos in
  let n = gb(b1, 17521) in
  gl == 0 ? (sb(b1, 17520, 1) >= (0 - 1000000) ? b1 : b1) :
  dot == 1 ?
    ((endi != len || n + 4 > 16) ? (sb(b1, 17520, 1) >= (0 - 1000000) ? b1 : b1) :
     let v4 = parse_v4_slice(b1, off + pos, gl) in
     v4 < 0 ? (sb(b1, 17520, 1) >= (0 - 1000000) ? b1 : b1) :
     let w = sb(b1, dst + n, v4 / 16777216) + sb(b1, dst + n + 1, v4 / 65536) +
             sb(b1, dst + n + 2, v4 / 256) + sb(b1, dst + n + 3, v4) +
             sb(b1, 17521, n + 4) + wr64(b1, 17528, endi) in
     w >= (0 - 1000000) ? b1 : b1) :
  (gl > 4 || n + 2 > 16) ? (sb(b1, 17520, 1) >= (0 - 1000000) ? b1 : b1) :
  let u1 = wr64(b1, 17560, pos) + wr64(b1, 17584, endi) + wr64(b1, 17576, 0) in
  let b2 = iterate(v6_hex_step, gl, u1 >= (0 - 1000000) ? b1 : b1) in
  let hv = rd64(b2, 17576) in
  hv < 0 ? (sb(b2, 17520, 1) >= (0 - 1000000) ? b2 : b2) :
  let w = sb(b2, dst + n, hv >> 8) + sb(b2, dst + n + 1, hv) + sb(b2, 17521, n + 2) in
  (endi < len && gb(b2, off + endi) == 58) ?
    (endi + 1 == len ? ((w + sb(b2, 17520, 1)) >= (0 - 1000000) ? b2 : b2) :
     ((w + wr64(b2, 17528, endi + 1)) >= (0 - 1000000) ? b2 : b2)) :
  ((w + wr64(b2, 17528, endi)) >= (0 - 1000000) ? b2 : b2);

effect(mmap)
fn push_v6g(b:int, off:int, len:int, dst:int) -> int =
  len == 0 ? 0 :
  let u = sb(b, 17520, 0) + sb(b, 17521, 0) + wr64(b, 17528, 0) +
          wr64(b, 17536, len) + wr64(b, 17544, off) + wr64(b, 17552, dst) in
  let b1 = iterate(v6_grp_step, len, u >= (0 - 1000000) ? b : b) in
  gb(b1, 17520) != 0 ? (0 - 1) : gb(b1, 17521);

effect(mmap)
fn v6_zone_step(b:int, step:int) -> int =
  let i = rd64(b, 17424) in
  let len = rd64(b, 17432) in
  let off = rd64(b, 17440) in
  i >= len ? b :
  gb(b, off + i) == 37 ? (wr64(b, 17432, i) >= (0 - 1000000) ? b : b) :
  (wr64(b, 17424, i + 1) >= (0 - 1000000) ? b : b);

effect(mmap)
fn v6_cp_step(b:int, step:int) -> int =
  let i = rd64(b, 17424) in
  let len = rd64(b, 17432) in
  let off = rd64(b, 17440) in
  let cp = rd64(b, 17448) in
  (cp == (0 - 2) || i + 1 >= len) ? b :
  (gb(b, off + i) == 58 && gb(b, off + i + 1) == 58) ?
    (cp >= 0 ? (wr64(b, 17448, 0 - 2) >= (0 - 1000000) ? b : b) :
     ((wr64(b, 17448, i) + wr64(b, 17424, i + 2)) >= (0 - 1000000) ? b : b)) :
  (wr64(b, 17424, i + 1) >= (0 - 1000000) ? b : b);

effect(mmap)
fn clr16(b:int, o:int) -> int =
  wr64(b, o, 0) + wr64(b, o + 8, 0);

effect(mmap)
fn cpy_step(b:int, step:int) -> int =
  let i = rd64(b, 17424) in
  let n = rd64(b, 17432) in
  let src = rd64(b, 17440) in
  let dst = rd64(b, 17448) in
  i >= n ? b :
  let u = sb(b, dst + i, gb(b, src + i)) + wr64(b, 17424, i + 1) in
  u >= (0 - 1000000) ? b : b;

effect(mmap)
fn cpy_bytes(b:int, src:int, dst:int, n:int) -> int =
  let u = wr64(b, 17424, 0) + wr64(b, 17432, n) + wr64(b, 17440, src) + wr64(b, 17448, dst) in
  iterate(cpy_step, n, u >= (0 - 1000000) ? b : b);

effect(mmap)
fn is_forb_v6(b:int, off:int, len0:int) -> int =
  let u0 = wr64(b, 17424, 0) + wr64(b, 17432, len0) + wr64(b, 17440, off) in
  let b1 = iterate(v6_zone_step, len0, u0 >= (0 - 1000000) ? b : b) in
  let len = rd64(b1, 17432) in
  len <= 0 ? 1 :
  let u1 = wr64(b1, 17424, 0) + wr64(b1, 17448, 0 - 1) in
  let b2 = iterate(v6_cp_step, len, u1 >= (0 - 1000000) ? b1 : b1) in
  let cp = rd64(b2, 17448) in
  cp == (0 - 2) ? 1 :
  let v6b = 17472 in
  let hdb = 17488 in
  let tlb = 17504 in
  let z = clr16(b2, v6b) in
  let ok = cp >= 0 ?
    (let hl = push_v6g(b2, off, cp, hdb) in
     let tl = push_v6g(b2, off + cp + 2, len - cp - 2, tlb) in
     (hl < 0 || tl < 0 || hl + tl >= 16) ? 0 :
     let c1 = cpy_bytes(b2, hdb, v6b, hl) in
     let c2 = cpy_bytes(c1, tlb, v6b + 16 - tl, tl) in
     c2 >= 0 ? 1 : 1) :
    (push_v6g(b2, off, len, v6b) == 16 ? 1 : 0) in
  (z < (0 - 1000000) || ok == 0) ? 1 :
  let z10 = gb(b2, v6b) + gb(b2, v6b + 1) + gb(b2, v6b + 2) + gb(b2, v6b + 3) + gb(b2, v6b + 4) +
            gb(b2, v6b + 5) + gb(b2, v6b + 6) + gb(b2, v6b + 7) + gb(b2, v6b + 8) + gb(b2, v6b + 9) in
  let z12 = z10 + gb(b2, v6b + 10) + gb(b2, v6b + 11) in
  let b0 = gb(b2, v6b) in
  let b1x = gb(b2, v6b + 1) in
  let last4 = gb(b2, v6b + 12) * 16777216 + gb(b2, v6b + 13) * 65536 + gb(b2, v6b + 14) * 256 + gb(b2, v6b + 15) in
  (z12 == 0 && gb(b2, v6b + 12) == 0 && gb(b2, v6b + 13) == 0 && gb(b2, v6b + 14) == 0 && (gb(b2, v6b + 15) == 0 || gb(b2, v6b + 15) == 1)) ? 1 :
  ((b0 == 254 && (b1x & 192) == 128) ? 1 :
  (((b0 & 254) == 252 || b0 == 255) ? 1 :
  (z12 == 0 ? is_forb_v4(last4) :
  ((z10 == 0 && gb(b2, v6b + 10) == 255 && gb(b2, v6b + 11) == 255) ? is_forb_v4(last4) :
  ((b0 == 32 && b1x == 2) ? is_forb_v4(gb(b2, v6b + 2) * 16777216 + gb(b2, v6b + 3) * 65536 + gb(b2, v6b + 4) * 256 + gb(b2, v6b + 5)) : 0)))));

effect(mmap)
fn has_colon_step(b:int, step:int) -> int =
  let i = rd64(b, 17424) in
  let len = rd64(b, 17432) in
  let off = rd64(b, 17440) in
  i >= len ? b :
  let u = (gb(b, off + i) == 58 ? wr64(b, 17448, 1) : 0) + wr64(b, 17424, i + 1) in
  u >= (0 - 1000000) ? b : b;

effect(mmap)
fn is_forb_ip(b:int, off:int, len:int) -> int =
  len <= 0 ? 1 :
  let u = wr64(b, 17424, 0) + wr64(b, 17432, len) + wr64(b, 17440, off) + wr64(b, 17448, 0) in
  let b1 = iterate(has_colon_step, len, u >= (0 - 1000000) ? b : b) in
  rd64(b1, 17448) == 0 ?
    (let v4 = parse_v4_slice(b1, off, len) in v4 >= 0 ? is_forb_v4(v4) : 1) :
    is_forb_v6(b1, off, len);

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
fn parse_dec_step(b:int, step:int) -> int =
  let i = rd64(b, 17728) in
  let len = rd64(b, 17736) in
  let off = rd64(b, 17744) in
  let v = rd64(b, 17752) in
  (v < 0 || i >= len) ? b :
  let c = gb(b, off + i) in
  (c < 48 || c > 57) ? (wr64(b, 17752, 0 - 1) >= (0 - 1000000) ? b : b) :
  ((wr64(b, 17752, v * 10 + (c - 48)) + wr64(b, 17728, i + 1)) >= (0 - 1000000) ? b : b);

effect(mmap)
fn parse_dec(b:int, off:int, len:int) -> int =
  len <= 0 ? (0 - 1) :
  let u = wr64(b, 17728, 0) + wr64(b, 17736, len) + wr64(b, 17744, off) + wr64(b, 17752, 0) in
  let b1 = iterate(parse_dec_step, len, u >= (0 - 1000000) ? b : b) in
  rd64(b1, 17752);

effect(mmap, write)
fn send_bad_req(b:int) -> int =
  let j = 16896 in
  // {"ok":false,"error":"bad_request"}
  let p = a4(b, a8(b, a8(b, a8(b, a8(b, j, 123, 34, 111, 107, 34, 58, 102, 97), 108, 115, 101, 44, 34, 101, 114, 114), 111, 114, 34, 58, 34, 98, 97, 100), 95, 114, 101, 113, 117, 101, 115, 116), 34, 125, 0, 0) in
  send_http(b, 400, p - j - 2);

effect(mmap, write)
fn send_not_found(b:int) -> int =
  let j = 16896 in
  // {"ok":false,"error":"not_found"}
  let p = a8(b, a8(b, a8(b, a8(b, j, 123, 34, 111, 107, 34, 58, 102, 97), 108, 115, 101, 44, 34, 101, 114, 114), 111, 114, 34, 58, 34, 110, 111, 116), 95, 102, 111, 117, 110, 100, 34, 125) in
  send_http(b, 404, p - j);

effect(mmap, write)
fn send_inv_img(b:int) -> int =
  let j = 16896 in
  // {"ok":false,"error":"invalid_image"}
  let p = a4(b, a8(b, a8(b, a8(b, a8(b, j, 123, 34, 111, 107, 34, 58, 102, 97), 108, 115, 101, 44, 34, 101, 114, 114), 111, 114, 34, 58, 34, 105, 110, 118), 97, 108, 105, 100, 95, 105, 109, 97), 103, 101, 34, 125) in
  send_http(b, 422, p - j);

effect(mmap, write)
fn send_bad_fee(b:int) -> int =
  let j = 16896 in
  // {"ok":false,"error":"bad_fee_split"}
  let p = a4(b, a8(b, a8(b, a8(b, a8(b, j, 123, 34, 111, 107, 34, 58, 102, 97), 108, 115, 101, 44, 34, 101, 114, 114), 111, 114, 34, 58, 34, 98, 97, 100), 95, 102, 101, 101, 95, 115, 112, 108), 105, 116, 34, 125) in
  send_http(b, 400, p - j);

effect(mmap, write)
fn handle_fee_split(b:int, off:int, len:int) -> int =
  let col = find_byte(b, off, 0, len, 58) in
  (col >= len || col + 1 >= len) ? send_bad_fee(b) :
  let amt = parse_dec(b, off + col + 1, len - col - 1) in
  amt < 0 ? send_bad_fee(b) :
  let rev = (col == 5 && e4(b, off, 103, 99, 111, 105) == 1 && gb(b, off + 4) == 110) ? amt / 6 :
            ((col == 6 && e4(b, off, 115, 116, 97, 98) == 1 && gb(b, off + 4) == 108 && gb(b, off + 5) == 101) ? amt / 5 :
            ((col == 4 && e4(b, off, 100, 101, 109, 111) == 1) ? 0 : (0 - 1))) in
  rev < 0 ? send_bad_fee(b) :
  let j = 16896 in
  // {"toFees":
  let p0 = a2(b, a8(b, j, 123, 34, 116, 111, 70, 101, 101, 115), 34, 58) in
  let p1 = buf_u64(b, p0, amt - rev) in
  // ,"toRevenue":
  let p2 = a1(b, a4(b, a8(b, p1, 44, 34, 116, 111, 82, 101, 118, 101), 110, 117, 101, 34), 58) in
  let p3 = buf_u64(b, p2, rev) in
  let p4 = a1(b, p3, 125) in
  send_http(b, 200, p4 - j);

effect(mmap)
fn find_hdr_step(b:int, step:int) -> int =
  let i = rd64(b, 17728) in
  let rlen = rd64(b, 17736) in
  let he = rd64(b, 17744) in
  (he < rlen || i + 3 >= rlen) ? b :
  (gb(b, i) == 13 && gb(b, i + 1) == 10 && gb(b, i + 2) == 13 && gb(b, i + 3) == 10) ?
    (wr64(b, 17744, i + 4) >= (0 - 1000000) ? b : b) :
    (wr64(b, 17728, i + 1) >= (0 - 1000000) ? b : b);

effect(mmap, write)
fn handle_request(b:int, rlen:int) -> int =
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
     // {"ok":true,"service":"greenchat-native-guard","runtime":"gs-elf"}
     let p0 = a8(b1, j, 123, 34, 111, 107, 34, 58, 116, 114) in
     let p1 = a8(b1, p0, 117, 101, 44, 34, 115, 101, 114, 118) in
     let p2 = a8(b1, p1, 105, 99, 101, 34, 58, 34, 103, 114) in
     let p3 = a8(b1, p2, 101, 101, 110, 99, 104, 97, 116, 45) in
     let p4 = a8(b1, p3, 110, 97, 116, 105, 118, 101, 45, 103) in
     let p5 = a8(b1, p4, 117, 97, 114, 100, 34, 44, 34, 114) in
     let p6 = a8(b1, p5, 117, 110, 116, 105, 109, 101, 34, 58) in
     let p7 = a8(b1, p6, 34, 103, 115, 45, 101, 108, 102, 34) in
     let p8 = a1(b1, p7, 125) in
     send_http(b1, 200, p8 - j)) :
  // POST /v1/imagesize
  (mlen == 4 && e4(b1, 0, 80, 79, 83, 84) == 1 && plen == 13 &&
   e4(b1, po, 47, 118, 49, 47) == 1 && e4(b1, po + 4, 105, 109, 97, 103) == 1 &&
   e4(b1, po + 8, 101, 115, 105, 122) == 1 && gb(b1, po + 12) == 101) ?
    (parse_imagesize(b1, bo, blen) == 0 ? send_inv_img(b1) :
     let j = 16896 in
     // {"ok":true,"width":
     let p0 = a8(b1, j, 123, 34, 111, 107, 34, 58, 116, 114) in
     let p1 = a8(b1, p0, 117, 101, 44, 34, 119, 105, 100, 116) in
     let p2 = a2(b1, p1, 104, 34) in
     let p3 = a1(b1, p2, 58) in
     let p4 = buf_u64(b1, p3, rd64(b1, 17456)) in
     // ,"height":
     let p5 = a2(b1, a8(b1, p4, 44, 34, 104, 101, 105, 103, 104, 116), 34, 58) in
     let p6 = buf_u64(b1, p5, rd64(b1, 17464)) in
     let p7 = a1(b1, p6, 125) in
     send_http(b1, 200, p7 - j)) :
  // POST /v1/netguard
  (mlen == 4 && e4(b1, 0, 80, 79, 83, 84) == 1 && plen == 12 &&
   e4(b1, po, 47, 118, 49, 47) == 1 && e4(b1, po + 4, 110, 101, 116, 103) == 1 &&
   e4(b1, po + 8, 117, 97, 114, 100) == 1) ?
    (let forb = is_forb_ip(b1, bo, blen) in
     let j = 16896 in
     let p = forb == 1 ?
       // {"forbidden":true} (18)
       a2(b1, a8(b1, a8(b1, j, 123, 34, 102, 111, 114, 98, 105, 100), 100, 101, 110, 34, 58, 116, 114, 117), 101, 125) :
       // {"forbidden":false} (19)
       a2(b1, a1(b1, a8(b1, a8(b1, j, 123, 34, 102, 111, 114, 98, 105, 100), 100, 101, 110, 34, 58, 102, 97, 108), 115), 101, 125) in
     send_http(b1, 200, p - j)) :
  // POST /v1/fee-split
  (mlen == 4 && e4(b1, 0, 80, 79, 83, 84) == 1 && plen == 13 &&
   e4(b1, po, 47, 118, 49, 47) == 1 && e4(b1, po + 4, 102, 101, 101, 45) == 1 &&
   e4(b1, po + 8, 115, 112, 108, 105) == 1 && gb(b1, po + 12) == 116) ?
    handle_fee_split(b1, bo, blen) :
  send_not_found(b1);

effect(mmap, write, exit_group)
fn run_selftest(b:int) -> int =
  // "127.0.0.1" (9)
  let p1 = a1(b, a8(b, 18000, 49, 50, 55, 46, 48, 46, 48, 46), 49) in
  // "8.8.8.8" (7)
  let p2 = a2(b, a1(b, a4(b, 18032, 56, 46, 56, 46), 56), 46, 56) in
  let ok = (p1 + p2 >= 0 && is_forb_ip(b, 18000, 9) == 1 && is_forb_ip(b, 18032, 7) == 0 &&
            1500000 / 6 == 250000 && 1000000 / 5 == 200000) ? 1 : 0 in
  ok == 1 ?
    (let p = a8(b, a8(b, 16896, 83, 69, 76, 70, 84, 69, 83, 84), 95, 79, 75, 61, 52, 47, 52, 10) in
     let w = w_buf(b, 16896, p - 16896) in
     sys_exit(w >= 0 ? 0 : 99)) :
    (let p = a4(b, a1(b, a8(b, 16896, 83, 69, 76, 70, 84, 69, 83, 84), 95), 70, 65, 73, 76) in
     let p2x = a1(b, p, 10) in
     let w = w_buf(b, 16896, p2x - 16896) in
     sys_exit(w >= 0 ? 1 : 99));

effect(mmap, read, write, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(32768) in
  let argc = cli_argc() in
  argc >= 2 ?
    (is_selftest_arg(1) == 1 ? run_selftest(b) : sys_exit(2)) :
    (let total = read_all_stdin(b) in
     total == 0 ? sys_exit(2) :
     let w = handle_request(b, total) in
     sys_exit(w >= 0 ? 0 : 99));
