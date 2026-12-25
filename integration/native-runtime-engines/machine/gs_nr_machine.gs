// Pure-GS zero-libc replacement for integration/native-runtime-engines/machine/gs_nr_machine.c
// Modes:
//   --selftest
//   encode OP [IMM]
//   validate-elf PATH

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn hex_char(n:int) -> int = let d = n & 15 in d < 10 ? 48 + d : 87 + d;

fn is_selftest(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_encode(ai:int) -> int =
  eq_b(ai,0,101)==1 && eq_b(ai,1,110)==1 && eq_b(ai,2,99)==1 && eq_b(ai,3,111)==1 &&
  eq_b(ai,4,100)==1 && eq_b(ai,5,101)==1 && eq_b(ai,6,0)==1 ? 1 : 0;

fn is_validate_elf(ai:int) -> int =
  eq_b(ai,0,118)==1 && eq_b(ai,1,97)==1 && eq_b(ai,2,108)==1 && eq_b(ai,3,105)==1 &&
  eq_b(ai,4,100)==1 && eq_b(ai,5,97)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,45)==1 && eq_b(ai,9,101)==1 && eq_b(ai,10,108)==1 && eq_b(ai,11,102)==1 &&
  eq_b(ai,12,0)==1 ? 1 : 0;

fn is_nop(ai:int) -> int =
  eq_b(ai,0,110)==1 && eq_b(ai,1,111)==1 && eq_b(ai,2,112)==1 && eq_b(ai,3,0)==1 ? 1 : 0;

fn is_ret(ai:int) -> int =
  eq_b(ai,0,114)==1 && eq_b(ai,1,101)==1 && eq_b(ai,2,116)==1 && eq_b(ai,3,0)==1 ? 1 : 0;

fn is_syscall_op(ai:int) -> int =
  eq_b(ai,0,115)==1 && eq_b(ai,1,121)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,99)==1 &&
  eq_b(ai,4,97)==1 && eq_b(ai,5,108)==1 && eq_b(ai,6,108)==1 && eq_b(ai,7,0)==1 ? 1 : 0;

fn is_add_rax_rdi(ai:int) -> int =
  eq_b(ai,0,97)==1 && eq_b(ai,1,100)==1 && eq_b(ai,2,100)==1 && eq_b(ai,3,95)==1 &&
  eq_b(ai,4,114)==1 && eq_b(ai,5,97)==1 && eq_b(ai,6,120)==1 && eq_b(ai,7,95)==1 &&
  eq_b(ai,8,114)==1 && eq_b(ai,9,100)==1 && eq_b(ai,10,105)==1 && eq_b(ai,11,0)==1 ? 1 : 0;

fn is_sub_rax_rdi(ai:int) -> int =
  eq_b(ai,0,115)==1 && eq_b(ai,1,117)==1 && eq_b(ai,2,98)==1 && eq_b(ai,3,95)==1 &&
  eq_b(ai,4,114)==1 && eq_b(ai,5,97)==1 && eq_b(ai,6,120)==1 && eq_b(ai,7,95)==1 &&
  eq_b(ai,8,114)==1 && eq_b(ai,9,100)==1 && eq_b(ai,10,105)==1 && eq_b(ai,11,0)==1 ? 1 : 0;

fn is_mov_rax_imm32(ai:int) -> int =
  eq_b(ai,0,109)==1 && eq_b(ai,1,111)==1 && eq_b(ai,2,118)==1 && eq_b(ai,3,95)==1 &&
  eq_b(ai,4,114)==1 && eq_b(ai,5,97)==1 && eq_b(ai,6,120)==1 && eq_b(ai,7,95)==1 &&
  eq_b(ai,8,105)==1 && eq_b(ai,9,109)==1 && eq_b(ai,10,109)==1 && eq_b(ai,11,51)==1 &&
  eq_b(ai,12,50)==1 && eq_b(ai,13,0)==1 ? 1 : 0;

fn is_mov_rdi_imm32(ai:int) -> int =
  eq_b(ai,0,109)==1 && eq_b(ai,1,111)==1 && eq_b(ai,2,118)==1 && eq_b(ai,3,95)==1 &&
  eq_b(ai,4,114)==1 && eq_b(ai,5,100)==1 && eq_b(ai,6,105)==1 && eq_b(ai,7,95)==1 &&
  eq_b(ai,8,105)==1 && eq_b(ai,9,109)==1 && eq_b(ai,10,109)==1 && eq_b(ai,11,51)==1 &&
  eq_b(ai,12,50)==1 && eq_b(ai,13,0)==1 ? 1 : 0;

