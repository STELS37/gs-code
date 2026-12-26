// Pure-GS zero-libc port of phase74/native_record_path_refinement_core_harness.c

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
  let _z2 = (buf_set_byte(m, 8248, 116) + buf_set_byte(m, 8249, 105) + buf_set_byte(m, 8250, 118) + buf_set_byte(m, 8251, 101) + buf_set_byte(m, 8252, 95) + buf_set_byte(m, 8253, 114) + buf_set_byte(m, 8254, 101) + buf_set_byte(m, 8255, 99)) & 0 in
  let _z3 = (buf_set_byte(m, 8256, 111) + buf_set_byte(m, 8257, 114) + buf_set_byte(m, 8258, 100) + buf_set_byte(m, 8259, 95) + buf_set_byte(m, 8260, 112) + buf_set_byte(m, 8261, 97) + buf_set_byte(m, 8262, 116) + buf_set_byte(m, 8263, 104)) & 0 in
  let _z4 = (buf_set_byte(m, 8264, 95) + buf_set_byte(m, 8265, 114) + buf_set_byte(m, 8266, 101) + buf_set_byte(m, 8267, 102) + buf_set_byte(m, 8268, 105) + buf_set_byte(m, 8269, 110) + buf_set_byte(m, 8270, 101) + buf_set_byte(m, 8271, 109)) & 0 in
  let _z5 = (buf_set_byte(m, 8272, 101) + buf_set_byte(m, 8273, 110) + buf_set_byte(m, 8274, 116) + buf_set_byte(m, 8275, 61) + buf_set_byte(m, 8276, 56) + buf_set_byte(m, 8277, 47) + buf_set_byte(m, 8278, 56) + buf_set_byte(m, 8279, 10)) & 0 in
  let _z6 = (buf_set_byte(m, 8280, 0)) & 0 in
  m + 8232 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6) & 0);

effect(mmap)
fn str_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8288, 112) + buf_set_byte(m, 8289, 97) + buf_set_byte(m, 8290, 114) + buf_set_byte(m, 8291, 115) + buf_set_byte(m, 8292, 101) + buf_set_byte(m, 8293, 95) + buf_set_byte(m, 8294, 100) + buf_set_byte(m, 8295, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8296, 99) + buf_set_byte(m, 8297, 0)) & 0 in
  m + 8288 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8304, 69) + buf_set_byte(m, 8305, 82) + buf_set_byte(m, 8306, 82) + buf_set_byte(m, 8307, 61) + buf_set_byte(m, 8308, 98) + buf_set_byte(m, 8309, 97) + buf_set_byte(m, 8310, 100) + buf_set_byte(m, 8311, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 8312, 97) + buf_set_byte(m, 8313, 114) + buf_set_byte(m, 8314, 103) + buf_set_byte(m, 8315, 99) + buf_set_byte(m, 8316, 10) + buf_set_byte(m, 8317, 0)) & 0 in
  m + 8304 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8320, 79) + buf_set_byte(m, 8321, 75) + buf_set_byte(m, 8322, 32) + buf_set_byte(m, 8323, 112) + buf_set_byte(m, 8324, 97) + buf_set_byte(m, 8325, 114) + buf_set_byte(m, 8326, 115) + buf_set_byte(m, 8327, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8328, 95) + buf_set_byte(m, 8329, 100) + buf_set_byte(m, 8330, 101) + buf_set_byte(m, 8331, 99) + buf_set_byte(m, 8332, 32) + buf_set_byte(m, 8333, 118) + buf_set_byte(m, 8334, 97) + buf_set_byte(m, 8335, 108)) & 0 in
  let _z2 = (buf_set_byte(m, 8336, 61) + buf_set_byte(m, 8337, 0)) & 0 in
  m + 8320 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8344, 10) + buf_set_byte(m, 8345, 0)) & 0 in
  m + 8344 + ((_z0) & 0);

