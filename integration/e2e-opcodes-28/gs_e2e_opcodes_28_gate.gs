// Pure-GS zero-libc gs_e2e_opcodes_28_gate.gs
// Replaces integration/e2e-opcodes-28/gs_e2e_opcodes_28_gate.c
// Buffer layout inside b (65536 bytes):
//   0..255: scalars (88: aidx, 96: dst, 104: done, 112: len, 128: cur_fd, 200..216: num fmt)
//   544..575: argv/envp
//   576..583: wait4 status
//   1024..2047: target exe path
//   2048..2199: struct stat (144 B)
//   2304..2331: 28-byte request packet
//   2368..2383: 16-byte response buffer
//   2432..2463: tmp file paths (/tmp/.gs_e2e_in, /tmp/.gs_e2e_out)
//   4096..4351: out str buf
//   4608..4639: u64 digit buf

effect(mmap)
fn rd64(b:int, off:int) -> int =
  buf_byte(b,off) | (buf_byte(b,off+1)<<8) | (buf_byte(b,off+2)<<16) | (buf_byte(b,off+3)<<24) |
  (buf_byte(b,off+4)<<32) | (buf_byte(b,off+5)<<40) | (buf_byte(b,off+6)<<48) | (buf_byte(b,off+7)<<56);
effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b,off,v&255) + buf_set_byte(b,off+1,(v>>8)&255) + buf_set_byte(b,off+2,(v>>16)&255) + buf_set_byte(b,off+3,(v>>24)&255) +
  buf_set_byte(b,off+4,(v>>32)&255) + buf_set_byte(b,off+5,(v>>40)&255) + buf_set_byte(b,off+6,(v>>48)&255) + buf_set_byte(b,off+7,(v>>56)&255);
effect(mmap)
fn rd32(b:int, off:int) -> int =
  buf_byte(b,off) | (buf_byte(b,off+1)<<8) | (buf_byte(b,off+2)<<16) | (buf_byte(b,off+3)<<24);
effect(mmap)
fn wr32(b:int, off:int, v:int) -> int =
  buf_set_byte(b,off,v&255) + buf_set_byte(b,off+1,(v>>8)&255) + buf_set_byte(b,off+2,(v>>16)&255) + buf_set_byte(b,off+3,(v>>24)&255);
effect(mmap)
fn sg(b:int, off:int) -> int = rd64(b, off);
effect(mmap)
fn ss(b:int, off:int, v:int) -> int = let z = wr64(b, off, v) in z != 999999999 ? b : b;

effect(mmap, write)
fn out_ch(b:int, ch:int) -> int =
  let z = buf_set_byte(b, 4608, ch) in
  let w = z >= 0 ? sys_write(1, b + 4608, 1) : 0 in
  w >= (0 - 1000000) ? b : b;

effect(mmap)
fn u64_dig_step(b:int, _i:int) -> int =
  let v = sg(b, 200) in
  let n = sg(b, 208) in
  v == 0 ? b :
  (let z = buf_set_byte(b, 4616 + n, 48 + (v % 10)) in
   z >= 0 ? ss(ss(b, 200, v / 10), 208, n + 1) : b);

effect(mmap, write)
fn u64_emit_step(b:int, _i:int) -> int =
  let n = sg(b, 208) in
  n <= 0 ? b :
  (let n1 = n - 1 in
   let w = sys_write(1, b + 4616 + n1, 1) in
   w >= (0 - 1000000) ? ss(b, 208, n1) : b);

effect(mmap, write)
fn out_i64(b:int, v:int) -> int =
  v == 0 ? out_ch(b, 48) :
  v < 0 ? (let b0 = out_ch(b, 45) in
           let b1 = ss(ss(b0, 200, 0 - v), 208, 0) in
           let b2 = iterate(u64_dig_step, 20, b1) in
           iterate(u64_emit_step, 20, b2)) :
  (let b1 = ss(ss(b, 200, v), 208, 0) in
   let b2 = iterate(u64_dig_step, 20, b1) in
   iterate(u64_emit_step, 20, b2));

effect(mmap)
fn copy_arg_step(b:int, i:int) -> int =
  let done = rd64(b, 104) in
  let c = done != 0 ? 0 : cli_argv_byte(rd64(b, 88), i) in
  let z = done != 0 ? 0 :
    (c <= 0 ? wr64(b, 104, 1) :
      (buf_set_byte(b, rd64(b, 96) + i, c) + wr64(b, 112, i + 1))) in
  z != 999999999 ? b : b;
