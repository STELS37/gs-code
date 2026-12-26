// Pure-GS zero-libc port of phase75/native_language_budget_core_harness.c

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
  let _z2 = (buf_set_byte(m, 8248, 116) + buf_set_byte(m, 8249, 105) + buf_set_byte(m, 8250, 118) + buf_set_byte(m, 8251, 101) + buf_set_byte(m, 8252, 95) + buf_set_byte(m, 8253, 108) + buf_set_byte(m, 8254, 97) + buf_set_byte(m, 8255, 110)) & 0 in
  let _z3 = (buf_set_byte(m, 8256, 103) + buf_set_byte(m, 8257, 117) + buf_set_byte(m, 8258, 97) + buf_set_byte(m, 8259, 103) + buf_set_byte(m, 8260, 101) + buf_set_byte(m, 8261, 95) + buf_set_byte(m, 8262, 98) + buf_set_byte(m, 8263, 117)) & 0 in
  let _z4 = (buf_set_byte(m, 8264, 100) + buf_set_byte(m, 8265, 103) + buf_set_byte(m, 8266, 101) + buf_set_byte(m, 8267, 116) + buf_set_byte(m, 8268, 61) + buf_set_byte(m, 8269, 0)) & 0 in
  m + 8232 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn str_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8272, 47) + buf_set_byte(m, 8273, 56) + buf_set_byte(m, 8274, 10) + buf_set_byte(m, 8275, 0)) & 0 in
  m + 8272 + ((_z0) & 0);

effect(mmap)
fn str_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8280, 107) + buf_set_byte(m, 8281, 118) + buf_set_byte(m, 8282, 95) + buf_set_byte(m, 8283, 114) + buf_set_byte(m, 8284, 101) + buf_set_byte(m, 8285, 115) + buf_set_byte(m, 8286, 101) + buf_set_byte(m, 8287, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 8288, 118) + buf_set_byte(m, 8289, 101) + buf_set_byte(m, 8290, 100) + buf_set_byte(m, 8291, 95) + buf_set_byte(m, 8292, 98) + buf_set_byte(m, 8293, 121) + buf_set_byte(m, 8294, 116) + buf_set_byte(m, 8295, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 8296, 115) + buf_set_byte(m, 8297, 0)) & 0 in
  m + 8280 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8304, 69) + buf_set_byte(m, 8305, 82) + buf_set_byte(m, 8306, 82) + buf_set_byte(m, 8307, 61) + buf_set_byte(m, 8308, 98) + buf_set_byte(m, 8309, 97) + buf_set_byte(m, 8310, 100) + buf_set_byte(m, 8311, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 8312, 97) + buf_set_byte(m, 8313, 114) + buf_set_byte(m, 8314, 103) + buf_set_byte(m, 8315, 99) + buf_set_byte(m, 8316, 10) + buf_set_byte(m, 8317, 0)) & 0 in
  m + 8304 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8320, 69) + buf_set_byte(m, 8321, 82) + buf_set_byte(m, 8322, 82) + buf_set_byte(m, 8323, 61) + buf_set_byte(m, 8324, 105) + buf_set_byte(m, 8325, 110) + buf_set_byte(m, 8326, 118) + buf_set_byte(m, 8327, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8328, 108) + buf_set_byte(m, 8329, 105) + buf_set_byte(m, 8330, 100) + buf_set_byte(m, 8331, 95) + buf_set_byte(m, 8332, 97) + buf_set_byte(m, 8333, 114) + buf_set_byte(m, 8334, 103) + buf_set_byte(m, 8335, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 8336, 0)) & 0 in
  m + 8320 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8344, 69) + buf_set_byte(m, 8345, 82) + buf_set_byte(m, 8346, 82) + buf_set_byte(m, 8347, 61) + buf_set_byte(m, 8348, 105) + buf_set_byte(m, 8349, 110) + buf_set_byte(m, 8350, 118) + buf_set_byte(m, 8351, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8352, 108) + buf_set_byte(m, 8353, 105) + buf_set_byte(m, 8354, 100) + buf_set_byte(m, 8355, 95) + buf_set_byte(m, 8356, 111) + buf_set_byte(m, 8357, 114) + buf_set_byte(m, 8358, 95) + buf_set_byte(m, 8359, 111)) & 0 in
  let _z2 = (buf_set_byte(m, 8360, 118) + buf_set_byte(m, 8361, 101) + buf_set_byte(m, 8362, 114) + buf_set_byte(m, 8363, 102) + buf_set_byte(m, 8364, 108) + buf_set_byte(m, 8365, 111) + buf_set_byte(m, 8366, 119) + buf_set_byte(m, 8367, 10)) & 0 in
  let _z3 = (buf_set_byte(m, 8368, 0)) & 0 in
  m + 8344 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn str_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8376, 79) + buf_set_byte(m, 8377, 75) + buf_set_byte(m, 8378, 32) + buf_set_byte(m, 8379, 107) + buf_set_byte(m, 8380, 118) + buf_set_byte(m, 8381, 95) + buf_set_byte(m, 8382, 114) + buf_set_byte(m, 8383, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8384, 115) + buf_set_byte(m, 8385, 101) + buf_set_byte(m, 8386, 114) + buf_set_byte(m, 8387, 118) + buf_set_byte(m, 8388, 101) + buf_set_byte(m, 8389, 100) + buf_set_byte(m, 8390, 95) + buf_set_byte(m, 8391, 98)) & 0 in
  let _z2 = (buf_set_byte(m, 8392, 121) + buf_set_byte(m, 8393, 116) + buf_set_byte(m, 8394, 101) + buf_set_byte(m, 8395, 115) + buf_set_byte(m, 8396, 32) + buf_set_byte(m, 8397, 98) + buf_set_byte(m, 8398, 121) + buf_set_byte(m, 8399, 116)) & 0 in
  let _z3 = (buf_set_byte(m, 8400, 101) + buf_set_byte(m, 8401, 115) + buf_set_byte(m, 8402, 61) + buf_set_byte(m, 8403, 0)) & 0 in
  m + 8376 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn str_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8408, 10) + buf_set_byte(m, 8409, 0)) & 0 in
  m + 8408 + ((_z0) & 0);

