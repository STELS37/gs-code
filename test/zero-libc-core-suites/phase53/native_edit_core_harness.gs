// Pure-GS zero-libc port of phase53/native_edit_core_harness.c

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
  let _z0 = (buf_set_byte(m, 8192, 45) + buf_set_byte(m, 8193, 45) + buf_set_byte(m, 8194, 115) + buf_set_byte(m, 8195, 101) + buf_set_byte(m, 8196, 108) + buf_set_byte(m, 8197, 102) + buf_set_byte(m, 8198, 116) + buf_set_byte(m, 8199, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8200, 115) + buf_set_byte(m, 8201, 116) + buf_set_byte(m, 8202, 0)) & 0 in
  m + 8192 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_1(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8208, 83) + buf_set_byte(m, 8209, 69) + buf_set_byte(m, 8210, 76) + buf_set_byte(m, 8211, 70) + buf_set_byte(m, 8212, 84) + buf_set_byte(m, 8213, 69) + buf_set_byte(m, 8214, 83) + buf_set_byte(m, 8215, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 8216, 95) + buf_set_byte(m, 8217, 80) + buf_set_byte(m, 8218, 65) + buf_set_byte(m, 8219, 83) + buf_set_byte(m, 8220, 83) + buf_set_byte(m, 8221, 32) + buf_set_byte(m, 8222, 110) + buf_set_byte(m, 8223, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 8224, 116) + buf_set_byte(m, 8225, 105) + buf_set_byte(m, 8226, 118) + buf_set_byte(m, 8227, 101) + buf_set_byte(m, 8228, 95) + buf_set_byte(m, 8229, 101) + buf_set_byte(m, 8230, 100) + buf_set_byte(m, 8231, 105)) & 0 in
  let _z3 = (buf_set_byte(m, 8232, 116) + buf_set_byte(m, 8233, 61) + buf_set_byte(m, 8234, 56) + buf_set_byte(m, 8235, 47) + buf_set_byte(m, 8236, 56) + buf_set_byte(m, 8237, 10) + buf_set_byte(m, 8238, 0)) & 0 in
  m + 8208 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn str_2(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8240, 118) + buf_set_byte(m, 8241, 97) + buf_set_byte(m, 8242, 108) + buf_set_byte(m, 8243, 105) + buf_set_byte(m, 8244, 100) + buf_set_byte(m, 8245, 97) + buf_set_byte(m, 8246, 116) + buf_set_byte(m, 8247, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8248, 0)) & 0 in
  m + 8240 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8256, 69) + buf_set_byte(m, 8257, 82) + buf_set_byte(m, 8258, 82) + buf_set_byte(m, 8259, 79) + buf_set_byte(m, 8260, 82) + buf_set_byte(m, 8261, 32) + buf_set_byte(m, 8262, 105) + buf_set_byte(m, 8263, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 8264, 118) + buf_set_byte(m, 8265, 97) + buf_set_byte(m, 8266, 108) + buf_set_byte(m, 8267, 105) + buf_set_byte(m, 8268, 100) + buf_set_byte(m, 8269, 32) + buf_set_byte(m, 8270, 97) + buf_set_byte(m, 8271, 114)) & 0 in
  let _z2 = (buf_set_byte(m, 8272, 103) + buf_set_byte(m, 8273, 115) + buf_set_byte(m, 8274, 10) + buf_set_byte(m, 8275, 0)) & 0 in
  m + 8256 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8280, 73) + buf_set_byte(m, 8281, 78) + buf_set_byte(m, 8282, 86) + buf_set_byte(m, 8283, 65) + buf_set_byte(m, 8284, 76) + buf_set_byte(m, 8285, 73) + buf_set_byte(m, 8286, 68) + buf_set_byte(m, 8287, 32)) & 0 in
  let _z1 = (buf_set_byte(m, 8288, 114) + buf_set_byte(m, 8289, 101) + buf_set_byte(m, 8290, 97) + buf_set_byte(m, 8291, 115) + buf_set_byte(m, 8292, 111) + buf_set_byte(m, 8293, 110) + buf_set_byte(m, 8294, 61) + buf_set_byte(m, 8295, 116)) & 0 in
  let _z2 = (buf_set_byte(m, 8296, 121) + buf_set_byte(m, 8297, 112) + buf_set_byte(m, 8298, 101) + buf_set_byte(m, 8299, 10) + buf_set_byte(m, 8300, 0)) & 0 in
  m + 8280 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8304, 73) + buf_set_byte(m, 8305, 78) + buf_set_byte(m, 8306, 86) + buf_set_byte(m, 8307, 65) + buf_set_byte(m, 8308, 76) + buf_set_byte(m, 8309, 73) + buf_set_byte(m, 8310, 68) + buf_set_byte(m, 8311, 32)) & 0 in
  let _z1 = (buf_set_byte(m, 8312, 114) + buf_set_byte(m, 8313, 101) + buf_set_byte(m, 8314, 97) + buf_set_byte(m, 8315, 115) + buf_set_byte(m, 8316, 111) + buf_set_byte(m, 8317, 110) + buf_set_byte(m, 8318, 61) + buf_set_byte(m, 8319, 104)) & 0 in
  let _z2 = (buf_set_byte(m, 8320, 97) + buf_set_byte(m, 8321, 115) + buf_set_byte(m, 8322, 104) + buf_set_byte(m, 8323, 10) + buf_set_byte(m, 8324, 0)) & 0 in
  m + 8304 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8328, 73) + buf_set_byte(m, 8329, 78) + buf_set_byte(m, 8330, 86) + buf_set_byte(m, 8331, 65) + buf_set_byte(m, 8332, 76) + buf_set_byte(m, 8333, 73) + buf_set_byte(m, 8334, 68) + buf_set_byte(m, 8335, 32)) & 0 in
  let _z1 = (buf_set_byte(m, 8336, 114) + buf_set_byte(m, 8337, 101) + buf_set_byte(m, 8338, 97) + buf_set_byte(m, 8339, 115) + buf_set_byte(m, 8340, 111) + buf_set_byte(m, 8341, 110) + buf_set_byte(m, 8342, 61) + buf_set_byte(m, 8343, 99)) & 0 in
  let _z2 = (buf_set_byte(m, 8344, 121) + buf_set_byte(m, 8345, 99) + buf_set_byte(m, 8346, 108) + buf_set_byte(m, 8347, 101) + buf_set_byte(m, 8348, 10) + buf_set_byte(m, 8349, 0)) & 0 in
  m + 8328 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8352, 73) + buf_set_byte(m, 8353, 78) + buf_set_byte(m, 8354, 86) + buf_set_byte(m, 8355, 65) + buf_set_byte(m, 8356, 76) + buf_set_byte(m, 8357, 73) + buf_set_byte(m, 8358, 68) + buf_set_byte(m, 8359, 32)) & 0 in
  let _z1 = (buf_set_byte(m, 8360, 114) + buf_set_byte(m, 8361, 101) + buf_set_byte(m, 8362, 97) + buf_set_byte(m, 8363, 115) + buf_set_byte(m, 8364, 111) + buf_set_byte(m, 8365, 110) + buf_set_byte(m, 8366, 61) + buf_set_byte(m, 8367, 117)) & 0 in
  let _z2 = (buf_set_byte(m, 8368, 110) + buf_set_byte(m, 8369, 107) + buf_set_byte(m, 8370, 110) + buf_set_byte(m, 8371, 111) + buf_set_byte(m, 8372, 119) + buf_set_byte(m, 8373, 110) + buf_set_byte(m, 8374, 95) + buf_set_byte(m, 8375, 99)) & 0 in
  let _z3 = (buf_set_byte(m, 8376, 97) + buf_set_byte(m, 8377, 108) + buf_set_byte(m, 8378, 108) + buf_set_byte(m, 8379, 10) + buf_set_byte(m, 8380, 0)) & 0 in
  m + 8352 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn str_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8384, 86) + buf_set_byte(m, 8385, 65) + buf_set_byte(m, 8386, 76) + buf_set_byte(m, 8387, 73) + buf_set_byte(m, 8388, 68) + buf_set_byte(m, 8389, 10) + buf_set_byte(m, 8390, 0)) & 0 in
  m + 8384 + ((_z0) & 0);

