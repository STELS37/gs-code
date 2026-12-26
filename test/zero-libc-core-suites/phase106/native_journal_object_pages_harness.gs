// Pure-GS zero-libc port for 01_phase106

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
  let _z0 = (buf_set_byte(m, 1024, 69) + buf_set_byte(m, 1025, 82) + buf_set_byte(m, 1026, 82) + buf_set_byte(m, 1027, 95) + buf_set_byte(m, 1028, 65) + buf_set_byte(m, 1029, 82) + buf_set_byte(m, 1030, 71) + buf_set_byte(m, 1031, 83)) & 0 in
  let _z1 = (buf_set_byte(m, 1032, 10) + buf_set_byte(m, 1033, 0)) & 0 in
  m + 1024 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_1(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1040, 45) + buf_set_byte(m, 1041, 45) + buf_set_byte(m, 1042, 115) + buf_set_byte(m, 1043, 101) + buf_set_byte(m, 1044, 108) + buf_set_byte(m, 1045, 102) + buf_set_byte(m, 1046, 116) + buf_set_byte(m, 1047, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1048, 115) + buf_set_byte(m, 1049, 116) + buf_set_byte(m, 1050, 0)) & 0 in
  m + 1040 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_2(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1056, 111) + buf_set_byte(m, 1057, 98) + buf_set_byte(m, 1058, 106) + buf_set_byte(m, 1059, 45) + buf_set_byte(m, 1060, 112) + buf_set_byte(m, 1061, 97) + buf_set_byte(m, 1062, 103) + buf_set_byte(m, 1063, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1064, 45) + buf_set_byte(m, 1065, 118) + buf_set_byte(m, 1066, 49) + buf_set_byte(m, 1067, 0)) & 0 in
  m + 1056 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1072, 83) + buf_set_byte(m, 1073, 69) + buf_set_byte(m, 1074, 76) + buf_set_byte(m, 1075, 70) + buf_set_byte(m, 1076, 84) + buf_set_byte(m, 1077, 69) + buf_set_byte(m, 1078, 83) + buf_set_byte(m, 1079, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1080, 61) + buf_set_byte(m, 1081, 80) + buf_set_byte(m, 1082, 65) + buf_set_byte(m, 1083, 83) + buf_set_byte(m, 1084, 83) + buf_set_byte(m, 1085, 32) + buf_set_byte(m, 1086, 116) + buf_set_byte(m, 1087, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1088, 115) + buf_set_byte(m, 1089, 116) + buf_set_byte(m, 1090, 115) + buf_set_byte(m, 1091, 61) + buf_set_byte(m, 1092, 49) + buf_set_byte(m, 1093, 48) + buf_set_byte(m, 1094, 47) + buf_set_byte(m, 1095, 49)) & 0 in
  let _z3 = (buf_set_byte(m, 1096, 48) + buf_set_byte(m, 1097, 32) + buf_set_byte(m, 1098, 115) + buf_set_byte(m, 1099, 117) + buf_set_byte(m, 1100, 105) + buf_set_byte(m, 1101, 116) + buf_set_byte(m, 1102, 101) + buf_set_byte(m, 1103, 61)) & 0 in
  let _z4 = (buf_set_byte(m, 1104, 110) + buf_set_byte(m, 1105, 97) + buf_set_byte(m, 1106, 116) + buf_set_byte(m, 1107, 105) + buf_set_byte(m, 1108, 118) + buf_set_byte(m, 1109, 101) + buf_set_byte(m, 1110, 45) + buf_set_byte(m, 1111, 106)) & 0 in
  let _z5 = (buf_set_byte(m, 1112, 111) + buf_set_byte(m, 1113, 117) + buf_set_byte(m, 1114, 114) + buf_set_byte(m, 1115, 110) + buf_set_byte(m, 1116, 97) + buf_set_byte(m, 1117, 108) + buf_set_byte(m, 1118, 45) + buf_set_byte(m, 1119, 111)) & 0 in
  let _z6 = (buf_set_byte(m, 1120, 98) + buf_set_byte(m, 1121, 106) + buf_set_byte(m, 1122, 101) + buf_set_byte(m, 1123, 99) + buf_set_byte(m, 1124, 116) + buf_set_byte(m, 1125, 45) + buf_set_byte(m, 1126, 112) + buf_set_byte(m, 1127, 97)) & 0 in
  let _z7 = (buf_set_byte(m, 1128, 103) + buf_set_byte(m, 1129, 101) + buf_set_byte(m, 1130, 115) + buf_set_byte(m, 1131, 32) + buf_set_byte(m, 1132, 112) + buf_set_byte(m, 1133, 104) + buf_set_byte(m, 1134, 97) + buf_set_byte(m, 1135, 115)) & 0 in
  let _z8 = (buf_set_byte(m, 1136, 101) + buf_set_byte(m, 1137, 61) + buf_set_byte(m, 1138, 49) + buf_set_byte(m, 1139, 48) + buf_set_byte(m, 1140, 54) + buf_set_byte(m, 1141, 10) + buf_set_byte(m, 1142, 0)) & 0 in
  m + 1072 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8) & 0);

