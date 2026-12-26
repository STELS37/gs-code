// Pure-GS zero-libc port of phase68/native_record_buffer_core_harness.c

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
  let _z3 = (buf_set_byte(m, 8256, 111) + buf_set_byte(m, 8257, 114) + buf_set_byte(m, 8258, 100) + buf_set_byte(m, 8259, 95) + buf_set_byte(m, 8260, 98) + buf_set_byte(m, 8261, 117) + buf_set_byte(m, 8262, 102) + buf_set_byte(m, 8263, 102)) & 0 in
  let _z4 = (buf_set_byte(m, 8264, 101) + buf_set_byte(m, 8265, 114) + buf_set_byte(m, 8266, 61) + buf_set_byte(m, 8267, 56) + buf_set_byte(m, 8268, 47) + buf_set_byte(m, 8269, 56) + buf_set_byte(m, 8270, 10) + buf_set_byte(m, 8271, 0)) & 0 in
  m + 8232 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn str_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8272, 117) + buf_set_byte(m, 8273, 112) + buf_set_byte(m, 8274, 100) + buf_set_byte(m, 8275, 97) + buf_set_byte(m, 8276, 116) + buf_set_byte(m, 8277, 101) + buf_set_byte(m, 8278, 0)) & 0 in
  m + 8272 + ((_z0) & 0);

effect(mmap)
fn str_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8280, 69) + buf_set_byte(m, 8281, 82) + buf_set_byte(m, 8282, 82) + buf_set_byte(m, 8283, 61) + buf_set_byte(m, 8284, 98) + buf_set_byte(m, 8285, 97) + buf_set_byte(m, 8286, 100) + buf_set_byte(m, 8287, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 8288, 97) + buf_set_byte(m, 8289, 114) + buf_set_byte(m, 8290, 103) + buf_set_byte(m, 8291, 115) + buf_set_byte(m, 8292, 10) + buf_set_byte(m, 8293, 0)) & 0 in
  m + 8280 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8296, 80) + buf_set_byte(m, 8297, 65) + buf_set_byte(m, 8298, 83) + buf_set_byte(m, 8299, 83) + buf_set_byte(m, 8300, 32) + buf_set_byte(m, 8301, 119) + buf_set_byte(m, 8302, 48) + buf_set_byte(m, 8303, 61)) & 0 in
  let _z1 = (buf_set_byte(m, 8304, 0)) & 0 in
  m + 8296 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8312, 32) + buf_set_byte(m, 8313, 119) + buf_set_byte(m, 8314, 49) + buf_set_byte(m, 8315, 61) + buf_set_byte(m, 8316, 0)) & 0 in
  m + 8312 + ((_z0) & 0);

effect(mmap)
fn str_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8320, 10) + buf_set_byte(m, 8321, 0)) & 0 in
  m + 8320 + ((_z0) & 0);

effect(mmap)
fn str_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8328, 108) + buf_set_byte(m, 8329, 111) + buf_set_byte(m, 8330, 111) + buf_set_byte(m, 8331, 112) + buf_set_byte(m, 8332, 0)) & 0 in
  m + 8328 + ((_z0) & 0);

effect(mmap)
fn str_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8336, 115) + buf_set_byte(m, 8337, 101) + buf_set_byte(m, 8338, 116) + buf_set_byte(m, 8339, 116) + buf_set_byte(m, 8340, 108) + buf_set_byte(m, 8341, 101) + buf_set_byte(m, 8342, 0)) & 0 in
  m + 8336 + ((_z0) & 0);

