// Pure-GS zero-libc port of phase71/native_binary_store_core_harness.c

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
  let _z2 = (buf_set_byte(m, 8248, 116) + buf_set_byte(m, 8249, 105) + buf_set_byte(m, 8250, 118) + buf_set_byte(m, 8251, 101) + buf_set_byte(m, 8252, 95) + buf_set_byte(m, 8253, 98) + buf_set_byte(m, 8254, 105) + buf_set_byte(m, 8255, 110)) & 0 in
  let _z3 = (buf_set_byte(m, 8256, 97) + buf_set_byte(m, 8257, 114) + buf_set_byte(m, 8258, 121) + buf_set_byte(m, 8259, 95) + buf_set_byte(m, 8260, 115) + buf_set_byte(m, 8261, 116) + buf_set_byte(m, 8262, 111) + buf_set_byte(m, 8263, 114)) & 0 in
  let _z4 = (buf_set_byte(m, 8264, 101) + buf_set_byte(m, 8265, 61) + buf_set_byte(m, 8266, 56) + buf_set_byte(m, 8267, 47) + buf_set_byte(m, 8268, 56) + buf_set_byte(m, 8269, 10) + buf_set_byte(m, 8270, 0)) & 0 in
  m + 8232 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn str_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8272, 114) + buf_set_byte(m, 8273, 97) + buf_set_byte(m, 8274, 110) + buf_set_byte(m, 8275, 103) + buf_set_byte(m, 8276, 101) + buf_set_byte(m, 8277, 0)) & 0 in
  m + 8272 + ((_z0) & 0);

