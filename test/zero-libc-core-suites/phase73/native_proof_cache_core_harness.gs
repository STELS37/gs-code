// Pure-GS zero-libc port of phase73/native_proof_cache_core_harness.c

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
  let _z0 = (buf_set_byte(m, 8192, 112) + buf_set_byte(m, 8193, 114) + buf_set_byte(m, 8194, 111) + buf_set_byte(m, 8195, 118) + buf_set_byte(m, 8196, 101) + buf_set_byte(m, 8197, 110) + buf_set_byte(m, 8198, 0)) & 0 in
  m + 8192 + ((_z0) & 0);

effect(mmap)
fn str_1(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8200, 102) + buf_set_byte(m, 8201, 97) + buf_set_byte(m, 8202, 105) + buf_set_byte(m, 8203, 108) + buf_set_byte(m, 8204, 101) + buf_set_byte(m, 8205, 100) + buf_set_byte(m, 8206, 0)) & 0 in
  m + 8200 + ((_z0) & 0);

effect(mmap)
fn str_2(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8208, 117) + buf_set_byte(m, 8209, 110) + buf_set_byte(m, 8210, 99) + buf_set_byte(m, 8211, 104) + buf_set_byte(m, 8212, 101) + buf_set_byte(m, 8213, 99) + buf_set_byte(m, 8214, 107) + buf_set_byte(m, 8215, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8216, 100) + buf_set_byte(m, 8217, 0)) & 0 in
  m + 8208 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8224, 69) + buf_set_byte(m, 8225, 82) + buf_set_byte(m, 8226, 82) + buf_set_byte(m, 8227, 61) + buf_set_byte(m, 8228, 109) + buf_set_byte(m, 8229, 105) + buf_set_byte(m, 8230, 115) + buf_set_byte(m, 8231, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 8232, 105) + buf_set_byte(m, 8233, 110) + buf_set_byte(m, 8234, 103) + buf_set_byte(m, 8235, 95) + buf_set_byte(m, 8236, 99) + buf_set_byte(m, 8237, 109) + buf_set_byte(m, 8238, 100) + buf_set_byte(m, 8239, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 8240, 0)) & 0 in
  m + 8224 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8248, 45) + buf_set_byte(m, 8249, 45) + buf_set_byte(m, 8250, 115) + buf_set_byte(m, 8251, 101) + buf_set_byte(m, 8252, 108) + buf_set_byte(m, 8253, 102) + buf_set_byte(m, 8254, 116) + buf_set_byte(m, 8255, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8256, 115) + buf_set_byte(m, 8257, 116) + buf_set_byte(m, 8258, 0)) & 0 in
  m + 8248 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8264, 83) + buf_set_byte(m, 8265, 69) + buf_set_byte(m, 8266, 76) + buf_set_byte(m, 8267, 70) + buf_set_byte(m, 8268, 84) + buf_set_byte(m, 8269, 69) + buf_set_byte(m, 8270, 83) + buf_set_byte(m, 8271, 84)) & 0 in
  let _z1 = (buf_set_byte(m, 8272, 95) + buf_set_byte(m, 8273, 80) + buf_set_byte(m, 8274, 65) + buf_set_byte(m, 8275, 83) + buf_set_byte(m, 8276, 83) + buf_set_byte(m, 8277, 32) + buf_set_byte(m, 8278, 110) + buf_set_byte(m, 8279, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 8280, 116) + buf_set_byte(m, 8281, 105) + buf_set_byte(m, 8282, 118) + buf_set_byte(m, 8283, 101) + buf_set_byte(m, 8284, 95) + buf_set_byte(m, 8285, 112) + buf_set_byte(m, 8286, 114) + buf_set_byte(m, 8287, 111)) & 0 in
  let _z3 = (buf_set_byte(m, 8288, 111) + buf_set_byte(m, 8289, 102) + buf_set_byte(m, 8290, 95) + buf_set_byte(m, 8291, 99) + buf_set_byte(m, 8292, 97) + buf_set_byte(m, 8293, 99) + buf_set_byte(m, 8294, 104) + buf_set_byte(m, 8295, 101)) & 0 in
  let _z4 = (buf_set_byte(m, 8296, 61) + buf_set_byte(m, 8297, 56) + buf_set_byte(m, 8298, 47) + buf_set_byte(m, 8299, 56) + buf_set_byte(m, 8300, 10) + buf_set_byte(m, 8301, 0)) & 0 in
  m + 8264 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn str_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8304, 99) + buf_set_byte(m, 8305, 97) + buf_set_byte(m, 8306, 99) + buf_set_byte(m, 8307, 104) + buf_set_byte(m, 8308, 101) + buf_set_byte(m, 8309, 95) + buf_set_byte(m, 8310, 109) + buf_set_byte(m, 8311, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 8312, 100) + buf_set_byte(m, 8313, 101) + buf_set_byte(m, 8314, 0)) & 0 in
  m + 8304 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8320, 69) + buf_set_byte(m, 8321, 82) + buf_set_byte(m, 8322, 82) + buf_set_byte(m, 8323, 61) + buf_set_byte(m, 8324, 98) + buf_set_byte(m, 8325, 97) + buf_set_byte(m, 8326, 100) + buf_set_byte(m, 8327, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 8328, 97) + buf_set_byte(m, 8329, 114) + buf_set_byte(m, 8330, 103) + buf_set_byte(m, 8331, 99) + buf_set_byte(m, 8332, 10) + buf_set_byte(m, 8333, 0)) & 0 in
  m + 8320 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8336, 69) + buf_set_byte(m, 8337, 82) + buf_set_byte(m, 8338, 82) + buf_set_byte(m, 8339, 61) + buf_set_byte(m, 8340, 105) + buf_set_byte(m, 8341, 110) + buf_set_byte(m, 8342, 118) + buf_set_byte(m, 8343, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8344, 108) + buf_set_byte(m, 8345, 105) + buf_set_byte(m, 8346, 100) + buf_set_byte(m, 8347, 95) + buf_set_byte(m, 8348, 109) + buf_set_byte(m, 8349, 111) + buf_set_byte(m, 8350, 100) + buf_set_byte(m, 8351, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 8352, 10) + buf_set_byte(m, 8353, 0)) & 0 in
  m + 8336 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8360, 69) + buf_set_byte(m, 8361, 82) + buf_set_byte(m, 8362, 82) + buf_set_byte(m, 8363, 61) + buf_set_byte(m, 8364, 105) + buf_set_byte(m, 8365, 110) + buf_set_byte(m, 8366, 115) + buf_set_byte(m, 8367, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8368, 99) + buf_set_byte(m, 8369, 117) + buf_set_byte(m, 8370, 114) + buf_set_byte(m, 8371, 101) + buf_set_byte(m, 8372, 95) + buf_set_byte(m, 8373, 109) + buf_set_byte(m, 8374, 111) + buf_set_byte(m, 8375, 100)) & 0 in
  let _z2 = (buf_set_byte(m, 8376, 101) + buf_set_byte(m, 8377, 10) + buf_set_byte(m, 8378, 0)) & 0 in
  m + 8360 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8384, 79) + buf_set_byte(m, 8385, 75) + buf_set_byte(m, 8386, 32) + buf_set_byte(m, 8387, 99) + buf_set_byte(m, 8388, 97) + buf_set_byte(m, 8389, 99) + buf_set_byte(m, 8390, 104) + buf_set_byte(m, 8391, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8392, 95) + buf_set_byte(m, 8393, 109) + buf_set_byte(m, 8394, 111) + buf_set_byte(m, 8395, 100) + buf_set_byte(m, 8396, 101) + buf_set_byte(m, 8397, 32) + buf_set_byte(m, 8398, 115) + buf_set_byte(m, 8399, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 8400, 99) + buf_set_byte(m, 8401, 117) + buf_set_byte(m, 8402, 114) + buf_set_byte(m, 8403, 101) + buf_set_byte(m, 8404, 61) + buf_set_byte(m, 8405, 49) + buf_set_byte(m, 8406, 32) + buf_set_byte(m, 8407, 109)) & 0 in
  let _z3 = (buf_set_byte(m, 8408, 97) + buf_set_byte(m, 8409, 115) + buf_set_byte(m, 8410, 107) + buf_set_byte(m, 8411, 101) + buf_set_byte(m, 8412, 100) + buf_set_byte(m, 8413, 61) + buf_set_byte(m, 8414, 48) + buf_set_byte(m, 8415, 10)) & 0 in
  let _z4 = (buf_set_byte(m, 8416, 0)) & 0 in
  m + 8384 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn str_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8424, 112) + buf_set_byte(m, 8425, 114) + buf_set_byte(m, 8426, 111) + buf_set_byte(m, 8427, 111) + buf_set_byte(m, 8428, 102) + buf_set_byte(m, 8429, 95) + buf_set_byte(m, 8430, 109) + buf_set_byte(m, 8431, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8432, 99) + buf_set_byte(m, 8433, 0)) & 0 in
  m + 8424 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8440, 69) + buf_set_byte(m, 8441, 82) + buf_set_byte(m, 8442, 82) + buf_set_byte(m, 8443, 61) + buf_set_byte(m, 8444, 105) + buf_set_byte(m, 8445, 110) + buf_set_byte(m, 8446, 118) + buf_set_byte(m, 8447, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8448, 108) + buf_set_byte(m, 8449, 105) + buf_set_byte(m, 8450, 100) + buf_set_byte(m, 8451, 95) + buf_set_byte(m, 8452, 97) + buf_set_byte(m, 8453, 114) + buf_set_byte(m, 8454, 103) + buf_set_byte(m, 8455, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 8456, 0)) & 0 in
  m + 8440 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8464, 69) + buf_set_byte(m, 8465, 82) + buf_set_byte(m, 8466, 82) + buf_set_byte(m, 8467, 61) + buf_set_byte(m, 8468, 105) + buf_set_byte(m, 8469, 110) + buf_set_byte(m, 8470, 118) + buf_set_byte(m, 8471, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8472, 108) + buf_set_byte(m, 8473, 105) + buf_set_byte(m, 8474, 100) + buf_set_byte(m, 8475, 95) + buf_set_byte(m, 8476, 115) + buf_set_byte(m, 8477, 116) + buf_set_byte(m, 8478, 97) + buf_set_byte(m, 8479, 116)) & 0 in
  let _z2 = (buf_set_byte(m, 8480, 117) + buf_set_byte(m, 8481, 115) + buf_set_byte(m, 8482, 10) + buf_set_byte(m, 8483, 0)) & 0 in
  m + 8464 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8488, 79) + buf_set_byte(m, 8489, 75) + buf_set_byte(m, 8490, 32) + buf_set_byte(m, 8491, 112) + buf_set_byte(m, 8492, 114) + buf_set_byte(m, 8493, 111) + buf_set_byte(m, 8494, 111) + buf_set_byte(m, 8495, 102)) & 0 in
  let _z1 = (buf_set_byte(m, 8496, 95) + buf_set_byte(m, 8497, 109) + buf_set_byte(m, 8498, 97) + buf_set_byte(m, 8499, 99) + buf_set_byte(m, 8500, 32) + buf_set_byte(m, 8501, 109) + buf_set_byte(m, 8502, 97) + buf_set_byte(m, 8503, 99)) & 0 in
  let _z2 = (buf_set_byte(m, 8504, 61) + buf_set_byte(m, 8505, 0)) & 0 in
  m + 8488 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8512, 10) + buf_set_byte(m, 8513, 0)) & 0 in
  m + 8512 + ((_z0) & 0);