effect(mmap)
fn str_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8344, 119) + buf_set_byte(m, 8345, 114) + buf_set_byte(m, 8346, 105) + buf_set_byte(m, 8347, 116) + buf_set_byte(m, 8348, 101) + buf_set_byte(m, 8349, 95) + buf_set_byte(m, 8350, 117) + buf_set_byte(m, 8351, 56)) & 0 in
  let _z1 = (buf_set_byte(m, 8352, 0)) & 0 in
  m + 8344 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8360, 80) + buf_set_byte(m, 8361, 65) + buf_set_byte(m, 8362, 83) + buf_set_byte(m, 8363, 83) + buf_set_byte(m, 8364, 32) + buf_set_byte(m, 8365, 115) + buf_set_byte(m, 8366, 116) + buf_set_byte(m, 8367, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8368, 116) + buf_set_byte(m, 8369, 117) + buf_set_byte(m, 8370, 115) + buf_set_byte(m, 8371, 61) + buf_set_byte(m, 8372, 111) + buf_set_byte(m, 8373, 107) + buf_set_byte(m, 8374, 10) + buf_set_byte(m, 8375, 0)) & 0 in
  m + 8360 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8376, 69) + buf_set_byte(m, 8377, 82) + buf_set_byte(m, 8378, 82) + buf_set_byte(m, 8379, 61) + buf_set_byte(m, 8380, 114) + buf_set_byte(m, 8381, 97) + buf_set_byte(m, 8382, 110) + buf_set_byte(m, 8383, 103)) & 0 in
  let _z1 = (buf_set_byte(m, 8384, 101) + buf_set_byte(m, 8385, 95) + buf_set_byte(m, 8386, 111) + buf_set_byte(m, 8387, 118) + buf_set_byte(m, 8388, 101) + buf_set_byte(m, 8389, 114) + buf_set_byte(m, 8390, 102) + buf_set_byte(m, 8391, 108)) & 0 in
  let _z2 = (buf_set_byte(m, 8392, 111) + buf_set_byte(m, 8393, 119) + buf_set_byte(m, 8394, 10) + buf_set_byte(m, 8395, 0)) & 0 in
  m + 8376 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8400, 115) + buf_set_byte(m, 8401, 112) + buf_set_byte(m, 8402, 97) + buf_set_byte(m, 8403, 110) + buf_set_byte(m, 8404, 95) + buf_set_byte(m, 8405, 103) + buf_set_byte(m, 8406, 117) + buf_set_byte(m, 8407, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8408, 114) + buf_set_byte(m, 8409, 100) + buf_set_byte(m, 8410, 0)) & 0 in
  m + 8400 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8416, 69) + buf_set_byte(m, 8417, 82) + buf_set_byte(m, 8418, 82) + buf_set_byte(m, 8419, 61) + buf_set_byte(m, 8420, 115) + buf_set_byte(m, 8421, 112) + buf_set_byte(m, 8422, 97) + buf_set_byte(m, 8423, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 8424, 95) + buf_set_byte(m, 8425, 111) + buf_set_byte(m, 8426, 111) + buf_set_byte(m, 8427, 98) + buf_set_byte(m, 8428, 10) + buf_set_byte(m, 8429, 0)) & 0 in
  m + 8416 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8432, 97) + buf_set_byte(m, 8433, 108) + buf_set_byte(m, 8434, 105) + buf_set_byte(m, 8435, 97) + buf_set_byte(m, 8436, 115) + buf_set_byte(m, 8437, 95) + buf_set_byte(m, 8438, 103) + buf_set_byte(m, 8439, 117)) & 0 in
  let _z1 = (buf_set_byte(m, 8440, 97) + buf_set_byte(m, 8441, 114) + buf_set_byte(m, 8442, 100) + buf_set_byte(m, 8443, 0)) & 0 in
  m + 8432 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8448, 69) + buf_set_byte(m, 8449, 82) + buf_set_byte(m, 8450, 82) + buf_set_byte(m, 8451, 61) + buf_set_byte(m, 8452, 119) + buf_set_byte(m, 8453, 114) + buf_set_byte(m, 8454, 105) + buf_set_byte(m, 8455, 116)) & 0 in
  let _z1 = (buf_set_byte(m, 8456, 97) + buf_set_byte(m, 8457, 98) + buf_set_byte(m, 8458, 108) + buf_set_byte(m, 8459, 101) + buf_set_byte(m, 8460, 95) + buf_set_byte(m, 8461, 97) + buf_set_byte(m, 8462, 108) + buf_set_byte(m, 8463, 105)) & 0 in
  let _z2 = (buf_set_byte(m, 8464, 97) + buf_set_byte(m, 8465, 115) + buf_set_byte(m, 8466, 10) + buf_set_byte(m, 8467, 0)) & 0 in
  m + 8448 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8472, 80) + buf_set_byte(m, 8473, 65) + buf_set_byte(m, 8474, 83) + buf_set_byte(m, 8475, 83) + buf_set_byte(m, 8476, 32) + buf_set_byte(m, 8477, 115) + buf_set_byte(m, 8478, 116) + buf_set_byte(m, 8479, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8480, 116) + buf_set_byte(m, 8481, 117) + buf_set_byte(m, 8482, 115) + buf_set_byte(m, 8483, 61) + buf_set_byte(m, 8484, 100) + buf_set_byte(m, 8485, 105) + buf_set_byte(m, 8486, 115) + buf_set_byte(m, 8487, 106)) & 0 in
  let _z2 = (buf_set_byte(m, 8488, 111) + buf_set_byte(m, 8489, 105) + buf_set_byte(m, 8490, 110) + buf_set_byte(m, 8491, 116) + buf_set_byte(m, 8492, 10) + buf_set_byte(m, 8493, 0)) & 0 in
  m + 8472 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8496, 109) + buf_set_byte(m, 8497, 117) + buf_set_byte(m, 8498, 108) + buf_set_byte(m, 8499, 116) + buf_set_byte(m, 8500, 105) + buf_set_byte(m, 8501, 95) + buf_set_byte(m, 8502, 109) + buf_set_byte(m, 8503, 105)) & 0 in
  let _z1 = (buf_set_byte(m, 8504, 120) + buf_set_byte(m, 8505, 0)) & 0 in
  m + 8496 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8512, 80) + buf_set_byte(m, 8513, 65) + buf_set_byte(m, 8514, 83) + buf_set_byte(m, 8515, 83) + buf_set_byte(m, 8516, 32) + buf_set_byte(m, 8517, 115) + buf_set_byte(m, 8518, 61) + buf_set_byte(m, 8519, 0)) & 0 in
  m + 8512 + ((_z0) & 0);

