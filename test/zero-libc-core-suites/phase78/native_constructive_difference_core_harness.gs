// Pure-GS zero-libc port of phase78/native_constructive_difference_core_harness.c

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
  let _z0 = (buf_set_byte(m, 8192, 32) + buf_set_byte(m, 8193, 100) + buf_set_byte(m, 8194, 0)) & 0 in
  m + 8192 + ((_z0) & 0);

effect(mmap)
fn str_1(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8200, 61) + buf_set_byte(m, 8201, 0)) & 0 in
  m + 8200 + ((_z0) & 0);

effect(mmap)
fn str_2(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8208, 45) + buf_set_byte(m, 8209, 45) + buf_set_byte(m, 8210, 115) + buf_set_byte(m, 8211, 101) + buf_set_byte(m, 8212, 108) + buf_set_byte(m, 8213, 102) + buf_set_byte(m, 8214, 116) + buf_set_byte(m, 8215, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8216, 115) + buf_set_byte(m, 8217, 116) + buf_set_byte(m, 8218, 0)) & 0 in
  m + 8208 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8224, 83) + buf_set_byte(m, 8225, 69) + buf_set_byte(m, 8226, 76) + buf_set_byte(m, 8227, 70) + buf_set_byte(m, 8228, 84) + buf_set_byte(m, 8229, 69) + buf_set_byte(m, 8230, 83) + buf_set_byte(m, 8231, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 8232, 95) + buf_set_byte(m, 8233, 80) + buf_set_byte(m, 8234, 65) + buf_set_byte(m, 8235, 83) + buf_set_byte(m, 8236, 83) + buf_set_byte(m, 8237, 32) + buf_set_byte(m, 8238, 56) + buf_set_byte(m, 8239, 47)) & 0 in
  let _z2 = (buf_set_byte(m, 8240, 56) + buf_set_byte(m, 8241, 10) + buf_set_byte(m, 8242, 0)) & 0 in
  m + 8224 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8248, 115) + buf_set_byte(m, 8249, 99) + buf_set_byte(m, 8250, 104) + buf_set_byte(m, 8251, 101) + buf_set_byte(m, 8252, 100) + buf_set_byte(m, 8253, 117) + buf_set_byte(m, 8254, 108) + buf_set_byte(m, 8255, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8256, 0)) & 0 in
  m + 8248 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8264, 69) + buf_set_byte(m, 8265, 82) + buf_set_byte(m, 8266, 82) + buf_set_byte(m, 8267, 10) + buf_set_byte(m, 8268, 0)) & 0 in
  m + 8264 + ((_z0) & 0);

effect(mmap)
fn str_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8272, 115) + buf_set_byte(m, 8273, 116) + buf_set_byte(m, 8274, 97) + buf_set_byte(m, 8275, 114) + buf_set_byte(m, 8276, 116) + buf_set_byte(m, 8277, 61) + buf_set_byte(m, 8278, 0)) & 0 in
  m + 8272 + ((_z0) & 0);

effect(mmap)
fn str_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8280, 32) + buf_set_byte(m, 8281, 101) + buf_set_byte(m, 8282, 110) + buf_set_byte(m, 8283, 100) + buf_set_byte(m, 8284, 61) + buf_set_byte(m, 8285, 0)) & 0 in
  m + 8280 + ((_z0) & 0);

effect(mmap)
fn str_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8288, 32) + buf_set_byte(m, 8289, 111) + buf_set_byte(m, 8290, 107) + buf_set_byte(m, 8291, 61) + buf_set_byte(m, 8292, 0)) & 0 in
  m + 8288 + ((_z0) & 0);

effect(mmap)
fn str_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8296, 10) + buf_set_byte(m, 8297, 0)) & 0 in
  m + 8296 + ((_z0) & 0);

effect(mmap)
fn str_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8304, 99) + buf_set_byte(m, 8305, 104) + buf_set_byte(m, 8306, 97) + buf_set_byte(m, 8307, 105) + buf_set_byte(m, 8308, 110) + buf_set_byte(m, 8309, 0)) & 0 in
  m + 8304 + ((_z0) & 0);

