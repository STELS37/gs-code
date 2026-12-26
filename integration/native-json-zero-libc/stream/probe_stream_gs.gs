// Pure-GS zero-libc probe_stream_gs.gs
// Replaces integration/native-json-zero-libc/stream/probe_stream_gs.c
// Buffer layout inside b (65536 bytes):
//   0..255: scalars (8-byte aligned)
//     0: pass, 8: fail, 16: ip0, 24: ip1, 32: op0, 40: op1, 48: got_len, 56: io_done
//     64: wr_off, 72: req_len, 80: case_ok, 88: aidx, 96: dst, 104: done, 112: i, 120: wstatus
//     128: cur_fd, 136: cur_src
//   512..527: pipe pairs (ip at 512, op at 520)
//   544..575: argv[2] + envp[1]
//   576..583: wait4 status
//   1024..2047: exe path 1 (parse)
//   2048..3071: exe path 2 (dups)
//   4096..7191: g_in (24 + (512+256)*4 = 3096 bytes)
//   8192..16383: g_out (8192 bytes)
//   16384..18431: g_tape (2048 bytes)
//   20480..20511: u64/i32 temp / out_ch byte buf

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
effect(mmap)
fn wr_i32_le(b:int, off:int, v:int) -> int = wr32(b, off, v & 4294967295);

effect(mmap)
fn rd_i32_le(b:int, off:int) -> int =
  let u = rd32(b, off) & 4294967295 in
  u >= 2147483648 ? (u - 4294967296) : u;

effect(mmap, write)
fn out_ch_fd(b:int, fd:int, ch:int) -> int =
  let z = buf_set_byte(b, 20480, ch) in
  let w = z >= 0 ? sys_write(fd, b + 20480, 1) : 0 in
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
fn zero_tape_step(b:int, i:int) -> int =
  let z = wr32(b, 4120 + i * 4, 0) in z != 999999999 ? b : b;
effect(mmap)
fn copy_tape_to_in_step(b:int, i:int) -> int =
  let z = wr32(b, 4120 + i * 4, rd32(b, 16384 + i * 4)) in z != 999999999 ? b : b;
effect(mmap)
fn copy_out_to_tape_step(b:int, i:int) -> int =
  let z = wr32(b, 16384 + i * 4, rd32(b, 8192 + i * 4)) in z != 999999999 ? b : b;
effect(mmap)
fn zero_input_step(b:int, i:int) -> int =
  let z = wr32(b, 6168 + i * 4, 0) in z != 999999999 ? b : b;

effect(mmap, write)
fn wr_all_step(b:int, _i:int) -> int =
  sg(b, 56) != 0 ? b :
  (let off = sg(b, 64) in
   let tot = sg(b, 72) in
   off >= tot ? ss(b, 56, 1) :
   (let w = sys_write(sg(b, 128), b + 4096 + off, tot - off) in
    w == (0 - 4) ? b :
    w <= 0 ? ss(b, 56, 1) :
    ss(b, 64, off + w)));

effect(mmap, read)
fn rd_all_step(b:int, _i:int) -> int =
  sg(b, 56) != 0 ? b :
  (let got = sg(b, 48) in
   got >= 8192 ? ss(b, 56, 1) :
   (let r = sys_read(sg(b, 128), b + 8192 + got, 8192 - got) in
    r == (0 - 4) ? b :
    r <= 0 ? ss(b, 56, 1) :
    ss(b, 48, got + r)));

effect(mmap)
fn write_tmp_paths(b:int) -> int =
  let z1 = buf_set_byte(b, 22000, 47) + buf_set_byte(b, 22001, 116) + buf_set_byte(b, 22002, 109) + buf_set_byte(b, 22003, 112) + buf_set_byte(b, 22004, 47) + buf_set_byte(b, 22005, 46) + buf_set_byte(b, 22006, 103) + buf_set_byte(b, 22007, 115) + buf_set_byte(b, 22008, 95) + buf_set_byte(b, 22009, 112) + buf_set_byte(b, 22010, 95) + buf_set_byte(b, 22011, 105) + buf_set_byte(b, 22012, 110) + buf_set_byte(b, 22013, 0) in
  let z2 = buf_set_byte(b, 22032, 47) + buf_set_byte(b, 22033, 116) + buf_set_byte(b, 22034, 109) + buf_set_byte(b, 22035, 112) + buf_set_byte(b, 22036, 47) + buf_set_byte(b, 22037, 46) + buf_set_byte(b, 22038, 103) + buf_set_byte(b, 22039, 115) + buf_set_byte(b, 22040, 95) + buf_set_byte(b, 22041, 112) + buf_set_byte(b, 22042, 95) + buf_set_byte(b, 22043, 111) + buf_set_byte(b, 22044, 117) + buf_set_byte(b, 22045, 116) + buf_set_byte(b, 22046, 0) in
  (z1 + z2) != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4, exit)
