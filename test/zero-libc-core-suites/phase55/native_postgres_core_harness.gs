// Pure-GS zero-libc port for 04_phase55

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
  let _z0 = (buf_set_byte(m, 1024, 83) + buf_set_byte(m, 1025, 69) + buf_set_byte(m, 1026, 76) + buf_set_byte(m, 1027, 69) + buf_set_byte(m, 1028, 67) + buf_set_byte(m, 1029, 84) + buf_set_byte(m, 1030, 32) + buf_set_byte(m, 1031, 36)) & 0 in
  let _z1 = (buf_set_byte(m, 1032, 49) + buf_set_byte(m, 1033, 58) + buf_set_byte(m, 1034, 58) + buf_set_byte(m, 1035, 105) + buf_set_byte(m, 1036, 110) + buf_set_byte(m, 1037, 116) + buf_set_byte(m, 1038, 52) + buf_set_byte(m, 1039, 32)) & 0 in
  let _z2 = (buf_set_byte(m, 1040, 43) + buf_set_byte(m, 1041, 32) + buf_set_byte(m, 1042, 36) + buf_set_byte(m, 1043, 50) + buf_set_byte(m, 1044, 58) + buf_set_byte(m, 1045, 58) + buf_set_byte(m, 1046, 105) + buf_set_byte(m, 1047, 110)) & 0 in
  let _z3 = (buf_set_byte(m, 1048, 116) + buf_set_byte(m, 1049, 52) + buf_set_byte(m, 1050, 0)) & 0 in
  m + 1024 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_1(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1056, 85) + buf_set_byte(m, 1057, 83) + buf_set_byte(m, 1058, 65) + buf_set_byte(m, 1059, 71) + buf_set_byte(m, 1060, 69) + buf_set_byte(m, 1061, 58) + buf_set_byte(m, 1062, 32) + buf_set_byte(m, 1063, 45)) & 0 in
  let _z1 = (buf_set_byte(m, 1064, 45) + buf_set_byte(m, 1065, 115) + buf_set_byte(m, 1066, 101) + buf_set_byte(m, 1067, 108) + buf_set_byte(m, 1068, 102) + buf_set_byte(m, 1069, 116) + buf_set_byte(m, 1070, 101) + buf_set_byte(m, 1071, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 1072, 116) + buf_set_byte(m, 1073, 32) + buf_set_byte(m, 1074, 124) + buf_set_byte(m, 1075, 32) + buf_set_byte(m, 1076, 115) + buf_set_byte(m, 1077, 117) + buf_set_byte(m, 1078, 109) + buf_set_byte(m, 1079, 32)) & 0 in
  let _z3 = (buf_set_byte(m, 1080, 46) + buf_set_byte(m, 1081, 46) + buf_set_byte(m, 1082, 46) + buf_set_byte(m, 1083, 32) + buf_set_byte(m, 1084, 124) + buf_set_byte(m, 1085, 32) + buf_set_byte(m, 1086, 116) + buf_set_byte(m, 1087, 97)) & 0 in
  let _z4 = (buf_set_byte(m, 1088, 103) + buf_set_byte(m, 1089, 32) + buf_set_byte(m, 1090, 46) + buf_set_byte(m, 1091, 46) + buf_set_byte(m, 1092, 46) + buf_set_byte(m, 1093, 32) + buf_set_byte(m, 1094, 124) + buf_set_byte(m, 1095, 32)) & 0 in
  let _z5 = (buf_set_byte(m, 1096, 114) + buf_set_byte(m, 1097, 101) + buf_set_byte(m, 1098, 99) + buf_set_byte(m, 1099, 101) + buf_set_byte(m, 1100, 105) + buf_set_byte(m, 1101, 118) + buf_set_byte(m, 1102, 101) + buf_set_byte(m, 1103, 32)) & 0 in
  let _z6 = (buf_set_byte(m, 1104, 46) + buf_set_byte(m, 1105, 46) + buf_set_byte(m, 1106, 46) + buf_set_byte(m, 1107, 32) + buf_set_byte(m, 1108, 124) + buf_set_byte(m, 1109, 32) + buf_set_byte(m, 1110, 109) + buf_set_byte(m, 1111, 101)) & 0 in
  let _z7 = (buf_set_byte(m, 1112, 116) + buf_set_byte(m, 1113, 97) + buf_set_byte(m, 1114, 32) + buf_set_byte(m, 1115, 46) + buf_set_byte(m, 1116, 46) + buf_set_byte(m, 1117, 46) + buf_set_byte(m, 1118, 10) + buf_set_byte(m, 1119, 0)) & 0 in
  m + 1056 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7) & 0);