effect(mmap)
fn str_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8312, 110) + buf_set_byte(m, 8313, 61) + buf_set_byte(m, 8314, 0)) & 0 in
  m + 8312 + ((_z0) & 0);

effect(mmap)
fn str_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8320, 32) + buf_set_byte(m, 8321, 102) + buf_set_byte(m, 8322, 105) + buf_set_byte(m, 8323, 114) + buf_set_byte(m, 8324, 115) + buf_set_byte(m, 8325, 116) + buf_set_byte(m, 8326, 61) + buf_set_byte(m, 8327, 0)) & 0 in
  m + 8320 + ((_z0) & 0);

effect(mmap)
fn str_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8328, 32) + buf_set_byte(m, 8329, 108) + buf_set_byte(m, 8330, 97) + buf_set_byte(m, 8331, 115) + buf_set_byte(m, 8332, 116) + buf_set_byte(m, 8333, 61) + buf_set_byte(m, 8334, 0)) & 0 in
  m + 8328 + ((_z0) & 0);

effect(mmap)
fn str_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8336, 98) + buf_set_byte(m, 8337, 102) + buf_set_byte(m, 8338, 0)) & 0 in
  m + 8336 + ((_z0) & 0);

effect(mmap)
fn str_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8344, 102) + buf_set_byte(m, 8345, 101) + buf_set_byte(m, 8346, 97) + buf_set_byte(m, 8347, 115) + buf_set_byte(m, 8348, 105) + buf_set_byte(m, 8349, 98) + buf_set_byte(m, 8350, 108) + buf_set_byte(m, 8351, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8352, 61) + buf_set_byte(m, 8353, 48) + buf_set_byte(m, 8354, 10) + buf_set_byte(m, 8355, 0)) & 0 in
  m + 8344 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8360, 102) + buf_set_byte(m, 8361, 101) + buf_set_byte(m, 8362, 97) + buf_set_byte(m, 8363, 115) + buf_set_byte(m, 8364, 105) + buf_set_byte(m, 8365, 98) + buf_set_byte(m, 8366, 108) + buf_set_byte(m, 8367, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8368, 61) + buf_set_byte(m, 8369, 49) + buf_set_byte(m, 8370, 0)) & 0 in
  m + 8360 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8376, 85) + buf_set_byte(m, 8377, 83) + buf_set_byte(m, 8378, 65) + buf_set_byte(m, 8379, 71) + buf_set_byte(m, 8380, 69) + buf_set_byte(m, 8381, 58) + buf_set_byte(m, 8382, 32) + buf_set_byte(m, 8383, 45)) & 0 in
  let _z1 = (buf_set_byte(m, 8384, 45) + buf_set_byte(m, 8385, 115) + buf_set_byte(m, 8386, 101) + buf_set_byte(m, 8387, 108) + buf_set_byte(m, 8388, 102) + buf_set_byte(m, 8389, 116) + buf_set_byte(m, 8390, 101) + buf_set_byte(m, 8391, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 8392, 116) + buf_set_byte(m, 8393, 32) + buf_set_byte(m, 8394, 124) + buf_set_byte(m, 8395, 32) + buf_set_byte(m, 8396, 115) + buf_set_byte(m, 8397, 99) + buf_set_byte(m, 8398, 104) + buf_set_byte(m, 8399, 101)) & 0 in
  let _z3 = (buf_set_byte(m, 8400, 100) + buf_set_byte(m, 8401, 117) + buf_set_byte(m, 8402, 108) + buf_set_byte(m, 8403, 101) + buf_set_byte(m, 8404, 32) + buf_set_byte(m, 8405, 60) + buf_set_byte(m, 8406, 116) + buf_set_byte(m, 8407, 62)) & 0 in
  let _z4 = (buf_set_byte(m, 8408, 32) + buf_set_byte(m, 8409, 124) + buf_set_byte(m, 8410, 32) + buf_set_byte(m, 8411, 99) + buf_set_byte(m, 8412, 104) + buf_set_byte(m, 8413, 97) + buf_set_byte(m, 8414, 105) + buf_set_byte(m, 8415, 110)) & 0 in
  let _z5 = (buf_set_byte(m, 8416, 32) + buf_set_byte(m, 8417, 60) + buf_set_byte(m, 8418, 110) + buf_set_byte(m, 8419, 62) + buf_set_byte(m, 8420, 32) + buf_set_byte(m, 8421, 60) + buf_set_byte(m, 8422, 115) + buf_set_byte(m, 8423, 116)) & 0 in
  let _z6 = (buf_set_byte(m, 8424, 101) + buf_set_byte(m, 8425, 112) + buf_set_byte(m, 8426, 62) + buf_set_byte(m, 8427, 32) + buf_set_byte(m, 8428, 124) + buf_set_byte(m, 8429, 32) + buf_set_byte(m, 8430, 98) + buf_set_byte(m, 8431, 102)) & 0 in
  let _z7 = (buf_set_byte(m, 8432, 32) + buf_set_byte(m, 8433, 60) + buf_set_byte(m, 8434, 110) + buf_set_byte(m, 8435, 62) + buf_set_byte(m, 8436, 32) + buf_set_byte(m, 8437, 60) + buf_set_byte(m, 8438, 109) + buf_set_byte(m, 8439, 62)) & 0 in
  let _z8 = (buf_set_byte(m, 8440, 32) + buf_set_byte(m, 8441, 91) + buf_set_byte(m, 8442, 117) + buf_set_byte(m, 8443, 32) + buf_set_byte(m, 8444, 118) + buf_set_byte(m, 8445, 32) + buf_set_byte(m, 8446, 119) + buf_set_byte(m, 8447, 93)) & 0 in
  let _z9 = (buf_set_byte(m, 8448, 46) + buf_set_byte(m, 8449, 46) + buf_set_byte(m, 8450, 46) + buf_set_byte(m, 8451, 10) + buf_set_byte(m, 8452, 0)) & 0 in
  m + 8376 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8 + _z9) & 0);


