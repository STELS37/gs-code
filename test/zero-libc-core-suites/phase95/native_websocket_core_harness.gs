// Pure-GS zero-libc port for 05_phase95

effect(mmap, write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(mmap) fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap)
fn wr64le(b:int, off:int, v:int) -> int =
  let _0 = (buf_set_byte(b, off, v & 255) + buf_set_byte(b, off + 1, (v >> 8) & 255) + buf_set_byte(b, off + 2, (v >> 16) & 255) + buf_set_byte(b, off + 3, (v >> 24) & 255)) & 0 in
  let _1 = (buf_set_byte(b, off + 4, (v >> 32) & 255) + buf_set_byte(b, off + 5, (v >> 40) & 255) + buf_set_byte(b, off + 6, (v >> 48) & 255) + buf_set_byte(b, off + 7, (v >> 56) & 255)) & 0 in
  (_0 + _1) & 0;

effect(mmap)
fn rd32le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd64le(b:int, off:int) -> int =
  let lo = rd32le(b, off) in
  let hi = rd32le(b, off + 4) in
  lo | (hi << 32);

effect(mmap)
fn strlen_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  buf_byte(p, i) == 0 ? (let _ = wr64le(box, 8, 1) + wr64le(box, 16, i) in box + (_ & 0)) : box;

effect(mmap)
fn c_strlen(box:int, p:int) -> int =
  let _0 = wr64le(box, 0, p) + wr64le(box, 8, 0) + wr64le(box, 16, 0) in
  let _1 = iterate(strlen_step, 1024, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 16);

effect(mmap)
fn streq_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let a = rd64le(box, 0) in
  let b = rd64le(box, 8) in
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca != cb ? (let _ = wr64le(box, 16, 1) + wr64le(box, 24, 0) in box + (_ & 0)) :
  ca == 0 ? (let _ = wr64le(box, 16, 1) + wr64le(box, 24, 1) in box + (_ & 0)) : box;

effect(mmap)
fn c_streq(box:int, a:int, b:int) -> int =
  let _0 = wr64le(box, 0, a) + wr64le(box, 8, b) + wr64le(box, 16, 0) + wr64le(box, 24, 0) in
  let _1 = iterate(streq_step, 1024, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 24);

effect(mmap, write)
fn wr_cstr(fd:int, box:int, p:int) -> int =
  let n = c_strlen(box, p) in
  n <= 0 ? 0 : fx_write(fd, p, n);

fn u_mod10(v:int) -> int =
  v >= 0 ? (v % 10) :
  let q = (((v >> 1) & 9223372036854775807) / 5) in
  let r = v - q * 10 in
  r < 0 ? r + 10 : r;

fn u_div10(v:int) -> int =
  v >= 0 ? (v / 10) :
  let q = (((v >> 1) & 9223372036854775807) / 5) in
  let r = v - q * 10 in
  r < 0 ? q - 1 : q;

fn u_gt(a:int, b:int) -> int =
  let sa = a < 0 ? 1 : 0 in
  let sb = b < 0 ? 1 : 0 in
  sa != sb ? (sa > sb ? 1 : 0) : (a > b ? 1 : 0);

fn u_lt(a:int, b:int) -> int = u_gt(b, a);
fn u_ge(a:int, b:int) -> int = u_gt(b, a) == 0 ? 1 : 0;
fn u_le(a:int, b:int) -> int = u_gt(a, b) == 0 ? 1 : 0;

effect(mmap)
fn fmt_u64_step(box:int, i:int) -> int =
  let v = rd64le(box, 0) in
  v == 0 ? box :
  let pos = rd64le(box, 8) in
  let tmp = rd64le(box, 16) in
  let _0 = buf_set_byte(tmp, pos, 48 + u_mod10(v)) in
  let _1 = wr64le(box, 0, u_div10(v)) + wr64le(box, 8, pos + 1) in
  box + ((_0 + _1) & 0);

effect(mmap)
fn rev_copy_step(box:int, i:int) -> int =
  let dst = rd64le(box, 0) in
  let tmp = rd64le(box, 8) in
  let n = rd64le(box, 16) in
  let _ = buf_set_byte(dst, i, buf_byte(tmp, n - 1 - i)) in
  box + (_ & 0);

effect(mmap)
fn u64_to_str(box:int, dst:int, tmp:int, v:int) -> int =
  v == 0 ?
    (let _ = buf_set_byte(dst, 0, 48) + buf_set_byte(dst, 1, 0) in 1 + (_ & 0)) :
  (let _0 = wr64le(box, 0, v) + wr64le(box, 8, 0) + wr64le(box, 16, tmp) in
   let _1 = iterate(fmt_u64_step, 24, box + (_0 & 0)) in
   let n = rd64le(box + (_1 & 0), 8) in
   let _2 = wr64le(box, 0, dst) + wr64le(box, 8, tmp) + wr64le(box, 16, n) in
   let _3 = iterate(rev_copy_step, n, box + (_2 & 0)) in
   let _4 = buf_set_byte(dst, n, 0) in
   n + ((_3 + _4) & 0));

effect(mmap, write)
fn wr_u64(fd:int, box:int, tmp:int, v:int) -> int =
  let out = tmp + 32 in
  let n = u64_to_str(box, out, tmp, v) in
  fx_write(fd, out, n);