effect(mmap)
fn str_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8392, 112) + buf_set_byte(m, 8393, 114) + buf_set_byte(m, 8394, 101) + buf_set_byte(m, 8395, 118) + buf_set_byte(m, 8396, 105) + buf_set_byte(m, 8397, 101) + buf_set_byte(m, 8398, 119) + buf_set_byte(m, 8399, 0)) & 0 in
  m + 8392 + ((_z0) & 0);

effect(mmap)
fn str_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8400, 82) + buf_set_byte(m, 8401, 69) + buf_set_byte(m, 8402, 74) + buf_set_byte(m, 8403, 69) + buf_set_byte(m, 8404, 67) + buf_set_byte(m, 8405, 84) + buf_set_byte(m, 8406, 69) + buf_set_byte(m, 8407, 68)) & 0 in
  let _z1 = (buf_set_byte(m, 8408, 32) + buf_set_byte(m, 8409, 114) + buf_set_byte(m, 8410, 101) + buf_set_byte(m, 8411, 97) + buf_set_byte(m, 8412, 115) + buf_set_byte(m, 8413, 111) + buf_set_byte(m, 8414, 110) + buf_set_byte(m, 8415, 61)) & 0 in
  let _z2 = (buf_set_byte(m, 8416, 115) + buf_set_byte(m, 8417, 116) + buf_set_byte(m, 8418, 97) + buf_set_byte(m, 8419, 108) + buf_set_byte(m, 8420, 101) + buf_set_byte(m, 8421, 95) + buf_set_byte(m, 8422, 114) + buf_set_byte(m, 8423, 101)) & 0 in
  let _z3 = (buf_set_byte(m, 8424, 118) + buf_set_byte(m, 8425, 105) + buf_set_byte(m, 8426, 115) + buf_set_byte(m, 8427, 105) + buf_set_byte(m, 8428, 111) + buf_set_byte(m, 8429, 110) + buf_set_byte(m, 8430, 10) + buf_set_byte(m, 8431, 0)) & 0 in
  m + 8400 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn str_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8432, 82) + buf_set_byte(m, 8433, 69) + buf_set_byte(m, 8434, 74) + buf_set_byte(m, 8435, 69) + buf_set_byte(m, 8436, 67) + buf_set_byte(m, 8437, 84) + buf_set_byte(m, 8438, 69) + buf_set_byte(m, 8439, 68)) & 0 in
  let _z1 = (buf_set_byte(m, 8440, 32) + buf_set_byte(m, 8441, 114) + buf_set_byte(m, 8442, 101) + buf_set_byte(m, 8443, 97) + buf_set_byte(m, 8444, 115) + buf_set_byte(m, 8445, 111) + buf_set_byte(m, 8446, 110) + buf_set_byte(m, 8447, 61)) & 0 in
  let _z2 = (buf_set_byte(m, 8448, 115) + buf_set_byte(m, 8449, 116) + buf_set_byte(m, 8450, 97) + buf_set_byte(m, 8451, 108) + buf_set_byte(m, 8452, 101) + buf_set_byte(m, 8453, 95) + buf_set_byte(m, 8454, 110) + buf_set_byte(m, 8455, 111)) & 0 in
  let _z3 = (buf_set_byte(m, 8456, 100) + buf_set_byte(m, 8457, 101) + buf_set_byte(m, 8458, 10) + buf_set_byte(m, 8459, 0)) & 0 in
  m + 8432 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn str_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8464, 80) + buf_set_byte(m, 8465, 82) + buf_set_byte(m, 8466, 69) + buf_set_byte(m, 8467, 86) + buf_set_byte(m, 8468, 73) + buf_set_byte(m, 8469, 69) + buf_set_byte(m, 8470, 87) + buf_set_byte(m, 8471, 32)) & 0 in
  let _z1 = (buf_set_byte(m, 8472, 115) + buf_set_byte(m, 8473, 116) + buf_set_byte(m, 8474, 97) + buf_set_byte(m, 8475, 116) + buf_set_byte(m, 8476, 117) + buf_set_byte(m, 8477, 115) + buf_set_byte(m, 8478, 61) + buf_set_byte(m, 8479, 80)) & 0 in
  let _z2 = (buf_set_byte(m, 8480, 82) + buf_set_byte(m, 8481, 79) + buf_set_byte(m, 8482, 86) + buf_set_byte(m, 8483, 69) + buf_set_byte(m, 8484, 78) + buf_set_byte(m, 8485, 32) + buf_set_byte(m, 8486, 97) + buf_set_byte(m, 8487, 102)) & 0 in
  let _z3 = (buf_set_byte(m, 8488, 102) + buf_set_byte(m, 8489, 101) + buf_set_byte(m, 8490, 99) + buf_set_byte(m, 8491, 116) + buf_set_byte(m, 8492, 101) + buf_set_byte(m, 8493, 100) + buf_set_byte(m, 8494, 95) + buf_set_byte(m, 8495, 102)) & 0 in
  let _z4 = (buf_set_byte(m, 8496, 97) + buf_set_byte(m, 8497, 105) + buf_set_byte(m, 8498, 108) + buf_set_byte(m, 8499, 61) + buf_set_byte(m, 8500, 48) + buf_set_byte(m, 8501, 32) + buf_set_byte(m, 8502, 114) + buf_set_byte(m, 8503, 101)) & 0 in
  let _z5 = (buf_set_byte(m, 8504, 117) + buf_set_byte(m, 8505, 115) + buf_set_byte(m, 8506, 101) + buf_set_byte(m, 8507, 100) + buf_set_byte(m, 8508, 61) + buf_set_byte(m, 8509, 50) + buf_set_byte(m, 8510, 10) + buf_set_byte(m, 8511, 0)) & 0 in
  m + 8464 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn str_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8512, 80) + buf_set_byte(m, 8513, 82) + buf_set_byte(m, 8514, 69) + buf_set_byte(m, 8515, 86) + buf_set_byte(m, 8516, 73) + buf_set_byte(m, 8517, 69) + buf_set_byte(m, 8518, 87) + buf_set_byte(m, 8519, 32)) & 0 in
  let _z1 = (buf_set_byte(m, 8520, 115) + buf_set_byte(m, 8521, 116) + buf_set_byte(m, 8522, 97) + buf_set_byte(m, 8523, 116) + buf_set_byte(m, 8524, 117) + buf_set_byte(m, 8525, 115) + buf_set_byte(m, 8526, 61) + buf_set_byte(m, 8527, 70)) & 0 in
  let _z2 = (buf_set_byte(m, 8528, 65) + buf_set_byte(m, 8529, 73) + buf_set_byte(m, 8530, 76) + buf_set_byte(m, 8531, 69) + buf_set_byte(m, 8532, 68) + buf_set_byte(m, 8533, 32) + buf_set_byte(m, 8534, 97) + buf_set_byte(m, 8535, 102)) & 0 in
  let _z3 = (buf_set_byte(m, 8536, 102) + buf_set_byte(m, 8537, 101) + buf_set_byte(m, 8538, 99) + buf_set_byte(m, 8539, 116) + buf_set_byte(m, 8540, 101) + buf_set_byte(m, 8541, 100) + buf_set_byte(m, 8542, 95) + buf_set_byte(m, 8543, 102)) & 0 in
  let _z4 = (buf_set_byte(m, 8544, 97) + buf_set_byte(m, 8545, 105) + buf_set_byte(m, 8546, 108) + buf_set_byte(m, 8547, 61) + buf_set_byte(m, 8548, 50) + buf_set_byte(m, 8549, 32) + buf_set_byte(m, 8550, 114) + buf_set_byte(m, 8551, 101)) & 0 in
  let _z5 = (buf_set_byte(m, 8552, 117) + buf_set_byte(m, 8553, 115) + buf_set_byte(m, 8554, 101) + buf_set_byte(m, 8555, 100) + buf_set_byte(m, 8556, 61) + buf_set_byte(m, 8557, 49) + buf_set_byte(m, 8558, 10) + buf_set_byte(m, 8559, 0)) & 0 in
  m + 8512 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn str_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8560, 82) + buf_set_byte(m, 8561, 69) + buf_set_byte(m, 8562, 74) + buf_set_byte(m, 8563, 69) + buf_set_byte(m, 8564, 67) + buf_set_byte(m, 8565, 84) + buf_set_byte(m, 8566, 69) + buf_set_byte(m, 8567, 68)) & 0 in
  let _z1 = (buf_set_byte(m, 8568, 32) + buf_set_byte(m, 8569, 114) + buf_set_byte(m, 8570, 101) + buf_set_byte(m, 8571, 97) + buf_set_byte(m, 8572, 115) + buf_set_byte(m, 8573, 111) + buf_set_byte(m, 8574, 110) + buf_set_byte(m, 8575, 61)) & 0 in
  let _z2 = (buf_set_byte(m, 8576, 105) + buf_set_byte(m, 8577, 110) + buf_set_byte(m, 8578, 99) + buf_set_byte(m, 8579, 111) + buf_set_byte(m, 8580, 109) + buf_set_byte(m, 8581, 112) + buf_set_byte(m, 8582, 97) + buf_set_byte(m, 8583, 116)) & 0 in
  let _z3 = (buf_set_byte(m, 8584, 105) + buf_set_byte(m, 8585, 98) + buf_set_byte(m, 8586, 108) + buf_set_byte(m, 8587, 101) + buf_set_byte(m, 8588, 95) + buf_set_byte(m, 8589, 116) + buf_set_byte(m, 8590, 121) + buf_set_byte(m, 8591, 112)) & 0 in
  let _z4 = (buf_set_byte(m, 8592, 101) + buf_set_byte(m, 8593, 10) + buf_set_byte(m, 8594, 0)) & 0 in
  m + 8560 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn str_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8600, 99) + buf_set_byte(m, 8601, 104) + buf_set_byte(m, 8602, 101) + buf_set_byte(m, 8603, 99) + buf_set_byte(m, 8604, 107) + buf_set_byte(m, 8605, 111) + buf_set_byte(m, 8606, 117) + buf_set_byte(m, 8607, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 8608, 0)) & 0 in
  m + 8600 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8616, 67) + buf_set_byte(m, 8617, 72) + buf_set_byte(m, 8618, 69) + buf_set_byte(m, 8619, 67) + buf_set_byte(m, 8620, 75) + buf_set_byte(m, 8621, 79) + buf_set_byte(m, 8622, 85) + buf_set_byte(m, 8623, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 8624, 32) + buf_set_byte(m, 8625, 118) + buf_set_byte(m, 8626, 97) + buf_set_byte(m, 8627, 108) + buf_set_byte(m, 8628, 117) + buf_set_byte(m, 8629, 101) + buf_set_byte(m, 8630, 61) + buf_set_byte(m, 8631, 0)) & 0 in
  m + 8616 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8632, 10) + buf_set_byte(m, 8633, 0)) & 0 in
  m + 8632 + ((_z0) & 0);

