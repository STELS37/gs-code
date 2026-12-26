// Pure-GS zero-libc probe_json_stdlib.gs
// Replaces integration/native-json-stdlib-zero-libc/probe_json_stdlib.c
// Buffer layout inside b (65536 bytes):
//   0..255: scalars (8-byte aligned)
//     48: got_len, 56: io_done, 64: wr_off, 72: req_len, 88: aidx, 96: dst, 104: done, 128: cur_fd
//     144: eq_ok, 152: exp_len, 160: off_base
//   512..527: pipe pairs
//   544..575: argv/envp
//   576..583: wait4 status
//   1024..2047: parse.elf
//   2048..3071: validate.elf
//   3072..4095: serialize.elf
//   4096..5119: escape.elf
//   8192..16383: g_in (8192 B)
//   16384..20479: g_tape (4096 B)
//   20480..24575: g_val (4096 B)
//   24576..28671: g_out (4096 B)
//   32768..33023: tmp expected bytes (256 B)
//   36864..36871: out_ch byte buf

fn rd64(b:int, off:int) -> int =
  buf_byte(b,off) | (buf_byte(b,off+1)<<8) | (buf_byte(b,off+2)<<16) | (buf_byte(b,off+3)<<24) |
  (buf_byte(b,off+4)<<32) | (buf_byte(b,off+5)<<40) | (buf_byte(b,off+6)<<48) | (buf_byte(b,off+7)<<56);
fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b,off,v&255) + buf_set_byte(b,off+1,(v>>8)&255) + buf_set_byte(b,off+2,(v>>16)&255) + buf_set_byte(b,off+3,(v>>24)&255) +
  buf_set_byte(b,off+4,(v>>32)&255) + buf_set_byte(b,off+5,(v>>40)&255) + buf_set_byte(b,off+6,(v>>48)&255) + buf_set_byte(b,off+7,(v>>56)&255);
fn rd32(b:int, off:int) -> int =
  buf_byte(b,off) | (buf_byte(b,off+1)<<8) | (buf_byte(b,off+2)<<16) | (buf_byte(b,off+3)<<24);
fn wr32(b:int, off:int, v:int) -> int =
  buf_set_byte(b,off,v&255) + buf_set_byte(b,off+1,(v>>8)&255) + buf_set_byte(b,off+2,(v>>16)&255) + buf_set_byte(b,off+3,(v>>24)&255);
fn sg(b:int, off:int) -> int = rd64(b, off);
fn ss(b:int, off:int, v:int) -> int = let z = wr64(b, off, v) in z != 999999999 ? b : b;
fn rd_i32_le(b:int, off:int) -> int =
  let u = rd32(b, off) & 4294967295 in
  u >= 2147483648 ? (u - 4294967296) : u;

effect(mmap, write)
fn out_ch_fd(b:int, fd:int, ch:int) -> int =
  let z = buf_set_byte(b, 36864, ch) in
  let w = z >= 0 ? sys_write(fd, b + 36864, 1) : 0 in
  w != 999999999 ? b : b;

effect(mmap)
fn u64_dig_step(b:int, _i:int) -> int =
  let v = sg(b, 200) in
  let n = sg(b, 208) in
  v == 0 ? b :
  (let z = buf_set_byte(b, 20512 + n, 48 + (v % 10)) in
   z >= 0 ? ss(ss(b, 200, v / 10), 208, n + 1) : b);

effect(mmap, write)
fn u64_emit_step(b:int, _i:int) -> int =
  let n = sg(b, 208) in
  n <= 0 ? b :
  (let n1 = n - 1 in
   let w = sys_write(sg(b, 216), b + 20512 + n1, 1) in
   w >= (0 - 1000000) ? ss(b, 208, n1) : b);

effect(mmap, write)
fn out_u64_fd(b:int, fd:int, v:int) -> int =
  v == 0 ? out_ch_fd(b, fd, 48) :
  (let b1 = ss(ss(ss(b, 200, v), 208, 0), 216, fd) in
   let b2 = iterate(u64_dig_step, 20, b1) in
   iterate(u64_emit_step, 20, b2));

effect(mmap, write)
fn out_i64_fd(b:int, fd:int, v:int) -> int =
  v < 0 ? out_u64_fd(out_ch_fd(b, fd, 45), fd, 0 - v) : out_u64_fd(b, fd, v);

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
fn zero_w_step(b:int, i:int) -> int =
  let z = wr32(b, sg(b, 160) + i * 4, 0) in z != 999999999 ? b : b;
effect(mmap)
fn zero_w(b:int, off:int, n:int) -> int =
  let b1 = ss(b, 160, off) in iterate(zero_w_step, n, b1);

effect(mmap)
fn copy_tape_ser_step(b:int, i:int) -> int =
  let w = i * 4 + 4 <= sg(b, 48) ? rd32(b, 16384 + i * 4) : 0 in
  let z = wr32(b, 9248 + i * 4, w) in z != 999999999 ? b : b;

effect(mmap)
fn cmp_out_step(b:int, i:int) -> int =
  let got = rd_i32_le(b, sg(b, 160) + i * 4) in
  let exp = buf_byte(b, 32768 + i) in
  got != exp ? ss(b, 144, 0) : b;

effect(mmap, write)
fn wr_all_step(b:int, _i:int) -> int =
  sg(b, 56) != 0 ? b :
  (let off = sg(b, 64) in
   let tot = sg(b, 72) in
   off >= tot ? ss(b, 56, 1) :
   (let w = sys_write(sg(b, 128), b + 8192 + off, tot - off) in
    w == (0 - 4) ? b :
    w <= 0 ? ss(b, 56, 1) :
    ss(b, 64, off + w)));

effect(mmap, read)
fn rd_all_step(b:int, _i:int) -> int =
  sg(b, 56) != 0 ? b :
  (let got = sg(b, 48) in
   got >= 4096 ? ss(b, 56, 1) :
   (let r = sys_read(sg(b, 128), b + sg(b, 160) + got, 4096 - got) in
    r == (0 - 4) ? b :
    r <= 0 ? ss(b, 56, 1) :
    ss(b, 48, got + r)));

effect(mmap)
fn write_tmp_paths(b:int) -> int =
  let z1 = buf_set_byte(b, 22000, 47) + buf_set_byte(b, 22001, 116) + buf_set_byte(b, 22002, 109) + buf_set_byte(b, 22003, 112) + buf_set_byte(b, 22004, 47) + buf_set_byte(b, 22005, 46) + buf_set_byte(b, 22006, 103) + buf_set_byte(b, 22007, 115) + buf_set_byte(b, 22008, 95) + buf_set_byte(b, 22009, 112) + buf_set_byte(b, 22010, 95) + buf_set_byte(b, 22011, 105) + buf_set_byte(b, 22012, 110) + buf_set_byte(b, 22013, 0) in
  let z2 = buf_set_byte(b, 22032, 47) + buf_set_byte(b, 22033, 116) + buf_set_byte(b, 22034, 109) + buf_set_byte(b, 22035, 112) + buf_set_byte(b, 22036, 47) + buf_set_byte(b, 22037, 46) + buf_set_byte(b, 22038, 103) + buf_set_byte(b, 22039, 115) + buf_set_byte(b, 22040, 95) + buf_set_byte(b, 22041, 112) + buf_set_byte(b, 22042, 95) + buf_set_byte(b, 22043, 111) + buf_set_byte(b, 22044, 117) + buf_set_byte(b, 22045, 116) + buf_set_byte(b, 22046, 0) in
  (z1 + z2) != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4, exit)
fn run_elf_to(b:int, exe_off:int, in_len:int, out_off:int) -> int =
  let bp = write_tmp_paths(b) in
  let wf = sys_openat(0 - 100, bp + 22000, 577, 384) in
  wf < 0 ? (0 - 1) :
  (let b1 = ss(bp, 128, wf) in
   let b2 = ss(b1, 64, 0) in
   let b3 = ss(b2, 72, in_len) in
   let b4 = ss(b3, 56, 0) in
   let b5 = iterate(wr_all_step, 16, b4) in
   let c0 = b5 != 999999999 ? sys_close(wf) : 0 in
   let z0 = c0 >= (0 - 1000) ? (wr64(b5, 544, b5 + exe_off) + wr64(b5, 552, 0) + wr64(b5, 560, 0) + wr64(b5, 576, 0)) : 0 in
   let pid = z0 != 999999999 ? sys_fork() : (0 - 1) in
   pid < 0 ? (0 - 1) :
   pid == 0 ?
     (let ifd = sys_openat(0 - 100, b5 + 22000, 0, 0) in
      let ofd = ifd >= (0 - 1000) ? sys_openat(0 - 100, b5 + 22032, 577, 384) : (0 - 1) in
      let d1 = ifd >= 0 ? sys_dup2(ifd, 0) : (0 - 1) in
      let d2 = ofd >= 0 ? sys_dup2(ofd, 1) : (0 - 1) in
      let c1 = (ifd >= 0 ? sys_close(ifd) : 0) + (ofd >= 0 ? sys_close(ofd) : 0) in
      let ex = (d1 + d2 + c1) >= (0 - 1000) ? sys_execve(b5 + exe_off, b5 + 544, b5 + 560) : 0 in
      sys_exit(ex >= (0 - 1000000) ? 127 : 127)) :
   (let wr = sys_wait4(pid, b5 + 576, 0, 0) in
    let st = wr >= (0 - 1000000) ? rd32(b5, 576) : 0 in
    let rfd = (wr == pid && st >= 0) ? sys_openat(0 - 100, b5 + 22032, 0, 0) : (0 - 1) in
    rfd < 0 ? (0 - 1) :
    (let b6 = ss(b5, 128, rfd) in
     let b7 = ss(b6, 160, out_off) in
     let b8 = ss(b7, 48, 0) in
     let b9 = ss(b8, 56, 0) in
     let b10 = iterate(rd_all_step, 32, b9) in
     let c4 = b10 != 999999999 ? sys_close(rfd) : 0 in
     (c4 >= (0 - 1000) && wr == pid && (st & 127) == 0) ? ((st >> 8) & 255) : (0 - 1))));

