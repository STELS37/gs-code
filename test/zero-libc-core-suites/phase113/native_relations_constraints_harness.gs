// Pure-GS zero-libc port for 02_phase113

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
  let _z0 = (buf_set_byte(m, 1056, 83) + buf_set_byte(m, 1057, 69) + buf_set_byte(m, 1058, 76) + buf_set_byte(m, 1059, 70) + buf_set_byte(m, 1060, 84) + buf_set_byte(m, 1061, 69) + buf_set_byte(m, 1062, 83) + buf_set_byte(m, 1063, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1064, 61) + buf_set_byte(m, 1065, 80) + buf_set_byte(m, 1066, 65) + buf_set_byte(m, 1067, 83) + buf_set_byte(m, 1068, 83) + buf_set_byte(m, 1069, 32) + buf_set_byte(m, 1070, 116) + buf_set_byte(m, 1071, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 1072, 115) + buf_set_byte(m, 1073, 116) + buf_set_byte(m, 1074, 115) + buf_set_byte(m, 1075, 61) + buf_set_byte(m, 1076, 49) + buf_set_byte(m, 1077, 48) + buf_set_byte(m, 1078, 47) + buf_set_byte(m, 1079, 49)) & 0 in
  let _z3 = (buf_set_byte(m, 1080, 48) + buf_set_byte(m, 1081, 32) + buf_set_byte(m, 1082, 115) + buf_set_byte(m, 1083, 117) + buf_set_byte(m, 1084, 105) + buf_set_byte(m, 1085, 116) + buf_set_byte(m, 1086, 101) + buf_set_byte(m, 1087, 61)) & 0 in
  let _z4 = (buf_set_byte(m, 1088, 110) + buf_set_byte(m, 1089, 97) + buf_set_byte(m, 1090, 116) + buf_set_byte(m, 1091, 105) + buf_set_byte(m, 1092, 118) + buf_set_byte(m, 1093, 101) + buf_set_byte(m, 1094, 45) + buf_set_byte(m, 1095, 114)) & 0 in
  let _z5 = (buf_set_byte(m, 1096, 101) + buf_set_byte(m, 1097, 108) + buf_set_byte(m, 1098, 97) + buf_set_byte(m, 1099, 116) + buf_set_byte(m, 1100, 105) + buf_set_byte(m, 1101, 111) + buf_set_byte(m, 1102, 110) + buf_set_byte(m, 1103, 115)) & 0 in
  let _z6 = (buf_set_byte(m, 1104, 45) + buf_set_byte(m, 1105, 99) + buf_set_byte(m, 1106, 111) + buf_set_byte(m, 1107, 110) + buf_set_byte(m, 1108, 115) + buf_set_byte(m, 1109, 116) + buf_set_byte(m, 1110, 114) + buf_set_byte(m, 1111, 97)) & 0 in
  let _z7 = (buf_set_byte(m, 1112, 105) + buf_set_byte(m, 1113, 110) + buf_set_byte(m, 1114, 116) + buf_set_byte(m, 1115, 115) + buf_set_byte(m, 1116, 32) + buf_set_byte(m, 1117, 112) + buf_set_byte(m, 1118, 104) + buf_set_byte(m, 1119, 97)) & 0 in
  let _z8 = (buf_set_byte(m, 1120, 115) + buf_set_byte(m, 1121, 101) + buf_set_byte(m, 1122, 61) + buf_set_byte(m, 1123, 49) + buf_set_byte(m, 1124, 49) + buf_set_byte(m, 1125, 51) + buf_set_byte(m, 1126, 10) + buf_set_byte(m, 1127, 0)) & 0 in
  m + 1056 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8) & 0);

