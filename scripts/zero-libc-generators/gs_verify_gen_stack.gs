fn rd_u16(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256;

fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + rd_u32(b, off + 4) * 4294967296;

fn ph_step(acc:int, i:int, buf:int) -> int =
  let phoff = rd_u64(buf, 288) in
  let phent = rd_u16(buf, 310) in
  let pt = rd_u32(buf, 256 + phoff + i * phent) in
  let hl = (acc % 2 == 1 || pt == 1) ? 1 : 0 in
  let hi = (((acc / 2) % 2) == 1 || pt == 3) ? 2 : 0 in
  let hd = (((acc / 4) % 2) == 1 || pt == 2) ? 4 : 0 in
  hl + hi + hd;

fn check_elf_hdr(buf:int, got:int) -> int =
  (got < 64) ? 0 :
  (buf_byte(buf, 256) != 127 || buf_byte(buf, 257) != 69 || buf_byte(buf, 258) != 76 || buf_byte(buf, 259) != 70) ? 0 :
  (buf_byte(buf, 260) != 2 || buf_byte(buf, 261) != 1) ? 0 :
  (rd_u16(buf, 274) != 62) ? 0 :
  let phoff = rd_u64(buf, 288) in
  let phent = rd_u16(buf, 310) in
  let phnum = rd_u16(buf, 312) in
  (phent < 56 || phnum == 0 || phoff + phent * phnum > got) ? 0 :
  let flags = iterate(ph_step, phnum, 0, buf) in
  (flags == 1) ? 1 : 0;

effect(openat, read, close, mmap)
fn check_elf_fd(fd:int, buf:int) -> int =
  fd < 0 ? 0 :
  let fst = sys_fstat(fd, buf) in
  let mode = fst == 0 ? rd_u32(buf, 24) : 0 in
  let sz = fst == 0 ? rd_u64(buf, 48) : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8 && sz >= 64) ? 1 : 0 in
  let want = sz < 4096 ? sz : 4096 in
  let got = is_reg == 1 ? sys_read(fd, buf + 256, want) : 0 in
  let cl = sys_close(fd) in
  (is_reg == 0 || got < want || cl != 0) ? 0 :
  let zok = check_elf_hdr(buf, got) in
  let exec_bit = ((mode % 2) == 1 || ((mode / 8) % 2) == 1 || ((mode / 64) % 2) == 1) ? 1 : 0 in
  1 + exec_bit * 2 + zok * 4 + sz * 8;

effect(openat, read, close, mmap)
fn stat_reg_fd(fd:int, buf:int) -> int =
  fd < 0 ? 0 :
  let fst = sys_fstat(fd, buf) in
  let cl = sys_close(fd) in
  let mode = fst == 0 ? rd_u32(buf, 24) : 0 in
  let sz = fst == 0 ? rd_u64(buf, 48) : 0 in
  (fst == 0 && cl == 0 && (mode / 4096) % 16 == 8 && sz > 0) ? sz : 0;

fn acc_checked(r:int) -> int = r > 0 ? 1 : 0;
fn acc_exec(r:int) -> int = (r > 0 && ((r / 2) % 2) == 1) ? 1 : 0;
fn acc_zlib(r:int) -> int = (r > 0 && ((r / 4) % 2) == 1) ? 1 : 0;
fn acc_fail(r:int) -> int = r == 0 ? 1 : ((1 - acc_exec(r)) + (1 - acc_zlib(r)));
fn acc_sz(r:int) -> int = r > 0 ? r / 8 : 0;

effect(openat, read, write, close, mmap, exit_group)
fn do_check_one(path:int, buf:int) -> int =
  let r = check_elf_fd(sys_openat(0 - 100, path, 0, 0), buf) in
  let zok = ((r / 4) % 2) == 1 ? 1 : 0 in
  let w = zok == 1
    ? sys_write(1, "{\"ok\":true,\"zeroDep\":true}\n", 27)
    : sys_write(1, "{\"ok\":false,\"zeroDep\":false}\n", 29) in
  sys_exit((zok == 1 && w > 0) ? 0 : 1);

effect(openat, read, write, close, mmap, exit_group)
fn emit_summary(stages:int, exec_ok:int, zero_libc:int, atlas_sz:int, s1_s5_bytes:int, failed:int) -> int =
  let atlas_ok = atlas_sz > 0 ? 1 : 0 in
  let ok = (failed == 0 && stages == 5 && exec_ok == 5 && zero_libc == 5 && atlas_ok == 1) ? 1 : 0 in
  let w1 = ok == 1
    ? sys_write(1, "{\"ok\":true,\"stages\":", 20)
    : sys_write(1, "{\"ok\":false,\"stages\":", 21) in
  let w2 = sys_write_i64(1, stages) in
  let w3 = sys_write(1, ",\"execOk\":", 10) in
  let w4 = sys_write_i64(1, exec_ok) in
  let w5 = sys_write(1, ",\"zeroLibc\":", 12) in
  let w6 = sys_write_i64(1, zero_libc) in
  let w7 = atlas_ok == 1
    ? sys_write(1, ",\"atlasOk\":true,\"s1S5Bytes\":", 28)
    : sys_write(1, ",\"atlasOk\":false,\"s1S5Bytes\":", 29) in
  let w8 = sys_write_i64(1, s1_s5_bytes) in
  let w9 = sys_write(1, ",\"atlasBytes\":", 14) in
  let w10 = sys_write_i64(1, atlas_sz) in
  let w11 = sys_write(1, ",\"failed\":", 10) in
  let w12 = sys_write_i64(1, failed) in
  let w13 = sys_write(1, "}\n", 2) in
  let all_w = (w1 > 0 && w2 > 0 && w3 > 0 && w4 > 0 && w5 > 0 && w6 > 0 && w7 > 0 && w8 > 0 && w9 > 0 && w10 > 0 && w11 > 0 && w12 > 0 && w13 == 2) ? 1 : 0 in
  sys_exit((ok == 1 && all_w == 1) ? 0 : 1);