effect(mmap)
fn s_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 83) + buf_set_byte(m, 1153, 69) + buf_set_byte(m, 1154, 76) + buf_set_byte(m, 1155, 70) + buf_set_byte(m, 1156, 84) + buf_set_byte(m, 1157, 69) + buf_set_byte(m, 1158, 83) + buf_set_byte(m, 1159, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1160, 61) + buf_set_byte(m, 1161, 70) + buf_set_byte(m, 1162, 65) + buf_set_byte(m, 1163, 73) + buf_set_byte(m, 1164, 76) + buf_set_byte(m, 1165, 10) + buf_set_byte(m, 1166, 0)) & 0 in
  m + 1152 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1168, 112) + buf_set_byte(m, 1169, 97) + buf_set_byte(m, 1170, 103) + buf_set_byte(m, 1171, 101) + buf_set_byte(m, 1172, 0)) & 0 in
  m + 1168 + ((_z0) & 0);

effect(mmap)
fn s_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 69) + buf_set_byte(m, 1185, 82) + buf_set_byte(m, 1186, 82) + buf_set_byte(m, 1187, 95) + buf_set_byte(m, 1188, 80) + buf_set_byte(m, 1189, 65) + buf_set_byte(m, 1190, 82) + buf_set_byte(m, 1191, 83)) & 0 in
  let _z1 = (buf_set_byte(m, 1192, 69) + buf_set_byte(m, 1193, 10) + buf_set_byte(m, 1194, 0)) & 0 in
  m + 1184 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1200, 115) + buf_set_byte(m, 1201, 116) + buf_set_byte(m, 1202, 97) + buf_set_byte(m, 1203, 114) + buf_set_byte(m, 1204, 116) + buf_set_byte(m, 1205, 61) + buf_set_byte(m, 1206, 0)) & 0 in
  m + 1200 + ((_z0) & 0);

effect(mmap)
fn s_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 32) + buf_set_byte(m, 1217, 108) + buf_set_byte(m, 1218, 101) + buf_set_byte(m, 1219, 110) + buf_set_byte(m, 1220, 61) + buf_set_byte(m, 1221, 0)) & 0 in
  m + 1216 + ((_z0) & 0);

effect(mmap)
fn s_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 32) + buf_set_byte(m, 1233, 111) + buf_set_byte(m, 1234, 102) + buf_set_byte(m, 1235, 102) + buf_set_byte(m, 1236, 61) + buf_set_byte(m, 1237, 0)) & 0 in
  m + 1232 + ((_z0) & 0);

effect(mmap)
fn s_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 32) + buf_set_byte(m, 1249, 112) + buf_set_byte(m, 1250, 97) + buf_set_byte(m, 1251, 103) + buf_set_byte(m, 1252, 101) + buf_set_byte(m, 1253, 115) + buf_set_byte(m, 1254, 61) + buf_set_byte(m, 1255, 0)) & 0 in
  m + 1248 + ((_z0) & 0);

