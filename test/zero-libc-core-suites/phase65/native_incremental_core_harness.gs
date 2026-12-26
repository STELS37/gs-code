// Pure-GS zero-libc port for 14_phase65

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
  let _z0 = (buf_set_byte(m, 1024, 69) + buf_set_byte(m, 1025, 82) + buf_set_byte(m, 1026, 82) + buf_set_byte(m, 1027, 61) + buf_set_byte(m, 1028, 109) + buf_set_byte(m, 1029, 105) + buf_set_byte(m, 1030, 115) + buf_set_byte(m, 1031, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 1032, 105) + buf_set_byte(m, 1033, 110) + buf_set_byte(m, 1034, 103) + buf_set_byte(m, 1035, 95) + buf_set_byte(m, 1036, 99) + buf_set_byte(m, 1037, 109) + buf_set_byte(m, 1038, 100) + buf_set_byte(m, 1039, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1040, 0)) & 0 in
  m + 1024 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_1(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1056, 45) + buf_set_byte(m, 1057, 45) + buf_set_byte(m, 1058, 115) + buf_set_byte(m, 1059, 101) + buf_set_byte(m, 1060, 108) + buf_set_byte(m, 1061, 102) + buf_set_byte(m, 1062, 116) + buf_set_byte(m, 1063, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1064, 115) + buf_set_byte(m, 1065, 116) + buf_set_byte(m, 1066, 0)) & 0 in
  m + 1056 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_2(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1072, 83) + buf_set_byte(m, 1073, 69) + buf_set_byte(m, 1074, 76) + buf_set_byte(m, 1075, 70) + buf_set_byte(m, 1076, 84) + buf_set_byte(m, 1077, 69) + buf_set_byte(m, 1078, 83) + buf_set_byte(m, 1079, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1080, 95) + buf_set_byte(m, 1081, 80) + buf_set_byte(m, 1082, 65) + buf_set_byte(m, 1083, 83) + buf_set_byte(m, 1084, 83) + buf_set_byte(m, 1085, 32) + buf_set_byte(m, 1086, 110) + buf_set_byte(m, 1087, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 1088, 116) + buf_set_byte(m, 1089, 105) + buf_set_byte(m, 1090, 118) + buf_set_byte(m, 1091, 101) + buf_set_byte(m, 1092, 95) + buf_set_byte(m, 1093, 105) + buf_set_byte(m, 1094, 110) + buf_set_byte(m, 1095, 99)) & 0 in
  let _z3 = (buf_set_byte(m, 1096, 114) + buf_set_byte(m, 1097, 101) + buf_set_byte(m, 1098, 109) + buf_set_byte(m, 1099, 101) + buf_set_byte(m, 1100, 110) + buf_set_byte(m, 1101, 116) + buf_set_byte(m, 1102, 97) + buf_set_byte(m, 1103, 108)) & 0 in
  let _z4 = (buf_set_byte(m, 1104, 61) + buf_set_byte(m, 1105, 56) + buf_set_byte(m, 1106, 47) + buf_set_byte(m, 1107, 56) + buf_set_byte(m, 1108, 10) + buf_set_byte(m, 1109, 0)) & 0 in
  m + 1072 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 114) + buf_set_byte(m, 1121, 101) + buf_set_byte(m, 1122, 117) + buf_set_byte(m, 1123, 115) + buf_set_byte(m, 1124, 101) + buf_set_byte(m, 1125, 95) + buf_set_byte(m, 1126, 101) + buf_set_byte(m, 1127, 100)) & 0 in
  let _z1 = (buf_set_byte(m, 1128, 105) + buf_set_byte(m, 1129, 116) + buf_set_byte(m, 1130, 0)) & 0 in
  m + 1120 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 69) + buf_set_byte(m, 1137, 82) + buf_set_byte(m, 1138, 82) + buf_set_byte(m, 1139, 61) + buf_set_byte(m, 1140, 98) + buf_set_byte(m, 1141, 97) + buf_set_byte(m, 1142, 100) + buf_set_byte(m, 1143, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1144, 97) + buf_set_byte(m, 1145, 114) + buf_set_byte(m, 1146, 103) + buf_set_byte(m, 1147, 115) + buf_set_byte(m, 1148, 10) + buf_set_byte(m, 1149, 0)) & 0 in
  m + 1136 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 69) + buf_set_byte(m, 1153, 82) + buf_set_byte(m, 1154, 82) + buf_set_byte(m, 1155, 61) + buf_set_byte(m, 1156, 116) + buf_set_byte(m, 1157, 121) + buf_set_byte(m, 1158, 112) + buf_set_byte(m, 1159, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1160, 95) + buf_set_byte(m, 1161, 97) + buf_set_byte(m, 1162, 110) + buf_set_byte(m, 1163, 110) + buf_set_byte(m, 1164, 111) + buf_set_byte(m, 1165, 116) + buf_set_byte(m, 1166, 97) + buf_set_byte(m, 1167, 116)) & 0 in
  let _z2 = (buf_set_byte(m, 1168, 105) + buf_set_byte(m, 1169, 111) + buf_set_byte(m, 1170, 110) + buf_set_byte(m, 1171, 10) + buf_set_byte(m, 1172, 0)) & 0 in
  m + 1152 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 80) + buf_set_byte(m, 1185, 65) + buf_set_byte(m, 1186, 83) + buf_set_byte(m, 1187, 83) + buf_set_byte(m, 1188, 32) + buf_set_byte(m, 1189, 102) + buf_set_byte(m, 1190, 117) + buf_set_byte(m, 1191, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1192, 99) + buf_set_byte(m, 1193, 116) + buf_set_byte(m, 1194, 105) + buf_set_byte(m, 1195, 111) + buf_set_byte(m, 1196, 110) + buf_set_byte(m, 1197, 115) + buf_set_byte(m, 1198, 86) + buf_set_byte(m, 1199, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 1200, 108) + buf_set_byte(m, 1201, 105) + buf_set_byte(m, 1202, 100) + buf_set_byte(m, 1203, 97) + buf_set_byte(m, 1204, 116) + buf_set_byte(m, 1205, 101) + buf_set_byte(m, 1206, 100) + buf_set_byte(m, 1207, 61)) & 0 in
  let _z3 = (buf_set_byte(m, 1208, 49) + buf_set_byte(m, 1209, 32) + buf_set_byte(m, 1210, 102) + buf_set_byte(m, 1211, 117) + buf_set_byte(m, 1212, 110) + buf_set_byte(m, 1213, 99) + buf_set_byte(m, 1214, 116) + buf_set_byte(m, 1215, 105)) & 0 in
  let _z4 = (buf_set_byte(m, 1216, 111) + buf_set_byte(m, 1217, 110) + buf_set_byte(m, 1218, 115) + buf_set_byte(m, 1219, 82) + buf_set_byte(m, 1220, 101) + buf_set_byte(m, 1221, 117) + buf_set_byte(m, 1222, 115) + buf_set_byte(m, 1223, 101)) & 0 in
  let _z5 = (buf_set_byte(m, 1224, 100) + buf_set_byte(m, 1225, 61) + buf_set_byte(m, 1226, 49) + buf_set_byte(m, 1227, 32) + buf_set_byte(m, 1228, 101) + buf_set_byte(m, 1229, 120) + buf_set_byte(m, 1230, 112) + buf_set_byte(m, 1231, 114)) & 0 in
  let _z6 = (buf_set_byte(m, 1232, 101) + buf_set_byte(m, 1233, 115) + buf_set_byte(m, 1234, 115) + buf_set_byte(m, 1235, 105) + buf_set_byte(m, 1236, 111) + buf_set_byte(m, 1237, 110) + buf_set_byte(m, 1238, 115) + buf_set_byte(m, 1239, 86)) & 0 in
  let _z7 = (buf_set_byte(m, 1240, 97) + buf_set_byte(m, 1241, 108) + buf_set_byte(m, 1242, 105) + buf_set_byte(m, 1243, 100) + buf_set_byte(m, 1244, 97) + buf_set_byte(m, 1245, 116) + buf_set_byte(m, 1246, 101) + buf_set_byte(m, 1247, 100)) & 0 in
  let _z8 = (buf_set_byte(m, 1248, 61) + buf_set_byte(m, 1249, 51) + buf_set_byte(m, 1250, 32) + buf_set_byte(m, 1251, 101) + buf_set_byte(m, 1252, 120) + buf_set_byte(m, 1253, 112) + buf_set_byte(m, 1254, 114) + buf_set_byte(m, 1255, 101)) & 0 in
  let _z9 = (buf_set_byte(m, 1256, 115) + buf_set_byte(m, 1257, 115) + buf_set_byte(m, 1258, 105) + buf_set_byte(m, 1259, 111) + buf_set_byte(m, 1260, 110) + buf_set_byte(m, 1261, 83) + buf_set_byte(m, 1262, 117) + buf_set_byte(m, 1263, 98)) & 0 in
  let _z10 = (buf_set_byte(m, 1264, 116) + buf_set_byte(m, 1265, 114) + buf_set_byte(m, 1266, 101) + buf_set_byte(m, 1267, 101) + buf_set_byte(m, 1268, 115) + buf_set_byte(m, 1269, 82) + buf_set_byte(m, 1270, 101) + buf_set_byte(m, 1271, 117)) & 0 in
  let _z11 = (buf_set_byte(m, 1272, 115) + buf_set_byte(m, 1273, 101) + buf_set_byte(m, 1274, 100) + buf_set_byte(m, 1275, 61) + buf_set_byte(m, 1276, 52) + buf_set_byte(m, 1277, 10) + buf_set_byte(m, 1278, 0)) & 0 in
  m + 1184 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8 + _z9 + _z10 + _z11) & 0);