fn run_elf(b:int, exe_off:int, in_len:int) -> int =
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
     let b7 = ss(b6, 48, 0) in
     let b8 = ss(b7, 56, 0) in
     let b9 = iterate(rd_all_step, 32, b8) in
     let c4 = b9 != 999999999 ? sys_close(rfd) : 0 in
     (c4 >= (0 - 1000) && wr == pid && (st & 127) == 0) ? ((st >> 8) & 255) : (0 - 1))));

effect(mmap, write)
fn e_usage(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 69) in
  let b2 = out_ch_fd(b1, 2, 82) in
  let b3 = out_ch_fd(b2, 2, 82) in
  let b4 = out_ch_fd(b3, 2, 58) in
  let b5 = out_ch_fd(b4, 2, 117) in
  let b6 = out_ch_fd(b5, 2, 115) in
  let b7 = out_ch_fd(b6, 2, 97) in
  let b8 = out_ch_fd(b7, 2, 103) in
  let b9 = out_ch_fd(b8, 2, 101) in
  out_ch_fd(b9, 2, 10);
effect(mmap, write)
fn e_parse(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 70) in
  let b2 = out_ch_fd(b1, 2, 65) in
  let b3 = out_ch_fd(b2, 2, 73) in
  let b4 = out_ch_fd(b3, 2, 76) in
  let b5 = out_ch_fd(b4, 2, 32) in
  let b6 = out_ch_fd(b5, 2, 112) in
  let b7 = out_ch_fd(b6, 2, 97) in
  let b8 = out_ch_fd(b7, 2, 114) in
  let b9 = out_ch_fd(b8, 2, 115) in
  let b10 = out_ch_fd(b9, 2, 101) in
  let b11 = out_ch_fd(b10, 2, 95) in
  let b12 = out_ch_fd(b11, 2, 101) in
  let b13 = out_ch_fd(b12, 2, 120) in
  let b14 = out_ch_fd(b13, 2, 101) in
  let b15 = out_ch_fd(b14, 2, 99) in
  out_ch_fd(b15, 2, 32);
effect(mmap, write)
fn e_ebad(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 70) in
  let b2 = out_ch_fd(b1, 2, 65) in
  let b3 = out_ch_fd(b2, 2, 73) in
  let b4 = out_ch_fd(b3, 2, 76) in
  let b5 = out_ch_fd(b4, 2, 32) in
  let b6 = out_ch_fd(b5, 2, 101) in
  let b7 = out_ch_fd(b6, 2, 120) in
  let b8 = out_ch_fd(b7, 2, 112) in
  let b9 = out_ch_fd(b8, 2, 95) in
  let b10 = out_ch_fd(b9, 2, 98) in
  let b11 = out_ch_fd(b10, 2, 97) in
  let b12 = out_ch_fd(b11, 2, 100) in
  let b13 = out_ch_fd(b12, 2, 95) in
  let b14 = out_ch_fd(b13, 2, 103) in
  let b15 = out_ch_fd(b14, 2, 111) in
  let b16 = out_ch_fd(b15, 2, 116) in
  let b17 = out_ch_fd(b16, 2, 95) in
  let b18 = out_ch_fd(b17, 2, 111) in
  let b19 = out_ch_fd(b18, 2, 107) in
  out_ch_fd(b19, 2, 32);
effect(mmap, write)
fn e_eok(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 70) in
  let b2 = out_ch_fd(b1, 2, 65) in
  let b3 = out_ch_fd(b2, 2, 73) in
  let b4 = out_ch_fd(b3, 2, 76) in
  let b5 = out_ch_fd(b4, 2, 32) in
  let b6 = out_ch_fd(b5, 2, 101) in
  let b7 = out_ch_fd(b6, 2, 120) in
  let b8 = out_ch_fd(b7, 2, 112) in
  let b9 = out_ch_fd(b8, 2, 95) in
  let b10 = out_ch_fd(b9, 2, 111) in
  let b11 = out_ch_fd(b10, 2, 107) in
  let b12 = out_ch_fd(b11, 2, 95) in
  let b13 = out_ch_fd(b12, 2, 103) in
  let b14 = out_ch_fd(b13, 2, 111) in
  let b15 = out_ch_fd(b14, 2, 116) in
  let b16 = out_ch_fd(b15, 2, 95) in
  let b17 = out_ch_fd(b16, 2, 98) in
  let b18 = out_ch_fd(b17, 2, 97) in
  let b19 = out_ch_fd(b18, 2, 100) in
  out_ch_fd(b19, 2, 32);
effect(mmap, write)
fn e_dups(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 70) in
  let b2 = out_ch_fd(b1, 2, 65) in
  let b3 = out_ch_fd(b2, 2, 73) in
  let b4 = out_ch_fd(b3, 2, 76) in
  let b5 = out_ch_fd(b4, 2, 32) in
  let b6 = out_ch_fd(b5, 2, 100) in
  let b7 = out_ch_fd(b6, 2, 117) in
  let b8 = out_ch_fd(b7, 2, 112) in
  let b9 = out_ch_fd(b8, 2, 115) in
  let b10 = out_ch_fd(b9, 2, 95) in
  let b11 = out_ch_fd(b10, 2, 101) in
  let b12 = out_ch_fd(b11, 2, 120) in
  let b13 = out_ch_fd(b12, 2, 101) in
  let b14 = out_ch_fd(b13, 2, 99) in
  out_ch_fd(b14, 2, 32);