effect(mmap)
fn str_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8640, 97) + buf_set_byte(m, 8641, 102) + buf_set_byte(m, 8642, 102) + buf_set_byte(m, 8643, 105) + buf_set_byte(m, 8644, 110) + buf_set_byte(m, 8645, 101) + buf_set_byte(m, 8646, 0)) & 0 in
  m + 8640 + ((_z0) & 0);

effect(mmap)
fn str_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8648, 65) + buf_set_byte(m, 8649, 70) + buf_set_byte(m, 8650, 70) + buf_set_byte(m, 8651, 73) + buf_set_byte(m, 8652, 78) + buf_set_byte(m, 8653, 69) + buf_set_byte(m, 8654, 32) + buf_set_byte(m, 8655, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 8656, 101) + buf_set_byte(m, 8657, 116) + buf_set_byte(m, 8658, 61) + buf_set_byte(m, 8659, 0)) & 0 in
  m + 8648 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8664, 32) + buf_set_byte(m, 8665, 105) + buf_set_byte(m, 8666, 110) + buf_set_byte(m, 8667, 118) + buf_set_byte(m, 8668, 101) + buf_set_byte(m, 8669, 114) + buf_set_byte(m, 8670, 115) + buf_set_byte(m, 8671, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8672, 61) + buf_set_byte(m, 8673, 0)) & 0 in
  m + 8664 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8680, 32) + buf_set_byte(m, 8681, 100) + buf_set_byte(m, 8682, 105) + buf_set_byte(m, 8683, 115) + buf_set_byte(m, 8684, 112) + buf_set_byte(m, 8685, 108) + buf_set_byte(m, 8686, 97) + buf_set_byte(m, 8687, 121)) & 0 in
  let _z1 = (buf_set_byte(m, 8688, 61) + buf_set_byte(m, 8689, 0)) & 0 in
  m + 8680 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8696, 32) + buf_set_byte(m, 8697, 116) + buf_set_byte(m, 8698, 111) + buf_set_byte(m, 8699, 116) + buf_set_byte(m, 8700, 97) + buf_set_byte(m, 8701, 108) + buf_set_byte(m, 8702, 95) + buf_set_byte(m, 8703, 105)) & 0 in
  let _z1 = (buf_set_byte(m, 8704, 116) + buf_set_byte(m, 8705, 101) + buf_set_byte(m, 8706, 114) + buf_set_byte(m, 8707, 61) + buf_set_byte(m, 8708, 0)) & 0 in
  m + 8696 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8712, 119) + buf_set_byte(m, 8713, 105) + buf_set_byte(m, 8714, 116) + buf_set_byte(m, 8715, 110) + buf_set_byte(m, 8716, 101) + buf_set_byte(m, 8717, 115) + buf_set_byte(m, 8718, 115) + buf_set_byte(m, 8719, 0)) & 0 in
  m + 8712 + ((_z0) & 0);