effect(mmap)
fn copy_arg(b:int, aidx:int, dst:int) -> int =
  let z = wr64(b, 104, 0) + wr64(b, 112, 0) + wr64(b, 88, aidx) + wr64(b, 96, dst) in
  let b1 = z != 999999999 ? iterate(copy_arg_step, 1020, b) : b in
  let z2 = buf_set_byte(b1, dst + rd64(b1, 112), 0) in
  z2 != 999999999 ? b1 : b1;

effect(mmap)
fn w_default_path(b:int) -> int =
  let z0 = buf_set_byte(b, 1024, 46) + buf_set_byte(b, 1025, 47) + buf_set_byte(b, 1026, 101) + buf_set_byte(b, 1027, 50) + buf_set_byte(b, 1028, 101) + buf_set_byte(b, 1029, 95) + buf_set_byte(b, 1030, 111) + buf_set_byte(b, 1031, 112) + buf_set_byte(b, 1032, 99) + buf_set_byte(b, 1033, 111) + buf_set_byte(b, 1034, 100) + buf_set_byte(b, 1035, 101) + buf_set_byte(b, 1036, 115) + buf_set_byte(b, 1037, 95) + buf_set_byte(b, 1038, 50) + buf_set_byte(b, 1039, 56) + buf_set_byte(b, 1040, 46) + buf_set_byte(b, 1041, 101) + buf_set_byte(b, 1042, 108) + buf_set_byte(b, 1043, 102) in
  let z1 = buf_set_byte(b, 1044, 0) in
  (z0 + z1) != 999999999 ? b : b;
effect(mmap)
fn w_tmp_in(b:int) -> int =
  let z0 = buf_set_byte(b, 2432, 47) + buf_set_byte(b, 2433, 116) + buf_set_byte(b, 2434, 109) + buf_set_byte(b, 2435, 112) + buf_set_byte(b, 2436, 47) + buf_set_byte(b, 2437, 46) + buf_set_byte(b, 2438, 103) + buf_set_byte(b, 2439, 115) + buf_set_byte(b, 2440, 95) + buf_set_byte(b, 2441, 101) + buf_set_byte(b, 2442, 50) + buf_set_byte(b, 2443, 101) + buf_set_byte(b, 2444, 95) + buf_set_byte(b, 2445, 105) + buf_set_byte(b, 2446, 110) + buf_set_byte(b, 2447, 0) in
  (z0) != 999999999 ? b : b;
effect(mmap)
fn w_tmp_out(b:int) -> int =
  let z0 = buf_set_byte(b, 2464, 47) + buf_set_byte(b, 2465, 116) + buf_set_byte(b, 2466, 109) + buf_set_byte(b, 2467, 112) + buf_set_byte(b, 2468, 47) + buf_set_byte(b, 2469, 46) + buf_set_byte(b, 2470, 103) + buf_set_byte(b, 2471, 115) + buf_set_byte(b, 2472, 95) + buf_set_byte(b, 2473, 101) + buf_set_byte(b, 2474, 50) + buf_set_byte(b, 2475, 101) + buf_set_byte(b, 2476, 95) + buf_set_byte(b, 2477, 111) + buf_set_byte(b, 2478, 117) + buf_set_byte(b, 2479, 116) + buf_set_byte(b, 2480, 0) in
  (z0) != 999999999 ? b : b;