effect(mmap)
fn s_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1136, 83) + buf_set_byte(m, 1137, 69) + buf_set_byte(m, 1138, 76) + buf_set_byte(m, 1139, 70) + buf_set_byte(m, 1140, 84) + buf_set_byte(m, 1141, 69) + buf_set_byte(m, 1142, 83) + buf_set_byte(m, 1143, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1144, 61) + buf_set_byte(m, 1145, 70) + buf_set_byte(m, 1146, 65) + buf_set_byte(m, 1147, 73) + buf_set_byte(m, 1148, 76) + buf_set_byte(m, 1149, 10) + buf_set_byte(m, 1150, 0)) & 0 in
  m + 1136 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1152, 102) + buf_set_byte(m, 1153, 107) + buf_set_byte(m, 1154, 0)) & 0 in
  m + 1152 + ((_z0) & 0);

effect(mmap)
fn s_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1168, 69) + buf_set_byte(m, 1169, 82) + buf_set_byte(m, 1170, 82) + buf_set_byte(m, 1171, 95) + buf_set_byte(m, 1172, 80) + buf_set_byte(m, 1173, 65) + buf_set_byte(m, 1174, 82) + buf_set_byte(m, 1175, 83)) & 0 in
  let _z1 = (buf_set_byte(m, 1176, 69) + buf_set_byte(m, 1177, 10) + buf_set_byte(m, 1178, 0)) & 0 in
  m + 1168 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1184, 79) + buf_set_byte(m, 1185, 75) + buf_set_byte(m, 1186, 10) + buf_set_byte(m, 1187, 0)) & 0 in
  m + 1184 + ((_z0) & 0);

effect(mmap)
fn s_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1200, 82) + buf_set_byte(m, 1201, 69) + buf_set_byte(m, 1202, 70) + buf_set_byte(m, 1203, 95) + buf_set_byte(m, 1204, 86) + buf_set_byte(m, 1205, 73) + buf_set_byte(m, 1206, 79) + buf_set_byte(m, 1207, 76)) & 0 in
  let _z1 = (buf_set_byte(m, 1208, 65) + buf_set_byte(m, 1209, 84) + buf_set_byte(m, 1210, 69) + buf_set_byte(m, 1211, 68) + buf_set_byte(m, 1212, 10) + buf_set_byte(m, 1213, 0)) & 0 in
  m + 1200 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1216, 65) + buf_set_byte(m, 1217, 83) + buf_set_byte(m, 1218, 83) + buf_set_byte(m, 1219, 69) + buf_set_byte(m, 1220, 82) + buf_set_byte(m, 1221, 84) + buf_set_byte(m, 1222, 95) + buf_set_byte(m, 1223, 69)) & 0 in
  let _z1 = (buf_set_byte(m, 1224, 77) + buf_set_byte(m, 1225, 80) + buf_set_byte(m, 1226, 84) + buf_set_byte(m, 1227, 89) + buf_set_byte(m, 1228, 95) + buf_set_byte(m, 1229, 86) + buf_set_byte(m, 1230, 73) + buf_set_byte(m, 1231, 79)) & 0 in
  let _z2 = (buf_set_byte(m, 1232, 76) + buf_set_byte(m, 1233, 65) + buf_set_byte(m, 1234, 84) + buf_set_byte(m, 1235, 69) + buf_set_byte(m, 1236, 68) + buf_set_byte(m, 1237, 10) + buf_set_byte(m, 1238, 0)) & 0 in
  m + 1216 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1248, 99) + buf_set_byte(m, 1249, 108) + buf_set_byte(m, 1250, 97) + buf_set_byte(m, 1251, 105) + buf_set_byte(m, 1252, 109) + buf_set_byte(m, 1253, 0)) & 0 in
  m + 1248 + ((_z0) & 0);

effect(mmap)
fn s_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1264, 79) + buf_set_byte(m, 1265, 75) + buf_set_byte(m, 1266, 32) + buf_set_byte(m, 1267, 118) + buf_set_byte(m, 1268, 101) + buf_set_byte(m, 1269, 114) + buf_set_byte(m, 1270, 61) + buf_set_byte(m, 1271, 0)) & 0 in
  m + 1264 + ((_z0) & 0);

