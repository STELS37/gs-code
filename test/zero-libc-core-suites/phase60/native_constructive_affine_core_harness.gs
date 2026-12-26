// Pure-GS zero-libc port for 15_phase60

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
  let _z2 = (buf_set_byte(m, 1088, 116) + buf_set_byte(m, 1089, 105) + buf_set_byte(m, 1090, 118) + buf_set_byte(m, 1091, 101) + buf_set_byte(m, 1092, 95) + buf_set_byte(m, 1093, 99) + buf_set_byte(m, 1094, 111) + buf_set_byte(m, 1095, 110)) & 0 in
  let _z3 = (buf_set_byte(m, 1096, 115) + buf_set_byte(m, 1097, 116) + buf_set_byte(m, 1098, 114) + buf_set_byte(m, 1099, 117) + buf_set_byte(m, 1100, 99) + buf_set_byte(m, 1101, 116) + buf_set_byte(m, 1102, 105) + buf_set_byte(m, 1103, 118)) & 0 in
  let _z4 = (buf_set_byte(m, 1104, 101) + buf_set_byte(m, 1105, 95) + buf_set_byte(m, 1106, 97) + buf_set_byte(m, 1107, 102) + buf_set_byte(m, 1108, 102) + buf_set_byte(m, 1109, 105) + buf_set_byte(m, 1110, 110) + buf_set_byte(m, 1111, 101)) & 0 in
  let _z5 = (buf_set_byte(m, 1112, 61) + buf_set_byte(m, 1113, 56) + buf_set_byte(m, 1114, 47) + buf_set_byte(m, 1115, 56) + buf_set_byte(m, 1116, 10) + buf_set_byte(m, 1117, 0)) & 0 in
  m + 1072 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn s_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 98) + buf_set_byte(m, 1121, 97) + buf_set_byte(m, 1122, 108) + buf_set_byte(m, 1123, 97) + buf_set_byte(m, 1124, 110) + buf_set_byte(m, 1125, 99) + buf_set_byte(m, 1126, 101) + buf_set_byte(m, 1127, 0)) & 0 in
  m + 1120 + ((_z0) & 0);

effect(mmap)
fn s_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 69) + buf_set_byte(m, 1137, 82) + buf_set_byte(m, 1138, 82) + buf_set_byte(m, 1139, 61) + buf_set_byte(m, 1140, 98) + buf_set_byte(m, 1141, 97) + buf_set_byte(m, 1142, 100) + buf_set_byte(m, 1143, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1144, 97) + buf_set_byte(m, 1145, 114) + buf_set_byte(m, 1146, 103) + buf_set_byte(m, 1147, 115) + buf_set_byte(m, 1148, 10) + buf_set_byte(m, 1149, 0)) & 0 in
  m + 1136 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 69) + buf_set_byte(m, 1153, 82) + buf_set_byte(m, 1154, 82) + buf_set_byte(m, 1155, 61) + buf_set_byte(m, 1156, 98) + buf_set_byte(m, 1157, 97) + buf_set_byte(m, 1158, 100) + buf_set_byte(m, 1159, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1160, 105) + buf_set_byte(m, 1161, 110) + buf_set_byte(m, 1162, 116) + buf_set_byte(m, 1163, 10) + buf_set_byte(m, 1164, 0)) & 0 in
  m + 1152 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1168, 69) + buf_set_byte(m, 1169, 82) + buf_set_byte(m, 1170, 82) + buf_set_byte(m, 1171, 61) + buf_set_byte(m, 1172, 105) + buf_set_byte(m, 1173, 110) + buf_set_byte(m, 1174, 102) + buf_set_byte(m, 1175, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1176, 97) + buf_set_byte(m, 1177, 115) + buf_set_byte(m, 1178, 105) + buf_set_byte(m, 1179, 98) + buf_set_byte(m, 1180, 108) + buf_set_byte(m, 1181, 101) + buf_set_byte(m, 1182, 10) + buf_set_byte(m, 1183, 0)) & 0 in
  m + 1168 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 97) + buf_set_byte(m, 1185, 61) + buf_set_byte(m, 1186, 0)) & 0 in
  m + 1184 + ((_z0) & 0);

effect(mmap)
fn s_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1200, 32) + buf_set_byte(m, 1201, 98) + buf_set_byte(m, 1202, 61) + buf_set_byte(m, 1203, 0)) & 0 in
  m + 1200 + ((_z0) & 0);

effect(mmap)
fn s_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 10) + buf_set_byte(m, 1217, 0)) & 0 in
  m + 1216 + ((_z0) & 0);

