// Pure-GS zero-libc port of phase57/native_recurrence_state_core_harness.c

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
  let _z2 = (buf_set_byte(m, 8224, 116) + buf_set_byte(m, 8225, 105) + buf_set_byte(m, 8226, 118) + buf_set_byte(m, 8227, 101) + buf_set_byte(m, 8228, 95) + buf_set_byte(m, 8229, 114) + buf_set_byte(m, 8230, 101) + buf_set_byte(m, 8231, 99)) & 0 in
  let _z3 = (buf_set_byte(m, 8232, 117) + buf_set_byte(m, 8233, 114) + buf_set_byte(m, 8234, 114) + buf_set_byte(m, 8235, 101) + buf_set_byte(m, 8236, 110) + buf_set_byte(m, 8237, 99) + buf_set_byte(m, 8238, 101) + buf_set_byte(m, 8239, 95)) & 0 in
  let _z4 = (buf_set_byte(m, 8240, 115) + buf_set_byte(m, 8241, 116) + buf_set_byte(m, 8242, 97) + buf_set_byte(m, 8243, 116) + buf_set_byte(m, 8244, 101) + buf_set_byte(m, 8245, 61) + buf_set_byte(m, 8246, 56) + buf_set_byte(m, 8247, 47)) & 0 in
  let _z5 = (buf_set_byte(m, 8248, 56) + buf_set_byte(m, 8249, 10) + buf_set_byte(m, 8250, 0)) & 0 in
  m + 8208 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn str_2(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8256, 112) + buf_set_byte(m, 8257, 111) + buf_set_byte(m, 8258, 108) + buf_set_byte(m, 8259, 121) + buf_set_byte(m, 8260, 0)) & 0 in
  m + 8256 + ((_z0) & 0);

effect(mmap)
fn str_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8264, 69) + buf_set_byte(m, 8265, 82) + buf_set_byte(m, 8266, 82) + buf_set_byte(m, 8267, 79) + buf_set_byte(m, 8268, 82) + buf_set_byte(m, 8269, 32) + buf_set_byte(m, 8270, 105) + buf_set_byte(m, 8271, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 8272, 118) + buf_set_byte(m, 8273, 97) + buf_set_byte(m, 8274, 108) + buf_set_byte(m, 8275, 105) + buf_set_byte(m, 8276, 100) + buf_set_byte(m, 8277, 32) + buf_set_byte(m, 8278, 110) + buf_set_byte(m, 8279, 32)) & 0 in
  let _z2 = (buf_set_byte(m, 8280, 40) + buf_set_byte(m, 8281, 109) + buf_set_byte(m, 8282, 97) + buf_set_byte(m, 8283, 120) + buf_set_byte(m, 8284, 32) + buf_set_byte(m, 8285, 53) + buf_set_byte(m, 8286, 48) + buf_set_byte(m, 8287, 41)) & 0 in
  let _z3 = (buf_set_byte(m, 8288, 10) + buf_set_byte(m, 8289, 0)) & 0 in
  m + 8264 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn str_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8296, 80) + buf_set_byte(m, 8297, 79) + buf_set_byte(m, 8298, 76) + buf_set_byte(m, 8299, 89) + buf_set_byte(m, 8300, 32) + buf_set_byte(m, 8301, 84) + buf_set_byte(m, 8302, 61) + buf_set_byte(m, 8303, 0)) & 0 in
  m + 8296 + ((_z0) & 0);

effect(mmap)
fn str_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8304, 32) + buf_set_byte(m, 8305, 67) + buf_set_byte(m, 8306, 61) + buf_set_byte(m, 8307, 0)) & 0 in
  m + 8304 + ((_z0) & 0);

effect(mmap)
fn str_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8312, 32) + buf_set_byte(m, 8313, 83) + buf_set_byte(m, 8314, 50) + buf_set_byte(m, 8315, 61) + buf_set_byte(m, 8316, 0)) & 0 in
  m + 8312 + ((_z0) & 0);

effect(mmap)
fn str_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8320, 32) + buf_set_byte(m, 8321, 83) + buf_set_byte(m, 8322, 52) + buf_set_byte(m, 8323, 61) + buf_set_byte(m, 8324, 0)) & 0 in
  m + 8320 + ((_z0) & 0);