effect(openat, read, write, close, mmap, exit_group)
fn run_verify_gen(dfd:int, buf:int) -> int =
  dfd < 0 ? emit_summary(0, 0, 0, 0, 0, 6) :
  let r0 = check_elf_fd(sys_openat(dfd, "native-source-inventory-builder-linux.elf\0", 0, 0), buf) in
  let r1 = check_elf_fd(sys_openat(dfd, "native-source-inventory-resolver-linux.elf\0", 0, 0), buf) in
  let r2 = check_elf_fd(sys_openat(dfd, "native-record-projector-linux.elf\0", 0, 0), buf) in
  let r3 = check_elf_fd(sys_openat(dfd, "native-record-emitter-linux.elf\0", 0, 0), buf) in
  let r4 = check_elf_fd(sys_openat(dfd, "native-record-elf-linker-linux.elf\0", 0, 0), buf) in
  let asz = stat_reg_fd(sys_openat(dfd, "native-record-instruction-atlas.s32\0", 0, 0), buf) in
  let cl = sys_close(dfd) in
  let st = acc_checked(r0)+acc_checked(r1)+acc_checked(r2)+acc_checked(r3)+acc_checked(r4) in
  let eok = acc_exec(r0)+acc_exec(r1)+acc_exec(r2)+acc_exec(r3)+acc_exec(r4) in
  let zok = acc_zlib(r0)+acc_zlib(r1)+acc_zlib(r2)+acc_zlib(r3)+acc_zlib(r4) in
  let fl = acc_fail(r0)+acc_fail(r1)+acc_fail(r2)+acc_fail(r3)+acc_fail(r4)+(asz > 0 ? 0 : 1)+(cl == 0 ? 0 : 1) in
  let tb = acc_sz(r0)+acc_sz(r1)+acc_sz(r2)+acc_sz(r3)+acc_sz(r4) in
  emit_summary(st, eok, zok, asz, tb, fl);

effect(openat, read, write, close, mmap, exit_group)
fn bad_args(x:int) -> int =
  let w = sys_write(2, "{\"ok\":false,\"error\":\"bad args\"}\n", 32) in
  sys_exit(w >= 0 ? 2 : 2);

effect(openat, read, write, close, mmap, exit_group)
fn close_and_run(cfd:int, run_fd:int, buf:int) -> int =
  let c = sys_close(cfd) in
  run_verify_gen(c == 0 ? run_fd : (0 - 1), buf);

effect(openat, read, write, close, mmap, exit_group)
fn dispatch_sub(root_fd:int, buf:int) -> int =
  let dfd = sys_openat(root_fd, "selfhost-pure-gs/gen\0", 65536, 0) in
  root_fd >= 0 ? close_and_run(root_fd, dfd, buf) : run_verify_gen(dfd, buf);

effect(openat, read, write, close, mmap, exit_group)
fn dispatch_root(root_fd:int, buf:int) -> int =
  root_fd == 0 - 100 ? dispatch_sub(root_fd, buf) :
  root_fd < 0 ? run_verify_gen(0 - 1, buf) :
  let direct = sys_openat(root_fd, "native-source-inventory-builder-linux.elf\0", 0, 0) in
  direct >= 0 ? close_and_run(direct, root_fd, buf) :
  dispatch_sub(root_fd, buf);

fn is_eq_root(p:int) -> int =
  buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 114 &&
  buf_byte(p, 3) == 111 && buf_byte(p, 4) == 111 && buf_byte(p, 5) == 116 &&
  buf_byte(p, 6) == 0 ? 1 : 0;

fn is_eq_gen_dir(p:int) -> int =
  buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 103 &&
  buf_byte(p, 3) == 101 && buf_byte(p, 4) == 110 && buf_byte(p, 5) == 45 &&
  buf_byte(p, 6) == 100 && buf_byte(p, 7) == 105 && buf_byte(p, 8) == 114 &&
  buf_byte(p, 9) == 0 ? 1 : 0;

effect(openat, read, write, close, mmap, exit_group)
fn dispatch_pair(buf:int) -> int =
  let ok_rg = (is_eq_root(cli_argv_ptr(1)) == 1 && is_eq_gen_dir(cli_argv_ptr(3)) == 1) ? 1 : 0 in
  let ok_gr = (is_eq_gen_dir(cli_argv_ptr(1)) == 1 && is_eq_root(cli_argv_ptr(3)) == 1) ? 1 : 0 in
  (ok_rg == 0 && ok_gr == 0) ? bad_args(0) :
  let gptr = ok_rg == 1 ? cli_argv_ptr(4) : cli_argv_ptr(2) in
  let fd = sys_openat(0 - 100, gptr, 65536, 0) in
  fd == 0 - 20 ? bad_args(0) :
  dispatch_root(fd, buf);

effect(openat, read, write, close, mmap, exit_group)
fn dispatch_cli(ac:int, buf:int) -> int =
  ac == 1 ? dispatch_root(0 - 100, buf) :
  ac == 5 ? dispatch_pair(buf) :
  ac != 3 ? bad_args(0) :
  let fd = sys_openat(0 - 100, cli_argv_ptr(2), 65536, 0) in
  fd == 0 - 20 ? do_check_one(cli_argv_ptr(2), buf) :
  dispatch_root(fd, buf);

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(1) :
  dispatch_cli(cli_argc(), buf);
