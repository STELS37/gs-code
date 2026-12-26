// Pure-GS zero-libc port of phase70/native_machine_core_harness.c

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
  let _z2 = (buf_set_byte(m, 8248, 116) + buf_set_byte(m, 8249, 105) + buf_set_byte(m, 8250, 118) + buf_set_byte(m, 8251, 101) + buf_set_byte(m, 8252, 95) + buf_set_byte(m, 8253, 109) + buf_set_byte(m, 8254, 97) + buf_set_byte(m, 8255, 99)) & 0 in
  let _z3 = (buf_set_byte(m, 8256, 104) + buf_set_byte(m, 8257, 105) + buf_set_byte(m, 8258, 110) + buf_set_byte(m, 8259, 101) + buf_set_byte(m, 8260, 61) + buf_set_byte(m, 8261, 56) + buf_set_byte(m, 8262, 47) + buf_set_byte(m, 8263, 56)) & 0 in
  let _z4 = (buf_set_byte(m, 8264, 10) + buf_set_byte(m, 8265, 0)) & 0 in
  m + 8232 + ((_z0 + _z1 + _z2 + _z3 + _z4) & 0);

effect(mmap)
fn str_3(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8272, 119) + buf_set_byte(m, 8273, 111) + buf_set_byte(m, 8274, 114) + buf_set_byte(m, 8275, 100) + buf_set_byte(m, 8276, 95) + buf_set_byte(m, 8277, 97) + buf_set_byte(m, 8278, 108) + buf_set_byte(m, 8279, 117)) & 0 in
  let _z1 = (buf_set_byte(m, 8280, 0)) & 0 in
  m + 8272 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_4(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8288, 69) + buf_set_byte(m, 8289, 82) + buf_set_byte(m, 8290, 82) + buf_set_byte(m, 8291, 61) + buf_set_byte(m, 8292, 98) + buf_set_byte(m, 8293, 97) + buf_set_byte(m, 8294, 100) + buf_set_byte(m, 8295, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 8296, 97) + buf_set_byte(m, 8297, 114) + buf_set_byte(m, 8298, 103) + buf_set_byte(m, 8299, 115) + buf_set_byte(m, 8300, 10) + buf_set_byte(m, 8301, 0)) & 0 in
  m + 8288 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_5(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8304, 69) + buf_set_byte(m, 8305, 82) + buf_set_byte(m, 8306, 82) + buf_set_byte(m, 8307, 61) + buf_set_byte(m, 8308, 98) + buf_set_byte(m, 8309, 97) + buf_set_byte(m, 8310, 100) + buf_set_byte(m, 8311, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 8312, 119) + buf_set_byte(m, 8313, 105) + buf_set_byte(m, 8314, 100) + buf_set_byte(m, 8315, 116) + buf_set_byte(m, 8316, 104) + buf_set_byte(m, 8317, 10) + buf_set_byte(m, 8318, 0)) & 0 in
  m + 8304 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_6(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8320, 97) + buf_set_byte(m, 8321, 100) + buf_set_byte(m, 8322, 100) + buf_set_byte(m, 8323, 0)) & 0 in
  m + 8320 + ((_z0) & 0);

effect(mmap)
fn str_7(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8328, 80) + buf_set_byte(m, 8329, 65) + buf_set_byte(m, 8330, 83) + buf_set_byte(m, 8331, 83) + buf_set_byte(m, 8332, 32) + buf_set_byte(m, 8333, 118) + buf_set_byte(m, 8334, 97) + buf_set_byte(m, 8335, 108)) & 0 in
  let _z1 = (buf_set_byte(m, 8336, 61) + buf_set_byte(m, 8337, 0)) & 0 in
  m + 8328 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_8(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8344, 10) + buf_set_byte(m, 8345, 0)) & 0 in
  m + 8344 + ((_z0) & 0);