effect(mmap)
fn str_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8352, 103) + buf_set_byte(m, 8353, 117) + buf_set_byte(m, 8354, 97) + buf_set_byte(m, 8355, 114) + buf_set_byte(m, 8356, 100) + buf_set_byte(m, 8357, 101) + buf_set_byte(m, 8358, 100) + buf_set_byte(m, 8359, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 8360, 109) + buf_set_byte(m, 8361, 117) + buf_set_byte(m, 8362, 108) + buf_set_byte(m, 8363, 0)) & 0 in
  m + 8352 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8368, 69) + buf_set_byte(m, 8369, 82) + buf_set_byte(m, 8370, 82) + buf_set_byte(m, 8371, 61) + buf_set_byte(m, 8372, 105) + buf_set_byte(m, 8373, 110) + buf_set_byte(m, 8374, 118) + buf_set_byte(m, 8375, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8376, 108) + buf_set_byte(m, 8377, 105) + buf_set_byte(m, 8378, 100) + buf_set_byte(m, 8379, 95) + buf_set_byte(m, 8380, 105) + buf_set_byte(m, 8381, 110) + buf_set_byte(m, 8382, 116) + buf_set_byte(m, 8383, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 8384, 0)) & 0 in
  m + 8368 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8392, 79) + buf_set_byte(m, 8393, 75) + buf_set_byte(m, 8394, 32) + buf_set_byte(m, 8395, 103) + buf_set_byte(m, 8396, 117) + buf_set_byte(m, 8397, 97) + buf_set_byte(m, 8398, 114) + buf_set_byte(m, 8399, 100)) & 0 in
  let _z1 = (buf_set_byte(m, 8400, 101) + buf_set_byte(m, 8401, 100) + buf_set_byte(m, 8402, 95) + buf_set_byte(m, 8403, 109) + buf_set_byte(m, 8404, 117) + buf_set_byte(m, 8405, 108) + buf_set_byte(m, 8406, 32) + buf_set_byte(m, 8407, 118)) & 0 in
  let _z2 = (buf_set_byte(m, 8408, 97) + buf_set_byte(m, 8409, 108) + buf_set_byte(m, 8410, 61) + buf_set_byte(m, 8411, 0)) & 0 in
  m + 8392 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8416, 100) + buf_set_byte(m, 8417, 101) + buf_set_byte(m, 8418, 109) + buf_set_byte(m, 8419, 111) + buf_set_byte(m, 8420, 114) + buf_set_byte(m, 8421, 103) + buf_set_byte(m, 8422, 97) + buf_set_byte(m, 8423, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 8424, 95) + buf_set_byte(m, 8425, 115) + buf_set_byte(m, 8426, 113) + buf_set_byte(m, 8427, 0)) & 0 in
  m + 8416 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8432, 110) + buf_set_byte(m, 8433, 101) + buf_set_byte(m, 8434, 103) + buf_set_byte(m, 8435, 97) + buf_set_byte(m, 8436, 116) + buf_set_byte(m, 8437, 101) + buf_set_byte(m, 8438, 100) + buf_set_byte(m, 8439, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 8440, 115) + buf_set_byte(m, 8441, 113) + buf_set_byte(m, 8442, 0)) & 0 in
  m + 8432 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8448, 79) + buf_set_byte(m, 8449, 75) + buf_set_byte(m, 8450, 32) + buf_set_byte(m, 8451, 0)) & 0 in
  m + 8448 + ((_z0) & 0);

effect(mmap)
fn str_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8456, 32) + buf_set_byte(m, 8457, 118) + buf_set_byte(m, 8458, 97) + buf_set_byte(m, 8459, 108) + buf_set_byte(m, 8460, 61) + buf_set_byte(m, 8461, 0)) & 0 in
  m + 8456 + ((_z0) & 0);