effect(mmap)
fn str_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8520, 118) + buf_set_byte(m, 8521, 101) + buf_set_byte(m, 8522, 114) + buf_set_byte(m, 8523, 105) + buf_set_byte(m, 8524, 102) + buf_set_byte(m, 8525, 121) + buf_set_byte(m, 8526, 95) + buf_set_byte(m, 8527, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 8528, 111) + buf_set_byte(m, 8529, 119) + buf_set_byte(m, 8530, 0)) & 0 in
  m + 8520 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8536, 69) + buf_set_byte(m, 8537, 82) + buf_set_byte(m, 8538, 82) + buf_set_byte(m, 8539, 61) + buf_set_byte(m, 8540, 107) + buf_set_byte(m, 8541, 101) + buf_set_byte(m, 8542, 121) + buf_set_byte(m, 8543, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 8544, 109) + buf_set_byte(m, 8545, 105) + buf_set_byte(m, 8546, 115) + buf_set_byte(m, 8547, 109) + buf_set_byte(m, 8548, 97) + buf_set_byte(m, 8549, 116) + buf_set_byte(m, 8550, 99) + buf_set_byte(m, 8551, 104)) & 0 in
  let _z2 = (buf_set_byte(m, 8552, 32) + buf_set_byte(m, 8553, 105) + buf_set_byte(m, 8554, 110) + buf_set_byte(m, 8555, 118) + buf_set_byte(m, 8556, 97) + buf_set_byte(m, 8557, 108) + buf_set_byte(m, 8558, 105) + buf_set_byte(m, 8559, 100)) & 0 in
  let _z3 = (buf_set_byte(m, 8560, 61) + buf_set_byte(m, 8561, 49) + buf_set_byte(m, 8562, 10) + buf_set_byte(m, 8563, 0)) & 0 in
  m + 8536 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn str_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8568, 69) + buf_set_byte(m, 8569, 82) + buf_set_byte(m, 8570, 82) + buf_set_byte(m, 8571, 61) + buf_set_byte(m, 8572, 105) + buf_set_byte(m, 8573, 110) + buf_set_byte(m, 8574, 118) + buf_set_byte(m, 8575, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8576, 108) + buf_set_byte(m, 8577, 105) + buf_set_byte(m, 8578, 100) + buf_set_byte(m, 8579, 95) + buf_set_byte(m, 8580, 109) + buf_set_byte(m, 8581, 97) + buf_set_byte(m, 8582, 99) + buf_set_byte(m, 8583, 32)) & 0 in
  let _z2 = (buf_set_byte(m, 8584, 105) + buf_set_byte(m, 8585, 110) + buf_set_byte(m, 8586, 118) + buf_set_byte(m, 8587, 97) + buf_set_byte(m, 8588, 108) + buf_set_byte(m, 8589, 105) + buf_set_byte(m, 8590, 100) + buf_set_byte(m, 8591, 61)) & 0 in
  let _z3 = (buf_set_byte(m, 8592, 49) + buf_set_byte(m, 8593, 10) + buf_set_byte(m, 8594, 0)) & 0 in
  m + 8568 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn str_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8600, 79) + buf_set_byte(m, 8601, 75) + buf_set_byte(m, 8602, 32) + buf_set_byte(m, 8603, 118) + buf_set_byte(m, 8604, 101) + buf_set_byte(m, 8605, 114) + buf_set_byte(m, 8606, 105) + buf_set_byte(m, 8607, 102)) & 0 in
  let _z1 = (buf_set_byte(m, 8608, 121) + buf_set_byte(m, 8609, 95) + buf_set_byte(m, 8610, 114) + buf_set_byte(m, 8611, 111) + buf_set_byte(m, 8612, 119) + buf_set_byte(m, 8613, 32) + buf_set_byte(m, 8614, 118) + buf_set_byte(m, 8615, 97)) & 0 in
  let _z2 = (buf_set_byte(m, 8616, 108) + buf_set_byte(m, 8617, 105) + buf_set_byte(m, 8618, 100) + buf_set_byte(m, 8619, 61) + buf_set_byte(m, 8620, 49) + buf_set_byte(m, 8621, 32) + buf_set_byte(m, 8622, 115) + buf_set_byte(m, 8623, 116)) & 0 in
  let _z3 = (buf_set_byte(m, 8624, 97) + buf_set_byte(m, 8625, 116) + buf_set_byte(m, 8626, 117) + buf_set_byte(m, 8627, 115) + buf_set_byte(m, 8628, 61) + buf_set_byte(m, 8629, 0)) & 0 in
  m + 8600 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn str_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8632, 99) + buf_set_byte(m, 8633, 97) + buf_set_byte(m, 8634, 99) + buf_set_byte(m, 8635, 104) + buf_set_byte(m, 8636, 101) + buf_set_byte(m, 8637, 95) + buf_set_byte(m, 8638, 115) + buf_set_byte(m, 8639, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 8640, 101) + buf_set_byte(m, 8641, 112) + buf_set_byte(m, 8642, 0)) & 0 in
  m + 8632 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8648, 102) + buf_set_byte(m, 8649, 105) + buf_set_byte(m, 8650, 114) + buf_set_byte(m, 8651, 115) + buf_set_byte(m, 8652, 116) + buf_set_byte(m, 8653, 0)) & 0 in
  m + 8648 + ((_z0) & 0);