effect(mmap)
fn str_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8280, 69) + buf_set_byte(m, 8281, 82) + buf_set_byte(m, 8282, 82) + buf_set_byte(m, 8283, 61) + buf_set_byte(m, 8284, 98) + buf_set_byte(m, 8285, 97) + buf_set_byte(m, 8286, 100) + buf_set_byte(m, 8287, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 8288, 97) + buf_set_byte(m, 8289, 114) + buf_set_byte(m, 8290, 103) + buf_set_byte(m, 8291, 115) + buf_set_byte(m, 8292, 10) + buf_set_byte(m, 8293, 0)) & 0 in
  m + 8280 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8296, 80) + buf_set_byte(m, 8297, 65) + buf_set_byte(m, 8298, 83) + buf_set_byte(m, 8299, 83) + buf_set_byte(m, 8300, 32) + buf_set_byte(m, 8301, 115) + buf_set_byte(m, 8302, 116) + buf_set_byte(m, 8303, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8304, 114) + buf_set_byte(m, 8305, 116) + buf_set_byte(m, 8306, 61) + buf_set_byte(m, 8307, 48) + buf_set_byte(m, 8308, 32) + buf_set_byte(m, 8309, 108) + buf_set_byte(m, 8310, 101) + buf_set_byte(m, 8311, 110)) & 0 in
  let _z2 = (buf_set_byte(m, 8312, 103) + buf_set_byte(m, 8313, 116) + buf_set_byte(m, 8314, 104) + buf_set_byte(m, 8315, 61) + buf_set_byte(m, 8316, 0)) & 0 in
  m + 8296 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8320, 32) + buf_set_byte(m, 8321, 112) + buf_set_byte(m, 8322, 97) + buf_set_byte(m, 8323, 114) + buf_set_byte(m, 8324, 116) + buf_set_byte(m, 8325, 105) + buf_set_byte(m, 8326, 97) + buf_set_byte(m, 8327, 108)) & 0 in
  let _z1 = (buf_set_byte(m, 8328, 61) + buf_set_byte(m, 8329, 48) + buf_set_byte(m, 8330, 10) + buf_set_byte(m, 8331, 0)) & 0 in
  m + 8320 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8336, 69) + buf_set_byte(m, 8337, 82) + buf_set_byte(m, 8338, 82) + buf_set_byte(m, 8339, 61) + buf_set_byte(m, 8340, 114) + buf_set_byte(m, 8341, 97) + buf_set_byte(m, 8342, 110) + buf_set_byte(m, 8343, 103)) & 0 in
  let _z1 = (buf_set_byte(m, 8344, 101) + buf_set_byte(m, 8345, 95) + buf_set_byte(m, 8346, 110) + buf_set_byte(m, 8347, 111) + buf_set_byte(m, 8348, 116) + buf_set_byte(m, 8349, 95) + buf_set_byte(m, 8350, 115) + buf_set_byte(m, 8351, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 8352, 116) + buf_set_byte(m, 8353, 105) + buf_set_byte(m, 8354, 115) + buf_set_byte(m, 8355, 102) + buf_set_byte(m, 8356, 105) + buf_set_byte(m, 8357, 97) + buf_set_byte(m, 8358, 98) + buf_set_byte(m, 8359, 108)) & 0 in
  let _z3 = (buf_set_byte(m, 8360, 101) + buf_set_byte(m, 8361, 10) + buf_set_byte(m, 8362, 0)) & 0 in
  m + 8336 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn str_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8368, 80) + buf_set_byte(m, 8369, 65) + buf_set_byte(m, 8370, 83) + buf_set_byte(m, 8371, 83) + buf_set_byte(m, 8372, 32) + buf_set_byte(m, 8373, 115) + buf_set_byte(m, 8374, 116) + buf_set_byte(m, 8375, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8376, 114) + buf_set_byte(m, 8377, 116) + buf_set_byte(m, 8378, 61) + buf_set_byte(m, 8379, 0)) & 0 in
  m + 8368 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8384, 32) + buf_set_byte(m, 8385, 108) + buf_set_byte(m, 8386, 101) + buf_set_byte(m, 8387, 110) + buf_set_byte(m, 8388, 103) + buf_set_byte(m, 8389, 116) + buf_set_byte(m, 8390, 104) + buf_set_byte(m, 8391, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 8392, 0)) & 0 in
  m + 8384 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8400, 32) + buf_set_byte(m, 8401, 112) + buf_set_byte(m, 8402, 97) + buf_set_byte(m, 8403, 114) + buf_set_byte(m, 8404, 116) + buf_set_byte(m, 8405, 105) + buf_set_byte(m, 8406, 97) + buf_set_byte(m, 8407, 108)) & 0 in
  let _z1 = (buf_set_byte(m, 8408, 61) + buf_set_byte(m, 8409, 49) + buf_set_byte(m, 8410, 10) + buf_set_byte(m, 8411, 0)) & 0 in
  m + 8400 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8416, 112) + buf_set_byte(m, 8417, 117) + buf_set_byte(m, 8418, 116) + buf_set_byte(m, 8419, 95) + buf_set_byte(m, 8420, 99) + buf_set_byte(m, 8421, 104) + buf_set_byte(m, 8422, 101) + buf_set_byte(m, 8423, 99)) & 0 in
  let _z1 = (buf_set_byte(m, 8424, 107) + buf_set_byte(m, 8425, 0)) & 0 in
  m + 8416 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8432, 69) + buf_set_byte(m, 8433, 82) + buf_set_byte(m, 8434, 82) + buf_set_byte(m, 8435, 61) + buf_set_byte(m, 8436, 99) + buf_set_byte(m, 8437, 97) + buf_set_byte(m, 8438, 112) + buf_set_byte(m, 8439, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8440, 99) + buf_set_byte(m, 8441, 105) + buf_set_byte(m, 8442, 116) + buf_set_byte(m, 8443, 121) + buf_set_byte(m, 8444, 10) + buf_set_byte(m, 8445, 0)) & 0 in
  m + 8432 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8448, 69) + buf_set_byte(m, 8449, 82) + buf_set_byte(m, 8450, 82) + buf_set_byte(m, 8451, 61) + buf_set_byte(m, 8452, 99) + buf_set_byte(m, 8453, 104) + buf_set_byte(m, 8454, 101) + buf_set_byte(m, 8455, 99)) & 0 in
  let _z1 = (buf_set_byte(m, 8456, 107) + buf_set_byte(m, 8457, 115) + buf_set_byte(m, 8458, 117) + buf_set_byte(m, 8459, 109) + buf_set_byte(m, 8460, 95) + buf_set_byte(m, 8461, 109) + buf_set_byte(m, 8462, 105) + buf_set_byte(m, 8463, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 8464, 109) + buf_set_byte(m, 8465, 97) + buf_set_byte(m, 8466, 116) + buf_set_byte(m, 8467, 99) + buf_set_byte(m, 8468, 104) + buf_set_byte(m, 8469, 10) + buf_set_byte(m, 8470, 0)) & 0 in
  m + 8448 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8472, 69) + buf_set_byte(m, 8473, 82) + buf_set_byte(m, 8474, 82) + buf_set_byte(m, 8475, 61) + buf_set_byte(m, 8476, 115) + buf_set_byte(m, 8477, 105) + buf_set_byte(m, 8478, 122) + buf_set_byte(m, 8479, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8480, 95) + buf_set_byte(m, 8481, 109) + buf_set_byte(m, 8482, 105) + buf_set_byte(m, 8483, 115) + buf_set_byte(m, 8484, 109) + buf_set_byte(m, 8485, 97) + buf_set_byte(m, 8486, 116) + buf_set_byte(m, 8487, 99)) & 0 in
  let _z2 = (buf_set_byte(m, 8488, 104) + buf_set_byte(m, 8489, 10) + buf_set_byte(m, 8490, 0)) & 0 in
  m + 8472 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8496, 80) + buf_set_byte(m, 8497, 65) + buf_set_byte(m, 8498, 83) + buf_set_byte(m, 8499, 83) + buf_set_byte(m, 8500, 32) + buf_set_byte(m, 8501, 115) + buf_set_byte(m, 8502, 116) + buf_set_byte(m, 8503, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8504, 116) + buf_set_byte(m, 8505, 117) + buf_set_byte(m, 8506, 115) + buf_set_byte(m, 8507, 61) + buf_set_byte(m, 8508, 97) + buf_set_byte(m, 8509, 99) + buf_set_byte(m, 8510, 99) + buf_set_byte(m, 8511, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 8512, 112) + buf_set_byte(m, 8513, 116) + buf_set_byte(m, 8514, 101) + buf_set_byte(m, 8515, 100) + buf_set_byte(m, 8516, 10) + buf_set_byte(m, 8517, 0)) & 0 in
  m + 8496 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8520, 101) + buf_set_byte(m, 8521, 110) + buf_set_byte(m, 8522, 99) + buf_set_byte(m, 8523, 95) + buf_set_byte(m, 8524, 108) + buf_set_byte(m, 8525, 97) + buf_set_byte(m, 8526, 121) + buf_set_byte(m, 8527, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 8528, 117) + buf_set_byte(m, 8529, 116) + buf_set_byte(m, 8530, 0)) & 0 in
  m + 8520 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8536, 80) + buf_set_byte(m, 8537, 65) + buf_set_byte(m, 8538, 83) + buf_set_byte(m, 8539, 83) + buf_set_byte(m, 8540, 32) + buf_set_byte(m, 8541, 98) + buf_set_byte(m, 8542, 108) + buf_set_byte(m, 8543, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 8544, 99) + buf_set_byte(m, 8545, 107) + buf_set_byte(m, 8546, 115) + buf_set_byte(m, 8547, 61) + buf_set_byte(m, 8548, 0)) & 0 in
  m + 8536 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8552, 32) + buf_set_byte(m, 8553, 101) + buf_set_byte(m, 8554, 110) + buf_set_byte(m, 8555, 99) + buf_set_byte(m, 8556, 111) + buf_set_byte(m, 8557, 100) + buf_set_byte(m, 8558, 101) + buf_set_byte(m, 8559, 100)) & 0 in
  let _z1 = (buf_set_byte(m, 8560, 61) + buf_set_byte(m, 8561, 0)) & 0 in
  m + 8552 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8568, 10) + buf_set_byte(m, 8569, 0)) & 0 in
  m + 8568 + ((_z0) & 0);

