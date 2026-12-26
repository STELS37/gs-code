// Pure-GS zero-libc port of phase56/native_deployment_core_harness.c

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
  let _z0 = (buf_set_byte(m, 8192, 82) + buf_set_byte(m, 8193, 69) + buf_set_byte(m, 8194, 74) + buf_set_byte(m, 8195, 69) + buf_set_byte(m, 8196, 67) + buf_set_byte(m, 8197, 84) + buf_set_byte(m, 8198, 69) + buf_set_byte(m, 8199, 68)) & 0 in
  let _z1 = (buf_set_byte(m, 8200, 32) + buf_set_byte(m, 8201, 114) + buf_set_byte(m, 8202, 101) + buf_set_byte(m, 8203, 97) + buf_set_byte(m, 8204, 115) + buf_set_byte(m, 8205, 111) + buf_set_byte(m, 8206, 110) + buf_set_byte(m, 8207, 61)) & 0 in
  let _z2 = (buf_set_byte(m, 8208, 0)) & 0 in
  m + 8192 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_1(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8216, 114) + buf_set_byte(m, 8217, 101) + buf_set_byte(m, 8218, 118) + buf_set_byte(m, 8219, 105) + buf_set_byte(m, 8220, 115) + buf_set_byte(m, 8221, 105) + buf_set_byte(m, 8222, 111) + buf_set_byte(m, 8223, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 8224, 95) + buf_set_byte(m, 8225, 99) + buf_set_byte(m, 8226, 111) + buf_set_byte(m, 8227, 110) + buf_set_byte(m, 8228, 102) + buf_set_byte(m, 8229, 108) + buf_set_byte(m, 8230, 105) + buf_set_byte(m, 8231, 99)) & 0 in
  let _z2 = (buf_set_byte(m, 8232, 116) + buf_set_byte(m, 8233, 10) + buf_set_byte(m, 8234, 0)) & 0 in
  m + 8216 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_2(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8240, 97) + buf_set_byte(m, 8241, 108) + buf_set_byte(m, 8242, 114) + buf_set_byte(m, 8243, 101) + buf_set_byte(m, 8244, 97) + buf_set_byte(m, 8245, 100) + buf_set_byte(m, 8246, 121) + buf_set_byte(m, 8247, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 8248, 97) + buf_set_byte(m, 8249, 99) + buf_set_byte(m, 8250, 116) + buf_set_byte(m, 8251, 105) + buf_set_byte(m, 8252, 118) + buf_set_byte(m, 8253, 97) + buf_set_byte(m, 8254, 116) + buf_set_byte(m, 8255, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 8256, 100) + buf_set_byte(m, 8257, 10) + buf_set_byte(m, 8258, 0)) & 0 in
  m + 8240 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8264, 98) + buf_set_byte(m, 8265, 101) + buf_set_byte(m, 8266, 108) + buf_set_byte(m, 8267, 111) + buf_set_byte(m, 8268, 119) + buf_set_byte(m, 8269, 95) + buf_set_byte(m, 8270, 109) + buf_set_byte(m, 8271, 105)) & 0 in
  let _z1 = (buf_set_byte(m, 8272, 110) + buf_set_byte(m, 8273, 105) + buf_set_byte(m, 8274, 109) + buf_set_byte(m, 8275, 117) + buf_set_byte(m, 8276, 109) + buf_set_byte(m, 8277, 10) + buf_set_byte(m, 8278, 0)) & 0 in
  m + 8264 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8280, 117) + buf_set_byte(m, 8281, 110) + buf_set_byte(m, 8282, 107) + buf_set_byte(m, 8283, 110) + buf_set_byte(m, 8284, 111) + buf_set_byte(m, 8285, 119) + buf_set_byte(m, 8286, 110) + buf_set_byte(m, 8287, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 8288, 111) + buf_set_byte(m, 8289, 114) + buf_set_byte(m, 8290, 95) + buf_set_byte(m, 8291, 97) + buf_set_byte(m, 8292, 99) + buf_set_byte(m, 8293, 116) + buf_set_byte(m, 8294, 105) + buf_set_byte(m, 8295, 118)) & 0 in
  let _z2 = (buf_set_byte(m, 8296, 101) + buf_set_byte(m, 8297, 10) + buf_set_byte(m, 8298, 0)) & 0 in
  m + 8280 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8304, 105) + buf_set_byte(m, 8305, 110) + buf_set_byte(m, 8306, 118) + buf_set_byte(m, 8307, 97) + buf_set_byte(m, 8308, 108) + buf_set_byte(m, 8309, 105) + buf_set_byte(m, 8310, 100) + buf_set_byte(m, 8311, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 8312, 114) + buf_set_byte(m, 8313, 101) + buf_set_byte(m, 8314, 118) + buf_set_byte(m, 8315, 105) + buf_set_byte(m, 8316, 115) + buf_set_byte(m, 8317, 105) + buf_set_byte(m, 8318, 111) + buf_set_byte(m, 8319, 110)) & 0 in
  let _z2 = (buf_set_byte(m, 8320, 10) + buf_set_byte(m, 8321, 0)) & 0 in
  m + 8304 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8328, 45) + buf_set_byte(m, 8329, 45) + buf_set_byte(m, 8330, 115) + buf_set_byte(m, 8331, 101) + buf_set_byte(m, 8332, 108) + buf_set_byte(m, 8333, 102) + buf_set_byte(m, 8334, 116) + buf_set_byte(m, 8335, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8336, 115) + buf_set_byte(m, 8337, 116) + buf_set_byte(m, 8338, 0)) & 0 in
  m + 8328 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8344, 83) + buf_set_byte(m, 8345, 69) + buf_set_byte(m, 8346, 76) + buf_set_byte(m, 8347, 70) + buf_set_byte(m, 8348, 84) + buf_set_byte(m, 8349, 69) + buf_set_byte(m, 8350, 83) + buf_set_byte(m, 8351, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 8352, 95) + buf_set_byte(m, 8353, 80) + buf_set_byte(m, 8354, 65) + buf_set_byte(m, 8355, 83) + buf_set_byte(m, 8356, 83) + buf_set_byte(m, 8357, 32) + buf_set_byte(m, 8358, 110) + buf_set_byte(m, 8359, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 8360, 116) + buf_set_byte(m, 8361, 105) + buf_set_byte(m, 8362, 118) + buf_set_byte(m, 8363, 101) + buf_set_byte(m, 8364, 95) + buf_set_byte(m, 8365, 100) + buf_set_byte(m, 8366, 101) + buf_set_byte(m, 8367, 112)) & 0 in
  let _z3 = (buf_set_byte(m, 8368, 108) + buf_set_byte(m, 8369, 111) + buf_set_byte(m, 8370, 121) + buf_set_byte(m, 8371, 109) + buf_set_byte(m, 8372, 101) + buf_set_byte(m, 8373, 110) + buf_set_byte(m, 8374, 116) + buf_set_byte(m, 8375, 61)) & 0 in
  let _z4 = (buf_set_byte(m, 8376, 56) + buf_set_byte(m, 8377, 47) + buf_set_byte(m, 8378, 56) + buf_set_byte(m, 8379, 10) + buf_set_byte(m, 8380, 0)) & 0 in
  m + 8344 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn str_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8384, 97) + buf_set_byte(m, 8385, 99) + buf_set_byte(m, 8386, 116) + buf_set_byte(m, 8387, 105) + buf_set_byte(m, 8388, 118) + buf_set_byte(m, 8389, 97) + buf_set_byte(m, 8390, 116) + buf_set_byte(m, 8391, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8392, 0)) & 0 in
  m + 8384 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8400, 114) + buf_set_byte(m, 8401, 101) + buf_set_byte(m, 8402, 99) + buf_set_byte(m, 8403, 111) + buf_set_byte(m, 8404, 118) + buf_set_byte(m, 8405, 101) + buf_set_byte(m, 8406, 114) + buf_set_byte(m, 8407, 0)) & 0 in
  m + 8400 + ((_z0) & 0);