effect(mmap)
fn str_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8328, 32) + buf_set_byte(m, 8329, 99) + buf_set_byte(m, 8330, 97) + buf_set_byte(m, 8331, 115) + buf_set_byte(m, 8332, 99) + buf_set_byte(m, 8333, 97) + buf_set_byte(m, 8334, 100) + buf_set_byte(m, 8335, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8336, 61) + buf_set_byte(m, 8337, 0)) & 0 in
  m + 8328 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8344, 10) + buf_set_byte(m, 8345, 0)) & 0 in
  m + 8344 + ((_z0) & 0);

effect(mmap)
fn str_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8352, 109) + buf_set_byte(m, 8353, 111) + buf_set_byte(m, 8354, 116) + buf_set_byte(m, 8355, 105) + buf_set_byte(m, 8356, 111) + buf_set_byte(m, 8357, 110) + buf_set_byte(m, 8358, 0)) & 0 in
  m + 8352 + ((_z0) & 0);

effect(mmap)
fn str_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8360, 69) + buf_set_byte(m, 8361, 82) + buf_set_byte(m, 8362, 82) + buf_set_byte(m, 8363, 79) + buf_set_byte(m, 8364, 82) + buf_set_byte(m, 8365, 32) + buf_set_byte(m, 8366, 105) + buf_set_byte(m, 8367, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 8368, 118) + buf_set_byte(m, 8369, 97) + buf_set_byte(m, 8370, 108) + buf_set_byte(m, 8371, 105) + buf_set_byte(m, 8372, 100) + buf_set_byte(m, 8373, 32) + buf_set_byte(m, 8374, 97) + buf_set_byte(m, 8375, 114)) & 0 in
  let _z2 = (buf_set_byte(m, 8376, 103) + buf_set_byte(m, 8377, 115) + buf_set_byte(m, 8378, 10) + buf_set_byte(m, 8379, 0)) & 0 in
  m + 8360 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8384, 77) + buf_set_byte(m, 8385, 79) + buf_set_byte(m, 8386, 84) + buf_set_byte(m, 8387, 73) + buf_set_byte(m, 8388, 79) + buf_set_byte(m, 8389, 78) + buf_set_byte(m, 8390, 32) + buf_set_byte(m, 8391, 112)) & 0 in
  let _z1 = (buf_set_byte(m, 8392, 111) + buf_set_byte(m, 8393, 115) + buf_set_byte(m, 8394, 61) + buf_set_byte(m, 8395, 0)) & 0 in
  m + 8384 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8400, 32) + buf_set_byte(m, 8401, 118) + buf_set_byte(m, 8402, 101) + buf_set_byte(m, 8403, 108) + buf_set_byte(m, 8404, 61) + buf_set_byte(m, 8405, 0)) & 0 in
  m + 8400 + ((_z0) & 0);

effect(mmap)
fn str_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8408, 97) + buf_set_byte(m, 8409, 108) + buf_set_byte(m, 8410, 116) + buf_set_byte(m, 8411, 0)) & 0 in
  m + 8408 + ((_z0) & 0);

effect(mmap)
fn str_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8416, 65) + buf_set_byte(m, 8417, 76) + buf_set_byte(m, 8418, 84) + buf_set_byte(m, 8419, 32) + buf_set_byte(m, 8420, 118) + buf_set_byte(m, 8421, 97) + buf_set_byte(m, 8422, 108) + buf_set_byte(m, 8423, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 8424, 0)) & 0 in
  m + 8416 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8432, 114) + buf_set_byte(m, 8433, 101) + buf_set_byte(m, 8434, 115) + buf_set_byte(m, 8435, 101) + buf_set_byte(m, 8436, 116) + buf_set_byte(m, 8437, 0)) & 0 in
  m + 8432 + ((_z0) & 0);

effect(mmap)
fn str_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8440, 82) + buf_set_byte(m, 8441, 69) + buf_set_byte(m, 8442, 83) + buf_set_byte(m, 8443, 69) + buf_set_byte(m, 8444, 84) + buf_set_byte(m, 8445, 32) + buf_set_byte(m, 8446, 118) + buf_set_byte(m, 8447, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8448, 108) + buf_set_byte(m, 8449, 61) + buf_set_byte(m, 8450, 0)) & 0 in
  m + 8440 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8456, 105) + buf_set_byte(m, 8457, 110) + buf_set_byte(m, 8458, 118) + buf_set_byte(m, 8459, 111) + buf_set_byte(m, 8460, 108) + buf_set_byte(m, 8461, 117) + buf_set_byte(m, 8462, 116) + buf_set_byte(m, 8463, 105)) & 0 in
  let _z1 = (buf_set_byte(m, 8464, 111) + buf_set_byte(m, 8465, 110) + buf_set_byte(m, 8466, 0)) & 0 in
  m + 8456 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8472, 73) + buf_set_byte(m, 8473, 78) + buf_set_byte(m, 8474, 86) + buf_set_byte(m, 8475, 32) + buf_set_byte(m, 8476, 120) + buf_set_byte(m, 8477, 61) + buf_set_byte(m, 8478, 0)) & 0 in
  m + 8472 + ((_z0) & 0);

