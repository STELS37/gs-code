// Pure-GS zero-libc port of phase47/native_composition_core_harness.c

effect(write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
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
fn u_le(a:int, b:int) -> int = u_gt(a, b) == 0 ? 1 : 0;
fn u_ge(a:int, b:int) -> int = u_gt(b, a) == 0 ? 1 : 0;

fn u_div_pos(a:int, b:int) -> int =
  a >= 0 && b >= 0 ? (a / b) :
  u_lt(a, b) != 0 ? 0 :
  (let ah = ((a >> 1) & 9223372036854775807) in
   b < 0 ? 1 :
   let q0 = ah / b in
   let r0 = a - (q0 * 2) * b in
   let q1 = q0 * 2 in
   u_ge(r0, b) != 0 ? q1 + 1 : q1);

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
fn parse_i64(box:int, p:int, out_p:int) -> int =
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
fn pi64_wrap_step(box:int, i:int) -> int =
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
   let _1 = iterate(pi64_wrap_step, 32, box + (_0 & 0)) in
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
  let _0 = wr64le(box, 0, 256) + wr64le(box, 8, 0) in
  let _1 = iterate(argc_step, 256, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 0);

effect(mmap)
fn str_0(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8192, 85) + buf_set_byte(m, 8193, 83) + buf_set_byte(m, 8194, 65) + buf_set_byte(m, 8195, 71) + buf_set_byte(m, 8196, 69) + buf_set_byte(m, 8197, 10) + buf_set_byte(m, 8198, 0)) & 0 in
  m + 8192 + ((_z0) & 0);

effect(mmap)
fn str_1(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8200, 45) + buf_set_byte(m, 8201, 45) + buf_set_byte(m, 8202, 115) + buf_set_byte(m, 8203, 101) + buf_set_byte(m, 8204, 108) + buf_set_byte(m, 8205, 102) + buf_set_byte(m, 8206, 116) + buf_set_byte(m, 8207, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8208, 115) + buf_set_byte(m, 8209, 116) + buf_set_byte(m, 8210, 0)) & 0 in
  m + 8200 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_2(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8216, 83) + buf_set_byte(m, 8217, 69) + buf_set_byte(m, 8218, 76) + buf_set_byte(m, 8219, 70) + buf_set_byte(m, 8220, 84) + buf_set_byte(m, 8221, 69) + buf_set_byte(m, 8222, 83) + buf_set_byte(m, 8223, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 8224, 95) + buf_set_byte(m, 8225, 80) + buf_set_byte(m, 8226, 65) + buf_set_byte(m, 8227, 83) + buf_set_byte(m, 8228, 83) + buf_set_byte(m, 8229, 32) + buf_set_byte(m, 8230, 110) + buf_set_byte(m, 8231, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 8232, 116) + buf_set_byte(m, 8233, 105) + buf_set_byte(m, 8234, 118) + buf_set_byte(m, 8235, 101) + buf_set_byte(m, 8236, 95) + buf_set_byte(m, 8237, 99) + buf_set_byte(m, 8238, 111) + buf_set_byte(m, 8239, 109)) & 0 in
  let _z3 = (buf_set_byte(m, 8240, 112) + buf_set_byte(m, 8241, 111) + buf_set_byte(m, 8242, 115) + buf_set_byte(m, 8243, 105) + buf_set_byte(m, 8244, 116) + buf_set_byte(m, 8245, 105) + buf_set_byte(m, 8246, 111) + buf_set_byte(m, 8247, 110)) & 0 in
  let _z4 = (buf_set_byte(m, 8248, 61) + buf_set_byte(m, 8249, 56) + buf_set_byte(m, 8250, 47) + buf_set_byte(m, 8251, 56) + buf_set_byte(m, 8252, 10) + buf_set_byte(m, 8253, 0)) & 0 in
  m + 8216 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn str_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8256, 102) + buf_set_byte(m, 8257, 97) + buf_set_byte(m, 8258, 108) + buf_set_byte(m, 8259, 108) + buf_set_byte(m, 8260, 98) + buf_set_byte(m, 8261, 97) + buf_set_byte(m, 8262, 99) + buf_set_byte(m, 8263, 107)) & 0 in
  let _z1 = (buf_set_byte(m, 8264, 0)) & 0 in
  m + 8256 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8272, 32) + buf_set_byte(m, 8273, 0)) & 0 in
  m + 8272 + ((_z0) & 0);

effect(mmap)
fn str_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8280, 10) + buf_set_byte(m, 8281, 0)) & 0 in
  m + 8280 + ((_z0) & 0);