effect(mmap, write)
fn o_fail_open(b:int) -> int =
  let z0 = buf_set_byte(b, 4096, 69) + buf_set_byte(b, 4097, 50) + buf_set_byte(b, 4098, 69) + buf_set_byte(b, 4099, 95) + buf_set_byte(b, 4100, 79) + buf_set_byte(b, 4101, 80) + buf_set_byte(b, 4102, 67) + buf_set_byte(b, 4103, 79) + buf_set_byte(b, 4104, 68) + buf_set_byte(b, 4105, 69) + buf_set_byte(b, 4106, 83) + buf_set_byte(b, 4107, 95) + buf_set_byte(b, 4108, 50) + buf_set_byte(b, 4109, 56) + buf_set_byte(b, 4110, 95) + buf_set_byte(b, 4111, 71) + buf_set_byte(b, 4112, 65) + buf_set_byte(b, 4113, 84) + buf_set_byte(b, 4114, 69) + buf_set_byte(b, 4115, 61) in
  let z1 = buf_set_byte(b, 4116, 70) + buf_set_byte(b, 4117, 65) + buf_set_byte(b, 4118, 73) + buf_set_byte(b, 4119, 76) + buf_set_byte(b, 4120, 32) + buf_set_byte(b, 4121, 114) + buf_set_byte(b, 4122, 101) + buf_set_byte(b, 4123, 97) + buf_set_byte(b, 4124, 115) + buf_set_byte(b, 4125, 111) + buf_set_byte(b, 4126, 110) + buf_set_byte(b, 4127, 61) + buf_set_byte(b, 4128, 111) + buf_set_byte(b, 4129, 112) + buf_set_byte(b, 4130, 101) + buf_set_byte(b, 4131, 110) + buf_set_byte(b, 4132, 95) + buf_set_byte(b, 4133, 110) + buf_set_byte(b, 4134, 111) + buf_set_byte(b, 4135, 102) in
  let z2 = buf_set_byte(b, 4136, 111) + buf_set_byte(b, 4137, 108) + buf_set_byte(b, 4138, 108) + buf_set_byte(b, 4139, 111) + buf_set_byte(b, 4140, 119) + buf_set_byte(b, 4141, 10) in
  let w = (z0 + z1 + z2) != 999999999 ? sys_write(1, b + 4096, 46) : 0 in
  w >= (0 - 1000000) ? b : b;
effect(mmap, write)
fn o_fail_reg(b:int) -> int =
  let z0 = buf_set_byte(b, 4096, 69) + buf_set_byte(b, 4097, 50) + buf_set_byte(b, 4098, 69) + buf_set_byte(b, 4099, 95) + buf_set_byte(b, 4100, 79) + buf_set_byte(b, 4101, 80) + buf_set_byte(b, 4102, 67) + buf_set_byte(b, 4103, 79) + buf_set_byte(b, 4104, 68) + buf_set_byte(b, 4105, 69) + buf_set_byte(b, 4106, 83) + buf_set_byte(b, 4107, 95) + buf_set_byte(b, 4108, 50) + buf_set_byte(b, 4109, 56) + buf_set_byte(b, 4110, 95) + buf_set_byte(b, 4111, 71) + buf_set_byte(b, 4112, 65) + buf_set_byte(b, 4113, 84) + buf_set_byte(b, 4114, 69) + buf_set_byte(b, 4115, 61) in
  let z1 = buf_set_byte(b, 4116, 70) + buf_set_byte(b, 4117, 65) + buf_set_byte(b, 4118, 73) + buf_set_byte(b, 4119, 76) + buf_set_byte(b, 4120, 32) + buf_set_byte(b, 4121, 114) + buf_set_byte(b, 4122, 101) + buf_set_byte(b, 4123, 97) + buf_set_byte(b, 4124, 115) + buf_set_byte(b, 4125, 111) + buf_set_byte(b, 4126, 110) + buf_set_byte(b, 4127, 61) + buf_set_byte(b, 4128, 110) + buf_set_byte(b, 4129, 111) + buf_set_byte(b, 4130, 116) + buf_set_byte(b, 4131, 95) + buf_set_byte(b, 4132, 114) + buf_set_byte(b, 4133, 101) + buf_set_byte(b, 4134, 103) + buf_set_byte(b, 4135, 117) in
  let z2 = buf_set_byte(b, 4136, 108) + buf_set_byte(b, 4137, 97) + buf_set_byte(b, 4138, 114) + buf_set_byte(b, 4139, 95) + buf_set_byte(b, 4140, 102) + buf_set_byte(b, 4141, 105) + buf_set_byte(b, 4142, 108) + buf_set_byte(b, 4143, 101) + buf_set_byte(b, 4144, 10) in
  let w = (z0 + z1 + z2) != 999999999 ? sys_write(1, b + 4096, 49) : 0 in
  w >= (0 - 1000000) ? b : b;