effect(mmap)
fn s_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 105) + buf_set_byte(m, 1281, 110) + buf_set_byte(m, 1282, 118) + buf_set_byte(m, 1283, 97) + buf_set_byte(m, 1284, 108) + buf_set_byte(m, 1285, 105) + buf_set_byte(m, 1286, 100) + buf_set_byte(m, 1287, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1288, 116) + buf_set_byte(m, 1289, 101) + buf_set_byte(m, 1290, 0)) & 0 in
  m + 1280 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 80) + buf_set_byte(m, 1297, 65) + buf_set_byte(m, 1298, 83) + buf_set_byte(m, 1299, 83) + buf_set_byte(m, 1300, 32) + buf_set_byte(m, 1301, 109) + buf_set_byte(m, 1302, 111) + buf_set_byte(m, 1303, 100)) & 0 in
  let _z1 = (buf_set_byte(m, 1304, 101) + buf_set_byte(m, 1305, 61) + buf_set_byte(m, 1306, 118) + buf_set_byte(m, 1307, 97) + buf_set_byte(m, 1308, 108) + buf_set_byte(m, 1309, 105) + buf_set_byte(m, 1310, 100) + buf_set_byte(m, 1311, 32)) & 0 in
  let _z2 = (buf_set_byte(m, 1312, 115) + buf_set_byte(m, 1313, 116) + buf_set_byte(m, 1314, 97) + buf_set_byte(m, 1315, 116) + buf_set_byte(m, 1316, 117) + buf_set_byte(m, 1317, 115) + buf_set_byte(m, 1318, 61) + buf_set_byte(m, 1319, 111)) & 0 in
  let _z3 = (buf_set_byte(m, 1320, 107) + buf_set_byte(m, 1321, 10) + buf_set_byte(m, 1322, 0)) & 0 in
  m + 1296 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1328, 69) + buf_set_byte(m, 1329, 82) + buf_set_byte(m, 1330, 82) + buf_set_byte(m, 1331, 61) + buf_set_byte(m, 1332, 97) + buf_set_byte(m, 1333, 114) + buf_set_byte(m, 1334, 103) + buf_set_byte(m, 1335, 117)) & 0 in
  let _z1 = (buf_set_byte(m, 1336, 109) + buf_set_byte(m, 1337, 101) + buf_set_byte(m, 1338, 110) + buf_set_byte(m, 1339, 116) + buf_set_byte(m, 1340, 95) + buf_set_byte(m, 1341, 116) + buf_set_byte(m, 1342, 121) + buf_set_byte(m, 1343, 112)) & 0 in
  let _z2 = (buf_set_byte(m, 1344, 101) + buf_set_byte(m, 1345, 115) + buf_set_byte(m, 1346, 10) + buf_set_byte(m, 1347, 0)) & 0 in
  m + 1328 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1360, 69) + buf_set_byte(m, 1361, 82) + buf_set_byte(m, 1362, 82) + buf_set_byte(m, 1363, 61) + buf_set_byte(m, 1364, 117) + buf_set_byte(m, 1365, 110) + buf_set_byte(m, 1366, 107) + buf_set_byte(m, 1367, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1368, 111) + buf_set_byte(m, 1369, 119) + buf_set_byte(m, 1370, 110) + buf_set_byte(m, 1371, 95) + buf_set_byte(m, 1372, 102) + buf_set_byte(m, 1373, 117) + buf_set_byte(m, 1374, 110) + buf_set_byte(m, 1375, 99)) & 0 in
  let _z2 = (buf_set_byte(m, 1376, 116) + buf_set_byte(m, 1377, 105) + buf_set_byte(m, 1378, 111) + buf_set_byte(m, 1379, 110) + buf_set_byte(m, 1380, 10) + buf_set_byte(m, 1381, 0)) & 0 in
  m + 1360 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1392, 69) + buf_set_byte(m, 1393, 82) + buf_set_byte(m, 1394, 82) + buf_set_byte(m, 1395, 61) + buf_set_byte(m, 1396, 114) + buf_set_byte(m, 1397, 101) + buf_set_byte(m, 1398, 99) + buf_set_byte(m, 1399, 117)) & 0 in
  let _z1 = (buf_set_byte(m, 1400, 114) + buf_set_byte(m, 1401, 115) + buf_set_byte(m, 1402, 105) + buf_set_byte(m, 1403, 118) + buf_set_byte(m, 1404, 101) + buf_set_byte(m, 1405, 10) + buf_set_byte(m, 1406, 0)) & 0 in
  m + 1392 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1408, 100) + buf_set_byte(m, 1409, 101) + buf_set_byte(m, 1410, 112) + buf_set_byte(m, 1411, 116) + buf_set_byte(m, 1412, 104) + buf_set_byte(m, 1413, 95) + buf_set_byte(m, 1414, 99) + buf_set_byte(m, 1415, 104)) & 0 in
  let _z1 = (buf_set_byte(m, 1416, 101) + buf_set_byte(m, 1417, 99) + buf_set_byte(m, 1418, 107) + buf_set_byte(m, 1419, 0)) & 0 in
  m + 1408 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1424, 69) + buf_set_byte(m, 1425, 82) + buf_set_byte(m, 1426, 82) + buf_set_byte(m, 1427, 61) + buf_set_byte(m, 1428, 110) + buf_set_byte(m, 1429, 101) + buf_set_byte(m, 1430, 115) + buf_set_byte(m, 1431, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 1432, 105) + buf_set_byte(m, 1433, 110) + buf_set_byte(m, 1434, 103) + buf_set_byte(m, 1435, 95) + buf_set_byte(m, 1436, 101) + buf_set_byte(m, 1437, 120) + buf_set_byte(m, 1438, 99) + buf_set_byte(m, 1439, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1440, 101) + buf_set_byte(m, 1441, 100) + buf_set_byte(m, 1442, 115) + buf_set_byte(m, 1443, 10) + buf_set_byte(m, 1444, 0)) & 0 in
  m + 1424 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1456, 80) + buf_set_byte(m, 1457, 65) + buf_set_byte(m, 1458, 83) + buf_set_byte(m, 1459, 83) + buf_set_byte(m, 1460, 32) + buf_set_byte(m, 1461, 100) + buf_set_byte(m, 1462, 101) + buf_set_byte(m, 1463, 112)) & 0 in
  let _z1 = (buf_set_byte(m, 1464, 116) + buf_set_byte(m, 1465, 104) + buf_set_byte(m, 1466, 61) + buf_set_byte(m, 1467, 0)) & 0 in
  m + 1456 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1472, 32) + buf_set_byte(m, 1473, 108) + buf_set_byte(m, 1474, 105) + buf_set_byte(m, 1475, 109) + buf_set_byte(m, 1476, 105) + buf_set_byte(m, 1477, 116) + buf_set_byte(m, 1478, 61) + buf_set_byte(m, 1479, 0)) & 0 in
  m + 1472 + ((_z0) & 0);