effect(mmap, write)
fn wr_i64(fd:int, box:int, tmp:int, v:int) -> int =
  v < 0 ?
    (let _1 = buf_set_byte(tmp + 63, 0, 45) in
     let _2 = fx_write(fd, tmp + 63, 1) in
     let _3 = wr_u64(fd, box, tmp, 0 - v) in
     (_1 + _2 + _3) & 0) :
  wr_u64(fd, box, tmp, v);

fn hex_nib(n:int) -> int =
  let d = n & 15 in
  d < 10 ? (48 + d) : (87 + d);

fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 97 && c <= 102) ? (c - 87) :
  (c >= 65 && c <= 70) ? (c - 55) : -1;

effect(mmap, write)
fn wr_hex32(fd:int, tmp:int, v:int) -> int =
  let _0 = (buf_set_byte(tmp, 0, hex_nib(v >> 28)) + buf_set_byte(tmp, 1, hex_nib(v >> 24)) +
            buf_set_byte(tmp, 2, hex_nib(v >> 20)) + buf_set_byte(tmp, 3, hex_nib(v >> 16))) & 0 in
  let _1 = (buf_set_byte(tmp, 4, hex_nib(v >> 12)) + buf_set_byte(tmp, 5, hex_nib(v >> 8)) +
            buf_set_byte(tmp, 6, hex_nib(v >> 4)) + buf_set_byte(tmp, 7, hex_nib(v))) & 0 in
  fx_write(fd, tmp + ((_0 + _1) & 0), 8);

effect(mmap, write)
fn wr_hex64(fd:int, tmp:int, v:int) -> int =
  let _0 = (buf_set_byte(tmp, 0, hex_nib(v >> 60)) + buf_set_byte(tmp, 1, hex_nib(v >> 56)) +
            buf_set_byte(tmp, 2, hex_nib(v >> 52)) + buf_set_byte(tmp, 3, hex_nib(v >> 48))) & 0 in
  let _1 = (buf_set_byte(tmp, 4, hex_nib(v >> 44)) + buf_set_byte(tmp, 5, hex_nib(v >> 40)) +
            buf_set_byte(tmp, 6, hex_nib(v >> 36)) + buf_set_byte(tmp, 7, hex_nib(v >> 32))) & 0 in
  let _2 = (buf_set_byte(tmp, 8, hex_nib(v >> 28)) + buf_set_byte(tmp, 9, hex_nib(v >> 24)) +
            buf_set_byte(tmp, 10, hex_nib(v >> 20)) + buf_set_byte(tmp, 11, hex_nib(v >> 16))) & 0 in
  let _3 = (buf_set_byte(tmp, 12, hex_nib(v >> 12)) + buf_set_byte(tmp, 13, hex_nib(v >> 8)) +
            buf_set_byte(tmp, 14, hex_nib(v >> 4)) + buf_set_byte(tmp, 15, hex_nib(v))) & 0 in
  fx_write(fd, tmp + ((_0 + _1 + _2 + _3) & 0), 16);

effect(mmap)
fn wr_hex_bytes_step(box:int, i:int) -> int =
  let src = rd64le(box, 0) in
  let dst = rd64le(box, 8) in
  let b = buf_byte(src, i) in
  let _0 = buf_set_byte(dst, i * 2, hex_nib(b >> 4)) in
  let _1 = buf_set_byte(dst, i * 2 + 1, hex_nib(b & 15)) in
  box + ((_0 + _1) & 0);

effect(mmap, write)
fn wr_hex_bytes(fd:int, box:int, tmp:int, src:int, n:int) -> int =
  n <= 0 ? 0 :
  (let _0 = wr64le(box, 0, src) + wr64le(box, 8, tmp) in
   let _1 = iterate(wr_hex_bytes_step, n, box + (_0 & 0)) in
   fx_write(fd, tmp + (_1 & 0), n * 2));

effect(mmap)
fn pu64_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let c = buf_byte(p, i) in
  c == 0 ?
    (let _ = wr64le(box, 16, i == 0 ? 2 : 1) in box + (_ & 0)) :
  (c < 48 || c > 57) ?
    (let _ = wr64le(box, 16, 2) in box + (_ & 0)) :
  let d = c - 48 in
  let v = rd64le(box, 8) in
  let lim_q = 1844674407370955161 in
  let lim_r = 5 in
  (u_gt(v, lim_q) != 0 || (v == lim_q && d > lim_r)) ?
    (let _ = wr64le(box, 16, 2) in box + (_ & 0)) :
  (let _ = wr64le(box, 8, v * 10 + d) in box + (_ & 0));

effect(mmap)
fn parse_u64(box:int, p:int, out_p:int) -> int =
  p == 0 || buf_byte(p, 0) == 0 ? 0 :
  (let _0 = wr64le(box, 0, p) + wr64le(box, 8, 0) + wr64le(box, 16, 0) in
   let _1 = iterate(pu64_step, 32, box + (_0 & 0)) in
   let st = rd64le(box + (_1 & 0), 16) in
   let v = rd64le(box + (_1 & 0), 8) in
   st == 1 ? (let _2 = wr64le(out_p, 0, v) in 1 + (_2 & 0)) : 0);