effect(mmap)
fn s_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 97) + buf_set_byte(m, 1233, 108) + buf_set_byte(m, 1234, 108) + buf_set_byte(m, 1235, 111) + buf_set_byte(m, 1236, 99) + buf_set_byte(m, 1237, 97) + buf_set_byte(m, 1238, 116) + buf_set_byte(m, 1239, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1240, 0)) & 0 in
  m + 1232 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 112) + buf_set_byte(m, 1249, 114) + buf_set_byte(m, 1250, 105) + buf_set_byte(m, 1251, 109) + buf_set_byte(m, 1252, 97) + buf_set_byte(m, 1253, 114) + buf_set_byte(m, 1254, 121) + buf_set_byte(m, 1255, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1256, 0)) & 0 in
  m + 1248 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 32) + buf_set_byte(m, 1265, 98) + buf_set_byte(m, 1266, 97) + buf_set_byte(m, 1267, 99) + buf_set_byte(m, 1268, 107) + buf_set_byte(m, 1269, 117) + buf_set_byte(m, 1270, 112) + buf_set_byte(m, 1271, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1272, 0)) & 0 in
  m + 1264 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 115) + buf_set_byte(m, 1281, 104) + buf_set_byte(m, 1282, 97) + buf_set_byte(m, 1283, 114) + buf_set_byte(m, 1284, 100) + buf_set_byte(m, 1285, 0)) & 0 in
  m + 1280 + ((_z0) & 0);

effect(mmap)
fn s_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 32) + buf_set_byte(m, 1297, 99) + buf_set_byte(m, 1298, 61) + buf_set_byte(m, 1299, 0)) & 0 in
  m + 1296 + ((_z0) & 0);

effect(mmap)
fn s_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1312, 112) + buf_set_byte(m, 1313, 97) + buf_set_byte(m, 1314, 121) + buf_set_byte(m, 1315, 111) + buf_set_byte(m, 1316, 117) + buf_set_byte(m, 1317, 116) + buf_set_byte(m, 1318, 0)) & 0 in
  m + 1312 + ((_z0) & 0);

effect(mmap)
fn s_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1328, 110) + buf_set_byte(m, 1329, 101) + buf_set_byte(m, 1330, 116) + buf_set_byte(m, 1331, 61) + buf_set_byte(m, 1332, 0)) & 0 in
  m + 1328 + ((_z0) & 0);

effect(mmap)
fn s_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1344, 32) + buf_set_byte(m, 1345, 102) + buf_set_byte(m, 1346, 101) + buf_set_byte(m, 1347, 101) + buf_set_byte(m, 1348, 61) + buf_set_byte(m, 1349, 0)) & 0 in
  m + 1344 + ((_z0) & 0);

effect(mmap)
fn s_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1360, 32) + buf_set_byte(m, 1361, 114) + buf_set_byte(m, 1362, 101) + buf_set_byte(m, 1363, 115) + buf_set_byte(m, 1364, 61) + buf_set_byte(m, 1365, 0)) & 0 in
  m + 1360 + ((_z0) & 0);

effect(mmap)
fn s_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1376, 109) + buf_set_byte(m, 1377, 105) + buf_set_byte(m, 1378, 120) + buf_set_byte(m, 1379, 95) + buf_set_byte(m, 1380, 117) + buf_set_byte(m, 1381, 112) + buf_set_byte(m, 1382, 112) + buf_set_byte(m, 1383, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1384, 114) + buf_set_byte(m, 1385, 0)) & 0 in
  m + 1376 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1392, 102) + buf_set_byte(m, 1393, 97) + buf_set_byte(m, 1394, 115) + buf_set_byte(m, 1395, 116) + buf_set_byte(m, 1396, 61) + buf_set_byte(m, 1397, 0)) & 0 in
  m + 1392 + ((_z0) & 0);

effect(mmap)
fn s_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1408, 32) + buf_set_byte(m, 1409, 115) + buf_set_byte(m, 1410, 108) + buf_set_byte(m, 1411, 111) + buf_set_byte(m, 1412, 119) + buf_set_byte(m, 1413, 61) + buf_set_byte(m, 1414, 0)) & 0 in
  m + 1408 + ((_z0) & 0);