effect(mmap)
fn str_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8480, 32) + buf_set_byte(m, 8481, 121) + buf_set_byte(m, 8482, 61) + buf_set_byte(m, 8483, 0)) & 0 in
  m + 8480 + ((_z0) & 0);

effect(mmap)
fn str_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8488, 114) + buf_set_byte(m, 8489, 111) + buf_set_byte(m, 8490, 116) + buf_set_byte(m, 8491, 97) + buf_set_byte(m, 8492, 116) + buf_set_byte(m, 8493, 101) + buf_set_byte(m, 8494, 0)) & 0 in
  m + 8488 + ((_z0) & 0);

effect(mmap)
fn str_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8496, 82) + buf_set_byte(m, 8497, 79) + buf_set_byte(m, 8498, 84) + buf_set_byte(m, 8499, 32) + buf_set_byte(m, 8500, 115) + buf_set_byte(m, 8501, 48) + buf_set_byte(m, 8502, 61) + buf_set_byte(m, 8503, 0)) & 0 in
  m + 8496 + ((_z0) & 0);

effect(mmap)
fn str_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8504, 32) + buf_set_byte(m, 8505, 115) + buf_set_byte(m, 8506, 49) + buf_set_byte(m, 8507, 61) + buf_set_byte(m, 8508, 0)) & 0 in
  m + 8504 + ((_z0) & 0);

effect(mmap)
fn str_24(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8512, 32) + buf_set_byte(m, 8513, 115) + buf_set_byte(m, 8514, 50) + buf_set_byte(m, 8515, 61) + buf_set_byte(m, 8516, 0)) & 0 in
  m + 8512 + ((_z0) & 0);