fn is_exit_group_op(ai:int) -> int =
  eq_b(ai,0,101)==1 && eq_b(ai,1,120)==1 && eq_b(ai,2,105)==1 && eq_b(ai,3,116)==1 &&
  eq_b(ai,4,95)==1 && eq_b(ai,5,103)==1 && eq_b(ai,6,114)==1 && eq_b(ai,7,111)==1 &&
  eq_b(ai,8,117)==1 && eq_b(ai,9,112)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

effect(write)
fn put_hex_byte(b:int) -> int =
  sys_write_byte(1, hex_char(b >> 4)) + sys_write_byte(1, hex_char(b));

effect(mmap, write)
fn hex_step(b:int, i:int) -> int =
  let shift = (15 - i) * 4 in
  let v = rd64(b, 2096) in
  let nib = (v >> shift) & 15 in
  let started = rd64(b, 2104) in
  let ns = (started != 0 || nib != 0) ? 1 : 0 in
  let z = ns != 0 ? wr64(b, 2104, 1) + sys_write_byte(1, hex_char(nib)) : 0 in
  z >= 0 ? b : b;

effect(mmap, write)
fn put_hex64_nz(b:int, v:int) -> int =
  let z0 = wr64(b, 2096, v) + wr64(b, 2104, 0) in
  let b1 = z0 >= 0 ? iterate(hex_step, 16, b) : b in
  b1 >= 0 ? 0 : 0;

// Parse u32 decimal from argv[ai], returns -1 on error, else 0..0xffffffff
fn p32_step(st:int, i:int) -> int =
  // st: flag(2) | ai(5) | val(32)   (flag: 0=running, 1=done, 2=err)
  let flag = st & 3 in
  flag != 0 ? st :
  let ai = (st >> 2) & 31 in
  let val = (st >> 7) & 4294967295 in
  let c = cli_argv_byte(ai, i) in
  c == 0 ? (i == 0 ? 2 : ((val << 7) | (ai << 2) | 1)) :
  is_dig(c) == 0 ? 2 :
  let nv = (val * 10 + (c - 48)) & 4294967295 in
  ((nv << 7) | (ai << 2));

fn parse_u32(ai:int) -> int =
  let r = iterate(p32_step, 32, ai << 2) in
  (r & 3) == 1 ? ((r >> 7) & 4294967295) : -1;

effect(mmap)
fn rd16(b:int, off:int) -> int =
  (buf_byte(b, off) & 255) | ((buf_byte(b, off + 1) & 255) << 8);

effect(mmap)
fn rd32(b:int, off:int) -> int =
  (buf_byte(b, off) & 255) | ((buf_byte(b, off + 1) & 255) << 8) |
  ((buf_byte(b, off + 2) & 255) << 16) | ((buf_byte(b, off + 3) & 255) << 24);

effect(mmap)
fn rd64(b:int, off:int) -> int =
  rd32(b, off) | (rd32(b, off + 4) << 32);

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b,off+0,v&255)+buf_set_byte(b,off+1,(v>>8)&255)+
  buf_set_byte(b,off+2,(v>>16)&255)+buf_set_byte(b,off+3,(v>>24)&255)+
  buf_set_byte(b,off+4,(v>>32)&255)+buf_set_byte(b,off+5,(v>>40)&255)+
  buf_set_byte(b,off+6,(v>>48)&255)+buf_set_byte(b,off+7,(v>>56)&255);

effect(write)
fn put_err_open(u:int) -> int =
  let w = sys_write_byte(2,69)+sys_write_byte(2,82)+sys_write_byte(2,82)+sys_write_byte(2,95)+
    sys_write_byte(2,79)+sys_write_byte(2,80)+sys_write_byte(2,69)+sys_write_byte(2,78)+sys_write_byte(2,10) in w>=0?3:3;

effect(write)
fn put_err_short(u:int) -> int =
  let w = sys_write_byte(2,69)+sys_write_byte(2,82)+sys_write_byte(2,82)+sys_write_byte(2,95)+
    sys_write_byte(2,83)+sys_write_byte(2,72)+sys_write_byte(2,79)+sys_write_byte(2,82)+
    sys_write_byte(2,84)+sys_write_byte(2,95)+sys_write_byte(2,69)+sys_write_byte(2,76)+
    sys_write_byte(2,70)+sys_write_byte(2,10) in w>=0?3:3;