effect(mmap)
fn str_9(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8352, 115) + buf_set_byte(m, 8353, 117) + buf_set_byte(m, 8354, 98) + buf_set_byte(m, 8355, 0)) & 0 in
  m + 8352 + ((_z0) & 0);

effect(mmap)
fn str_10(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8360, 109) + buf_set_byte(m, 8361, 117) + buf_set_byte(m, 8362, 108) + buf_set_byte(m, 8363, 0)) & 0 in
  m + 8360 + ((_z0) & 0);

effect(mmap)
fn str_11(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8368, 110) + buf_set_byte(m, 8369, 101) + buf_set_byte(m, 8370, 103) + buf_set_byte(m, 8371, 0)) & 0 in
  m + 8368 + ((_z0) & 0);

effect(mmap)
fn str_12(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8376, 110) + buf_set_byte(m, 8377, 111) + buf_set_byte(m, 8378, 116) + buf_set_byte(m, 8379, 0)) & 0 in
  m + 8376 + ((_z0) & 0);

effect(mmap)
fn str_13(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8384, 97) + buf_set_byte(m, 8385, 110) + buf_set_byte(m, 8386, 100) + buf_set_byte(m, 8387, 0)) & 0 in
  m + 8384 + ((_z0) & 0);

effect(mmap)
fn str_14(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8392, 111) + buf_set_byte(m, 8393, 114) + buf_set_byte(m, 8394, 0)) & 0 in
  m + 8392 + ((_z0) & 0);

effect(mmap)
fn str_15(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8400, 120) + buf_set_byte(m, 8401, 111) + buf_set_byte(m, 8402, 114) + buf_set_byte(m, 8403, 0)) & 0 in
  m + 8400 + ((_z0) & 0);

effect(mmap)
fn str_16(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8408, 115) + buf_set_byte(m, 8409, 104) + buf_set_byte(m, 8410, 108) + buf_set_byte(m, 8411, 0)) & 0 in
  m + 8408 + ((_z0) & 0);

effect(mmap)
fn str_17(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8416, 108) + buf_set_byte(m, 8417, 115) + buf_set_byte(m, 8418, 104) + buf_set_byte(m, 8419, 114) + buf_set_byte(m, 8420, 0)) & 0 in
  m + 8416 + ((_z0) & 0);

effect(mmap)
fn str_18(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8424, 97) + buf_set_byte(m, 8425, 115) + buf_set_byte(m, 8426, 104) + buf_set_byte(m, 8427, 114) + buf_set_byte(m, 8428, 0)) & 0 in
  m + 8424 + ((_z0) & 0);

effect(mmap)
fn str_19(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8432, 117) + buf_set_byte(m, 8433, 108) + buf_set_byte(m, 8434, 116) + buf_set_byte(m, 8435, 0)) & 0 in
  m + 8432 + ((_z0) & 0);

effect(mmap)
fn str_20(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8440, 115) + buf_set_byte(m, 8441, 108) + buf_set_byte(m, 8442, 116) + buf_set_byte(m, 8443, 0)) & 0 in
  m + 8440 + ((_z0) & 0);

effect(mmap)
fn str_21(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8448, 115) + buf_set_byte(m, 8449, 101) + buf_set_byte(m, 8450, 120) + buf_set_byte(m, 8451, 116) + buf_set_byte(m, 8452, 0)) & 0 in
  m + 8448 + ((_z0) & 0);