effect(mmap)
fn str_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8656, 79) + buf_set_byte(m, 8657, 75) + buf_set_byte(m, 8658, 32) + buf_set_byte(m, 8659, 99) + buf_set_byte(m, 8660, 97) + buf_set_byte(m, 8661, 99) + buf_set_byte(m, 8662, 104) + buf_set_byte(m, 8663, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8664, 95) + buf_set_byte(m, 8665, 115) + buf_set_byte(m, 8666, 116) + buf_set_byte(m, 8667, 101) + buf_set_byte(m, 8668, 112) + buf_set_byte(m, 8669, 32) + buf_set_byte(m, 8670, 115) + buf_set_byte(m, 8671, 116)) & 0 in
  let _z2 = (buf_set_byte(m, 8672, 97) + buf_set_byte(m, 8673, 116) + buf_set_byte(m, 8674, 117) + buf_set_byte(m, 8675, 115) + buf_set_byte(m, 8676, 61) + buf_set_byte(m, 8677, 112) + buf_set_byte(m, 8678, 114) + buf_set_byte(m, 8679, 111)) & 0 in
  let _z3 = (buf_set_byte(m, 8680, 118) + buf_set_byte(m, 8681, 101) + buf_set_byte(m, 8682, 110) + buf_set_byte(m, 8683, 32) + buf_set_byte(m, 8684, 99) + buf_set_byte(m, 8685, 104) + buf_set_byte(m, 8686, 101) + buf_set_byte(m, 8687, 99)) & 0 in
  let _z4 = (buf_set_byte(m, 8688, 107) + buf_set_byte(m, 8689, 101) + buf_set_byte(m, 8690, 100) + buf_set_byte(m, 8691, 61) + buf_set_byte(m, 8692, 52) + buf_set_byte(m, 8693, 32) + buf_set_byte(m, 8694, 114) + buf_set_byte(m, 8695, 101)) & 0 in
  let _z5 = (buf_set_byte(m, 8696, 117) + buf_set_byte(m, 8697, 115) + buf_set_byte(m, 8698, 101) + buf_set_byte(m, 8699, 100) + buf_set_byte(m, 8700, 61) + buf_set_byte(m, 8701, 48) + buf_set_byte(m, 8702, 32) + buf_set_byte(m, 8703, 119)) & 0 in
  let _z6 = (buf_set_byte(m, 8704, 114) + buf_set_byte(m, 8705, 105) + buf_set_byte(m, 8706, 116) + buf_set_byte(m, 8707, 101) + buf_set_byte(m, 8708, 115) + buf_set_byte(m, 8709, 61) + buf_set_byte(m, 8710, 52) + buf_set_byte(m, 8711, 32)) & 0 in
  let _z7 = (buf_set_byte(m, 8712, 104) + buf_set_byte(m, 8713, 105) + buf_set_byte(m, 8714, 116) + buf_set_byte(m, 8715, 115) + buf_set_byte(m, 8716, 61) + buf_set_byte(m, 8717, 48) + buf_set_byte(m, 8718, 32) + buf_set_byte(m, 8719, 110)) & 0 in
  let _z8 = (buf_set_byte(m, 8720, 97) + buf_set_byte(m, 8721, 116) + buf_set_byte(m, 8722, 105) + buf_set_byte(m, 8723, 118) + buf_set_byte(m, 8724, 101) + buf_set_byte(m, 8725, 61) + buf_set_byte(m, 8726, 51) + buf_set_byte(m, 8727, 32)) & 0 in
  let _z9 = (buf_set_byte(m, 8728, 99) + buf_set_byte(m, 8729, 111) + buf_set_byte(m, 8730, 110) + buf_set_byte(m, 8731, 115) + buf_set_byte(m, 8732, 116) + buf_set_byte(m, 8733, 114) + buf_set_byte(m, 8734, 117) + buf_set_byte(m, 8735, 99)) & 0 in
  let _z10 = (buf_set_byte(m, 8736, 116) + buf_set_byte(m, 8737, 105) + buf_set_byte(m, 8738, 111) + buf_set_byte(m, 8739, 110) + buf_set_byte(m, 8740, 61) + buf_set_byte(m, 8741, 49) + buf_set_byte(m, 8742, 32) + buf_set_byte(m, 8743, 101)) & 0 in
  let _z11 = (buf_set_byte(m, 8744, 120) + buf_set_byte(m, 8745, 116) + buf_set_byte(m, 8746, 101) + buf_set_byte(m, 8747, 114) + buf_set_byte(m, 8748, 110) + buf_set_byte(m, 8749, 97) + buf_set_byte(m, 8750, 108) + buf_set_byte(m, 8751, 61)) & 0 in
  let _z12 = (buf_set_byte(m, 8752, 48) + buf_set_byte(m, 8753, 32) + buf_set_byte(m, 8754, 115) + buf_set_byte(m, 8755, 111) + buf_set_byte(m, 8756, 108) + buf_set_byte(m, 8757, 118) + buf_set_byte(m, 8758, 101) + buf_set_byte(m, 8759, 114)) & 0 in
  let _z13 = (buf_set_byte(m, 8760, 61) + buf_set_byte(m, 8761, 48) + buf_set_byte(m, 8762, 10) + buf_set_byte(m, 8763, 0)) & 0 in
  m + 8656 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8 + _z9 + _z10 + _z11 + _z12 + _z13) & 0);

effect(mmap)
fn str_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8768, 115) + buf_set_byte(m, 8769, 101) + buf_set_byte(m, 8770, 99) + buf_set_byte(m, 8771, 111) + buf_set_byte(m, 8772, 110) + buf_set_byte(m, 8773, 100) + buf_set_byte(m, 8774, 0)) & 0 in
  m + 8768 + ((_z0) & 0);