effect(mmap)
fn str_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8576, 98) + buf_set_byte(m, 8577, 108) + buf_set_byte(m, 8578, 111) + buf_set_byte(m, 8579, 99) + buf_set_byte(m, 8580, 107) + buf_set_byte(m, 8581, 95) + buf_set_byte(m, 8582, 115) + buf_set_byte(m, 8583, 112)) & 0 in
  let _z1 = (buf_set_byte(m, 8584, 97) + buf_set_byte(m, 8585, 110) + buf_set_byte(m, 8586, 0)) & 0 in
  m + 8576 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8592, 80) + buf_set_byte(m, 8593, 65) + buf_set_byte(m, 8594, 83) + buf_set_byte(m, 8595, 83) + buf_set_byte(m, 8596, 32) + buf_set_byte(m, 8597, 102) + buf_set_byte(m, 8598, 105) + buf_set_byte(m, 8599, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 8600, 115) + buf_set_byte(m, 8601, 116) + buf_set_byte(m, 8602, 61) + buf_set_byte(m, 8603, 0)) & 0 in
  m + 8592 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8608, 32) + buf_set_byte(m, 8609, 108) + buf_set_byte(m, 8610, 97) + buf_set_byte(m, 8611, 115) + buf_set_byte(m, 8612, 116) + buf_set_byte(m, 8613, 61) + buf_set_byte(m, 8614, 0)) & 0 in
  m + 8608 + ((_z0) & 0);