effect(mmap)
fn str_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8408, 69) + buf_set_byte(m, 8409, 82) + buf_set_byte(m, 8410, 82) + buf_set_byte(m, 8411, 79) + buf_set_byte(m, 8412, 82) + buf_set_byte(m, 8413, 32) + buf_set_byte(m, 8414, 105) + buf_set_byte(m, 8415, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 8416, 118) + buf_set_byte(m, 8417, 97) + buf_set_byte(m, 8418, 108) + buf_set_byte(m, 8419, 105) + buf_set_byte(m, 8420, 100) + buf_set_byte(m, 8421, 32) + buf_set_byte(m, 8422, 97) + buf_set_byte(m, 8423, 114)) & 0 in
  let _z2 = (buf_set_byte(m, 8424, 103) + buf_set_byte(m, 8425, 115) + buf_set_byte(m, 8426, 10) + buf_set_byte(m, 8427, 0)) & 0 in
  m + 8408 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8432, 69) + buf_set_byte(m, 8433, 82) + buf_set_byte(m, 8434, 82) + buf_set_byte(m, 8435, 79) + buf_set_byte(m, 8436, 82) + buf_set_byte(m, 8437, 32) + buf_set_byte(m, 8438, 117) + buf_set_byte(m, 8439, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 8440, 101) + buf_set_byte(m, 8441, 32) + buf_set_byte(m, 8442, 115) + buf_set_byte(m, 8443, 101) + buf_set_byte(m, 8444, 113) + buf_set_byte(m, 8445, 32) + buf_set_byte(m, 8446, 109) + buf_set_byte(m, 8447, 111)) & 0 in
  let _z2 = (buf_set_byte(m, 8448, 100) + buf_set_byte(m, 8449, 101) + buf_set_byte(m, 8450, 10) + buf_set_byte(m, 8451, 0)) & 0 in
  m + 8432 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8456, 115) + buf_set_byte(m, 8457, 101) + buf_set_byte(m, 8458, 113) + buf_set_byte(m, 8459, 0)) & 0 in
  m + 8456 + ((_z0) & 0);