effect(mmap)
fn str_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8520, 44) + buf_set_byte(m, 8521, 0)) & 0 in
  m + 8520 + ((_z0) & 0);

effect(mmap)
fn str_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8528, 109) + buf_set_byte(m, 8529, 117) + buf_set_byte(m, 8530, 108) + buf_set_byte(m, 8531, 116) + buf_set_byte(m, 8532, 105) + buf_set_byte(m, 8533, 95) + buf_set_byte(m, 8534, 114) + buf_set_byte(m, 8535, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8536, 97) + buf_set_byte(m, 8537, 100) + buf_set_byte(m, 8538, 0)) & 0 in
  m + 8528 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8544, 80) + buf_set_byte(m, 8545, 65) + buf_set_byte(m, 8546, 83) + buf_set_byte(m, 8547, 83) + buf_set_byte(m, 8548, 32) + buf_set_byte(m, 8549, 118) + buf_set_byte(m, 8550, 97) + buf_set_byte(m, 8551, 108)) & 0 in
  let _z1 = (buf_set_byte(m, 8552, 61) + buf_set_byte(m, 8553, 0)) & 0 in
  m + 8544 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8560, 69) + buf_set_byte(m, 8561, 82) + buf_set_byte(m, 8562, 82) + buf_set_byte(m, 8563, 61) + buf_set_byte(m, 8564, 117) + buf_set_byte(m, 8565, 110) + buf_set_byte(m, 8566, 107) + buf_set_byte(m, 8567, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 8568, 111) + buf_set_byte(m, 8569, 119) + buf_set_byte(m, 8570, 110) + buf_set_byte(m, 8571, 95) + buf_set_byte(m, 8572, 99) + buf_set_byte(m, 8573, 109) + buf_set_byte(m, 8574, 100) + buf_set_byte(m, 8575, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 8576, 0)) & 0 in
  m + 8560 + ((_z0 + _z1 + _z2) & 0);