effect(mmap)
fn str_22(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8456, 69) + buf_set_byte(m, 8457, 82) + buf_set_byte(m, 8458, 82) + buf_set_byte(m, 8459, 61) + buf_set_byte(m, 8460, 98) + buf_set_byte(m, 8461, 97) + buf_set_byte(m, 8462, 100) + buf_set_byte(m, 8463, 95)) & 0 in
  let _z1 = (buf_set_byte(m, 8464, 101) + buf_set_byte(m, 8465, 120) + buf_set_byte(m, 8466, 116) + buf_set_byte(m, 8467, 101) + buf_set_byte(m, 8468, 110) + buf_set_byte(m, 8469, 100) + buf_set_byte(m, 8470, 10) + buf_set_byte(m, 8471, 0)) & 0 in
  m + 8456 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_23(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8472, 122) + buf_set_byte(m, 8473, 101) + buf_set_byte(m, 8474, 120) + buf_set_byte(m, 8475, 116) + buf_set_byte(m, 8476, 0)) & 0 in
  m + 8472 + ((_z0) & 0);

effect(mmap)
fn str_24(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8480, 115) + buf_set_byte(m, 8481, 105) + buf_set_byte(m, 8482, 103) + buf_set_byte(m, 8483, 110) + buf_set_byte(m, 8484, 101) + buf_set_byte(m, 8485, 100) + buf_set_byte(m, 8486, 0)) & 0 in
  m + 8480 + ((_z0) & 0);