effect(mmap, write)
fn e_dmis(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 70) in
  let b2 = out_ch_fd(b1, 2, 65) in
  let b3 = out_ch_fd(b2, 2, 73) in
  let b4 = out_ch_fd(b3, 2, 76) in
  let b5 = out_ch_fd(b4, 2, 32) in
  let b6 = out_ch_fd(b5, 2, 100) in
  let b7 = out_ch_fd(b6, 2, 117) in
  let b8 = out_ch_fd(b7, 2, 112) in
  let b9 = out_ch_fd(b8, 2, 95) in
  let b10 = out_ch_fd(b9, 2, 109) in
  let b11 = out_ch_fd(b10, 2, 105) in
  let b12 = out_ch_fd(b11, 2, 115) in
  let b13 = out_ch_fd(b12, 2, 109) in
  let b14 = out_ch_fd(b13, 2, 97) in
  let b15 = out_ch_fd(b14, 2, 116) in
  let b16 = out_ch_fd(b15, 2, 99) in
  let b17 = out_ch_fd(b16, 2, 104) in
  out_ch_fd(b17, 2, 32);
effect(mmap, write)
fn e_nl(b:int) -> int =
  out_ch_fd(b, 2, 10);
effect(mmap, write)
fn o_hdr(b:int) -> int =
  let b1 = out_ch_fd(b, 1, 74) in
  let b2 = out_ch_fd(b1, 1, 83) in
  let b3 = out_ch_fd(b2, 1, 79) in
  let b4 = out_ch_fd(b3, 1, 78) in
  let b5 = out_ch_fd(b4, 1, 95) in
  let b6 = out_ch_fd(b5, 1, 83) in
  let b7 = out_ch_fd(b6, 1, 84) in
  let b8 = out_ch_fd(b7, 1, 82) in
  let b9 = out_ch_fd(b8, 1, 69) in
  let b10 = out_ch_fd(b9, 1, 65) in
  let b11 = out_ch_fd(b10, 1, 77) in
  let b12 = out_ch_fd(b11, 1, 95) in
  let b13 = out_ch_fd(b12, 1, 71) in
  let b14 = out_ch_fd(b13, 1, 83) in
  let b15 = out_ch_fd(b14, 1, 95) in
  let b16 = out_ch_fd(b15, 1, 80) in
  let b17 = out_ch_fd(b16, 1, 82) in
  let b18 = out_ch_fd(b17, 1, 79) in
  let b19 = out_ch_fd(b18, 1, 66) in
  let b20 = out_ch_fd(b19, 1, 69) in
  let b21 = out_ch_fd(b20, 1, 32) in
  let b22 = out_ch_fd(b21, 1, 112) in
  let b23 = out_ch_fd(b22, 1, 97) in
  let b24 = out_ch_fd(b23, 1, 115) in
  let b25 = out_ch_fd(b24, 1, 115) in
  out_ch_fd(b25, 1, 61);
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
fn en_0(b:int) -> int =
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
fn wj_0(b:int) -> int =
  let z = wr32(b, 6168, 123) + wr32(b, 6172, 125) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn run_case_0(b:int) -> int =
  let z0 = wr64(b, 4096, 512) + wr64(b, 4104, 256) + wr64(b, 4112, 2) in
  let b1 = z0 != 999999999 ? iterate(zero_tape_step, 512, b) : b in
  let b2 = iterate(zero_input_step, 256, b1) in
  let b3 = wj_0(b2) in
  let rc1 = run_elf(b3, 1024, 3096) in
  (rc1 != 0 || sg(b3, 48) < 2048) ? (let _ = e_nl(en_0(e_parse(b3))) in 0) :
  (let st = rd_i32_le(b3, 8192) in
   let root = rd_i32_le(b3, 8208) in
   1 == 0 ?
     (st == 1 ? (let _ = e_nl(en_0(e_ebad(b3))) in 0) : 1) :
     (st != 1 ? (let _ = e_nl(en_0(e_eok(b3))) in 0) :
      (let b4 = iterate(copy_out_to_tape_step, 512, b3) in
       let b5 = iterate(copy_tape_to_in_step, 512, b4) in
       let b6 = iterate(zero_input_step, 256, b5) in
       let b7 = wj_0(b6) in
       let z1 = wr64(b7, 4096, 512) + wr64(b7, 4104, 256) + wr64(b7, 4112, root) in
       let rc2 = z1 != 999999999 ? run_elf(b7, 2048, 3096) : (0 - 1) in
       (rc2 != 0 || sg(b7, 48) < 8) ? (let _ = e_nl(en_0(e_dups(b7))) in 0) :
       (let dv = rd64(b7, 8192) in
        dv != 0 ? (let _ = e_nl(en_0(e_dmis(b7))) in 0) : 1))));