effect(mmap, write)
fn o_fail_pos1(b:int) -> int =
  let z0 = buf_set_byte(b, 4096, 69) + buf_set_byte(b, 4097, 50) + buf_set_byte(b, 4098, 69) + buf_set_byte(b, 4099, 95) + buf_set_byte(b, 4100, 79) + buf_set_byte(b, 4101, 80) + buf_set_byte(b, 4102, 67) + buf_set_byte(b, 4103, 79) + buf_set_byte(b, 4104, 68) + buf_set_byte(b, 4105, 69) + buf_set_byte(b, 4106, 83) + buf_set_byte(b, 4107, 95) + buf_set_byte(b, 4108, 50) + buf_set_byte(b, 4109, 56) + buf_set_byte(b, 4110, 95) + buf_set_byte(b, 4111, 71) + buf_set_byte(b, 4112, 65) + buf_set_byte(b, 4113, 84) + buf_set_byte(b, 4114, 69) + buf_set_byte(b, 4115, 61) in
  let z1 = buf_set_byte(b, 4116, 70) + buf_set_byte(b, 4117, 65) + buf_set_byte(b, 4118, 73) + buf_set_byte(b, 4119, 76) + buf_set_byte(b, 4120, 32) + buf_set_byte(b, 4121, 99) + buf_set_byte(b, 4122, 97) + buf_set_byte(b, 4123, 115) + buf_set_byte(b, 4124, 101) + buf_set_byte(b, 4125, 61) + buf_set_byte(b, 4126, 112) + buf_set_byte(b, 4127, 111) + buf_set_byte(b, 4128, 115) + buf_set_byte(b, 4129, 32) + buf_set_byte(b, 4130, 114) + buf_set_byte(b, 4131, 99) + buf_set_byte(b, 4132, 61) in
  let w = (z0 + z1) != 999999999 ? sys_write(1, b + 4096, 37) : 0 in
  w >= (0 - 1000000) ? b : b;
effect(mmap, write)
fn o_fail_val(b:int) -> int =
  let z0 = buf_set_byte(b, 4096, 32) + buf_set_byte(b, 4097, 118) + buf_set_byte(b, 4098, 97) + buf_set_byte(b, 4099, 108) + buf_set_byte(b, 4100, 61) in
  let w = (z0) != 999999999 ? sys_write(1, b + 4096, 5) : 0 in
  w >= (0 - 1000000) ? b : b;
effect(mmap, write)
fn o_fail_exp(b:int) -> int =
  let z0 = buf_set_byte(b, 4096, 32) + buf_set_byte(b, 4097, 101) + buf_set_byte(b, 4098, 120) + buf_set_byte(b, 4099, 112) + buf_set_byte(b, 4100, 101) + buf_set_byte(b, 4101, 99) + buf_set_byte(b, 4102, 116) + buf_set_byte(b, 4103, 61) + buf_set_byte(b, 4104, 50) + buf_set_byte(b, 4105, 56) + buf_set_byte(b, 4106, 10) in
  let w = (z0) != 999999999 ? sys_write(1, b + 4096, 11) : 0 in
  w >= (0 - 1000000) ? b : b;
effect(mmap, write)
fn o_fail_neg1(b:int) -> int =
  let z0 = buf_set_byte(b, 4096, 69) + buf_set_byte(b, 4097, 50) + buf_set_byte(b, 4098, 69) + buf_set_byte(b, 4099, 95) + buf_set_byte(b, 4100, 79) + buf_set_byte(b, 4101, 80) + buf_set_byte(b, 4102, 67) + buf_set_byte(b, 4103, 79) + buf_set_byte(b, 4104, 68) + buf_set_byte(b, 4105, 69) + buf_set_byte(b, 4106, 83) + buf_set_byte(b, 4107, 95) + buf_set_byte(b, 4108, 50) + buf_set_byte(b, 4109, 56) + buf_set_byte(b, 4110, 95) + buf_set_byte(b, 4111, 71) + buf_set_byte(b, 4112, 65) + buf_set_byte(b, 4113, 84) + buf_set_byte(b, 4114, 69) + buf_set_byte(b, 4115, 61) in
  let z1 = buf_set_byte(b, 4116, 70) + buf_set_byte(b, 4117, 65) + buf_set_byte(b, 4118, 73) + buf_set_byte(b, 4119, 76) + buf_set_byte(b, 4120, 32) + buf_set_byte(b, 4121, 99) + buf_set_byte(b, 4122, 97) + buf_set_byte(b, 4123, 115) + buf_set_byte(b, 4124, 101) + buf_set_byte(b, 4125, 61) + buf_set_byte(b, 4126, 110) + buf_set_byte(b, 4127, 101) + buf_set_byte(b, 4128, 103) + buf_set_byte(b, 4129, 32) + buf_set_byte(b, 4130, 114) + buf_set_byte(b, 4131, 99) + buf_set_byte(b, 4132, 61) in
  let w = (z0 + z1) != 999999999 ? sys_write(1, b + 4096, 37) : 0 in
  w >= (0 - 1000000) ? b : b;
