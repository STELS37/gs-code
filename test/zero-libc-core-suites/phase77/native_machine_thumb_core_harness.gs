// Pure-GS zero-libc port of phase77/native_machine_thumb_core_harness.c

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
  let _z1 = (buf_set_byte(m, 8216, 95) + buf_set_byte(m, 8217, 80) + buf_set_byte(m, 8218, 65) + buf_set_byte(m, 8219, 83) + buf_set_byte(m, 8220, 83) + buf_set_byte(m, 8221, 32) + buf_set_byte(m, 8222, 0)) & 0 in
  m + 8208 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_2(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8224, 47) + buf_set_byte(m, 8225, 56) + buf_set_byte(m, 8226, 10) + buf_set_byte(m, 8227, 0)) & 0 in
  m + 8224 + ((_z0) & 0);

effect(mmap)
fn str_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8232, 97) + buf_set_byte(m, 8233, 100) + buf_set_byte(m, 8234, 100) + buf_set_byte(m, 8235, 114) + buf_set_byte(m, 8236, 0)) & 0 in
  m + 8232 + ((_z0) & 0);

effect(mmap)
fn str_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8240, 69) + buf_set_byte(m, 8241, 82) + buf_set_byte(m, 8242, 82) + buf_set_byte(m, 8243, 10) + buf_set_byte(m, 8244, 0)) & 0 in
  m + 8240 + ((_z0) & 0);

effect(mmap)
fn str_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8248, 102) + buf_set_byte(m, 8249, 108) + buf_set_byte(m, 8250, 97) + buf_set_byte(m, 8251, 115) + buf_set_byte(m, 8252, 104) + buf_set_byte(m, 8253, 0)) & 0 in
  m + 8248 + ((_z0) & 0);

effect(mmap)
fn str_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8256, 115) + buf_set_byte(m, 8257, 114) + buf_set_byte(m, 8258, 97) + buf_set_byte(m, 8259, 109) + buf_set_byte(m, 8260, 0)) & 0 in
  m + 8256 + ((_z0) & 0);

effect(mmap)
fn str_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8264, 117) + buf_set_byte(m, 8265, 97) + buf_set_byte(m, 8266, 114) + buf_set_byte(m, 8267, 116) + buf_set_byte(m, 8268, 48) + buf_set_byte(m, 8269, 0)) & 0 in
  m + 8264 + ((_z0) & 0);

effect(mmap)
fn str_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8272, 105) + buf_set_byte(m, 8273, 110) + buf_set_byte(m, 8274, 118) + buf_set_byte(m, 8275, 97) + buf_set_byte(m, 8276, 108) + buf_set_byte(m, 8277, 105) + buf_set_byte(m, 8278, 100) + buf_set_byte(m, 8279, 0)) & 0 in
  m + 8272 + ((_z0) & 0);

effect(mmap)
fn str_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8280, 114) + buf_set_byte(m, 8281, 101) + buf_set_byte(m, 8282, 103) + buf_set_byte(m, 8283, 105) + buf_set_byte(m, 8284, 111) + buf_set_byte(m, 8285, 110) + buf_set_byte(m, 8286, 61) + buf_set_byte(m, 8287, 0)) & 0 in
  m + 8280 + ((_z0) & 0);

effect(mmap)
fn str_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8288, 32) + buf_set_byte(m, 8289, 118) + buf_set_byte(m, 8290, 111) + buf_set_byte(m, 8291, 108) + buf_set_byte(m, 8292, 97) + buf_set_byte(m, 8293, 116) + buf_set_byte(m, 8294, 105) + buf_set_byte(m, 8295, 108)) & 0 in
  let _z1 = (buf_set_byte(m, 8296, 101) + buf_set_byte(m, 8297, 61) + buf_set_byte(m, 8298, 0)) & 0 in
  m + 8288 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8304, 32) + buf_set_byte(m, 8305, 111) + buf_set_byte(m, 8306, 107) + buf_set_byte(m, 8307, 61) + buf_set_byte(m, 8308, 0)) & 0 in
  m + 8304 + ((_z0) & 0);

effect(mmap)
fn str_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8312, 10) + buf_set_byte(m, 8313, 0)) & 0 in
  m + 8312 + ((_z0) & 0);