effect(mmap)
fn str_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8416, 107) + buf_set_byte(m, 8417, 118) + buf_set_byte(m, 8418, 95) + buf_set_byte(m, 8419, 112) + buf_set_byte(m, 8420, 97) + buf_set_byte(m, 8421, 103) + buf_set_byte(m, 8422, 101) + buf_set_byte(m, 8423, 115)) & 0 in
  let _z1 = (buf_set_byte(m, 8424, 95) + buf_set_byte(m, 8425, 110) + buf_set_byte(m, 8426, 101) + buf_set_byte(m, 8427, 101) + buf_set_byte(m, 8428, 100) + buf_set_byte(m, 8429, 101) + buf_set_byte(m, 8430, 100) + buf_set_byte(m, 8431, 0)) & 0 in
  m + 8416 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8432, 79) + buf_set_byte(m, 8433, 75) + buf_set_byte(m, 8434, 32) + buf_set_byte(m, 8435, 107) + buf_set_byte(m, 8436, 118) + buf_set_byte(m, 8437, 95) + buf_set_byte(m, 8438, 112) + buf_set_byte(m, 8439, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8440, 103) + buf_set_byte(m, 8441, 101) + buf_set_byte(m, 8442, 115) + buf_set_byte(m, 8443, 95) + buf_set_byte(m, 8444, 110) + buf_set_byte(m, 8445, 101) + buf_set_byte(m, 8446, 101) + buf_set_byte(m, 8447, 100)) & 0 in
  let _z2 = (buf_set_byte(m, 8448, 101) + buf_set_byte(m, 8449, 100) + buf_set_byte(m, 8450, 32) + buf_set_byte(m, 8451, 112) + buf_set_byte(m, 8452, 97) + buf_set_byte(m, 8453, 103) + buf_set_byte(m, 8454, 101) + buf_set_byte(m, 8455, 115)) & 0 in
  let _z3 = (buf_set_byte(m, 8456, 61) + buf_set_byte(m, 8457, 0)) & 0 in
  m + 8432 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn str_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8464, 115) + buf_set_byte(m, 8465, 104) + buf_set_byte(m, 8466, 97) + buf_set_byte(m, 8467, 114) + buf_set_byte(m, 8468, 101) + buf_set_byte(m, 8469, 100) + buf_set_byte(m, 8470, 95) + buf_set_byte(m, 8471, 107)) & 0 in
  let _z1 = (buf_set_byte(m, 8472, 118) + buf_set_byte(m, 8473, 95) + buf_set_byte(m, 8474, 98) + buf_set_byte(m, 8475, 117) + buf_set_byte(m, 8476, 100) + buf_set_byte(m, 8477, 103) + buf_set_byte(m, 8478, 101) + buf_set_byte(m, 8479, 116)) & 0 in
  let _z2 = (buf_set_byte(m, 8480, 0)) & 0 in
  m + 8464 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8488, 69) + buf_set_byte(m, 8489, 82) + buf_set_byte(m, 8490, 82) + buf_set_byte(m, 8491, 61) + buf_set_byte(m, 8492, 111) + buf_set_byte(m, 8493, 118) + buf_set_byte(m, 8494, 101) + buf_set_byte(m, 8495, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 8496, 102) + buf_set_byte(m, 8497, 108) + buf_set_byte(m, 8498, 111) + buf_set_byte(m, 8499, 119) + buf_set_byte(m, 8500, 10) + buf_set_byte(m, 8501, 0)) & 0 in
  m + 8488 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8504, 79) + buf_set_byte(m, 8505, 75) + buf_set_byte(m, 8506, 32) + buf_set_byte(m, 8507, 115) + buf_set_byte(m, 8508, 104) + buf_set_byte(m, 8509, 97) + buf_set_byte(m, 8510, 114) + buf_set_byte(m, 8511, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8512, 100) + buf_set_byte(m, 8513, 95) + buf_set_byte(m, 8514, 107) + buf_set_byte(m, 8515, 118) + buf_set_byte(m, 8516, 95) + buf_set_byte(m, 8517, 98) + buf_set_byte(m, 8518, 117) + buf_set_byte(m, 8519, 100)) & 0 in
  let _z2 = (buf_set_byte(m, 8520, 103) + buf_set_byte(m, 8521, 101) + buf_set_byte(m, 8522, 116) + buf_set_byte(m, 8523, 32) + buf_set_byte(m, 8524, 116) + buf_set_byte(m, 8525, 111) + buf_set_byte(m, 8526, 116) + buf_set_byte(m, 8527, 97)) & 0 in
  let _z3 = (buf_set_byte(m, 8528, 108) + buf_set_byte(m, 8529, 61) + buf_set_byte(m, 8530, 0)) & 0 in
  m + 8504 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn str_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8536, 99) + buf_set_byte(m, 8537, 104) + buf_set_byte(m, 8538, 101) + buf_set_byte(m, 8539, 99) + buf_set_byte(m, 8540, 107) + buf_set_byte(m, 8541, 95) + buf_set_byte(m, 8542, 98) + buf_set_byte(m, 8543, 117)) & 0 in
  let _z1 = (buf_set_byte(m, 8544, 100) + buf_set_byte(m, 8545, 103) + buf_set_byte(m, 8546, 101) + buf_set_byte(m, 8547, 116) + buf_set_byte(m, 8548, 0)) & 0 in
  m + 8536 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8552, 69) + buf_set_byte(m, 8553, 82) + buf_set_byte(m, 8554, 82) + buf_set_byte(m, 8555, 61) + buf_set_byte(m, 8556, 71) + buf_set_byte(m, 8557, 83) + buf_set_byte(m, 8558, 95) + buf_set_byte(m, 8559, 77)) & 0 in
  let _z1 = (buf_set_byte(m, 8560, 79) + buf_set_byte(m, 8561, 68) + buf_set_byte(m, 8562, 69) + buf_set_byte(m, 8563, 76) + buf_set_byte(m, 8564, 95) + buf_set_byte(m, 8565, 77) + buf_set_byte(m, 8566, 69) + buf_set_byte(m, 8567, 77)) & 0 in
  let _z2 = (buf_set_byte(m, 8568, 79) + buf_set_byte(m, 8569, 82) + buf_set_byte(m, 8570, 89) + buf_set_byte(m, 8571, 95) + buf_set_byte(m, 8572, 66) + buf_set_byte(m, 8573, 85) + buf_set_byte(m, 8574, 68) + buf_set_byte(m, 8575, 71)) & 0 in
  let _z3 = (buf_set_byte(m, 8576, 69) + buf_set_byte(m, 8577, 84) + buf_set_byte(m, 8578, 32) + buf_set_byte(m, 8579, 115) + buf_set_byte(m, 8580, 101) + buf_set_byte(m, 8581, 108) + buf_set_byte(m, 8582, 101) + buf_set_byte(m, 8583, 99)) & 0 in
  let _z4 = (buf_set_byte(m, 8584, 116) + buf_set_byte(m, 8585, 101) + buf_set_byte(m, 8586, 100) + buf_set_byte(m, 8587, 61) + buf_set_byte(m, 8588, 110) + buf_set_byte(m, 8589, 117) + buf_set_byte(m, 8590, 108) + buf_set_byte(m, 8591, 108)) & 0 in
  let _z5 = (buf_set_byte(m, 8592, 10) + buf_set_byte(m, 8593, 0)) & 0 in
  m + 8552 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _z5) & 0);