effect(mmap)
fn bf_init_step(ctx:int, i:int) -> int =
  let dist = rd64le(ctx, 24) in
  let has_p = rd64le(ctx, 32) in
  let prior = rd64le(ctx, 40) in
  let v = has_p != 0 ? rd64le(prior, i * 8) : 0 in
  let _ = wr64le(dist, i * 8, v) in
  ctx + (_ & 0);

effect(mmap)
fn bf_edge_step(ctx:int, j:int) -> int =
  let edges = rd64le(ctx, 16) in
  let dist = rd64le(ctx, 24) in
  let u = rd64le(edges, j * 24) in
  let v = rd64le(edges, j * 24 + 8) in
  let w = rd64le(edges, j * 24 + 16) in
  let cand = rd64le(dist, u * 8) + w in
  let dv = rd64le(dist, v * 8) in
  cand < dv ? (let _ = wr64le(dist, v * 8, cand) + wr64le(ctx, 48, 1) in ctx + (_ & 0)) : ctx;

effect(mmap)
fn bf_pass_step(ctx:int, p:int) -> int =
  let stopped = rd64le(ctx, 56) in
  stopped != 0 ? ctx :
  let m = rd64le(ctx, 8) in
  let _0 = wr64le(ctx, 48, 0) in
  let _1 = iterate(bf_edge_step, m, ctx + (_0 & 0)) in
  rd64le(ctx + (_1 & 0), 48) == 0 ? (let _2 = wr64le(ctx + (_1 & 0), 56, 1) in ctx + (_2 & 0)) : ctx;

effect(mmap)
fn bf_chk_step(ctx:int, j:int) -> int =
  let edges = rd64le(ctx, 16) in
  let dist = rd64le(ctx, 24) in
  let u = rd64le(edges, j * 24) in
  let v = rd64le(edges, j * 24 + 8) in
  let w = rd64le(edges, j * 24 + 16) in
  rd64le(dist, u * 8) + w < rd64le(dist, v * 8) ? (let _ = wr64le(ctx, 64, 1) in ctx + (_ & 0)) : ctx;

effect(mmap)
fn bf_norm_step(ctx:int, i:int) -> int =
  let dist = rd64le(ctx, 24) in
  let out = rd64le(ctx, 72) in
  let anc = rd64le(ctx, 80) in
  let _ = wr64le(out, i * 8, rd64le(dist, i * 8) - anc) in
  ctx + (_ & 0);