effect(mmap)
fn str_25(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8520, 85) + buf_set_byte(m, 8521, 83) + buf_set_byte(m, 8522, 65) + buf_set_byte(m, 8523, 71) + buf_set_byte(m, 8524, 69) + buf_set_byte(m, 8525, 58) + buf_set_byte(m, 8526, 32) + buf_set_byte(m, 8527, 45)) & 0 in
  let _z1 = (buf_set_byte(m, 8528, 45) + buf_set_byte(m, 8529, 115) + buf_set_byte(m, 8530, 101) + buf_set_byte(m, 8531, 108) + buf_set_byte(m, 8532, 102) + buf_set_byte(m, 8533, 116) + buf_set_byte(m, 8534, 101) + buf_set_byte(m, 8535, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 8536, 116) + buf_set_byte(m, 8537, 32) + buf_set_byte(m, 8538, 124) + buf_set_byte(m, 8539, 32) + buf_set_byte(m, 8540, 112) + buf_set_byte(m, 8541, 111) + buf_set_byte(m, 8542, 108) + buf_set_byte(m, 8543, 121)) & 0 in
  let _z3 = (buf_set_byte(m, 8544, 32) + buf_set_byte(m, 8545, 46) + buf_set_byte(m, 8546, 46) + buf_set_byte(m, 8547, 46) + buf_set_byte(m, 8548, 32) + buf_set_byte(m, 8549, 124) + buf_set_byte(m, 8550, 32) + buf_set_byte(m, 8551, 109)) & 0 in
  let _z4 = (buf_set_byte(m, 8552, 111) + buf_set_byte(m, 8553, 116) + buf_set_byte(m, 8554, 105) + buf_set_byte(m, 8555, 111) + buf_set_byte(m, 8556, 110) + buf_set_byte(m, 8557, 32) + buf_set_byte(m, 8558, 46) + buf_set_byte(m, 8559, 46)) & 0 in
  let _z5 = (buf_set_byte(m, 8560, 46) + buf_set_byte(m, 8561, 32) + buf_set_byte(m, 8562, 124) + buf_set_byte(m, 8563, 32) + buf_set_byte(m, 8564, 97) + buf_set_byte(m, 8565, 108) + buf_set_byte(m, 8566, 116) + buf_set_byte(m, 8567, 32)) & 0 in
  let _z6 = (buf_set_byte(m, 8568, 46) + buf_set_byte(m, 8569, 46) + buf_set_byte(m, 8570, 46) + buf_set_byte(m, 8571, 32) + buf_set_byte(m, 8572, 124) + buf_set_byte(m, 8573, 32) + buf_set_byte(m, 8574, 114) + buf_set_byte(m, 8575, 101)) & 0 in
  let _z7 = (buf_set_byte(m, 8576, 115) + buf_set_byte(m, 8577, 101) + buf_set_byte(m, 8578, 116) + buf_set_byte(m, 8579, 32) + buf_set_byte(m, 8580, 46) + buf_set_byte(m, 8581, 46) + buf_set_byte(m, 8582, 46) + buf_set_byte(m, 8583, 32)) & 0 in
  let _z8 = (buf_set_byte(m, 8584, 124) + buf_set_byte(m, 8585, 32) + buf_set_byte(m, 8586, 105) + buf_set_byte(m, 8587, 110) + buf_set_byte(m, 8588, 118) + buf_set_byte(m, 8589, 111) + buf_set_byte(m, 8590, 108) + buf_set_byte(m, 8591, 117)) & 0 in
  let _z9 = (buf_set_byte(m, 8592, 116) + buf_set_byte(m, 8593, 105) + buf_set_byte(m, 8594, 111) + buf_set_byte(m, 8595, 110) + buf_set_byte(m, 8596, 32) + buf_set_byte(m, 8597, 46) + buf_set_byte(m, 8598, 46) + buf_set_byte(m, 8599, 46)) & 0 in
  let _z10 = (buf_set_byte(m, 8600, 32) + buf_set_byte(m, 8601, 124) + buf_set_byte(m, 8602, 32) + buf_set_byte(m, 8603, 114) + buf_set_byte(m, 8604, 111) + buf_set_byte(m, 8605, 116) + buf_set_byte(m, 8606, 97) + buf_set_byte(m, 8607, 116)) & 0 in
  let _z11 = (buf_set_byte(m, 8608, 101) + buf_set_byte(m, 8609, 32) + buf_set_byte(m, 8610, 46) + buf_set_byte(m, 8611, 46) + buf_set_byte(m, 8612, 46) + buf_set_byte(m, 8613, 10) + buf_set_byte(m, 8614, 0)) & 0 in
  m + 8520 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8 + _z9 + _z10 + _z11) & 0);


fn tri_T(n:int) -> int = n <= 1 ? 0 : (n * (n - 1)) / 2;
fn binom_C(n:int) -> int = n <= 2 ? 0 : (n * (n - 1) * (n - 2)) / 6;
fn sum_S2(n:int) -> int = n <= 1 ? 0 : (n * (n - 1) * (2 * n - 1)) / 6;
fn sum_S4(n:int) -> int =
  n <= 1 ? 0 : (((n * (n - 1) * (2 * n - 1)) / 6) * (3 * n * n - 3 * n - 1)) / 5;
fn cascade_sum(n:int) -> int =
  n <= 1 ? 0 : (2 * sum_S4(n) - 3 * tri_T(n) * tri_T(n) + sum_S2(n)) / 6;