effect(mmap)
fn str_24(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8776, 79) + buf_set_byte(m, 8777, 75) + buf_set_byte(m, 8778, 32) + buf_set_byte(m, 8779, 99) + buf_set_byte(m, 8780, 97) + buf_set_byte(m, 8781, 99) + buf_set_byte(m, 8782, 104) + buf_set_byte(m, 8783, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8784, 95) + buf_set_byte(m, 8785, 115) + buf_set_byte(m, 8786, 116) + buf_set_byte(m, 8787, 101) + buf_set_byte(m, 8788, 112) + buf_set_byte(m, 8789, 32) + buf_set_byte(m, 8790, 115) + buf_set_byte(m, 8791, 116)) & 0 in
  let _z2 = (buf_set_byte(m, 8792, 97) + buf_set_byte(m, 8793, 116) + buf_set_byte(m, 8794, 117) + buf_set_byte(m, 8795, 115) + buf_set_byte(m, 8796, 61) + buf_set_byte(m, 8797, 112) + buf_set_byte(m, 8798, 114) + buf_set_byte(m, 8799, 111)) & 0 in
  let _z3 = (buf_set_byte(m, 8800, 118) + buf_set_byte(m, 8801, 101) + buf_set_byte(m, 8802, 110) + buf_set_byte(m, 8803, 32) + buf_set_byte(m, 8804, 99) + buf_set_byte(m, 8805, 104) + buf_set_byte(m, 8806, 101) + buf_set_byte(m, 8807, 99)) & 0 in
  let _z4 = (buf_set_byte(m, 8808, 107) + buf_set_byte(m, 8809, 101) + buf_set_byte(m, 8810, 100) + buf_set_byte(m, 8811, 61) + buf_set_byte(m, 8812, 48) + buf_set_byte(m, 8813, 32) + buf_set_byte(m, 8814, 114) + buf_set_byte(m, 8815, 101)) & 0 in
  let _z5 = (buf_set_byte(m, 8816, 117) + buf_set_byte(m, 8817, 115) + buf_set_byte(m, 8818, 101) + buf_set_byte(m, 8819, 100) + buf_set_byte(m, 8820, 61) + buf_set_byte(m, 8821, 52) + buf_set_byte(m, 8822, 32) + buf_set_byte(m, 8823, 119)) & 0 in
  let _z6 = (buf_set_byte(m, 8824, 114) + buf_set_byte(m, 8825, 105) + buf_set_byte(m, 8826, 116) + buf_set_byte(m, 8827, 101) + buf_set_byte(m, 8828, 115) + buf_set_byte(m, 8829, 61) + buf_set_byte(m, 8830, 48) + buf_set_byte(m, 8831, 32)) & 0 in
  let _z7 = (buf_set_byte(m, 8832, 104) + buf_set_byte(m, 8833, 105) + buf_set_byte(m, 8834, 116) + buf_set_byte(m, 8835, 115) + buf_set_byte(m, 8836, 61) + buf_set_byte(m, 8837, 52) + buf_set_byte(m, 8838, 32) + buf_set_byte(m, 8839, 110)) & 0 in
  let _z8 = (buf_set_byte(m, 8840, 97) + buf_set_byte(m, 8841, 116) + buf_set_byte(m, 8842, 105) + buf_set_byte(m, 8843, 118) + buf_set_byte(m, 8844, 101) + buf_set_byte(m, 8845, 61) + buf_set_byte(m, 8846, 48) + buf_set_byte(m, 8847, 32)) & 0 in
  let _z9 = (buf_set_byte(m, 8848, 99) + buf_set_byte(m, 8849, 111) + buf_set_byte(m, 8850, 110) + buf_set_byte(m, 8851, 115) + buf_set_byte(m, 8852, 116) + buf_set_byte(m, 8853, 114) + buf_set_byte(m, 8854, 117) + buf_set_byte(m, 8855, 99)) & 0 in
  let _z10 = (buf_set_byte(m, 8856, 116) + buf_set_byte(m, 8857, 105) + buf_set_byte(m, 8858, 111) + buf_set_byte(m, 8859, 110) + buf_set_byte(m, 8860, 61) + buf_set_byte(m, 8861, 48) + buf_set_byte(m, 8862, 32) + buf_set_byte(m, 8863, 101)) & 0 in
  let _z11 = (buf_set_byte(m, 8864, 120) + buf_set_byte(m, 8865, 116) + buf_set_byte(m, 8866, 101) + buf_set_byte(m, 8867, 114) + buf_set_byte(m, 8868, 110) + buf_set_byte(m, 8869, 97) + buf_set_byte(m, 8870, 108) + buf_set_byte(m, 8871, 61)) & 0 in
  let _z12 = (buf_set_byte(m, 8872, 48) + buf_set_byte(m, 8873, 32) + buf_set_byte(m, 8874, 115) + buf_set_byte(m, 8875, 111) + buf_set_byte(m, 8876, 108) + buf_set_byte(m, 8877, 118) + buf_set_byte(m, 8878, 101) + buf_set_byte(m, 8879, 114)) & 0 in
  let _z13 = (buf_set_byte(m, 8880, 61) + buf_set_byte(m, 8881, 48) + buf_set_byte(m, 8882, 10) + buf_set_byte(m, 8883, 0)) & 0 in
  m + 8776 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8 + _z9 + _z10 + _z11 + _z12 + _z13) & 0);

effect(mmap)
fn str_25(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8888, 100) + buf_set_byte(m, 8889, 101) + buf_set_byte(m, 8890, 98) + buf_set_byte(m, 8891, 105) + buf_set_byte(m, 8892, 116) + buf_set_byte(m, 8893, 95) + buf_set_byte(m, 8894, 99) + buf_set_byte(m, 8895, 104)) & 0 in
  let _z1 = (buf_set_byte(m, 8896, 97) + buf_set_byte(m, 8897, 110) + buf_set_byte(m, 8898, 103) + buf_set_byte(m, 8899, 101) + buf_set_byte(m, 8900, 100) + buf_set_byte(m, 8901, 0)) & 0 in
  m + 8888 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_26(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8904, 79) + buf_set_byte(m, 8905, 75) + buf_set_byte(m, 8906, 32) + buf_set_byte(m, 8907, 99) + buf_set_byte(m, 8908, 97) + buf_set_byte(m, 8909, 99) + buf_set_byte(m, 8910, 104) + buf_set_byte(m, 8911, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8912, 95) + buf_set_byte(m, 8913, 115) + buf_set_byte(m, 8914, 116) + buf_set_byte(m, 8915, 101) + buf_set_byte(m, 8916, 112) + buf_set_byte(m, 8917, 32) + buf_set_byte(m, 8918, 115) + buf_set_byte(m, 8919, 116)) & 0 in
  let _z2 = (buf_set_byte(m, 8920, 97) + buf_set_byte(m, 8921, 116) + buf_set_byte(m, 8922, 117) + buf_set_byte(m, 8923, 115) + buf_set_byte(m, 8924, 61) + buf_set_byte(m, 8925, 102) + buf_set_byte(m, 8926, 97) + buf_set_byte(m, 8927, 105)) & 0 in
  let _z3 = (buf_set_byte(m, 8928, 108) + buf_set_byte(m, 8929, 101) + buf_set_byte(m, 8930, 100) + buf_set_byte(m, 8931, 32) + buf_set_byte(m, 8932, 99) + buf_set_byte(m, 8933, 104) + buf_set_byte(m, 8934, 101) + buf_set_byte(m, 8935, 99)) & 0 in
  let _z4 = (buf_set_byte(m, 8936, 107) + buf_set_byte(m, 8937, 101) + buf_set_byte(m, 8938, 100) + buf_set_byte(m, 8939, 61) + buf_set_byte(m, 8940, 50) + buf_set_byte(m, 8941, 32) + buf_set_byte(m, 8942, 114) + buf_set_byte(m, 8943, 101)) & 0 in
  let _z5 = (buf_set_byte(m, 8944, 117) + buf_set_byte(m, 8945, 115) + buf_set_byte(m, 8946, 101) + buf_set_byte(m, 8947, 100) + buf_set_byte(m, 8948, 61) + buf_set_byte(m, 8949, 50) + buf_set_byte(m, 8950, 32) + buf_set_byte(m, 8951, 119)) & 0 in
  let _z6 = (buf_set_byte(m, 8952, 114) + buf_set_byte(m, 8953, 105) + buf_set_byte(m, 8954, 116) + buf_set_byte(m, 8955, 101) + buf_set_byte(m, 8956, 115) + buf_set_byte(m, 8957, 61) + buf_set_byte(m, 8958, 50) + buf_set_byte(m, 8959, 32)) & 0 in
  let _z7 = (buf_set_byte(m, 8960, 104) + buf_set_byte(m, 8961, 105) + buf_set_byte(m, 8962, 116) + buf_set_byte(m, 8963, 115) + buf_set_byte(m, 8964, 61) + buf_set_byte(m, 8965, 50) + buf_set_byte(m, 8966, 32) + buf_set_byte(m, 8967, 99)) & 0 in
  let _z8 = (buf_set_byte(m, 8968, 111) + buf_set_byte(m, 8969, 109) + buf_set_byte(m, 8970, 112) + buf_set_byte(m, 8971, 111) + buf_set_byte(m, 8972, 115) + buf_set_byte(m, 8973, 105) + buf_set_byte(m, 8974, 116) + buf_set_byte(m, 8975, 105)) & 0 in
  let _z9 = (buf_set_byte(m, 8976, 111) + buf_set_byte(m, 8977, 110) + buf_set_byte(m, 8978, 95) + buf_set_byte(m, 8979, 114) + buf_set_byte(m, 8980, 101) + buf_set_byte(m, 8981, 117) + buf_set_byte(m, 8982, 115) + buf_set_byte(m, 8983, 101)) & 0 in
  let _z10 = (buf_set_byte(m, 8984, 100) + buf_set_byte(m, 8985, 61) + buf_set_byte(m, 8986, 49) + buf_set_byte(m, 8987, 32) + buf_set_byte(m, 8988, 115) + buf_set_byte(m, 8989, 111) + buf_set_byte(m, 8990, 108) + buf_set_byte(m, 8991, 118)) & 0 in
  let _z11 = (buf_set_byte(m, 8992, 101) + buf_set_byte(m, 8993, 114) + buf_set_byte(m, 8994, 61) + buf_set_byte(m, 8995, 48) + buf_set_byte(m, 8996, 10) + buf_set_byte(m, 8997, 0)) & 0 in
  m + 8904 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8 + _z9 + _z10 + _z11) & 0);