effect(mmap)
fn s_2(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1120, 45) + buf_set_byte(m, 1121, 45) + buf_set_byte(m, 1122, 115) + buf_set_byte(m, 1123, 101) + buf_set_byte(m, 1124, 108) + buf_set_byte(m, 1125, 102) + buf_set_byte(m, 1126, 116) + buf_set_byte(m, 1127, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1128, 115) + buf_set_byte(m, 1129, 116) + buf_set_byte(m, 1130, 0)) & 0 in
  m + 1120 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 83) + buf_set_byte(m, 1137, 69) + buf_set_byte(m, 1138, 76) + buf_set_byte(m, 1139, 70) + buf_set_byte(m, 1140, 84) + buf_set_byte(m, 1141, 69) + buf_set_byte(m, 1142, 83) + buf_set_byte(m, 1143, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1144, 95) + buf_set_byte(m, 1145, 80) + buf_set_byte(m, 1146, 65) + buf_set_byte(m, 1147, 83) + buf_set_byte(m, 1148, 83) + buf_set_byte(m, 1149, 32) + buf_set_byte(m, 1150, 110) + buf_set_byte(m, 1151, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 1152, 116) + buf_set_byte(m, 1153, 105) + buf_set_byte(m, 1154, 118) + buf_set_byte(m, 1155, 101) + buf_set_byte(m, 1156, 95) + buf_set_byte(m, 1157, 112) + buf_set_byte(m, 1158, 111) + buf_set_byte(m, 1159, 115)) & 0 in
  let _z3 = (buf_set_byte(m, 1160, 116) + buf_set_byte(m, 1161, 103) + buf_set_byte(m, 1162, 114) + buf_set_byte(m, 1163, 101) + buf_set_byte(m, 1164, 115) + buf_set_byte(m, 1165, 61) + buf_set_byte(m, 1166, 56) + buf_set_byte(m, 1167, 47)) & 0 in
  let _z4 = (buf_set_byte(m, 1168, 56) + buf_set_byte(m, 1169, 10) + buf_set_byte(m, 1170, 0)) & 0 in
  m + 1136 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 83) + buf_set_byte(m, 1185, 69) + buf_set_byte(m, 1186, 76) + buf_set_byte(m, 1187, 70) + buf_set_byte(m, 1188, 84) + buf_set_byte(m, 1189, 69) + buf_set_byte(m, 1190, 83) + buf_set_byte(m, 1191, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1192, 95) + buf_set_byte(m, 1193, 70) + buf_set_byte(m, 1194, 65) + buf_set_byte(m, 1195, 73) + buf_set_byte(m, 1196, 76) + buf_set_byte(m, 1197, 32) + buf_set_byte(m, 1198, 110) + buf_set_byte(m, 1199, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 1200, 116) + buf_set_byte(m, 1201, 105) + buf_set_byte(m, 1202, 118) + buf_set_byte(m, 1203, 101) + buf_set_byte(m, 1204, 95) + buf_set_byte(m, 1205, 112) + buf_set_byte(m, 1206, 111) + buf_set_byte(m, 1207, 115)) & 0 in
  let _z3 = (buf_set_byte(m, 1208, 116) + buf_set_byte(m, 1209, 103) + buf_set_byte(m, 1210, 114) + buf_set_byte(m, 1211, 101) + buf_set_byte(m, 1212, 115) + buf_set_byte(m, 1213, 61) + buf_set_byte(m, 1214, 0)) & 0 in
  m + 1184 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 47) + buf_set_byte(m, 1217, 56) + buf_set_byte(m, 1218, 10) + buf_set_byte(m, 1219, 0)) & 0 in
  m + 1216 + ((_z0) & 0);

effect(mmap)
fn s_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1232, 115) + buf_set_byte(m, 1233, 117) + buf_set_byte(m, 1234, 109) + buf_set_byte(m, 1235, 0)) & 0 in
  m + 1232 + ((_z0) & 0);