effect(mmap)
fn pu64_hex_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let base = rd64le(box, 24) in
  let c = buf_byte(p, i) in
  c == 0 ?
    (let _ = wr64le(box, 16, i == 0 ? 2 : 1) in box + (_ & 0)) :
  let d = (c >= 48 && c <= 57) ? (c - 48) :
          (base == 16 && c >= 97 && c <= 102) ? (c - 87) :
          (base == 16 && c >= 65 && c <= 70) ? (c - 55) : -1 in
  d < 0 ? (let _ = wr64le(box, 16, 2) in box + (_ & 0)) :
  let v = rd64le(box, 8) in
  let _ = wr64le(box, 8, v * base + d) in
  box + (_ & 0);

effect(mmap)
fn parse_u64_hex(box:int, p:int, out_p:int) -> int =
  p == 0 || buf_byte(p, 0) == 0 ? 0 :
  let c0 = buf_byte(p, 0) in
  let c1 = buf_byte(p, 1) in
  let is_hex = (c0 == 48 && (c1 == 120 || c1 == 88)) ? 1 : 0 in
  let sp = is_hex != 0 ? (p + 2) : p in
  buf_byte(sp, 0) == 0 ? 0 :
  (let _0 = wr64le(box, 0, sp) + wr64le(box, 8, 0) + wr64le(box, 16, 0) + wr64le(box, 24, is_hex != 0 ? 16 : 10) in
   let _1 = iterate(pu64_hex_step, 128, box + (_0 & 0)) in
   let st = rd64le(box + (_1 & 0), 16) in
   let v = rd64le(box + (_1 & 0), 8) in
   st == 1 ? (let _2 = wr64le(out_p, 0, v) in 1 + (_2 & 0)) : 0);

effect(mmap)
fn parse_i64_strict(box:int, p:int, out_p:int) -> int =
  p == 0 || buf_byte(p, 0) == 0 ? 0 :
  let c0 = buf_byte(p, 0) in
  let neg = c0 == 45 ? 1 : 0 in
  let sp = neg != 0 ? (p + 1) : p in
  buf_byte(sp, 0) == 0 ? 0 :
  let ok = parse_u64(box, sp, out_p) in
  ok == 0 ? 0 :
  let u = rd64le(out_p, 0) in
  let max_pos = 9223372036854775807 in
  let max_neg = (0 - 9223372036854775807) - 1 in
  neg != 0 ?
    (u == max_neg ? 1 :
     u_gt(u, max_pos) != 0 ? 0 :
     (let _ = wr64le(out_p, 0, 0 - u) in 1 + (_ & 0))) :
  (u_gt(u, max_pos) != 0 ? 0 : 1);

effect(mmap)
fn parse_i64_plus_strict(box:int, p:int, out_p:int) -> int =
  p == 0 || buf_byte(p, 0) == 0 ? 0 :
  let c0 = buf_byte(p, 0) in
  let neg = c0 == 45 ? 1 : 0 in
  let sp = (c0 == 45 || c0 == 43) ? (p + 1) : p in
  buf_byte(sp, 0) == 0 ? 0 :
  let ok = parse_u64(box, sp, out_p) in
  ok == 0 ? 0 :
  let u = rd64le(out_p, 0) in
  let max_pos = 9223372036854775807 in
  let max_neg = (0 - 9223372036854775807) - 1 in
  neg != 0 ?
    (u == max_neg ? 1 :
     u_gt(u, max_pos) != 0 ? 0 :
     (let _ = wr64le(out_p, 0, 0 - u) in 1 + (_ & 0))) :
  (u_gt(u, max_pos) != 0 ? 0 : 1);

effect(mmap)
fn parse_u64_wrap_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let c = buf_byte(p, i) in
  c == 0 ? (let _ = wr64le(box, 16, i == 0 ? 2 : 1) in box + (_ & 0)) :
  (c < 48 || c > 57) ? (let _ = wr64le(box, 16, 2) in box + (_ & 0)) :
  let v = rd64le(box, 8) in
  let _ = wr64le(box, 8, v * 10 + (c - 48)) in
  box + (_ & 0);

effect(mmap)
fn parse_i64_wrap(box:int, p:int, out_p:int) -> int =
  p == 0 || buf_byte(p, 0) == 0 ? 0 :
  let c0 = buf_byte(p, 0) in
  let neg = c0 == 45 ? 1 : 0 in
  let sp = neg != 0 ? (p + 1) : p in
  buf_byte(sp, 0) == 0 ? 0 :
  (let _0 = wr64le(box, 0, sp) + wr64le(box, 8, 0) + wr64le(box, 16, 0) in
   let _1 = iterate(parse_u64_wrap_step, 128, box + (_0 & 0)) in
   let st = rd64le(box + (_1 & 0), 16) in
   let u = rd64le(box + (_1 & 0), 8) in
   st == 1 ? (let _2 = wr64le(out_p, 0, neg != 0 ? (0 - u) : u) in 1 + (_2 & 0)) : 0);

effect(mmap)
fn argv_ptr(av:int, i:int) -> int = cli_argv_ptr(i) + (av & 0);

effect(mmap)
fn argc_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  argv_ptr(box, i) == 0 ? (let _ = wr64le(box, 0, i) + wr64le(box, 8, 1) in box + (_ & 0)) : box;

effect(mmap)
fn count_argc(box:int) -> int =
  let _0 = wr64le(box, 0, 0) + wr64le(box, 8, 0) in
  let _1 = iterate(argc_step, 64, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 0);

