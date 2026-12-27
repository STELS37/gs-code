import "std/slice.gs"

// Pure-GS zero-libc runner for tls13_core_p25al_gate.elf
// Spawns argv[1] (default .gs-cache/cas/tls13_core_p25al_gate.elf),
// writes 8-byte LE length header (40960) + 40960 zero bytes to stdin,
// reads 40960 bytes from stdout, checks wait4 exit==0 and 8 i32 words at 31744:
//   w0==1, w1==w2, w2>=728, w3==0, w7==1412510567.

effect(mmap)
/// [tls13_p25al_run_gate] put u8 (b, off, v) -> int.
fn put_u8(b:int, off:int, v:int) -> int = buf_set_byte(b, off, v & 255);

effect(write)
/// [tls13_p25al_run_gate] write loop step (done, i, fd, ptr, ...) -> int.
fn write_loop_step(done:int, i:int, fd:int, ptr:int, total:int) -> int =
  done >= total ? done :
  done < 0 ? done :
  (
    let n = sys_write(fd, ptr + done, total - done) in
    (n <= 0 || n > total - done) ? (0 - 1) : (done + n)
  );

effect(read)
/// [tls13_p25al_run_gate] read loop step (done, i, fd, ptr, ...) -> int.
fn read_loop_step(done:int, i:int, fd:int, ptr:int, total:int) -> int =
  done >= total ? done :
  (
    let n = sys_read(fd, ptr + done, total - done) in
    n <= 0 ? done : (n > total - done ? done : (done + n))
  );

effect(mmap)
/// [tls13_p25al_run_gate] put default bin (b) -> int.
fn put_default_bin(b:int) -> int =
  let z0 = put_u8(b, 0, 46) + put_u8(b, 1, 103) + put_u8(b, 2, 115) + put_u8(b, 3, 45) in
  let z1 = put_u8(b, 4, 99) + put_u8(b, 5, 97) + put_u8(b, 6, 99) + put_u8(b, 7, 104) in
  let z2 = put_u8(b, 8, 101) + put_u8(b, 9, 47) + put_u8(b, 10, 99) + put_u8(b, 11, 97) in
  let z3 = put_u8(b, 12, 115) + put_u8(b, 13, 47) + put_u8(b, 14, 116) + put_u8(b, 15, 108) in
  let z4 = put_u8(b, 16, 115) + put_u8(b, 17, 49) + put_u8(b, 18, 51) + put_u8(b, 19, 95) in
  let z5 = put_u8(b, 20, 99) + put_u8(b, 21, 111) + put_u8(b, 22, 114) + put_u8(b, 23, 101) in
  let z6 = put_u8(b, 24, 95) + put_u8(b, 25, 112) + put_u8(b, 26, 50) + put_u8(b, 27, 53) in
  let z7 = put_u8(b, 28, 97) + put_u8(b, 29, 108) + put_u8(b, 30, 95) + put_u8(b, 31, 103) in
  let z8 = put_u8(b, 32, 97) + put_u8(b, 33, 116) + put_u8(b, 34, 101) + put_u8(b, 35, 46) in
  let z9 = put_u8(b, 36, 101) + put_u8(b, 37, 108) + put_u8(b, 38, 102) + put_u8(b, 39, 0) in
  z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9;

effect(mmap)
/// [tls13_p25al_run_gate] put pass msg (b) -> int.
fn put_pass_msg(b:int) -> int =
  let z0 = put_u8(b, 0, 84) + put_u8(b, 1, 76) + put_u8(b, 2, 83) + put_u8(b, 3, 49) in
  let z1 = put_u8(b, 4, 51) + put_u8(b, 5, 95) + put_u8(b, 6, 67) + put_u8(b, 7, 79) in
  let z2 = put_u8(b, 8, 82) + put_u8(b, 9, 69) + put_u8(b, 10, 95) + put_u8(b, 11, 80) in
  let z3 = put_u8(b, 12, 50) + put_u8(b, 13, 53) + put_u8(b, 14, 65) + put_u8(b, 15, 76) in
  let z4 = put_u8(b, 16, 95) + put_u8(b, 17, 71) + put_u8(b, 18, 65) + put_u8(b, 19, 84) in
  let z5 = put_u8(b, 20, 69) + put_u8(b, 21, 61) + put_u8(b, 22, 80) + put_u8(b, 23, 65) in
  let z6 = put_u8(b, 24, 83) + put_u8(b, 25, 83) + put_u8(b, 26, 10) in
  z0 + z1 + z2 + z3 + z4 + z5 + z6;