effect(mmap)
fn str_24(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8720, 87) + buf_set_byte(m, 8721, 73) + buf_set_byte(m, 8722, 84) + buf_set_byte(m, 8723, 78) + buf_set_byte(m, 8724, 69) + buf_set_byte(m, 8725, 83) + buf_set_byte(m, 8726, 83) + buf_set_byte(m, 8727, 32)) & 0 in
  let _z1 = (buf_set_byte(m, 8728, 98) + buf_set_byte(m, 8729, 97) + buf_set_byte(m, 8730, 110) + buf_set_byte(m, 8731, 100) + buf_set_byte(m, 8732, 61) + buf_set_byte(m, 8733, 0)) & 0 in
  m + 8720 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_25(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8736, 32) + buf_set_byte(m, 8737, 111) + buf_set_byte(m, 8738, 117) + buf_set_byte(m, 8739, 116) + buf_set_byte(m, 8740, 115) + buf_set_byte(m, 8741, 105) + buf_set_byte(m, 8742, 100) + buf_set_byte(m, 8743, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8744, 61) + buf_set_byte(m, 8745, 0)) & 0 in
  m + 8736 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_26(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8752, 32) + buf_set_byte(m, 8753, 101) + buf_set_byte(m, 8754, 108) + buf_set_byte(m, 8755, 105) + buf_set_byte(m, 8756, 103) + buf_set_byte(m, 8757, 105) + buf_set_byte(m, 8758, 98) + buf_set_byte(m, 8759, 108)) & 0 in
  let _z1 = (buf_set_byte(m, 8760, 101) + buf_set_byte(m, 8761, 61) + buf_set_byte(m, 8762, 0)) & 0 in
  m + 8752 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_27(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8768, 32) + buf_set_byte(m, 8769, 102) + buf_set_byte(m, 8770, 108) + buf_set_byte(m, 8771, 97) + buf_set_byte(m, 8772, 103) + buf_set_byte(m, 8773, 61) + buf_set_byte(m, 8774, 0)) & 0 in
  m + 8768 + ((_z0) & 0);