effect(mmap)
fn str_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8320, 102) + buf_set_byte(m, 8321, 114) + buf_set_byte(m, 8322, 97) + buf_set_byte(m, 8323, 109) + buf_set_byte(m, 8324, 101) + buf_set_byte(m, 8325, 0)) & 0 in
  m + 8320 + ((_z0) & 0);

effect(mmap)
fn str_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8328, 98) + buf_set_byte(m, 8329, 97) + buf_set_byte(m, 8330, 108) + buf_set_byte(m, 8331, 97) + buf_set_byte(m, 8332, 110) + buf_set_byte(m, 8333, 99) + buf_set_byte(m, 8334, 101) + buf_set_byte(m, 8335, 100)) & 0 in
  let _z1 = (buf_set_byte(m, 8336, 61) + buf_set_byte(m, 8337, 0)) & 0 in
  m + 8328 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8344, 32) + buf_set_byte(m, 8345, 111) + buf_set_byte(m, 8346, 118) + buf_set_byte(m, 8347, 101) + buf_set_byte(m, 8348, 114) + buf_set_byte(m, 8349, 114) + buf_set_byte(m, 8350, 117) + buf_set_byte(m, 8351, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 8352, 61) + buf_set_byte(m, 8353, 0)) & 0 in
  m + 8344 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8360, 32) + buf_set_byte(m, 8361, 102) + buf_set_byte(m, 8362, 114) + buf_set_byte(m, 8363, 97) + buf_set_byte(m, 8364, 109) + buf_set_byte(m, 8365, 101) + buf_set_byte(m, 8366, 61) + buf_set_byte(m, 8367, 0)) & 0 in
  m + 8360 + ((_z0) & 0);

effect(mmap)
fn str_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8368, 32) + buf_set_byte(m, 8369, 114) + buf_set_byte(m, 8370, 119) + buf_set_byte(m, 8371, 61) + buf_set_byte(m, 8372, 0)) & 0 in
  m + 8368 + ((_z0) & 0);

effect(mmap)
fn str_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8376, 102) + buf_set_byte(m, 8377, 108) + buf_set_byte(m, 8378, 111) + buf_set_byte(m, 8379, 119) + buf_set_byte(m, 8380, 0)) & 0 in
  m + 8376 + ((_z0) & 0);

effect(mmap)
fn str_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8384, 101) + buf_set_byte(m, 8385, 120) + buf_set_byte(m, 8386, 97) + buf_set_byte(m, 8387, 99) + buf_set_byte(m, 8388, 116) + buf_set_byte(m, 8389, 0)) & 0 in
  m + 8384 + ((_z0) & 0);

effect(mmap)
fn str_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8392, 112) + buf_set_byte(m, 8393, 97) + buf_set_byte(m, 8394, 114) + buf_set_byte(m, 8395, 116) + buf_set_byte(m, 8396, 105) + buf_set_byte(m, 8397, 97) + buf_set_byte(m, 8398, 108) + buf_set_byte(m, 8399, 0)) & 0 in
  m + 8392 + ((_z0) & 0);

effect(mmap)
fn str_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8400, 110) + buf_set_byte(m, 8401, 111) + buf_set_byte(m, 8402, 110) + buf_set_byte(m, 8403, 101) + buf_set_byte(m, 8404, 0)) & 0 in
  m + 8400 + ((_z0) & 0);

effect(mmap)
fn str_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8408, 97) + buf_set_byte(m, 8409, 108) + buf_set_byte(m, 8410, 105) + buf_set_byte(m, 8411, 97) + buf_set_byte(m, 8412, 115) + buf_set_byte(m, 8413, 61) + buf_set_byte(m, 8414, 0)) & 0 in
  m + 8408 + ((_z0) & 0);

effect(mmap)
fn str_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8416, 32) + buf_set_byte(m, 8417, 102) + buf_set_byte(m, 8418, 111) + buf_set_byte(m, 8419, 114) + buf_set_byte(m, 8420, 119) + buf_set_byte(m, 8421, 97) + buf_set_byte(m, 8422, 114) + buf_set_byte(m, 8423, 100)) & 0 in
  let _z1 = (buf_set_byte(m, 8424, 61) + buf_set_byte(m, 8425, 0)) & 0 in
  m + 8416 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_24(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8432, 99) + buf_set_byte(m, 8433, 97) + buf_set_byte(m, 8434, 99) + buf_set_byte(m, 8435, 104) + buf_set_byte(m, 8436, 101) + buf_set_byte(m, 8437, 0)) & 0 in
  m + 8432 + ((_z0) & 0);