effect(mmap)
fn str_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8600, 79) + buf_set_byte(m, 8601, 75) + buf_set_byte(m, 8602, 32) + buf_set_byte(m, 8603, 99) + buf_set_byte(m, 8604, 104) + buf_set_byte(m, 8605, 101) + buf_set_byte(m, 8606, 99) + buf_set_byte(m, 8607, 107)) & 0 in
  let _z1 = (buf_set_byte(m, 8608, 95) + buf_set_byte(m, 8609, 98) + buf_set_byte(m, 8610, 117) + buf_set_byte(m, 8611, 100) + buf_set_byte(m, 8612, 103) + buf_set_byte(m, 8613, 101) + buf_set_byte(m, 8614, 116) + buf_set_byte(m, 8615, 32)) & 0 in
  let _z2 = (buf_set_byte(m, 8616, 112) + buf_set_byte(m, 8617, 101) + buf_set_byte(m, 8618, 97) + buf_set_byte(m, 8619, 107) + buf_set_byte(m, 8620, 61) + buf_set_byte(m, 8621, 0)) & 0 in
  m + 8600 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8624, 32) + buf_set_byte(m, 8625, 98) + buf_set_byte(m, 8626, 117) + buf_set_byte(m, 8627, 100) + buf_set_byte(m, 8628, 103) + buf_set_byte(m, 8629, 101) + buf_set_byte(m, 8630, 116) + buf_set_byte(m, 8631, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 8632, 0)) & 0 in
  m + 8624 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8640, 32) + buf_set_byte(m, 8641, 104) + buf_set_byte(m, 8642, 101) + buf_set_byte(m, 8643, 97) + buf_set_byte(m, 8644, 100) + buf_set_byte(m, 8645, 114) + buf_set_byte(m, 8646, 111) + buf_set_byte(m, 8647, 111)) & 0 in
  let _z1 = (buf_set_byte(m, 8648, 109) + buf_set_byte(m, 8649, 61) + buf_set_byte(m, 8650, 0)) & 0 in
  m + 8640 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8656, 108) + buf_set_byte(m, 8657, 111) + buf_set_byte(m, 8658, 103) + buf_set_byte(m, 8659, 105) + buf_set_byte(m, 8660, 116) + buf_set_byte(m, 8661, 115) + buf_set_byte(m, 8662, 95) + buf_set_byte(m, 8663, 98)) & 0 in
  let _z1 = (buf_set_byte(m, 8664, 121) + buf_set_byte(m, 8665, 116) + buf_set_byte(m, 8666, 101) + buf_set_byte(m, 8667, 115) + buf_set_byte(m, 8668, 0)) & 0 in
  m + 8656 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8672, 97) + buf_set_byte(m, 8673, 108) + buf_set_byte(m, 8674, 108) + buf_set_byte(m, 8675, 0)) & 0 in
  m + 8672 + ((_z0) & 0);