effect(mmap)
fn str_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8616, 97) + buf_set_byte(m, 8617, 117) + buf_set_byte(m, 8618, 116) + buf_set_byte(m, 8619, 104) + buf_set_byte(m, 8620, 95) + buf_set_byte(m, 8621, 99) + buf_set_byte(m, 8622, 104) + buf_set_byte(m, 8623, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8624, 99) + buf_set_byte(m, 8625, 107) + buf_set_byte(m, 8626, 0)) & 0 in
  m + 8616 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_24(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8632, 69) + buf_set_byte(m, 8633, 82) + buf_set_byte(m, 8634, 82) + buf_set_byte(m, 8635, 61) + buf_set_byte(m, 8636, 112) + buf_set_byte(m, 8637, 114) + buf_set_byte(m, 8638, 111) + buf_set_byte(m, 8639, 102)) & 0 in
  let _z1 = (buf_set_byte(m, 8640, 105) + buf_set_byte(m, 8641, 108) + buf_set_byte(m, 8642, 101) + buf_set_byte(m, 8643, 95) + buf_set_byte(m, 8644, 109) + buf_set_byte(m, 8645, 105) + buf_set_byte(m, 8646, 115) + buf_set_byte(m, 8647, 109)) & 0 in
  let _z2 = (buf_set_byte(m, 8648, 97) + buf_set_byte(m, 8649, 116) + buf_set_byte(m, 8650, 99) + buf_set_byte(m, 8651, 104) + buf_set_byte(m, 8652, 10) + buf_set_byte(m, 8653, 0)) & 0 in
  m + 8632 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_25(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8656, 69) + buf_set_byte(m, 8657, 82) + buf_set_byte(m, 8658, 82) + buf_set_byte(m, 8659, 61) + buf_set_byte(m, 8660, 104) + buf_set_byte(m, 8661, 101) + buf_set_byte(m, 8662, 97) + buf_set_byte(m, 8663, 100)) & 0 in
  let _z1 = (buf_set_byte(m, 8664, 101) + buf_set_byte(m, 8665, 114) + buf_set_byte(m, 8666, 95) + buf_set_byte(m, 8667, 97) + buf_set_byte(m, 8668, 117) + buf_set_byte(m, 8669, 116) + buf_set_byte(m, 8670, 104) + buf_set_byte(m, 8671, 95)) & 0 in
  let _z2 = (buf_set_byte(m, 8672, 102) + buf_set_byte(m, 8673, 97) + buf_set_byte(m, 8674, 105) + buf_set_byte(m, 8675, 108) + buf_set_byte(m, 8676, 101) + buf_set_byte(m, 8677, 100) + buf_set_byte(m, 8678, 10) + buf_set_byte(m, 8679, 0)) & 0 in
  m + 8656 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_26(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8680, 69) + buf_set_byte(m, 8681, 82) + buf_set_byte(m, 8682, 82) + buf_set_byte(m, 8683, 61) + buf_set_byte(m, 8684, 98) + buf_set_byte(m, 8685, 108) + buf_set_byte(m, 8686, 111) + buf_set_byte(m, 8687, 99)) & 0 in
  let _z1 = (buf_set_byte(m, 8688, 107) + buf_set_byte(m, 8689, 95) + buf_set_byte(m, 8690, 97) + buf_set_byte(m, 8691, 117) + buf_set_byte(m, 8692, 116) + buf_set_byte(m, 8693, 104) + buf_set_byte(m, 8694, 95) + buf_set_byte(m, 8695, 102)) & 0 in
  let _z2 = (buf_set_byte(m, 8696, 97) + buf_set_byte(m, 8697, 105) + buf_set_byte(m, 8698, 108) + buf_set_byte(m, 8699, 101) + buf_set_byte(m, 8700, 100) + buf_set_byte(m, 8701, 10) + buf_set_byte(m, 8702, 0)) & 0 in
  m + 8680 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_27(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8704, 80) + buf_set_byte(m, 8705, 65) + buf_set_byte(m, 8706, 83) + buf_set_byte(m, 8707, 83) + buf_set_byte(m, 8708, 32) + buf_set_byte(m, 8709, 115) + buf_set_byte(m, 8710, 116) + buf_set_byte(m, 8711, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8712, 116) + buf_set_byte(m, 8713, 117) + buf_set_byte(m, 8714, 115) + buf_set_byte(m, 8715, 61) + buf_set_byte(m, 8716, 118) + buf_set_byte(m, 8717, 101) + buf_set_byte(m, 8718, 114) + buf_set_byte(m, 8719, 105)) & 0 in
  let _z2 = (buf_set_byte(m, 8720, 102) + buf_set_byte(m, 8721, 105) + buf_set_byte(m, 8722, 101) + buf_set_byte(m, 8723, 100) + buf_set_byte(m, 8724, 10) + buf_set_byte(m, 8725, 0)) & 0 in
  m + 8704 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_28(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8728, 69) + buf_set_byte(m, 8729, 82) + buf_set_byte(m, 8730, 82) + buf_set_byte(m, 8731, 61) + buf_set_byte(m, 8732, 117) + buf_set_byte(m, 8733, 110) + buf_set_byte(m, 8734, 107) + buf_set_byte(m, 8735, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 8736, 111) + buf_set_byte(m, 8737, 119) + buf_set_byte(m, 8738, 110) + buf_set_byte(m, 8739, 95) + buf_set_byte(m, 8740, 99) + buf_set_byte(m, 8741, 109) + buf_set_byte(m, 8742, 100) + buf_set_byte(m, 8743, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 8744, 0)) & 0 in
  m + 8728 + ((_z0 + _z1 + _z2) & 0);


effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 128 in
  let o1 = m + 256 in let o2 = m + 264 in let o3 = m + 272 in let o4 = m + 280 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(1, box, str_0(m)) in 2 + (_ & 0)) :
  let cmd = argv_ptr(m, 1) in
  c_streq(box, cmd, str_1(m)) != 0 ?
    (let _ = wr_cstr(1, box, str_2(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, str_3(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) in
     k == 0 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let sz = rd64le(o1, 0) in let st = rd64le(o2, 0) in let en = rd64le(o3, 0) in
     sz < 0 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     (st == -1 && en == -1) ?
       (let _0 = wr_cstr(1, box, str_5(m)) + wr_i64(1, box, tmp, sz) + wr_cstr(1, box, str_6(m)) in 0 + (_0 & 0)) :
     sz == 0 ? (let _ = wr_cstr(1, box, str_7(m)) in 2 + (_ & 0)) :
     st == -1 ?
       (en <= 0 ? (let _ = wr_cstr(1, box, str_7(m)) in 2 + (_ & 0)) :
        let take = en > sz ? sz : en in
        let _0 = wr_cstr(1, box, str_8(m)) + wr_i64(1, box, tmp, sz - take) + wr_cstr(1, box, str_9(m)) + wr_i64(1, box, tmp, take) + wr_cstr(1, box, str_10(m)) in 0 + (_0 & 0)) :
     (st < 0 || st >= sz) ? (let _ = wr_cstr(1, box, str_7(m)) in 2 + (_ & 0)) :
     en == -1 ?
       (let _0 = wr_cstr(1, box, str_8(m)) + wr_i64(1, box, tmp, st) + wr_cstr(1, box, str_9(m)) + wr_i64(1, box, tmp, sz - st) + wr_cstr(1, box, str_10(m)) in 0 + (_0 & 0)) :
     en < st ? (let _ = wr_cstr(1, box, str_7(m)) in 2 + (_ & 0)) :
     let ce = en >= sz ? (sz - 1) : en in
     (let _0 = wr_cstr(1, box, str_8(m)) + wr_i64(1, box, tmp, st) + wr_cstr(1, box, str_9(m)) + wr_i64(1, box, tmp, ce - st + 1) + wr_cstr(1, box, str_10(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_11(m)) != 0 ?
    (ac != 6 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) & parse_i64_wrap(box, argv_ptr(m, 5), o4) in
     k == 0 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let sz = rd64le(o1, 0) in let mb = rd64le(o2, 0) in let ho = rd64le(o3, 0) in let so = rd64le(o4, 0) in
     (sz < 0 || mb < 0) ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     sz > mb ? (let _ = wr_cstr(1, box, str_12(m)) in 2 + (_ & 0)) :
     ho == 0 ? (let _ = wr_cstr(1, box, str_13(m)) in 2 + (_ & 0)) :
     so == 0 ? (let _ = wr_cstr(1, box, str_14(m)) in 2 + (_ & 0)) :
     (let _ = wr_cstr(1, box, str_15(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, str_16(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) in
     let sz = rd64le(o1, 0) in let bs = rd64le(o2, 0) in
     (k == 0 || sz < 0 || bs < 1) ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let b = sz == 0 ? 0 : ((sz + bs - 1) / bs) in
     let _0 = wr_cstr(1, box, str_17(m)) + wr_i64(1, box, tmp, b) + wr_cstr(1, box, str_18(m)) + wr_i64(1, box, tmp, 120 + sz + b * 16) + wr_cstr(1, box, str_19(m)) in 0 + (_0 & 0)) :
  c_streq(box, cmd, str_20(m)) != 0 ?
    (ac != 6 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) & parse_i64_wrap(box, argv_ptr(m, 5), o4) in
     let sz = rd64le(o1, 0) in let bs = rd64le(o2, 0) in let st = rd64le(o3, 0) in let ln = rd64le(o4, 0) in
     (k == 0 || sz < 1 || bs < 1 || st < 0 || ln < 1 || st >= sz || st + ln > sz) ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     (let _0 = wr_cstr(1, box, str_21(m)) + wr_i64(1, box, tmp, st / bs) + wr_cstr(1, box, str_22(m)) + wr_i64(1, box, tmp, (st + ln - 1) / bs) + wr_cstr(1, box, str_19(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_23(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) in
     k == 0 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     rd64le(o3, 0) == 0 ? (let _ = wr_cstr(1, box, str_24(m)) in 2 + (_ & 0)) :
     rd64le(o1, 0) == 0 ? (let _ = wr_cstr(1, box, str_25(m)) in 2 + (_ & 0)) :
     rd64le(o2, 0) == 0 ? (let _ = wr_cstr(1, box, str_26(m)) in 2 + (_ & 0)) :
     (let _ = wr_cstr(1, box, str_27(m)) in 0 + (_ & 0))) :
  (let _ = wr_cstr(1, box, str_28(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  sys_exit(main_impl(m + (x & 0)));