effect(mmap)
fn str_25(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8440, 116) + buf_set_byte(m, 8441, 97) + buf_set_byte(m, 8442, 114) + buf_set_byte(m, 8443, 103) + buf_set_byte(m, 8444, 101) + buf_set_byte(m, 8445, 116) + buf_set_byte(m, 8446, 61) + buf_set_byte(m, 8447, 0)) & 0 in
  m + 8440 + ((_z0) & 0);

effect(mmap)
fn str_26(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8448, 32) + buf_set_byte(m, 8449, 98) + buf_set_byte(m, 8450, 105) + buf_set_byte(m, 8451, 116) + buf_set_byte(m, 8452, 115) + buf_set_byte(m, 8453, 61) + buf_set_byte(m, 8454, 0)) & 0 in
  m + 8448 + ((_z0) & 0);

effect(mmap)
fn str_27(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8456, 32) + buf_set_byte(m, 8457, 107) + buf_set_byte(m, 8458, 101) + buf_set_byte(m, 8459, 121) + buf_set_byte(m, 8460, 61) + buf_set_byte(m, 8461, 0)) & 0 in
  m + 8456 + ((_z0) & 0);

effect(mmap)
fn str_28(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8464, 85) + buf_set_byte(m, 8465, 83) + buf_set_byte(m, 8466, 65) + buf_set_byte(m, 8467, 71) + buf_set_byte(m, 8468, 69) + buf_set_byte(m, 8469, 58) + buf_set_byte(m, 8470, 32) + buf_set_byte(m, 8471, 45)) & 0 in
  let _z1 = (buf_set_byte(m, 8472, 45) + buf_set_byte(m, 8473, 115) + buf_set_byte(m, 8474, 101) + buf_set_byte(m, 8475, 108) + buf_set_byte(m, 8476, 102) + buf_set_byte(m, 8477, 116) + buf_set_byte(m, 8478, 101) + buf_set_byte(m, 8479, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 8480, 116) + buf_set_byte(m, 8481, 32) + buf_set_byte(m, 8482, 124) + buf_set_byte(m, 8483, 32) + buf_set_byte(m, 8484, 97) + buf_set_byte(m, 8485, 100) + buf_set_byte(m, 8486, 100) + buf_set_byte(m, 8487, 114)) & 0 in
  let _z3 = (buf_set_byte(m, 8488, 32) + buf_set_byte(m, 8489, 60) + buf_set_byte(m, 8490, 97) + buf_set_byte(m, 8491, 100) + buf_set_byte(m, 8492, 100) + buf_set_byte(m, 8493, 114) + buf_set_byte(m, 8494, 62) + buf_set_byte(m, 8495, 32)) & 0 in
  let _z4 = (buf_set_byte(m, 8496, 60) + buf_set_byte(m, 8497, 98) + buf_set_byte(m, 8498, 121) + buf_set_byte(m, 8499, 116) + buf_set_byte(m, 8500, 101) + buf_set_byte(m, 8501, 115) + buf_set_byte(m, 8502, 62) + buf_set_byte(m, 8503, 32)) & 0 in
  let _z5 = (buf_set_byte(m, 8504, 60) + buf_set_byte(m, 8505, 114) + buf_set_byte(m, 8506, 124) + buf_set_byte(m, 8507, 119) + buf_set_byte(m, 8508, 124) + buf_set_byte(m, 8509, 120) + buf_set_byte(m, 8510, 62) + buf_set_byte(m, 8511, 32)) & 0 in
  let _z6 = (buf_set_byte(m, 8512, 124) + buf_set_byte(m, 8513, 32) + buf_set_byte(m, 8514, 102) + buf_set_byte(m, 8515, 114) + buf_set_byte(m, 8516, 97) + buf_set_byte(m, 8517, 109) + buf_set_byte(m, 8518, 101) + buf_set_byte(m, 8519, 32)) & 0 in
  let _z7 = (buf_set_byte(m, 8520, 60) + buf_set_byte(m, 8521, 112) + buf_set_byte(m, 8522, 117) + buf_set_byte(m, 8523, 115) + buf_set_byte(m, 8524, 104) + buf_set_byte(m, 8525, 62) + buf_set_byte(m, 8526, 32) + buf_set_byte(m, 8527, 60)) & 0 in
  let _z8 = (buf_set_byte(m, 8528, 112) + buf_set_byte(m, 8529, 111) + buf_set_byte(m, 8530, 112) + buf_set_byte(m, 8531, 62) + buf_set_byte(m, 8532, 32) + buf_set_byte(m, 8533, 60) + buf_set_byte(m, 8534, 109) + buf_set_byte(m, 8535, 97)) & 0 in
  let _z9 = (buf_set_byte(m, 8536, 120) + buf_set_byte(m, 8537, 95) + buf_set_byte(m, 8538, 111) + buf_set_byte(m, 8539, 102) + buf_set_byte(m, 8540, 102) + buf_set_byte(m, 8541, 62) + buf_set_byte(m, 8542, 32) + buf_set_byte(m, 8543, 60)) & 0 in
  let _z10 = (buf_set_byte(m, 8544, 119) + buf_set_byte(m, 8545, 62) + buf_set_byte(m, 8546, 32) + buf_set_byte(m, 8547, 60) + buf_set_byte(m, 8548, 114) + buf_set_byte(m, 8549, 62) + buf_set_byte(m, 8550, 32) + buf_set_byte(m, 8551, 124)) & 0 in
  let _z11 = (buf_set_byte(m, 8552, 32) + buf_set_byte(m, 8553, 102) + buf_set_byte(m, 8554, 108) + buf_set_byte(m, 8555, 111) + buf_set_byte(m, 8556, 119) + buf_set_byte(m, 8557, 32) + buf_set_byte(m, 8558, 60) + buf_set_byte(m, 8559, 119)) & 0 in
  let _z12 = (buf_set_byte(m, 8560, 111) + buf_set_byte(m, 8561, 62) + buf_set_byte(m, 8562, 32) + buf_set_byte(m, 8563, 60) + buf_set_byte(m, 8564, 119) + buf_set_byte(m, 8565, 108) + buf_set_byte(m, 8566, 62) + buf_set_byte(m, 8567, 32)) & 0 in
  let _z13 = (buf_set_byte(m, 8568, 60) + buf_set_byte(m, 8569, 114) + buf_set_byte(m, 8570, 111) + buf_set_byte(m, 8571, 62) + buf_set_byte(m, 8572, 32) + buf_set_byte(m, 8573, 60) + buf_set_byte(m, 8574, 114) + buf_set_byte(m, 8575, 108)) & 0 in
  let _z14 = (buf_set_byte(m, 8576, 62) + buf_set_byte(m, 8577, 32) + buf_set_byte(m, 8578, 60) + buf_set_byte(m, 8579, 98) + buf_set_byte(m, 8580, 97) + buf_set_byte(m, 8581, 114) + buf_set_byte(m, 8582, 62) + buf_set_byte(m, 8583, 32)) & 0 in
  let _z15 = (buf_set_byte(m, 8584, 60) + buf_set_byte(m, 8585, 118) + buf_set_byte(m, 8586, 111) + buf_set_byte(m, 8587, 108) + buf_set_byte(m, 8588, 62) + buf_set_byte(m, 8589, 32) + buf_set_byte(m, 8590, 124) + buf_set_byte(m, 8591, 32)) & 0 in
  let _z16 = (buf_set_byte(m, 8592, 99) + buf_set_byte(m, 8593, 97) + buf_set_byte(m, 8594, 99) + buf_set_byte(m, 8595, 104) + buf_set_byte(m, 8596, 101) + buf_set_byte(m, 8597, 32) + buf_set_byte(m, 8598, 60) + buf_set_byte(m, 8599, 116)) & 0 in
  let _z17 = (buf_set_byte(m, 8600, 105) + buf_set_byte(m, 8601, 100) + buf_set_byte(m, 8602, 62) + buf_set_byte(m, 8603, 32) + buf_set_byte(m, 8604, 60) + buf_set_byte(m, 8605, 51) + buf_set_byte(m, 8606, 50) + buf_set_byte(m, 8607, 124)) & 0 in
  let _z18 = (buf_set_byte(m, 8608, 54) + buf_set_byte(m, 8609, 52) + buf_set_byte(m, 8610, 62) + buf_set_byte(m, 8611, 32) + buf_set_byte(m, 8612, 60) + buf_set_byte(m, 8613, 104) + buf_set_byte(m, 8614, 97) + buf_set_byte(m, 8615, 115)) & 0 in
  let _z19 = (buf_set_byte(m, 8616, 104) + buf_set_byte(m, 8617, 62) + buf_set_byte(m, 8618, 10) + buf_set_byte(m, 8619, 0)) & 0 in
  m + 8464 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8 + _z9 + _z10 + _z11 + _z12 + _z13 + _z14 + _z15 + _z16 + _z17 + _z18 + _z19) & 0);