effect(mmap, write)
fn en_1(b:int) -> int =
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
fn wj_1(b:int) -> int =
  let z = wr32(b, 6168, 91) + wr32(b, 6172, 93) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn run_case_1(b:int) -> int =
  let z0 = wr64(b, 4096, 512) + wr64(b, 4104, 256) + wr64(b, 4112, 2) in
  let b1 = z0 != 999999999 ? iterate(zero_tape_step, 512, b) : b in
  let b2 = iterate(zero_input_step, 256, b1) in
  let b3 = wj_1(b2) in
  let rc1 = run_elf(b3, 1024, 3096) in
  (rc1 != 0 || sg(b3, 48) < 2048) ? (let _ = e_nl(en_1(e_parse(b3))) in 0) :
  (let st = rd_i32_le(b3, 8192) in
   let root = rd_i32_le(b3, 8208) in
   1 == 0 ?
     (st == 1 ? (let _ = e_nl(en_1(e_ebad(b3))) in 0) : 1) :
     (st != 1 ? (let _ = e_nl(en_1(e_eok(b3))) in 0) :
      (let b4 = iterate(copy_out_to_tape_step, 512, b3) in
       let b5 = iterate(copy_tape_to_in_step, 512, b4) in
       let b6 = iterate(zero_input_step, 256, b5) in
       let b7 = wj_1(b6) in
       let z1 = wr64(b7, 4096, 512) + wr64(b7, 4104, 256) + wr64(b7, 4112, root) in
       let rc2 = z1 != 999999999 ? run_elf(b7, 2048, 3096) : (0 - 1) in
       (rc2 != 0 || sg(b7, 48) < 8) ? (let _ = e_nl(en_1(e_dups(b7))) in 0) :
       (let dv = rd64(b7, 8192) in
        dv != 0 ? (let _ = e_nl(en_1(e_dmis(b7))) in 0) : 1))));

effect(mmap, write)
fn en_2(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 110) in
  let b2 = out_ch_fd(b1, 2, 101) in
  let b3 = out_ch_fd(b2, 2, 115) in
  let b4 = out_ch_fd(b3, 2, 116) in
  let b5 = out_ch_fd(b4, 2, 101) in
  let b6 = out_ch_fd(b5, 2, 100) in
  let b7 = out_ch_fd(b6, 2, 95) in
  let b8 = out_ch_fd(b7, 2, 119) in
  out_ch_fd(b8, 2, 115);
effect(mmap)
fn wj_2(b:int) -> int =
  let z = wr32(b, 6168, 32) + wr32(b, 6172, 123) + wr32(b, 6176, 32) + wr32(b, 6180, 34) + wr32(b, 6184, 97) + wr32(b, 6188, 34) + wr32(b, 6192, 32) + wr32(b, 6196, 58) + wr32(b, 6200, 32) + wr32(b, 6204, 49) + wr32(b, 6208, 32) + wr32(b, 6212, 44) + wr32(b, 6216, 32) + wr32(b, 6220, 34) + wr32(b, 6224, 98) + wr32(b, 6228, 34) + wr32(b, 6232, 32) + wr32(b, 6236, 58) + wr32(b, 6240, 32) + wr32(b, 6244, 91) + wr32(b, 6248, 116) + wr32(b, 6252, 114) + wr32(b, 6256, 117) + wr32(b, 6260, 101) + wr32(b, 6264, 44) + wr32(b, 6268, 102) + wr32(b, 6272, 97) + wr32(b, 6276, 108) + wr32(b, 6280, 115) + wr32(b, 6284, 101) + wr32(b, 6288, 44) + wr32(b, 6292, 110) + wr32(b, 6296, 117) + wr32(b, 6300, 108) + wr32(b, 6304, 108) + wr32(b, 6308, 93) + wr32(b, 6312, 32) + wr32(b, 6316, 125) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn run_case_2(b:int) -> int =
  let z0 = wr64(b, 4096, 512) + wr64(b, 4104, 256) + wr64(b, 4112, 38) in
  let b1 = z0 != 999999999 ? iterate(zero_tape_step, 512, b) : b in
  let b2 = iterate(zero_input_step, 256, b1) in
  let b3 = wj_2(b2) in
  let rc1 = run_elf(b3, 1024, 3096) in
  (rc1 != 0 || sg(b3, 48) < 2048) ? (let _ = e_nl(en_2(e_parse(b3))) in 0) :
  (let st = rd_i32_le(b3, 8192) in
   let root = rd_i32_le(b3, 8208) in
   1 == 0 ?
     (st == 1 ? (let _ = e_nl(en_2(e_ebad(b3))) in 0) : 1) :
     (st != 1 ? (let _ = e_nl(en_2(e_eok(b3))) in 0) :
      (let b4 = iterate(copy_out_to_tape_step, 512, b3) in
       let b5 = iterate(copy_tape_to_in_step, 512, b4) in
       let b6 = iterate(zero_input_step, 256, b5) in
       let b7 = wj_2(b6) in
       let z1 = wr64(b7, 4096, 512) + wr64(b7, 4104, 256) + wr64(b7, 4112, root) in
       let rc2 = z1 != 999999999 ? run_elf(b7, 2048, 3096) : (0 - 1) in
       (rc2 != 0 || sg(b7, 48) < 8) ? (let _ = e_nl(en_2(e_dups(b7))) in 0) :
       (let dv = rd64(b7, 8192) in
        dv != 0 ? (let _ = e_nl(en_2(e_dmis(b7))) in 0) : 1))));