fn fnv64_byte(h:int, b:int) -> int =
  (h ^ (b & 255)) * 1099511628211;

fn fnv64_u32(h:int, v:int) -> int =
  let h0 = fnv64_byte(h, v & 255) in
  let h1 = fnv64_byte(h0, (v >> 8) & 255) in
  let h2 = fnv64_byte(h1, (v >> 16) & 255) in
  fnv64_byte(h2, (v >> 24) & 255);

fn fnv64_u64(h:int, v:int) -> int =
  let h0 = fnv64_byte(h, v & 255) in
  let h1 = fnv64_byte(h0, (v >> 8) & 255) in
  let h2 = fnv64_byte(h1, (v >> 16) & 255) in
  let h3 = fnv64_byte(h2, (v >> 24) & 255) in
  let h4 = fnv64_byte(h3, (v >> 32) & 255) in
  let h5 = fnv64_byte(h4, (v >> 40) & 255) in
  let h6 = fnv64_byte(h5, (v >> 48) & 255) in
  fnv64_byte(h6, (v >> 56) & 255);

effect(mmap)
fn fnv64_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let c = buf_byte(p, i) in
  c == 0 ? (let _ = wr64le(box, 16, 1) in box + (_ & 0)) :
  let _ = wr64le(box, 8, fnv64_byte(rd64le(box, 8), c)) in
  box + (_ & 0);

effect(mmap)
fn fnv64_str(box:int, h:int, p:int) -> int =
  let _0 = wr64le(box, 0, p) + wr64le(box, 8, h) + wr64le(box, 16, 0) in
  let _1 = iterate(fnv64_step, 1024, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 8);

fn fnv32_byte(h:int, b:int) -> int =
  ((h ^ (b & 255)) * 16777619) & 4294967295;

effect(mmap)
fn fnv32_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let c = buf_byte(p, i) in
  c == 0 ? (let _ = wr64le(box, 16, 1) in box + (_ & 0)) :
  let _ = wr64le(box, 8, fnv32_byte(rd64le(box, 8), c)) in
  box + (_ & 0);

effect(mmap)
fn fnv32_str(box:int, p:int) -> int =
  let _0 = wr64le(box, 0, p) + wr64le(box, 8, 2166136261) + wr64le(box, 16, 0) in
  let _1 = iterate(fnv32_step, 1024, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 8) & 4294967295;

effect(mmap)
fn decode_hex_step(box:int, i:int) -> int =
  let err = rd64le(box, 24) in
  err != 0 ? box :
  let src = rd64le(box, 0) in
  let dst = rd64le(box, 8) in
  let hi = hex_val(buf_byte(src, i * 2)) in
  let lo = hex_val(buf_byte(src, i * 2 + 1)) in
  (hi < 0 || lo < 0) ? (let _ = wr64le(box, 24, 1) in box + (_ & 0)) :
  let _ = buf_set_byte(dst, i, (hi << 4) | lo) in
  box + (_ & 0);

effect(mmap)
fn decode_hex(box:int, src:int, dst:int, max_out:int, out_len_p:int) -> int =
  let n = c_strlen(box, src) in
  (n < 0 || (n & 1) != 0 || (n / 2) > max_out) ? 0 :
  let mlen = n / 2 in
  mlen == 0 ? (let _ = wr64le(out_len_p, 0, 0) in 1 + (_ & 0)) :
  (let _0 = wr64le(box, 0, src) + wr64le(box, 8, dst) + wr64le(box, 24, 0) in
   let _1 = iterate(decode_hex_step, mlen, box + (_0 & 0)) in
   rd64le(box + (_1 & 0), 24) != 0 ? 0 :
   (let _2 = wr64le(out_len_p, 0, mlen) in 1 + (_2 & 0)));

effect(mmap)
fn put_u16be(b:int, off:int, v:int) -> int =
  (buf_set_byte(b, off, (v >> 8) & 255) + buf_set_byte(b, off + 1, v & 255)) & 0;

effect(mmap)
fn put_u32be(b:int, off:int, v:int) -> int =
  (buf_set_byte(b, off, (v >> 24) & 255) + buf_set_byte(b, off + 1, (v >> 16) & 255) +
   buf_set_byte(b, off + 2, (v >> 8) & 255) + buf_set_byte(b, off + 3, v & 255)) & 0;

effect(mmap)
fn get_u16be(b:int, off:int) -> int =
  (buf_byte(b, off) << 8) | buf_byte(b, off + 1);

effect(mmap)
fn get_u32be(b:int, off:int) -> int =
  (buf_byte(b, off) << 24) | (buf_byte(b, off + 1) << 16) | (buf_byte(b, off + 2) << 8) | buf_byte(b, off + 3);