effect(mmap)
fn str_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8464, 68) + buf_set_byte(m, 8465, 69) + buf_set_byte(m, 8466, 80) + buf_set_byte(m, 8467, 76) + buf_set_byte(m, 8468, 79) + buf_set_byte(m, 8469, 89) + buf_set_byte(m, 8470, 32) + buf_set_byte(m, 8471, 103)) & 0 in
  let _z1 = (buf_set_byte(m, 8472, 101) + buf_set_byte(m, 8473, 110) + buf_set_byte(m, 8474, 61) + buf_set_byte(m, 8475, 0)) & 0 in
  m + 8464 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8480, 32) + buf_set_byte(m, 8481, 97) + buf_set_byte(m, 8482, 99) + buf_set_byte(m, 8483, 116) + buf_set_byte(m, 8484, 105) + buf_set_byte(m, 8485, 118) + buf_set_byte(m, 8486, 101) + buf_set_byte(m, 8487, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 8488, 0)) & 0 in
  m + 8480 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8496, 32) + buf_set_byte(m, 8497, 104) + buf_set_byte(m, 8498, 105) + buf_set_byte(m, 8499, 103) + buf_set_byte(m, 8500, 104) + buf_set_byte(m, 8501, 101) + buf_set_byte(m, 8502, 115) + buf_set_byte(m, 8503, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 8504, 61) + buf_set_byte(m, 8505, 0)) & 0 in
  m + 8496 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8512, 10) + buf_set_byte(m, 8513, 0)) & 0 in
  m + 8512 + ((_z0) & 0);

effect(mmap)
fn str_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8520, 112) + buf_set_byte(m, 8521, 111) + buf_set_byte(m, 8522, 114) + buf_set_byte(m, 8523, 116) + buf_set_byte(m, 8524, 0)) & 0 in
  m + 8520 + ((_z0) & 0);