effect(mmap, write)
fn en_3(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 109) in
  let b2 = out_ch_fd(b1, 2, 117) in
  let b3 = out_ch_fd(b2, 2, 108) in
  let b4 = out_ch_fd(b3, 2, 116) in
  let b5 = out_ch_fd(b4, 2, 105) in
  let b6 = out_ch_fd(b5, 2, 95) in
  let b7 = out_ch_fd(b6, 2, 107) in
  let b8 = out_ch_fd(b7, 2, 101) in
  let b9 = out_ch_fd(b8, 2, 121) in
  out_ch_fd(b9, 2, 115);
effect(mmap)
fn wj_3(b:int) -> int =
  let z = wr32(b, 6168, 123) + wr32(b, 6172, 34) + wr32(b, 6176, 107) + wr32(b, 6180, 49) + wr32(b, 6184, 34) + wr32(b, 6188, 58) + wr32(b, 6192, 49) + wr32(b, 6196, 44) + wr32(b, 6200, 34) + wr32(b, 6204, 107) + wr32(b, 6208, 50) + wr32(b, 6212, 34) + wr32(b, 6216, 58) + wr32(b, 6220, 50) + wr32(b, 6224, 44) + wr32(b, 6228, 34) + wr32(b, 6232, 107) + wr32(b, 6236, 51) + wr32(b, 6240, 34) + wr32(b, 6244, 58) + wr32(b, 6248, 91) + wr32(b, 6252, 49) + wr32(b, 6256, 44) + wr32(b, 6260, 50) + wr32(b, 6264, 44) + wr32(b, 6268, 51) + wr32(b, 6272, 93) + wr32(b, 6276, 125) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn run_case_3(b:int) -> int =
  let z0 = wr64(b, 4096, 512) + wr64(b, 4104, 256) + wr64(b, 4112, 28) in
  let b1 = z0 != 999999999 ? iterate(zero_tape_step, 512, b) : b in
  let b2 = iterate(zero_input_step, 256, b1) in
  let b3 = wj_3(b2) in
  let rc1 = run_elf(b3, 1024, 3096) in
  (rc1 != 0 || sg(b3, 48) < 2048) ? (let _ = e_nl(en_3(e_parse(b3))) in 0) :
  (let st = rd_i32_le(b3, 8192) in
   let root = rd_i32_le(b3, 8208) in
   1 == 0 ?
     (st == 1 ? (let _ = e_nl(en_3(e_ebad(b3))) in 0) : 1) :
     (st != 1 ? (let _ = e_nl(en_3(e_eok(b3))) in 0) :
      (let b4 = iterate(copy_out_to_tape_step, 512, b3) in
       let b5 = iterate(copy_tape_to_in_step, 512, b4) in
       let b6 = iterate(zero_input_step, 256, b5) in
       let b7 = wj_3(b6) in
       let z1 = wr64(b7, 4096, 512) + wr64(b7, 4104, 256) + wr64(b7, 4112, root) in
       let rc2 = z1 != 999999999 ? run_elf(b7, 2048, 3096) : (0 - 1) in
       (rc2 != 0 || sg(b7, 48) < 8) ? (let _ = e_nl(en_3(e_dups(b7))) in 0) :
       (let dv = rd64(b7, 8192) in
        dv != 0 ? (let _ = e_nl(en_3(e_dmis(b7))) in 0) : 1))));

effect(mmap, write)
fn en_4(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 100) in
  let b2 = out_ch_fd(b1, 2, 117) in
  let b3 = out_ch_fd(b2, 2, 112) in
  let b4 = out_ch_fd(b3, 2, 95) in
  let b5 = out_ch_fd(b4, 2, 107) in
  let b6 = out_ch_fd(b5, 2, 101) in
  let b7 = out_ch_fd(b6, 2, 121) in
  out_ch_fd(b7, 2, 115);