effect(mmap)
fn s_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1424, 109) + buf_set_byte(m, 1425, 105) + buf_set_byte(m, 1426, 120) + buf_set_byte(m, 1427, 95) + buf_set_byte(m, 1428, 108) + buf_set_byte(m, 1429, 111) + buf_set_byte(m, 1430, 119) + buf_set_byte(m, 1431, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1432, 114) + buf_set_byte(m, 1433, 0)) & 0 in
  m + 1424 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1440, 98) + buf_set_byte(m, 1441, 97) + buf_set_byte(m, 1442, 115) + buf_set_byte(m, 1443, 101) + buf_set_byte(m, 1444, 108) + buf_set_byte(m, 1445, 105) + buf_set_byte(m, 1446, 110) + buf_set_byte(m, 1447, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1448, 0)) & 0 in
  m + 1440 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_24(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1456, 32) + buf_set_byte(m, 1457, 112) + buf_set_byte(m, 1458, 114) + buf_set_byte(m, 1459, 101) + buf_set_byte(m, 1460, 115) + buf_set_byte(m, 1461, 101) + buf_set_byte(m, 1462, 114) + buf_set_byte(m, 1463, 118)) & 0 in
  let _z1 = (buf_set_byte(m, 1464, 101) + buf_set_byte(m, 1465, 100) + buf_set_byte(m, 1466, 61) + buf_set_byte(m, 1467, 49) + buf_set_byte(m, 1468, 10) + buf_set_byte(m, 1469, 0)) & 0 in
  m + 1456 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_25(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1472, 32) + buf_set_byte(m, 1473, 112) + buf_set_byte(m, 1474, 114) + buf_set_byte(m, 1475, 101) + buf_set_byte(m, 1476, 115) + buf_set_byte(m, 1477, 101) + buf_set_byte(m, 1478, 114) + buf_set_byte(m, 1479, 118)) & 0 in
  let _z1 = (buf_set_byte(m, 1480, 101) + buf_set_byte(m, 1481, 100) + buf_set_byte(m, 1482, 61) + buf_set_byte(m, 1483, 48) + buf_set_byte(m, 1484, 10) + buf_set_byte(m, 1485, 0)) & 0 in
  m + 1472 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_26(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1488, 116) + buf_set_byte(m, 1489, 105) + buf_set_byte(m, 1490, 101) + buf_set_byte(m, 1491, 114) + buf_set_byte(m, 1492, 101) + buf_set_byte(m, 1493, 100) + buf_set_byte(m, 1494, 0)) & 0 in
  m + 1488 + ((_z0) & 0);

effect(mmap)
fn s_27(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1504, 112) + buf_set_byte(m, 1505, 114) + buf_set_byte(m, 1506, 105) + buf_set_byte(m, 1507, 109) + buf_set_byte(m, 1508, 97) + buf_set_byte(m, 1509, 114) + buf_set_byte(m, 1510, 121) + buf_set_byte(m, 1511, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 1512, 48) + buf_set_byte(m, 1513, 32) + buf_set_byte(m, 1514, 98) + buf_set_byte(m, 1515, 97) + buf_set_byte(m, 1516, 99) + buf_set_byte(m, 1517, 107) + buf_set_byte(m, 1518, 117) + buf_set_byte(m, 1519, 112)) & 0 in
  let _z2 = (buf_set_byte(m, 1520, 61) + buf_set_byte(m, 1521, 48) + buf_set_byte(m, 1522, 10) + buf_set_byte(m, 1523, 0)) & 0 in
  m + 1504 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_28(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1536, 69) + buf_set_byte(m, 1537, 82) + buf_set_byte(m, 1538, 82) + buf_set_byte(m, 1539, 61) + buf_set_byte(m, 1540, 98) + buf_set_byte(m, 1541, 97) + buf_set_byte(m, 1542, 100) + buf_set_byte(m, 1543, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1544, 109) + buf_set_byte(m, 1545, 111) + buf_set_byte(m, 1546, 100) + buf_set_byte(m, 1547, 101) + buf_set_byte(m, 1548, 10) + buf_set_byte(m, 1549, 0)) & 0 in
  m + 1536 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_29(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1552, 69) + buf_set_byte(m, 1553, 82) + buf_set_byte(m, 1554, 82) + buf_set_byte(m, 1555, 61) + buf_set_byte(m, 1556, 117) + buf_set_byte(m, 1557, 110) + buf_set_byte(m, 1558, 107) + buf_set_byte(m, 1559, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1560, 111) + buf_set_byte(m, 1561, 119) + buf_set_byte(m, 1562, 110) + buf_set_byte(m, 1563, 95) + buf_set_byte(m, 1564, 99) + buf_set_byte(m, 1565, 109) + buf_set_byte(m, 1566, 100) + buf_set_byte(m, 1567, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1568, 0)) & 0 in
  m + 1552 + ((_z0 + _z1 + _z2) & 0);