effect(mmap)
fn str_25(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8488, 69) + buf_set_byte(m, 8489, 82) + buf_set_byte(m, 8490, 82) + buf_set_byte(m, 8491, 61) + buf_set_byte(m, 8492, 117) + buf_set_byte(m, 8493, 110) + buf_set_byte(m, 8494, 107) + buf_set_byte(m, 8495, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 8496, 111) + buf_set_byte(m, 8497, 119) + buf_set_byte(m, 8498, 110) + buf_set_byte(m, 8499, 95) + buf_set_byte(m, 8500, 111) + buf_set_byte(m, 8501, 112) + buf_set_byte(m, 8502, 10) + buf_set_byte(m, 8503, 0)) & 0 in
  m + 8488 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_26(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8504, 97) + buf_set_byte(m, 8505, 100) + buf_set_byte(m, 8506, 109) + buf_set_byte(m, 8507, 105) + buf_set_byte(m, 8508, 116) + buf_set_byte(m, 8509, 95) + buf_set_byte(m, 8510, 97) + buf_set_byte(m, 8511, 114)) & 0 in
  let _z1 = (buf_set_byte(m, 8512, 103) + buf_set_byte(m, 8513, 0)) & 0 in
  m + 8504 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_27(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8520, 69) + buf_set_byte(m, 8521, 82) + buf_set_byte(m, 8522, 82) + buf_set_byte(m, 8523, 61) + buf_set_byte(m, 8524, 112) + buf_set_byte(m, 8525, 114) + buf_set_byte(m, 8526, 101) + buf_set_byte(m, 8527, 99)) & 0 in
  let _z1 = (buf_set_byte(m, 8528, 111) + buf_set_byte(m, 8529, 110) + buf_set_byte(m, 8530, 100) + buf_set_byte(m, 8531, 105) + buf_set_byte(m, 8532, 116) + buf_set_byte(m, 8533, 105) + buf_set_byte(m, 8534, 111) + buf_set_byte(m, 8535, 110)) & 0 in
  let _z2 = (buf_set_byte(m, 8536, 10) + buf_set_byte(m, 8537, 0)) & 0 in
  m + 8520 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_28(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8544, 80) + buf_set_byte(m, 8545, 65) + buf_set_byte(m, 8546, 83) + buf_set_byte(m, 8547, 83) + buf_set_byte(m, 8548, 32) + buf_set_byte(m, 8549, 115) + buf_set_byte(m, 8550, 116) + buf_set_byte(m, 8551, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8552, 116) + buf_set_byte(m, 8553, 117) + buf_set_byte(m, 8554, 115) + buf_set_byte(m, 8555, 61) + buf_set_byte(m, 8556, 97) + buf_set_byte(m, 8557, 100) + buf_set_byte(m, 8558, 109) + buf_set_byte(m, 8559, 105)) & 0 in
  let _z2 = (buf_set_byte(m, 8560, 116) + buf_set_byte(m, 8561, 116) + buf_set_byte(m, 8562, 101) + buf_set_byte(m, 8563, 100) + buf_set_byte(m, 8564, 10) + buf_set_byte(m, 8565, 0)) & 0 in
  m + 8544 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_29(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8568, 115) + buf_set_byte(m, 8569, 112) + buf_set_byte(m, 8570, 105) + buf_set_byte(m, 8571, 108) + buf_set_byte(m, 8572, 108) + buf_set_byte(m, 8573, 95) + buf_set_byte(m, 8574, 97) + buf_set_byte(m, 8575, 108)) & 0 in
  let _z1 = (buf_set_byte(m, 8576, 105) + buf_set_byte(m, 8577, 103) + buf_set_byte(m, 8578, 110) + buf_set_byte(m, 8579, 0)) & 0 in
  m + 8568 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_30(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8584, 69) + buf_set_byte(m, 8585, 82) + buf_set_byte(m, 8586, 82) + buf_set_byte(m, 8587, 61) + buf_set_byte(m, 8588, 117) + buf_set_byte(m, 8589, 110) + buf_set_byte(m, 8590, 97) + buf_set_byte(m, 8591, 108)) & 0 in
  let _z1 = (buf_set_byte(m, 8592, 105) + buf_set_byte(m, 8593, 103) + buf_set_byte(m, 8594, 110) + buf_set_byte(m, 8595, 101) + buf_set_byte(m, 8596, 100) + buf_set_byte(m, 8597, 95) + buf_set_byte(m, 8598, 102) + buf_set_byte(m, 8599, 114)) & 0 in
  let _z2 = (buf_set_byte(m, 8600, 97) + buf_set_byte(m, 8601, 109) + buf_set_byte(m, 8602, 101) + buf_set_byte(m, 8603, 10) + buf_set_byte(m, 8604, 0)) & 0 in
  m + 8584 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_31(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8608, 80) + buf_set_byte(m, 8609, 65) + buf_set_byte(m, 8610, 83) + buf_set_byte(m, 8611, 83) + buf_set_byte(m, 8612, 32) + buf_set_byte(m, 8613, 115) + buf_set_byte(m, 8614, 116) + buf_set_byte(m, 8615, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8616, 116) + buf_set_byte(m, 8617, 117) + buf_set_byte(m, 8618, 115) + buf_set_byte(m, 8619, 61) + buf_set_byte(m, 8620, 97) + buf_set_byte(m, 8621, 108) + buf_set_byte(m, 8622, 105) + buf_set_byte(m, 8623, 103)) & 0 in
  let _z2 = (buf_set_byte(m, 8624, 110) + buf_set_byte(m, 8625, 101) + buf_set_byte(m, 8626, 100) + buf_set_byte(m, 8627, 32) + buf_set_byte(m, 8628, 98) + buf_set_byte(m, 8629, 121) + buf_set_byte(m, 8630, 116) + buf_set_byte(m, 8631, 101)) & 0 in
  let _z3 = (buf_set_byte(m, 8632, 115) + buf_set_byte(m, 8633, 61) + buf_set_byte(m, 8634, 0)) & 0 in
  m + 8608 + ((_z0 + _z1 + _z2 + _z3) & 0);

effect(mmap)
fn str_32(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8640, 112) + buf_set_byte(m, 8641, 114) + buf_set_byte(m, 8642, 101) + buf_set_byte(m, 8643, 115) + buf_set_byte(m, 8644, 115) + buf_set_byte(m, 8645, 117) + buf_set_byte(m, 8646, 114) + buf_set_byte(m, 8647, 101)) & 0 in
  let _z1 = (buf_set_byte(m, 8648, 0)) & 0 in
  m + 8640 + ((_z0 + _z1) & 0);