fn alt_fn(n:int, x:int) -> int = (n > 0 && (n & 1) != 0) ? (0 - x) : x;
fn reset_fn(n:int, x:int, y:int, c:int) -> int = n < 1 ? y : n == 1 ? c * x * x : 0;

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 128 in
  let o1 = m + 256 in
  let o2 = m + 264 in
  let o3 = m + 272 in
  let o4 = m + 280 in
  let ac = count_argc(box) in
  (ac >= 2 && c_streq(box, argv_ptr(m, 1), str_0(m)) != 0) ?
    (let _ = wr_cstr(1, box, str_1(m)) in 0 + (_ & 0)) :
  (ac == 3 && c_streq(box, argv_ptr(m, 1), str_2(m)) != 0) ?
    (let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) in
     let n = rd64le(o1, 0) in
     (k == 0 || n > 50) ? (let _ = wr_cstr(1, box, str_3(m)) in 2 + (_ & 0)) :
     let _0 = wr_cstr(1, box, str_4(m)) + wr_i64(1, box, tmp, tri_T(n)) + wr_cstr(1, box, str_5(m)) + wr_i64(1, box, tmp, binom_C(n)) + wr_cstr(1, box, str_6(m)) + wr_i64(1, box, tmp, sum_S2(n)) + wr_cstr(1, box, str_7(m)) + wr_i64(1, box, tmp, sum_S4(n)) + wr_cstr(1, box, str_8(m)) + wr_i64(1, box, tmp, cascade_sum(n)) + wr_cstr(1, box, str_9(m)) in
     0 + (_0 & 0)) :
  (ac == 4 && c_streq(box, argv_ptr(m, 1), str_10(m)) != 0) ?
    (let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) in
     let n = rd64le(o1, 0) in
     let c = rd64le(o2, 0) in
     (k == 0 || n > 1000000) ? (let _ = wr_cstr(1, box, str_11(m)) in 2 + (_ & 0)) :
     let nn = n < 0 ? 0 : n in
     let _0 = wr_cstr(1, box, str_12(m)) + wr_i64(1, box, tmp, c * tri_T(nn)) + wr_cstr(1, box, str_13(m)) + wr_i64(1, box, tmp, c * nn) + wr_cstr(1, box, str_9(m)) in
     0 + (_0 & 0)) :
  (ac == 4 && c_streq(box, argv_ptr(m, 1), str_14(m)) != 0) ?
    (let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) in
     k == 0 ? (let _ = wr_cstr(1, box, str_11(m)) in 2 + (_ & 0)) :
     let _0 = wr_cstr(1, box, str_15(m)) + wr_i64(1, box, tmp, alt_fn(rd64le(o1, 0), rd64le(o2, 0))) + wr_cstr(1, box, str_9(m)) in
     0 + (_0 & 0)) :
  (ac == 6 && c_streq(box, argv_ptr(m, 1), str_16(m)) != 0) ?
    (let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) & parse_i64_wrap(box, argv_ptr(m, 5), o4) in
     k == 0 ? (let _ = wr_cstr(1, box, str_11(m)) in 2 + (_ & 0)) :
     let _0 = wr_cstr(1, box, str_17(m)) + wr_i64(1, box, tmp, reset_fn(rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0), rd64le(o4, 0))) + wr_cstr(1, box, str_9(m)) in
     0 + (_0 & 0)) :
  (ac == 6 && c_streq(box, argv_ptr(m, 1), str_18(m)) != 0) ?
    (let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) & parse_i64_wrap(box, argv_ptr(m, 5), o4) in
     k == 0 ? (let _ = wr_cstr(1, box, str_11(m)) in 2 + (_ & 0)) :
     let n = rd64le(o1, 0) in
     let x = rd64le(o2, 0) in
     let y = rd64le(o3, 0) in
     let c = rd64le(o4, 0) in
     let odd = (n > 0 && (n & 1) != 0) ? 1 : 0 in
     let ox = odd != 0 ? (0 - x) : x in
     let oy = odd != 0 ? (c * x * x - y) : y in
     let _0 = wr_cstr(1, box, str_19(m)) + wr_i64(1, box, tmp, ox) + wr_cstr(1, box, str_20(m)) + wr_i64(1, box, tmp, oy) + wr_cstr(1, box, str_9(m)) in
     0 + (_0 & 0)) :
  (ac == 6 && c_streq(box, argv_ptr(m, 1), str_21(m)) != 0) ?
    (let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) & parse_i64_wrap(box, argv_ptr(m, 5), o4) in
     k == 0 ? (let _ = wr_cstr(1, box, str_11(m)) in 2 + (_ & 0)) :
     let n = rd64le(o1, 0) in
     let s0 = rd64le(o2, 0) in
     let s1 = rd64le(o3, 0) in
     let s2 = rd64le(o4, 0) in
     let sh = n > 0 ? (n % 3) : 0 in
     let r0 = sh == 0 ? s0 : sh == 1 ? s1 : s2 in
     let r1 = sh == 0 ? s1 : sh == 1 ? s2 : s0 in
     let r2 = sh == 0 ? s2 : sh == 1 ? s0 : s1 in
     let _0 = wr_cstr(1, box, str_22(m)) + wr_i64(1, box, tmp, r0) + wr_cstr(1, box, str_23(m)) + wr_i64(1, box, tmp, r1) + wr_cstr(1, box, str_24(m)) + wr_i64(1, box, tmp, r2) + wr_cstr(1, box, str_9(m)) in
     0 + (_0 & 0)) :
  (let _ = wr_cstr(1, box, str_25(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  sys_exit(main_impl(m + (x & 0)));