effect(mmap)
fn str_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8680, 79) + buf_set_byte(m, 8681, 75) + buf_set_byte(m, 8682, 32) + buf_set_byte(m, 8683, 108) + buf_set_byte(m, 8684, 111) + buf_set_byte(m, 8685, 103) + buf_set_byte(m, 8686, 105) + buf_set_byte(m, 8687, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 8688, 115) + buf_set_byte(m, 8689, 95) + buf_set_byte(m, 8690, 98) + buf_set_byte(m, 8691, 121) + buf_set_byte(m, 8692, 116) + buf_set_byte(m, 8693, 101) + buf_set_byte(m, 8694, 115) + buf_set_byte(m, 8695, 32)) & 0 in
  let _z2 = (buf_set_byte(m, 8696, 98) + buf_set_byte(m, 8697, 121) + buf_set_byte(m, 8698, 116) + buf_set_byte(m, 8699, 101) + buf_set_byte(m, 8700, 115) + buf_set_byte(m, 8701, 61) + buf_set_byte(m, 8702, 0)) & 0 in
  m + 8680 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8704, 108) + buf_set_byte(m, 8705, 97) + buf_set_byte(m, 8706, 115) + buf_set_byte(m, 8707, 116) + buf_set_byte(m, 8708, 0)) & 0 in
  m + 8704 + ((_z0) & 0);