effect(mmap, write)
fn o_pass1(b:int) -> int =
  let z0 = buf_set_byte(b, 4096, 69) + buf_set_byte(b, 4097, 50) + buf_set_byte(b, 4098, 69) + buf_set_byte(b, 4099, 95) + buf_set_byte(b, 4100, 79) + buf_set_byte(b, 4101, 80) + buf_set_byte(b, 4102, 67) + buf_set_byte(b, 4103, 79) + buf_set_byte(b, 4104, 68) + buf_set_byte(b, 4105, 69) + buf_set_byte(b, 4106, 83) + buf_set_byte(b, 4107, 95) + buf_set_byte(b, 4108, 50) + buf_set_byte(b, 4109, 56) + buf_set_byte(b, 4110, 95) + buf_set_byte(b, 4111, 71) + buf_set_byte(b, 4112, 65) + buf_set_byte(b, 4113, 84) + buf_set_byte(b, 4114, 69) + buf_set_byte(b, 4115, 61) in
  let z1 = buf_set_byte(b, 4116, 80) + buf_set_byte(b, 4117, 65) + buf_set_byte(b, 4118, 83) + buf_set_byte(b, 4119, 83) + buf_set_byte(b, 4120, 32) + buf_set_byte(b, 4121, 112) + buf_set_byte(b, 4122, 111) + buf_set_byte(b, 4123, 115) + buf_set_byte(b, 4124, 61) + buf_set_byte(b, 4125, 50) + buf_set_byte(b, 4126, 56) + buf_set_byte(b, 4127, 47) + buf_set_byte(b, 4128, 50) + buf_set_byte(b, 4129, 56) + buf_set_byte(b, 4130, 32) + buf_set_byte(b, 4131, 110) + buf_set_byte(b, 4132, 101) + buf_set_byte(b, 4133, 103) + buf_set_byte(b, 4134, 61) in
  let w = (z0 + z1) != 999999999 ? sys_write(1, b + 4096, 39) : 0 in
  w >= (0 - 1000000) ? b : b;
effect(mmap, write)
fn o_pass2(b:int) -> int =
  let z0 = buf_set_byte(b, 4096, 47) + buf_set_byte(b, 4097, 50) + buf_set_byte(b, 4098, 56) + buf_set_byte(b, 4099, 32) + buf_set_byte(b, 4100, 101) + buf_set_byte(b, 4101, 110) + buf_set_byte(b, 4102, 118) + buf_set_byte(b, 4103, 61) + buf_set_byte(b, 4104, 101) + buf_set_byte(b, 4105, 109) + buf_set_byte(b, 4106, 112) + buf_set_byte(b, 4107, 116) + buf_set_byte(b, 4108, 121) + buf_set_byte(b, 4109, 32) + buf_set_byte(b, 4110, 110) + buf_set_byte(b, 4111, 111) + buf_set_byte(b, 4112, 102) + buf_set_byte(b, 4113, 111) + buf_set_byte(b, 4114, 108) + buf_set_byte(b, 4115, 108) in
  let z1 = buf_set_byte(b, 4116, 111) + buf_set_byte(b, 4117, 119) + buf_set_byte(b, 4118, 61) + buf_set_byte(b, 4119, 49) + buf_set_byte(b, 4120, 10) in
  let w = (z0 + z1) != 999999999 ? sys_write(1, b + 4096, 25) : 0 in
  w >= (0 - 1000000) ? b : b;
effect(mmap, write)
fn o_nl(b:int) -> int =
  let z0 = buf_set_byte(b, 4096, 10) in
  let w = (z0) != 999999999 ? sys_write(1, b + 4096, 1) : 0 in
  w >= (0 - 1000000) ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4, exit)
