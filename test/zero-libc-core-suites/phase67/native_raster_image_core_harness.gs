// Pure-GS zero-libc port of phase67/native_raster_image_core_harness.c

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
  let _z0 = (buf_set_byte(m, 8192, 69) + buf_set_byte(m, 8193, 82) + buf_set_byte(m, 8194, 82) + buf_set_byte(m, 8195, 61) + buf_set_byte(m, 8196, 109) + buf_set_byte(m, 8197, 105) + buf_set_byte(m, 8198, 115) + buf_set_byte(m, 8199, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 8200, 105) + buf_set_byte(m, 8201, 110) + buf_set_byte(m, 8202, 103) + buf_set_byte(m, 8203, 95) + buf_set_byte(m, 8204, 99) + buf_set_byte(m, 8205, 109) + buf_set_byte(m, 8206, 100) + buf_set_byte(m, 8207, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 8208, 0)) & 0 in
  m + 8192 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_1(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8216, 45) + buf_set_byte(m, 8217, 45) + buf_set_byte(m, 8218, 115) + buf_set_byte(m, 8219, 101) + buf_set_byte(m, 8220, 108) + buf_set_byte(m, 8221, 102) + buf_set_byte(m, 8222, 116) + buf_set_byte(m, 8223, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8224, 115) + buf_set_byte(m, 8225, 116) + buf_set_byte(m, 8226, 0)) & 0 in
  m + 8216 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_2(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8232, 83) + buf_set_byte(m, 8233, 69) + buf_set_byte(m, 8234, 76) + buf_set_byte(m, 8235, 70) + buf_set_byte(m, 8236, 84) + buf_set_byte(m, 8237, 69) + buf_set_byte(m, 8238, 83) + buf_set_byte(m, 8239, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 8240, 95) + buf_set_byte(m, 8241, 80) + buf_set_byte(m, 8242, 65) + buf_set_byte(m, 8243, 83) + buf_set_byte(m, 8244, 83) + buf_set_byte(m, 8245, 32) + buf_set_byte(m, 8246, 110) + buf_set_byte(m, 8247, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 8248, 116) + buf_set_byte(m, 8249, 105) + buf_set_byte(m, 8250, 118) + buf_set_byte(m, 8251, 101) + buf_set_byte(m, 8252, 95) + buf_set_byte(m, 8253, 114) + buf_set_byte(m, 8254, 97) + buf_set_byte(m, 8255, 115)) & 0 in
  let _z3 = (buf_set_byte(m, 8256, 116) + buf_set_byte(m, 8257, 101) + buf_set_byte(m, 8258, 114) + buf_set_byte(m, 8259, 95) + buf_set_byte(m, 8260, 105) + buf_set_byte(m, 8261, 109) + buf_set_byte(m, 8262, 97) + buf_set_byte(m, 8263, 103)) & 0 in
  let _z4 = (buf_set_byte(m, 8264, 101) + buf_set_byte(m, 8265, 61) + buf_set_byte(m, 8266, 56) + buf_set_byte(m, 8267, 47) + buf_set_byte(m, 8268, 56) + buf_set_byte(m, 8269, 10) + buf_set_byte(m, 8270, 0)) & 0 in
  m + 8232 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn str_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8272, 97) + buf_set_byte(m, 8273, 120) + buf_set_byte(m, 8274, 105) + buf_set_byte(m, 8275, 115) + buf_set_byte(m, 8276, 95) + buf_set_byte(m, 8277, 113) + buf_set_byte(m, 8278, 49) + buf_set_byte(m, 8279, 54)) & 0 in
  let _z1 = (buf_set_byte(m, 8280, 0)) & 0 in
  m + 8272 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8288, 69) + buf_set_byte(m, 8289, 82) + buf_set_byte(m, 8290, 82) + buf_set_byte(m, 8291, 61) + buf_set_byte(m, 8292, 98) + buf_set_byte(m, 8293, 97) + buf_set_byte(m, 8294, 100) + buf_set_byte(m, 8295, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 8296, 97) + buf_set_byte(m, 8297, 114) + buf_set_byte(m, 8298, 103) + buf_set_byte(m, 8299, 115) + buf_set_byte(m, 8300, 10) + buf_set_byte(m, 8301, 0)) & 0 in
  m + 8288 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8304, 80) + buf_set_byte(m, 8305, 65) + buf_set_byte(m, 8306, 83) + buf_set_byte(m, 8307, 83) + buf_set_byte(m, 8308, 32) + buf_set_byte(m, 8309, 105) + buf_set_byte(m, 8310, 100) + buf_set_byte(m, 8311, 120)) & 0 in
  let _z1 = (buf_set_byte(m, 8312, 61) + buf_set_byte(m, 8313, 0)) & 0 in
  m + 8304 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8320, 32) + buf_set_byte(m, 8321, 102) + buf_set_byte(m, 8322, 114) + buf_set_byte(m, 8323, 97) + buf_set_byte(m, 8324, 99) + buf_set_byte(m, 8325, 61) + buf_set_byte(m, 8326, 0)) & 0 in
  m + 8320 + ((_z0) & 0);