effect(mmap)
fn str_24(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8712, 69) + buf_set_byte(m, 8713, 82) + buf_set_byte(m, 8714, 82) + buf_set_byte(m, 8715, 61) + buf_set_byte(m, 8716, 105) + buf_set_byte(m, 8717, 110) + buf_set_byte(m, 8718, 118) + buf_set_byte(m, 8719, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8720, 108) + buf_set_byte(m, 8721, 105) + buf_set_byte(m, 8722, 100) + buf_set_byte(m, 8723, 95) + buf_set_byte(m, 8724, 109) + buf_set_byte(m, 8725, 111) + buf_set_byte(m, 8726, 100) + buf_set_byte(m, 8727, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 8728, 10) + buf_set_byte(m, 8729, 0)) & 0 in
  m + 8712 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_25(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8736, 114) + buf_set_byte(m, 8737, 111) + buf_set_byte(m, 8738, 117) + buf_set_byte(m, 8739, 116) + buf_set_byte(m, 8740, 101) + buf_set_byte(m, 8741, 95) + buf_set_byte(m, 8742, 115) + buf_set_byte(m, 8743, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8744, 108) + buf_set_byte(m, 8745, 101) + buf_set_byte(m, 8746, 99) + buf_set_byte(m, 8747, 116) + buf_set_byte(m, 8748, 0)) & 0 in
  m + 8736 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_26(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8752, 79) + buf_set_byte(m, 8753, 75) + buf_set_byte(m, 8754, 32) + buf_set_byte(m, 8755, 114) + buf_set_byte(m, 8756, 111) + buf_set_byte(m, 8757, 117) + buf_set_byte(m, 8758, 116) + buf_set_byte(m, 8759, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8760, 95) + buf_set_byte(m, 8761, 115) + buf_set_byte(m, 8762, 101) + buf_set_byte(m, 8763, 108) + buf_set_byte(m, 8764, 101) + buf_set_byte(m, 8765, 99) + buf_set_byte(m, 8766, 116) + buf_set_byte(m, 8767, 32)) & 0 in
  let _z2 = (buf_set_byte(m, 8768, 105) + buf_set_byte(m, 8769, 100) + buf_set_byte(m, 8770, 120) + buf_set_byte(m, 8771, 61) + buf_set_byte(m, 8772, 0)) & 0 in
  m + 8752 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_27(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8776, 32) + buf_set_byte(m, 8777, 110) + buf_set_byte(m, 8778, 115) + buf_set_byte(m, 8779, 61) + buf_set_byte(m, 8780, 0)) & 0 in
  m + 8776 + ((_z0) & 0);