effect(mmap)
fn s_0(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1024, 45) + buf_set_byte(m, 1025, 45) + buf_set_byte(m, 1026, 115) + buf_set_byte(m, 1027, 101) + buf_set_byte(m, 1028, 108) + buf_set_byte(m, 1029, 102) + buf_set_byte(m, 1030, 116) + buf_set_byte(m, 1031, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1032, 115) + buf_set_byte(m, 1033, 116) + buf_set_byte(m, 1034, 0)) & 0 in
  m + 1024 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_1(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1040, 56) + buf_set_byte(m, 1041, 49) + buf_set_byte(m, 1042, 56) + buf_set_byte(m, 1043, 53) + buf_set_byte(m, 1044, 51) + buf_set_byte(m, 1045, 55) + buf_set_byte(m, 1046, 102) + buf_set_byte(m, 1047, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1048, 50) + buf_set_byte(m, 1049, 49) + buf_set_byte(m, 1050, 51) + buf_set_byte(m, 1051, 100) + buf_set_byte(m, 1052, 55) + buf_set_byte(m, 1053, 102) + buf_set_byte(m, 1054, 57) + buf_set_byte(m, 1055, 102)) & 0 in
  let _z2 = (buf_set_byte(m, 1056, 52) + buf_set_byte(m, 1057, 100) + buf_set_byte(m, 1058, 53) + buf_set_byte(m, 1059, 49) + buf_set_byte(m, 1060, 53) + buf_set_byte(m, 1061, 56) + buf_set_byte(m, 1062, 0)) & 0 in
  m + 1040 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_2(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1072, 56) + buf_set_byte(m, 1073, 49) + buf_set_byte(m, 1074, 48) + buf_set_byte(m, 1075, 53) + buf_set_byte(m, 1076, 52) + buf_set_byte(m, 1077, 56) + buf_set_byte(m, 1078, 54) + buf_set_byte(m, 1079, 53)) & 0 in
  let _z1 = (buf_set_byte(m, 1080, 54) + buf_set_byte(m, 1081, 99) + buf_set_byte(m, 1082, 54) + buf_set_byte(m, 1083, 99) + buf_set_byte(m, 1084, 54) + buf_set_byte(m, 1085, 102) + buf_set_byte(m, 1086, 0)) & 0 in
  m + 1072 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1088, 56) + buf_set_byte(m, 1089, 51) + buf_set_byte(m, 1090, 48) + buf_set_byte(m, 1091, 48) + buf_set_byte(m, 1092, 0)) & 0 in
  m + 1088 + ((_z0) & 0);

effect(mmap)
fn s_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1104, 56) + buf_set_byte(m, 1105, 50) + buf_set_byte(m, 1106, 102) + buf_set_byte(m, 1107, 102) + buf_set_byte(m, 1108, 56) + buf_set_byte(m, 1109, 48) + buf_set_byte(m, 1110, 48) + buf_set_byte(m, 1111, 48)) & 0 in
  let _z1 = (buf_set_byte(m, 1112, 48) + buf_set_byte(m, 1113, 48) + buf_set_byte(m, 1114, 48) + buf_set_byte(m, 1115, 48) + buf_set_byte(m, 1116, 48) + buf_set_byte(m, 1117, 48) + buf_set_byte(m, 1118, 48) + buf_set_byte(m, 1119, 48)) & 0 in
  let _z2 = (buf_set_byte(m, 1120, 48) + buf_set_byte(m, 1121, 48) + buf_set_byte(m, 1122, 48) + buf_set_byte(m, 1123, 48) + buf_set_byte(m, 1124, 0)) & 0 in
  m + 1104 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 101) + buf_set_byte(m, 1137, 100) + buf_set_byte(m, 1138, 97) + buf_set_byte(m, 1139, 48) + buf_set_byte(m, 1140, 56) + buf_set_byte(m, 1141, 48) + buf_set_byte(m, 1142, 0)) & 0 in
  m + 1136 + ((_z0) & 0);

effect(mmap)
fn s_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 72) + buf_set_byte(m, 1153, 101) + buf_set_byte(m, 1154, 108) + buf_set_byte(m, 1155, 108) + buf_set_byte(m, 1156, 111) + buf_set_byte(m, 1157, 0)) & 0 in
  m + 1152 + ((_z0) & 0);

effect(mmap)
fn s_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1168, 83) + buf_set_byte(m, 1169, 69) + buf_set_byte(m, 1170, 76) + buf_set_byte(m, 1171, 70) + buf_set_byte(m, 1172, 84) + buf_set_byte(m, 1173, 69) + buf_set_byte(m, 1174, 83) + buf_set_byte(m, 1175, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1176, 95) + buf_set_byte(m, 1177, 80) + buf_set_byte(m, 1178, 65) + buf_set_byte(m, 1179, 83) + buf_set_byte(m, 1180, 83) + buf_set_byte(m, 1181, 32) + buf_set_byte(m, 1182, 56) + buf_set_byte(m, 1183, 47)) & 0 in
  let _z2 = (buf_set_byte(m, 1184, 56) + buf_set_byte(m, 1185, 10) + buf_set_byte(m, 1186, 0)) & 0 in
  m + 1168 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1200, 83) + buf_set_byte(m, 1201, 69) + buf_set_byte(m, 1202, 76) + buf_set_byte(m, 1203, 70) + buf_set_byte(m, 1204, 84) + buf_set_byte(m, 1205, 69) + buf_set_byte(m, 1206, 83) + buf_set_byte(m, 1207, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1208, 95) + buf_set_byte(m, 1209, 70) + buf_set_byte(m, 1210, 65) + buf_set_byte(m, 1211, 73) + buf_set_byte(m, 1212, 76) + buf_set_byte(m, 1213, 32) + buf_set_byte(m, 1214, 0)) & 0 in
  m + 1200 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 47) + buf_set_byte(m, 1217, 56) + buf_set_byte(m, 1218, 10) + buf_set_byte(m, 1219, 0)) & 0 in
  m + 1216 + ((_z0) & 0);