effect(mmap)
fn str_28(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8776, 32) + buf_set_byte(m, 8777, 100) + buf_set_byte(m, 8778, 105) + buf_set_byte(m, 8779, 115) + buf_set_byte(m, 8780, 116) + buf_set_byte(m, 8781, 105) + buf_set_byte(m, 8782, 110) + buf_set_byte(m, 8783, 99)) & 0 in
  let _z1 = (buf_set_byte(m, 8784, 116) + buf_set_byte(m, 8785, 61) + buf_set_byte(m, 8786, 0)) & 0 in
  m + 8776 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_29(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8792, 112) + buf_set_byte(m, 8793, 114) + buf_set_byte(m, 8794, 111) + buf_set_byte(m, 8795, 100) + buf_set_byte(m, 8796, 117) + buf_set_byte(m, 8797, 99) + buf_set_byte(m, 8798, 116) + buf_set_byte(m, 8799, 0)) & 0 in
  m + 8792 + ((_z0) & 0);

effect(mmap)
fn str_30(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8800, 82) + buf_set_byte(m, 8801, 69) + buf_set_byte(m, 8802, 74) + buf_set_byte(m, 8803, 69) + buf_set_byte(m, 8804, 67) + buf_set_byte(m, 8805, 84) + buf_set_byte(m, 8806, 69) + buf_set_byte(m, 8807, 68)) & 0 in
  let _z1 = (buf_set_byte(m, 8808, 32) + buf_set_byte(m, 8809, 114) + buf_set_byte(m, 8810, 101) + buf_set_byte(m, 8811, 97) + buf_set_byte(m, 8812, 115) + buf_set_byte(m, 8813, 111) + buf_set_byte(m, 8814, 110) + buf_set_byte(m, 8815, 61)) & 0 in
  let _z2 = (buf_set_byte(m, 8816, 98) + buf_set_byte(m, 8817, 111) + buf_set_byte(m, 8818, 117) + buf_set_byte(m, 8819, 110) + buf_set_byte(m, 8820, 100) + buf_set_byte(m, 8821, 101) + buf_set_byte(m, 8822, 100) + buf_set_byte(m, 8823, 95)) & 0 in
  let _z3 = (buf_set_byte(m, 8824, 112) + buf_set_byte(m, 8825, 114) + buf_set_byte(m, 8826, 101) + buf_set_byte(m, 8827, 99) + buf_set_byte(m, 8828, 111) + buf_set_byte(m, 8829, 110) + buf_set_byte(m, 8830, 100) + buf_set_byte(m, 8831, 105)) & 0 in
  let _z4 = (buf_set_byte(m, 8832, 116) + buf_set_byte(m, 8833, 105) + buf_set_byte(m, 8834, 111) + buf_set_byte(m, 8835, 110) + buf_set_byte(m, 8836, 10) + buf_set_byte(m, 8837, 0)) & 0 in
  m + 8800 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn str_31(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8840, 80) + buf_set_byte(m, 8841, 82) + buf_set_byte(m, 8842, 79) + buf_set_byte(m, 8843, 68) + buf_set_byte(m, 8844, 85) + buf_set_byte(m, 8845, 67) + buf_set_byte(m, 8846, 84) + buf_set_byte(m, 8847, 32)) & 0 in
  let _z1 = (buf_set_byte(m, 8848, 115) + buf_set_byte(m, 8849, 48) + buf_set_byte(m, 8850, 61) + buf_set_byte(m, 8851, 0)) & 0 in
  m + 8840 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_32(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8856, 32) + buf_set_byte(m, 8857, 115) + buf_set_byte(m, 8858, 49) + buf_set_byte(m, 8859, 61) + buf_set_byte(m, 8860, 0)) & 0 in
  m + 8856 + ((_z0) & 0);