effect(mmap)
fn str_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8464, 110) + buf_set_byte(m, 8465, 97) + buf_set_byte(m, 8466, 114) + buf_set_byte(m, 8467, 114) + buf_set_byte(m, 8468, 111) + buf_set_byte(m, 8469, 119) + buf_set_byte(m, 8470, 95) + buf_set_byte(m, 8471, 103)) & 0 in
  let _z1 = (buf_set_byte(m, 8472, 117) + buf_set_byte(m, 8473, 97) + buf_set_byte(m, 8474, 114) + buf_set_byte(m, 8475, 100) + buf_set_byte(m, 8476, 101) + buf_set_byte(m, 8477, 100) + buf_set_byte(m, 8478, 0)) & 0 in
  m + 8464 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8480, 79) + buf_set_byte(m, 8481, 75) + buf_set_byte(m, 8482, 32) + buf_set_byte(m, 8483, 110) + buf_set_byte(m, 8484, 97) + buf_set_byte(m, 8485, 114) + buf_set_byte(m, 8486, 114) + buf_set_byte(m, 8487, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 8488, 119) + buf_set_byte(m, 8489, 95) + buf_set_byte(m, 8490, 103) + buf_set_byte(m, 8491, 117) + buf_set_byte(m, 8492, 97) + buf_set_byte(m, 8493, 114) + buf_set_byte(m, 8494, 100) + buf_set_byte(m, 8495, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 8496, 100) + buf_set_byte(m, 8497, 32) + buf_set_byte(m, 8498, 118) + buf_set_byte(m, 8499, 97) + buf_set_byte(m, 8500, 108) + buf_set_byte(m, 8501, 61) + buf_set_byte(m, 8502, 0)) & 0 in
  m + 8480 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8504, 110) + buf_set_byte(m, 8505, 101) + buf_set_byte(m, 8506, 95) + buf_set_byte(m, 8507, 101) + buf_set_byte(m, 8508, 110) + buf_set_byte(m, 8509, 100) + buf_set_byte(m, 8510, 112) + buf_set_byte(m, 8511, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 8512, 105) + buf_set_byte(m, 8513, 110) + buf_set_byte(m, 8514, 116) + buf_set_byte(m, 8515, 0)) & 0 in
  m + 8504 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8520, 79) + buf_set_byte(m, 8521, 75) + buf_set_byte(m, 8522, 32) + buf_set_byte(m, 8523, 110) + buf_set_byte(m, 8524, 101) + buf_set_byte(m, 8525, 95) + buf_set_byte(m, 8526, 101) + buf_set_byte(m, 8527, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 8528, 100) + buf_set_byte(m, 8529, 112) + buf_set_byte(m, 8530, 111) + buf_set_byte(m, 8531, 105) + buf_set_byte(m, 8532, 110) + buf_set_byte(m, 8533, 116) + buf_set_byte(m, 8534, 32) + buf_set_byte(m, 8535, 118)) & 0 in
  let _z2 = (buf_set_byte(m, 8536, 97) + buf_set_byte(m, 8537, 108) + buf_set_byte(m, 8538, 61) + buf_set_byte(m, 8539, 0)) & 0 in
  m + 8520 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8544, 100) + buf_set_byte(m, 8545, 101) + buf_set_byte(m, 8546, 97) + buf_set_byte(m, 8547, 100) + buf_set_byte(m, 8548, 95) + buf_set_byte(m, 8549, 111) + buf_set_byte(m, 8550, 118) + buf_set_byte(m, 8551, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8552, 114) + buf_set_byte(m, 8553, 102) + buf_set_byte(m, 8554, 108) + buf_set_byte(m, 8555, 111) + buf_set_byte(m, 8556, 119) + buf_set_byte(m, 8557, 0)) & 0 in
  m + 8544 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8560, 79) + buf_set_byte(m, 8561, 75) + buf_set_byte(m, 8562, 32) + buf_set_byte(m, 8563, 100) + buf_set_byte(m, 8564, 101) + buf_set_byte(m, 8565, 97) + buf_set_byte(m, 8566, 100) + buf_set_byte(m, 8567, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 8568, 111) + buf_set_byte(m, 8569, 118) + buf_set_byte(m, 8570, 101) + buf_set_byte(m, 8571, 114) + buf_set_byte(m, 8572, 102) + buf_set_byte(m, 8573, 108) + buf_set_byte(m, 8574, 111) + buf_set_byte(m, 8575, 119)) & 0 in
  let _z2 = (buf_set_byte(m, 8576, 32) + buf_set_byte(m, 8577, 118) + buf_set_byte(m, 8578, 97) + buf_set_byte(m, 8579, 108) + buf_set_byte(m, 8580, 61) + buf_set_byte(m, 8581, 0)) & 0 in
  m + 8560 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8584, 102) + buf_set_byte(m, 8585, 111) + buf_set_byte(m, 8586, 108) + buf_set_byte(m, 8587, 100) + buf_set_byte(m, 8588, 95) + buf_set_byte(m, 8589, 101) + buf_set_byte(m, 8590, 113) + buf_set_byte(m, 8591, 0)) & 0 in
  m + 8584 + ((_z0) & 0);