effect(mmap)
fn s_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1280, 32) + buf_set_byte(m, 1281, 99) + buf_set_byte(m, 1282, 104) + buf_set_byte(m, 1283, 97) + buf_set_byte(m, 1284, 110) + buf_set_byte(m, 1285, 103) + buf_set_byte(m, 1286, 101) + buf_set_byte(m, 1287, 100)) & 0 in
  let _z1 = (buf_set_byte(m, 1288, 61) + buf_set_byte(m, 1289, 0)) & 0 in
  m + 1280 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1296, 10) + buf_set_byte(m, 1297, 0)) & 0 in
  m + 1296 + ((_z0) & 0);

effect(mmap)
fn s_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1312, 77) + buf_set_byte(m, 1313, 73) + buf_set_byte(m, 1314, 83) + buf_set_byte(m, 1315, 83) + buf_set_byte(m, 1316, 73) + buf_set_byte(m, 1317, 78) + buf_set_byte(m, 1318, 71) + buf_set_byte(m, 1319, 10)) & 0 in
  let _z1 = (buf_set_byte(m, 1320, 0)) & 0 in
  m + 1312 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1328, 79) + buf_set_byte(m, 1329, 67) + buf_set_byte(m, 1330, 67) + buf_set_byte(m, 1331, 85) + buf_set_byte(m, 1332, 80) + buf_set_byte(m, 1333, 73) + buf_set_byte(m, 1334, 69) + buf_set_byte(m, 1335, 68)) & 0 in
  let _z1 = (buf_set_byte(m, 1336, 10) + buf_set_byte(m, 1337, 0)) & 0 in
  m + 1328 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1344, 102) + buf_set_byte(m, 1345, 105) + buf_set_byte(m, 1346, 110) + buf_set_byte(m, 1347, 105) + buf_set_byte(m, 1348, 115) + buf_set_byte(m, 1349, 104) + buf_set_byte(m, 1350, 0)) & 0 in
  m + 1344 + ((_z0) & 0);

effect(mmap)
fn s_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1360, 32) + buf_set_byte(m, 1361, 114) + buf_set_byte(m, 1362, 101) + buf_set_byte(m, 1363, 112) + buf_set_byte(m, 1364, 108) + buf_set_byte(m, 1365, 97) + buf_set_byte(m, 1366, 121) + buf_set_byte(m, 1367, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 1368, 100) + buf_set_byte(m, 1369, 61) + buf_set_byte(m, 1370, 0)) & 0 in
  m + 1360 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1376, 82) + buf_set_byte(m, 1377, 69) + buf_set_byte(m, 1378, 67) + buf_set_byte(m, 1379, 69) + buf_set_byte(m, 1380, 73) + buf_set_byte(m, 1381, 80) + buf_set_byte(m, 1382, 84) + buf_set_byte(m, 1383, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 1384, 67) + buf_set_byte(m, 1385, 79) + buf_set_byte(m, 1386, 78) + buf_set_byte(m, 1387, 70) + buf_set_byte(m, 1388, 76) + buf_set_byte(m, 1389, 73) + buf_set_byte(m, 1390, 67) + buf_set_byte(m, 1391, 84)) & 0 in
  let _z2 = (buf_set_byte(m, 1392, 10) + buf_set_byte(m, 1393, 0)) & 0 in
  m + 1376 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn s_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1408, 78) + buf_set_byte(m, 1409, 79) + buf_set_byte(m, 1410, 84) + buf_set_byte(m, 1411, 95) + buf_set_byte(m, 1412, 79) + buf_set_byte(m, 1413, 87) + buf_set_byte(m, 1414, 78) + buf_set_byte(m, 1415, 69)) & 0 in
  let _z1 = (buf_set_byte(m, 1416, 82) + buf_set_byte(m, 1417, 10) + buf_set_byte(m, 1418, 0)) & 0 in
  m + 1408 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1424, 116) + buf_set_byte(m, 1425, 111) + buf_set_byte(m, 1426, 116) + buf_set_byte(m, 1427, 97) + buf_set_byte(m, 1428, 108) + buf_set_byte(m, 1429, 0)) & 0 in
  m + 1424 + ((_z0) & 0);