effect(mmap)
fn bellman_ford(ctx:int, n:int, has_p:int, prior:int, em:int, edges:int, dist:int, out:int) -> int =
  let _0 = wr64le(ctx, 0, n) + wr64le(ctx, 8, em) + wr64le(ctx, 16, edges) + wr64le(ctx, 24, dist) + wr64le(ctx, 32, has_p) + wr64le(ctx, 40, prior) + wr64le(ctx, 48, 0) + wr64le(ctx, 56, 0) + wr64le(ctx, 64, 0) + wr64le(ctx, 72, out) in
  let _1 = iterate(bf_init_step, n, ctx + (_0 & 0)) in
  let _2 = wr64le(dist, n * 8, 0) in
  let _3 = iterate(bf_pass_step, n, ctx + ((_1 + _2) & 0)) in
  let _4 = iterate(bf_chk_step, em, ctx + (_3 & 0)) in
  rd64le(ctx + (_4 & 0), 64) != 0 ? 0 :
  (let _5 = wr64le(ctx + (_4 & 0), 80, rd64le(dist, n * 8)) in
   let _6 = iterate(bf_norm_step, n, ctx + (_5 & 0)) in
   1 + (_6 & 0));

effect(mmap)
fn chain_edge_step(ctx:int, i:int) -> int =
  let edges = rd64le(ctx, 0) in
  let step = rd64le(ctx, 8) in
  let _ = wr64le(edges, i * 24, i) + wr64le(edges, i * 24 + 8, i + 1) + wr64le(edges, i * 24 + 16, 0 - step) in
  ctx + (_ & 0);

effect(mmap)
fn bf_parse_step(ctx:int, j:int) -> int =
  rd64le(ctx, 32) != 0 ? ctx :
  let m = rd64le(ctx, 0) in
  let box = rd64le(ctx, 8) in
  let edges = rd64le(ctx, 16) in
  let n = rd64le(ctx, 24) in
  let o1 = m + 256 in
  let o2 = m + 264 in
  let o3 = m + 272 in
  let k = parse_i64(box, argv_ptr(m, 4 + j * 3), o1) & parse_i64(box, argv_ptr(m, 5 + j * 3), o2) & parse_i64(box, argv_ptr(m, 6 + j * 3), o3) in
  let u = rd64le(o1, 0) in
  let v = rd64le(o2, 0) in
  let w = rd64le(o3, 0) in
  (k == 0 || u < 0 || u > n || v < 0 || v > n) ? (let _ = wr64le(ctx, 32, 1) in ctx + (_ & 0)) :
  (let _ = wr64le(edges, j * 24, u) + wr64le(edges, j * 24 + 8, v) + wr64le(edges, j * 24 + 16, w) in ctx + (_ & 0));