effect(mmap)
fn p77_hex_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let c = buf_byte(p, i) in
  c == 0 ? (let _ = wr64le(box, 16, i == 0 ? 2 : 1) in box + (_ & 0)) :
  let d = (c >= 48 && c <= 57) ? (c - 48) : (c >= 97 && c <= 102) ? (c - 87) : (c >= 65 && c <= 70) ? (c - 55) : -1 in
  d < 0 ? (let _ = wr64le(box, 16, 2) in box + (_ & 0)) :
  let v = rd64le(box, 8) in
  let max_sh = 1152921504606846975 in
  u_gt(v, max_sh) != 0 ? (let _ = wr64le(box, 16, 2) in box + (_ & 0)) :
  (let _ = wr64le(box, 8, (v << 4) | d) in box + (_ & 0));

effect(mmap)
fn parse_u64_hex(box:int, p:int, out_p:int) -> int =
  p == 0 || buf_byte(p, 0) == 0 ? 0 :
  (buf_byte(p, 0) == 48 && (buf_byte(p, 1) == 120 || buf_byte(p, 1) == 88)) ?
    (let sp = p + 2 in
     buf_byte(sp, 0) == 0 ? 0 :
     let _0 = wr64le(box, 0, sp) + wr64le(box, 8, 0) + wr64le(box, 16, 0) in
     let _1 = iterate(p77_hex_step, 32, box + (_0 & 0)) in
     let st = rd64le(box + (_1 & 0), 16) in
     let v = rd64le(box + (_1 & 0), 8) in
     st == 1 ? (let _2 = wr64le(out_p, 0, v) in 1 + (_2 & 0)) : 0) :
  parse_u64(box, p, out_p);