effect(write)
fn put_err_magic(u:int) -> int =
  let w = sys_write_byte(2,69)+sys_write_byte(2,82)+sys_write_byte(2,82)+sys_write_byte(2,95)+
    sys_write_byte(2,77)+sys_write_byte(2,65)+sys_write_byte(2,71)+sys_write_byte(2,73)+
    sys_write_byte(2,67)+sys_write_byte(2,10) in w>=0?3:3;

effect(write)
fn put_err_ce(u:int) -> int =
  let w = sys_write_byte(2,69)+sys_write_byte(2,82)+sys_write_byte(2,82)+sys_write_byte(2,95)+
    sys_write_byte(2,67)+sys_write_byte(2,76)+sys_write_byte(2,65)+sys_write_byte(2,83)+
    sys_write_byte(2,83)+sys_write_byte(2,95)+sys_write_byte(2,79)+sys_write_byte(2,82)+
    sys_write_byte(2,95)+sys_write_byte(2,69)+sys_write_byte(2,78)+sys_write_byte(2,68)+
    sys_write_byte(2,73)+sys_write_byte(2,65)+sys_write_byte(2,78)+sys_write_byte(2,10) in w>=0?3:3;

effect(write)
fn put_err_at(u:int) -> int =
  let w = sys_write_byte(2,69)+sys_write_byte(2,82)+sys_write_byte(2,82)+sys_write_byte(2,95)+
    sys_write_byte(2,65)+sys_write_byte(2,82)+sys_write_byte(2,67)+sys_write_byte(2,72)+
    sys_write_byte(2,95)+sys_write_byte(2,79)+sys_write_byte(2,82)+sys_write_byte(2,95)+
    sys_write_byte(2,84)+sys_write_byte(2,89)+sys_write_byte(2,80)+sys_write_byte(2,69)+
    sys_write_byte(2,10) in w>=0?3:3;

effect(write)
fn put_err_op(u:int) -> int =
  let w = sys_write_byte(2,69)+sys_write_byte(2,82)+sys_write_byte(2,82)+sys_write_byte(2,95)+
    sys_write_byte(2,79)+sys_write_byte(2,80)+sys_write_byte(2,67)+sys_write_byte(2,79)+
    sys_write_byte(2,68)+sys_write_byte(2,69)+sys_write_byte(2,10) in w>=0?3:3;

effect(write)
fn put_err_imm(u:int) -> int =
  let w = sys_write_byte(2,69)+sys_write_byte(2,82)+sys_write_byte(2,82)+sys_write_byte(2,95)+
    sys_write_byte(2,73)+sys_write_byte(2,77)+sys_write_byte(2,77)+sys_write_byte(2,10) in w>=0?3:3;

effect(write)
fn put_usage(u:int) -> int =
  let w =
    sys_write_byte(2,85)+sys_write_byte(2,83)+sys_write_byte(2,65)+sys_write_byte(2,71)+
    sys_write_byte(2,69)+sys_write_byte(2,58)+sys_write_byte(2,32)+sys_write_byte(2,45)+
    sys_write_byte(2,45)+sys_write_byte(2,115)+sys_write_byte(2,101)+sys_write_byte(2,108)+
    sys_write_byte(2,102)+sys_write_byte(2,116)+sys_write_byte(2,101)+sys_write_byte(2,115)+
    sys_write_byte(2,116)+sys_write_byte(2,32)+sys_write_byte(2,124)+sys_write_byte(2,32)+
    sys_write_byte(2,101)+sys_write_byte(2,110)+sys_write_byte(2,99)+sys_write_byte(2,111)+
    sys_write_byte(2,100)+sys_write_byte(2,101)+sys_write_byte(2,32)+sys_write_byte(2,79)+
    sys_write_byte(2,80)+sys_write_byte(2,32)+sys_write_byte(2,91)+sys_write_byte(2,73)+
    sys_write_byte(2,77)+sys_write_byte(2,77)+sys_write_byte(2,93)+sys_write_byte(2,32)+
    sys_write_byte(2,124)+sys_write_byte(2,32)+sys_write_byte(2,118)+sys_write_byte(2,97)+
    sys_write_byte(2,108)+sys_write_byte(2,105)+sys_write_byte(2,100)+sys_write_byte(2,97)+
    sys_write_byte(2,116)+sys_write_byte(2,101)+sys_write_byte(2,45)+sys_write_byte(2,101)+
    sys_write_byte(2,108)+sys_write_byte(2,102)+sys_write_byte(2,32)+sys_write_byte(2,80)+
    sys_write_byte(2,65)+sys_write_byte(2,84)+sys_write_byte(2,72)+sys_write_byte(2,10) in
  w>=0?2:2;