effect(mmap)
fn s_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 69) + buf_set_byte(m, 1249, 82) + buf_set_byte(m, 1250, 82) + buf_set_byte(m, 1251, 79) + buf_set_byte(m, 1252, 82) + buf_set_byte(m, 1253, 32) + buf_set_byte(m, 1254, 105) + buf_set_byte(m, 1255, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 1256, 118) + buf_set_byte(m, 1257, 97) + buf_set_byte(m, 1258, 108) + buf_set_byte(m, 1259, 105) + buf_set_byte(m, 1260, 100) + buf_set_byte(m, 1261, 32) + buf_set_byte(m, 1262, 97) + buf_set_byte(m, 1263, 114)) & 0 in
  let _z2 = (buf_set_byte(m, 1264, 103) + buf_set_byte(m, 1265, 115) + buf_set_byte(m, 1266, 10) + buf_set_byte(m, 1267, 0)) & 0 in
  m + 1248 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 69) + buf_set_byte(m, 1281, 82) + buf_set_byte(m, 1282, 82) + buf_set_byte(m, 1283, 79) + buf_set_byte(m, 1284, 82) + buf_set_byte(m, 1285, 32) + buf_set_byte(m, 1286, 98) + buf_set_byte(m, 1287, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1288, 100) + buf_set_byte(m, 1289, 32) + buf_set_byte(m, 1290, 112) + buf_set_byte(m, 1291, 104) + buf_set_byte(m, 1292, 97) + buf_set_byte(m, 1293, 115) + buf_set_byte(m, 1294, 101) + buf_set_byte(m, 1295, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 1296, 0)) & 0 in
  m + 1280 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1312, 70) + buf_set_byte(m, 1313, 82) + buf_set_byte(m, 1314, 65) + buf_set_byte(m, 1315, 77) + buf_set_byte(m, 1316, 69) + buf_set_byte(m, 1317, 32) + buf_set_byte(m, 1318, 108) + buf_set_byte(m, 1319, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1320, 110) + buf_set_byte(m, 1321, 61) + buf_set_byte(m, 1322, 0)) & 0 in
  m + 1312 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1328, 32) + buf_set_byte(m, 1329, 104) + buf_set_byte(m, 1330, 101) + buf_set_byte(m, 1331, 120) + buf_set_byte(m, 1332, 61) + buf_set_byte(m, 1333, 0)) & 0 in
  m + 1328 + ((_z0) & 0);

effect(mmap)
fn s_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1344, 10) + buf_set_byte(m, 1345, 0)) & 0 in
  m + 1344 + ((_z0) & 0);

effect(mmap)
fn s_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1360, 116) + buf_set_byte(m, 1361, 97) + buf_set_byte(m, 1362, 103) + buf_set_byte(m, 1363, 0)) & 0 in
  m + 1360 + ((_z0) & 0);

effect(mmap)
fn s_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1376, 69) + buf_set_byte(m, 1377, 82) + buf_set_byte(m, 1378, 82) + buf_set_byte(m, 1379, 79) + buf_set_byte(m, 1380, 82) + buf_set_byte(m, 1381, 32) + buf_set_byte(m, 1382, 98) + buf_set_byte(m, 1383, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1384, 100) + buf_set_byte(m, 1385, 32) + buf_set_byte(m, 1386, 116) + buf_set_byte(m, 1387, 97) + buf_set_byte(m, 1388, 103) + buf_set_byte(m, 1389, 32) + buf_set_byte(m, 1390, 111) + buf_set_byte(m, 1391, 112)) & 0 in
  let _z2 = (buf_set_byte(m, 1392, 10) + buf_set_byte(m, 1393, 0)) & 0 in
  m + 1376 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1408, 114) + buf_set_byte(m, 1409, 101) + buf_set_byte(m, 1410, 99) + buf_set_byte(m, 1411, 101) + buf_set_byte(m, 1412, 105) + buf_set_byte(m, 1413, 118) + buf_set_byte(m, 1414, 101) + buf_set_byte(m, 1415, 0)) & 0 in
  m + 1408 + ((_z0) & 0);

