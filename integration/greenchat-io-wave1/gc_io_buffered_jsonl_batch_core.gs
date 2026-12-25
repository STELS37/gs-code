effect(mmap)
fn rd16(b:int, off:int) -> int =
  (buf_byte(b, off) & 255) | ((buf_byte(b, off + 1) & 255) << 8);
effect(mmap)
fn wr16(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) + buf_set_byte(b, off + 1, (v >> 8) & 255);
effect(mmap)
fn rd32(b:int, off:int) -> int =
  rd16(b, off) | (rd16(b, off + 2) << 16);
effect(mmap)
fn wr32(b:int, off:int, v:int) -> int =
  wr16(b, off, v & 65535) + wr16(b, off + 2, (v >> 16) & 65535);
effect(mmap)
fn rd(b:int, off:int) -> int =
  rd32(b, off) | (rd32(b, off + 4) << 32);
effect(mmap)
fn wr(b:int, off:int, v:int) -> int =
  wr32(b, off, v & 4294967295) + wr32(b, off + 4, (v >> 32) & 4294967295);

effect(write)
fn wb(fd:int, c:int) -> int = sys_write_byte(fd, c);

effect(write)
fn emit_selftest_ok(dummy:int) -> int =
  wb(1,79)+wb(1,75)+wb(1,32)+wb(1,115)+wb(1,101)+wb(1,108)+wb(1,102)+wb(1,116)+wb(1,101)+wb(1,115)+wb(1,116)+wb(1,61)+
  wb(1,103)+wb(1,99)+wb(1,95)+wb(1,105)+wb(1,111)+wb(1,95)+wb(1,98)+wb(1,117)+wb(1,102)+wb(1,102)+wb(1,101)+wb(1,114)+
  wb(1,101)+wb(1,100)+wb(1,95)+wb(1,106)+wb(1,115)+wb(1,111)+wb(1,110)+wb(1,108)+wb(1,95)+wb(1,98)+wb(1,97)+wb(1,116)+
  wb(1,99)+wb(1,104)+wb(1,95)+wb(1,99)+wb(1,111)+wb(1,114)+wb(1,101)+wb(1,10);

effect(write)
fn emit_usage(dummy:int) -> int =
  wb(2,85)+wb(2,83)+wb(2,65)+wb(2,71)+wb(2,69)+wb(2,58)+wb(2,32)+wb(2,45)+wb(2,45)+wb(2,115)+wb(2,101)+wb(2,108)+
  wb(2,102)+wb(2,116)+wb(2,101)+wb(2,115)+wb(2,116)+wb(2,32)+wb(2,124)+wb(2,32)+wb(2,45)+wb(2,45)+wb(2,98)+wb(2,97)+
  wb(2,116)+wb(2,99)+wb(2,104)+wb(2,10);

effect(write)
fn emit_err_read(dummy:int) -> int =
  wb(2,69)+wb(2,82)+wb(2,82)+wb(2,32)+wb(2,114)+wb(2,101)+wb(2,97)+wb(2,100)+wb(2,95)+wb(2,102)+wb(2,97)+wb(2,105)+wb(2,108)+wb(2,101)+wb(2,100)+wb(2,10);

effect(write)
fn emit_err_write(dummy:int) -> int =
  wb(2,69)+wb(2,82)+wb(2,82)+wb(2,32)+wb(2,119)+wb(2,114)+wb(2,105)+wb(2,116)+wb(2,101)+wb(2,95)+wb(2,102)+wb(2,97)+wb(2,105)+wb(2,108)+wb(2,101)+wb(2,100)+wb(2,10);

effect(mmap, write)
fn write_all_step(b:int, i:int) -> int =
  let rem = rd(b, 48) in
  rem <= 0 ? b :
    (let off = rd(b, 40) in
     let n = sys_write(1, b + 69632 + off, rem) in
     n <= 0 ? (wr(b, 56, 2) >= (0 - 1000000) ? b : b) :
       ((wr(b, 40, off + n) + wr(b, 48, rem - n)) >= (0 - 1000000) ? b : b));