effect(mmap)
fn s_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1440, 67) + buf_set_byte(m, 1441, 65) + buf_set_byte(m, 1442, 78) + buf_set_byte(m, 1443, 68) + buf_set_byte(m, 1444, 73) + buf_set_byte(m, 1445, 68) + buf_set_byte(m, 1446, 65) + buf_set_byte(m, 1447, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 1448, 69) + buf_set_byte(m, 1449, 95) + buf_set_byte(m, 1450, 84) + buf_set_byte(m, 1451, 79) + buf_set_byte(m, 1452, 84) + buf_set_byte(m, 1453, 65) + buf_set_byte(m, 1454, 76) + buf_set_byte(m, 1455, 95)) & 0 in
  let _z2 = (buf_set_byte(m, 1456, 73) + buf_set_byte(m, 1457, 78) + buf_set_byte(m, 1458, 86) + buf_set_byte(m, 1459, 65) + buf_set_byte(m, 1460, 76) + buf_set_byte(m, 1461, 73) + buf_set_byte(m, 1462, 68) + buf_set_byte(m, 1463, 10)) & 0 in
  let _z3 = (buf_set_byte(m, 1464, 0)) & 0 in
  m + 1440 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn s_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1472, 111) + buf_set_byte(m, 1473, 98) + buf_set_byte(m, 1474, 115) + buf_set_byte(m, 1475, 101) + buf_set_byte(m, 1476, 114) + buf_set_byte(m, 1477, 118) + buf_set_byte(m, 1478, 101) + buf_set_byte(m, 1479, 0)) & 0 in
  m + 1472 + ((_z0) & 0);

effect(mmap)
fn s_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1488, 78) + buf_set_byte(m, 1489, 79) + buf_set_byte(m, 1490, 84) + buf_set_byte(m, 1491, 95) + buf_set_byte(m, 1492, 82) + buf_set_byte(m, 1493, 69) + buf_set_byte(m, 1494, 65) + buf_set_byte(m, 1495, 68)) & 0 in
  let _z1 = (buf_set_byte(m, 1496, 95) + buf_set_byte(m, 1497, 79) + buf_set_byte(m, 1498, 78) + buf_set_byte(m, 1499, 76) + buf_set_byte(m, 1500, 89) + buf_set_byte(m, 1501, 10) + buf_set_byte(m, 1502, 0)) & 0 in
  m + 1488 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1504, 67) + buf_set_byte(m, 1505, 89) + buf_set_byte(m, 1506, 67) + buf_set_byte(m, 1507, 76) + buf_set_byte(m, 1508, 73) + buf_set_byte(m, 1509, 67) + buf_set_byte(m, 1510, 95) + buf_set_byte(m, 1511, 79)) & 0 in
  let _z1 = (buf_set_byte(m, 1512, 66) + buf_set_byte(m, 1513, 83) + buf_set_byte(m, 1514, 10) + buf_set_byte(m, 1515, 0)) & 0 in
  m + 1504 + ((_z0 + _z1) & 0);

effect(mmap)
fn s_24(m:int) -> int =
  let _z0 = (buf_set_byte(m, 1520, 69) + buf_set_byte(m, 1521, 82) + buf_set_byte(m, 1522, 82) + buf_set_byte(m, 1523, 95) + buf_set_byte(m, 1524, 67) + buf_set_byte(m, 1525, 77) + buf_set_byte(m, 1526, 68) + buf_set_byte(m, 1527, 10)) & 0 in
  let _z1 = (buf_set_byte(m, 1528, 0)) & 0 in
  m + 1520 + ((_z0 + _z1) & 0);


fn check_fk(fk:int, closed:int, done:int) -> int =
  fk == 0 ? 3 : (closed != 0 && done == 0) ? 4 : 0;

effect(mmap)
fn action_claim(pr:int, d:int, o:int, a:int, v:int, out:int) -> int =
  pr == 0 ? 6 :
  (d != 0 || (o != 0 && o != a)) ? 7 :
  o != a ? (let _ = wr64le(out, 0, v + 1) + wr64le(out, 8, 1) in 0 + (_ & 0)) :
  (let _ = wr64le(out, 0, v) + wr64le(out, 8, 0) in 0 + (_ & 0));