effect(mmap)
fn s_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1424, 82) + buf_set_byte(m, 1425, 69) + buf_set_byte(m, 1426, 67) + buf_set_byte(m, 1427, 86) + buf_set_byte(m, 1428, 32) + buf_set_byte(m, 1429, 115) + buf_set_byte(m, 1430, 116) + buf_set_byte(m, 1431, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1432, 116) + buf_set_byte(m, 1433, 117) + buf_set_byte(m, 1434, 115) + buf_set_byte(m, 1435, 61) + buf_set_byte(m, 1436, 49) + buf_set_byte(m, 1437, 32) + buf_set_byte(m, 1438, 99) + buf_set_byte(m, 1439, 49)) & 0 in
  let _z2 = (buf_set_byte(m, 1440, 61) + buf_set_byte(m, 1441, 0)) & 0 in
  m + 1424 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1456, 32) + buf_set_byte(m, 1457, 99) + buf_set_byte(m, 1458, 50) + buf_set_byte(m, 1459, 61) + buf_set_byte(m, 1460, 0)) & 0 in
  m + 1456 + ((_z0) & 0);

effect(mmap)
fn s_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1472, 32) + buf_set_byte(m, 1473, 116) + buf_set_byte(m, 1474, 111) + buf_set_byte(m, 1475, 116) + buf_set_byte(m, 1476, 97) + buf_set_byte(m, 1477, 108) + buf_set_byte(m, 1478, 61) + buf_set_byte(m, 1479, 0)) & 0 in
  m + 1472 + ((_z0) & 0);

effect(mmap)
fn s_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1488, 82) + buf_set_byte(m, 1489, 69) + buf_set_byte(m, 1490, 67) + buf_set_byte(m, 1491, 86) + buf_set_byte(m, 1492, 32) + buf_set_byte(m, 1493, 115) + buf_set_byte(m, 1494, 116) + buf_set_byte(m, 1495, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 1496, 116) + buf_set_byte(m, 1497, 117) + buf_set_byte(m, 1498, 115) + buf_set_byte(m, 1499, 61) + buf_set_byte(m, 1500, 51) + buf_set_byte(m, 1501, 32) + buf_set_byte(m, 1502, 114) + buf_set_byte(m, 1503, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1504, 97) + buf_set_byte(m, 1505, 115) + buf_set_byte(m, 1506, 111) + buf_set_byte(m, 1507, 110) + buf_set_byte(m, 1508, 61) + buf_set_byte(m, 1509, 105) + buf_set_byte(m, 1510, 110) + buf_set_byte(m, 1511, 118)) & 0 in
  let _z3 = (buf_set_byte(m, 1512, 97) + buf_set_byte(m, 1513, 108) + buf_set_byte(m, 1514, 105) + buf_set_byte(m, 1515, 100) + buf_set_byte(m, 1516, 95) + buf_set_byte(m, 1517, 108) + buf_set_byte(m, 1518, 101) + buf_set_byte(m, 1519, 110)) & 0 in
  let _z4 = (buf_set_byte(m, 1520, 103) + buf_set_byte(m, 1521, 116) + buf_set_byte(m, 1522, 104) + buf_set_byte(m, 1523, 10) + buf_set_byte(m, 1524, 0)) & 0 in
  m + 1488 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn s_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1536, 109) + buf_set_byte(m, 1537, 101) + buf_set_byte(m, 1538, 116) + buf_set_byte(m, 1539, 97) + buf_set_byte(m, 1540, 0)) & 0 in
  m + 1536 + ((_z0) & 0);

effect(mmap)
fn s_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1552, 77) + buf_set_byte(m, 1553, 69) + buf_set_byte(m, 1554, 84) + buf_set_byte(m, 1555, 65) + buf_set_byte(m, 1556, 95) + buf_set_byte(m, 1557, 79) + buf_set_byte(m, 1558, 75) + buf_set_byte(m, 1559, 10)) & 0 in
  let _z1 = (buf_set_byte(m, 1560, 0)) & 0 in
  m + 1552 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1568, 77) + buf_set_byte(m, 1569, 69) + buf_set_byte(m, 1570, 84) + buf_set_byte(m, 1571, 65) + buf_set_byte(m, 1572, 95) + buf_set_byte(m, 1573, 82) + buf_set_byte(m, 1574, 69) + buf_set_byte(m, 1575, 74)) & 0 in
  let _z1 = (buf_set_byte(m, 1576, 69) + buf_set_byte(m, 1577, 67) + buf_set_byte(m, 1578, 84) + buf_set_byte(m, 1579, 69) + buf_set_byte(m, 1580, 68) + buf_set_byte(m, 1581, 10) + buf_set_byte(m, 1582, 0)) & 0 in
  m + 1568 + ((_z0 + _z1) & 0);