effect(mmap)
fn wj_4(b:int) -> int =
  let z = wr32(b, 6168, 123) + wr32(b, 6172, 34) + wr32(b, 6176, 97) + wr32(b, 6180, 34) + wr32(b, 6184, 58) + wr32(b, 6188, 49) + wr32(b, 6192, 44) + wr32(b, 6196, 34) + wr32(b, 6200, 97) + wr32(b, 6204, 34) + wr32(b, 6208, 58) + wr32(b, 6212, 50) + wr32(b, 6216, 125) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn run_case_4(b:int) -> int =
  let z0 = wr64(b, 4096, 512) + wr64(b, 4104, 256) + wr64(b, 4112, 13) in
  let b1 = z0 != 999999999 ? iterate(zero_tape_step, 512, b) : b in
  let b2 = iterate(zero_input_step, 256, b1) in
  let b3 = wj_4(b2) in
  let rc1 = run_elf(b3, 1024, 3096) in
  (rc1 != 0 || sg(b3, 48) < 2048) ? (let _ = e_nl(en_4(e_parse(b3))) in 0) :
  (let st = rd_i32_le(b3, 8192) in
   let root = rd_i32_le(b3, 8208) in
   1 == 0 ?
     (st == 1 ? (let _ = e_nl(en_4(e_ebad(b3))) in 0) : 1) :
     (st != 1 ? (let _ = e_nl(en_4(e_eok(b3))) in 0) :
      (let b4 = iterate(copy_out_to_tape_step, 512, b3) in
       let b5 = iterate(copy_tape_to_in_step, 512, b4) in
       let b6 = iterate(zero_input_step, 256, b5) in
       let b7 = wj_4(b6) in
       let z1 = wr64(b7, 4096, 512) + wr64(b7, 4104, 256) + wr64(b7, 4112, root) in
       let rc2 = z1 != 999999999 ? run_elf(b7, 2048, 3096) : (0 - 1) in
       (rc2 != 0 || sg(b7, 48) < 8) ? (let _ = e_nl(en_4(e_dups(b7))) in 0) :
       (let dv = rd64(b7, 8192) in
        dv != 1 ? (let _ = e_nl(en_4(e_dmis(b7))) in 0) : 1))));

effect(mmap, write)
fn en_5(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 100) in
  let b2 = out_ch_fd(b1, 2, 117) in
  let b3 = out_ch_fd(b2, 2, 112) in
  let b4 = out_ch_fd(b3, 2, 95) in
  let b5 = out_ch_fd(b4, 2, 107) in
  let b6 = out_ch_fd(b5, 2, 101) in
  let b7 = out_ch_fd(b6, 2, 121) in
  let b8 = out_ch_fd(b7, 2, 115) in
  let b9 = out_ch_fd(b8, 2, 95) in
  let b10 = out_ch_fd(b9, 2, 109) in
  let b11 = out_ch_fd(b10, 2, 105) in
  out_ch_fd(b11, 2, 100);
effect(mmap)
fn wj_5(b:int) -> int =
  let z = wr32(b, 6168, 123) + wr32(b, 6172, 34) + wr32(b, 6176, 97) + wr32(b, 6180, 34) + wr32(b, 6184, 58) + wr32(b, 6188, 49) + wr32(b, 6192, 44) + wr32(b, 6196, 34) + wr32(b, 6200, 98) + wr32(b, 6204, 34) + wr32(b, 6208, 58) + wr32(b, 6212, 50) + wr32(b, 6216, 44) + wr32(b, 6220, 34) + wr32(b, 6224, 97) + wr32(b, 6228, 34) + wr32(b, 6232, 58) + wr32(b, 6236, 51) + wr32(b, 6240, 125) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn run_case_5(b:int) -> int =
  let z0 = wr64(b, 4096, 512) + wr64(b, 4104, 256) + wr64(b, 4112, 19) in
  let b1 = z0 != 999999999 ? iterate(zero_tape_step, 512, b) : b in
  let b2 = iterate(zero_input_step, 256, b1) in
  let b3 = wj_5(b2) in
  let rc1 = run_elf(b3, 1024, 3096) in
  (rc1 != 0 || sg(b3, 48) < 2048) ? (let _ = e_nl(en_5(e_parse(b3))) in 0) :
  (let st = rd_i32_le(b3, 8192) in
   let root = rd_i32_le(b3, 8208) in
   1 == 0 ?
     (st == 1 ? (let _ = e_nl(en_5(e_ebad(b3))) in 0) : 1) :
     (st != 1 ? (let _ = e_nl(en_5(e_eok(b3))) in 0) :
      (let b4 = iterate(copy_out_to_tape_step, 512, b3) in
       let b5 = iterate(copy_tape_to_in_step, 512, b4) in
       let b6 = iterate(zero_input_step, 256, b5) in
       let b7 = wj_5(b6) in
       let z1 = wr64(b7, 4096, 512) + wr64(b7, 4104, 256) + wr64(b7, 4112, root) in
       let rc2 = z1 != 999999999 ? run_elf(b7, 2048, 3096) : (0 - 1) in
       (rc2 != 0 || sg(b7, 48) < 8) ? (let _ = e_nl(en_5(e_dups(b7))) in 0) :
       (let dv = rd64(b7, 8192) in
        dv != 1 ? (let _ = e_nl(en_5(e_dmis(b7))) in 0) : 1))));

effect(mmap, write)
fn en_6(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 98) in
  let b2 = out_ch_fd(b1, 2, 97) in
  let b3 = out_ch_fd(b2, 2, 100) in
  let b4 = out_ch_fd(b3, 2, 95) in
  let b5 = out_ch_fd(b4, 2, 101) in
  let b6 = out_ch_fd(b5, 2, 109) in
  let b7 = out_ch_fd(b6, 2, 112) in
  let b8 = out_ch_fd(b7, 2, 116) in
  out_ch_fd(b8, 2, 121);