effect(mmap)
fn str_27(m:int) -> int =
  let _z0 = (buf_set_byte(m, 9000, 114) + buf_set_byte(m, 9001, 101) + buf_set_byte(m, 9002, 110) + buf_set_byte(m, 9003, 97) + buf_set_byte(m, 9004, 109) + buf_set_byte(m, 9005, 101) + buf_set_byte(m, 9006, 100) + buf_set_byte(m, 9007, 0)) & 0 in
  m + 9000 + ((_z0) & 0);

effect(mmap)
fn str_28(m:int) -> int =
  let _z0 = (buf_set_byte(m, 9008, 79) + buf_set_byte(m, 9009, 75) + buf_set_byte(m, 9010, 32) + buf_set_byte(m, 9011, 99) + buf_set_byte(m, 9012, 97) + buf_set_byte(m, 9013, 99) + buf_set_byte(m, 9014, 104) + buf_set_byte(m, 9015, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 9016, 95) + buf_set_byte(m, 9017, 115) + buf_set_byte(m, 9018, 116) + buf_set_byte(m, 9019, 101) + buf_set_byte(m, 9020, 112) + buf_set_byte(m, 9021, 32) + buf_set_byte(m, 9022, 115) + buf_set_byte(m, 9023, 116)) & 0 in
  let _z2 = (buf_set_byte(m, 9024, 97) + buf_set_byte(m, 9025, 116) + buf_set_byte(m, 9026, 117) + buf_set_byte(m, 9027, 115) + buf_set_byte(m, 9028, 61) + buf_set_byte(m, 9029, 102) + buf_set_byte(m, 9030, 97) + buf_set_byte(m, 9031, 105)) & 0 in
  let _z3 = (buf_set_byte(m, 9032, 108) + buf_set_byte(m, 9033, 101) + buf_set_byte(m, 9034, 100) + buf_set_byte(m, 9035, 32) + buf_set_byte(m, 9036, 99) + buf_set_byte(m, 9037, 104) + buf_set_byte(m, 9038, 101) + buf_set_byte(m, 9039, 99)) & 0 in
  let _z4 = (buf_set_byte(m, 9040, 107) + buf_set_byte(m, 9041, 101) + buf_set_byte(m, 9042, 100) + buf_set_byte(m, 9043, 61) + buf_set_byte(m, 9044, 48) + buf_set_byte(m, 9045, 32) + buf_set_byte(m, 9046, 114) + buf_set_byte(m, 9047, 101)) & 0 in
  let _z5 = (buf_set_byte(m, 9048, 117) + buf_set_byte(m, 9049, 115) + buf_set_byte(m, 9050, 101) + buf_set_byte(m, 9051, 100) + buf_set_byte(m, 9052, 61) + buf_set_byte(m, 9053, 52) + buf_set_byte(m, 9054, 32) + buf_set_byte(m, 9055, 119)) & 0 in
  let _z6 = (buf_set_byte(m, 9056, 114) + buf_set_byte(m, 9057, 105) + buf_set_byte(m, 9058, 116) + buf_set_byte(m, 9059, 101) + buf_set_byte(m, 9060, 115) + buf_set_byte(m, 9061, 61) + buf_set_byte(m, 9062, 48) + buf_set_byte(m, 9063, 32)) & 0 in
  let _z7 = (buf_set_byte(m, 9064, 104) + buf_set_byte(m, 9065, 105) + buf_set_byte(m, 9066, 116) + buf_set_byte(m, 9067, 115) + buf_set_byte(m, 9068, 61) + buf_set_byte(m, 9069, 52) + buf_set_byte(m, 9070, 32) + buf_set_byte(m, 9071, 115)) & 0 in
  let _z8 = (buf_set_byte(m, 9072, 111) + buf_set_byte(m, 9073, 108) + buf_set_byte(m, 9074, 118) + buf_set_byte(m, 9075, 101) + buf_set_byte(m, 9076, 114) + buf_set_byte(m, 9077, 61) + buf_set_byte(m, 9078, 48) + buf_set_byte(m, 9079, 10)) & 0 in
  let _z9 = (buf_set_byte(m, 9080, 0)) & 0 in
  m + 9008 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6 + _z7 + _z8 + _z9) & 0);