effect(mmap)
fn put_cstr(box:int, dst:int, pos:int, src:int) -> int =
  let n = c_strlen(box, src) in
  let _0 = wr64le(box, 0, dst + pos) + wr64le(box, 8, src) + wr64le(box, 16, n) in
  let _1 = iterate(rev_copy_step, 0, box + (_0 & 0)) in
  pos + n + 1 + (_1 & 0);

effect(mmap)
fn copy_bytes_step(box:int, i:int) -> int =
  let dst = rd64le(box, 0) in
  let src = rd64le(box, 8) in
  let _ = buf_set_byte(dst, i, buf_byte(src, i)) in
  box + (_ & 0);

effect(mmap)
fn put_cstr_exact(box:int, dst:int, pos:int, src:int) -> int =
  let n = c_strlen(box, src) in
  let _0 = wr64le(box, 0, dst + pos) + wr64le(box, 8, src) in
  let _1 = iterate(copy_bytes_step, n, box + (_0 & 0)) in
  let _2 = buf_set_byte(dst, pos + n, 0) in
  pos + n + 1 + ((_1 + _2) & 0);

effect(mmap)
fn enc_simple(buf:int, tag:int) -> int =
  let _0 = buf_set_byte(buf, 0, tag) + put_u32be(buf, 1, 4) in
  5 + (_0 & 0);

effect(mmap)
fn enc_pg_sum(m:int, box:int, buf:int, phase:int, a:int, b:int) -> int =
  phase == 0 ?
    (let _0 = buf_set_byte(buf, 0, 80) + put_u32be(buf, 1, 0) + buf_set_byte(buf, 5, 0) in
     let p1 = put_cstr_exact(box, buf, 6, s_0(m)) in
     let _1 = put_u16be(buf, p1, 2) + put_u32be(buf, p1 + 2, 23) + put_u32be(buf, p1 + 6, 23) in
     let total = p1 + 10 in
     let _2 = put_u32be(buf, 1, total - 1) in
     total + ((_0 + _1 + _2) & 0)) :
  phase == 1 ?
    (let _0 = buf_set_byte(buf, 0, 66) + put_u32be(buf, 1, 0) + buf_set_byte(buf, 5, 0) + buf_set_byte(buf, 6, 0) +
              put_u16be(buf, 7, 1) + put_u16be(buf, 9, 1) + put_u16be(buf, 11, 2) +
              put_u32be(buf, 13, 4) + put_u32be(buf, 17, a & 4294967295) +
              put_u32be(buf, 21, 4) + put_u32be(buf, 25, b & 4294967295) +
              put_u16be(buf, 29, 1) + put_u16be(buf, 31, 1) + put_u32be(buf, 1, 32) in
     33 + (_0 & 0)) :
  phase == 2 ?
    (let _0 = buf_set_byte(buf, 0, 69) + put_u32be(buf, 1, 9) + buf_set_byte(buf, 5, 0) + put_u32be(buf, 6, 0) in
     10 + (_0 & 0)) :
  phase == 3 ? enc_simple(buf, 83) : 0;

effect(mmap)
fn sim_recv(dlen:int, split:int, out:int) -> int =
  (dlen < 4 || dlen > 65536) ? (let _ = wr64le(out, 0, 0) + wr64le(out, 8, 0) + wr64le(out, 16, 0) in 3 + (_ & 0)) :
  let tot = 1 + dlen in
  let s0 = split < 0 ? 0 : split in
  let s1 = s0 > tot ? tot : s0 in
  let _ = wr64le(out, 0, s1) + wr64le(out, 8, tot - s1) + wr64le(out, 16, tot) in
  1 + (_ & 0);