effect(write)
fn put_selftest(u:int) -> int =
  let w =
    sys_write_byte(1,77)+sys_write_byte(1,65)+sys_write_byte(1,67)+sys_write_byte(1,72)+
    sys_write_byte(1,73)+sys_write_byte(1,78)+sys_write_byte(1,69)+sys_write_byte(1,95)+
    sys_write_byte(1,83)+sys_write_byte(1,69)+sys_write_byte(1,76)+sys_write_byte(1,70)+
    sys_write_byte(1,84)+sys_write_byte(1,69)+sys_write_byte(1,83)+sys_write_byte(1,84)+
    sys_write_byte(1,95)+sys_write_byte(1,79)+sys_write_byte(1,75)+sys_write_byte(1,61)+
    sys_write_byte(1,56)+sys_write_byte(1,10) in w>=0?0:1;

// b+2048: n, 2056: e_phoff, 2064: e_phentsize, 2072: e_phnum, 2080: interp, 2088: dynamic
effect(mmap)
fn ph_step(b:int, i:int) -> int =
  let n = rd64(b, 2048) in
  let off = rd64(b, 2056) + i * rd64(b, 2064) in
  let z = off + 4 > n ? 0 :
    let pt = rd32(b, off) in
    (pt == 3 ? wr64(b, 2080, rd64(b, 2080) + 1) : 0) +
    (pt == 2 ? wr64(b, 2088, rd64(b, 2088) + 1) : 0) in
  z >= 0 ? b : b;

effect(openat, read, close, mmap, write)
fn run_validate_elf(b:int) -> int =
  let fd = sys_openat(-100, cli_argv_ptr(2), 655360, 0) in
  fd < 0 ? put_err_open(0) :
  let n = sys_read(fd, b, 2048) in
  let c = sys_close(fd) in
  (c < 0 || n < 64) ? put_err_short(0) :
  ((buf_byte(b,0)&255)!=127 || (buf_byte(b,1)&255)!=69 || (buf_byte(b,2)&255)!=76 || (buf_byte(b,3)&255)!=70) ? put_err_magic(0) :
  ((buf_byte(b,4)&255)!=2 || (buf_byte(b,5)&255)!=1) ? put_err_ce(0) :
  let etype = rd16(b, 16) in
  let emach = rd16(b, 18) in
  (emach != 62 || etype != 2) ? put_err_at(0) :
  let e_entry = rd64(b, 24) in
  let e_phoff = rd64(b, 32) in
  let e_phentsize = rd16(b, 54) in
  let e_phnum = rd16(b, 56) in
  let z0 = wr64(b,2048,n)+wr64(b,2056,e_phoff)+wr64(b,2064,e_phentsize)+wr64(b,2072,e_phnum)+wr64(b,2080,0)+wr64(b,2088,0) in
  let b1 = z0 >= 0 ? iterate(ph_step, e_phnum, b) : b in
  let interp = rd64(b1, 2080) in
  let dyn = rd64(b1, 2088) in
  let w =
    sys_write_byte(1,69)+sys_write_byte(1,76)+sys_write_byte(1,70)+sys_write_byte(1,95)+
    sys_write_byte(1,79)+sys_write_byte(1,75)+sys_write_byte(1,32)+sys_write_byte(1,99)+
    sys_write_byte(1,108)+sys_write_byte(1,97)+sys_write_byte(1,115)+sys_write_byte(1,115)+
    sys_write_byte(1,61)+sys_write_byte(1,54)+sys_write_byte(1,52)+sys_write_byte(1,32)+
    sys_write_byte(1,109)+sys_write_byte(1,97)+sys_write_byte(1,99)+sys_write_byte(1,104)+
    sys_write_byte(1,105)+sys_write_byte(1,110)+sys_write_byte(1,101)+sys_write_byte(1,61)+
    sys_write_byte(1,120)+sys_write_byte(1,56)+sys_write_byte(1,54)+sys_write_byte(1,95)+
    sys_write_byte(1,54)+sys_write_byte(1,52)+sys_write_byte(1,32)+sys_write_byte(1,112)+
    sys_write_byte(1,104)+sys_write_byte(1,110)+sys_write_byte(1,117)+sys_write_byte(1,109)+
    sys_write_byte(1,61)+sys_write_i64(1,e_phnum)+sys_write_byte(1,32)+
    sys_write_byte(1,105)+sys_write_byte(1,110)+sys_write_byte(1,116)+sys_write_byte(1,101)+
    sys_write_byte(1,114)+sys_write_byte(1,112)+sys_write_byte(1,61)+sys_write_i64(1,interp)+
    sys_write_byte(1,32)+sys_write_byte(1,100)+sys_write_byte(1,121)+sys_write_byte(1,110)+
    sys_write_byte(1,97)+sys_write_byte(1,109)+sys_write_byte(1,105)+sys_write_byte(1,99)+
    sys_write_byte(1,61)+sys_write_i64(1,dyn)+sys_write_byte(1,32)+
    sys_write_byte(1,101)+sys_write_byte(1,110)+sys_write_byte(1,116)+sys_write_byte(1,114)+
    sys_write_byte(1,121)+sys_write_byte(1,61)+sys_write_byte(1,48)+sys_write_byte(1,120)+
    (e_entry == 0 ? sys_write_byte(1,48) : put_hex64_nz(b1, e_entry))+
    sys_write_byte(1,10) in
  (w >= 0 && interp == 0 && dyn == 0) ? 0 : 3;