effect(mmap)
fn s_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 10) + buf_set_byte(m, 1265, 0)) & 0 in
  m + 1264 + ((_z0) & 0);

effect(mmap)
fn s_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 69) + buf_set_byte(m, 1281, 77) + buf_set_byte(m, 1282, 80) + buf_set_byte(m, 1283, 84) + buf_set_byte(m, 1284, 89) + buf_set_byte(m, 1285, 10) + buf_set_byte(m, 1286, 0)) & 0 in
  m + 1280 + ((_z0) & 0);

effect(mmap)
fn s_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 72) + buf_set_byte(m, 1297, 69) + buf_set_byte(m, 1298, 65) + buf_set_byte(m, 1299, 68) + buf_set_byte(m, 1300, 69) + buf_set_byte(m, 1301, 82) + buf_set_byte(m, 1302, 95) + buf_set_byte(m, 1303, 77)) & 0 in
  let _z1 = (buf_set_byte(m, 1304, 73) + buf_set_byte(m, 1305, 83) + buf_set_byte(m, 1306, 77) + buf_set_byte(m, 1307, 65) + buf_set_byte(m, 1308, 84) + buf_set_byte(m, 1309, 67) + buf_set_byte(m, 1310, 72) + buf_set_byte(m, 1311, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1312, 0)) & 0 in
  m + 1296 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1328, 66) + buf_set_byte(m, 1329, 65) + buf_set_byte(m, 1330, 68) + buf_set_byte(m, 1331, 95) + buf_set_byte(m, 1332, 79) + buf_set_byte(m, 1333, 82) + buf_set_byte(m, 1334, 68) + buf_set_byte(m, 1335, 73)) & 0 in
  let _z1 = (buf_set_byte(m, 1336, 78) + buf_set_byte(m, 1337, 65) + buf_set_byte(m, 1338, 76) + buf_set_byte(m, 1339, 10) + buf_set_byte(m, 1340, 0)) & 0 in
  m + 1328 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1344, 109) + buf_set_byte(m, 1345, 97) + buf_set_byte(m, 1346, 103) + buf_set_byte(m, 1347, 105) + buf_set_byte(m, 1348, 99) + buf_set_byte(m, 1349, 0)) & 0 in
  m + 1344 + ((_z0) & 0);

effect(mmap)
fn s_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1360, 71) + buf_set_byte(m, 1361, 83) + buf_set_byte(m, 1362, 74) + buf_set_byte(m, 1363, 79) + buf_set_byte(m, 1364, 66) + buf_set_byte(m, 1365, 74) + buf_set_byte(m, 1366, 48) + buf_set_byte(m, 1367, 49)) & 0 in
  let _z1 = (buf_set_byte(m, 1368, 10) + buf_set_byte(m, 1369, 0)) & 0 in
  m + 1360 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1376, 71) + buf_set_byte(m, 1377, 83) + buf_set_byte(m, 1378, 74) + buf_set_byte(m, 1379, 80) + buf_set_byte(m, 1380, 65) + buf_set_byte(m, 1381, 67) + buf_set_byte(m, 1382, 75) + buf_set_byte(m, 1383, 50)) & 0 in
  let _z1 = (buf_set_byte(m, 1384, 10) + buf_set_byte(m, 1385, 0)) & 0 in
  m + 1376 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1392, 66) + buf_set_byte(m, 1393, 65) + buf_set_byte(m, 1394, 68) + buf_set_byte(m, 1395, 95) + buf_set_byte(m, 1396, 77) + buf_set_byte(m, 1397, 65) + buf_set_byte(m, 1398, 71) + buf_set_byte(m, 1399, 73)) & 0 in
  let _z1 = (buf_set_byte(m, 1400, 67) + buf_set_byte(m, 1401, 10) + buf_set_byte(m, 1402, 0)) & 0 in
  m + 1392 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1408, 67) + buf_set_byte(m, 1409, 79) + buf_set_byte(m, 1410, 82) + buf_set_byte(m, 1411, 82) + buf_set_byte(m, 1412, 85) + buf_set_byte(m, 1413, 80) + buf_set_byte(m, 1414, 84) + buf_set_byte(m, 1415, 10)) & 0 in
  let _z1 = (buf_set_byte(m, 1416, 0)) & 0 in
  m + 1408 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1424, 115) + buf_set_byte(m, 1425, 116) + buf_set_byte(m, 1426, 114) + buf_set_byte(m, 1427, 101) + buf_set_byte(m, 1428, 97) + buf_set_byte(m, 1429, 109) + buf_set_byte(m, 1430, 0)) & 0 in
  m + 1424 + ((_z0) & 0);