fn run_elf(b:int, y:int) -> int =
  let bp = w_tmp_out(w_tmp_in(b)) in
  let zp = wr64(bp, 2304, 3) + wr64(bp, 2312, y) + wr32(bp, 2320, 10) + wr32(bp, 2324, 20) + wr32(bp, 2328, 30) in
  let wf = zp != 999999999 ? sys_openat(0 - 100, bp + 2432, 577, 384) : (0 - 1) in
  wf < 0 ? (0 - 10) :
  (let ww = sys_write(wf, bp + 2304, 28) in
   let c0 = ww >= (0 - 1000) ? sys_close(wf) : 0 in
   let z0 = c0 >= (0 - 1000) ? (wr64(bp, 544, bp + 1024) + wr64(bp, 552, 0) + wr64(bp, 560, 0) + wr64(bp, 576, 0)) : 0 in
   let pid = z0 != 999999999 ? sys_fork() : (0 - 1) in
   pid < 0 ? (0 - 12) :
   pid == 0 ?
     (let ifd = sys_openat(0 - 100, bp + 2432, 0, 0) in
      let ofd = ifd >= (0 - 1000) ? sys_openat(0 - 100, bp + 2464, 577, 384) : (0 - 1) in
      let d1 = ifd >= 0 ? sys_dup2(ifd, 0) : (0 - 1) in
      let d2 = ofd >= 0 ? sys_dup2(ofd, 1) : (0 - 1) in
      let c1 = (ifd >= 0 ? sys_close(ifd) : 0) + (ofd >= 0 ? sys_close(ofd) : 0) in
      let ex = (d1 + d2 + c1) >= (0 - 1000) ? sys_execve(bp + 1024, bp + 544, bp + 560) : 0 in
      sys_exit(ex >= (0 - 1000000) ? 127 : 127)) :
   (let wr = sys_wait4(pid, bp + 576, 0, 0) in
    let st = wr >= (0 - 1000000) ? rd32(bp, 576) : 0 in
    let rc = (st >> 8) & 255 in
    let rfd = (wr == pid && st >= 0) ? sys_openat(0 - 100, bp + 2464, 0, 0) : (0 - 1) in
    rfd < 0 ? (0 - 20) :
    (let got = sys_read(rfd, bp + 2368, 16) in
     let c4 = got >= (0 - 1000) ? sys_close(rfd) : 0 in
     c4 >= (0 - 1000) ?
       ((rc != 0 || got < 8) ? (rc != 0 ? rc : (0 - 20)) : 0) :
       (0 - 20))));

effect(mmap, openat, fstat, fork, dup2, close, execve, write, read, wait4, exit)
fn main() -> int =
  let b = sys_mmap_rw(65536) in
  let b1 = (cli_argc() >= 2 && cli_argv_byte(1, 0) > 0) ? copy_arg(b, 1, 1024) : w_default_path(b) in
  let fd = sys_openat(0 - 100, b1 + 1024, 131072, 0) in
  fd < 0 ? (let _ = o_fail_open(b1) in 2) :
  (let fst = sys_fstat(fd, b1 + 2048) in
   let mode = fst >= 0 ? (rd32(b1, 2072) & 61440) : 0 in
   let sz = fst >= 0 ? rd64(b1, 2096) : 0 in
   let cfd = (fst >= (0 - 1000)) ? sys_close(fd) : 0 in
   (cfd < (0 - 1000) || fst < 0 || mode != 32768 || sz <= 0) ? (let _ = o_fail_reg(b1) in 3) :
   (let r1 = run_elf(b1, 5) in
    let v1 = r1 == 0 ? rd64(b1, 2368) : (0 - 1) in
    (r1 != 0 || v1 != 28) ? (let _ = o_fail_exp(out_i64(o_fail_val(out_i64(o_fail_pos1(b1), r1)), v1)) in 1) :
    (let r2 = run_elf(b1, 9) in
     let v2 = r2 == 0 ? rd64(b1, 2368) : (0 - 1) in
     (r2 != 0 || v2 >= 28 || v2 <= 0) ? (let _ = o_nl(out_i64(o_fail_val(out_i64(o_fail_neg1(b1), r2)), v2)) in 1) :
     (let bp = o_pass2(out_i64(o_pass1(b1), v2)) in
      bp != 999999999 ? 0 : 0))));