fn spans_ov(ao:int, al:int, bo:int, bl:int) -> int =
  (al <= 0 || bl <= 0) ? 0 : (ao < bo + bl && bo < ao + al) ? 1 : 0;

fn alias_chk(cs:int, os:int, ct:int, ot:int, cu:int, ou:int) -> int =
  (cs < 1 || ct < 1 || cu < 1) ? 1 :
  (os < 0 || ot < 0 || ou < 0) ? 2 :
  (spans_ov(os, cs * 4, ot, ct * 4) != 0 || spans_ov(os, cs * 4, ou, cu * 4) != 0) ? 3 : 0;

effect(mmap)
fn loop_step(ctx:int, i:int) -> int =
  let _ = wr64le(ctx, 0, rd64le(ctx, 0) + i + 1) in ctx + (_ & 0);

effect(mmap)
fn settle_step(ctx:int, i:int) -> int =
  let w = rd64le(ctx, 0) in
  w < 7 ? (let _ = wr64le(ctx, 0, w + 1) in ctx + (_ & 0)) : ctx;

effect(mmap)
fn mm_step(ctx:int, i:int) -> int =
  i >= 4 ? ctx :
  let tv = i == 0 ? 10 : i == 1 ? 20 : 0 in
  let uv = i == 0 ? 5 : i == 1 ? 7 : i == 2 ? 9 : 0 in
  let sv = rd64le(ctx, i * 8) in
  let _ = wr64le(ctx, i * 8, sv + tv - uv) in
  ctx + (_ & 0);