effect(mmap)
fn str_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8592, 79) + buf_set_byte(m, 8593, 75) + buf_set_byte(m, 8594, 32) + buf_set_byte(m, 8595, 102) + buf_set_byte(m, 8596, 111) + buf_set_byte(m, 8597, 108) + buf_set_byte(m, 8598, 100) + buf_set_byte(m, 8599, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 8600, 101) + buf_set_byte(m, 8601, 113) + buf_set_byte(m, 8602, 32) + buf_set_byte(m, 8603, 118) + buf_set_byte(m, 8604, 97) + buf_set_byte(m, 8605, 108) + buf_set_byte(m, 8606, 61) + buf_set_byte(m, 8607, 0)) & 0 in
  m + 8592 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8608, 109) + buf_set_byte(m, 8609, 105) + buf_set_byte(m, 8610, 120) + buf_set_byte(m, 8611, 95) + buf_set_byte(m, 8612, 111) + buf_set_byte(m, 8613, 112) + buf_set_byte(m, 8614, 115) + buf_set_byte(m, 8615, 0)) & 0 in
  m + 8608 + ((_z0) & 0);

effect(mmap)
fn str_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8616, 79) + buf_set_byte(m, 8617, 75) + buf_set_byte(m, 8618, 32) + buf_set_byte(m, 8619, 109) + buf_set_byte(m, 8620, 105) + buf_set_byte(m, 8621, 120) + buf_set_byte(m, 8622, 95) + buf_set_byte(m, 8623, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 8624, 112) + buf_set_byte(m, 8625, 115) + buf_set_byte(m, 8626, 32) + buf_set_byte(m, 8627, 118) + buf_set_byte(m, 8628, 97) + buf_set_byte(m, 8629, 108) + buf_set_byte(m, 8630, 61) + buf_set_byte(m, 8631, 0)) & 0 in
  m + 8616 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_24(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8632, 99) + buf_set_byte(m, 8633, 104) + buf_set_byte(m, 8634, 101) + buf_set_byte(m, 8635, 99) + buf_set_byte(m, 8636, 107) + buf_set_byte(m, 8637, 95) + buf_set_byte(m, 8638, 115) + buf_set_byte(m, 8639, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 8640, 117) + buf_set_byte(m, 8641, 110) + buf_set_byte(m, 8642, 100) + buf_set_byte(m, 8643, 110) + buf_set_byte(m, 8644, 101) + buf_set_byte(m, 8645, 115) + buf_set_byte(m, 8646, 115) + buf_set_byte(m, 8647, 0)) & 0 in
  m + 8632 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_25(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8648, 69) + buf_set_byte(m, 8649, 82) + buf_set_byte(m, 8650, 82) + buf_set_byte(m, 8651, 61) + buf_set_byte(m, 8652, 101) + buf_set_byte(m, 8653, 120) + buf_set_byte(m, 8654, 97) + buf_set_byte(m, 8655, 99)) & 0 in
  let _z1 = (buf_set_byte(m, 8656, 116) + buf_set_byte(m, 8657, 95) + buf_set_byte(m, 8658, 105) + buf_set_byte(m, 8659, 54) + buf_set_byte(m, 8660, 52) + buf_set_byte(m, 8661, 95) + buf_set_byte(m, 8662, 114) + buf_set_byte(m, 8663, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 8664, 110) + buf_set_byte(m, 8665, 103) + buf_set_byte(m, 8666, 101) + buf_set_byte(m, 8667, 10) + buf_set_byte(m, 8668, 0)) & 0 in
  m + 8648 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_26(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8672, 79) + buf_set_byte(m, 8673, 75) + buf_set_byte(m, 8674, 32) + buf_set_byte(m, 8675, 99) + buf_set_byte(m, 8676, 104) + buf_set_byte(m, 8677, 101) + buf_set_byte(m, 8678, 99) + buf_set_byte(m, 8679, 107)) & 0 in
  let _z1 = (buf_set_byte(m, 8680, 95) + buf_set_byte(m, 8681, 115) + buf_set_byte(m, 8682, 111) + buf_set_byte(m, 8683, 117) + buf_set_byte(m, 8684, 110) + buf_set_byte(m, 8685, 100) + buf_set_byte(m, 8686, 110) + buf_set_byte(m, 8687, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 8688, 115) + buf_set_byte(m, 8689, 115) + buf_set_byte(m, 8690, 32) + buf_set_byte(m, 8691, 112) + buf_set_byte(m, 8692, 114) + buf_set_byte(m, 8693, 111) + buf_set_byte(m, 8694, 118) + buf_set_byte(m, 8695, 101)) & 0 in
  let _z3 = (buf_set_byte(m, 8696, 110) + buf_set_byte(m, 8697, 61) + buf_set_byte(m, 8698, 49) + buf_set_byte(m, 8699, 10) + buf_set_byte(m, 8700, 0)) & 0 in
  m + 8672 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn str_27(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8704, 69) + buf_set_byte(m, 8705, 82) + buf_set_byte(m, 8706, 82) + buf_set_byte(m, 8707, 61) + buf_set_byte(m, 8708, 117) + buf_set_byte(m, 8709, 110) + buf_set_byte(m, 8710, 107) + buf_set_byte(m, 8711, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 8712, 111) + buf_set_byte(m, 8713, 119) + buf_set_byte(m, 8714, 110) + buf_set_byte(m, 8715, 95) + buf_set_byte(m, 8716, 99) + buf_set_byte(m, 8717, 109) + buf_set_byte(m, 8718, 100) + buf_set_byte(m, 8719, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 8720, 0)) & 0 in
  m + 8704 + ((_z0 + _z1 + _z2) & 0);