effect(mmap)
fn str_33(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8864, 32) + buf_set_byte(m, 8865, 99) + buf_set_byte(m, 8866, 48) + buf_set_byte(m, 8867, 61) + buf_set_byte(m, 8868, 0)) & 0 in
  m + 8864 + ((_z0) & 0);

effect(mmap)
fn str_34(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8872, 32) + buf_set_byte(m, 8873, 99) + buf_set_byte(m, 8874, 49) + buf_set_byte(m, 8875, 61) + buf_set_byte(m, 8876, 0)) & 0 in
  m + 8872 + ((_z0) & 0);

effect(mmap)
fn str_35(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8880, 32) + buf_set_byte(m, 8881, 99) + buf_set_byte(m, 8882, 50) + buf_set_byte(m, 8883, 61) + buf_set_byte(m, 8884, 0)) & 0 in
  m + 8880 + ((_z0) & 0);

effect(mmap)
fn str_36(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8888, 32) + buf_set_byte(m, 8889, 98) + buf_set_byte(m, 8890, 48) + buf_set_byte(m, 8891, 61) + buf_set_byte(m, 8892, 0)) & 0 in
  m + 8888 + ((_z0) & 0);

effect(mmap)
fn str_37(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8896, 32) + buf_set_byte(m, 8897, 98) + buf_set_byte(m, 8898, 49) + buf_set_byte(m, 8899, 61) + buf_set_byte(m, 8900, 48) + buf_set_byte(m, 8901, 10) + buf_set_byte(m, 8902, 0)) & 0 in
  m + 8896 + ((_z0) & 0);