effect(mmap)
fn str_29(m:int) -> int =
  let _z0 = (buf_set_byte(m, 9088, 69) + buf_set_byte(m, 9089, 82) + buf_set_byte(m, 9090, 82) + buf_set_byte(m, 9091, 61) + buf_set_byte(m, 9092, 117) + buf_set_byte(m, 9093, 110) + buf_set_byte(m, 9094, 107) + buf_set_byte(m, 9095, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 9096, 111) + buf_set_byte(m, 9097, 119) + buf_set_byte(m, 9098, 110) + buf_set_byte(m, 9099, 95) + buf_set_byte(m, 9100, 112) + buf_set_byte(m, 9101, 104) + buf_set_byte(m, 9102, 97) + buf_set_byte(m, 9103, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 9104, 101) + buf_set_byte(m, 9105, 10) + buf_set_byte(m, 9106, 0)) & 0 in
  m + 9088 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_30(m:int) -> int =
  let _z0 = (buf_set_byte(m, 9112, 102) + buf_set_byte(m, 9113, 97) + buf_set_byte(m, 9114, 108) + buf_set_byte(m, 9115, 108) + buf_set_byte(m, 9116, 98) + buf_set_byte(m, 9117, 97) + buf_set_byte(m, 9118, 99) + buf_set_byte(m, 9119, 107)) & 0 in
  let _z1 = (buf_set_byte(m, 9120, 95) + buf_set_byte(m, 9121, 115) + buf_set_byte(m, 9122, 116) + buf_set_byte(m, 9123, 97) + buf_set_byte(m, 9124, 116) + buf_set_byte(m, 9125, 117) + buf_set_byte(m, 9126, 115) + buf_set_byte(m, 9127, 0)) & 0 in
  m + 9112 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_31(m:int) -> int =
  let _z0 = (buf_set_byte(m, 9128, 79) + buf_set_byte(m, 9129, 75) + buf_set_byte(m, 9130, 32) + buf_set_byte(m, 9131, 102) + buf_set_byte(m, 9132, 97) + buf_set_byte(m, 9133, 108) + buf_set_byte(m, 9134, 108) + buf_set_byte(m, 9135, 98)) & 0 in
  let _z1 = (buf_set_byte(m, 9136, 97) + buf_set_byte(m, 9137, 99) + buf_set_byte(m, 9138, 107) + buf_set_byte(m, 9139, 95) + buf_set_byte(m, 9140, 115) + buf_set_byte(m, 9141, 116) + buf_set_byte(m, 9142, 97) + buf_set_byte(m, 9143, 116)) & 0 in
  let _z2 = (buf_set_byte(m, 9144, 117) + buf_set_byte(m, 9145, 115) + buf_set_byte(m, 9146, 32) + buf_set_byte(m, 9147, 115) + buf_set_byte(m, 9148, 116) + buf_set_byte(m, 9149, 97) + buf_set_byte(m, 9150, 116) + buf_set_byte(m, 9151, 117)) & 0 in
  let _z3 = (buf_set_byte(m, 9152, 115) + buf_set_byte(m, 9153, 61) + buf_set_byte(m, 9154, 117) + buf_set_byte(m, 9155, 110) + buf_set_byte(m, 9156, 99) + buf_set_byte(m, 9157, 104) + buf_set_byte(m, 9158, 101) + buf_set_byte(m, 9159, 99)) & 0 in
  let _z4 = (buf_set_byte(m, 9160, 107) + buf_set_byte(m, 9161, 101) + buf_set_byte(m, 9162, 100) + buf_set_byte(m, 9163, 32) + buf_set_byte(m, 9164, 101) + buf_set_byte(m, 9165, 110) + buf_set_byte(m, 9166, 97) + buf_set_byte(m, 9167, 98)) & 0 in
  let _z5 = (buf_set_byte(m, 9168, 108) + buf_set_byte(m, 9169, 101) + buf_set_byte(m, 9170, 100) + buf_set_byte(m, 9171, 61) + buf_set_byte(m, 9172, 0)) & 0 in
  m + 9128 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn str_32(m:int) -> int =
  let _z0 = (buf_set_byte(m, 9176, 79) + buf_set_byte(m, 9177, 75) + buf_set_byte(m, 9178, 32) + buf_set_byte(m, 9179, 102) + buf_set_byte(m, 9180, 97) + buf_set_byte(m, 9181, 108) + buf_set_byte(m, 9182, 108) + buf_set_byte(m, 9183, 98)) & 0 in
  let _z1 = (buf_set_byte(m, 9184, 97) + buf_set_byte(m, 9185, 99) + buf_set_byte(m, 9186, 107) + buf_set_byte(m, 9187, 95) + buf_set_byte(m, 9188, 115) + buf_set_byte(m, 9189, 116) + buf_set_byte(m, 9190, 97) + buf_set_byte(m, 9191, 116)) & 0 in
  let _z2 = (buf_set_byte(m, 9192, 117) + buf_set_byte(m, 9193, 115) + buf_set_byte(m, 9194, 32) + buf_set_byte(m, 9195, 115) + buf_set_byte(m, 9196, 116) + buf_set_byte(m, 9197, 97) + buf_set_byte(m, 9198, 116) + buf_set_byte(m, 9199, 117)) & 0 in
  let _z3 = (buf_set_byte(m, 9200, 115) + buf_set_byte(m, 9201, 61) + buf_set_byte(m, 9202, 112) + buf_set_byte(m, 9203, 114) + buf_set_byte(m, 9204, 111) + buf_set_byte(m, 9205, 118) + buf_set_byte(m, 9206, 101) + buf_set_byte(m, 9207, 110)) & 0 in
  let _z4 = (buf_set_byte(m, 9208, 32) + buf_set_byte(m, 9209, 101) + buf_set_byte(m, 9210, 110) + buf_set_byte(m, 9211, 97) + buf_set_byte(m, 9212, 98) + buf_set_byte(m, 9213, 108) + buf_set_byte(m, 9214, 101) + buf_set_byte(m, 9215, 100)) & 0 in
  let _z5 = (buf_set_byte(m, 9216, 61) + buf_set_byte(m, 9217, 48) + buf_set_byte(m, 9218, 32) + buf_set_byte(m, 9219, 109) + buf_set_byte(m, 9220, 111) + buf_set_byte(m, 9221, 100) + buf_set_byte(m, 9222, 101) + buf_set_byte(m, 9223, 61)) & 0 in
  let _z6 = (buf_set_byte(m, 9224, 102) + buf_set_byte(m, 9225, 114) + buf_set_byte(m, 9226, 101) + buf_set_byte(m, 9227, 115) + buf_set_byte(m, 9228, 104) + buf_set_byte(m, 9229, 10) + buf_set_byte(m, 9230, 0)) & 0 in
  m + 9176 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6) & 0);

effect(mmap)
fn str_33(m:int) -> int =
  let _z0 = (buf_set_byte(m, 9232, 79) + buf_set_byte(m, 9233, 75) + buf_set_byte(m, 9234, 32) + buf_set_byte(m, 9235, 102) + buf_set_byte(m, 9236, 97) + buf_set_byte(m, 9237, 108) + buf_set_byte(m, 9238, 108) + buf_set_byte(m, 9239, 98)) & 0 in
  let _z1 = (buf_set_byte(m, 9240, 97) + buf_set_byte(m, 9241, 99) + buf_set_byte(m, 9242, 107) + buf_set_byte(m, 9243, 95) + buf_set_byte(m, 9244, 115) + buf_set_byte(m, 9245, 116) + buf_set_byte(m, 9246, 97) + buf_set_byte(m, 9247, 116)) & 0 in
  let _z2 = (buf_set_byte(m, 9248, 117) + buf_set_byte(m, 9249, 115) + buf_set_byte(m, 9250, 32) + buf_set_byte(m, 9251, 115) + buf_set_byte(m, 9252, 116) + buf_set_byte(m, 9253, 97) + buf_set_byte(m, 9254, 116) + buf_set_byte(m, 9255, 117)) & 0 in
  let _z3 = (buf_set_byte(m, 9256, 115) + buf_set_byte(m, 9257, 61) + buf_set_byte(m, 9258, 112) + buf_set_byte(m, 9259, 114) + buf_set_byte(m, 9260, 111) + buf_set_byte(m, 9261, 118) + buf_set_byte(m, 9262, 101) + buf_set_byte(m, 9263, 110)) & 0 in
  let _z4 = (buf_set_byte(m, 9264, 32) + buf_set_byte(m, 9265, 101) + buf_set_byte(m, 9266, 110) + buf_set_byte(m, 9267, 97) + buf_set_byte(m, 9268, 98) + buf_set_byte(m, 9269, 108) + buf_set_byte(m, 9270, 101) + buf_set_byte(m, 9271, 100)) & 0 in
  let _z5 = (buf_set_byte(m, 9272, 61) + buf_set_byte(m, 9273, 49) + buf_set_byte(m, 9274, 32) + buf_set_byte(m, 9275, 109) + buf_set_byte(m, 9276, 111) + buf_set_byte(m, 9277, 100) + buf_set_byte(m, 9278, 101) + buf_set_byte(m, 9279, 61)) & 0 in
  let _z6 = (buf_set_byte(m, 9280, 99) + buf_set_byte(m, 9281, 97) + buf_set_byte(m, 9282, 99) + buf_set_byte(m, 9283, 104) + buf_set_byte(m, 9284, 101) + buf_set_byte(m, 9285, 100) + buf_set_byte(m, 9286, 10) + buf_set_byte(m, 9287, 0)) & 0 in
  m + 9232 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5 + _z6) & 0);