effect(mmap)
fn s_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1488, 10) + buf_set_byte(m, 1489, 0)) & 0 in
  m + 1488 + ((_z0) & 0);

effect(mmap)
fn s_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1504, 100) + buf_set_byte(m, 1505, 97) + buf_set_byte(m, 1506, 103) + buf_set_byte(m, 1507, 95) + buf_set_byte(m, 1508, 115) + buf_set_byte(m, 1509, 104) + buf_set_byte(m, 1510, 97) + buf_set_byte(m, 1511, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 1512, 101) + buf_set_byte(m, 1513, 0)) & 0 in
  m + 1504 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1520, 80) + buf_set_byte(m, 1521, 65) + buf_set_byte(m, 1522, 83) + buf_set_byte(m, 1523, 83) + buf_set_byte(m, 1524, 32) + buf_set_byte(m, 1525, 117) + buf_set_byte(m, 1526, 110) + buf_set_byte(m, 1527, 105)) & 0 in
  let _z1 = (buf_set_byte(m, 1528, 113) + buf_set_byte(m, 1529, 117) + buf_set_byte(m, 1530, 101) + buf_set_byte(m, 1531, 78) + buf_set_byte(m, 1532, 111) + buf_set_byte(m, 1533, 100) + buf_set_byte(m, 1534, 101) + buf_set_byte(m, 1535, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 1536, 61) + buf_set_byte(m, 1537, 52) + buf_set_byte(m, 1538, 32) + buf_set_byte(m, 1539, 111) + buf_set_byte(m, 1540, 99) + buf_set_byte(m, 1541, 99) + buf_set_byte(m, 1542, 117) + buf_set_byte(m, 1543, 114)) & 0 in
  let _z3 = (buf_set_byte(m, 1544, 114) + buf_set_byte(m, 1545, 101) + buf_set_byte(m, 1546, 110) + buf_set_byte(m, 1547, 99) + buf_set_byte(m, 1548, 101) + buf_set_byte(m, 1549, 115) + buf_set_byte(m, 1550, 61) + buf_set_byte(m, 1551, 49)) & 0 in
  let _z4 = (buf_set_byte(m, 1552, 52) + buf_set_byte(m, 1553, 32) + buf_set_byte(m, 1554, 114) + buf_set_byte(m, 1555, 101) + buf_set_byte(m, 1556, 118) + buf_set_byte(m, 1557, 70) + buf_set_byte(m, 1558, 61) + buf_set_byte(m, 1559, 0)) & 0 in
  m + 1520 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1568, 32) + buf_set_byte(m, 1569, 103) + buf_set_byte(m, 1570, 61) + buf_set_byte(m, 1571, 0)) & 0 in
  m + 1568 + ((_z0) & 0);