effect(mmap, write)
fn e_usage(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 117) in
  let b2 = out_ch_fd(b1, 2, 115) in
  let b3 = out_ch_fd(b2, 2, 97) in
  let b4 = out_ch_fd(b3, 2, 103) in
  let b5 = out_ch_fd(b4, 2, 101) in
  let b6 = out_ch_fd(b5, 2, 58) in
  let b7 = out_ch_fd(b6, 2, 32) in
  let b8 = out_ch_fd(b7, 2, 112) in
  let b9 = out_ch_fd(b8, 2, 114) in
  let b10 = out_ch_fd(b9, 2, 111) in
  let b11 = out_ch_fd(b10, 2, 98) in
  let b12 = out_ch_fd(b11, 2, 101) in
  let b13 = out_ch_fd(b12, 2, 95) in
  let b14 = out_ch_fd(b13, 2, 106) in
  let b15 = out_ch_fd(b14, 2, 115) in
  let b16 = out_ch_fd(b15, 2, 111) in
  let b17 = out_ch_fd(b16, 2, 110) in
  let b18 = out_ch_fd(b17, 2, 95) in
  let b19 = out_ch_fd(b18, 2, 115) in
  let b20 = out_ch_fd(b19, 2, 116) in
  let b21 = out_ch_fd(b20, 2, 100) in
  let b22 = out_ch_fd(b21, 2, 108) in
  let b23 = out_ch_fd(b22, 2, 105) in
  let b24 = out_ch_fd(b23, 2, 98) in
  let b25 = out_ch_fd(b24, 2, 32) in
  let b26 = out_ch_fd(b25, 2, 112) in
  let b27 = out_ch_fd(b26, 2, 97) in
  let b28 = out_ch_fd(b27, 2, 114) in
  let b29 = out_ch_fd(b28, 2, 115) in
  let b30 = out_ch_fd(b29, 2, 101) in
  let b31 = out_ch_fd(b30, 2, 46) in
  let b32 = out_ch_fd(b31, 2, 101) in
  let b33 = out_ch_fd(b32, 2, 108) in
  let b34 = out_ch_fd(b33, 2, 102) in
  let b35 = out_ch_fd(b34, 2, 32) in
  let b36 = out_ch_fd(b35, 2, 118) in
  let b37 = out_ch_fd(b36, 2, 97) in
  let b38 = out_ch_fd(b37, 2, 108) in
  let b39 = out_ch_fd(b38, 2, 105) in
  let b40 = out_ch_fd(b39, 2, 100) in
  let b41 = out_ch_fd(b40, 2, 97) in
  let b42 = out_ch_fd(b41, 2, 116) in
  let b43 = out_ch_fd(b42, 2, 101) in
  let b44 = out_ch_fd(b43, 2, 46) in
  let b45 = out_ch_fd(b44, 2, 101) in
  let b46 = out_ch_fd(b45, 2, 108) in
  let b47 = out_ch_fd(b46, 2, 102) in
  let b48 = out_ch_fd(b47, 2, 32) in
  let b49 = out_ch_fd(b48, 2, 115) in
  let b50 = out_ch_fd(b49, 2, 101) in
  let b51 = out_ch_fd(b50, 2, 114) in
  let b52 = out_ch_fd(b51, 2, 105) in
  let b53 = out_ch_fd(b52, 2, 97) in
  let b54 = out_ch_fd(b53, 2, 108) in
  let b55 = out_ch_fd(b54, 2, 105) in
  let b56 = out_ch_fd(b55, 2, 122) in
  let b57 = out_ch_fd(b56, 2, 101) in
  let b58 = out_ch_fd(b57, 2, 46) in
  let b59 = out_ch_fd(b58, 2, 101) in
  let b60 = out_ch_fd(b59, 2, 108) in
  let b61 = out_ch_fd(b60, 2, 102) in
  let b62 = out_ch_fd(b61, 2, 32) in
  let b63 = out_ch_fd(b62, 2, 101) in
  let b64 = out_ch_fd(b63, 2, 115) in
  let b65 = out_ch_fd(b64, 2, 99) in
  let b66 = out_ch_fd(b65, 2, 97) in
  let b67 = out_ch_fd(b66, 2, 112) in
  let b68 = out_ch_fd(b67, 2, 101) in
  let b69 = out_ch_fd(b68, 2, 46) in
  let b70 = out_ch_fd(b69, 2, 101) in
  let b71 = out_ch_fd(b70, 2, 108) in
  let b72 = out_ch_fd(b71, 2, 102) in
  out_ch_fd(b72, 2, 10);
effect(mmap, write)
fn o_pass_pfx(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 80) in
  let b2 = out_ch_fd(b1, 1, 65) in
  let b3 = out_ch_fd(b2, 1, 83) in
  let b4 = out_ch_fd(b3, 1, 83) in
  out_ch_fd(b4, 1, 32);
effect(mmap, write)
fn o_nodes(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 32) in
  let b2 = out_ch_fd(b1, 1, 110) in
  let b3 = out_ch_fd(b2, 1, 111) in
  let b4 = out_ch_fd(b3, 1, 100) in
  let b5 = out_ch_fd(b4, 1, 101) in
  let b6 = out_ch_fd(b5, 1, 115) in
  out_ch_fd(b6, 1, 61);
effect(mmap, write)
fn o_vnodes(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 32) in
  let b2 = out_ch_fd(b1, 1, 118) in
  let b3 = out_ch_fd(b2, 1, 97) in
  let b4 = out_ch_fd(b3, 1, 108) in
  let b5 = out_ch_fd(b4, 1, 95) in
  let b6 = out_ch_fd(b5, 1, 110) in
  let b7 = out_ch_fd(b6, 1, 111) in
  let b8 = out_ch_fd(b7, 1, 100) in
  let b9 = out_ch_fd(b8, 1, 101) in
  let b10 = out_ch_fd(b9, 1, 115) in
  out_ch_fd(b10, 1, 61);
effect(mmap, write)
fn o_err(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 32) in
  let b2 = out_ch_fd(b1, 1, 101) in
  let b3 = out_ch_fd(b2, 1, 114) in
  let b4 = out_ch_fd(b3, 1, 114) in
  out_ch_fd(b4, 1, 61);
effect(mmap, write)
fn o_loc(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 32) in
  let b2 = out_ch_fd(b1, 1, 108) in
  let b3 = out_ch_fd(b2, 1, 111) in
  let b4 = out_ch_fd(b3, 1, 99) in
  out_ch_fd(b4, 1, 61);
effect(mmap, write)
fn o_colon(b:int) -> int =
  out_ch_fd(b, 1, 58);
effect(mmap, write)
fn o_oom(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 32) in
  let b2 = out_ch_fd(b1, 1, 115) in
  let b3 = out_ch_fd(b2, 1, 116) in
  let b4 = out_ch_fd(b3, 1, 97) in
  let b5 = out_ch_fd(b4, 1, 116) in
  let b6 = out_ch_fd(b5, 1, 117) in
  let b7 = out_ch_fd(b6, 1, 115) in
  let b8 = out_ch_fd(b7, 1, 61) in
  let b9 = out_ch_fd(b8, 1, 51) in
  let b10 = out_ch_fd(b9, 1, 32) in
  let b11 = out_ch_fd(b10, 1, 101) in
  let b12 = out_ch_fd(b11, 1, 114) in
  let b13 = out_ch_fd(b12, 1, 114) in
  let b14 = out_ch_fd(b13, 1, 61) in
  let b15 = out_ch_fd(b14, 1, 49) in
  let b16 = out_ch_fd(b15, 1, 48) in
  out_ch_fd(b16, 1, 10);
effect(mmap, write)
fn o_hdr(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 74) in
  let b2 = out_ch_fd(b1, 1, 83) in
  let b3 = out_ch_fd(b2, 1, 79) in
  let b4 = out_ch_fd(b3, 1, 78) in
  let b5 = out_ch_fd(b4, 1, 95) in
  let b6 = out_ch_fd(b5, 1, 83) in
  let b7 = out_ch_fd(b6, 1, 84) in
  let b8 = out_ch_fd(b7, 1, 68) in
  let b9 = out_ch_fd(b8, 1, 76) in
  let b10 = out_ch_fd(b9, 1, 73) in
  let b11 = out_ch_fd(b10, 1, 66) in
  let b12 = out_ch_fd(b11, 1, 95) in
  let b13 = out_ch_fd(b12, 1, 80) in
  let b14 = out_ch_fd(b13, 1, 82) in
  let b15 = out_ch_fd(b14, 1, 79) in
  let b16 = out_ch_fd(b15, 1, 66) in
  let b17 = out_ch_fd(b16, 1, 69) in
  let b18 = out_ch_fd(b17, 1, 32) in
  let b19 = out_ch_fd(b18, 1, 112) in
  let b20 = out_ch_fd(b19, 1, 97) in
  let b21 = out_ch_fd(b20, 1, 115) in
  let b22 = out_ch_fd(b21, 1, 115) in
  out_ch_fd(b22, 1, 61);
effect(mmap, write)
fn o_fail(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 32) in
  let b2 = out_ch_fd(b1, 1, 102) in
  let b3 = out_ch_fd(b2, 1, 97) in
  let b4 = out_ch_fd(b3, 1, 105) in
  let b5 = out_ch_fd(b4, 1, 108) in
  out_ch_fd(b5, 1, 61);
effect(mmap, write)
fn o_nl(b:int) -> int =
  out_ch_fd(b, 1, 10);
effect(mmap, write)
fn e_fail(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 70) in
  let b2 = out_ch_fd(b1, 2, 65) in
  let b3 = out_ch_fd(b2, 2, 73) in
  let b4 = out_ch_fd(b3, 2, 76) in
  out_ch_fd(b4, 2, 32);
effect(mmap, write)
fn e_nl(b:int) -> int =
  out_ch_fd(b, 2, 10);
effect(mmap, write)
fn on_v0(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 101) in
  let b2 = out_ch_fd(b1, 1, 109) in
  let b3 = out_ch_fd(b2, 1, 112) in
  let b4 = out_ch_fd(b3, 1, 116) in
  let b5 = out_ch_fd(b4, 1, 121) in
  let b6 = out_ch_fd(b5, 1, 95) in
  let b7 = out_ch_fd(b6, 1, 111) in
  let b8 = out_ch_fd(b7, 1, 98) in
  out_ch_fd(b8, 1, 106);
effect(mmap, write)
fn en_v0(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 101) in
  let b2 = out_ch_fd(b1, 2, 109) in
  let b3 = out_ch_fd(b2, 2, 112) in
  let b4 = out_ch_fd(b3, 2, 116) in
  let b5 = out_ch_fd(b4, 2, 121) in
  let b6 = out_ch_fd(b5, 2, 95) in
  let b7 = out_ch_fd(b6, 2, 111) in
  let b8 = out_ch_fd(b7, 2, 98) in
  out_ch_fd(b8, 2, 106);
effect(mmap)
fn ws_v0(b:int) -> int =
  let z = wr32(b, 10264, 32) + wr32(b, 10268, 123) + wr32(b, 10272, 32) + wr32(b, 10276, 10) + wr32(b, 10280, 9) + wr32(b, 10284, 32) + wr32(b, 10288, 125) + wr32(b, 10292, 32) in
  z != 999999999 ? b : b;
effect(mmap)
fn ws2_v0(b:int) -> int =
  let z = wr32(b, 11296, 32) + wr32(b, 11300, 123) + wr32(b, 11304, 32) + wr32(b, 11308, 10) + wr32(b, 11312, 9) + wr32(b, 11316, 32) + wr32(b, 11320, 125) + wr32(b, 11324, 32) in
  z != 999999999 ? b : b;