effect(mmap)
fn s_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 100) + buf_set_byte(m, 1233, 101) + buf_set_byte(m, 1234, 99) + buf_set_byte(m, 1235, 111) + buf_set_byte(m, 1236, 100) + buf_set_byte(m, 1237, 101) + buf_set_byte(m, 1238, 0)) & 0 in
  m + 1232 + ((_z0) & 0);

effect(mmap)
fn s_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 101) + buf_set_byte(m, 1249, 118) + buf_set_byte(m, 1250, 101) + buf_set_byte(m, 1251, 110) + buf_set_byte(m, 1252, 116) + buf_set_byte(m, 1253, 61) + buf_set_byte(m, 1254, 0)) & 0 in
  m + 1248 + ((_z0) & 0);

effect(mmap)
fn s_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 32) + buf_set_byte(m, 1265, 99) + buf_set_byte(m, 1266, 111) + buf_set_byte(m, 1267, 110) + buf_set_byte(m, 1268, 115) + buf_set_byte(m, 1269, 117) + buf_set_byte(m, 1270, 109) + buf_set_byte(m, 1271, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1272, 100) + buf_set_byte(m, 1273, 61) + buf_set_byte(m, 1274, 0)) & 0 in
  m + 1264 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 32) + buf_set_byte(m, 1281, 108) + buf_set_byte(m, 1282, 101) + buf_set_byte(m, 1283, 110) + buf_set_byte(m, 1284, 61) + buf_set_byte(m, 1285, 0)) & 0 in
  m + 1280 + ((_z0) & 0);

effect(mmap)
fn s_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 32) + buf_set_byte(m, 1297, 104) + buf_set_byte(m, 1298, 101) + buf_set_byte(m, 1299, 120) + buf_set_byte(m, 1300, 61) + buf_set_byte(m, 1301, 0)) & 0 in
  m + 1296 + ((_z0) & 0);

effect(mmap)
fn s_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1312, 10) + buf_set_byte(m, 1313, 0)) & 0 in
  m + 1312 + ((_z0) & 0);

effect(mmap)
fn s_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1328, 102) + buf_set_byte(m, 1329, 114) + buf_set_byte(m, 1330, 97) + buf_set_byte(m, 1331, 109) + buf_set_byte(m, 1332, 101) + buf_set_byte(m, 1333, 95) + buf_set_byte(m, 1334, 108) + buf_set_byte(m, 1335, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1336, 110) + buf_set_byte(m, 1337, 0)) & 0 in
  m + 1328 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1344, 119) + buf_set_byte(m, 1345, 105) + buf_set_byte(m, 1346, 114) + buf_set_byte(m, 1347, 101) + buf_set_byte(m, 1348, 61) + buf_set_byte(m, 1349, 0)) & 0 in
  m + 1344 + ((_z0) & 0);

effect(mmap)
fn s_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1360, 117) + buf_set_byte(m, 1361, 116) + buf_set_byte(m, 1362, 102) + buf_set_byte(m, 1363, 56) + buf_set_byte(m, 1364, 0)) & 0 in
  m + 1360 + ((_z0) & 0);

effect(mmap)
fn s_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1376, 118) + buf_set_byte(m, 1377, 97) + buf_set_byte(m, 1378, 108) + buf_set_byte(m, 1379, 105) + buf_set_byte(m, 1380, 100) + buf_set_byte(m, 1381, 61) + buf_set_byte(m, 1382, 0)) & 0 in
  m + 1376 + ((_z0) & 0);


fn valid_opcode(op:int) -> int =
  (op == 0 || op == 1 || op == 2 || op == 8 || op == 9 || op == 10) ? 1 : 0;

fn wire_frame_len(plen:int, masked:int) -> int =
  let ext = u_lt(plen, 126) != 0 ? 0 : u_le(plen, 65535) != 0 ? 2 : 8 in
  2 + ext + (masked != 0 ? 4 : 0) + plen;

effect(mmap)
fn utf8_step(ctx:int, step:int) -> int =
  let st = rd64le(ctx, 24) in
  st != 0 ? ctx :
  let i = rd64le(ctx, 16) in
  let n = rd64le(ctx, 8) in
  i >= n ? (let _ = wr64le(ctx, 24, 1) in ctx + (_ & 0)) :
  let b = rd64le(ctx, 0) in
  let c0 = buf_byte(b, i) in
  c0 < 128 ? (let _ = wr64le(ctx, 16, i + 1) in ctx + (_ & 0)) :
  (c0 >= 194 && c0 <= 223) ?
    ((i + 1 >= n || (buf_byte(b, i + 1) & 192) != 128) ?
       (let _ = wr64le(ctx, 24, 2) in ctx + (_ & 0)) :
       (let _ = wr64le(ctx, 16, i + 2) in ctx + (_ & 0))) :
  (c0 >= 224 && c0 <= 239) ?
    (i + 2 >= n ? (let _ = wr64le(ctx, 24, 2) in ctx + (_ & 0)) :
     let c1 = buf_byte(b, i + 1) in
     let c2 = buf_byte(b, i + 2) in
     ((c1 & 192) != 128 || (c2 & 192) != 128 || (c0 == 224 && c1 < 160) || (c0 == 237 && c1 >= 160)) ?
       (let _ = wr64le(ctx, 24, 2) in ctx + (_ & 0)) :
       (let _ = wr64le(ctx, 16, i + 3) in ctx + (_ & 0))) :
  (c0 >= 240 && c0 <= 244) ?
    (i + 3 >= n ? (let _ = wr64le(ctx, 24, 2) in ctx + (_ & 0)) :
     let c1 = buf_byte(b, i + 1) in
     let c2 = buf_byte(b, i + 2) in
     let c3 = buf_byte(b, i + 3) in
     ((c1 & 192) != 128 || (c2 & 192) != 128 || (c3 & 192) != 128 || (c0 == 240 && c1 < 144) || (c0 == 244 && c1 > 143)) ?
       (let _ = wr64le(ctx, 24, 2) in ctx + (_ & 0)) :
       (let _ = wr64le(ctx, 16, i + 4) in ctx + (_ & 0))) :
  (let _ = wr64le(ctx, 24, 2) in ctx + (_ & 0));