effect(mmap)
fn action_finish(pr:int, d:int, o:int, a:int, v:int, rp:int, rm:int, out:int) -> int =
  (rp != 0 && rm == 0) ? 8 :
  pr == 0 ? 6 :
  rp != 0 ? (let _ = wr64le(out, 0, v) + wr64le(out, 8, 1) in 0 + (_ & 0)) :
  (d != 0 || o != a) ? 9 :
  (let _ = wr64le(out, 0, v + 1) + wr64le(out, 8, 0) in 0 + (_ & 0));

fn check_post_total(tot:int, mx:int) -> int = tot <= mx ? 0 : 10;
fn check_observe(ro:int, cyc:int) -> int = cyc != 0 ? 12 : ro == 0 ? 11 : 0;

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 256 in
  let o1 = m + 512 in
  let o2 = m + 528 in
  let o3 = m + 544 in
  let o4 = m + 560 in
  let o5 = m + 576 in
  let o6 = m + 592 in
  let o7 = m + 608 in
  let res = m + 640 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(2, box, s_0(m)) in 1 + (_ & 0)) :
  let cmd = argv_ptr(box, 1) in
  c_streq(box, cmd, s_1(m)) != 0 ?
    (let p1 = check_fk(0, 0, 0) == 3 ? 1 : 0 in
     let p2 = check_fk(1, 1, 0) == 4 ? 1 : 0 in
     let p3 = check_fk(1, 1, 1) == 0 ? 1 : 0 in
     let p4 = action_claim(0, 0, 0, 1, 0, res) == 6 ? 1 : 0 in
     let p5 = action_claim(1, 0, 0, 1, 0, res) == 0 && rd64le(res, 0) == 1 && rd64le(res, 8) == 1 ? 1 : 0 in
     let p6 = action_claim(1, 0, 1, 1, 1, res) == 0 && rd64le(res, 0) == 1 && rd64le(res, 8) == 0 ? 1 : 0 in
     let p7 = action_claim(1, 0, 1, 2, 1, res) == 7 ? 1 : 0 in
     let p8 = action_finish(1, 1, 0, 1, 2, 1, 1, res) == 0 && rd64le(res, 0) == 2 && rd64le(res, 8) == 1 &&
              action_finish(1, 1, 0, 1, 2, 1, 0, res) == 8 &&
              action_finish(1, 0, 1, 2, 1, 0, 0, res) == 9 ? 1 : 0 in
     let p9 = check_post_total(2, 2) == 0 && check_post_total(3, 2) == 10 ? 1 : 0 in
     let p10 = check_observe(1, 0) == 0 && check_observe(0, 0) == 11 && check_observe(1, 1) == 12 ? 1 : 0 in
     (p1+p2+p3+p4+p5+p6+p7+p8+p9+p10) == 10 ?
       (let _ = wr_cstr(1, box, s_2(m)) in 0 + (_ & 0)) :
       (let _ = wr_cstr(2, box, s_3(m)) in 1 + (_ & 0))) :
  c_streq(box, cmd, s_4(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(2, box, s_0(m)) in 1 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     let k3 = parse_i64_wrap(box, argv_ptr(box, 4), o3) in
     (k1 == 0 || k2 == 0 || k3 == 0) ? (let _ = wr_cstr(2, box, s_5(m)) in 2 + (_ & 0)) :
     let r = check_fk(rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0)) in
     r == 0 ? (let _ = wr_cstr(1, box, s_6(m)) in 0 + (_ & 0)) :
     r == 3 ? (let _ = wr_cstr(1, box, s_7(m)) in 3 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_8(m)) in 4 + (_ & 0))) :
  c_streq(box, cmd, s_9(m)) != 0 ?
    (ac != 7 ? (let _ = wr_cstr(2, box, s_0(m)) in 1 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     let k3 = parse_i64_wrap(box, argv_ptr(box, 4), o3) in
     let k4 = parse_i64_wrap(box, argv_ptr(box, 5), o4) in
     let k5 = parse_i64_wrap(box, argv_ptr(box, 6), o5) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0 || k5 == 0) ? (let _ = wr_cstr(2, box, s_5(m)) in 2 + (_ & 0)) :
     let r = action_claim(rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0), rd64le(o4, 0), rd64le(o5, 0), res) in
     r == 0 ? (let _ = wr_cstr(1, box, s_10(m)) + wr_i64(1, box, tmp, rd64le(res, 0)) + wr_cstr(1, box, s_11(m)) + wr_i64(1, box, tmp, rd64le(res, 8)) + wr_cstr(1, box, s_12(m)) in 0 + (_ & 0)) :
     r == 6 ? (let _ = wr_cstr(1, box, s_13(m)) in 6 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_14(m)) in 7 + (_ & 0))) :
  c_streq(box, cmd, s_15(m)) != 0 ?
    (ac != 9 ? (let _ = wr_cstr(2, box, s_0(m)) in 1 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     let k3 = parse_i64_wrap(box, argv_ptr(box, 4), o3) in
     let k4 = parse_i64_wrap(box, argv_ptr(box, 5), o4) in
     let k5 = parse_i64_wrap(box, argv_ptr(box, 6), o5) in
     let k6 = parse_i64_wrap(box, argv_ptr(box, 7), o6) in
     let k7 = parse_i64_wrap(box, argv_ptr(box, 8), o7) in
     (k1 == 0 || k2 == 0 || k3 == 0 || k4 == 0 || k5 == 0 || k6 == 0 || k7 == 0) ? (let _ = wr_cstr(2, box, s_5(m)) in 2 + (_ & 0)) :
     let r = action_finish(rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0), rd64le(o4, 0), rd64le(o5, 0), rd64le(o6, 0), rd64le(o7, 0), res) in
     r == 0 ? (let _ = wr_cstr(1, box, s_10(m)) + wr_i64(1, box, tmp, rd64le(res, 0)) + wr_cstr(1, box, s_16(m)) + wr_i64(1, box, tmp, rd64le(res, 8)) + wr_cstr(1, box, s_12(m)) in 0 + (_ & 0)) :
     r == 6 ? (let _ = wr_cstr(1, box, s_13(m)) in 6 + (_ & 0)) :
     r == 8 ? (let _ = wr_cstr(1, box, s_17(m)) in 8 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_18(m)) in 9 + (_ & 0))) :
  c_streq(box, cmd, s_19(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(2, box, s_0(m)) in 1 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     (k1 == 0 || k2 == 0) ? (let _ = wr_cstr(2, box, s_5(m)) in 2 + (_ & 0)) :
     check_post_total(rd64le(o1, 0), rd64le(o2, 0)) == 0 ?
       (let _ = wr_cstr(1, box, s_6(m)) in 0 + (_ & 0)) :
       (let _ = wr_cstr(1, box, s_20(m)) in 10 + (_ & 0))) :
  c_streq(box, cmd, s_21(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(2, box, s_0(m)) in 1 + (_ & 0)) :
     let k1 = parse_i64_wrap(box, argv_ptr(box, 2), o1) in
     let k2 = parse_i64_wrap(box, argv_ptr(box, 3), o2) in
     (k1 == 0 || k2 == 0) ? (let _ = wr_cstr(2, box, s_5(m)) in 2 + (_ & 0)) :
     let r = check_observe(rd64le(o1, 0), rd64le(o2, 0)) in
     r == 0 ? (let _ = wr_cstr(1, box, s_6(m)) in 0 + (_ & 0)) :
     r == 11 ? (let _ = wr_cstr(1, box, s_22(m)) in 11 + (_ & 0)) :
     (let _ = wr_cstr(1, box, s_23(m)) in 12 + (_ & 0))) :
  (let _ = wr_cstr(2, box, s_24(m)) in 1 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