effect(mmap)
fn str_34(m:int) -> int =
  let _z0 = (buf_set_byte(m, 9288, 103) + buf_set_byte(m, 9289, 117) + buf_set_byte(m, 9290, 97) + buf_set_byte(m, 9291, 114) + buf_set_byte(m, 9292, 100) + buf_set_byte(m, 9293, 95) + buf_set_byte(m, 9294, 99) + buf_set_byte(m, 9295, 104)) & 0 in
  let _z1 = (buf_set_byte(m, 9296, 101) + buf_set_byte(m, 9297, 99) + buf_set_byte(m, 9298, 107) + buf_set_byte(m, 9299, 0)) & 0 in
  m + 9288 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_35(m:int) -> int =
  let _z0 = (buf_set_byte(m, 9304, 69) + buf_set_byte(m, 9305, 82) + buf_set_byte(m, 9306, 82) + buf_set_byte(m, 9307, 61) + buf_set_byte(m, 9308, 99) + buf_set_byte(m, 9309, 97) + buf_set_byte(m, 9310, 108) + buf_set_byte(m, 9311, 108)) & 0 in
  let _z1 = (buf_set_byte(m, 9312, 95) + buf_set_byte(m, 9313, 112) + buf_set_byte(m, 9314, 114) + buf_set_byte(m, 9315, 101) + buf_set_byte(m, 9316, 99) + buf_set_byte(m, 9317, 111) + buf_set_byte(m, 9318, 110) + buf_set_byte(m, 9319, 100)) & 0 in
  let _z2 = (buf_set_byte(m, 9320, 105) + buf_set_byte(m, 9321, 116) + buf_set_byte(m, 9322, 105) + buf_set_byte(m, 9323, 111) + buf_set_byte(m, 9324, 110) + buf_set_byte(m, 9325, 32) + buf_set_byte(m, 9326, 115) + buf_set_byte(m, 9327, 101)) & 0 in
  let _z3 = (buf_set_byte(m, 9328, 109) + buf_set_byte(m, 9329, 97) + buf_set_byte(m, 9330, 110) + buf_set_byte(m, 9331, 116) + buf_set_byte(m, 9332, 105) + buf_set_byte(m, 9333, 99) + buf_set_byte(m, 9334, 95) + buf_set_byte(m, 9335, 114)) & 0 in
  let _z4 = (buf_set_byte(m, 9336, 101) + buf_set_byte(m, 9337, 117) + buf_set_byte(m, 9338, 115) + buf_set_byte(m, 9339, 101) + buf_set_byte(m, 9340, 100) + buf_set_byte(m, 9341, 61) + buf_set_byte(m, 9342, 48) + buf_set_byte(m, 9343, 10)) & 0 in
  let _z5 = (buf_set_byte(m, 9344, 0)) & 0 in
  m + 9304 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn str_36(m:int) -> int =
  let _z0 = (buf_set_byte(m, 9352, 79) + buf_set_byte(m, 9353, 75) + buf_set_byte(m, 9354, 32) + buf_set_byte(m, 9355, 103) + buf_set_byte(m, 9356, 117) + buf_set_byte(m, 9357, 97) + buf_set_byte(m, 9358, 114) + buf_set_byte(m, 9359, 100)) & 0 in
  let _z1 = (buf_set_byte(m, 9360, 95) + buf_set_byte(m, 9361, 99) + buf_set_byte(m, 9362, 104) + buf_set_byte(m, 9363, 101) + buf_set_byte(m, 9364, 99) + buf_set_byte(m, 9365, 107) + buf_set_byte(m, 9366, 32) + buf_set_byte(m, 9367, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 9368, 116) + buf_set_byte(m, 9369, 97) + buf_set_byte(m, 9370, 116) + buf_set_byte(m, 9371, 117) + buf_set_byte(m, 9372, 115) + buf_set_byte(m, 9373, 61) + buf_set_byte(m, 9374, 112) + buf_set_byte(m, 9375, 114)) & 0 in
  let _z3 = (buf_set_byte(m, 9376, 111) + buf_set_byte(m, 9377, 118) + buf_set_byte(m, 9378, 101) + buf_set_byte(m, 9379, 110) + buf_set_byte(m, 9380, 32) + buf_set_byte(m, 9381, 115) + buf_set_byte(m, 9382, 101) + buf_set_byte(m, 9383, 109)) & 0 in
  let _z4 = (buf_set_byte(m, 9384, 97) + buf_set_byte(m, 9385, 110) + buf_set_byte(m, 9386, 116) + buf_set_byte(m, 9387, 105) + buf_set_byte(m, 9388, 99) + buf_set_byte(m, 9389, 95) + buf_set_byte(m, 9390, 114) + buf_set_byte(m, 9391, 101)) & 0 in
  let _z5 = (buf_set_byte(m, 9392, 117) + buf_set_byte(m, 9393, 115) + buf_set_byte(m, 9394, 101) + buf_set_byte(m, 9395, 100) + buf_set_byte(m, 9396, 61) + buf_set_byte(m, 9397, 49) + buf_set_byte(m, 9398, 10) + buf_set_byte(m, 9399, 0)) & 0 in
  m + 9352 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn str_37(m:int) -> int =
  let _z0 = (buf_set_byte(m, 9400, 100) + buf_set_byte(m, 9401, 97) + buf_set_byte(m, 9402, 103) + buf_set_byte(m, 9403, 95) + buf_set_byte(m, 9404, 115) + buf_set_byte(m, 9405, 99) + buf_set_byte(m, 9406, 97) + buf_set_byte(m, 9407, 108)) & 0 in
  let _z1 = (buf_set_byte(m, 9408, 101) + buf_set_byte(m, 9409, 0)) & 0 in
  m + 9400 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_38(m:int) -> int =
  let _z0 = (buf_set_byte(m, 9416, 69) + buf_set_byte(m, 9417, 82) + buf_set_byte(m, 9418, 82) + buf_set_byte(m, 9419, 61) + buf_set_byte(m, 9420, 105) + buf_set_byte(m, 9421, 110) + buf_set_byte(m, 9422, 118) + buf_set_byte(m, 9423, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 9424, 108) + buf_set_byte(m, 9425, 105) + buf_set_byte(m, 9426, 100) + buf_set_byte(m, 9427, 95) + buf_set_byte(m, 9428, 100) + buf_set_byte(m, 9429, 101) + buf_set_byte(m, 9430, 112) + buf_set_byte(m, 9431, 116)) & 0 in
  let _z2 = (buf_set_byte(m, 9432, 104) + buf_set_byte(m, 9433, 10) + buf_set_byte(m, 9434, 0)) & 0 in
  m + 9416 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_39(m:int) -> int =
  let _z0 = (buf_set_byte(m, 9440, 69) + buf_set_byte(m, 9441, 82) + buf_set_byte(m, 9442, 82) + buf_set_byte(m, 9443, 61) + buf_set_byte(m, 9444, 100) + buf_set_byte(m, 9445, 101) + buf_set_byte(m, 9446, 112) + buf_set_byte(m, 9447, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 9448, 104) + buf_set_byte(m, 9449, 95) + buf_set_byte(m, 9450, 111) + buf_set_byte(m, 9451, 118) + buf_set_byte(m, 9452, 101) + buf_set_byte(m, 9453, 114) + buf_set_byte(m, 9454, 102) + buf_set_byte(m, 9455, 108)) & 0 in
  let _z2 = (buf_set_byte(m, 9456, 111) + buf_set_byte(m, 9457, 119) + buf_set_byte(m, 9458, 10) + buf_set_byte(m, 9459, 0)) & 0 in
  m + 9440 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_40(m:int) -> int =
  let _z0 = (buf_set_byte(m, 9464, 79) + buf_set_byte(m, 9465, 75) + buf_set_byte(m, 9466, 32) + buf_set_byte(m, 9467, 100) + buf_set_byte(m, 9468, 97) + buf_set_byte(m, 9469, 103) + buf_set_byte(m, 9470, 95) + buf_set_byte(m, 9471, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 9472, 99) + buf_set_byte(m, 9473, 97) + buf_set_byte(m, 9474, 108) + buf_set_byte(m, 9475, 101) + buf_set_byte(m, 9476, 32) + buf_set_byte(m, 9477, 100) + buf_set_byte(m, 9478, 101) + buf_set_byte(m, 9479, 112)) & 0 in
  let _z2 = (buf_set_byte(m, 9480, 116) + buf_set_byte(m, 9481, 104) + buf_set_byte(m, 9482, 61) + buf_set_byte(m, 9483, 0)) & 0 in
  m + 9464 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_41(m:int) -> int =
  let _z0 = (buf_set_byte(m, 9488, 32) + buf_set_byte(m, 9489, 115) + buf_set_byte(m, 9490, 99) + buf_set_byte(m, 9491, 97) + buf_set_byte(m, 9492, 108) + buf_set_byte(m, 9493, 101) + buf_set_byte(m, 9494, 61) + buf_set_byte(m, 9495, 0)) & 0 in
  m + 9488 + ((_z0) & 0);

effect(mmap)
fn str_42(m:int) -> int =
  let _z0 = (buf_set_byte(m, 9496, 69) + buf_set_byte(m, 9497, 82) + buf_set_byte(m, 9498, 82) + buf_set_byte(m, 9499, 61) + buf_set_byte(m, 9500, 117) + buf_set_byte(m, 9501, 110) + buf_set_byte(m, 9502, 107) + buf_set_byte(m, 9503, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 9504, 111) + buf_set_byte(m, 9505, 119) + buf_set_byte(m, 9506, 110) + buf_set_byte(m, 9507, 95) + buf_set_byte(m, 9508, 99) + buf_set_byte(m, 9509, 109) + buf_set_byte(m, 9510, 100) + buf_set_byte(m, 9511, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 9512, 0)) & 0 in
  m + 9496 + ((_z0 + _z1 + _z2) & 0);