effect(mmap)
fn we_v0(b:int) -> int =
  let z0 = buf_set_byte(b, 32768, 123) + buf_set_byte(b, 32769, 125) in
  (z0) != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn tv_0(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 8) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_v0(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_v0(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let cnt = rd_i32_le(b2, 16392) in
   let root = rd_i32_le(b2, 16400) in
   st != 1 ? (let _ = e_nl(en_v0(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_v0(e_fail(b2))) in 0) :
    (let vst = rd_i32_le(b2, 20480) in
     let vcnt = rd_i32_le(b2, 20488) in
     (vst != 1 || vcnt > cnt) ? (let _ = e_nl(en_v0(e_fail(b2))) in 0) :
     (let z1 = wr64(b2, 8192, 256) + wr64(b2, 8200, 512) + wr64(b2, 8208, 256) + wr64(b2, 8216, root) in
      let b3 = z1 != 999999999 ? zero_w(b2, 8224, 256) : b2 in
      let b4 = iterate(copy_tape_ser_step, 512, b3) in
      let b5 = zero_w(b4, 11296, 256) in
      let b6 = ws2_v0(b5) in
      let rc3 = run_elf_to(b6, 3072, 4128, 24576) in
      (rc3 != 0 || sg(b6, 48) < 16) ? (let _ = e_nl(en_v0(e_fail(b6))) in 0) :
      (let ost = rd_i32_le(b6, 24576) in
       let obytes = rd_i32_le(b6, 24580) in
       (ost != 1 || obytes != 2) ? (let _ = e_nl(en_v0(e_fail(b6))) in 0) :
       (let b7 = we_v0(b6) in
        let b8 = ss(b7, 144, 1) in
        let b9 = ss(b8, 160, 24592) in
        let b10 = iterate(cmp_out_step, 2, b9) in
        sg(b10, 144) != 1 ? (let _ = e_nl(en_v0(e_fail(b10))) in 0) :
        (let b11 = o_nl(out_i64_fd(o_vnodes(out_i64_fd(o_nodes(on_v0(o_pass_pfx(b10))), 1, cnt)), 1, vcnt)) in
         b11 != 999999999 ? 1 : 1)))))));

effect(mmap, write)
fn on_v1(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 101) in
  let b2 = out_ch_fd(b1, 1, 109) in
  let b3 = out_ch_fd(b2, 1, 112) in
  let b4 = out_ch_fd(b3, 1, 116) in
  let b5 = out_ch_fd(b4, 1, 121) in
  let b6 = out_ch_fd(b5, 1, 95) in
  let b7 = out_ch_fd(b6, 1, 97) in
  let b8 = out_ch_fd(b7, 1, 114) in
  out_ch_fd(b8, 1, 114);
effect(mmap, write)
fn en_v1(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 101) in
  let b2 = out_ch_fd(b1, 2, 109) in
  let b3 = out_ch_fd(b2, 2, 112) in
  let b4 = out_ch_fd(b3, 2, 116) in
  let b5 = out_ch_fd(b4, 2, 121) in
  let b6 = out_ch_fd(b5, 2, 95) in
  let b7 = out_ch_fd(b6, 2, 97) in
  let b8 = out_ch_fd(b7, 2, 114) in
  out_ch_fd(b8, 2, 114);
effect(mmap)
fn ws_v1(b:int) -> int =
  let z = wr32(b, 10264, 32) + wr32(b, 10268, 91) + wr32(b, 10272, 32) + wr32(b, 10276, 93) + wr32(b, 10280, 32) in
  z != 999999999 ? b : b;
effect(mmap)
fn ws2_v1(b:int) -> int =
  let z = wr32(b, 11296, 32) + wr32(b, 11300, 91) + wr32(b, 11304, 32) + wr32(b, 11308, 93) + wr32(b, 11312, 32) in
  z != 999999999 ? b : b;
effect(mmap)
fn we_v1(b:int) -> int =
  let z0 = buf_set_byte(b, 32768, 91) + buf_set_byte(b, 32769, 93) in
  (z0) != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn tv_1(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 5) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_v1(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_v1(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let cnt = rd_i32_le(b2, 16392) in
   let root = rd_i32_le(b2, 16400) in
   st != 1 ? (let _ = e_nl(en_v1(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_v1(e_fail(b2))) in 0) :
    (let vst = rd_i32_le(b2, 20480) in
     let vcnt = rd_i32_le(b2, 20488) in
     (vst != 1 || vcnt > cnt) ? (let _ = e_nl(en_v1(e_fail(b2))) in 0) :
     (let z1 = wr64(b2, 8192, 256) + wr64(b2, 8200, 512) + wr64(b2, 8208, 256) + wr64(b2, 8216, root) in
      let b3 = z1 != 999999999 ? zero_w(b2, 8224, 256) : b2 in
      let b4 = iterate(copy_tape_ser_step, 512, b3) in
      let b5 = zero_w(b4, 11296, 256) in
      let b6 = ws2_v1(b5) in
      let rc3 = run_elf_to(b6, 3072, 4128, 24576) in
      (rc3 != 0 || sg(b6, 48) < 16) ? (let _ = e_nl(en_v1(e_fail(b6))) in 0) :
      (let ost = rd_i32_le(b6, 24576) in
       let obytes = rd_i32_le(b6, 24580) in
       (ost != 1 || obytes != 2) ? (let _ = e_nl(en_v1(e_fail(b6))) in 0) :
       (let b7 = we_v1(b6) in
        let b8 = ss(b7, 144, 1) in
        let b9 = ss(b8, 160, 24592) in
        let b10 = iterate(cmp_out_step, 2, b9) in
        sg(b10, 144) != 1 ? (let _ = e_nl(en_v1(e_fail(b10))) in 0) :
        (let b11 = o_nl(out_i64_fd(o_vnodes(out_i64_fd(o_nodes(on_v1(o_pass_pfx(b10))), 1, cnt)), 1, vcnt)) in
         b11 != 999999999 ? 1 : 1)))))));

effect(mmap, write)
fn on_v2(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 108) in
  let b2 = out_ch_fd(b1, 1, 105) in
  let b3 = out_ch_fd(b2, 1, 116) in
  let b4 = out_ch_fd(b3, 1, 101) in
  let b5 = out_ch_fd(b4, 1, 114) in
  let b6 = out_ch_fd(b5, 1, 97) in
  let b7 = out_ch_fd(b6, 1, 108) in
  out_ch_fd(b7, 1, 115);
effect(mmap, write)
fn en_v2(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 108) in
  let b2 = out_ch_fd(b1, 2, 105) in
  let b3 = out_ch_fd(b2, 2, 116) in
  let b4 = out_ch_fd(b3, 2, 101) in
  let b5 = out_ch_fd(b4, 2, 114) in
  let b6 = out_ch_fd(b5, 2, 97) in
  let b7 = out_ch_fd(b6, 2, 108) in
  out_ch_fd(b7, 2, 115);
effect(mmap)
fn ws_v2(b:int) -> int =
  let z = wr32(b, 10264, 91) + wr32(b, 10268, 32) + wr32(b, 10272, 116) + wr32(b, 10276, 114) + wr32(b, 10280, 117) + wr32(b, 10284, 101) + wr32(b, 10288, 32) + wr32(b, 10292, 44) + wr32(b, 10296, 32) + wr32(b, 10300, 102) + wr32(b, 10304, 97) + wr32(b, 10308, 108) + wr32(b, 10312, 115) + wr32(b, 10316, 101) + wr32(b, 10320, 32) + wr32(b, 10324, 44) + wr32(b, 10328, 32) + wr32(b, 10332, 110) + wr32(b, 10336, 117) + wr32(b, 10340, 108) + wr32(b, 10344, 108) + wr32(b, 10348, 32) + wr32(b, 10352, 93) in
  z != 999999999 ? b : b;
effect(mmap)
fn ws2_v2(b:int) -> int =
  let z = wr32(b, 11296, 91) + wr32(b, 11300, 32) + wr32(b, 11304, 116) + wr32(b, 11308, 114) + wr32(b, 11312, 117) + wr32(b, 11316, 101) + wr32(b, 11320, 32) + wr32(b, 11324, 44) + wr32(b, 11328, 32) + wr32(b, 11332, 102) + wr32(b, 11336, 97) + wr32(b, 11340, 108) + wr32(b, 11344, 115) + wr32(b, 11348, 101) + wr32(b, 11352, 32) + wr32(b, 11356, 44) + wr32(b, 11360, 32) + wr32(b, 11364, 110) + wr32(b, 11368, 117) + wr32(b, 11372, 108) + wr32(b, 11376, 108) + wr32(b, 11380, 32) + wr32(b, 11384, 93) in
  z != 999999999 ? b : b;
effect(mmap)
fn we_v2(b:int) -> int =
  let z0 = buf_set_byte(b, 32768, 91) + buf_set_byte(b, 32769, 116) + buf_set_byte(b, 32770, 114) + buf_set_byte(b, 32771, 117) + buf_set_byte(b, 32772, 101) + buf_set_byte(b, 32773, 44) + buf_set_byte(b, 32774, 102) + buf_set_byte(b, 32775, 97) + buf_set_byte(b, 32776, 108) + buf_set_byte(b, 32777, 115) + buf_set_byte(b, 32778, 101) + buf_set_byte(b, 32779, 44) + buf_set_byte(b, 32780, 110) + buf_set_byte(b, 32781, 117) + buf_set_byte(b, 32782, 108) + buf_set_byte(b, 32783, 108) + buf_set_byte(b, 32784, 93) in
  (z0) != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn tv_2(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 23) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_v2(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_v2(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let cnt = rd_i32_le(b2, 16392) in
   let root = rd_i32_le(b2, 16400) in
   st != 1 ? (let _ = e_nl(en_v2(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_v2(e_fail(b2))) in 0) :
    (let vst = rd_i32_le(b2, 20480) in
     let vcnt = rd_i32_le(b2, 20488) in
     (vst != 1 || vcnt > cnt) ? (let _ = e_nl(en_v2(e_fail(b2))) in 0) :
     (let z1 = wr64(b2, 8192, 256) + wr64(b2, 8200, 512) + wr64(b2, 8208, 256) + wr64(b2, 8216, root) in
      let b3 = z1 != 999999999 ? zero_w(b2, 8224, 256) : b2 in
      let b4 = iterate(copy_tape_ser_step, 512, b3) in
      let b5 = zero_w(b4, 11296, 256) in
      let b6 = ws2_v2(b5) in
      let rc3 = run_elf_to(b6, 3072, 4128, 24576) in
      (rc3 != 0 || sg(b6, 48) < 16) ? (let _ = e_nl(en_v2(e_fail(b6))) in 0) :
      (let ost = rd_i32_le(b6, 24576) in
       let obytes = rd_i32_le(b6, 24580) in
       (ost != 1 || obytes != 17) ? (let _ = e_nl(en_v2(e_fail(b6))) in 0) :
       (let b7 = we_v2(b6) in
        let b8 = ss(b7, 144, 1) in
        let b9 = ss(b8, 160, 24592) in
        let b10 = iterate(cmp_out_step, 17, b9) in
        sg(b10, 144) != 1 ? (let _ = e_nl(en_v2(e_fail(b10))) in 0) :
        (let b11 = o_nl(out_i64_fd(o_vnodes(out_i64_fd(o_nodes(on_v2(o_pass_pfx(b10))), 1, cnt)), 1, vcnt)) in
         b11 != 999999999 ? 1 : 1)))))));

effect(mmap, write)
fn on_v3(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 110) in
  let b2 = out_ch_fd(b1, 1, 117) in
  let b3 = out_ch_fd(b2, 1, 109) in
  let b4 = out_ch_fd(b3, 1, 98) in
  let b5 = out_ch_fd(b4, 1, 101) in
  let b6 = out_ch_fd(b5, 1, 114) in
  out_ch_fd(b6, 1, 115);
effect(mmap, write)
fn en_v3(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 110) in
  let b2 = out_ch_fd(b1, 2, 117) in
  let b3 = out_ch_fd(b2, 2, 109) in
  let b4 = out_ch_fd(b3, 2, 98) in
  let b5 = out_ch_fd(b4, 2, 101) in
  let b6 = out_ch_fd(b5, 2, 114) in
  out_ch_fd(b6, 2, 115);
effect(mmap)
fn ws_v3(b:int) -> int =
  let z0 = wr32(b, 10264, 91) + wr32(b, 10268, 48) + wr32(b, 10272, 44) + wr32(b, 10276, 32) + wr32(b, 10280, 45) + wr32(b, 10284, 48) + wr32(b, 10288, 44) + wr32(b, 10292, 32) + wr32(b, 10296, 52) + wr32(b, 10300, 50) + wr32(b, 10304, 44) + wr32(b, 10308, 32) + wr32(b, 10312, 45) + wr32(b, 10316, 49) + wr32(b, 10320, 50) + wr32(b, 10324, 51) + wr32(b, 10328, 46) + wr32(b, 10332, 52) + wr32(b, 10336, 53) + wr32(b, 10340, 54) + wr32(b, 10344, 44) + wr32(b, 10348, 32) + wr32(b, 10352, 49) + wr32(b, 10356, 101) in
  let z1 = wr32(b, 10360, 49) + wr32(b, 10364, 48) + wr32(b, 10368, 44) + wr32(b, 10372, 32) + wr32(b, 10376, 51) + wr32(b, 10380, 46) + wr32(b, 10384, 49) + wr32(b, 10388, 52) + wr32(b, 10392, 69) + wr32(b, 10396, 45) + wr32(b, 10400, 50) + wr32(b, 10404, 93) in
  (z0 + z1) != 999999999 ? b : b;
effect(mmap)
fn ws2_v3(b:int) -> int =
  let z0 = wr32(b, 11296, 91) + wr32(b, 11300, 48) + wr32(b, 11304, 44) + wr32(b, 11308, 32) + wr32(b, 11312, 45) + wr32(b, 11316, 48) + wr32(b, 11320, 44) + wr32(b, 11324, 32) + wr32(b, 11328, 52) + wr32(b, 11332, 50) + wr32(b, 11336, 44) + wr32(b, 11340, 32) + wr32(b, 11344, 45) + wr32(b, 11348, 49) + wr32(b, 11352, 50) + wr32(b, 11356, 51) + wr32(b, 11360, 46) + wr32(b, 11364, 52) + wr32(b, 11368, 53) + wr32(b, 11372, 54) + wr32(b, 11376, 44) + wr32(b, 11380, 32) + wr32(b, 11384, 49) + wr32(b, 11388, 101) in
  let z1 = wr32(b, 11392, 49) + wr32(b, 11396, 48) + wr32(b, 11400, 44) + wr32(b, 11404, 32) + wr32(b, 11408, 51) + wr32(b, 11412, 46) + wr32(b, 11416, 49) + wr32(b, 11420, 52) + wr32(b, 11424, 69) + wr32(b, 11428, 45) + wr32(b, 11432, 50) + wr32(b, 11436, 93) in
  (z0 + z1) != 999999999 ? b : b;
effect(mmap)
fn we_v3(b:int) -> int =
  let z0 = buf_set_byte(b, 32768, 91) + buf_set_byte(b, 32769, 48) + buf_set_byte(b, 32770, 44) + buf_set_byte(b, 32771, 45) + buf_set_byte(b, 32772, 48) + buf_set_byte(b, 32773, 44) + buf_set_byte(b, 32774, 52) + buf_set_byte(b, 32775, 50) + buf_set_byte(b, 32776, 44) + buf_set_byte(b, 32777, 45) + buf_set_byte(b, 32778, 49) + buf_set_byte(b, 32779, 50) + buf_set_byte(b, 32780, 51) + buf_set_byte(b, 32781, 46) + buf_set_byte(b, 32782, 52) + buf_set_byte(b, 32783, 53) + buf_set_byte(b, 32784, 54) + buf_set_byte(b, 32785, 44) + buf_set_byte(b, 32786, 49) + buf_set_byte(b, 32787, 101) + buf_set_byte(b, 32788, 49) + buf_set_byte(b, 32789, 48) + buf_set_byte(b, 32790, 44) + buf_set_byte(b, 32791, 51) in
  let z1 = buf_set_byte(b, 32792, 46) + buf_set_byte(b, 32793, 49) + buf_set_byte(b, 32794, 52) + buf_set_byte(b, 32795, 69) + buf_set_byte(b, 32796, 45) + buf_set_byte(b, 32797, 50) + buf_set_byte(b, 32798, 93) in
  (z0 + z1) != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn tv_3(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 36) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_v3(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_v3(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let cnt = rd_i32_le(b2, 16392) in
   let root = rd_i32_le(b2, 16400) in
   st != 1 ? (let _ = e_nl(en_v3(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_v3(e_fail(b2))) in 0) :
    (let vst = rd_i32_le(b2, 20480) in
     let vcnt = rd_i32_le(b2, 20488) in
     (vst != 1 || vcnt > cnt) ? (let _ = e_nl(en_v3(e_fail(b2))) in 0) :
     (let z1 = wr64(b2, 8192, 256) + wr64(b2, 8200, 512) + wr64(b2, 8208, 256) + wr64(b2, 8216, root) in
      let b3 = z1 != 999999999 ? zero_w(b2, 8224, 256) : b2 in
      let b4 = iterate(copy_tape_ser_step, 512, b3) in
      let b5 = zero_w(b4, 11296, 256) in
      let b6 = ws2_v3(b5) in
      let rc3 = run_elf_to(b6, 3072, 4128, 24576) in
      (rc3 != 0 || sg(b6, 48) < 16) ? (let _ = e_nl(en_v3(e_fail(b6))) in 0) :
      (let ost = rd_i32_le(b6, 24576) in
       let obytes = rd_i32_le(b6, 24580) in
       (ost != 1 || obytes != 31) ? (let _ = e_nl(en_v3(e_fail(b6))) in 0) :
       (let b7 = we_v3(b6) in
        let b8 = ss(b7, 144, 1) in
        let b9 = ss(b8, 160, 24592) in
        let b10 = iterate(cmp_out_step, 31, b9) in
        sg(b10, 144) != 1 ? (let _ = e_nl(en_v3(e_fail(b10))) in 0) :
        (let b11 = o_nl(out_i64_fd(o_vnodes(out_i64_fd(o_nodes(on_v3(o_pass_pfx(b10))), 1, cnt)), 1, vcnt)) in
         b11 != 999999999 ? 1 : 1)))))));

effect(mmap, write)
fn on_v4(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 115) in
  let b2 = out_ch_fd(b1, 1, 116) in
  let b3 = out_ch_fd(b2, 1, 114) in
  let b4 = out_ch_fd(b3, 1, 95) in
  let b5 = out_ch_fd(b4, 1, 101) in
  let b6 = out_ch_fd(b5, 1, 115) in
  let b7 = out_ch_fd(b6, 1, 99) in
  let b8 = out_ch_fd(b7, 1, 97) in
  let b9 = out_ch_fd(b8, 1, 112) in
  let b10 = out_ch_fd(b9, 1, 101) in
  out_ch_fd(b10, 1, 115);
effect(mmap, write)
fn en_v4(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 115) in
  let b2 = out_ch_fd(b1, 2, 116) in
  let b3 = out_ch_fd(b2, 2, 114) in
  let b4 = out_ch_fd(b3, 2, 95) in
  let b5 = out_ch_fd(b4, 2, 101) in
  let b6 = out_ch_fd(b5, 2, 115) in
  let b7 = out_ch_fd(b6, 2, 99) in
  let b8 = out_ch_fd(b7, 2, 97) in
  let b9 = out_ch_fd(b8, 2, 112) in
  let b10 = out_ch_fd(b9, 2, 101) in
  out_ch_fd(b10, 2, 115);
effect(mmap)
fn ws_v4(b:int) -> int =
  let z0 = wr32(b, 10264, 123) + wr32(b, 10268, 34) + wr32(b, 10272, 115) + wr32(b, 10276, 34) + wr32(b, 10280, 58) + wr32(b, 10284, 32) + wr32(b, 10288, 34) + wr32(b, 10292, 97) + wr32(b, 10296, 92) + wr32(b, 10300, 34) + wr32(b, 10304, 98) + wr32(b, 10308, 92) + wr32(b, 10312, 92) + wr32(b, 10316, 99) + wr32(b, 10320, 92) + wr32(b, 10324, 47) + wr32(b, 10328, 100) + wr32(b, 10332, 92) + wr32(b, 10336, 98) + wr32(b, 10340, 92) + wr32(b, 10344, 102) + wr32(b, 10348, 92) + wr32(b, 10352, 110) + wr32(b, 10356, 92) in
  let z1 = wr32(b, 10360, 114) + wr32(b, 10364, 92) + wr32(b, 10368, 116) + wr32(b, 10372, 92) + wr32(b, 10376, 117) + wr32(b, 10380, 48) + wr32(b, 10384, 48) + wr32(b, 10388, 52) + wr32(b, 10392, 49) + wr32(b, 10396, 34) + wr32(b, 10400, 125) in
  (z0 + z1) != 999999999 ? b : b;
effect(mmap)
fn ws2_v4(b:int) -> int =
  let z0 = wr32(b, 11296, 123) + wr32(b, 11300, 34) + wr32(b, 11304, 115) + wr32(b, 11308, 34) + wr32(b, 11312, 58) + wr32(b, 11316, 32) + wr32(b, 11320, 34) + wr32(b, 11324, 97) + wr32(b, 11328, 92) + wr32(b, 11332, 34) + wr32(b, 11336, 98) + wr32(b, 11340, 92) + wr32(b, 11344, 92) + wr32(b, 11348, 99) + wr32(b, 11352, 92) + wr32(b, 11356, 47) + wr32(b, 11360, 100) + wr32(b, 11364, 92) + wr32(b, 11368, 98) + wr32(b, 11372, 92) + wr32(b, 11376, 102) + wr32(b, 11380, 92) + wr32(b, 11384, 110) + wr32(b, 11388, 92) in
  let z1 = wr32(b, 11392, 114) + wr32(b, 11396, 92) + wr32(b, 11400, 116) + wr32(b, 11404, 92) + wr32(b, 11408, 117) + wr32(b, 11412, 48) + wr32(b, 11416, 48) + wr32(b, 11420, 52) + wr32(b, 11424, 49) + wr32(b, 11428, 34) + wr32(b, 11432, 125) in
  (z0 + z1) != 999999999 ? b : b;
effect(mmap)
fn we_v4(b:int) -> int =
  let z0 = buf_set_byte(b, 32768, 123) + buf_set_byte(b, 32769, 34) + buf_set_byte(b, 32770, 115) + buf_set_byte(b, 32771, 34) + buf_set_byte(b, 32772, 58) + buf_set_byte(b, 32773, 34) + buf_set_byte(b, 32774, 97) + buf_set_byte(b, 32775, 92) + buf_set_byte(b, 32776, 34) + buf_set_byte(b, 32777, 98) + buf_set_byte(b, 32778, 92) + buf_set_byte(b, 32779, 92) + buf_set_byte(b, 32780, 99) + buf_set_byte(b, 32781, 92) + buf_set_byte(b, 32782, 47) + buf_set_byte(b, 32783, 100) + buf_set_byte(b, 32784, 92) + buf_set_byte(b, 32785, 98) + buf_set_byte(b, 32786, 92) + buf_set_byte(b, 32787, 102) + buf_set_byte(b, 32788, 92) + buf_set_byte(b, 32789, 110) + buf_set_byte(b, 32790, 92) + buf_set_byte(b, 32791, 114) in
  let z1 = buf_set_byte(b, 32792, 92) + buf_set_byte(b, 32793, 116) + buf_set_byte(b, 32794, 92) + buf_set_byte(b, 32795, 117) + buf_set_byte(b, 32796, 48) + buf_set_byte(b, 32797, 48) + buf_set_byte(b, 32798, 52) + buf_set_byte(b, 32799, 49) + buf_set_byte(b, 32800, 34) + buf_set_byte(b, 32801, 125) in
  (z0 + z1) != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn tv_4(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 35) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_v4(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_v4(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let cnt = rd_i32_le(b2, 16392) in
   let root = rd_i32_le(b2, 16400) in
   st != 1 ? (let _ = e_nl(en_v4(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_v4(e_fail(b2))) in 0) :
    (let vst = rd_i32_le(b2, 20480) in
     let vcnt = rd_i32_le(b2, 20488) in
     (vst != 1 || vcnt > cnt) ? (let _ = e_nl(en_v4(e_fail(b2))) in 0) :
     (let z1 = wr64(b2, 8192, 256) + wr64(b2, 8200, 512) + wr64(b2, 8208, 256) + wr64(b2, 8216, root) in
      let b3 = z1 != 999999999 ? zero_w(b2, 8224, 256) : b2 in
      let b4 = iterate(copy_tape_ser_step, 512, b3) in
      let b5 = zero_w(b4, 11296, 256) in
      let b6 = ws2_v4(b5) in
      let rc3 = run_elf_to(b6, 3072, 4128, 24576) in
      (rc3 != 0 || sg(b6, 48) < 16) ? (let _ = e_nl(en_v4(e_fail(b6))) in 0) :
      (let ost = rd_i32_le(b6, 24576) in
       let obytes = rd_i32_le(b6, 24580) in
       (ost != 1 || obytes != 34) ? (let _ = e_nl(en_v4(e_fail(b6))) in 0) :
       (let b7 = we_v4(b6) in
        let b8 = ss(b7, 144, 1) in
        let b9 = ss(b8, 160, 24592) in
        let b10 = iterate(cmp_out_step, 34, b9) in
        sg(b10, 144) != 1 ? (let _ = e_nl(en_v4(e_fail(b10))) in 0) :
        (let b11 = o_nl(out_i64_fd(o_vnodes(out_i64_fd(o_nodes(on_v4(o_pass_pfx(b10))), 1, cnt)), 1, vcnt)) in
         b11 != 999999999 ? 1 : 1)))))));

effect(mmap, write)
fn on_v5(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 110) in
  let b2 = out_ch_fd(b1, 1, 101) in
  let b3 = out_ch_fd(b2, 1, 115) in
  let b4 = out_ch_fd(b3, 1, 116) in
  let b5 = out_ch_fd(b4, 1, 101) in
  let b6 = out_ch_fd(b5, 1, 100) in
  let b7 = out_ch_fd(b6, 1, 95) in
  let b8 = out_ch_fd(b7, 1, 111) in
  let b9 = out_ch_fd(b8, 1, 98) in
  let b10 = out_ch_fd(b9, 1, 106) in
  let b11 = out_ch_fd(b10, 1, 95) in
  let b12 = out_ch_fd(b11, 1, 97) in
  let b13 = out_ch_fd(b12, 1, 114) in
  out_ch_fd(b13, 1, 114);
effect(mmap, write)
fn en_v5(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 110) in
  let b2 = out_ch_fd(b1, 2, 101) in
  let b3 = out_ch_fd(b2, 2, 115) in
  let b4 = out_ch_fd(b3, 2, 116) in
  let b5 = out_ch_fd(b4, 2, 101) in
  let b6 = out_ch_fd(b5, 2, 100) in
  let b7 = out_ch_fd(b6, 2, 95) in
  let b8 = out_ch_fd(b7, 2, 111) in
  let b9 = out_ch_fd(b8, 2, 98) in
  let b10 = out_ch_fd(b9, 2, 106) in
  let b11 = out_ch_fd(b10, 2, 95) in
  let b12 = out_ch_fd(b11, 2, 97) in
  let b13 = out_ch_fd(b12, 2, 114) in
  out_ch_fd(b13, 2, 114);
effect(mmap)
fn ws_v5(b:int) -> int =
  let z0 = wr32(b, 10264, 123) + wr32(b, 10268, 10) + wr32(b, 10272, 32) + wr32(b, 10276, 32) + wr32(b, 10280, 34) + wr32(b, 10284, 97) + wr32(b, 10288, 103) + wr32(b, 10292, 101) + wr32(b, 10296, 110) + wr32(b, 10300, 116) + wr32(b, 10304, 34) + wr32(b, 10308, 58) + wr32(b, 10312, 32) + wr32(b, 10316, 34) + wr32(b, 10320, 103) + wr32(b, 10324, 115) + wr32(b, 10328, 34) + wr32(b, 10332, 44) + wr32(b, 10336, 10) + wr32(b, 10340, 32) + wr32(b, 10344, 32) + wr32(b, 10348, 34) + wr32(b, 10352, 110) + wr32(b, 10356, 117) in
  let z1 = wr32(b, 10360, 109) + wr32(b, 10364, 115) + wr32(b, 10368, 34) + wr32(b, 10372, 58) + wr32(b, 10376, 32) + wr32(b, 10380, 91) + wr32(b, 10384, 49) + wr32(b, 10388, 44) + wr32(b, 10392, 32) + wr32(b, 10396, 50) + wr32(b, 10400, 44) + wr32(b, 10404, 32) + wr32(b, 10408, 51) + wr32(b, 10412, 93) + wr32(b, 10416, 44) + wr32(b, 10420, 10) + wr32(b, 10424, 32) + wr32(b, 10428, 32) + wr32(b, 10432, 34) + wr32(b, 10436, 111) + wr32(b, 10440, 107) + wr32(b, 10444, 34) + wr32(b, 10448, 58) + wr32(b, 10452, 32) in
  let z2 = wr32(b, 10456, 116) + wr32(b, 10460, 114) + wr32(b, 10464, 117) + wr32(b, 10468, 101) + wr32(b, 10472, 44) + wr32(b, 10476, 10) + wr32(b, 10480, 32) + wr32(b, 10484, 32) + wr32(b, 10488, 34) + wr32(b, 10492, 101) + wr32(b, 10496, 109) + wr32(b, 10500, 112) + wr32(b, 10504, 116) + wr32(b, 10508, 121) + wr32(b, 10512, 34) + wr32(b, 10516, 58) + wr32(b, 10520, 32) + wr32(b, 10524, 123) + wr32(b, 10528, 125) + wr32(b, 10532, 44) + wr32(b, 10536, 10) + wr32(b, 10540, 32) + wr32(b, 10544, 32) + wr32(b, 10548, 34) in
  let z3 = wr32(b, 10552, 100) + wr32(b, 10556, 117) + wr32(b, 10560, 112) + wr32(b, 10564, 34) + wr32(b, 10568, 58) + wr32(b, 10572, 32) + wr32(b, 10576, 49) + wr32(b, 10580, 44) + wr32(b, 10584, 10) + wr32(b, 10588, 32) + wr32(b, 10592, 32) + wr32(b, 10596, 34) + wr32(b, 10600, 100) + wr32(b, 10604, 117) + wr32(b, 10608, 112) + wr32(b, 10612, 34) + wr32(b, 10616, 58) + wr32(b, 10620, 32) + wr32(b, 10624, 50) + wr32(b, 10628, 10) + wr32(b, 10632, 125) in
  (z0 + z1 + z2 + z3) != 999999999 ? b : b;
effect(mmap)
fn ws2_v5(b:int) -> int =
  let z0 = wr32(b, 11296, 123) + wr32(b, 11300, 10) + wr32(b, 11304, 32) + wr32(b, 11308, 32) + wr32(b, 11312, 34) + wr32(b, 11316, 97) + wr32(b, 11320, 103) + wr32(b, 11324, 101) + wr32(b, 11328, 110) + wr32(b, 11332, 116) + wr32(b, 11336, 34) + wr32(b, 11340, 58) + wr32(b, 11344, 32) + wr32(b, 11348, 34) + wr32(b, 11352, 103) + wr32(b, 11356, 115) + wr32(b, 11360, 34) + wr32(b, 11364, 44) + wr32(b, 11368, 10) + wr32(b, 11372, 32) + wr32(b, 11376, 32) + wr32(b, 11380, 34) + wr32(b, 11384, 110) + wr32(b, 11388, 117) in
  let z1 = wr32(b, 11392, 109) + wr32(b, 11396, 115) + wr32(b, 11400, 34) + wr32(b, 11404, 58) + wr32(b, 11408, 32) + wr32(b, 11412, 91) + wr32(b, 11416, 49) + wr32(b, 11420, 44) + wr32(b, 11424, 32) + wr32(b, 11428, 50) + wr32(b, 11432, 44) + wr32(b, 11436, 32) + wr32(b, 11440, 51) + wr32(b, 11444, 93) + wr32(b, 11448, 44) + wr32(b, 11452, 10) + wr32(b, 11456, 32) + wr32(b, 11460, 32) + wr32(b, 11464, 34) + wr32(b, 11468, 111) + wr32(b, 11472, 107) + wr32(b, 11476, 34) + wr32(b, 11480, 58) + wr32(b, 11484, 32) in
  let z2 = wr32(b, 11488, 116) + wr32(b, 11492, 114) + wr32(b, 11496, 117) + wr32(b, 11500, 101) + wr32(b, 11504, 44) + wr32(b, 11508, 10) + wr32(b, 11512, 32) + wr32(b, 11516, 32) + wr32(b, 11520, 34) + wr32(b, 11524, 101) + wr32(b, 11528, 109) + wr32(b, 11532, 112) + wr32(b, 11536, 116) + wr32(b, 11540, 121) + wr32(b, 11544, 34) + wr32(b, 11548, 58) + wr32(b, 11552, 32) + wr32(b, 11556, 123) + wr32(b, 11560, 125) + wr32(b, 11564, 44) + wr32(b, 11568, 10) + wr32(b, 11572, 32) + wr32(b, 11576, 32) + wr32(b, 11580, 34) in
  let z3 = wr32(b, 11584, 100) + wr32(b, 11588, 117) + wr32(b, 11592, 112) + wr32(b, 11596, 34) + wr32(b, 11600, 58) + wr32(b, 11604, 32) + wr32(b, 11608, 49) + wr32(b, 11612, 44) + wr32(b, 11616, 10) + wr32(b, 11620, 32) + wr32(b, 11624, 32) + wr32(b, 11628, 34) + wr32(b, 11632, 100) + wr32(b, 11636, 117) + wr32(b, 11640, 112) + wr32(b, 11644, 34) + wr32(b, 11648, 58) + wr32(b, 11652, 32) + wr32(b, 11656, 50) + wr32(b, 11660, 10) + wr32(b, 11664, 125) in
  (z0 + z1 + z2 + z3) != 999999999 ? b : b;
effect(mmap)
fn we_v5(b:int) -> int =
  let z0 = buf_set_byte(b, 32768, 123) + buf_set_byte(b, 32769, 34) + buf_set_byte(b, 32770, 97) + buf_set_byte(b, 32771, 103) + buf_set_byte(b, 32772, 101) + buf_set_byte(b, 32773, 110) + buf_set_byte(b, 32774, 116) + buf_set_byte(b, 32775, 34) + buf_set_byte(b, 32776, 58) + buf_set_byte(b, 32777, 34) + buf_set_byte(b, 32778, 103) + buf_set_byte(b, 32779, 115) + buf_set_byte(b, 32780, 34) + buf_set_byte(b, 32781, 44) + buf_set_byte(b, 32782, 34) + buf_set_byte(b, 32783, 110) + buf_set_byte(b, 32784, 117) + buf_set_byte(b, 32785, 109) + buf_set_byte(b, 32786, 115) + buf_set_byte(b, 32787, 34) + buf_set_byte(b, 32788, 58) + buf_set_byte(b, 32789, 91) + buf_set_byte(b, 32790, 49) + buf_set_byte(b, 32791, 44) in
  let z1 = buf_set_byte(b, 32792, 50) + buf_set_byte(b, 32793, 44) + buf_set_byte(b, 32794, 51) + buf_set_byte(b, 32795, 93) + buf_set_byte(b, 32796, 44) + buf_set_byte(b, 32797, 34) + buf_set_byte(b, 32798, 111) + buf_set_byte(b, 32799, 107) + buf_set_byte(b, 32800, 34) + buf_set_byte(b, 32801, 58) + buf_set_byte(b, 32802, 116) + buf_set_byte(b, 32803, 114) + buf_set_byte(b, 32804, 117) + buf_set_byte(b, 32805, 101) + buf_set_byte(b, 32806, 44) + buf_set_byte(b, 32807, 34) + buf_set_byte(b, 32808, 101) + buf_set_byte(b, 32809, 109) + buf_set_byte(b, 32810, 112) + buf_set_byte(b, 32811, 116) + buf_set_byte(b, 32812, 121) + buf_set_byte(b, 32813, 34) + buf_set_byte(b, 32814, 58) + buf_set_byte(b, 32815, 123) in
  let z2 = buf_set_byte(b, 32816, 125) + buf_set_byte(b, 32817, 44) + buf_set_byte(b, 32818, 34) + buf_set_byte(b, 32819, 100) + buf_set_byte(b, 32820, 117) + buf_set_byte(b, 32821, 112) + buf_set_byte(b, 32822, 34) + buf_set_byte(b, 32823, 58) + buf_set_byte(b, 32824, 49) + buf_set_byte(b, 32825, 44) + buf_set_byte(b, 32826, 34) + buf_set_byte(b, 32827, 100) + buf_set_byte(b, 32828, 117) + buf_set_byte(b, 32829, 112) + buf_set_byte(b, 32830, 34) + buf_set_byte(b, 32831, 58) + buf_set_byte(b, 32832, 50) + buf_set_byte(b, 32833, 125) in
  (z0 + z1 + z2) != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn tv_5(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 93) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_v5(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_v5(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let cnt = rd_i32_le(b2, 16392) in
   let root = rd_i32_le(b2, 16400) in
   st != 1 ? (let _ = e_nl(en_v5(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_v5(e_fail(b2))) in 0) :
    (let vst = rd_i32_le(b2, 20480) in
     let vcnt = rd_i32_le(b2, 20488) in
     (vst != 1 || vcnt > cnt) ? (let _ = e_nl(en_v5(e_fail(b2))) in 0) :
     (let z1 = wr64(b2, 8192, 256) + wr64(b2, 8200, 512) + wr64(b2, 8208, 256) + wr64(b2, 8216, root) in
      let b3 = z1 != 999999999 ? zero_w(b2, 8224, 256) : b2 in
      let b4 = iterate(copy_tape_ser_step, 512, b3) in
      let b5 = zero_w(b4, 11296, 256) in
      let b6 = ws2_v5(b5) in
      let rc3 = run_elf_to(b6, 3072, 4128, 24576) in
      (rc3 != 0 || sg(b6, 48) < 16) ? (let _ = e_nl(en_v5(e_fail(b6))) in 0) :
      (let ost = rd_i32_le(b6, 24576) in
       let obytes = rd_i32_le(b6, 24580) in
       (ost != 1 || obytes != 66) ? (let _ = e_nl(en_v5(e_fail(b6))) in 0) :
       (let b7 = we_v5(b6) in
        let b8 = ss(b7, 144, 1) in
        let b9 = ss(b8, 160, 24592) in
        let b10 = iterate(cmp_out_step, 66, b9) in
        sg(b10, 144) != 1 ? (let _ = e_nl(en_v5(e_fail(b10))) in 0) :
        (let b11 = o_nl(out_i64_fd(o_vnodes(out_i64_fd(o_nodes(on_v5(o_pass_pfx(b10))), 1, cnt)), 1, vcnt)) in
         b11 != 999999999 ? 1 : 1)))))));

effect(mmap, write)
fn on_i0(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 108) in
  let b2 = out_ch_fd(b1, 1, 101) in
  let b3 = out_ch_fd(b2, 1, 97) in
  let b4 = out_ch_fd(b3, 1, 100) in
  let b5 = out_ch_fd(b4, 1, 105) in
  let b6 = out_ch_fd(b5, 1, 110) in
  let b7 = out_ch_fd(b6, 1, 103) in
  let b8 = out_ch_fd(b7, 1, 95) in
  let b9 = out_ch_fd(b8, 1, 122) in
  let b10 = out_ch_fd(b9, 1, 101) in
  let b11 = out_ch_fd(b10, 1, 114) in
  out_ch_fd(b11, 1, 111);
effect(mmap, write)
fn en_i0(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 108) in
  let b2 = out_ch_fd(b1, 2, 101) in
  let b3 = out_ch_fd(b2, 2, 97) in
  let b4 = out_ch_fd(b3, 2, 100) in
  let b5 = out_ch_fd(b4, 2, 105) in
  let b6 = out_ch_fd(b5, 2, 110) in
  let b7 = out_ch_fd(b6, 2, 103) in
  let b8 = out_ch_fd(b7, 2, 95) in
  let b9 = out_ch_fd(b8, 2, 122) in
  let b10 = out_ch_fd(b9, 2, 101) in
  let b11 = out_ch_fd(b10, 2, 114) in
  out_ch_fd(b11, 2, 111);
effect(mmap)
fn ws_i0(b:int) -> int =
  let z = wr32(b, 10264, 91) + wr32(b, 10268, 48) + wr32(b, 10272, 49) + wr32(b, 10276, 93) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn ti_0(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 4) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_i0(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_i0(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let ec = rd_i32_le(b2, 16420) in
   let lno = rd_i32_le(b2, 16424) in
   let col = rd_i32_le(b2, 16428) in
   (st != 2 || ec != 4 || lno != 1 || col != 3) ? (let _ = e_nl(en_i0(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64 || rd_i32_le(b2, 20480) != 2 || rd_i32_le(b2, 20516) != 4) ?
      (let _ = e_nl(en_i0(e_fail(b2))) in 0) :
      (let b3 = o_nl(out_i64_fd(o_colon(out_i64_fd(o_loc(out_i64_fd(o_err(on_i0(o_pass_pfx(b2))), 1, ec)), 1, lno)), 1, col)) in
       b3 != 999999999 ? 1 : 1)));

effect(mmap, write)
fn on_i1(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 98) in
  let b2 = out_ch_fd(b1, 1, 97) in
  let b3 = out_ch_fd(b2, 1, 100) in
  let b4 = out_ch_fd(b3, 1, 95) in
  let b5 = out_ch_fd(b4, 1, 101) in
  let b6 = out_ch_fd(b5, 1, 115) in
  let b7 = out_ch_fd(b6, 1, 99) in
  let b8 = out_ch_fd(b7, 1, 97) in
  let b9 = out_ch_fd(b8, 1, 112) in
  out_ch_fd(b9, 1, 101);
effect(mmap, write)
fn en_i1(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 98) in
  let b2 = out_ch_fd(b1, 2, 97) in
  let b3 = out_ch_fd(b2, 2, 100) in
  let b4 = out_ch_fd(b3, 2, 95) in
  let b5 = out_ch_fd(b4, 2, 101) in
  let b6 = out_ch_fd(b5, 2, 115) in
  let b7 = out_ch_fd(b6, 2, 99) in
  let b8 = out_ch_fd(b7, 2, 97) in
  let b9 = out_ch_fd(b8, 2, 112) in
  out_ch_fd(b9, 2, 101);
effect(mmap)
fn ws_i1(b:int) -> int =
  let z = wr32(b, 10264, 34) + wr32(b, 10268, 97) + wr32(b, 10272, 92) + wr32(b, 10276, 113) + wr32(b, 10280, 34) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn ti_1(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 5) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_i1(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_i1(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let ec = rd_i32_le(b2, 16420) in
   let lno = rd_i32_le(b2, 16424) in
   let col = rd_i32_le(b2, 16428) in
   (st != 2 || ec != 3 || lno != 1 || col != 4) ? (let _ = e_nl(en_i1(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64 || rd_i32_le(b2, 20480) != 2 || rd_i32_le(b2, 20516) != 3) ?
      (let _ = e_nl(en_i1(e_fail(b2))) in 0) :
      (let b3 = o_nl(out_i64_fd(o_colon(out_i64_fd(o_loc(out_i64_fd(o_err(on_i1(o_pass_pfx(b2))), 1, ec)), 1, lno)), 1, col)) in
       b3 != 999999999 ? 1 : 1)));

effect(mmap, write)
fn on_i2(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 99) in
  let b2 = out_ch_fd(b1, 1, 116) in
  let b3 = out_ch_fd(b2, 1, 114) in
  let b4 = out_ch_fd(b3, 1, 108) in
  let b5 = out_ch_fd(b4, 1, 95) in
  let b6 = out_ch_fd(b5, 1, 105) in
  let b7 = out_ch_fd(b6, 1, 110) in
  let b8 = out_ch_fd(b7, 1, 95) in
  let b9 = out_ch_fd(b8, 1, 115) in
  let b10 = out_ch_fd(b9, 1, 116) in
  out_ch_fd(b10, 1, 114);
effect(mmap, write)
fn en_i2(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 99) in
  let b2 = out_ch_fd(b1, 2, 116) in
  let b3 = out_ch_fd(b2, 2, 114) in
  let b4 = out_ch_fd(b3, 2, 108) in
  let b5 = out_ch_fd(b4, 2, 95) in
  let b6 = out_ch_fd(b5, 2, 105) in
  let b7 = out_ch_fd(b6, 2, 110) in
  let b8 = out_ch_fd(b7, 2, 95) in
  let b9 = out_ch_fd(b8, 2, 115) in
  let b10 = out_ch_fd(b9, 2, 116) in
  out_ch_fd(b10, 2, 114);
effect(mmap)
fn ws_i2(b:int) -> int =
  let z = wr32(b, 10264, 34) + wr32(b, 10268, 97) + wr32(b, 10272, 10) + wr32(b, 10276, 98) + wr32(b, 10280, 34) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn ti_2(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 5) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_i2(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_i2(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let ec = rd_i32_le(b2, 16420) in
   let lno = rd_i32_le(b2, 16424) in
   let col = rd_i32_le(b2, 16428) in
   (st != 2 || ec != 2 || lno != 1 || col != 3) ? (let _ = e_nl(en_i2(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64 || rd_i32_le(b2, 20480) != 2 || rd_i32_le(b2, 20516) != 2) ?
      (let _ = e_nl(en_i2(e_fail(b2))) in 0) :
      (let b3 = o_nl(out_i64_fd(o_colon(out_i64_fd(o_loc(out_i64_fd(o_err(on_i2(o_pass_pfx(b2))), 1, ec)), 1, lno)), 1, col)) in
       b3 != 999999999 ? 1 : 1)));

effect(mmap, write)
fn on_i3(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 98) in
  let b2 = out_ch_fd(b1, 1, 97) in
  let b3 = out_ch_fd(b2, 1, 100) in
  let b4 = out_ch_fd(b3, 1, 95) in
  let b5 = out_ch_fd(b4, 1, 108) in
  let b6 = out_ch_fd(b5, 1, 105) in
  let b7 = out_ch_fd(b6, 1, 116) in
  let b8 = out_ch_fd(b7, 1, 101) in
  let b9 = out_ch_fd(b8, 1, 114) in
  let b10 = out_ch_fd(b9, 1, 97) in
  out_ch_fd(b10, 1, 108);
effect(mmap, write)
fn en_i3(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 98) in
  let b2 = out_ch_fd(b1, 2, 97) in
  let b3 = out_ch_fd(b2, 2, 100) in
  let b4 = out_ch_fd(b3, 2, 95) in
  let b5 = out_ch_fd(b4, 2, 108) in
  let b6 = out_ch_fd(b5, 2, 105) in
  let b7 = out_ch_fd(b6, 2, 116) in
  let b8 = out_ch_fd(b7, 2, 101) in
  let b9 = out_ch_fd(b8, 2, 114) in
  let b10 = out_ch_fd(b9, 2, 97) in
  out_ch_fd(b10, 2, 108);
effect(mmap)
fn ws_i3(b:int) -> int =
  let z = wr32(b, 10264, 116) + wr32(b, 10268, 114) + wr32(b, 10272, 117) + wr32(b, 10276, 88) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn ti_3(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 4) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_i3(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_i3(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let ec = rd_i32_le(b2, 16420) in
   let lno = rd_i32_le(b2, 16424) in
   let col = rd_i32_le(b2, 16428) in
   (st != 2 || ec != 5 || lno != 1 || col != 4) ? (let _ = e_nl(en_i3(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64 || rd_i32_le(b2, 20480) != 2 || rd_i32_le(b2, 20516) != 5) ?
      (let _ = e_nl(en_i3(e_fail(b2))) in 0) :
      (let b3 = o_nl(out_i64_fd(o_colon(out_i64_fd(o_loc(out_i64_fd(o_err(on_i3(o_pass_pfx(b2))), 1, ec)), 1, lno)), 1, col)) in
       b3 != 999999999 ? 1 : 1)));

effect(mmap, write)
fn on_i4(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 116) in
  let b2 = out_ch_fd(b1, 1, 114) in
  let b3 = out_ch_fd(b2, 1, 97) in
  let b4 = out_ch_fd(b3, 1, 105) in
  let b5 = out_ch_fd(b4, 1, 108) in
  let b6 = out_ch_fd(b5, 1, 105) in
  let b7 = out_ch_fd(b6, 1, 110) in
  let b8 = out_ch_fd(b7, 1, 103) in
  let b9 = out_ch_fd(b8, 1, 95) in
  let b10 = out_ch_fd(b9, 1, 103) in
  let b11 = out_ch_fd(b10, 1, 97) in
  let b12 = out_ch_fd(b11, 1, 114) in
  let b13 = out_ch_fd(b12, 1, 98) in
  let b14 = out_ch_fd(b13, 1, 97) in
  let b15 = out_ch_fd(b14, 1, 103) in
  out_ch_fd(b15, 1, 101);
effect(mmap, write)
fn en_i4(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 116) in
  let b2 = out_ch_fd(b1, 2, 114) in
  let b3 = out_ch_fd(b2, 2, 97) in
  let b4 = out_ch_fd(b3, 2, 105) in
  let b5 = out_ch_fd(b4, 2, 108) in
  let b6 = out_ch_fd(b5, 2, 105) in
  let b7 = out_ch_fd(b6, 2, 110) in
  let b8 = out_ch_fd(b7, 2, 103) in
  let b9 = out_ch_fd(b8, 2, 95) in
  let b10 = out_ch_fd(b9, 2, 103) in
  let b11 = out_ch_fd(b10, 2, 97) in
  let b12 = out_ch_fd(b11, 2, 114) in
  let b13 = out_ch_fd(b12, 2, 98) in
  let b14 = out_ch_fd(b13, 2, 97) in
  let b15 = out_ch_fd(b14, 2, 103) in
  out_ch_fd(b15, 2, 101);
effect(mmap)
fn ws_i4(b:int) -> int =
  let z = wr32(b, 10264, 49) + wr32(b, 10268, 50) + wr32(b, 10272, 51) + wr32(b, 10276, 32) + wr32(b, 10280, 97) + wr32(b, 10284, 98) + wr32(b, 10288, 99) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn ti_4(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 7) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_i4(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_i4(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let ec = rd_i32_le(b2, 16420) in
   let lno = rd_i32_le(b2, 16424) in
   let col = rd_i32_le(b2, 16428) in
   (st != 2 || ec != 8 || lno != 1 || col != 5) ? (let _ = e_nl(en_i4(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64 || rd_i32_le(b2, 20480) != 2 || rd_i32_le(b2, 20516) != 8) ?
      (let _ = e_nl(en_i4(e_fail(b2))) in 0) :
      (let b3 = o_nl(out_i64_fd(o_colon(out_i64_fd(o_loc(out_i64_fd(o_err(on_i4(o_pass_pfx(b2))), 1, ec)), 1, lno)), 1, col)) in
       b3 != 999999999 ? 1 : 1)));

effect(mmap, write)
fn on_i5(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 109) in
  let b2 = out_ch_fd(b1, 1, 117) in
  let b3 = out_ch_fd(b2, 1, 108) in
  let b4 = out_ch_fd(b3, 1, 116) in
  let b5 = out_ch_fd(b4, 1, 105) in
  let b6 = out_ch_fd(b5, 1, 108) in
  let b7 = out_ch_fd(b6, 1, 105) in
  let b8 = out_ch_fd(b7, 1, 110) in
  let b9 = out_ch_fd(b8, 1, 101) in
  let b10 = out_ch_fd(b9, 1, 95) in
  let b11 = out_ch_fd(b10, 1, 109) in
  let b12 = out_ch_fd(b11, 1, 105) in
  let b13 = out_ch_fd(b12, 1, 115) in
  let b14 = out_ch_fd(b13, 1, 115) in
  let b15 = out_ch_fd(b14, 1, 105) in
  let b16 = out_ch_fd(b15, 1, 110) in
  let b17 = out_ch_fd(b16, 1, 103) in
  let b18 = out_ch_fd(b17, 1, 95) in
  let b19 = out_ch_fd(b18, 1, 99) in
  let b20 = out_ch_fd(b19, 1, 111) in
  let b21 = out_ch_fd(b20, 1, 108) in
  let b22 = out_ch_fd(b21, 1, 111) in
  out_ch_fd(b22, 1, 110);
effect(mmap, write)
fn en_i5(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 109) in
  let b2 = out_ch_fd(b1, 2, 117) in
  let b3 = out_ch_fd(b2, 2, 108) in
  let b4 = out_ch_fd(b3, 2, 116) in
  let b5 = out_ch_fd(b4, 2, 105) in
  let b6 = out_ch_fd(b5, 2, 108) in
  let b7 = out_ch_fd(b6, 2, 105) in
  let b8 = out_ch_fd(b7, 2, 110) in
  let b9 = out_ch_fd(b8, 2, 101) in
  let b10 = out_ch_fd(b9, 2, 95) in
  let b11 = out_ch_fd(b10, 2, 109) in
  let b12 = out_ch_fd(b11, 2, 105) in
  let b13 = out_ch_fd(b12, 2, 115) in
  let b14 = out_ch_fd(b13, 2, 115) in
  let b15 = out_ch_fd(b14, 2, 105) in
  let b16 = out_ch_fd(b15, 2, 110) in
  let b17 = out_ch_fd(b16, 2, 103) in
  let b18 = out_ch_fd(b17, 2, 95) in
  let b19 = out_ch_fd(b18, 2, 99) in
  let b20 = out_ch_fd(b19, 2, 111) in
  let b21 = out_ch_fd(b20, 2, 108) in
  let b22 = out_ch_fd(b21, 2, 111) in
  out_ch_fd(b22, 2, 110);
effect(mmap)
fn ws_i5(b:int) -> int =
  let z = wr32(b, 10264, 123) + wr32(b, 10268, 10) + wr32(b, 10272, 32) + wr32(b, 10276, 32) + wr32(b, 10280, 34) + wr32(b, 10284, 97) + wr32(b, 10288, 34) + wr32(b, 10292, 10) + wr32(b, 10296, 32) + wr32(b, 10300, 32) + wr32(b, 10304, 49) + wr32(b, 10308, 10) + wr32(b, 10312, 125) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn ti_5(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 13) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_i5(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_i5(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let ec = rd_i32_le(b2, 16420) in
   let lno = rd_i32_le(b2, 16424) in
   let col = rd_i32_le(b2, 16428) in
   (st != 2 || ec != 6 || lno != 3 || col != 3) ? (let _ = e_nl(en_i5(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64 || rd_i32_le(b2, 20480) != 2 || rd_i32_le(b2, 20516) != 6) ?
      (let _ = e_nl(en_i5(e_fail(b2))) in 0) :
      (let b3 = o_nl(out_i64_fd(o_colon(out_i64_fd(o_loc(out_i64_fd(o_err(on_i5(o_pass_pfx(b2))), 1, ec)), 1, lno)), 1, col)) in
       b3 != 999999999 ? 1 : 1)));

effect(mmap, write)
fn on_i6(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 117) in
  let b2 = out_ch_fd(b1, 1, 110) in
  let b3 = out_ch_fd(b2, 1, 101) in
  let b4 = out_ch_fd(b3, 1, 120) in
  let b5 = out_ch_fd(b4, 1, 112) in
  let b6 = out_ch_fd(b5, 1, 101) in
  let b7 = out_ch_fd(b6, 1, 99) in
  let b8 = out_ch_fd(b7, 1, 116) in
  let b9 = out_ch_fd(b8, 1, 101) in
  let b10 = out_ch_fd(b9, 1, 100) in
  let b11 = out_ch_fd(b10, 1, 95) in
  let b12 = out_ch_fd(b11, 1, 101) in
  let b13 = out_ch_fd(b12, 1, 111) in
  out_ch_fd(b13, 1, 102);
effect(mmap, write)
fn en_i6(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 117) in
  let b2 = out_ch_fd(b1, 2, 110) in
  let b3 = out_ch_fd(b2, 2, 101) in
  let b4 = out_ch_fd(b3, 2, 120) in
  let b5 = out_ch_fd(b4, 2, 112) in
  let b6 = out_ch_fd(b5, 2, 101) in
  let b7 = out_ch_fd(b6, 2, 99) in
  let b8 = out_ch_fd(b7, 2, 116) in
  let b9 = out_ch_fd(b8, 2, 101) in
  let b10 = out_ch_fd(b9, 2, 100) in
  let b11 = out_ch_fd(b10, 2, 95) in
  let b12 = out_ch_fd(b11, 2, 101) in
  let b13 = out_ch_fd(b12, 2, 111) in
  out_ch_fd(b13, 2, 102);
effect(mmap)
fn ws_i6(b:int) -> int =
  let z = wr32(b, 10264, 123) + wr32(b, 10268, 34) + wr32(b, 10272, 97) + wr32(b, 10276, 34) + wr32(b, 10280, 58) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn ti_6(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 5) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_i6(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_i6(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let ec = rd_i32_le(b2, 16420) in
   let lno = rd_i32_le(b2, 16424) in
   let col = rd_i32_le(b2, 16428) in
   (st != 2 || ec != 9 || lno != 1 || col != 6) ? (let _ = e_nl(en_i6(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64 || rd_i32_le(b2, 20480) != 2 || rd_i32_le(b2, 20516) != 9) ?
      (let _ = e_nl(en_i6(e_fail(b2))) in 0) :
      (let b3 = o_nl(out_i64_fd(o_colon(out_i64_fd(o_loc(out_i64_fd(o_err(on_i6(o_pass_pfx(b2))), 1, ec)), 1, lno)), 1, col)) in
       b3 != 999999999 ? 1 : 1)));

effect(mmap, write)
fn on_i7(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 109) in
  let b2 = out_ch_fd(b1, 1, 105) in
  let b3 = out_ch_fd(b2, 1, 115) in
  let b4 = out_ch_fd(b3, 1, 115) in
  let b5 = out_ch_fd(b4, 1, 105) in
  let b6 = out_ch_fd(b5, 1, 110) in
  let b7 = out_ch_fd(b6, 1, 103) in
  let b8 = out_ch_fd(b7, 1, 95) in
  let b9 = out_ch_fd(b8, 1, 99) in
  let b10 = out_ch_fd(b9, 1, 111) in
  let b11 = out_ch_fd(b10, 1, 109) in
  let b12 = out_ch_fd(b11, 1, 109) in
  out_ch_fd(b12, 1, 97);
effect(mmap, write)
fn en_i7(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 109) in
  let b2 = out_ch_fd(b1, 2, 105) in
  let b3 = out_ch_fd(b2, 2, 115) in
  let b4 = out_ch_fd(b3, 2, 115) in
  let b5 = out_ch_fd(b4, 2, 105) in
  let b6 = out_ch_fd(b5, 2, 110) in
  let b7 = out_ch_fd(b6, 2, 103) in
  let b8 = out_ch_fd(b7, 2, 95) in
  let b9 = out_ch_fd(b8, 2, 99) in
  let b10 = out_ch_fd(b9, 2, 111) in
  let b11 = out_ch_fd(b10, 2, 109) in
  let b12 = out_ch_fd(b11, 2, 109) in
  out_ch_fd(b12, 2, 97);
effect(mmap)
fn ws_i7(b:int) -> int =
  let z = wr32(b, 10264, 123) + wr32(b, 10268, 34) + wr32(b, 10272, 97) + wr32(b, 10276, 34) + wr32(b, 10280, 58) + wr32(b, 10284, 49) + wr32(b, 10288, 32) + wr32(b, 10292, 34) + wr32(b, 10296, 98) + wr32(b, 10300, 34) + wr32(b, 10304, 58) + wr32(b, 10308, 50) + wr32(b, 10312, 125) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn ti_7(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 13) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_i7(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_i7(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let ec = rd_i32_le(b2, 16420) in
   let lno = rd_i32_le(b2, 16424) in
   let col = rd_i32_le(b2, 16428) in
   (st != 2 || ec != 7 || lno != 1 || col != 8) ? (let _ = e_nl(en_i7(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64 || rd_i32_le(b2, 20480) != 2 || rd_i32_le(b2, 20516) != 7) ?
      (let _ = e_nl(en_i7(e_fail(b2))) in 0) :
      (let b3 = o_nl(out_i64_fd(o_colon(out_i64_fd(o_loc(out_i64_fd(o_err(on_i7(o_pass_pfx(b2))), 1, ec)), 1, lno)), 1, col)) in
       b3 != 999999999 ? 1 : 1)));

effect(mmap, write)
fn on_i8(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 101) in
  let b2 = out_ch_fd(b1, 1, 109) in
  let b3 = out_ch_fd(b2, 1, 112) in
  let b4 = out_ch_fd(b3, 1, 116) in
  let b5 = out_ch_fd(b4, 1, 121) in
  let b6 = out_ch_fd(b5, 1, 95) in
  let b7 = out_ch_fd(b6, 1, 105) in
  let b8 = out_ch_fd(b7, 1, 110) in
  let b9 = out_ch_fd(b8, 1, 112) in
  let b10 = out_ch_fd(b9, 1, 117) in
  out_ch_fd(b10, 1, 116);
effect(mmap, write)
fn en_i8(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 101) in
  let b2 = out_ch_fd(b1, 2, 109) in
  let b3 = out_ch_fd(b2, 2, 112) in
  let b4 = out_ch_fd(b3, 2, 116) in
  let b5 = out_ch_fd(b4, 2, 121) in
  let b6 = out_ch_fd(b5, 2, 95) in
  let b7 = out_ch_fd(b6, 2, 105) in
  let b8 = out_ch_fd(b7, 2, 110) in
  let b9 = out_ch_fd(b8, 2, 112) in
  let b10 = out_ch_fd(b9, 2, 117) in
  out_ch_fd(b10, 2, 116);
effect(mmap)
fn ws_i8(b:int) -> int = b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn ti_8(b:int) -> int =
  let z0 = wr64(b, 8192, 512) + wr64(b, 8200, 256) + wr64(b, 8208, 0) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 768) : b in
  let b2 = ws_i8(b1) in
  let rc1 = run_elf_to(b2, 1024, 3096, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64) ? (let _ = e_nl(en_i8(e_fail(b2))) in 0) :
  (let st = rd_i32_le(b2, 16384) in
   let ec = rd_i32_le(b2, 16420) in
   let lno = rd_i32_le(b2, 16424) in
   let col = rd_i32_le(b2, 16428) in
   (st != 2 || ec != 9 || lno != 1 || col != 1) ? (let _ = e_nl(en_i8(e_fail(b2))) in 0) :
   (let rc2 = run_elf_to(b2, 2048, 3096, 20480) in
    (rc2 != 0 || sg(b2, 48) < 64 || rd_i32_le(b2, 20480) != 2 || rd_i32_le(b2, 20516) != 9) ?
      (let _ = e_nl(en_i8(e_fail(b2))) in 0) :
      (let b3 = o_nl(out_i64_fd(o_colon(out_i64_fd(o_loc(out_i64_fd(o_err(on_i8(o_pass_pfx(b2))), 1, ec)), 1, lno)), 1, col)) in
       b3 != 999999999 ? 1 : 1)));

effect(mmap, write)
fn on_oom(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 97) in
  let b2 = out_ch_fd(b1, 1, 114) in
  let b3 = out_ch_fd(b2, 1, 101) in
  let b4 = out_ch_fd(b3, 1, 110) in
  let b5 = out_ch_fd(b4, 1, 97) in
  let b6 = out_ch_fd(b5, 1, 95) in
  let b7 = out_ch_fd(b6, 1, 111) in
  let b8 = out_ch_fd(b7, 1, 111) in
  out_ch_fd(b8, 1, 109);
effect(mmap, write)
fn en_oom(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 97) in
  let b2 = out_ch_fd(b1, 2, 114) in
  let b3 = out_ch_fd(b2, 2, 101) in
  let b4 = out_ch_fd(b3, 2, 110) in
  let b5 = out_ch_fd(b4, 2, 97) in
  let b6 = out_ch_fd(b5, 2, 95) in
  let b7 = out_ch_fd(b6, 2, 111) in
  let b8 = out_ch_fd(b7, 2, 111) in
  out_ch_fd(b8, 2, 109);
effect(mmap)
fn ws_oom(b:int) -> int =
  let z = wr32(b, 8296, 91) + wr32(b, 8300, 49) + wr32(b, 8304, 44) + wr32(b, 8308, 50) + wr32(b, 8312, 93) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn t_oom(b:int) -> int =
  let z0 = wr64(b, 8192, 20) + wr64(b, 8200, 256) + wr64(b, 8208, 5) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 276) : b in
  let b2 = ws_oom(b1) in
  let rc1 = run_elf_to(b2, 1024, 1128, 16384) in
  (rc1 != 0 || sg(b2, 48) < 64 || rd_i32_le(b2, 16384) != 3 || rd_i32_le(b2, 16420) != 10) ?
    (let _ = e_nl(en_oom(e_fail(b2))) in 0) :
    (let b3 = o_oom(on_oom(o_pass_pfx(b2))) in b3 != 999999999 ? 1 : 1);

effect(mmap, write)
fn on_esc(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 114) in
  let b2 = out_ch_fd(b1, 1, 97) in
  let b3 = out_ch_fd(b2, 1, 119) in
  let b4 = out_ch_fd(b3, 1, 95) in
  let b5 = out_ch_fd(b4, 1, 101) in
  let b6 = out_ch_fd(b5, 1, 115) in
  let b7 = out_ch_fd(b6, 1, 99) in
  let b8 = out_ch_fd(b7, 1, 97) in
  let b9 = out_ch_fd(b8, 1, 112) in
  out_ch_fd(b9, 1, 101);
effect(mmap, write)
fn en_esc(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 114) in
  let b2 = out_ch_fd(b1, 2, 97) in
  let b3 = out_ch_fd(b2, 2, 119) in
  let b4 = out_ch_fd(b3, 2, 95) in
  let b5 = out_ch_fd(b4, 2, 101) in
  let b6 = out_ch_fd(b5, 2, 115) in
  let b7 = out_ch_fd(b6, 2, 99) in
  let b8 = out_ch_fd(b7, 2, 97) in
  let b9 = out_ch_fd(b8, 2, 112) in
  out_ch_fd(b9, 2, 101);
effect(mmap)
fn ws_esc(b:int) -> int =
  let z = wr32(b, 9240, 97) + wr32(b, 9244, 34) + wr32(b, 9248, 98) + wr32(b, 9252, 92) + wr32(b, 9256, 99) + wr32(b, 9260, 10) + wr32(b, 9264, 9) + wr32(b, 9268, 13) + wr32(b, 9272, 1) in
  z != 999999999 ? b : b;
effect(mmap)
fn we_esc(b:int) -> int =
  let z0 = buf_set_byte(b, 32768, 34) + buf_set_byte(b, 32769, 97) + buf_set_byte(b, 32770, 92) + buf_set_byte(b, 32771, 34) + buf_set_byte(b, 32772, 98) + buf_set_byte(b, 32773, 92) + buf_set_byte(b, 32774, 92) + buf_set_byte(b, 32775, 99) + buf_set_byte(b, 32776, 92) + buf_set_byte(b, 32777, 110) + buf_set_byte(b, 32778, 92) + buf_set_byte(b, 32779, 116) + buf_set_byte(b, 32780, 92) + buf_set_byte(b, 32781, 114) + buf_set_byte(b, 32782, 92) + buf_set_byte(b, 32783, 117) + buf_set_byte(b, 32784, 48) + buf_set_byte(b, 32785, 48) + buf_set_byte(b, 32786, 48) + buf_set_byte(b, 32787, 49) + buf_set_byte(b, 32788, 34) in
  (z0) != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn t_esc(b:int) -> int =
  let z0 = wr64(b, 8192, 256) + wr64(b, 8200, 128) + wr64(b, 8208, 9) in
  let b1 = z0 != 999999999 ? zero_w(b, 8216, 384) : b in
  let b2 = ws_esc(b1) in
  let rc1 = run_elf_to(b2, 4096, 1560, 24576) in
  (rc1 != 0 || sg(b2, 48) < 8 || rd_i32_le(b2, 24576) != 1 || rd_i32_le(b2, 24580) != 21) ?
    (let _ = e_nl(en_esc(e_fail(b2))) in 0) :
    (let b3 = we_esc(b2) in
     let b4 = ss(b3, 144, 1) in
     let b5 = ss(b4, 160, 24584) in
     let b6 = iterate(cmp_out_step, 21, b5) in
     sg(b6, 144) != 1 ? (let _ = e_nl(en_esc(e_fail(b6))) in 0) :
     (let b7 = o_nl(on_esc(o_pass_pfx(b6))) in b7 != 999999999 ? 1 : 1));


effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn main() -> int =
  let b = sys_mmap_rw(65536) in
  cli_argc() != 5 ? (let _ = e_usage(b) in 2) :
  (let b1 = copy_arg(b, 1, 1024) in
   let b2 = copy_arg(b1, 2, 2048) in
   let b3 = copy_arg(b2, 3, 3072) in
   let b4 = copy_arg(b3, 4, 4096) in
   let r0 = tv_0(b4) in
   let r1 = tv_1(b4) in
   let r2 = tv_2(b4) in
   let r3 = tv_3(b4) in
   let r4 = tv_4(b4) in
   let r5 = tv_5(b4) in
   let r6 = ti_0(b4) in
   let r7 = ti_1(b4) in
   let r8 = ti_2(b4) in
   let r9 = ti_3(b4) in
   let r10 = ti_4(b4) in
   let r11 = ti_5(b4) in
   let r12 = ti_6(b4) in
   let r13 = ti_7(b4) in
   let r14 = ti_8(b4) in
   let r15 = t_oom(b4) in
   let r16 = t_esc(b4) in
   let pass = r0 + r1 + r2 + r3 + r4 + r5 + r6 + r7 + r8 + r9 + r10 + r11 + r12 + r13 + r14 + r15 + r16 in
   let fail = 17 - pass in
   let b5 = o_nl(out_i64_fd(o_fail(out_i64_fd(o_hdr(b4), 1, pass)), 1, fail)) in
   b5 != 999999999 ? (fail == 0 ? 0 : 1) : 1);