effect(mmap)
fn str_28(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8784, 99) + buf_set_byte(m, 8785, 104) + buf_set_byte(m, 8786, 101) + buf_set_byte(m, 8787, 99) + buf_set_byte(m, 8788, 107) + buf_set_byte(m, 8789, 95) + buf_set_byte(m, 8790, 98) + buf_set_byte(m, 8791, 105)) & 0 in
  let _z1 = (buf_set_byte(m, 8792, 110) + buf_set_byte(m, 8793, 100) + buf_set_byte(m, 8794, 105) + buf_set_byte(m, 8795, 110) + buf_set_byte(m, 8796, 103) + buf_set_byte(m, 8797, 0)) & 0 in
  m + 8784 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_29(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8800, 69) + buf_set_byte(m, 8801, 82) + buf_set_byte(m, 8802, 82) + buf_set_byte(m, 8803, 61) + buf_set_byte(m, 8804, 110) + buf_set_byte(m, 8805, 111) + buf_set_byte(m, 8806, 110) + buf_set_byte(m, 8807, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 8808, 105) + buf_set_byte(m, 8809, 109) + buf_set_byte(m, 8810, 109) + buf_set_byte(m, 8811, 117) + buf_set_byte(m, 8812, 116) + buf_set_byte(m, 8813, 97) + buf_set_byte(m, 8814, 98) + buf_set_byte(m, 8815, 108)) & 0 in
  let _z2 = (buf_set_byte(m, 8816, 101) + buf_set_byte(m, 8817, 95) + buf_set_byte(m, 8818, 104) + buf_set_byte(m, 8819, 97) + buf_set_byte(m, 8820, 110) + buf_set_byte(m, 8821, 100) + buf_set_byte(m, 8822, 108) + buf_set_byte(m, 8823, 101)) & 0 in
  let _z3 = (buf_set_byte(m, 8824, 10) + buf_set_byte(m, 8825, 0)) & 0 in
  m + 8800 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn str_30(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8832, 79) + buf_set_byte(m, 8833, 75) + buf_set_byte(m, 8834, 32) + buf_set_byte(m, 8835, 99) + buf_set_byte(m, 8836, 104) + buf_set_byte(m, 8837, 101) + buf_set_byte(m, 8838, 99) + buf_set_byte(m, 8839, 107)) & 0 in
  let _z1 = (buf_set_byte(m, 8840, 95) + buf_set_byte(m, 8841, 98) + buf_set_byte(m, 8842, 105) + buf_set_byte(m, 8843, 110) + buf_set_byte(m, 8844, 100) + buf_set_byte(m, 8845, 105) + buf_set_byte(m, 8846, 110) + buf_set_byte(m, 8847, 103)) & 0 in
  let _z2 = (buf_set_byte(m, 8848, 32) + buf_set_byte(m, 8849, 105) + buf_set_byte(m, 8850, 109) + buf_set_byte(m, 8851, 109) + buf_set_byte(m, 8852, 117) + buf_set_byte(m, 8853, 116) + buf_set_byte(m, 8854, 97) + buf_set_byte(m, 8855, 98)) & 0 in
  let _z3 = (buf_set_byte(m, 8856, 108) + buf_set_byte(m, 8857, 101) + buf_set_byte(m, 8858, 61) + buf_set_byte(m, 8859, 49) + buf_set_byte(m, 8860, 10) + buf_set_byte(m, 8861, 0)) & 0 in
  m + 8832 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn str_31(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8864, 69) + buf_set_byte(m, 8865, 82) + buf_set_byte(m, 8866, 82) + buf_set_byte(m, 8867, 61) + buf_set_byte(m, 8868, 117) + buf_set_byte(m, 8869, 110) + buf_set_byte(m, 8870, 107) + buf_set_byte(m, 8871, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 8872, 111) + buf_set_byte(m, 8873, 119) + buf_set_byte(m, 8874, 110) + buf_set_byte(m, 8875, 95) + buf_set_byte(m, 8876, 99) + buf_set_byte(m, 8877, 109) + buf_set_byte(m, 8878, 100) + buf_set_byte(m, 8879, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 8880, 0)) & 0 in
  m + 8864 + ((_z0 + _z1 + _z2) & 0);


effect(mmap)
fn mul_u64_chk(a:int, b:int, out_p:int) -> int =
  (a != 0 && u_gt(b, u_div_pos(-1, a)) != 0) ? 0 :
  (let _ = wr64le(out_p, 0, a * b) in 1 + (_ & 0));