effect(write, mmap)
/// [tls13_p25al_run_gate] check out (outbuf, msg) -> int.
fn check_out(outbuf:int, msg:int) -> int =
  let f0 = bslice_get_u32_le(outbuf, 31744) in
  let f1 = bslice_get_u32_le(outbuf, 31748) in
  let f2 = bslice_get_u32_le(outbuf, 31752) in
  let f3 = bslice_get_u32_le(outbuf, 31756) in
  let f7 = bslice_get_u32_le(outbuf, 31772) in
  (f0 == 1 && f1 == f2 && f2 >= 728 && f3 == 0 && f7 == 1412510567) ? (
    let m = put_pass_msg(msg) in
    let w = sys_write(1, msg + (m & 0), 27) in
    0 + (w & 0)
  ) : 7;

effect(close, read, write, wait4, mmap)
/// [tls13_p25al_run_gate] run parent (mem, pid, in_r, in_w, ...) -> int.
fn run_parent(mem:int, pid:int, in_r:int, in_w:int, out_r:int, out_w:int) -> int =
  let hdr = mem + 256 in
  let wstat = mem + 224 in
  let outbuf = mem + 4096 in
  let c0 = sys_close(in_r) in
  let c1 = sys_close(out_w) in
  let w0 = iterate(write_loop_step, 16, 0, in_w + (c0 & 0), hdr, 8) in
  let w1 = iterate(write_loop_step, 64, 0, in_w + (w0 & 0), outbuf, 40960) in
  let c2 = sys_close(in_w + (w1 & 0)) in
  let rd = iterate(read_loop_step, 64, 0, out_r + (c1 & 0) + (c2 & 0), outbuf, 40960) in
  let c3 = sys_close(out_r + (rd & 0)) in
  let zw = (let _bsw32 = mem + (c3 & 0) in let _bsw33 = buf_set_u64(_bsw32, 224, 0) in _bsw32) in
  let wp = sys_wait4(pid + (zw & 0), wstat, 0, 0) in
  let st = bslice_get_u32_le(wstat, 0) in
  w0 != 8 ? 4 :
  w1 != 40960 ? 4 :
  rd != 40960 ? 5 :
  wp < 0 ? 6 :
  st != 0 ? 6 :
  check_out(outbuf, mem + 512);

effect(dup2, close, execve, exit_group)
/// [tls13_p25al_run_gate] run child (bin, mem, in_r, in_w, ...) -> int.
fn run_child(bin:int, mem:int, in_r:int, in_w:int, out_r:int, out_w:int) -> int =
  let c0 = sys_close(in_w) in
  let c1 = sys_close(out_r) in
  let d0 = sys_dup2(in_r + (c0 & 0), 0) in
  let d1 = sys_dup2(out_w + (c1 & 0), 1) in
  let c2 = sys_close(in_r + (d0 & 0)) in
  let c3 = sys_close(out_w + (d1 & 0)) in
  let ex = sys_execve(bin + (c2 & 0) + (c3 & 0), mem + 160, mem + 192) in
  sys_exit(127 + (ex & 0));

effect(pipe2, fork, dup2, close, read, write, execve, wait4, exit_group, mmap)
/// [tls13_p25al_run_gate] run spawn (mem, bin, pin, pout) -> int.
fn run_spawn(mem:int, bin:int, pin:int, pout:int) -> int =
  let in_r = bslice_get_u32_le(pin, 0) in
  let in_w = bslice_get_u32_le(pin, 4) in
  let out_r = bslice_get_u32_le(pout, 0) in
  let out_w = bslice_get_u32_le(pout, 4) in
  let pid = sys_fork() in
  pid < 0 ? 3 :
  pid == 0 ? run_child(bin, mem, in_r, in_w, out_r, out_w) :
  run_parent(mem, pid, in_r, in_w, out_r, out_w);

effect(pipe2, fork, dup2, close, read, write, execve, wait4, exit_group, mmap)
/// [tls13_p25al_run_gate] run main (mem) -> int.
fn run_main(mem:int) -> int =
  let zdef = put_default_bin(mem) in
  let argc = cli_argc() in
  let bin = argc >= 2 ? cli_argv_ptr(1) : (mem + (zdef & 0)) in
  let pin = mem + 128 in
  let pout = mem + 144 in
  let u1 = (let _bsw34 = buf_set_u64(mem, 160, bin) in mem) in
  let u2 = (let _bsw35 = buf_set_u64(u1, 168, 0) in u1) in
  let u3 = (let _bsw36 = buf_set_u64(u2, 192, 0) in u2) in
  let z1 = put_u8(u3 + 256, 0, 0) + put_u8(u3 + 256, 1, 40) in
  let r0 = sys_pipe2(pin + (z1 & 0), 0) in
  let r1 = sys_pipe2(pout, 0) in
  r0 < 0 ? 2 :
  r1 < 0 ? 2 :
  run_spawn(mem, bin, pin, pout);

effect(pipe2, fork, dup2, close, read, write, execve, wait4, exit_group, mmap)
/// [tls13_p25al_run_gate] main (argc_dummy) -> int.
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(131072) + (argc_dummy & 0) in
  mem < 0 ? sys_exit(1) : sys_exit(run_main(mem));