effect(mmap)
fn wj_6(b:int) -> int = b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn run_case_6(b:int) -> int =
  let z0 = wr64(b, 4096, 512) + wr64(b, 4104, 256) + wr64(b, 4112, 0) in
  let b1 = z0 != 999999999 ? iterate(zero_tape_step, 512, b) : b in
  let b2 = iterate(zero_input_step, 256, b1) in
  let b3 = wj_6(b2) in
  let rc1 = run_elf(b3, 1024, 3096) in
  (rc1 != 0 || sg(b3, 48) < 2048) ? (let _ = e_nl(en_6(e_parse(b3))) in 0) :
  (let st = rd_i32_le(b3, 8192) in
   let root = rd_i32_le(b3, 8208) in
   0 == 0 ?
     (st == 1 ? (let _ = e_nl(en_6(e_ebad(b3))) in 0) : 1) :
     (st != 1 ? (let _ = e_nl(en_6(e_eok(b3))) in 0) :
      (let b4 = iterate(copy_out_to_tape_step, 512, b3) in
       let b5 = iterate(copy_tape_to_in_step, 512, b4) in
       let b6 = iterate(zero_input_step, 256, b5) in
       let b7 = wj_6(b6) in
       let z1 = wr64(b7, 4096, 512) + wr64(b7, 4104, 256) + wr64(b7, 4112, root) in
       let rc2 = z1 != 999999999 ? run_elf(b7, 2048, 3096) : (0 - 1) in
       (rc2 != 0 || sg(b7, 48) < 8) ? (let _ = e_nl(en_6(e_dups(b7))) in 0) :
       (let dv = rd64(b7, 8192) in
        dv != 0 ? (let _ = e_nl(en_6(e_dmis(b7))) in 0) : 1))));

effect(mmap, write)
fn en_7(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 98) in
  let b2 = out_ch_fd(b1, 2, 97) in
  let b3 = out_ch_fd(b2, 2, 100) in
  let b4 = out_ch_fd(b3, 2, 95) in
  let b5 = out_ch_fd(b4, 2, 116) in
  let b6 = out_ch_fd(b5, 2, 114) in
  let b7 = out_ch_fd(b6, 2, 117) in
  let b8 = out_ch_fd(b7, 2, 110) in
  out_ch_fd(b8, 2, 99);
effect(mmap)
fn wj_7(b:int) -> int =
  let z = wr32(b, 6168, 123) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn run_case_7(b:int) -> int =
  let z0 = wr64(b, 4096, 512) + wr64(b, 4104, 256) + wr64(b, 4112, 1) in
  let b1 = z0 != 999999999 ? iterate(zero_tape_step, 512, b) : b in
  let b2 = iterate(zero_input_step, 256, b1) in
  let b3 = wj_7(b2) in
  let rc1 = run_elf(b3, 1024, 3096) in
  (rc1 != 0 || sg(b3, 48) < 2048) ? (let _ = e_nl(en_7(e_parse(b3))) in 0) :
  (let st = rd_i32_le(b3, 8192) in
   let root = rd_i32_le(b3, 8208) in
   0 == 0 ?
     (st == 1 ? (let _ = e_nl(en_7(e_ebad(b3))) in 0) : 1) :
     (st != 1 ? (let _ = e_nl(en_7(e_eok(b3))) in 0) :
      (let b4 = iterate(copy_out_to_tape_step, 512, b3) in
       let b5 = iterate(copy_tape_to_in_step, 512, b4) in
       let b6 = iterate(zero_input_step, 256, b5) in
       let b7 = wj_7(b6) in
       let z1 = wr64(b7, 4096, 512) + wr64(b7, 4104, 256) + wr64(b7, 4112, root) in
       let rc2 = z1 != 999999999 ? run_elf(b7, 2048, 3096) : (0 - 1) in
       (rc2 != 0 || sg(b7, 48) < 8) ? (let _ = e_nl(en_7(e_dups(b7))) in 0) :
       (let dv = rd64(b7, 8192) in
        dv != 0 ? (let _ = e_nl(en_7(e_dmis(b7))) in 0) : 1))));

effect(mmap, write)
fn en_8(b:int) -> int =
  let b1 = out_ch_fd(b, 2, 98) in
  let b2 = out_ch_fd(b1, 2, 97) in
  let b3 = out_ch_fd(b2, 2, 100) in
  let b4 = out_ch_fd(b3, 2, 95) in
  let b5 = out_ch_fd(b4, 2, 116) in
  let b6 = out_ch_fd(b5, 2, 114) in
  let b7 = out_ch_fd(b6, 2, 97) in
  let b8 = out_ch_fd(b7, 2, 105) in
  let b9 = out_ch_fd(b8, 2, 108) in
  let b10 = out_ch_fd(b9, 2, 105) in
  let b11 = out_ch_fd(b10, 2, 110) in
  out_ch_fd(b11, 2, 103);