effect(mmap)
fn fnv_byte_step(box:int, i:int) -> int =
  let h = rd64le(box, 0) in
  let x = rd64le(box, 8) in
  let b = (x >> (i * 8)) & 255 in
  let h2 = (h ^ b) * 1099511628211 in
  let _ = wr64le(box, 0, h2) in
  box + (_ & 0);

effect(mmap)
fn fnv1a_3(box:int, a:int, b:int, c:int) -> int =
  let h0 = (0 - 3750763034362895579) in
  let _0 = wr64le(box, 0, h0) + wr64le(box, 8, a) in
  let _1 = iterate(fnv_byte_step, 8, box + (_0 & 0)) in
  let _2 = wr64le(box + (_1 & 0), 8, b) in
  let _3 = iterate(fnv_byte_step, 8, box + (_2 & 0)) in
  let _4 = wr64le(box + (_3 & 0), 8, c) in
  let _5 = iterate(fnv_byte_step, 8, box + (_4 & 0)) in
  rd64le(box + (_5 & 0), 0);

fn ranges_overlap(a:int, alen:int, b:int, blen:int) -> int =
  (alen == 0 || blen == 0) ? 0 :
  (u_lt(a + alen, a) != 0 || u_lt(b + blen, b) != 0) ? 1 :
  (u_lt(a, b + blen) != 0 && u_lt(b, a + alen) != 0) ? 1 : 0;