effect(mmap)
fn str_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8528, 80) + buf_set_byte(m, 8529, 79) + buf_set_byte(m, 8530, 82) + buf_set_byte(m, 8531, 84) + buf_set_byte(m, 8532, 95) + buf_set_byte(m, 8533, 82) + buf_set_byte(m, 8534, 69) + buf_set_byte(m, 8535, 74)) & 0 in
  let _z1 = (buf_set_byte(m, 8536, 69) + buf_set_byte(m, 8537, 67) + buf_set_byte(m, 8538, 84) + buf_set_byte(m, 8539, 69) + buf_set_byte(m, 8540, 68) + buf_set_byte(m, 8541, 32) + buf_set_byte(m, 8542, 114) + buf_set_byte(m, 8543, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 8544, 97) + buf_set_byte(m, 8545, 115) + buf_set_byte(m, 8546, 111) + buf_set_byte(m, 8547, 110) + buf_set_byte(m, 8548, 61) + buf_set_byte(m, 8549, 97) + buf_set_byte(m, 8550, 99) + buf_set_byte(m, 8551, 99)) & 0 in
  let _z3 = (buf_set_byte(m, 8552, 101) + buf_set_byte(m, 8553, 115) + buf_set_byte(m, 8554, 115) + buf_set_byte(m, 8555, 95) + buf_set_byte(m, 8556, 100) + buf_set_byte(m, 8557, 101) + buf_set_byte(m, 8558, 110) + buf_set_byte(m, 8559, 105)) & 0 in
  let _z4 = (buf_set_byte(m, 8560, 101) + buf_set_byte(m, 8561, 100) + buf_set_byte(m, 8562, 10) + buf_set_byte(m, 8563, 0)) & 0 in
  m + 8528 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn str_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8568, 80) + buf_set_byte(m, 8569, 79) + buf_set_byte(m, 8570, 82) + buf_set_byte(m, 8571, 84) + buf_set_byte(m, 8572, 95) + buf_set_byte(m, 8573, 82) + buf_set_byte(m, 8574, 69) + buf_set_byte(m, 8575, 74)) & 0 in
  let _z1 = (buf_set_byte(m, 8576, 69) + buf_set_byte(m, 8577, 67) + buf_set_byte(m, 8578, 84) + buf_set_byte(m, 8579, 69) + buf_set_byte(m, 8580, 68) + buf_set_byte(m, 8581, 32) + buf_set_byte(m, 8582, 114) + buf_set_byte(m, 8583, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 8584, 97) + buf_set_byte(m, 8585, 115) + buf_set_byte(m, 8586, 111) + buf_set_byte(m, 8587, 110) + buf_set_byte(m, 8588, 61) + buf_set_byte(m, 8589, 114) + buf_set_byte(m, 8590, 101) + buf_set_byte(m, 8591, 100)) & 0 in
  let _z3 = (buf_set_byte(m, 8592, 105) + buf_set_byte(m, 8593, 114) + buf_set_byte(m, 8594, 101) + buf_set_byte(m, 8595, 99) + buf_set_byte(m, 8596, 116) + buf_set_byte(m, 8597, 95) + buf_set_byte(m, 8598, 98) + buf_set_byte(m, 8599, 108)) & 0 in
  let _z4 = (buf_set_byte(m, 8600, 111) + buf_set_byte(m, 8601, 99) + buf_set_byte(m, 8602, 107) + buf_set_byte(m, 8603, 101) + buf_set_byte(m, 8604, 100) + buf_set_byte(m, 8605, 10) + buf_set_byte(m, 8606, 0)) & 0 in
  m + 8568 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn str_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8608, 80) + buf_set_byte(m, 8609, 79) + buf_set_byte(m, 8610, 82) + buf_set_byte(m, 8611, 84) + buf_set_byte(m, 8612, 95) + buf_set_byte(m, 8613, 82) + buf_set_byte(m, 8614, 69) + buf_set_byte(m, 8615, 74)) & 0 in
  let _z1 = (buf_set_byte(m, 8616, 69) + buf_set_byte(m, 8617, 67) + buf_set_byte(m, 8618, 84) + buf_set_byte(m, 8619, 69) + buf_set_byte(m, 8620, 68) + buf_set_byte(m, 8621, 32) + buf_set_byte(m, 8622, 114) + buf_set_byte(m, 8623, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 8624, 97) + buf_set_byte(m, 8625, 115) + buf_set_byte(m, 8626, 111) + buf_set_byte(m, 8627, 110) + buf_set_byte(m, 8628, 61) + buf_set_byte(m, 8629, 99) + buf_set_byte(m, 8630, 97) + buf_set_byte(m, 8631, 112)) & 0 in
  let _z3 = (buf_set_byte(m, 8632, 97) + buf_set_byte(m, 8633, 99) + buf_set_byte(m, 8634, 105) + buf_set_byte(m, 8635, 116) + buf_set_byte(m, 8636, 121) + buf_set_byte(m, 8637, 95) + buf_set_byte(m, 8638, 101) + buf_set_byte(m, 8639, 120)) & 0 in
  let _z4 = (buf_set_byte(m, 8640, 99) + buf_set_byte(m, 8641, 101) + buf_set_byte(m, 8642, 101) + buf_set_byte(m, 8643, 100) + buf_set_byte(m, 8644, 101) + buf_set_byte(m, 8645, 100) + buf_set_byte(m, 8646, 10) + buf_set_byte(m, 8647, 0)) & 0 in
  m + 8608 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn str_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8648, 80) + buf_set_byte(m, 8649, 79) + buf_set_byte(m, 8650, 82) + buf_set_byte(m, 8651, 84) + buf_set_byte(m, 8652, 95) + buf_set_byte(m, 8653, 65) + buf_set_byte(m, 8654, 76) + buf_set_byte(m, 8655, 76)) & 0 in
  let _z1 = (buf_set_byte(m, 8656, 79) + buf_set_byte(m, 8657, 87) + buf_set_byte(m, 8658, 69) + buf_set_byte(m, 8659, 68) + buf_set_byte(m, 8660, 10) + buf_set_byte(m, 8661, 0)) & 0 in
  m + 8648 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8664, 115) + buf_set_byte(m, 8665, 105) + buf_set_byte(m, 8666, 103) + buf_set_byte(m, 8667, 0)) & 0 in
  m + 8664 + ((_z0) & 0);