effect(mmap)
fn str_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8328, 10) + buf_set_byte(m, 8329, 0)) & 0 in
  m + 8328 + ((_z0) & 0);

effect(mmap)
fn str_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8336, 111) + buf_set_byte(m, 8337, 114) + buf_set_byte(m, 8338, 105) + buf_set_byte(m, 8339, 101) + buf_set_byte(m, 8340, 110) + buf_set_byte(m, 8341, 116) + buf_set_byte(m, 8342, 0)) & 0 in
  m + 8336 + ((_z0) & 0);

effect(mmap)
fn str_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8344, 80) + buf_set_byte(m, 8345, 65) + buf_set_byte(m, 8346, 83) + buf_set_byte(m, 8347, 83) + buf_set_byte(m, 8348, 32) + buf_set_byte(m, 8349, 115) + buf_set_byte(m, 8350, 120) + buf_set_byte(m, 8351, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 8352, 0)) & 0 in
  m + 8344 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8360, 32) + buf_set_byte(m, 8361, 115) + buf_set_byte(m, 8362, 121) + buf_set_byte(m, 8363, 61) + buf_set_byte(m, 8364, 0)) & 0 in
  m + 8360 + ((_z0) & 0);

effect(mmap)
fn str_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8368, 110) + buf_set_byte(m, 8369, 101) + buf_set_byte(m, 8370, 97) + buf_set_byte(m, 8371, 114) + buf_set_byte(m, 8372, 101) + buf_set_byte(m, 8373, 115) + buf_set_byte(m, 8374, 116) + buf_set_byte(m, 8375, 0)) & 0 in
  m + 8368 + ((_z0) & 0);

effect(mmap)
fn str_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8376, 98) + buf_set_byte(m, 8377, 105) + buf_set_byte(m, 8378, 108) + buf_set_byte(m, 8379, 105) + buf_set_byte(m, 8380, 110) + buf_set_byte(m, 8381, 101) + buf_set_byte(m, 8382, 97) + buf_set_byte(m, 8383, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 8384, 0)) & 0 in
  m + 8376 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8392, 80) + buf_set_byte(m, 8393, 65) + buf_set_byte(m, 8394, 83) + buf_set_byte(m, 8395, 83) + buf_set_byte(m, 8396, 32) + buf_set_byte(m, 8397, 99) + buf_set_byte(m, 8398, 61) + buf_set_byte(m, 8399, 48)) & 0 in
  let _z1 = (buf_set_byte(m, 8400, 32) + buf_set_byte(m, 8401, 97) + buf_set_byte(m, 8402, 61) + buf_set_byte(m, 8403, 48) + buf_set_byte(m, 8404, 10) + buf_set_byte(m, 8405, 0)) & 0 in
  m + 8392 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8408, 80) + buf_set_byte(m, 8409, 65) + buf_set_byte(m, 8410, 83) + buf_set_byte(m, 8411, 83) + buf_set_byte(m, 8412, 32) + buf_set_byte(m, 8413, 99) + buf_set_byte(m, 8414, 61) + buf_set_byte(m, 8415, 0)) & 0 in
  m + 8408 + ((_z0) & 0);

effect(mmap)
fn str_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8416, 32) + buf_set_byte(m, 8417, 97) + buf_set_byte(m, 8418, 61) + buf_set_byte(m, 8419, 0)) & 0 in
  m + 8416 + ((_z0) & 0);

effect(mmap)
fn str_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8424, 99) + buf_set_byte(m, 8425, 111) + buf_set_byte(m, 8426, 109) + buf_set_byte(m, 8427, 112) + buf_set_byte(m, 8428, 111) + buf_set_byte(m, 8429, 115) + buf_set_byte(m, 8430, 105) + buf_set_byte(m, 8431, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 8432, 101) + buf_set_byte(m, 8433, 0)) & 0 in
  m + 8424 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8440, 69) + buf_set_byte(m, 8441, 82) + buf_set_byte(m, 8442, 82) + buf_set_byte(m, 8443, 61) + buf_set_byte(m, 8444, 117) + buf_set_byte(m, 8445, 110) + buf_set_byte(m, 8446, 107) + buf_set_byte(m, 8447, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 8448, 111) + buf_set_byte(m, 8449, 119) + buf_set_byte(m, 8450, 110) + buf_set_byte(m, 8451, 95) + buf_set_byte(m, 8452, 99) + buf_set_byte(m, 8453, 109) + buf_set_byte(m, 8454, 100) + buf_set_byte(m, 8455, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 8456, 0)) & 0 in
  m + 8440 + ((_z0 + _z1 + _z2) & 0);