fn min_i64(a:int, b:int) -> int = a < b ? a : b;
fn max_i64(a:int, b:int) -> int = a > b ? a : b;

effect(mmap)
fn mu_inner(ctx:int, k:int) -> int =
  rd64le(ctx, 24) != 0 ? ctx :
  let f = rd64le(ctx, 8) in
  let s = 10 - k in
  let bud = rd64le(ctx, 0) in
  (f + s >= 12 && 3 * f + 2 * s <= bud) ?
    (let _ = wr64le(ctx, 16, f) + wr64le(ctx, 20, s) + wr64le(ctx, 24, 1) in ctx + (_ & 0)) : ctx;

effect(mmap)
fn mu_outer(ctx:int, f:int) -> int =
  rd64le(ctx, 24) != 0 ? ctx :
  let _0 = wr64le(ctx, 8, f) in
  iterate(mu_inner, 11, ctx + (_0 & 0));

effect(mmap)
fn ml_inner(ctx:int, y:int) -> int =
  rd64le(ctx, 24) != 0 ? ctx :
  let x = rd64le(ctx, 8) in
  let ms = rd64le(ctx, 0) in
  (x + y <= 15 && 4 * x + 2 * y >= ms) ?
    (let _ = wr64le(ctx, 16, x) + wr64le(ctx, 20, y) + wr64le(ctx, 24, 1) in ctx + (_ & 0)) : ctx;