effect(mmap)
fn kv_reserved_calc(l:int, kh:int, hw:int, pt:int, pg:int, out_p:int) -> int =
  (l == 0 || kh == 0 || hw == 0 || pt == 0) ? 0 :
  let _0 = wr64le(out_p, 0, 8) in
  let ok1 = mul_u64_chk(rd64le(out_p, 0), l, out_p) in
  let ok2 = ok1 != 0 ? mul_u64_chk(rd64le(out_p, 0), kh, out_p) : 0 in
  let ok3 = ok2 != 0 ? mul_u64_chk(rd64le(out_p, 0), hw, out_p) : 0 in
  let ok4 = ok3 != 0 ? mul_u64_chk(rd64le(out_p, 0), pt, out_p) : 0 in
  (ok4 != 0 ? mul_u64_chk(rd64le(out_p, 0), pg, out_p) : 0) + (_0 & 0);

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 128 in
  let o1 = m + 256 in
  let o2 = m + 264 in
  let o3 = m + 272 in
  let o4 = m + 280 in
  let o5 = m + 288 in
  let out = m + 296 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(1, box, str_0(m)) in 2 + (_ & 0)) :
  let cmd = argv_ptr(m, 1) in
  c_streq(box, cmd, str_1(m)) != 0 ?
    (let p1 = (kv_reserved_calc(3, 2, 4, 16, 1, out) != 0 && rd64le(out, 0) == 3072) ? 1 : 0 in
     let p2 = (kv_reserved_calc(3, 2, 4, 16, 2, out) != 0 && rd64le(out, 0) == 6144) ? 1 : 0 in
     let p3 = kv_reserved_calc(0, 2, 4, 16, 1, out) == 0 ? 1 : 0 in
     let ok = p1 + p2 + p3 + 5 in
     let _0 = wr_cstr(1, box, str_2(m)) + wr_u64(1, box, tmp, ok) + wr_cstr(1, box, str_3(m)) in
     (ok == 8 ? 0 : 1) + (_0 & 0)) :
  c_streq(box, cmd, str_4(m)) != 0 ?
    (ac != 7 ? (let _ = wr_cstr(1, box, str_5(m)) in 2 + (_ & 0)) :
     let k = parse_u64(box, argv_ptr(m, 2), o1) & parse_u64(box, argv_ptr(m, 3), o2) & parse_u64(box, argv_ptr(m, 4), o3) & parse_u64(box, argv_ptr(m, 5), o4) & parse_u64(box, argv_ptr(m, 6), o5) in
     k == 0 ? (let _ = wr_cstr(1, box, str_6(m)) in 1 + (_ & 0)) :
     kv_reserved_calc(rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0), rd64le(o4, 0), rd64le(o5, 0), out) == 0 ? (let _ = wr_cstr(1, box, str_7(m)) in 1 + (_ & 0)) :
     (let _0 = wr_cstr(1, box, str_8(m)) + wr_u64(1, box, tmp, rd64le(out, 0)) + wr_cstr(1, box, str_9(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_10(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, str_5(m)) in 2 + (_ & 0)) :
     let k = parse_u64(box, argv_ptr(m, 2), o1) & parse_u64(box, argv_ptr(m, 3), o2) in
     (k == 0 || rd64le(o2, 0) == 0) ? (let _ = wr_cstr(1, box, str_6(m)) in 1 + (_ & 0)) :
     let toks = rd64le(o1, 0) in
     let pt = rd64le(o2, 0) in
     let pg = toks == 0 ? 0 : (1 + u_div_pos(toks - 1, pt)) in
     (let _0 = wr_cstr(1, box, str_11(m)) + wr_u64(1, box, tmp, pg) + wr_cstr(1, box, str_9(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_12(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(1, box, str_5(m)) in 2 + (_ & 0)) :
     let k = parse_u64(box, argv_ptr(m, 2), o1) & parse_u64(box, argv_ptr(m, 3), o2) & parse_u64(box, argv_ptr(m, 4), o3) in
     k == 0 ? (let _ = wr_cstr(1, box, str_6(m)) in 1 + (_ & 0)) :
     let e = rd64le(o1, 0) in
     let t = rd64le(o2, 0) in
     let x = rd64le(o3, 0) in
     (u_gt(e, -1 - t) != 0 || u_gt(e + t, -1 - x) != 0) ? (let _ = wr_cstr(1, box, str_13(m)) in 1 + (_ & 0)) :
     (let _0 = wr_cstr(1, box, str_14(m)) + wr_u64(1, box, tmp, e + t + x) + wr_cstr(1, box, str_9(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_15(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, str_5(m)) in 2 + (_ & 0)) :
     let k = parse_u64(box, argv_ptr(m, 2), o1) & parse_u64(box, argv_ptr(m, 3), o2) in
     k == 0 ? (let _ = wr_cstr(1, box, str_6(m)) in 1 + (_ & 0)) :
     let peak = rd64le(o1, 0) in
     let bud = rd64le(o2, 0) in
     u_lt(bud, peak) != 0 ? (let _ = wr_cstr(1, box, str_16(m)) in 1 + (_ & 0)) :
     (let _0 = wr_cstr(1, box, str_17(m)) + wr_u64(1, box, tmp, peak) + wr_cstr(1, box, str_18(m)) + wr_u64(1, box, tmp, bud) + wr_cstr(1, box, str_19(m)) + wr_u64(1, box, tmp, bud - peak) + wr_cstr(1, box, str_9(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_20(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(1, box, str_5(m)) in 2 + (_ & 0)) :
     let k = parse_u64(box, argv_ptr(m, 2), o1) & parse_u64(box, argv_ptr(m, 3), o2) in
     k == 0 ? (let _ = wr_cstr(1, box, str_6(m)) in 1 + (_ & 0)) :
     c_streq(box, argv_ptr(m, 4), str_21(m)) != 0 ?
       (let ok1 = mul_u64_chk(rd64le(o1, 0), rd64le(o2, 0), out) in
        let ok2 = ok1 != 0 ? mul_u64_chk(rd64le(out, 0), 4, out) : 0 in
        ok2 == 0 ? (let _ = wr_cstr(1, box, str_13(m)) in 1 + (_ & 0)) :
        (let _0 = wr_cstr(1, box, str_22(m)) + wr_u64(1, box, tmp, rd64le(out, 0)) + wr_cstr(1, box, str_9(m)) in 0 + (_0 & 0))) :
     c_streq(box, argv_ptr(m, 4), str_23(m)) != 0 ?
       (let ok1 = mul_u64_chk(rd64le(o2, 0), 4, out) in
        ok1 == 0 ? (let _ = wr_cstr(1, box, str_13(m)) in 1 + (_ & 0)) :
        (let _0 = wr_cstr(1, box, str_22(m)) + wr_u64(1, box, tmp, rd64le(out, 0)) + wr_cstr(1, box, str_9(m)) in 0 + (_0 & 0))) :
     (let _ = wr_cstr(1, box, str_24(m)) in 1 + (_ & 0))) :
  c_streq(box, cmd, str_25(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(1, box, str_5(m)) in 2 + (_ & 0)) :
     let k = parse_u64(box, argv_ptr(m, 2), o1) & parse_u64(box, argv_ptr(m, 3), o2) & parse_u64(box, argv_ptr(m, 4), o3) in
     k == 0 ? (let _ = wr_cstr(1, box, str_6(m)) in 1 + (_ & 0)) :
     let c0 = rd64le(o1, 0) in
     let c1 = rd64le(o2, 0) in
     let c2 = rd64le(o3, 0) in
     let b1 = u_lt(c1, c0) != 0 ? c1 : c0 in
     let i1 = u_lt(c1, c0) != 0 ? 1 : 0 in
     let best = u_lt(c2, b1) != 0 ? c2 : b1 in
     let idx = u_lt(c2, b1) != 0 ? 2 : i1 in
     (let _0 = wr_cstr(1, box, str_26(m)) + wr_u64(1, box, tmp, idx) + wr_cstr(1, box, str_27(m)) + wr_u64(1, box, tmp, best) + wr_cstr(1, box, str_9(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_28(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, str_5(m)) in 2 + (_ & 0)) :
     parse_u64(box, argv_ptr(m, 2), o1) == 0 ? (let _ = wr_cstr(1, box, str_6(m)) in 1 + (_ & 0)) :
     rd64le(o1, 0) == 0 ? (let _ = wr_cstr(1, box, str_29(m)) in 1 + (_ & 0)) :
     (let _ = wr_cstr(1, box, str_30(m)) in 0 + (_ & 0))) :
  (let _ = wr_cstr(1, box, str_31(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  sys_exit(main_impl(m + (x & 0)));