effect(mmap)
fn str_38(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8904, 85) + buf_set_byte(m, 8905, 83) + buf_set_byte(m, 8906, 65) + buf_set_byte(m, 8907, 71) + buf_set_byte(m, 8908, 69) + buf_set_byte(m, 8909, 58) + buf_set_byte(m, 8910, 32) + buf_set_byte(m, 8911, 45)) & 0 in
  let _z1 = (buf_set_byte(m, 8912, 45) + buf_set_byte(m, 8913, 115) + buf_set_byte(m, 8914, 101) + buf_set_byte(m, 8915, 108) + buf_set_byte(m, 8916, 102) + buf_set_byte(m, 8917, 116) + buf_set_byte(m, 8918, 101) + buf_set_byte(m, 8919, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 8920, 116) + buf_set_byte(m, 8921, 32) + buf_set_byte(m, 8922, 124) + buf_set_byte(m, 8923, 32) + buf_set_byte(m, 8924, 118) + buf_set_byte(m, 8925, 97) + buf_set_byte(m, 8926, 108) + buf_set_byte(m, 8927, 105)) & 0 in
  let _z3 = (buf_set_byte(m, 8928, 100) + buf_set_byte(m, 8929, 97) + buf_set_byte(m, 8930, 116) + buf_set_byte(m, 8931, 101) + buf_set_byte(m, 8932, 32) + buf_set_byte(m, 8933, 46) + buf_set_byte(m, 8934, 46) + buf_set_byte(m, 8935, 46)) & 0 in
  let _z4 = (buf_set_byte(m, 8936, 32) + buf_set_byte(m, 8937, 124) + buf_set_byte(m, 8938, 32) + buf_set_byte(m, 8939, 112) + buf_set_byte(m, 8940, 114) + buf_set_byte(m, 8941, 101) + buf_set_byte(m, 8942, 118) + buf_set_byte(m, 8943, 105)) & 0 in
  let _z5 = (buf_set_byte(m, 8944, 101) + buf_set_byte(m, 8945, 119) + buf_set_byte(m, 8946, 32) + buf_set_byte(m, 8947, 46) + buf_set_byte(m, 8948, 46) + buf_set_byte(m, 8949, 46) + buf_set_byte(m, 8950, 32) + buf_set_byte(m, 8951, 124)) & 0 in
  let _z6 = (buf_set_byte(m, 8952, 32) + buf_set_byte(m, 8953, 99) + buf_set_byte(m, 8954, 104) + buf_set_byte(m, 8955, 101) + buf_set_byte(m, 8956, 99) + buf_set_byte(m, 8957, 107) + buf_set_byte(m, 8958, 111) + buf_set_byte(m, 8959, 117)) & 0 in
  let _z7 = (buf_set_byte(m, 8960, 116) + buf_set_byte(m, 8961, 32) + buf_set_byte(m, 8962, 46) + buf_set_byte(m, 8963, 46) + buf_set_byte(m, 8964, 46) + buf_set_byte(m, 8965, 32) + buf_set_byte(m, 8966, 124) + buf_set_byte(m, 8967, 32)) & 0 in
  let _z8 = (buf_set_byte(m, 8968, 97) + buf_set_byte(m, 8969, 102) + buf_set_byte(m, 8970, 102) + buf_set_byte(m, 8971, 105) + buf_set_byte(m, 8972, 110) + buf_set_byte(m, 8973, 101) + buf_set_byte(m, 8974, 32) + buf_set_byte(m, 8975, 46)) & 0 in
  let _z9 = (buf_set_byte(m, 8976, 46) + buf_set_byte(m, 8977, 46) + buf_set_byte(m, 8978, 32) + buf_set_byte(m, 8979, 124) + buf_set_byte(m, 8980, 32) + buf_set_byte(m, 8981, 119) + buf_set_byte(m, 8982, 105) + buf_set_byte(m, 8983, 116)) & 0 in
  let _z10 = (buf_set_byte(m, 8984, 110) + buf_set_byte(m, 8985, 101) + buf_set_byte(m, 8986, 115) + buf_set_byte(m, 8987, 115) + buf_set_byte(m, 8988, 32) + buf_set_byte(m, 8989, 46) + buf_set_byte(m, 8990, 46) + buf_set_byte(m, 8991, 46)) & 0 in
  let _z11 = (buf_set_byte(m, 8992, 32) + buf_set_byte(m, 8993, 124) + buf_set_byte(m, 8994, 32) + buf_set_byte(m, 8995, 112) + buf_set_byte(m, 8996, 114) + buf_set_byte(m, 8997, 111) + buf_set_byte(m, 8998, 100) + buf_set_byte(m, 8999, 117)) & 0 in
  let _z12 = (buf_set_byte(m, 9000, 99) + buf_set_byte(m, 9001, 116) + buf_set_byte(m, 9002, 32) + buf_set_byte(m, 9003, 46) + buf_set_byte(m, 9004, 46) + buf_set_byte(m, 9005, 46) + buf_set_byte(m, 9006, 10) + buf_set_byte(m, 9007, 0)) & 0 in
  m + 8904 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8 + _z9 + _z10 + _z11 + _z12) & 0);


effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 128 in
  let o1 = m + 256 in let o2 = m + 264 in let o3 = m + 272 in let o4 = m + 280 in
  let ac = count_argc(box) in
  (ac >= 2 && c_streq(box, argv_ptr(m, 1), str_0(m)) != 0) ?
    (let _ = wr_cstr(1, box, str_1(m)) in 0 + (_ & 0)) :
  (ac == 6 && c_streq(box, argv_ptr(m, 1), str_2(m)) != 0) ?
    (let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) & parse_i64_wrap(box, argv_ptr(m, 5), o4) in
     k == 0 ? (let _ = wr_cstr(1, box, str_3(m)) in 2 + (_ & 0)) :
     rd64le(o1, 0) == 0 ? (let _ = wr_cstr(1, box, str_4(m)) in 1 + (_ & 0)) :
     rd64le(o2, 0) == 0 ? (let _ = wr_cstr(1, box, str_5(m)) in 1 + (_ & 0)) :
     rd64le(o3, 0) != 0 ? (let _ = wr_cstr(1, box, str_6(m)) in 1 + (_ & 0)) :
     rd64le(o4, 0) != 0 ? (let _ = wr_cstr(1, box, str_7(m)) in 1 + (_ & 0)) :
     (let _ = wr_cstr(1, box, str_8(m)) in 0 + (_ & 0))) :
  (ac == 6 && c_streq(box, argv_ptr(m, 1), str_9(m)) != 0) ?
    (let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) & parse_i64_wrap(box, argv_ptr(m, 5), o4) in
     k == 0 ? (let _ = wr_cstr(1, box, str_3(m)) in 2 + (_ & 0)) :
     rd64le(o2, 0) != rd64le(o1, 0) ? (let _ = wr_cstr(1, box, str_10(m)) in 1 + (_ & 0)) :
     rd64le(o3, 0) == 0 ? (let _ = wr_cstr(1, box, str_11(m)) in 1 + (_ & 0)) :
     rd64le(o4, 0) == 0 ? (let _ = wr_cstr(1, box, str_12(m)) in 0 + (_ & 0)) :
     rd64le(o4, 0) == 1 ? (let _ = wr_cstr(1, box, str_13(m)) in 1 + (_ & 0)) :
     (let _ = wr_cstr(1, box, str_14(m)) in 1 + (_ & 0))) :
  (ac == 4 && c_streq(box, argv_ptr(m, 1), str_15(m)) != 0) ?
    (let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) in
     k == 0 ? (let _ = wr_cstr(1, box, str_3(m)) in 2 + (_ & 0)) :
     let b = rd64le(o1, 0) in let a = rd64le(o2, 0) in
     (let _0 = wr_cstr(1, box, str_16(m)) + wr_i64(1, box, tmp, a <= b ? (b - a) : b) + wr_cstr(1, box, str_17(m)) in 0 + (_0 & 0))) :
  (ac == 5 && c_streq(box, argv_ptr(m, 1), str_18(m)) != 0) ?
    (let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) in
     k == 0 ? (let _ = wr_cstr(1, box, str_3(m)) in 2 + (_ & 0)) :
     let g = rd64le(o1, 0) in let f = rd64le(o2, 0) in let x = rd64le(o3, 0) in
     (let _0 = wr_cstr(1, box, str_19(m)) + wr_i64(1, box, tmp, g - f) + wr_cstr(1, box, str_20(m)) + wr_i64(1, box, tmp, x * x - f) + wr_cstr(1, box, str_21(m)) + wr_i64(1, box, tmp, 5 * x) + wr_cstr(1, box, str_22(m)) + wr_i64(1, box, tmp, 2 * x) + wr_cstr(1, box, str_17(m)) in 0 + (_0 & 0))) :
  (ac == 4 && c_streq(box, argv_ptr(m, 1), str_23(m)) != 0) ?
    (let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) in
     let x = rd64le(o1, 0) in let h = rd64le(o2, 0) in
     (k == 0 || h < 0) ? (let _ = wr_cstr(1, box, str_3(m)) in 2 + (_ & 0)) :
     (let _0 = wr_cstr(1, box, str_24(m)) + wr_i64(1, box, tmp, x) + wr_cstr(1, box, str_25(m)) + wr_i64(1, box, tmp, h + 1) + wr_cstr(1, box, str_26(m)) + wr_i64(1, box, tmp, x) + wr_cstr(1, box, str_27(m)) + wr_i64(1, box, tmp, x >= 0 ? 1 : 0) + wr_cstr(1, box, str_28(m)) + wr_i64(1, box, tmp, x + 1) + wr_cstr(1, box, str_17(m)) in 0 + (_0 & 0))) :
  (ac == 4 && c_streq(box, argv_ptr(m, 1), str_29(m)) != 0) ?
    (let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) in
     k == 0 ? (let _ = wr_cstr(1, box, str_3(m)) in 2 + (_ & 0)) :
     let x = rd64le(o1, 0) in let y = rd64le(o2, 0) in
     x < 0 ? (let _ = wr_cstr(1, box, str_30(m)) in 1 + (_ & 0)) :
     (let _0 = wr_cstr(1, box, str_31(m)) + wr_i64(1, box, tmp, y - x) + wr_cstr(1, box, str_32(m)) + wr_i64(1, box, tmp, 2 * x - y) + wr_cstr(1, box, str_33(m)) + wr_i64(1, box, tmp, x) + wr_cstr(1, box, str_34(m)) + wr_i64(1, box, tmp, 2 * x) + wr_cstr(1, box, str_35(m)) + wr_i64(1, box, tmp, y - 2 * x) + wr_cstr(1, box, str_36(m)) + wr_i64(1, box, tmp, x) + wr_cstr(1, box, str_37(m)) in 0 + (_0 & 0))) :
  (let _ = wr_cstr(1, box, str_38(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  sys_exit(main_impl(m + (x & 0)));