effect(mmap)
fn wj_8(b:int) -> int =
  let z = wr32(b, 6168, 123) + wr32(b, 6172, 125) + wr32(b, 6176, 32) + wr32(b, 6180, 101) + wr32(b, 6184, 120) + wr32(b, 6188, 116) + wr32(b, 6192, 114) + wr32(b, 6196, 97) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn run_case_8(b:int) -> int =
  let z0 = wr64(b, 4096, 512) + wr64(b, 4104, 256) + wr64(b, 4112, 8) in
  let b1 = z0 != 999999999 ? iterate(zero_tape_step, 512, b) : b in
  let b2 = iterate(zero_input_step, 256, b1) in
  let b3 = wj_8(b2) in
  let rc1 = run_elf(b3, 1024, 3096) in
  (rc1 != 0 || sg(b3, 48) < 2048) ? (let _ = e_nl(en_8(e_parse(b3))) in 0) :
  (let st = rd_i32_le(b3, 8192) in
   let root = rd_i32_le(b3, 8208) in
   0 == 0 ?
     (st == 1 ? (let _ = e_nl(en_8(e_ebad(b3))) in 0) : 1) :
     (st != 1 ? (let _ = e_nl(en_8(e_eok(b3))) in 0) :
      (let b4 = iterate(copy_out_to_tape_step, 512, b3) in
       let b5 = iterate(copy_tape_to_in_step, 512, b4) in
       let b6 = iterate(zero_input_step, 256, b5) in
       let b7 = wj_8(b6) in
       let z1 = wr64(b7, 4096, 512) + wr64(b7, 4104, 256) + wr64(b7, 4112, root) in
       let rc2 = z1 != 999999999 ? run_elf(b7, 2048, 3096) : (0 - 1) in
       (rc2 != 0 || sg(b7, 48) < 8) ? (let _ = e_nl(en_8(e_dups(b7))) in 0) :
       (let dv = rd64(b7, 8192) in
        dv != 0 ? (let _ = e_nl(en_8(e_dmis(b7))) in 0) : 1))));

effect(mmap, write)
fn en_9(b:int) -> int =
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
fn wj_9(b:int) -> int =
  let z = wr32(b, 6168, 34) + wr32(b, 6172, 98) + wr32(b, 6176, 97) + wr32(b, 6180, 100) + wr32(b, 6184, 92) + wr32(b, 6188, 113) + wr32(b, 6192, 34) in
  z != 999999999 ? b : b;

effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn run_case_9(b:int) -> int =
  let z0 = wr64(b, 4096, 512) + wr64(b, 4104, 256) + wr64(b, 4112, 7) in
  let b1 = z0 != 999999999 ? iterate(zero_tape_step, 512, b) : b in
  let b2 = iterate(zero_input_step, 256, b1) in
  let b3 = wj_9(b2) in
  let rc1 = run_elf(b3, 1024, 3096) in
  (rc1 != 0 || sg(b3, 48) < 2048) ? (let _ = e_nl(en_9(e_parse(b3))) in 0) :
  (let st = rd_i32_le(b3, 8192) in
   let root = rd_i32_le(b3, 8208) in
   0 == 0 ?
     (st == 1 ? (let _ = e_nl(en_9(e_ebad(b3))) in 0) : 1) :
     (st != 1 ? (let _ = e_nl(en_9(e_eok(b3))) in 0) :
      (let b4 = iterate(copy_out_to_tape_step, 512, b3) in
       let b5 = iterate(copy_tape_to_in_step, 512, b4) in
       let b6 = iterate(zero_input_step, 256, b5) in
       let b7 = wj_9(b6) in
       let z1 = wr64(b7, 4096, 512) + wr64(b7, 4104, 256) + wr64(b7, 4112, root) in
       let rc2 = z1 != 999999999 ? run_elf(b7, 2048, 3096) : (0 - 1) in
       (rc2 != 0 || sg(b7, 48) < 8) ? (let _ = e_nl(en_9(e_dups(b7))) in 0) :
       (let dv = rd64(b7, 8192) in
        dv != 0 ? (let _ = e_nl(en_9(e_dmis(b7))) in 0) : 1))));


effect(mmap, openat, fork, dup2, close, execve, write, read, wait4)
fn main() -> int =
  let b = sys_mmap_rw(65536) in
  cli_argc() != 3 ? (let _ = e_usage(b) in 2) :
  (let b1 = copy_arg(b, 1, 1024) in
   let b2 = copy_arg(b1, 2, 2048) in
   let r0 = run_case_0(b2) in
   let r1 = run_case_1(b2) in
   let r2 = run_case_2(b2) in
   let r3 = run_case_3(b2) in
   let r4 = run_case_4(b2) in
   let r5 = run_case_5(b2) in
   let r6 = run_case_6(b2) in
   let r7 = run_case_7(b2) in
   let r8 = run_case_8(b2) in
   let r9 = run_case_9(b2) in
   let pass = r0 + r1 + r2 + r3 + r4 + r5 + r6 + r7 + r8 + r9 in
   let fail = 10 - pass in
   let b3 = o_nl(out_u64_fd(o_fail(out_u64_fd(o_hdr(b2), 1, pass)), 1, fail)) in
   b3 != 999999999 ? (fail == 0 ? 0 : 1) : 1);