effect(mmap)
fn str_33(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8656, 69) + buf_set_byte(m, 8657, 82) + buf_set_byte(m, 8658, 82) + buf_set_byte(m, 8659, 61) + buf_set_byte(m, 8660, 114) + buf_set_byte(m, 8661, 101) + buf_set_byte(m, 8662, 103) + buf_set_byte(m, 8663, 105)) & 0 in
  let _z1 = (buf_set_byte(m, 8664, 115) + buf_set_byte(m, 8665, 116) + buf_set_byte(m, 8666, 101) + buf_set_byte(m, 8667, 114) + buf_set_byte(m, 8668, 95) + buf_set_byte(m, 8669, 112) + buf_set_byte(m, 8670, 114) + buf_set_byte(m, 8671, 101)) & 0 in
  let _z2 = (buf_set_byte(m, 8672, 115) + buf_set_byte(m, 8673, 115) + buf_set_byte(m, 8674, 117) + buf_set_byte(m, 8675, 114) + buf_set_byte(m, 8676, 101) + buf_set_byte(m, 8677, 10) + buf_set_byte(m, 8678, 0)) & 0 in
  m + 8656 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_34(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8680, 80) + buf_set_byte(m, 8681, 65) + buf_set_byte(m, 8682, 83) + buf_set_byte(m, 8683, 83) + buf_set_byte(m, 8684, 32) + buf_set_byte(m, 8685, 115) + buf_set_byte(m, 8686, 116) + buf_set_byte(m, 8687, 97)) & 0 in
  let _z1 = (buf_set_byte(m, 8688, 116) + buf_set_byte(m, 8689, 117) + buf_set_byte(m, 8690, 115) + buf_set_byte(m, 8691, 61) + buf_set_byte(m, 8692, 111) + buf_set_byte(m, 8693, 107) + buf_set_byte(m, 8694, 32) + buf_set_byte(m, 8695, 115)) & 0 in
  let _z2 = (buf_set_byte(m, 8696, 112) + buf_set_byte(m, 8697, 105) + buf_set_byte(m, 8698, 108) + buf_set_byte(m, 8699, 108) + buf_set_byte(m, 8700, 101) + buf_set_byte(m, 8701, 100) + buf_set_byte(m, 8702, 61) + buf_set_byte(m, 8703, 0)) & 0 in
  m + 8680 + ((_z0 + _z1 + _z2) & 0);

effect(mmap)
fn str_35(m:int) -> int =
  let _z0 = (buf_set_byte(m, 8704, 69) + buf_set_byte(m, 8705, 82) + buf_set_byte(m, 8706, 82) + buf_set_byte(m, 8707, 61) + buf_set_byte(m, 8708, 117) + buf_set_byte(m, 8709, 110) + buf_set_byte(m, 8710, 107) + buf_set_byte(m, 8711, 110)) & 0 in
  let _z1 = (buf_set_byte(m, 8712, 111) + buf_set_byte(m, 8713, 119) + buf_set_byte(m, 8714, 110) + buf_set_byte(m, 8715, 95) + buf_set_byte(m, 8716, 99) + buf_set_byte(m, 8717, 109) + buf_set_byte(m, 8718, 100) + buf_set_byte(m, 8719, 10)) & 0 in
  let _z2 = (buf_set_byte(m, 8720, 0)) & 0 in
  m + 8704 + ((_z0 + _z1 + _z2) & 0);


fn w_mask(w:int) -> int = w >= 64 ? -1 : ((1 << w) - 1);
fn to_sig(a:int, w:int) -> int =
  let m = w_mask(w) in
  let v = a & m in
  let sb = 1 << (w - 1) in
  (v & sb) != 0 ? (v | (m ^ -1)) : v;