effect(mmap)
fn str_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8288, 112) + buf_set_byte(m, 8289, 117) + buf_set_byte(m, 8290, 114) + buf_set_byte(m, 8291, 101) + buf_set_byte(m, 8292, 45) + buf_set_byte(m, 8293, 100) + buf_set_byte(m, 8294, 105) + buf_set_byte(m, 8295, 102)) & 0 in
  let _z1 = (buf_set_byte(m, 8296, 102) + buf_set_byte(m, 8297, 0)) & 0 in
  m + 8288 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8304, 80) + buf_set_byte(m, 8305, 82) + buf_set_byte(m, 8306, 79) + buf_set_byte(m, 8307, 86) + buf_set_byte(m, 8308, 69) + buf_set_byte(m, 8309, 78) + buf_set_byte(m, 8310, 32) + buf_set_byte(m, 8311, 0)) & 0 in
  m + 8304 + ((_z0) & 0);

effect(mmap)
fn str_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8312, 70) + buf_set_byte(m, 8313, 65) + buf_set_byte(m, 8314, 73) + buf_set_byte(m, 8315, 76) + buf_set_byte(m, 8316, 69) + buf_set_byte(m, 8317, 68) + buf_set_byte(m, 8318, 32) + buf_set_byte(m, 8319, 0)) & 0 in
  m + 8312 + ((_z0) & 0);

effect(mmap)
fn str_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8320, 112) + buf_set_byte(m, 8321, 114) + buf_set_byte(m, 8322, 101) + buf_set_byte(m, 8323, 109) + buf_set_byte(m, 8324, 105) + buf_set_byte(m, 8325, 115) + buf_set_byte(m, 8326, 101) + buf_set_byte(m, 8327, 45)) & 0 in
  let _z1 = (buf_set_byte(m, 8328, 114) + buf_set_byte(m, 8329, 101) + buf_set_byte(m, 8330, 117) + buf_set_byte(m, 8331, 115) + buf_set_byte(m, 8332, 101) + buf_set_byte(m, 8333, 0)) & 0 in
  m + 8320 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8336, 82) + buf_set_byte(m, 8337, 69) + buf_set_byte(m, 8338, 85) + buf_set_byte(m, 8339, 83) + buf_set_byte(m, 8340, 69) + buf_set_byte(m, 8341, 68) + buf_set_byte(m, 8342, 32) + buf_set_byte(m, 8343, 0)) & 0 in
  m + 8336 + ((_z0) & 0);

effect(mmap)
fn str_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8344, 67) + buf_set_byte(m, 8345, 65) + buf_set_byte(m, 8346, 76) + buf_set_byte(m, 8347, 76) + buf_set_byte(m, 8348, 95) + buf_set_byte(m, 8349, 80) + buf_set_byte(m, 8350, 82) + buf_set_byte(m, 8351, 69)) & 0 in
  let _z1 = (buf_set_byte(m, 8352, 67) + buf_set_byte(m, 8353, 79) + buf_set_byte(m, 8354, 78) + buf_set_byte(m, 8355, 68) + buf_set_byte(m, 8356, 73) + buf_set_byte(m, 8357, 84) + buf_set_byte(m, 8358, 73) + buf_set_byte(m, 8359, 79)) & 0 in
  let _z2 = (buf_set_byte(m, 8360, 78) + buf_set_byte(m, 8361, 32) + buf_set_byte(m, 8362, 0)) & 0 in
  m + 8344 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8368, 100) + buf_set_byte(m, 8369, 97) + buf_set_byte(m, 8370, 103) + buf_set_byte(m, 8371, 45) + buf_set_byte(m, 8372, 115) + buf_set_byte(m, 8373, 116) + buf_set_byte(m, 8374, 97) + buf_set_byte(m, 8375, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 8376, 115) + buf_set_byte(m, 8377, 0)) & 0 in
  m + 8368 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8384, 85) + buf_set_byte(m, 8385, 78) + buf_set_byte(m, 8386, 75) + buf_set_byte(m, 8387, 78) + buf_set_byte(m, 8388, 79) + buf_set_byte(m, 8389, 87) + buf_set_byte(m, 8390, 78) + buf_set_byte(m, 8391, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 8392, 67) + buf_set_byte(m, 8393, 77) + buf_set_byte(m, 8394, 68) + buf_set_byte(m, 8395, 10) + buf_set_byte(m, 8396, 0)) & 0 in
  m + 8384 + ((_z0 + _z1) & 0);