effect(mmap)
fn str_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8672, 83) + buf_set_byte(m, 8673, 73) + buf_set_byte(m, 8674, 71) + buf_set_byte(m, 8675, 95) + buf_set_byte(m, 8676, 82) + buf_set_byte(m, 8677, 69) + buf_set_byte(m, 8678, 74) + buf_set_byte(m, 8679, 69)) & 0 in
  let _z1 = (buf_set_byte(m, 8680, 67) + buf_set_byte(m, 8681, 84) + buf_set_byte(m, 8682, 69) + buf_set_byte(m, 8683, 68) + buf_set_byte(m, 8684, 32) + buf_set_byte(m, 8685, 114) + buf_set_byte(m, 8686, 101) + buf_set_byte(m, 8687, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 8688, 115) + buf_set_byte(m, 8689, 111) + buf_set_byte(m, 8690, 110) + buf_set_byte(m, 8691, 61) + buf_set_byte(m, 8692, 117) + buf_set_byte(m, 8693, 110) + buf_set_byte(m, 8694, 107) + buf_set_byte(m, 8695, 110)) & 0 in
  let _z3 = (buf_set_byte(m, 8696, 111) + buf_set_byte(m, 8697, 119) + buf_set_byte(m, 8698, 110) + buf_set_byte(m, 8699, 95) + buf_set_byte(m, 8700, 98) + buf_set_byte(m, 8701, 97) + buf_set_byte(m, 8702, 99) + buf_set_byte(m, 8703, 107)) & 0 in
  let _z4 = (buf_set_byte(m, 8704, 101) + buf_set_byte(m, 8705, 110) + buf_set_byte(m, 8706, 100) + buf_set_byte(m, 8707, 10) + buf_set_byte(m, 8708, 0)) & 0 in
  m + 8672 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn str_24(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8712, 83) + buf_set_byte(m, 8713, 73) + buf_set_byte(m, 8714, 71) + buf_set_byte(m, 8715, 95) + buf_set_byte(m, 8716, 82) + buf_set_byte(m, 8717, 69) + buf_set_byte(m, 8718, 74) + buf_set_byte(m, 8719, 69)) & 0 in
  let _z1 = (buf_set_byte(m, 8720, 67) + buf_set_byte(m, 8721, 84) + buf_set_byte(m, 8722, 69) + buf_set_byte(m, 8723, 68) + buf_set_byte(m, 8724, 32) + buf_set_byte(m, 8725, 114) + buf_set_byte(m, 8726, 101) + buf_set_byte(m, 8727, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 8728, 115) + buf_set_byte(m, 8729, 111) + buf_set_byte(m, 8730, 110) + buf_set_byte(m, 8731, 61) + buf_set_byte(m, 8732, 99) + buf_set_byte(m, 8733, 104) + buf_set_byte(m, 8734, 101) + buf_set_byte(m, 8735, 99)) & 0 in
  let _z3 = (buf_set_byte(m, 8736, 107) + buf_set_byte(m, 8737, 115) + buf_set_byte(m, 8738, 117) + buf_set_byte(m, 8739, 109) + buf_set_byte(m, 8740, 95) + buf_set_byte(m, 8741, 109) + buf_set_byte(m, 8742, 105) + buf_set_byte(m, 8743, 115)) & 0 in
  let _z4 = (buf_set_byte(m, 8744, 109) + buf_set_byte(m, 8745, 97) + buf_set_byte(m, 8746, 116) + buf_set_byte(m, 8747, 99) + buf_set_byte(m, 8748, 104) + buf_set_byte(m, 8749, 10) + buf_set_byte(m, 8750, 0)) & 0 in
  m + 8712 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn str_25(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8752, 83) + buf_set_byte(m, 8753, 73) + buf_set_byte(m, 8754, 71) + buf_set_byte(m, 8755, 95) + buf_set_byte(m, 8756, 82) + buf_set_byte(m, 8757, 69) + buf_set_byte(m, 8758, 74) + buf_set_byte(m, 8759, 69)) & 0 in
  let _z1 = (buf_set_byte(m, 8760, 67) + buf_set_byte(m, 8761, 84) + buf_set_byte(m, 8762, 69) + buf_set_byte(m, 8763, 68) + buf_set_byte(m, 8764, 32) + buf_set_byte(m, 8765, 114) + buf_set_byte(m, 8766, 101) + buf_set_byte(m, 8767, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 8768, 115) + buf_set_byte(m, 8769, 111) + buf_set_byte(m, 8770, 110) + buf_set_byte(m, 8771, 61) + buf_set_byte(m, 8772, 105) + buf_set_byte(m, 8773, 110) + buf_set_byte(m, 8774, 118) + buf_set_byte(m, 8775, 97)) & 0 in
  let _z3 = (buf_set_byte(m, 8776, 108) + buf_set_byte(m, 8777, 105) + buf_set_byte(m, 8778, 100) + buf_set_byte(m, 8779, 95) + buf_set_byte(m, 8780, 115) + buf_set_byte(m, 8781, 105) + buf_set_byte(m, 8782, 103) + buf_set_byte(m, 8783, 110)) & 0 in
  let _z4 = (buf_set_byte(m, 8784, 97) + buf_set_byte(m, 8785, 116) + buf_set_byte(m, 8786, 117) + buf_set_byte(m, 8787, 114) + buf_set_byte(m, 8788, 101) + buf_set_byte(m, 8789, 10) + buf_set_byte(m, 8790, 0)) & 0 in
  m + 8752 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn str_26(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8792, 83) + buf_set_byte(m, 8793, 73) + buf_set_byte(m, 8794, 71) + buf_set_byte(m, 8795, 95) + buf_set_byte(m, 8796, 86) + buf_set_byte(m, 8797, 69) + buf_set_byte(m, 8798, 82) + buf_set_byte(m, 8799, 73)) & 0 in
  let _z1 = (buf_set_byte(m, 8800, 70) + buf_set_byte(m, 8801, 73) + buf_set_byte(m, 8802, 69) + buf_set_byte(m, 8803, 68) + buf_set_byte(m, 8804, 10) + buf_set_byte(m, 8805, 0)) & 0 in
  m + 8792 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_27(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8808, 85) + buf_set_byte(m, 8809, 83) + buf_set_byte(m, 8810, 65) + buf_set_byte(m, 8811, 71) + buf_set_byte(m, 8812, 69) + buf_set_byte(m, 8813, 58) + buf_set_byte(m, 8814, 32) + buf_set_byte(m, 8815, 45)) & 0 in
  let _z1 = (buf_set_byte(m, 8816, 45) + buf_set_byte(m, 8817, 115) + buf_set_byte(m, 8818, 101) + buf_set_byte(m, 8819, 108) + buf_set_byte(m, 8820, 102) + buf_set_byte(m, 8821, 116) + buf_set_byte(m, 8822, 101) + buf_set_byte(m, 8823, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 8824, 116) + buf_set_byte(m, 8825, 32) + buf_set_byte(m, 8826, 124) + buf_set_byte(m, 8827, 32) + buf_set_byte(m, 8828, 115) + buf_set_byte(m, 8829, 101) + buf_set_byte(m, 8830, 113) + buf_set_byte(m, 8831, 32)) & 0 in
  let _z3 = (buf_set_byte(m, 8832, 46) + buf_set_byte(m, 8833, 46) + buf_set_byte(m, 8834, 46) + buf_set_byte(m, 8835, 32) + buf_set_byte(m, 8836, 124) + buf_set_byte(m, 8837, 32) + buf_set_byte(m, 8838, 112) + buf_set_byte(m, 8839, 111)) & 0 in
  let _z4 = (buf_set_byte(m, 8840, 114) + buf_set_byte(m, 8841, 116) + buf_set_byte(m, 8842, 32) + buf_set_byte(m, 8843, 46) + buf_set_byte(m, 8844, 46) + buf_set_byte(m, 8845, 46) + buf_set_byte(m, 8846, 32) + buf_set_byte(m, 8847, 124)) & 0 in
  let _z5 = (buf_set_byte(m, 8848, 32) + buf_set_byte(m, 8849, 115) + buf_set_byte(m, 8850, 105) + buf_set_byte(m, 8851, 103) + buf_set_byte(m, 8852, 32) + buf_set_byte(m, 8853, 46) + buf_set_byte(m, 8854, 46) + buf_set_byte(m, 8855, 46)) & 0 in
  let _z6 = (buf_set_byte(m, 8856, 10) + buf_set_byte(m, 8857, 0)) & 0 in
  m + 8808 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6) & 0);