effect(mmap, write)
fn bf_print_step(ctx:int, i:int) -> int =
  let m = rd64le(ctx, 0) in
  let box = rd64le(ctx, 8) in
  let tmp = rd64le(ctx, 16) in
  let out = rd64le(ctx, 24) in
  let _0 = wr_cstr(1, box, str_0(m)) + wr_i64(1, box, tmp, i) + wr_cstr(1, box, str_1(m)) + wr_i64(1, box, tmp, rd64le(out, i * 8)) in
  ctx + (_0 & 0);

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 128 in
  let o1 = m + 256 in
  let o2 = m + 264 in
  let ctx = m + 512 in
  let prior = m + 1024 in
  let edges = m + 2048 in
  let dist = m + 5632 in
  let out = m + 6784 in
  let ac = count_argc(box) in
  (ac >= 2 && c_streq(box, argv_ptr(m, 1), str_2(m)) != 0) ?
    (let _ = wr_cstr(1, box, str_3(m)) in 0 + (_ & 0)) :
  (ac == 3 && c_streq(box, argv_ptr(m, 1), str_4(m)) != 0) ?
    (parse_i64(box, argv_ptr(m, 2), o1) == 0 ? (let _ = wr_cstr(1, box, str_5(m)) in 2 + (_ & 0)) :
     let t = rd64le(o1, 0) in
     let _0 = wr64le(edges, 0, 0) + wr64le(edges, 8, 2) + wr64le(edges, 16, 0 - t) in
     let _1 = wr64le(edges, 24, 1) + wr64le(edges, 32, 0) + wr64le(edges, 40, -5) in
     let _2 = wr64le(edges, 48, 2) + wr64le(edges, 56, 1) + wr64le(edges, 64, t + 10) in
     let _3 = wr64le(prior, 0, t) + wr64le(prior, 8, t + 5) in
     let ok = bellman_ford(ctx + ((_0 + _1 + _2 + _3) & 0), 2, 1, prior, 3, edges, dist, out) in
     let _4 = wr_cstr(1, box, str_6(m)) + wr_i64(1, box, tmp, rd64le(out, 0)) + wr_cstr(1, box, str_7(m)) + wr_i64(1, box, tmp, rd64le(out, 8)) + wr_cstr(1, box, str_8(m)) + wr_i64(1, box, tmp, ok) + wr_cstr(1, box, str_9(m)) in
     (ok != 0 ? 0 : 2) + (_4 & 0)) :
  (ac == 4 && c_streq(box, argv_ptr(m, 1), str_10(m)) != 0) ?
    (let k = parse_i64(box, argv_ptr(m, 2), o1) & parse_i64(box, argv_ptr(m, 3), o2) in
     let n = rd64le(o1, 0) in
     let step = rd64le(o2, 0) in
     (k == 0 || n < 1 || n > 128) ? (let _ = wr_cstr(1, box, str_5(m)) in 2 + (_ & 0)) :
     let _0 = wr64le(ctx, 0, edges) + wr64le(ctx, 8, step) in
     let _1 = iterate(chain_edge_step, n - 1, ctx + (_0 & 0)) in
     let ok = bellman_ford(ctx + (_1 & 0), n, 0, prior, n - 1, edges, dist, out) in
     let _2 = wr_cstr(1, box, str_11(m)) + wr_i64(1, box, tmp, n) + wr_cstr(1, box, str_12(m)) + wr_i64(1, box, tmp, rd64le(out, 0)) + wr_cstr(1, box, str_13(m)) + wr_i64(1, box, tmp, rd64le(out, (n - 1) * 8)) + wr_cstr(1, box, str_8(m)) + wr_i64(1, box, tmp, ok) + wr_cstr(1, box, str_9(m)) in
     (ok != 0 ? 0 : 2) + (_2 & 0)) :
  (ac >= 4 && c_streq(box, argv_ptr(m, 1), str_14(m)) != 0) ?
    (let k = parse_i64(box, argv_ptr(m, 2), o1) & parse_i64(box, argv_ptr(m, 3), o2) in
     let n = rd64le(o1, 0) in
     let em = rd64le(o2, 0) in
     (k == 0 || n < 1 || n > 16 || em < 0 || em > 64 || ac != 4 + em * 3) ? (let _ = wr_cstr(1, box, str_5(m)) in 2 + (_ & 0)) :
     let pctx = m + 400 in
     let _0 = wr64le(pctx, 0, m) + wr64le(pctx, 8, box) + wr64le(pctx, 16, edges) + wr64le(pctx, 24, n) + wr64le(pctx, 32, 0) in
     let _1 = iterate(bf_parse_step, em, pctx + (_0 & 0)) in
     rd64le(pctx + (_1 & 0), 32) != 0 ? (let _ = wr_cstr(1, box, str_5(m)) in 2 + (_ & 0)) :
     let ok = bellman_ford(ctx, n, 0, prior, em, edges, dist, out) in
     ok == 0 ? (let _ = wr_cstr(1, box, str_15(m)) in 2 + (_ & 0)) :
     (let _2 = wr_cstr(1, box, str_16(m)) in
      let _3 = wr64le(pctx, 0, m) + wr64le(pctx, 8, box) + wr64le(pctx, 16, tmp) + wr64le(pctx, 24, out) in
      let _4 = iterate(bf_print_step, n, pctx + ((_2 + _3) & 0)) in
      let _5 = wr_cstr(1, box, str_9(m)) in
      0 + ((_4 + _5) & 0))) :
  (let _ = wr_cstr(1, box, str_17(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  sys_exit(main_impl(m + (x & 0)));