effect(mmap, write)
fn main_impl(m:int) -> int =
  let box = m in
  let tmp = m + 128 in
  let o1 = m + 256 in let o2 = m + 264 in let o3 = m + 272 in let o4 = m + 280 in
  let o5 = m + 288 in let o6 = m + 296 in let o7 = m + 304 in
  let ctx = m + 384 in
  let ac = count_argc(box) in
  ac < 2 ? (let _ = wr_cstr(1, box, str_0(m)) in 2 + (_ & 0)) :
  let cmd = argv_ptr(m, 1) in
  c_streq(box, cmd, str_1(m)) != 0 ?
    (let _ = wr_cstr(1, box, str_2(m)) in 0 + (_ & 0)) :
  c_streq(box, cmd, str_3(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) in
     k == 0 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     (let _0 = wr_cstr(1, box, str_5(m)) + wr_i64(1, box, tmp, rd64le(o2, 0)) + wr_cstr(1, box, str_6(m)) + wr_i64(1, box, tmp, rd64le(o1, 0)) + wr_cstr(1, box, str_7(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_8(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) in
     let n = rd64le(o2, 0) in
     (k == 0 || n < 0 || n > 100000) ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let _0 = wr64le(ctx, 0, rd64le(o1, 0)) in
     let _1 = iterate(loop_step, n, ctx + (_0 & 0)) in
     (let _2 = wr_cstr(1, box, str_5(m)) + wr_i64(1, box, tmp, rd64le(ctx + (_1 & 0), 0)) + wr_cstr(1, box, str_7(m)) in 0 + (_2 & 0))) :
  c_streq(box, cmd, str_9(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) in
     let n = rd64le(o2, 0) in
     (k == 0 || n < 0 || n > 100000) ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let _0 = wr64le(ctx, 0, rd64le(o1, 0)) in
     let _1 = iterate(settle_step, n, ctx + (_0 & 0)) in
     (let _2 = wr_cstr(1, box, str_5(m)) + wr_i64(1, box, tmp, rd64le(ctx + (_1 & 0), 0)) + wr_cstr(1, box, str_7(m)) in 0 + (_2 & 0))) :
  c_streq(box, cmd, str_10(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) in
     k == 0 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let cap = rd64le(o1, 0) in let n = rd64le(o2, 0) in let v = rd64le(o3, 0) in
     (cap < 1 || cap > 16384) ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let idx = 2 * n + 1 in
     (idx < 0 || idx >= 2 * cap) ? (let _ = wr_cstr(1, box, str_11(m)) in 0 + (_ & 0)) :
     (v < 0 || v > 255) ? (let _ = wr_cstr(1, box, str_12(m)) in 2 + (_ & 0)) :
     (let _ = wr_cstr(1, box, str_11(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, str_13(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) in
     k == 0 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let cap = rd64le(o1, 0) in let off = rd64le(o2, 0) in let ln = rd64le(o3, 0) in
     (cap < 1 || cap > 16384 || ln < 4 || off < 0 || (off & 3) != 0 || off >= 4294967295 || off > ln - cap * 4) ?
       (let _ = wr_cstr(1, box, str_14(m)) in 2 + (_ & 0)) :
       (let _ = wr_cstr(1, box, str_11(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, str_15(m)) != 0 ?
    (ac != 8 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) & parse_i64_wrap(box, argv_ptr(m, 5), o4) & parse_i64_wrap(box, argv_ptr(m, 6), o5) & parse_i64_wrap(box, argv_ptr(m, 7), o6) in
     k == 0 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let rc = alias_chk(rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0), rd64le(o4, 0), rd64le(o5, 0), rd64le(o6, 0)) in
     rc == 1 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     rc == 2 ? (let _ = wr_cstr(1, box, str_14(m)) in 2 + (_ & 0)) :
     rc == 3 ? (let _ = wr_cstr(1, box, str_16(m)) in 2 + (_ & 0)) :
     (let _ = wr_cstr(1, box, str_17(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, str_18(m)) != 0 ?
    (ac != 9 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) & parse_i64_wrap(box, argv_ptr(m, 5), o4) & parse_i64_wrap(box, argv_ptr(m, 6), o5) & parse_i64_wrap(box, argv_ptr(m, 7), o6) & parse_i64_wrap(box, argv_ptr(m, 8), o7) in
     k == 0 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let rc = alias_chk(rd64le(o1, 0), rd64le(o2, 0), rd64le(o3, 0), rd64le(o4, 0), rd64le(o5, 0), rd64le(o6, 0)) in
     rc == 1 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     rc == 2 ? (let _ = wr_cstr(1, box, str_14(m)) in 2 + (_ & 0)) :
     rc == 3 ? (let _ = wr_cstr(1, box, str_16(m)) in 2 + (_ & 0)) :
     let n = rd64le(o7, 0) in
     (n < 0 || n > 16) ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let _0 = wr64le(ctx, 0, 1) + wr64le(ctx, 8, 2) + wr64le(ctx, 16, 3) + wr64le(ctx, 24, 4) in
     let _1 = iterate(mm_step, n, ctx + (_0 & 0)) in
     (let _2 = wr_cstr(1, box, str_19(m)) + wr_i64(1, box, tmp, rd64le(ctx + (_1 & 0), 0)) + wr_cstr(1, box, str_20(m)) + wr_i64(1, box, tmp, rd64le(ctx + (_1 & 0), 8)) + wr_cstr(1, box, str_20(m)) + wr_i64(1, box, tmp, rd64le(ctx + (_1 & 0), 16)) + wr_cstr(1, box, str_20(m)) + wr_i64(1, box, tmp, rd64le(ctx + (_1 & 0), 24)) + wr_cstr(1, box, str_7(m)) in 0 + (_2 & 0))) :
  c_streq(box, cmd, str_21(m)) != 0 ?
    (ac != 3 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) in
     let i = rd64le(o1, 0) in
     (k == 0 || i < -1 || i > 16) ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let av = i == 0 ? 1 : i == 1 ? 2 : i == 2 ? 3 : i == 3 ? 4 : 100 in
     let bv = i == 0 ? 10 : i == 1 ? 20 : 200 in
     (let _0 = wr_cstr(1, box, str_22(m)) + wr_i64(1, box, tmp, av + bv + 2) + wr_cstr(1, box, str_7(m)) in 0 + (_0 & 0))) :
  (let _ = wr_cstr(1, box, str_23(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  sys_exit(main_impl(m + (x & 0)));