effect(mmap)
fn pdec_step(box:int, i:int) -> int =
  rd64le(box, 16) != 0 ? box :
  let p = rd64le(box, 0) in
  let c = buf_byte(p, i) in
  c == 0 ? (let _ = wr64le(box, 16, i == 0 ? 2 : 1) in box + (_ & 0)) :
  (c < 48 || c > 57) ? (let _ = wr64le(box, 16, 2) in box + (_ & 0)) :
  let d = c - 48 in
  let acc = rd64le(box, 8) in
  (acc > 900719925474099 || (acc == 900719925474099 && d > 1)) ?
    (let _ = wr64le(box, 16, 2) in box + (_ & 0)) :
  (let _ = wr64le(box, 8, acc * 10 + d) in box + (_ & 0));

effect(mmap)
fn parse_dec_impl(box:int, p:int) -> int =
  (p == 0 || buf_byte(p, 0) == 0) ? -1 :
  (let _0 = wr64le(box, 0, p) + wr64le(box, 8, 0) + wr64le(box, 16, 0) in
   let _1 = iterate(pdec_step, 1024, box + (_0 & 0)) in
   rd64le(box + (_1 & 0), 16) == 1 ? rd64le(box + (_1 & 0), 8) : -1);

fn mix_ops_impl(a:int, b:int, c:int) -> int =
  let lo = a < b ? a : b in
  let hi = a > b ? a : b in
  let ab = a < 0 ? (0 - a) : a in
  let cl = c < lo ? lo : (c > hi ? hi : c) in
  let wide = (a >= 0 && a <= 1000000 && b >= 0 && b <= 1000000) ?
    (let v = a * 100000 + b in (v / 64) + (v % 64) + a + 0) : 0 in
  let p2 = (c >= 0 && c <= 1000000) ? ((c / 16) + (c % 16)) : 0 in
  lo + hi * 2 + ab * 3 + cl * 5 + wide + p2;

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 128 in
  let o1 = m + 256 in let o2 = m + 264 in let o3 = m + 272 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(1, box, str_0(m)) in 2 + (_ & 0)) :
  let cmd = argv_ptr(m, 1) in
  c_streq(box, cmd, str_1(m)) != 0 ?
    (let _ = wr_cstr(1, box, str_2(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, str_3(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     (let _0 = wr_cstr(1, box, str_5(m)) + wr_i64(1, box, tmp, parse_dec_impl(box, argv_ptr(m, 2))) + wr_cstr(1, box, str_6(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_7(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64(box, argv_ptr(m, 2), o1) & parse_i64(box, argv_ptr(m, 3), o2) in
     k == 0 ? (let _ = wr_cstr(1, box, str_8(m)) in 1 + (_ & 0)) :
     let a = rd64le(o1, 0) in let b = rd64le(o2, 0) in
     let r = (a >= 0 && a <= 1000000000 && b >= 0 && b <= 1000000000) ? (a * b) : -1 in
     (let _0 = wr_cstr(1, box, str_9(m)) + wr_i64(1, box, tmp, r) + wr_cstr(1, box, str_6(m)) in 0 + (_0 & 0))) :
  (c_streq(box, cmd, str_10(m)) != 0 || c_streq(box, cmd, str_11(m)) != 0) ?
    (ac != 3 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     parse_i64(box, argv_ptr(m, 2), o1) == 0 ? (let _ = wr_cstr(1, box, str_8(m)) in 1 + (_ & 0)) :
     let x = rd64le(o1, 0) in
     let r = (x < 0 || x > 1000000000) ? -1 : (x * x) in
     (let _0 = wr_cstr(1, box, str_12(m)) + wr_cstr(1, box, cmd) + wr_cstr(1, box, str_13(m)) + wr_i64(1, box, tmp, r) + wr_cstr(1, box, str_6(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_14(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64(box, argv_ptr(m, 2), o1) & parse_i64(box, argv_ptr(m, 3), o2) in
     k == 0 ? (let _ = wr_cstr(1, box, str_8(m)) in 1 + (_ & 0)) :
     let a = rd64le(o1, 0) in let b = rd64le(o2, 0) in
     let r = (a >= 0 && a <= 65535 && b >= 0 && b <= 65535) ? ((a + b) * (a + b)) : -1 in
     (let _0 = wr_cstr(1, box, str_15(m)) + wr_i64(1, box, tmp, r) + wr_cstr(1, box, str_6(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_16(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     parse_i64(box, argv_ptr(m, 2), o1) == 0 ? (let _ = wr_cstr(1, box, str_8(m)) in 1 + (_ & 0)) :
     let x = rd64le(o1, 0) in
     let r = (x >= 0 && x <= 1000000000 && x != 1000000000) ? (x * x) : -1 in
     (let _0 = wr_cstr(1, box, str_17(m)) + wr_i64(1, box, tmp, r) + wr_cstr(1, box, str_6(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_18(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     parse_i64(box, argv_ptr(m, 2), o1) == 0 ? (let _ = wr_cstr(1, box, str_8(m)) in 1 + (_ & 0)) :
     let x = rd64le(o1, 0) in
     let r = (x >= 0 && x <= 100) ? (x + 1) : 0 in
     (let _0 = wr_cstr(1, box, str_19(m)) + wr_i64(1, box, tmp, r) + wr_cstr(1, box, str_6(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_20(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     parse_i64(box, argv_ptr(m, 2), o1) == 0 ? (let _ = wr_cstr(1, box, str_8(m)) in 1 + (_ & 0)) :
     let r = rd64le(o1, 0) == 42 ? 7 : 0 in
     (let _0 = wr_cstr(1, box, str_21(m)) + wr_i64(1, box, tmp, r) + wr_cstr(1, box, str_6(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_22(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64(box, argv_ptr(m, 2), o1) & parse_i64(box, argv_ptr(m, 3), o2) & parse_i64(box, argv_ptr(m, 4), o3) in
     k == 0 ? (let _ = wr_cstr(1, box, str_8(m)) in 1 + (_ & 0)) :
     (let _0 = wr_cstr(1, box, str_23(m)) + wr_i64(1, box, tmp, mix_ops_impl(rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0))) + wr_cstr(1, box, str_6(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_24(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64(box, argv_ptr(m, 2), o1) & parse_i64(box, argv_ptr(m, 3), o2) in
     k == 0 ? (let _ = wr_cstr(1, box, str_8(m)) in 1 + (_ & 0)) :
     (rd64le(o1, 0) == 0 || rd64le(o2, 0) != 0) ? (let _ = wr_cstr(1, box, str_25(m)) in 1 + (_ & 0)) :
     (let _ = wr_cstr(1, box, str_26(m)) in 0 + (_ & 0))) :
  (let _ = wr_cstr(1, box, str_27(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  sys_exit(main_impl(m + (x & 0)));