fn val_meta(ln:int, oid:int) -> int =
  (ln < 0 || ln > 4294967295 || oid < 0 || oid > 4294967295) ? 0 : 1;

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let res = m + 640 in
  let buf = m + 8192 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(1, box, s_1(m)) in 2 + (_ & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, s_2(m)) != 0 ?
    (let p1 = enc_simple(buf, 83) == 5 && buf_byte(buf, 0) == 83 && buf_byte(buf, 4) == 4 ? 1 : 0 in
     let p2a = enc_simple(buf, 72) == 5 && buf_byte(buf, 0) == 72 ? 1 : 0 in
     let p2b = enc_simple(buf, 88) == 5 && buf_byte(buf, 0) == 88 ? 1 : 0 in
     let p2c = enc_simple(buf, 99) == 5 && buf_byte(buf, 0) == 99 ? 1 : 0 in
     let p2 = (p2a + p2b + p2c) == 3 ? 1 : 0 in
     let p3 = enc_pg_sum(m, box, buf, 0, 41, 1) == 43 && buf_byte(buf, 0) == 80 && buf_byte(buf, 4) == 42 ? 1 : 0 in
     let p4 = enc_pg_sum(m, box, buf, 1, -17, 5) == 33 && buf_byte(buf, 0) == 66 && buf_byte(buf, 4) == 32 ? 1 : 0 in
     let p5 = enc_pg_sum(m, box, buf, 2, 0, 0) == 10 && buf_byte(buf, 0) == 69 && buf_byte(buf, 4) == 9 ? 1 : 0 in
     let p6 = sim_recv(10, 4, res) == 1 && rd64le(res, 0) == 4 && rd64le(res, 8) == 7 && rd64le(res, 16) == 11 ? 1 : 0 in
     let p7 = sim_recv(2147483647, 5, res) == 3 && sim_recv(3, 2, res) == 3 ? 1 : 0 in
     let p8 = val_meta(0, 23) == 1 && val_meta(-1, 23) == 0 && val_meta(0, 4294967296) == 0 ? 1 : 0 in
     let pass = p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 in
     pass == 8 ? (let _ = wr_cstr(1, box, s_3(m)) in 0 + (_ & 0)) :
       (let _ = wr_cstr(1, box, s_4(m)) + wr_i64(1, box, tmp, pass) + wr_cstr(1, box, s_5(m)) in 1 + (_ & 0))) :
  (ac == 5 && c_streq(box, cmd, s_6(m)) != 0) ?
    (let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     let k3 = parse_i64_wrap(box, argv_ptr(box, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? (let _ = wr_cstr(1, box, s_7(m)) in 2 + (_ & 0)) :
     let n = enc_pg_sum(m, box, buf, rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0)) in
     n == 0 ? (let _ = wr_cstr(1, box, s_8(m)) in 2 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_9(m)) + wr_u64(1, box, tmp, n) +
              wr_cstr(1, box, s_10(m)) + wr_hex_bytes(1, box, tmp, buf, n) + wr_cstr(1, box, s_11(m)) in 0 + (_ & 0))) :
  (ac == 3 && c_streq(box, cmd, s_12(m)) != 0) ?
    (let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let t = rd64le(o1, 0) in
     (k1 == 0 || (t != 6 && t != 7 && t != 8 && t != 14)) ? (let _ = wr_cstr(1, box, s_13(m)) in 2 + (_ & 0)) :
     let ch = t == 6 ? 83 : t == 7 ? 72 : t == 8 ? 88 : 99 in
     let n = enc_simple(buf, ch) in
     (let _ = wr_cstr(1, box, s_9(m)) + wr_u64(1, box, tmp, n) +
              wr_cstr(1, box, s_10(m)) + wr_hex_bytes(1, box, tmp, buf, n) + wr_cstr(1, box, s_11(m)) in 0 + (_ & 0))) :
  (ac == 4 && c_streq(box, cmd, s_14(m)) != 0) ?
    (let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     (k1 == 0 || k2 == 0) ? (let _ = wr_cstr(1, box, s_7(m)) in 2 + (_ & 0)) :
     sim_recv(rd64le(o1, 0), rd64le(o2, 0), res) == 1 ?
       (let _ = wr_cstr(1, box, s_15(m)) + wr_i64(1, box, tmp, rd64le(res, 0)) +
                wr_cstr(1, box, s_16(m)) + wr_i64(1, box, tmp, rd64le(res, 8)) +
                wr_cstr(1, box, s_17(m)) + wr_i64(1, box, tmp, rd64le(res, 16)) +
                wr_cstr(1, box, s_11(m)) in 0 + (_ & 0)) :
       (let _ = wr_cstr(1, box, s_18(m)) in 1 + (_ & 0))) :
  (ac == 4 && c_streq(box, cmd, s_19(m)) != 0) ?
    (let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     (k1 == 0 || k2 == 0) ? (let _ = wr_cstr(1, box, s_7(m)) in 2 + (_ & 0)) :
     val_meta(rd64le(o1, 0), rd64le(o2, 0)) != 0 ?
       (let _ = wr_cstr(1, box, s_20(m)) in 0 + (_ & 0)) :
       (let _ = wr_cstr(1, box, s_21(m)) in 1 + (_ & 0))) :
  (let _ = wr_cstr(1, box, s_1(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