effect(mmap)
fn s_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1440, 79) + buf_set_byte(m, 1441, 75) + buf_set_byte(m, 1442, 32) + buf_set_byte(m, 1443, 112) + buf_set_byte(m, 1444, 97) + buf_set_byte(m, 1445, 103) + buf_set_byte(m, 1446, 101) + buf_set_byte(m, 1447, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1448, 61) + buf_set_byte(m, 1449, 0)) & 0 in
  m + 1440 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1456, 69) + buf_set_byte(m, 1457, 78) + buf_set_byte(m, 1458, 68) + buf_set_byte(m, 1459, 69) + buf_set_byte(m, 1460, 68) + buf_set_byte(m, 1461, 95) + buf_set_byte(m, 1462, 69) + buf_set_byte(m, 1463, 65)) & 0 in
  let _z1 = (buf_set_byte(m, 1464, 82) + buf_set_byte(m, 1465, 76) + buf_set_byte(m, 1466, 89) + buf_set_byte(m, 1467, 10) + buf_set_byte(m, 1468, 0)) & 0 in
  m + 1456 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1472, 84) + buf_set_byte(m, 1473, 79) + buf_set_byte(m, 1474, 79) + buf_set_byte(m, 1475, 95) + buf_set_byte(m, 1476, 77) + buf_set_byte(m, 1477, 65) + buf_set_byte(m, 1478, 78) + buf_set_byte(m, 1479, 89)) & 0 in
  let _z1 = (buf_set_byte(m, 1480, 10) + buf_set_byte(m, 1481, 0)) & 0 in
  m + 1472 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_24(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1488, 99) + buf_set_byte(m, 1489, 97) + buf_set_byte(m, 1490, 115) + buf_set_byte(m, 1491, 0)) & 0 in
  m + 1488 + ((_z0) & 0);

effect(mmap)
fn s_25(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1504, 65) + buf_set_byte(m, 1505, 67) + buf_set_byte(m, 1506, 67) + buf_set_byte(m, 1507, 69) + buf_set_byte(m, 1508, 80) + buf_set_byte(m, 1509, 84) + buf_set_byte(m, 1510, 69) + buf_set_byte(m, 1511, 68)) & 0 in
  let _z1 = (buf_set_byte(m, 1512, 10) + buf_set_byte(m, 1513, 0)) & 0 in
  m + 1504 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_26(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1520, 67) + buf_set_byte(m, 1521, 79) + buf_set_byte(m, 1522, 78) + buf_set_byte(m, 1523, 70) + buf_set_byte(m, 1524, 76) + buf_set_byte(m, 1525, 73) + buf_set_byte(m, 1526, 67) + buf_set_byte(m, 1527, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1528, 10) + buf_set_byte(m, 1529, 0)) & 0 in
  m + 1520 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_27(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1536, 69) + buf_set_byte(m, 1537, 82) + buf_set_byte(m, 1538, 82) + buf_set_byte(m, 1539, 95) + buf_set_byte(m, 1540, 67) + buf_set_byte(m, 1541, 77) + buf_set_byte(m, 1542, 68) + buf_set_byte(m, 1543, 10)) & 0 in
  let _z1 = (buf_set_byte(m, 1544, 0)) & 0 in
  m + 1536 + ((_z0 + _z1) & 0);


fn u_div64(v:int) -> int = (v >> 6) & 288230376151711743;