effect(mmap)
fn check_mps2(addr:int, bytes:int, perm:int, vol_p:int) -> int =
  let _z = wr64le(vol_p, 0, 0) in
  (bytes == 0 || u_lt(addr + bytes, addr) != 0) ? (0 + (_z & 0)) :
  (u_lt(addr, 4194304) != 0 && u_le(addr + bytes, 4194304) != 0) ?
    ((perm == 114 || perm == 120) ? 1 : 0) + (_z & 0) :
  (u_ge(addr, 536870912) != 0 && u_le(addr + bytes, 541065216) != 0) ?
    (((perm != 114 && perm != 119) || (bytes != 1 && bytes != 2 && bytes != 4 && bytes != 8) || (addr & (bytes - 1)) != 0) ? 0 : 2) + (_z & 0) :
  (u_ge(addr, 1073758208) != 0 && u_lt(addr, 1073758464) != 0) ?
    (let _v = wr64le(vol_p, 0, 1) in
     bytes != 4 ? (0 + ((_z + _v) & 0)) :
     (addr == 1073758208 && (perm == 114 || perm == 119)) ? (3 + ((_z + _v) & 0)) :
     (addr == 1073758216 && perm == 114) ? (3 + ((_z + _v) & 0)) : (0 + ((_z + _v) & 0))) :
  (0 + (_z & 0));