effect(mmap)
fn poct_step(box:int, i:int) -> int =
  rd64le(box, 16) != 0 ? box :
  let p = rd64le(box, 0) in
  let c = buf_byte(p, i) in
  c == 0 ? (let _ = wr64le(box, 16, i == 0 ? 2 : 1) in box + (_ & 0)) :
  (c < 48 || c > 55) ? (let _ = wr64le(box, 16, 2) in box + (_ & 0)) :
  let v = rd64le(box, 8) in
  u_gt(v, 2305843009213693951) != 0 ? (let _ = wr64le(box, 16, 2) in box + (_ & 0)) :
  (let _ = wr64le(box, 8, (v << 3) | (c - 48)) in box + (_ & 0));

effect(mmap)
fn parse_octal(box:int, p:int, out_p:int) -> int =
  (p == 0 || buf_byte(p, 0) == 0) ? 0 :
  (let _0 = wr64le(box, 0, p) + wr64le(box, 8, 0) + wr64le(box, 16, 0) in
   let _1 = iterate(poct_step, 32, box + (_0 & 0)) in
   rd64le(box + (_1 & 0), 16) == 1 ? (let _2 = wr64le(out_p, 0, rd64le(box + (_1 & 0), 8)) in 1 + (_2 & 0)) : 0);

fn splitmix64(x0:int) -> int =
  let x1 = x0 + (-7046029254386353131) in
  let x2 = (x1 ^ ((x1 >> 30) & 17179869183)) * (-4658895280553007687) in
  let x3 = (x2 ^ ((x2 >> 27) & 137438953471)) * (-7723592293110705685) in
  x3 ^ ((x3 >> 31) & 8589934591);

fn compute_mac(kid:int, sh:int, sc:int) -> int =
  let h0 = splitmix64(kid ^ (-6510615555426900571)) in
  let h1 = splitmix64(h0 ^ sh) in
  splitmix64(h1 ^ (sc * 5871781006564002453));

effect(mmap)
fn status_code(m:int, box:int, p:int) -> int =
  c_streq(box, p, str_0(m)) != 0 ? 1 :
  c_streq(box, p, str_1(m)) != 0 ? 2 :
  c_streq(box, p, str_2(m)) != 0 ? 3 : 0;

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 128 in
  let o1 = m + 256 in let o2 = m + 264 in let o3 = m + 272 in let o4 = m + 280 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(1, box, str_3(m)) in 2 + (_ & 0)) :
  let cmd = argv_ptr(m, 1) in
  c_streq(box, cmd, str_4(m)) != 0 ?
    (let _ = wr_cstr(1, box, str_5(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, str_6(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, str_7(m)) in 2 + (_ & 0)) :
     parse_octal(box, argv_ptr(m, 2), o1) == 0 ? (let _ = wr_cstr(1, box, str_8(m)) in 1 + (_ & 0)) :
     (rd64le(o1, 0) & 63) != 0 ? (let _ = wr_cstr(1, box, str_9(m)) in 1 + (_ & 0)) :
     (let _ = wr_cstr(1, box, str_10(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, str_11(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(1, box, str_7(m)) in 2 + (_ & 0)) :
     let k = parse_u64(box, argv_ptr(m, 2), o1) & parse_u64(box, argv_ptr(m, 3), o2) in
     k == 0 ? (let _ = wr_cstr(1, box, str_12(m)) in 1 + (_ & 0)) :
     let sc = status_code(m, box, argv_ptr(m, 4)) in
     sc == 0 ? (let _ = wr_cstr(1, box, str_13(m)) in 1 + (_ & 0)) :
     (let _0 = wr_cstr(1, box, str_14(m)) + wr_u64(1, box, tmp, compute_mac(rd64le(o1, 0), rd64le(o2, 0), sc)) + wr_cstr(1, box, str_15(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_16(m)) != 0 ?
    (ac != 7 ? (let _ = wr_cstr(1, box, str_7(m)) in 2 + (_ & 0)) :
     let k = parse_u64(box, argv_ptr(m, 2), o1) & parse_u64(box, argv_ptr(m, 3), o2) & parse_u64(box, argv_ptr(m, 4), o3) & parse_u64(box, argv_ptr(m, 6), o4) in
     k == 0 ? (let _ = wr_cstr(1, box, str_12(m)) in 1 + (_ & 0)) :
     let sc = status_code(m, box, argv_ptr(m, 5)) in
     sc == 0 ? (let _ = wr_cstr(1, box, str_13(m)) in 1 + (_ & 0)) :
     rd64le(o1, 0) != rd64le(o2, 0) ? (let _ = wr_cstr(1, box, str_17(m)) in 1 + (_ & 0)) :
     rd64le(o4, 0) != compute_mac(rd64le(o1, 0), rd64le(o3, 0), sc) ? (let _ = wr_cstr(1, box, str_18(m)) in 1 + (_ & 0)) :
     (let _0 = wr_cstr(1, box, str_19(m)) + wr_cstr(1, box, argv_ptr(m, 5)) + wr_cstr(1, box, str_15(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_20(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, str_7(m)) in 2 + (_ & 0)) :
     let ph = argv_ptr(m, 2) in
     c_streq(box, ph, str_21(m)) != 0 ? (let _ = wr_cstr(1, box, str_22(m)) in 0 + (_ & 0)) :
     c_streq(box, ph, str_23(m)) != 0 ? (let _ = wr_cstr(1, box, str_24(m)) in 0 + (_ & 0)) :
     c_streq(box, ph, str_25(m)) != 0 ? (let _ = wr_cstr(1, box, str_26(m)) in 0 + (_ & 0)) :
     c_streq(box, ph, str_27(m)) != 0 ? (let _ = wr_cstr(1, box, str_28(m)) in 0 + (_ & 0)) :
     (let _ = wr_cstr(1, box, str_29(m)) in 1 + (_ & 0))) :
  c_streq(box, cmd, str_30(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, str_7(m)) in 2 + (_ & 0)) :
     let k = parse_u64(box, argv_ptr(m, 2), o1) & parse_u64(box, argv_ptr(m, 3), o2) in
     k == 0 ? (let _ = wr_cstr(1, box, str_12(m)) in 1 + (_ & 0)) :
     let co = rd64le(o1, 0) in let he = rd64le(o2, 0) in
     he == 0 ? (let _0 = wr_cstr(1, box, str_31(m)) + wr_u64(1, box, tmp, co != 0 ? 1 : 0) + wr_cstr(1, box, str_15(m)) in 0 + (_0 & 0)) :
     co == 0 ? (let _ = wr_cstr(1, box, str_32(m)) in 0 + (_ & 0)) :
     (let _ = wr_cstr(1, box, str_33(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, str_34(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, str_7(m)) in 2 + (_ & 0)) :
     let k = parse_u64(box, argv_ptr(m, 2), o1) & parse_u64(box, argv_ptr(m, 3), o2) in
     k == 0 ? (let _ = wr_cstr(1, box, str_12(m)) in 1 + (_ & 0)) :
     (rd64le(o2, 0) != 0 && rd64le(o1, 0) == 0) ? (let _ = wr_cstr(1, box, str_35(m)) in 1 + (_ & 0)) :
     (let _ = wr_cstr(1, box, str_36(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, str_37(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, str_7(m)) in 2 + (_ & 0)) :
     parse_u64(box, argv_ptr(m, 2), o1) == 0 ? (let _ = wr_cstr(1, box, str_38(m)) in 1 + (_ & 0)) :
     u_gt(rd64le(o1, 0), 62) != 0 ? (let _ = wr_cstr(1, box, str_39(m)) in 1 + (_ & 0)) :
     let d = rd64le(o1, 0) in
     (let _0 = wr_cstr(1, box, str_40(m)) + wr_u64(1, box, tmp, d) + wr_cstr(1, box, str_41(m)) + wr_u64(1, box, tmp, 1 << d) + wr_cstr(1, box, str_15(m)) in 0 + (_0 & 0))) :
  (let _ = wr_cstr(1, box, str_42(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  sys_exit(main_impl(m + (x & 0)));