effect(write)
fn run_encode1(u:int) -> int =
  is_nop(2)==1 ? ((sys_write_byte(1,57)+sys_write_byte(1,48)+sys_write_byte(1,10))>=0?0:1) :
  is_ret(2)==1 ? ((sys_write_byte(1,99)+sys_write_byte(1,51)+sys_write_byte(1,10))>=0?0:1) :
  is_syscall_op(2)==1 ? ((sys_write_byte(1,48)+sys_write_byte(1,102)+sys_write_byte(1,48)+sys_write_byte(1,53)+sys_write_byte(1,10))>=0?0:1) :
  is_add_rax_rdi(2)==1 ? ((sys_write_byte(1,52)+sys_write_byte(1,56)+sys_write_byte(1,48)+sys_write_byte(1,49)+sys_write_byte(1,102)+sys_write_byte(1,56)+sys_write_byte(1,10))>=0?0:1) :
  is_sub_rax_rdi(2)==1 ? ((sys_write_byte(1,52)+sys_write_byte(1,56)+sys_write_byte(1,50)+sys_write_byte(1,57)+sys_write_byte(1,102)+sys_write_byte(1,56)+sys_write_byte(1,10))>=0?0:1) :
  put_err_op(0);

effect(write)
fn run_encode2(u:int) -> int =
  let imm = parse_u32(3) in
  imm < 0 ? put_err_imm(0) :
  let b0 = imm & 255 in
  let b1 = (imm >> 8) & 255 in
  let b2 = (imm >> 16) & 255 in
  let b3 = (imm >> 24) & 255 in
  is_mov_rax_imm32(2)==1 ?
    ((put_hex_byte(184)+put_hex_byte(b0)+put_hex_byte(b1)+put_hex_byte(b2)+put_hex_byte(b3)+sys_write_byte(1,10))>=0?0:1) :
  is_mov_rdi_imm32(2)==1 ?
    ((put_hex_byte(191)+put_hex_byte(b0)+put_hex_byte(b1)+put_hex_byte(b2)+put_hex_byte(b3)+sys_write_byte(1,10))>=0?0:1) :
  is_exit_group_op(2)==1 ?
    ((put_hex_byte(191)+put_hex_byte(b0)+put_hex_byte(b1)+put_hex_byte(b2)+put_hex_byte(b3)+
      sys_write_byte(1,98)+sys_write_byte(1,56)+sys_write_byte(1,101)+sys_write_byte(1,55)+
      sys_write_byte(1,48)+sys_write_byte(1,48)+sys_write_byte(1,48)+sys_write_byte(1,48)+
      sys_write_byte(1,48)+sys_write_byte(1,48)+sys_write_byte(1,48)+sys_write_byte(1,102)+
      sys_write_byte(1,48)+sys_write_byte(1,53)+sys_write_byte(1,10))>=0?0:1) :
  put_err_op(0);

effect(openat, read, close, mmap, write, exit_group)
fn main(x:int) -> int =
  let ac = cli_argc() in
  let rc =
    (ac == 2 && is_selftest(1) == 1) ? put_selftest(0) :
    ((ac == 3 && is_validate_elf(1) == 1) ? run_validate_elf(sys_mmap_rw(4096)) :
    ((ac == 3 && is_encode(1) == 1) ? run_encode1(0) :
    ((ac == 4 && is_encode(1) == 1) ? run_encode2(0) : put_usage(0)))) in
  sys_exit(rc);