effect(mmap)
fn resolve_page(ord:int, tot:int, hdr:int, out:int) -> int =
  tot != hdr ? 3 :
  tot == 0 ? (let _ = wr64le(out, 0, 0) + wr64le(out, 8, 0) + wr64le(out, 16, 0) + wr64le(out, 24, 0) in 2 + (_ & 0)) :
  u_ge(ord, tot) != 0 ? 4 :
  let start = u_div64(ord) * 64 in
  let rem = tot - start in
  let plen = u_lt(rem, 64) != 0 ? rem : 64 in
  let pages = u_div64(tot + 63) in
  let _ = wr64le(out, 0, start) + wr64le(out, 8, plen) + wr64le(out, 16, ord - start) + wr64le(out, 24, pages) in
  0 + (_ & 0);

effect(mmap)
fn verify_magic_crc(box:int, mag:int, ecrc:int, payload:int) -> int =
  let kind = mag == 5139533304034897969 ? 0 : mag == 5139533308312636210 ? 1 : -1 in
  kind < 0 ? 5 :
  let got = fnv32_str(box, payload) in
  got != (ecrc & 4294967295) ? 6 : kind;

effect(mmap)
fn stream_check(decl:int, got:int, out_pages:int) -> int =
  u_lt(got, decl) != 0 ? 3 :
  u_gt(got, decl) != 0 ? 4 :
  (let _ = wr64le(out_pages, 0, u_div64(decl + 63)) in 0 + (_ & 0));