effect(mmap)
fn check_utf8(ctx:int, b:int, n:int) -> int =
  let _0 = wr64le(ctx, 0, b) + wr64le(ctx, 8, n) + wr64le(ctx, 16, 0) + wr64le(ctx, 24, 0) in
  let _1 = iterate(utf8_step, n + 1, ctx + (_0 & 0)) in
  rd64le(ctx + (_1 & 0), 24) == 1 ? 1 : 0;

effect(mmap)
fn unmask_step(ctx:int, i:int) -> int =
  let src = rd64le(ctx, 0) in
  let dst = rd64le(ctx, 8) in
  let masked = rd64le(ctx, 16) in
  let keyp = rd64le(ctx, 24) in
  let b = buf_byte(src, i) in
  let v = masked != 0 ? (b ^ buf_byte(keyp, i & 3)) : b in
  let _ = buf_set_byte(dst, i, v) in
  ctx + (_ & 0);

effect(mmap)
fn len64_step(ctx:int, i:int) -> int =
  let b = rd64le(ctx, 0) in
  let v = rd64le(ctx, 8) in
  let _ = wr64le(ctx, 8, (v << 8) | buf_byte(b, 2 + i)) in
  ctx + (_ & 0);

effect(mmap)
fn ws_decode(ctx:int, buf:int, n:int, role:int, cap:int, out:int, pay:int) -> int =
  let _0 = wr64le(out, 0, 0) + wr64le(out, 8, 0) + wr64le(out, 16, 0) in
  n < 2 ? (_0 & 0) :
  let b0 = buf_byte(buf, 0) in
  let b1 = buf_byte(buf, 1) in
  let fin = (b0 >> 7) & 1 in
  let rsv = (b0 >> 4) & 7 in
  let op = b0 & 15 in
  let masked = (b1 >> 7) & 1 in
  let len0 = b1 & 127 in
  (rsv != 0 || valid_opcode(op) == 0) ? (let _ = wr64le(out, 0, 1002) in _ & 0) :
  (op >= 8 && (fin == 0 || len0 > 125)) ? (let _ = wr64le(out, 0, 1002) in _ & 0) :
  ((role == 0 && masked == 0) || (role == 1 && masked != 0)) ? (let _ = wr64le(out, 0, 1002) in _ & 0) :
  let len_ok = len0 < 126 ? 1 :
    len0 == 126 ? (n < 4 ? 0 : get_u16be(buf, 2) < 126 ? 2 : 1) :
    (n < 10 ? 0 : (buf_byte(buf, 2) & 128) != 0 ? 2 : 1) in
  len_ok == 0 ? 0 :
  len_ok == 2 ? (let _ = wr64le(out, 0, 1002) in _ & 0) :
  let lval = len0 < 126 ? len0 :
    len0 == 126 ? get_u16be(buf, 2) :
    (let _a = wr64le(ctx, 0, buf) + wr64le(ctx, 8, 0) in
     let _b = iterate(len64_step, 8, ctx + (_a & 0)) in
     rd64le(ctx + (_b & 0), 8)) in
  (len0 == 127 && u_le(lval, 65535) != 0) ? (let _ = wr64le(out, 0, 1002) in _ & 0) :
  let off0 = len0 < 126 ? 2 : len0 == 126 ? 4 : 10 in
  u_gt(lval, cap) != 0 ? (let _ = wr64le(out, 0, 1009) in _ & 0) :
  (masked != 0 && n < off0 + 4) ? 0 :
  let keyp = buf + off0 in
  let off1 = masked != 0 ? (off0 + 4) : off0 in
  u_lt(n, off1 + lval) != 0 ? 0 :
  let _cp = lval <= 256 ?
    (let _a = wr64le(ctx, 0, buf + off1) + wr64le(ctx, 8, pay) + wr64le(ctx, 16, masked) + wr64le(ctx, 24, keyp) in
     let _b = iterate(unmask_step, lval, ctx + (_a & 0)) in _b & 0) : 0 in
  (op == 1 && fin != 0 && lval <= 256 && check_utf8(ctx, pay, lval) == 0) ?
    (let _ = wr64le(out, 0, 1007) + wr64le(out, 8, 0) + wr64le(out, 16, 0) in (_cp + _) & 0) :
  (let _ = wr64le(out, 0, op) + wr64le(out, 8, off1 + lval) + wr64le(out, 16, lval) in (_cp + _) & 0);

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let res = m + 640 in
  let ctx = m + 8192 in
  let raw = m + 8704 in
  let pay = m + 9728 in
  let ac = count_argc(box) in
  ac < 2 ? 2 :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, s_0(m)) != 0 ?
    (let _d1 = decode_hex(box, s_1(m), raw, 128, o1) in
     let _w1 = ws_decode(ctx, raw, rd64le(o1, 0), 0, 16, res, pay) in
     let p1 = _d1 != 0 && rd64le(res, 0) == 1 && rd64le(res, 8) == 11 && rd64le(res, 16) == 5 && buf_byte(pay, 0) == 72 && buf_byte(pay, 4) == 111 ? 1 : 0 in
     let _w2 = ws_decode(ctx, raw, rd64le(o1, 0), 0, 4, res, pay) in
     let p2 = rd64le(res, 0) == 1009 ? 1 : 0 in
     let _d3 = decode_hex(box, s_2(m), raw, 128, o1) in
     let _w3 = ws_decode(ctx, raw, rd64le(o1, 0), 0, 16, res, pay) in
     let p3 = rd64le(res, 0) == 1002 ? 1 : 0 in
     let _w4 = ws_decode(ctx, raw, rd64le(o1, 0), 1, 16, res, pay) in
     let p4 = rd64le(res, 0) == 1 && rd64le(res, 16) == 5 ? 1 : 0 in
     let _d5 = decode_hex(box, s_3(m), raw, 128, o1) in
     let _w5 = ws_decode(ctx, raw, rd64le(o1, 0), 1, 16, res, pay) in
     let p5 = rd64le(res, 0) == 1002 ? 1 : 0 in
     let _d6 = decode_hex(box, s_4(m), raw, 128, o1) in
     let _w6 = ws_decode(ctx, raw, rd64le(o1, 0), 0, 16, res, pay) in
     let p6 = rd64le(res, 0) == 1002 ? 1 : 0 in
     let _d7 = decode_hex(box, s_5(m), raw, 128, o1) in
     let p7 = check_utf8(ctx, raw, 3) == 0 && check_utf8(ctx, s_6(m), 5) == 1 ? 1 : 0 in
     let p8 = wire_frame_len(5, 1) == 11 && wire_frame_len(126, 0) == 130 && wire_frame_len(65536, 1) == 65550 ? 1 : 0 in
     let pass = p1+p2+p3+p4+p5+p6+p7+p8 in
     let _u = (_w1+_w2+_w3+_w4+_w5+_w6+_d3+_d5+_d6+_d7) & 0 in
     pass == 8 ? (let _ = wr_cstr(1, box, s_7(m)) in 0 + ((_u + _) & 0)) :
       (let _ = wr_cstr(1, box, s_8(m)) + wr_u64(1, box, tmp, pass) + wr_cstr(1, box, s_9(m)) in 1 + ((_u + _) & 0))) :
  (ac == 5 && c_streq(box, cmd, s_10(m)) != 0) ?
    (let dk = decode_hex(box, argv_ptr(box, 2), raw, 512, o1) in
     let k2 = parse_u64(box, argv_ptr(box, 3), o2) in
     let k3 = parse_u64(box, argv_ptr(box, 4), o3) in
     (dk == 0 || k2 == 0 || u_gt(rd64le(o2, 0), 1) != 0 || k3 == 0) ? 2 :
     let _w = ws_decode(ctx, raw, rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0), res, pay) in
     let ev = rd64le(res, 0) in
     let pl = rd64le(res, 16) in
     let _0 = wr_cstr(1, box, s_11(m)) + wr_u64(1, box, tmp, ev) +
              wr_cstr(1, box, s_12(m)) + wr_u64(1, box, tmp, rd64le(res, 8)) +
              wr_cstr(1, box, s_13(m)) + wr_u64(1, box, tmp, pl) in
     let _1 = (ev > 0 && ev < 1000 && pl > 0 && pl <= 256) ?
       (wr_cstr(1, box, s_14(m)) + wr_hex_bytes(1, box, tmp, pay, pl)) : 0 in
     let _2 = wr_cstr(1, box, s_15(m)) in
     0 + ((_w + _0 + _1 + _2) & 0)) :
  (ac == 4 && c_streq(box, cmd, s_16(m)) != 0) ?
    (let k1 = parse_u64(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64(box, argv_ptr(box, 3), o2) in
     (k1 == 0 || k2 == 0 || u_gt(rd64le(o2, 0), 1) != 0) ? 2 :
     let _ = wr_cstr(1, box, s_17(m)) + wr_u64(1, box, tmp, wire_frame_len(rd64le(o1, 0), rd64le(o2, 0))) + wr_cstr(1, box, s_15(m)) in
     0 + (_ & 0)) :
  (ac == 3 && c_streq(box, cmd, s_18(m)) != 0) ?
    (let dk = decode_hex(box, argv_ptr(box, 2), raw, 256, o1) in
     dk == 0 ? 2 :
     let _ = wr_cstr(1, box, s_19(m)) + wr_u64(1, box, tmp, check_utf8(ctx, raw, rd64le(o1, 0))) + wr_cstr(1, box, s_15(m)) in
     0 + (_ & 0)) :
  2;


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