fn round_div_u64(num:int, den:int) -> int = u_div_pos(2 * num + den, 2 * den);

effect(mmap)
fn eval_axis_q16(x:int, src:int, dst:int, idx_p:int, frac_p:int) -> int =
  (src < 1 || dst < 1 || x < 0 || x >= dst) ? 0 :
  let n = (2 * x + 1) * src - dst in
  let d = 2 * dst in
  n <= 0 ? (let _ = wr64le(idx_p, 0, 0) + wr64le(frac_p, 0, 0) in 1 + (_ & 0)) :
  n >= (src - 1) * d ? (let _ = wr64le(idx_p, 0, src - 1) + wr64le(frac_p, 0, 0) in 1 + (_ & 0)) :
  (let _ = wr64le(idx_p, 0, n / d) + wr64le(frac_p, 0, u_div_pos((n % d) * 65536, d)) in 1 + (_ & 0));

effect(mmap)
fn eval_orient(w:int, h:int, ori:int, ox:int, oy:int, sx_p:int, sy_p:int) -> int =
  (w < 1 || h < 1 || ori < 1 || ori > 8) ? 0 :
  let ow = ori >= 5 ? h : w in
  let oh = ori >= 5 ? w : h in
  (ox < 0 || ox >= ow || oy < 0 || oy >= oh) ? 0 :
  let sx = ori == 1 ? ox : ori == 2 ? (w - 1 - ox) : ori == 3 ? (w - 1 - ox) : ori == 4 ? ox : ori == 5 ? oy : ori == 6 ? oy : ori == 7 ? (w - 1 - oy) : (w - 1 - oy) in
  let sy = ori == 1 ? oy : ori == 2 ? oy : ori == 3 ? (h - 1 - oy) : ori == 4 ? (h - 1 - oy) : ori == 5 ? ox : ori == 6 ? (h - 1 - ox) : ori == 7 ? (h - 1 - ox) : ox in
  (let _ = wr64le(sx_p, 0, sx) + wr64le(sy_p, 0, sy) in 1 + (_ & 0));

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 128 in
  let o1 = m + 256 in let o2 = m + 264 in let o3 = m + 272 in let o4 = m + 280 in let o5 = m + 288 in
  let o6 = m + 296 in let o7 = m + 304 in let o8 = m + 312 in let o9 = m + 320 in let o10 = m + 328 in
  let rx = m + 384 in let ry = m + 392 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(1, box, str_0(m)) in 2 + (_ & 0)) :
  let cmd = argv_ptr(m, 1) in
  c_streq(box, cmd, str_1(m)) != 0 ?
    (let _ = wr_cstr(1, box, str_2(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, str_3(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) in
     (k == 0 || eval_axis_q16(rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0), rx, ry) == 0) ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     (let _0 = wr_cstr(1, box, str_5(m)) + wr_i64(1, box, tmp, rd64le(rx, 0)) + wr_cstr(1, box, str_6(m)) + wr_u64(1, box, tmp, rd64le(ry, 0)) + wr_cstr(1, box, str_7(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_8(m)) != 0 ?
    (ac != 7 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) & parse_i64_wrap(box, argv_ptr(m, 5), o4) & parse_i64_wrap(box, argv_ptr(m, 6), o5) in
     (k == 0 || eval_orient(rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0), rd64le(o4, 0), rd64le(o5, 0), rx, ry) == 0) ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     (let _0 = wr_cstr(1, box, str_9(m)) + wr_i64(1, box, tmp, rd64le(rx, 0)) + wr_cstr(1, box, str_10(m)) + wr_i64(1, box, tmp, rd64le(ry, 0)) + wr_cstr(1, box, str_7(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_11(m)) != 0 ?
    (ac != 9 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) & parse_i64_wrap(box, argv_ptr(m, 5), o4) & parse_i64_wrap(box, argv_ptr(m, 6), o5) & parse_i64_wrap(box, argv_ptr(m, 7), o6) & parse_i64_wrap(box, argv_ptr(m, 8), o7) in
     k == 0 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let sw = rd64le(o1, 0) in let sh = rd64le(o2, 0) in let tw = rd64le(o3, 0) in let th = rd64le(o4, 0) in
     let ori = rd64le(o5, 0) in let tx = rd64le(o6, 0) in let ty = rd64le(o7, 0) in
     (sw < 1 || sh < 1 || tw < 1 || th < 1 || ori < 1 || ori > 8 || tx < 0 || tx >= tw || ty < 0 || ty >= th) ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let ow = ori >= 5 ? sh : sw in let oh = ori >= 5 ? sw : sh in
     let ox = ((2 * tx + 1) * ow) / (2 * tw) in let oy = ((2 * ty + 1) * oh) / (2 * th) in
     eval_orient(sw, sh, ori, ox, oy, rx, ry) == 0 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     (let _0 = wr_cstr(1, box, str_9(m)) + wr_i64(1, box, tmp, rd64le(rx, 0)) + wr_cstr(1, box, str_10(m)) + wr_i64(1, box, tmp, rd64le(ry, 0)) + wr_cstr(1, box, str_7(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_12(m)) != 0 ?
    (ac != 12 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) & parse_i64_wrap(box, argv_ptr(m, 5), o4) & parse_i64_wrap(box, argv_ptr(m, 6), o5) & parse_i64_wrap(box, argv_ptr(m, 7), o6) & parse_i64_wrap(box, argv_ptr(m, 8), o7) & parse_i64_wrap(box, argv_ptr(m, 9), o8) & parse_i64_wrap(box, argv_ptr(m, 10), o9) & parse_i64_wrap(box, argv_ptr(m, 11), o10) in
     k == 0 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let c0 = rd64le(o1, 0) in let a0 = rd64le(o2, 0) in let c1 = rd64le(o3, 0) in let a1 = rd64le(o4, 0) in
     let c2 = rd64le(o5, 0) in let a2 = rd64le(o6, 0) in let c3 = rd64le(o7, 0) in let a3 = rd64le(o8, 0) in
     let fx = rd64le(o9, 0) in let fy = rd64le(o10, 0) in
     (c0 < 0 || c0 > 255 || c1 < 0 || c1 > 255 || c2 < 0 || c2 > 255 || c3 < 0 || c3 > 255 || a0 < 0 || a0 > 255 || a1 < 0 || a1 > 255 || a2 < 0 || a2 > 255 || a3 < 0 || a3 > 255 || fx < 0 || fx > 65536 || fy < 0 || fy > 65536) ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let w0 = (65536 - fx) * (65536 - fy) in let w1 = fx * (65536 - fy) in
     let w2 = (65536 - fx) * fy in let w3 = fx * fy in
     let alpha = a0 * w0 + a1 * w1 + a2 * w2 + a3 * w3 in
     let a = round_div_u64(alpha, 4294967296) in
     a == 0 ? (let _ = wr_cstr(1, box, str_13(m)) in 0 + (_ & 0)) :
     let col = (c0 * a0) * w0 + (c1 * a1) * w1 + (c2 * a2) * w2 + (c3 * a3) * w3 in
     (let _0 = wr_cstr(1, box, str_14(m)) + wr_u64(1, box, tmp, round_div_u64(col, alpha)) + wr_cstr(1, box, str_15(m)) + wr_u64(1, box, tmp, a) + wr_cstr(1, box, str_7(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_16(m)) != 0 ?
    (ac != 7 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) & parse_i64_wrap(box, argv_ptr(m, 5), o4) & parse_i64_wrap(box, argv_ptr(m, 6), o5) in
     k == 0 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let sc = rd64le(o1, 0) in let sa = rd64le(o2, 0) in let dc = rd64le(o3, 0) in let da = rd64le(o4, 0) in let op = rd64le(o5, 0) in
     (sc < 0 || sc > 255 || sa < 0 || sa > 255 || dc < 0 || dc > 255 || da < 0 || da > 255 || op < 0 || op > 255) ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let cov = sa * op in
     cov == 0 ? (let _0 = wr_cstr(1, box, str_14(m)) + wr_u64(1, box, tmp, dc) + wr_cstr(1, box, str_15(m)) + wr_u64(1, box, tmp, da) + wr_cstr(1, box, str_7(m)) in 0 + (_0 & 0)) :
     let tot = cov * 255 + da * (65025 - cov) in
     let a = round_div_u64(tot, 65025) in
     a == 0 ? (let _ = wr_cstr(1, box, str_13(m)) in 0 + (_ & 0)) :
     let num = sc * cov * 255 + (dc * da) * (65025 - cov) in
     (let _0 = wr_cstr(1, box, str_14(m)) + wr_u64(1, box, tmp, round_div_u64(num, tot)) + wr_cstr(1, box, str_15(m)) + wr_u64(1, box, tmp, a) + wr_cstr(1, box, str_7(m)) in 0 + (_0 & 0))) :
  (let _ = wr_cstr(1, box, str_17(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  sys_exit(main_impl(m + (x & 0)));