effect(mmap)
fn ml_outer(ctx:int, x:int) -> int =
  rd64le(ctx, 24) != 0 ? ctx :
  let _0 = wr64le(ctx, 8, x) in
  iterate(ml_inner, 11, ctx + (_0 & 0));

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let ctx = m + 640 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(1, box, s_0(m)) in 2 + (_ & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, s_1(m)) != 0 ?
    (let _ = wr_cstr(1, box, s_2(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_3(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     parse_i64_wrap(box, argv_ptr(box, 2), o1) == 0 ? (let _ = wr_cstr(1, box, s_5(m)) in 2 + (_ & 0)) :
     let tot = rd64le(o1, 0) in
     tot < 10 ? (let _ = wr_cstr(1, box, s_6(m)) in 2 + (_ & 0)) :
     let b = (tot - 2) / 2 in
     let a = tot - b in
     let _ = wr_cstr(1, box, s_7(m)) + wr_i64(1, box, tmp, a) +
             wr_cstr(1, box, s_8(m)) + wr_i64(1, box, tmp, b) + wr_cstr(1, box, s_9(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_10(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     parse_i64_wrap(box, argv_ptr(box, 2), o1) == 0 ? (let _ = wr_cstr(1, box, s_5(m)) in 2 + (_ & 0)) :
     let d = rd64le(o1, 0) in
     (d < 0 || d > 15) ? (let _ = wr_cstr(1, box, s_6(m)) in 2 + (_ & 0)) :
     let pr = min_i64(d, 10) in
     let bk = min_i64(d - pr, 5) in
     let _ = wr_cstr(1, box, s_11(m)) + wr_i64(1, box, tmp, pr) +
             wr_cstr(1, box, s_12(m)) + wr_i64(1, box, tmp, bk) + wr_cstr(1, box, s_9(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_13(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     parse_i64_wrap(box, argv_ptr(box, 2), o1) == 0 ? (let _ = wr_cstr(1, box, s_5(m)) in 2 + (_ & 0)) :
     let t = rd64le(o1, 0) in
     (t < 0 || t > 12) ? (let _ = wr_cstr(1, box, s_6(m)) in 2 + (_ & 0)) :
     let a = min_i64(t, 3) in
     let r1 = t - a in
     let b = min_i64(r1, 4) in
     let c = min_i64(r1 - b, 5) in
     let _ = wr_cstr(1, box, s_7(m)) + wr_i64(1, box, tmp, a) +
             wr_cstr(1, box, s_8(m)) + wr_i64(1, box, tmp, b) +
             wr_cstr(1, box, s_14(m)) + wr_i64(1, box, tmp, c) + wr_cstr(1, box, s_9(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_15(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     let k3 = parse_i64_wrap(box, argv_ptr(box, 4), o3) in
     (k1==0||k2==0||k3==0) ? (let _ = wr_cstr(1, box, s_5(m)) in 2 + (_ & 0)) :
     let amt = rd64le(o1, 0) in
     let mf = rd64le(o2, 0) in
     let mr = rd64le(o3, 0) in
     (mf < 0 || mr < 0 || amt < mf || amt > mf + mr + 100) ? (let _ = wr_cstr(1, box, s_6(m)) in 2 + (_ & 0)) :
     let r1 = amt - mf in
     let net = min_i64(r1, 100) in
     let r2 = r1 - net in
     let res = min_i64(r2, mr) in
     let fee = mf + (r2 - res) in
     let _ = wr_cstr(1, box, s_16(m)) + wr_i64(1, box, tmp, net) +
             wr_cstr(1, box, s_17(m)) + wr_i64(1, box, tmp, fee) +
             wr_cstr(1, box, s_18(m)) + wr_i64(1, box, tmp, res) + wr_cstr(1, box, s_9(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_19(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     parse_i64_wrap(box, argv_ptr(box, 2), o1) == 0 ? (let _ = wr_cstr(1, box, s_5(m)) in 2 + (_ & 0)) :
     let _0 = wr64le(ctx, 0, rd64le(o1, 0)) + wr64le(ctx, 24, 0) in
     let _1 = iterate(mu_outer, 5, ctx + (_0 & 0)) in
     rd64le(ctx + (_1 & 0), 24) == 0 ? (let _ = wr_cstr(1, box, s_6(m)) in 2 + (_ & 0)) :
     let _ = wr_cstr(1, box, s_20(m)) + wr_i64(1, box, tmp, rd32le(ctx, 16)) +
             wr_cstr(1, box, s_21(m)) + wr_i64(1, box, tmp, rd32le(ctx, 20)) + wr_cstr(1, box, s_9(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_22(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     parse_i64_wrap(box, argv_ptr(box, 2), o1) == 0 ? (let _ = wr_cstr(1, box, s_5(m)) in 2 + (_ & 0)) :
     let _0 = wr64le(ctx, 0, rd64le(o1, 0)) + wr64le(ctx, 24, 0) in
     let _1 = iterate(ml_outer, 7, ctx + (_0 & 0)) in
     rd64le(ctx + (_1 & 0), 24) == 0 ? (let _ = wr_cstr(1, box, s_6(m)) in 2 + (_ & 0)) :
     let _ = wr_cstr(1, box, s_7(m)) + wr_i64(1, box, tmp, rd32le(ctx, 16)) +
             wr_cstr(1, box, s_8(m)) + wr_i64(1, box, tmp, rd32le(ctx, 20)) + wr_cstr(1, box, s_9(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_23(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     (k1==0||k2==0) ? (let _ = wr_cstr(1, box, s_5(m)) in 2 + (_ & 0)) :
     let a0 = rd64le(o1, 0) in
     let b0 = rd64le(o2, 0) in
     (a0 >= 0 && b0 >= 0 && a0 + b0 >= 10 && a0 + b0 <= 20) ?
       (let _ = wr_cstr(1, box, s_7(m)) + wr_i64(1, box, tmp, a0) +
                wr_cstr(1, box, s_8(m)) + wr_i64(1, box, tmp, b0) +
                wr_cstr(1, box, s_24(m)) in 0 + (_ & 0)) :
     let a1 = max_i64(a0, 0) in
     let b1 = max_i64(b0, 0) in
     let s = a1 + b1 in
     let a2 = s < 10 ? (a1 + 10 - s) : s > 20 ? (a1 - min_i64(a1, s - 20)) : a1 in
     let b2 = s > 20 ? (b1 - ((s - 20) - min_i64(a1, s - 20))) : b1 in
     let _ = wr_cstr(1, box, s_7(m)) + wr_i64(1, box, tmp, a2) +
             wr_cstr(1, box, s_8(m)) + wr_i64(1, box, tmp, b2) +
             wr_cstr(1, box, s_25(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, s_26(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, s_4(m)) in 2 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     (k1==0||k2==0) ? (let _ = wr_cstr(1, box, s_5(m)) in 2 + (_ & 0)) :
     let md = rd64le(o1, 0) in
     let d = rd64le(o2, 0) in
     (d < 0 || d > 15) ? (let _ = wr_cstr(1, box, s_6(m)) in 2 + (_ & 0)) :
     md == 0 ? (let _ = wr_cstr(1, box, s_27(m)) in 0 + (_ & 0)) :
     md == 1 ? (let pr = min_i64(d, 10) in
                let bk = min_i64(d - pr, 5) in
                let _ = wr_cstr(1, box, s_11(m)) + wr_i64(1, box, tmp, pr) +
                        wr_cstr(1, box, s_12(m)) + wr_i64(1, box, tmp, bk) + wr_cstr(1, box, s_9(m)) in 0 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_28(m)) in 2 + (_ & 0))) :
  (let _ = wr_cstr(1, box, s_29(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