effect(mmap)
fn s_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1584, 32) + buf_set_byte(m, 1585, 111) + buf_set_byte(m, 1586, 114) + buf_set_byte(m, 1587, 105) + buf_set_byte(m, 1588, 103) + buf_set_byte(m, 1589, 70) + buf_set_byte(m, 1590, 61) + buf_set_byte(m, 1591, 0)) & 0 in
  m + 1584 + ((_z0) & 0);

effect(mmap)
fn s_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1600, 103) + buf_set_byte(m, 1601, 114) + buf_set_byte(m, 1602, 97) + buf_set_byte(m, 1603, 112) + buf_set_byte(m, 1604, 104) + buf_set_byte(m, 1605, 95) + buf_set_byte(m, 1606, 105) + buf_set_byte(m, 1607, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1608, 100) + buf_set_byte(m, 1609, 101) + buf_set_byte(m, 1610, 120) + buf_set_byte(m, 1611, 0)) & 0 in
  m + 1600 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1616, 80) + buf_set_byte(m, 1617, 65) + buf_set_byte(m, 1618, 83) + buf_set_byte(m, 1619, 83) + buf_set_byte(m, 1620, 32) + buf_set_byte(m, 1621, 102) + buf_set_byte(m, 1622, 117) + buf_set_byte(m, 1623, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1624, 99) + buf_set_byte(m, 1625, 116) + buf_set_byte(m, 1626, 105) + buf_set_byte(m, 1627, 111) + buf_set_byte(m, 1628, 110) + buf_set_byte(m, 1629, 115) + buf_set_byte(m, 1630, 86) + buf_set_byte(m, 1631, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 1632, 108) + buf_set_byte(m, 1633, 105) + buf_set_byte(m, 1634, 100) + buf_set_byte(m, 1635, 97) + buf_set_byte(m, 1636, 116) + buf_set_byte(m, 1637, 101) + buf_set_byte(m, 1638, 100) + buf_set_byte(m, 1639, 61)) & 0 in
  let _z3 = (buf_set_byte(m, 1640, 49) + buf_set_byte(m, 1641, 32) + buf_set_byte(m, 1642, 102) + buf_set_byte(m, 1643, 117) + buf_set_byte(m, 1644, 110) + buf_set_byte(m, 1645, 99) + buf_set_byte(m, 1646, 116) + buf_set_byte(m, 1647, 105)) & 0 in
  let _z4 = (buf_set_byte(m, 1648, 111) + buf_set_byte(m, 1649, 110) + buf_set_byte(m, 1650, 115) + buf_set_byte(m, 1651, 82) + buf_set_byte(m, 1652, 101) + buf_set_byte(m, 1653, 117) + buf_set_byte(m, 1654, 115) + buf_set_byte(m, 1655, 101)) & 0 in
  let _z5 = (buf_set_byte(m, 1656, 100) + buf_set_byte(m, 1657, 61) + buf_set_byte(m, 1658, 0)) & 0 in
  m + 1616 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn s_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1664, 32) + buf_set_byte(m, 1665, 105) + buf_set_byte(m, 1666, 110) + buf_set_byte(m, 1667, 100) + buf_set_byte(m, 1668, 101) + buf_set_byte(m, 1669, 120) + buf_set_byte(m, 1670, 78) + buf_set_byte(m, 1671, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 1672, 100) + buf_set_byte(m, 1673, 101) + buf_set_byte(m, 1674, 115) + buf_set_byte(m, 1675, 82) + buf_set_byte(m, 1676, 101) + buf_set_byte(m, 1677, 104) + buf_set_byte(m, 1678, 97) + buf_set_byte(m, 1679, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 1680, 104) + buf_set_byte(m, 1681, 101) + buf_set_byte(m, 1682, 100) + buf_set_byte(m, 1683, 61) + buf_set_byte(m, 1684, 0)) & 0 in
  m + 1664 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_24(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1696, 32) + buf_set_byte(m, 1697, 105) + buf_set_byte(m, 1698, 110) + buf_set_byte(m, 1699, 100) + buf_set_byte(m, 1700, 101) + buf_set_byte(m, 1701, 120) + buf_set_byte(m, 1702, 78) + buf_set_byte(m, 1703, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 1704, 100) + buf_set_byte(m, 1705, 101) + buf_set_byte(m, 1706, 115) + buf_set_byte(m, 1707, 82) + buf_set_byte(m, 1708, 101) + buf_set_byte(m, 1709, 117) + buf_set_byte(m, 1710, 115) + buf_set_byte(m, 1711, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1712, 100) + buf_set_byte(m, 1713, 61) + buf_set_byte(m, 1714, 0)) & 0 in
  m + 1696 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_25(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1728, 32) + buf_set_byte(m, 1729, 115) + buf_set_byte(m, 1730, 101) + buf_set_byte(m, 1731, 114) + buf_set_byte(m, 1732, 105) + buf_set_byte(m, 1733, 97) + buf_set_byte(m, 1734, 108) + buf_set_byte(m, 1735, 105)) & 0 in
  let _z1 = (buf_set_byte(m, 1736, 122) + buf_set_byte(m, 1737, 101) + buf_set_byte(m, 1738, 100) + buf_set_byte(m, 1739, 70) + buf_set_byte(m, 1740, 117) + buf_set_byte(m, 1741, 110) + buf_set_byte(m, 1742, 99) + buf_set_byte(m, 1743, 116)) & 0 in
  let _z2 = (buf_set_byte(m, 1744, 105) + buf_set_byte(m, 1745, 111) + buf_set_byte(m, 1746, 110) + buf_set_byte(m, 1747, 115) + buf_set_byte(m, 1748, 61) + buf_set_byte(m, 1749, 49) + buf_set_byte(m, 1750, 32) + buf_set_byte(m, 1751, 105)) & 0 in
  let _z3 = (buf_set_byte(m, 1752, 110) + buf_set_byte(m, 1753, 115) + buf_set_byte(m, 1754, 101) + buf_set_byte(m, 1755, 114) + buf_set_byte(m, 1756, 116) + buf_set_byte(m, 1757, 101) + buf_set_byte(m, 1758, 100) + buf_set_byte(m, 1759, 61)) & 0 in
  let _z4 = (buf_set_byte(m, 1760, 0)) & 0 in
  m + 1728 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_26(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1776, 32) + buf_set_byte(m, 1777, 101) + buf_set_byte(m, 1778, 100) + buf_set_byte(m, 1779, 105) + buf_set_byte(m, 1780, 116) + buf_set_byte(m, 1781, 101) + buf_set_byte(m, 1782, 100) + buf_set_byte(m, 1783, 86)) & 0 in
  let _z1 = (buf_set_byte(m, 1784, 97) + buf_set_byte(m, 1785, 108) + buf_set_byte(m, 1786, 61) + buf_set_byte(m, 1787, 0)) & 0 in
  m + 1776 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_27(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1792, 32) + buf_set_byte(m, 1793, 110) + buf_set_byte(m, 1794, 101) + buf_set_byte(m, 1795, 105) + buf_set_byte(m, 1796, 103) + buf_set_byte(m, 1797, 104) + buf_set_byte(m, 1798, 98) + buf_set_byte(m, 1799, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 1800, 114) + buf_set_byte(m, 1801, 86) + buf_set_byte(m, 1802, 97) + buf_set_byte(m, 1803, 108) + buf_set_byte(m, 1804, 61) + buf_set_byte(m, 1805, 0)) & 0 in
  m + 1792 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_28(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1808, 69) + buf_set_byte(m, 1809, 82) + buf_set_byte(m, 1810, 82) + buf_set_byte(m, 1811, 61) + buf_set_byte(m, 1812, 117) + buf_set_byte(m, 1813, 110) + buf_set_byte(m, 1814, 107) + buf_set_byte(m, 1815, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1816, 111) + buf_set_byte(m, 1817, 119) + buf_set_byte(m, 1818, 110) + buf_set_byte(m, 1819, 95) + buf_set_byte(m, 1820, 99) + buf_set_byte(m, 1821, 109) + buf_set_byte(m, 1822, 100) + buf_set_byte(m, 1823, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1824, 0)) & 0 in
  m + 1808 + ((_z0 + _z1 + _z2) & 0);


effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let o4 = m + 560 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(1, box, s_0(m)) in 2 + (_ & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, s_1(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_2(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_3(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     k1 == 0 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let t = rd64le(o1, 0) in
     (t != 0 && t != 1) ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     t == 1 ? (let _ = wr_cstr(1, box, s_5(m)) in 2 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_6(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, s_7(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     k1 == 0 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let md = rd64le(o1, 0) in
     md == 0 ? (let _ = wr_cstr(1, box, s_8(m)) in 0 + (_ & 0)) :
     md == 1 ? (let _ = wr_cstr(1, box, s_9(m)) in 2 + (_ & 0)) :
     md == 2 ? (let _ = wr_cstr(1, box, s_10(m)) in 2 + (_ & 0)) :
     md == 3 ? (let _ = wr_cstr(1, box, s_11(m)) in 2 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0))) :
  c_streq(box, cmd, s_12(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     (k1==0||k2==0) ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let d = rd64le(o1, 0) in
     let l = rd64le(o2, 0) in
     (d<0||l<1||l>4096) ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     d > l ? (let _ = wr_cstr(1, box, s_13(m)) in 2 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_14(m)) + wr_i64(1, box, tmp, d) +
              wr_cstr(1, box, s_15(m)) + wr_i64(1, box, tmp, l) + wr_cstr(1, box, s_16(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, s_17(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     (k1==0||k2==0) ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let x = rd64le(o1, 0) in
     let el = rd64le(o2, 0) in
     (x < -100000||x > 100000||el < -100000||el > 100000) ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let og = (x + 1) * (x + 1) in
     let rf = (x + el) * (x + 1) in
     let _ = wr_cstr(1, box, s_18(m)) + wr_i64(1, box, tmp, rf) +
             wr_cstr(1, box, s_19(m)) + wr_i64(1, box, tmp, og) +
             wr_cstr(1, box, s_20(m)) + wr_i64(1, box, tmp, og) + wr_cstr(1, box, s_16(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_21(m)) != 0 ?
    (ac != 6 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     let k3 = parse_i64_wrap(box, argv_ptr(box, 4), o3) in
     let k4 = parse_i64_wrap(box, argv_ptr(box, 5), o4) in
     (k1==0||k2==0||k3==0||k4==0) ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let cnt = rd64le(o1, 0) in
     let dp = rd64le(o2, 0) in
     let ei = rd64le(o3, 0) in
     let x = rd64le(o4, 0) in
     (cnt<1||cnt>65536||dp<1||dp>40||ei<0||ei>=cnt||x<0||x>1024) ?
       (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let bv = x * (1 << dp) in
     let chunks = (cnt + 31) / 32 in
     let inner = (chunks + 31) / 32 in
     let totn = chunks + inner + 1 in
     let reh = totn < 3 ? totn : 3 in
     let _ = wr_cstr(1, box, s_22(m)) + wr_i64(1, box, tmp, cnt - 1) +
             wr_cstr(1, box, s_23(m)) + wr_i64(1, box, tmp, reh) +
             wr_cstr(1, box, s_24(m)) + wr_i64(1, box, tmp, totn - reh) +
             wr_cstr(1, box, s_25(m)) + wr_i64(1, box, tmp, dp + 6) +
             wr_cstr(1, box, s_26(m)) + wr_i64(1, box, tmp, bv - 1) +
             wr_cstr(1, box, s_27(m)) + wr_i64(1, box, tmp, bv) + wr_cstr(1, box, s_16(m)) in 0 + (_ & 0)) :
  (let _ = wr_cstr(1, box, s_28(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