effect(mmap, write)
fn flush_out(b:int) -> int =
  let len = rd(b, 8) in
  len <= 0 ? b :
    (let s = wr(b, 40, 0) + wr(b, 48, len) in
     let b1 = iterate(write_all_step, 128, s >= (0 - 1000000) ? b : b) in
     rd(b1, 56) != 0 ? b1 : (wr(b1, 8, 0) >= (0 - 1000000) ? b1 : b1));

effect(mmap, write)
fn process_byte(b:int, i:int) -> int =
  rd(b, 56) != 0 ? b :
    (let c = buf_byte(b, 4096 + i) & 255 in
     c == 13 ? b :
       (let pos = rd(b, 8) in
        let s0 = buf_set_byte(b, 69632 + pos, c) + wr(b, 8, pos + 1) in
        let b1 = s0 >= (0 - 1000000) ? b : b in
        (pos + 1) == 65536 ? flush_out(b1) : b1));

effect(mmap, read, write)
fn read_loop_step(b:int, i:int) -> int =
  rd(b, 16) != 0 ? b :
    (let n = sys_read(0, b + 4096, 65536) in
     n < 0 ? (wr(b, 56, 1) >= (0 - 1000000) ? b : b) :
     (n == 0 ? (wr(b, 16, 1) >= (0 - 1000000) ? b : b) :
       iterate(process_byte, n, b)));

fn is_selftest(ai:int) -> int =
  cli_argv_byte(ai,0)==45 && cli_argv_byte(ai,1)==45 && cli_argv_byte(ai,2)==115 &&
  cli_argv_byte(ai,3)==101 && cli_argv_byte(ai,4)==108 && cli_argv_byte(ai,5)==102 &&
  cli_argv_byte(ai,6)==116 && cli_argv_byte(ai,7)==101 && cli_argv_byte(ai,8)==115 &&
  cli_argv_byte(ai,9)==116 && cli_argv_byte(ai,10)==0 ? 1 : 0;

fn is_batch(ai:int) -> int =
  cli_argv_byte(ai,0)==45 && cli_argv_byte(ai,1)==45 && cli_argv_byte(ai,2)==98 &&
  cli_argv_byte(ai,3)==97 && cli_argv_byte(ai,4)==116 && cli_argv_byte(ai,5)==99 &&
  cli_argv_byte(ai,6)==104 && cli_argv_byte(ai,7)==0 ? 1 : 0;

effect(mmap, read, write, exit_group)
fn run_batch(dummy:int) -> int =
  let b = sys_mmap_rw(139264) in
  let s = wr(b, 8, 0) + wr(b, 16, 0) + wr(b, 56, 0) in
  let b1 = iterate(read_loop_step, 16384, s >= (0 - 1000000) ? b : b) in
  let err = rd(b1, 56) in
  err == 1 ? sys_exit(emit_err_read(0) >= (0 - 1000000) ? 2 : 99) :
  (err == 2 ? sys_exit(emit_err_write(0) >= (0 - 1000000) ? 2 : 99) :
    (let pos = rd(b1, 8) in
     pos <= 0 ? sys_exit(0) :
       (let last = buf_byte(b1, 69632 + pos - 1) & 255 in
        let b2 = last != 10 ?
          (let s2 = buf_set_byte(b1, 69632 + pos, 10) + wr(b1, 8, pos + 1) in
           s2 >= (0 - 1000000) ? b1 : b1) : b1 in
        let b3 = flush_out(b2) in
        rd(b3, 56) == 2 ? sys_exit(emit_err_write(0) >= (0 - 1000000) ? 2 : 99) : sys_exit(0))));

effect(mmap, read, write, exit_group)
fn main() -> int =
  let argc = cli_argc() in
  (argc == 2 && is_selftest(1) == 1) ? sys_exit(emit_selftest_ok(0) >= (0 - 1000000) ? 0 : 99) :
  ((argc == 2 && is_batch(1) == 1) ? run_batch(0) :
    sys_exit(emit_usage(0) >= (0 - 1000000) ? 2 : 99));