fn eval_ashr(a:int, b:int, w:int) -> int =
  let s = to_sig(a, w) in
  let sh = u_ge(b, w) != 0 ? (w - 1) : b in
  let r = sh >= 64 ? (s < 0 ? -1 : 0) :
          s >= 0 ? (s >> sh) :
          (let mag = 0 - (s + 1) in
           let msh = (mag >> sh) & (sh == 0 ? -1 : ((1 << (64 - sh)) - 1)) in
           (0 - msh) - 1) in
  r & w_mask(w);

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
    (ac != 6 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 4), o2) & parse_i64_wrap(box, argv_ptr(m, 5), o3) in
     k == 0 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let w = rd64le(o1, 0) in let a = rd64le(o2, 0) in let b = rd64le(o3, 0) in
     let op = argv_ptr(m, 3) in
     (w < 1 || w > 64) ? (let _ = wr_cstr(1, box, str_5(m)) in 2 + (_ & 0)) :
     let wm = w_mask(w) in
     let ua = a & wm in let ub = b & wm in
     c_streq(box, op, str_6(m)) != 0 ? (let _0 = wr_cstr(1, box, str_7(m)) + wr_u64(1, box, tmp, (ua + ub) & wm) + wr_cstr(1, box, str_8(m)) in 0 + (_0 & 0)) :
     c_streq(box, op, str_9(m)) != 0 ? (let _0 = wr_cstr(1, box, str_7(m)) + wr_u64(1, box, tmp, (ua - ub) & wm) + wr_cstr(1, box, str_8(m)) in 0 + (_0 & 0)) :
     c_streq(box, op, str_10(m)) != 0 ? (let _0 = wr_cstr(1, box, str_7(m)) + wr_u64(1, box, tmp, (ua * ub) & wm) + wr_cstr(1, box, str_8(m)) in 0 + (_0 & 0)) :
     c_streq(box, op, str_11(m)) != 0 ? (let _0 = wr_cstr(1, box, str_7(m)) + wr_u64(1, box, tmp, (0 - ua) & wm) + wr_cstr(1, box, str_8(m)) in 0 + (_0 & 0)) :
     c_streq(box, op, str_12(m)) != 0 ? (let _0 = wr_cstr(1, box, str_7(m)) + wr_u64(1, box, tmp, (ua ^ -1) & wm) + wr_cstr(1, box, str_8(m)) in 0 + (_0 & 0)) :
     c_streq(box, op, str_13(m)) != 0 ? (let _0 = wr_cstr(1, box, str_7(m)) + wr_u64(1, box, tmp, (ua & ub) & wm) + wr_cstr(1, box, str_8(m)) in 0 + (_0 & 0)) :
     c_streq(box, op, str_14(m)) != 0 ? (let _0 = wr_cstr(1, box, str_7(m)) + wr_u64(1, box, tmp, (ua | ub) & wm) + wr_cstr(1, box, str_8(m)) in 0 + (_0 & 0)) :
     c_streq(box, op, str_15(m)) != 0 ? (let _0 = wr_cstr(1, box, str_7(m)) + wr_u64(1, box, tmp, (ua ^ ub) & wm) + wr_cstr(1, box, str_8(m)) in 0 + (_0 & 0)) :
     c_streq(box, op, str_16(m)) != 0 ? (let r = u_ge(ub, w) != 0 ? 0 : ((ua << ub) & wm) in let _0 = wr_cstr(1, box, str_7(m)) + wr_u64(1, box, tmp, r) + wr_cstr(1, box, str_8(m)) in 0 + (_0 & 0)) :
     c_streq(box, op, str_17(m)) != 0 ? (let r = u_ge(ub, w) != 0 ? 0 : ((ua >> ub) & (ub == 0 ? -1 : ((1 << (64 - ub)) - 1))) in let _0 = wr_cstr(1, box, str_7(m)) + wr_u64(1, box, tmp, r) + wr_cstr(1, box, str_8(m)) in 0 + (_0 & 0)) :
     c_streq(box, op, str_18(m)) != 0 ? (let _0 = wr_cstr(1, box, str_7(m)) + wr_u64(1, box, tmp, eval_ashr(ua, ub, w)) + wr_cstr(1, box, str_8(m)) in 0 + (_0 & 0)) :
     c_streq(box, op, str_19(m)) != 0 ? (let _0 = wr_cstr(1, box, str_7(m)) + wr_u64(1, box, tmp, u_lt(ua, ub)) + wr_cstr(1, box, str_8(m)) in 0 + (_0 & 0)) :
     c_streq(box, op, str_20(m)) != 0 ? (let _0 = wr_cstr(1, box, str_7(m)) + wr_u64(1, box, tmp, to_sig(ua, w) < to_sig(ub, w) ? 1 : 0) + wr_cstr(1, box, str_8(m)) in 0 + (_0 & 0)) :
     c_streq(box, op, str_21(m)) != 0 ?
       ((b < w || b > 64) ? (let _ = wr_cstr(1, box, str_22(m)) in 2 + (_ & 0)) :
        (let _0 = wr_cstr(1, box, str_7(m)) + wr_u64(1, box, tmp, to_sig(ua, w) & w_mask(b)) + wr_cstr(1, box, str_8(m)) in 0 + (_0 & 0))) :
     c_streq(box, op, str_23(m)) != 0 ?
       ((b < w || b > 64) ? (let _ = wr_cstr(1, box, str_22(m)) in 2 + (_ & 0)) :
        (let _0 = wr_cstr(1, box, str_7(m)) + wr_u64(1, box, tmp, ua) + wr_cstr(1, box, str_8(m)) in 0 + (_0 & 0))) :
     c_streq(box, op, str_24(m)) != 0 ?
       (let _0 = wr_cstr(1, box, str_7(m)) + wr_i64(1, box, tmp, to_sig(ua, w)) + wr_cstr(1, box, str_8(m)) in 0 + (_0 & 0)) :
     (let _ = wr_cstr(1, box, str_25(m)) in 2 + (_ & 0))) :
  c_streq(box, cmd, str_26(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) in
     k == 0 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let lo = rd64le(o1, 0) in let hi = rd64le(o2, 0) in let x = rd64le(o3, 0) in
     (x < lo || x > hi) ? (let _ = wr_cstr(1, box, str_27(m)) in 2 + (_ & 0)) :
     (let _ = wr_cstr(1, box, str_28(m)) in 0 + (_ & 0))) :
  c_streq(box, cmd, str_29(m)) != 0 ?
    (ac != 4 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) in
     k == 0 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let b = rd64le(o1, 0) in let r = rd64le(o2, 0) in
     (b <= 0 || (b % 16) != 0 || r <= 0) ? (let _ = wr_cstr(1, box, str_30(m)) in 2 + (_ & 0)) :
     (let _0 = wr_cstr(1, box, str_31(m)) + wr_i64(1, box, tmp, b) + wr_cstr(1, box, str_8(m)) in 0 + (_0 & 0))) :
  c_streq(box, cmd, str_32(m)) != 0 ?
    (ac != 5 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let k = parse_i64_wrap(box, argv_ptr(m, 2), o1) & parse_i64_wrap(box, argv_ptr(m, 3), o2) & parse_i64_wrap(box, argv_ptr(m, 4), o3) in
     k == 0 ? (let _ = wr_cstr(1, box, str_4(m)) in 2 + (_ & 0)) :
     let lv = rd64le(o1, 0) in let av = rd64le(o2, 0) in let spf = rd64le(o3, 0) in
     (lv > av && spf == 0) ? (let _ = wr_cstr(1, box, str_33(m)) in 2 + (_ & 0)) :
     (let _0 = wr_cstr(1, box, str_34(m)) + wr_i64(1, box, tmp, lv > av ? (lv - av) : 0) + wr_cstr(1, box, str_8(m)) in 0 + (_0 & 0))) :
  (let _ = wr_cstr(1, box, str_35(m)) in 2 + (_ & 0));


effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  sys_exit(main_impl(m + (x & 0)));