effect(mmap)
fn st_act(st:int, eg:int, rev:int, minr:int) -> int =
  eg != rd64le(st, 0) ? 1 :
  (rev <= 0 || rev > 62) ? 5 :
  ((rd64le(st, 24) >> rev) & 1) != 0 ? 2 :
  rev < minr ? 3 :
  (let hi = rd64le(st, 16) in
   let _ = wr64le(st, 0, rd64le(st, 0) + 1) + wr64le(st, 8, rev) + wr64le(st, 16, rev > hi ? rev : hi) + wr64le(st, 24, rd64le(st, 24) | (1 << rev)) in
   0 + (_ & 0));

effect(mmap)
fn st_rec(st:int, eg:int, rev:int, minr:int) -> int =
  eg != rd64le(st, 0) ? 1 :
  (rev <= 0 || rev > 62) ? 5 :
  (rev == rd64le(st, 8) || ((rd64le(st, 24) >> rev) & 1) == 0) ? 4 :
  rev < minr ? 3 :
  (let _ = wr64le(st, 0, rd64le(st, 0) + 1) + wr64le(st, 8, rev) in 0 + (_ & 0));

effect(mmap, write)
fn wr_st_err(m:int, box:int, rc:int) -> int =
  wr_cstr(1, box, str_0(m)) +
  wr_cstr(1, box, rc == 1 ? str_1(m) : rc == 2 ? str_2(m) : rc == 3 ? str_3(m) : rc == 4 ? str_4(m) : str_5(m));

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 128 in
  let o1 = m + 256 in let o2 = m + 264 in let o3 = m + 272 in let o4 = m + 280 in let o5 = m + 288 in
  let st = m + 384 in
  let ac = count_argc(box) in
  (ac >= 2 && c_streq(box, argv_ptr(m, 1), str_6(m)) != 0) ?
    (let _ = wr_cstr(1, box, str_7(m)) in 0 + (_ & 0)) :
  (ac == 6 && (c_streq(box, argv_ptr(m, 1), str_8(m)) != 0 || c_streq(box, argv_ptr(m, 1), str_9(m)) != 0)) ?
    (let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) & parse_i64_wrap(box, argv_ptr(m, 5), o4) in
     k == 0 ? (let _ = wr_cstr(1, box, str_10(m)) in 2 + (_ & 0)) :
     (let _ = wr_cstr(1, box, str_11(m)) in 2 + (_ & 0))) :
  (ac == 7 && c_streq(box, argv_ptr(m, 1), str_12(m)) != 0) ?
    (let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) & parse_i64_wrap(box, argv_ptr(m, 5), o4) & parse_i64_wrap(box, argv_ptr(m, 6), o5) in
     k == 0 ? (let _ = wr_cstr(1, box, str_10(m)) in 2 + (_ & 0)) :
     let eg = rd64le(o1, 0) in let r1 = rd64le(o2, 0) in let r2 = rd64le(o3, 0) in let rec = rd64le(o4, 0) in let mr = rd64le(o5, 0) in
     let _0 = wr64le(st, 0, 0) + wr64le(st, 8, 0) + wr64le(st, 16, 0) + wr64le(st, 24, 0) in
     let rc1 = st_act(st + (_0 & 0), eg, r1, mr) in
     rc1 != 0 ? (let _ = wr_st_err(m, box, rc1) in 1 + (_ & 0)) :
     let rc2 = st_act(st, rd64le(st, 0), r2, mr) in
     rc2 != 0 ? (let _ = wr_st_err(m, box, rc2) in 1 + (_ & 0)) :
     let rc3 = rec > 0 ? st_rec(st, rd64le(st, 0), rec, mr) : 0 in
     rc3 != 0 ? (let _ = wr_st_err(m, box, rc3) in 1 + (_ & 0)) :
     (let _1 = wr_cstr(1, box, str_13(m)) + wr_i64(1, box, tmp, rd64le(st, 0)) + wr_cstr(1, box, str_14(m)) + wr_i64(1, box, tmp, rd64le(st, 8)) + wr_cstr(1, box, str_15(m)) + wr_i64(1, box, tmp, rd64le(st, 16)) + wr_cstr(1, box, str_16(m)) in 0 + (_1 & 0))) :
  (ac == 7 && c_streq(box, argv_ptr(m, 1), str_17(m)) != 0) ?
    (let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) & parse_i64_wrap(box, argv_ptr(m, 5), o4) & parse_i64_wrap(box, argv_ptr(m, 6), o5) in
     k == 0 ? (let _ = wr_cstr(1, box, str_10(m)) in 2 + (_ & 0)) :
     let gr = rd64le(o1, 0) in let gw = rd64le(o2, 0) in let rd = rd64le(o3, 0) in let rb = rd64le(o4, 0) in let mb = rd64le(o5, 0) in
     (gr == 0 || gw == 0) ? (let _ = wr_cstr(1, box, str_18(m)) in 1 + (_ & 0)) :
     rd != 0 ? (let _ = wr_cstr(1, box, str_19(m)) in 1 + (_ & 0)) :
     (rb < 0 || mb < 0 || rb > mb) ? (let _ = wr_cstr(1, box, str_20(m)) in 1 + (_ & 0)) :
     (let _ = wr_cstr(1, box, str_21(m)) in 0 + (_ & 0))) :
  (ac == 5 && c_streq(box, argv_ptr(m, 1), str_22(m)) != 0) ?
    (let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) in
     k == 0 ? (let _ = wr_cstr(1, box, str_10(m)) in 2 + (_ & 0)) :
     rd64le(o1, 0) == 0 ? (let _ = wr_cstr(1, box, str_23(m)) in 1 + (_ & 0)) :
     rd64le(o3, 0) != 0 ? (let _ = wr_cstr(1, box, str_24(m)) in 1 + (_ & 0)) :
     rd64le(o2, 0) == 0 ? (let _ = wr_cstr(1, box, str_25(m)) in 1 + (_ & 0)) :
     (let _ = wr_cstr(1, box, str_26(m)) in 0 + (_ & 0))) :
  (let _ = wr_cstr(1, box, str_27(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  sys_exit(main_impl(m + (x & 0)));