effect(mmap)
fn pop_step(ctx:int, i:int) -> int =
  let x = rd64le(ctx, 0) in
  let _ = wr64le(ctx, 8, rd64le(ctx, 8) + ((x >> i) & 1)) in
  ctx + (_ & 0);

effect(mmap)
fn popcount32(ctx:int, x:int) -> int =
  let _0 = wr64le(ctx, 0, x & 4294967295) + wr64le(ctx, 8, 0) in
  let _1 = iterate(pop_step, 32, ctx + (_0 & 0)) in
  rd64le(ctx + (_1 & 0), 8);

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 128 in
  let o1 = m + 256 in let o2 = m + 264 in let o3 = m + 272 in let o4 = m + 280 in
  let ctx = m + 384 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(1, box, str_0(m)) in 2 + (_ & 0)) :
  let cmd = argv_ptr(m, 1) in
  c_streq(box, cmd, str_1(m)) != 0 ?
    (let _ = wr_cstr(1, box, str_2(m)) in 0 + (_ & 0)) :
  (c_streq(box, cmd, str_3(m)) != 0 && ac == 3) ?
    (parse_i64_wrap(box, argv_ptr(m, 2), o1) == 0 ? 1 :
     let d = rd64le(o1, 0) in
     let f = d >= 0 ? 1 : 0 in
     let g = d == 1 ? 1 : 0 in
     let h = d >= 0 ? 1 : 0 in
     let fb = d == 1 ? 1 : 0 in
     let re = (d >= 0 && d != 1) ? 1 : 0 in
     let fl = (1 - f) + (1 - g) + (1 - h) in
     let _0 = wr_u64(1, box, tmp, f) + wr_cstr(1, box, str_4(m)) + wr_u64(1, box, tmp, g) + wr_cstr(1, box, str_4(m)) + wr_u64(1, box, tmp, h) + wr_cstr(1, box, str_4(m)) + wr_u64(1, box, tmp, fb) + wr_cstr(1, box, str_4(m)) + wr_u64(1, box, tmp, re) + wr_cstr(1, box, str_4(m)) + wr_u64(1, box, tmp, fl) + wr_cstr(1, box, str_5(m)) in
     (fl == 0 ? 0 : 1) + (_0 & 0)) :
  (c_streq(box, cmd, str_6(m)) != 0 && ac == 6) ?
    (let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) & parse_i64_wrap(box, argv_ptr(m, 5), o4) in
     k == 0 ? 1 :
     let sd = rd64le(o1, 0) == rd64le(o3, 0) ? 1 : 0 in
     let sa = rd64le(o2, 0) == rd64le(o4, 0) ? 1 : 0 in
     let ok = (sd != 0 && sa != 0) ? 1 : 0 in
     let acn = sd != 0 ? 1 : 2 in
     let av = ok != 0 ? 1 : 2 in
     let _0 = wr_cstr(1, box, ok != 0 ? str_7(m) : str_8(m)) + wr_u64(1, box, tmp, acn) + wr_cstr(1, box, str_4(m)) + wr_u64(1, box, tmp, av) + wr_cstr(1, box, str_5(m)) in
     (ok != 0 ? 0 : 1) + (_0 & 0)) :
  (c_streq(box, cmd, str_9(m)) != 0 && ac == 4) ?
    (let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) in
     let av = rd64le(o1, 0) in let rq = rd64le(o2, 0) in
     (k == 0 || av < 0 || rq < 0) ? 1 :
     let avm = av & 4294967295 in let rqm = rq & 4294967295 in
     let ok = (avm & rqm) == rqm ? 1 : 0 in
     let acn = popcount32(ctx, avm) in
     let rcn = popcount32(ctx, rqm) in
     let _0 = wr_cstr(1, box, ok != 0 ? str_10(m) : str_11(m)) + wr_u64(1, box, tmp, acn) + wr_cstr(1, box, str_4(m)) + wr_u64(1, box, tmp, rcn) + wr_cstr(1, box, str_5(m)) in
     (ok != 0 ? 0 : 1) + (_0 & 0)) :
  (c_streq(box, cmd, str_12(m)) != 0 && ac == 3) ?
    (parse_i64_wrap(box, argv_ptr(m, 2), o1) == 0 ? 1 :
     let d = rd64le(o1, 0) in
     (d < 0 || d > 62) ? 1 :
     (let _0 = wr_u64(1, box, tmp, d + 2) + wr_cstr(1, box, str_4(m)) + wr_u64(1, box, tmp, 1 << d) + wr_cstr(1, box, str_5(m)) in 0 + (_0 & 0))) :
  (let _ = wr_cstr(1, box, str_13(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  sys_exit(main_impl(m + (x & 0)));