fn alias_kind(wo:int, wl:int, ro:int, rl:int) -> int =
  (wo == ro && wl == rl && wl != 0) ? 1 :
  ranges_overlap(wo, wl, ro, rl) != 0 ? 2 : 0;

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 128 in
  let o1 = m + 256 in
  let o2 = m + 264 in
  let o3 = m + 272 in
  let o4 = m + 280 in
  let o5 = m + 288 in
  let o6 = m + 296 in
  let vp = m + 304 in
  let ac = count_argc(box) in
  (ac >= 2 && c_streq(box, argv_ptr(m, 1), str_0(m)) != 0) ?
    (let c1 = (check_mps2(536870912, 4, 119, vp) == 2 && rd64le(vp, 0) == 0) ? 1 : 0 in
     let c2 = (check_mps2(1073758208, 4, 119, vp) == 3 && rd64le(vp, 0) == 1) ? 1 : 0 in
     let c3 = check_mps2(1073758212, 4, 119, vp) == 0 ? 1 : 0 in
     let c4 = (check_mps2(536870913, 4, 119, vp) == 0 && check_mps2(536870912, 2, 120, vp) == 0) ? 1 : 0 in
     let c5 = (ranges_overlap(0, 16, 8, 8) != 0 && ranges_overlap(0, 8, 8, 8) == 0) ? 1 : 0 in
     let c6 = (alias_kind(0, 4, 0, 4) == 1 && alias_kind(2, 2, 0, 4) == 2 && alias_kind(0, 4, 8, 4) == 0) ? 1 : 0 in
     let kx = fnv1a_3(box, 1, 64, 4660) in
     let ka = fnv1a_3(box, 2, 32, 4660) in
     let k6 = fnv1a_3(box, 2, 64, 4660) in
     let c7 = (kx != ka && ka != k6 && ka == fnv1a_3(box, 2, 32, 4660)) ? 1 : 0 in
     let c8 = 1 in
     let ok = c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 in
     let _0 = wr_cstr(1, box, str_1(m)) + wr_u64(1, box, tmp, ok) + wr_cstr(1, box, str_2(m)) in
     (ok == 8 ? 0 : 1) + (_0 & 0)) :
  (ac == 5 && c_streq(box, argv_ptr(m, 1), str_3(m)) != 0) ?
    (let k1 = parse_u64_hex(box, argv_ptr(m, 2), o1) in
     let k2 = parse_u64_hex(box, argv_ptr(m, 3), o2) in
     let pl = c_strlen(box, argv_ptr(m, 4)) in
     (k1 == 0 || k2 == 0 || pl != 1) ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let perm = buf_byte(argv_ptr(m, 4), 0) in
     (perm != 114 && perm != 119 && perm != 120) ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let reg = check_mps2(rd64le(o1, 0), rd64le(o2, 0), perm, vp) in
     let nm = reg == 1 ? str_5(m) : reg == 2 ? str_6(m) : reg == 3 ? str_7(m) : str_8(m) in
     let _0 = wr_cstr(1, box, str_9(m)) + wr_cstr(1, box, nm) + wr_cstr(1, box, str_10(m)) + wr_u64(1, box, tmp, rd64le(vp, 0)) + wr_cstr(1, box, str_11(m)) + wr_u64(1, box, tmp, reg != 0 ? 1 : 0) + wr_cstr(1, box, str_12(m)) in
     (reg != 0 ? 0 : 2) + (_0 & 0)) :
  (ac == 7 && c_streq(box, argv_ptr(m, 1), str_13(m)) != 0) ?
    (let k = parse_u64_hex(box, argv_ptr(m, 2), o1) & parse_u64_hex(box, argv_ptr(m, 3), o2) & parse_u64_hex(box, argv_ptr(m, 4), o3) & parse_u64_hex(box, argv_ptr(m, 5), o4) & parse_u64_hex(box, argv_ptr(m, 6), o5) in
     k == 0 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let push = rd64le(o1, 0) in
     let pop = rd64le(o2, 0) in
     let mo = rd64le(o3, 0) in
     let w = rd64le(o4, 0) in
     let r = rd64le(o5, 0) in
     let bal = (push == pop && (push & 3) == 0) ? 1 : 0 in
     let ovr = (w + r != 0 && u_gt(mo + 4, push) != 0) ? 1 : 0 in
     let _0 = wr_cstr(1, box, str_14(m)) + wr_u64(1, box, tmp, bal) + wr_cstr(1, box, str_15(m)) + wr_u64(1, box, tmp, ovr) + wr_cstr(1, box, str_16(m)) + wr_u64(1, box, tmp, push) + wr_cstr(1, box, str_17(m)) + wr_u64(1, box, tmp, w + r) + wr_cstr(1, box, str_12(m)) in
     (bal != 0 && ovr == 0 ? 0 : 2) + (_0 & 0)) :
  (ac == 8 && c_streq(box, argv_ptr(m, 1), str_18(m)) != 0) ?
    (let k = parse_u64_hex(box, argv_ptr(m, 2), o1) & parse_u64_hex(box, argv_ptr(m, 3), o2) & parse_u64_hex(box, argv_ptr(m, 4), o3) & parse_u64_hex(box, argv_ptr(m, 5), o4) & parse_u64_hex(box, argv_ptr(m, 6), o5) & parse_u64_hex(box, argv_ptr(m, 7), o6) in
     (k == 0 || u_gt(rd64le(o5, 0), 1) != 0 || u_gt(rd64le(o6, 0), 1) != 0) ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let ak = alias_kind(rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0), rd64le(o4, 0)) in
     let fwd = (ak == 1 && rd64le(o5, 0) == 0 && rd64le(o6, 0) == 0) ? 1 : 0 in
     let an = ak == 1 ? str_19(m) : ak == 2 ? str_20(m) : str_21(m) in
     let _0 = wr_cstr(1, box, str_22(m)) + wr_cstr(1, box, an) + wr_cstr(1, box, str_23(m)) + wr_u64(1, box, tmp, fwd) + wr_cstr(1, box, str_12(m)) in
     0 + (_0 & 0)) :
  (ac == 5 && c_streq(box, argv_ptr(m, 1), str_24(m)) != 0) ?
    (let k = parse_u64_hex(box, argv_ptr(m, 2), o1) & parse_u64_hex(box, argv_ptr(m, 3), o2) & parse_u64_hex(box, argv_ptr(m, 4), o3) in
     let bits = rd64le(o2, 0) in
     (k == 0 || (bits != 32 && bits != 64)) ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let key = fnv1a_3(box, rd64le(o1, 0), bits, rd64le(o3, 0)) in
     let _0 = wr_cstr(1, box, str_25(m)) + wr_u64(1, box, tmp, rd64le(o1, 0)) + wr_cstr(1, box, str_26(m)) + wr_u64(1, box, tmp, bits) + wr_cstr(1, box, str_27(m)) + wr_u64(1, box, tmp, key) + wr_cstr(1, box, str_12(m)) in
     0 + (_0 & 0)) :
  (let _ = wr_cstr(1, box, str_28(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  sys_exit(main_impl(m + (x & 0)));