fn cas_append(er:int, ar:int, eh:int, ah:int) -> int =
  (er != ar || eh != ah) ? 7 : 0;

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let o4 = m + 560 in
  let res = m + 640 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(2, box, s_0(m)) in 1 + (_ & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, s_1(m)) != 0 ?
    (let p1 = resolve_page(0, 321, 321, res) == 0 && rd64le(res, 0) == 0 && rd64le(res, 8) == 64 && rd64le(res, 16) == 0 && rd64le(res, 24) == 6 ? 1 : 0 in
     let p2 = resolve_page(63, 321, 321, res) == 0 && rd64le(res, 0) == 0 && rd64le(res, 8) == 64 && rd64le(res, 16) == 63 ? 1 : 0 in
     let p3 = resolve_page(64, 321, 321, res) == 0 && rd64le(res, 0) == 64 && rd64le(res, 8) == 64 && rd64le(res, 16) == 0 ? 1 : 0 in
     let p4 = resolve_page(300, 321, 321, res) == 0 && rd64le(res, 0) == 256 && rd64le(res, 8) == 64 && rd64le(res, 16) == 44 && rd64le(res, 24) == 6 ? 1 : 0 in
     let p5 = resolve_page(320, 321, 321, res) == 0 && rd64le(res, 0) == 320 && rd64le(res, 8) == 1 && rd64le(res, 16) == 0 ? 1 : 0 in
     let p6 = resolve_page(0, 0, 0, res) == 2 && rd64le(res, 24) == 0 ? 1 : 0 in
     let p7 = resolve_page(0, 80, 81, res) == 3 && resolve_page(80, 80, 80, res) == 4 ? 1 : 0 in
     let crc = fnv32_str(box, s_2(m)) in
     let p8 = verify_magic_crc(box, 5139533304034897969, crc, s_2(m)) == 0 &&
              verify_magic_crc(box, 5139533308312636210, crc, s_2(m)) == 1 &&
              verify_magic_crc(box, 3735928559, crc, s_2(m)) == 5 &&
              verify_magic_crc(box, 5139533308312636210, crc ^ 1, s_2(m)) == 6 ? 1 : 0 in
     let p9 = stream_check(321, 321, o1) == 0 && rd64le(o1, 0) == 6 && stream_check(2, 1, o1) == 3 && stream_check(1, 2, o1) == 4 ? 1 : 0 in
     let p10 = cas_append(32, 32, 65261, 65261) == 0 && cas_append(32, 33, 65261, 65261) == 7 && cas_append(32, 32, 65261, 48879) == 7 ? 1 : 0 in
     (p1+p2+p3+p4+p5+p6+p7+p8+p9+p10) == 10 ?
       (let _ = wr_cstr(1, box, s_3(m)) in 0 + (_ & 0)) :
       (let _ = wr_cstr(2, box, s_4(m)) in 1 + (_ & 0))) :
  c_streq(box, cmd, s_5(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(2, box, s_0(m)) in 1 + (_ & 0)) :
     let k1 = parse_u64_hex(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64_hex(box, argv_ptr(box, 3), o2) in
     let k3 = parse_u64_hex(box, argv_ptr(box, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? (let _ = wr_cstr(2, box, s_6(m)) in 2 + (_ & 0)) :
     let rc = resolve_page(rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0), res) in
     rc == 0 ?
       (let _ = wr_cstr(1, box, s_7(m)) + wr_u64(1, box, tmp, rd64le(res, 0)) +
                wr_cstr(1, box, s_8(m)) + wr_u64(1, box, tmp, rd64le(res, 8)) +
                wr_cstr(1, box, s_9(m)) + wr_u64(1, box, tmp, rd64le(res, 16)) +
                wr_cstr(1, box, s_10(m)) + wr_u64(1, box, tmp, rd64le(res, 24)) +
                wr_cstr(1, box, s_11(m)) in 0 + (_ & 0)) :
     rc == 2 ? (let _ = wr_cstr(1, box, s_12(m)) in 0 + (_ & 0)) :
     rc == 3 ? (let _ = wr_cstr(1, box, s_13(m)) in 3 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_14(m)) in 4 + (_ & 0))) :
  c_streq(box, cmd, s_15(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(2, box, s_0(m)) in 1 + (_ & 0)) :
     let k1 = parse_u64_hex(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64_hex(box, argv_ptr(box, 3), o2) in
     (k1 == 0 || k2 == 0) ? (let _ = wr_cstr(2, box, s_6(m)) in 2 + (_ & 0)) :
     let rc = verify_magic_crc(box, rd64le(o1, 0), rd64le(o2, 0), argv_ptr(box, 4)) in
     rc == 0 ? (let _ = wr_cstr(1, box, s_16(m)) in 0 + (_ & 0)) :
     rc == 1 ? (let _ = wr_cstr(1, box, s_17(m)) in 0 + (_ & 0)) :
     rc == 5 ? (let _ = wr_cstr(1, box, s_18(m)) in 5 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_19(m)) in 6 + (_ & 0))) :
  c_streq(box, cmd, s_20(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(2, box, s_0(m)) in 1 + (_ & 0)) :
     let k1 = parse_u64_hex(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64_hex(box, argv_ptr(box, 3), o2) in
     (k1 == 0 || k2 == 0) ? (let _ = wr_cstr(2, box, s_6(m)) in 2 + (_ & 0)) :
     let rc = stream_check(rd64le(o1, 0), rd64le(o2, 0), o3) in
     rc == 0 ? (let _ = wr_cstr(1, box, s_21(m)) + wr_u64(1, box, tmp, rd64le(o3, 0)) + wr_cstr(1, box, s_11(m)) in 0 + (_ & 0)) :
     rc == 3 ? (let _ = wr_cstr(1, box, s_22(m)) in 3 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_23(m)) in 4 + (_ & 0))) :
  c_streq(box, cmd, s_24(m)) != 0 ?
    (ac != 6 ? (let _ = wr_cstr(2, box, s_0(m)) in 1 + (_ & 0)) :
     let k1 = parse_u64_hex(box, argv_ptr(box, 2), o1) in
     let k2 = parse_u64_hex(box, argv_ptr(box, 3), o2) in
     let k3 = parse_u64_hex(box, argv_ptr(box, 4), o3) in
     let k4 = parse_u64_hex(box, argv_ptr(box, 5), o4) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0) ? (let _ = wr_cstr(2, box, s_6(m)) in 2 + (_ & 0)) :
     cas_append(rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0), rd64le(o4, 0)) == 0 ?
       (let _ = wr_cstr(1, box, s_25(m)) in 0 + (_ & 0)) :
       (let _ = wr_cstr(1, box, s_26(m)) in 7 + (_ & 0))) :
  (let _ = wr_cstr(2, box, s_27(m)) in 1 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
