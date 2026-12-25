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
fn check_fd(fd:int, buf:int) -> int =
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

fn acc_checked(r:int) -> int = r > 0 ? 1 : 0;
fn acc_exec(r:int) -> int = (r > 0 && ((r / 2) % 2) == 1) ? 1 : 0;
fn acc_zlib(r:int) -> int = (r > 0 && ((r / 4) % 2) == 1) ? 1 : 0;
fn acc_fail(r:int) -> int = r == 0 ? 1 : ((1 - acc_exec(r)) + (1 - acc_zlib(r)));
fn acc_sz(r:int) -> int = r > 0 ? r / 8 : 0;

effect(openat, read, write, close, mmap, exit_group)
fn do_check_one(path:int, buf:int) -> int =
  let r = check_fd(sys_openat(0 - 100, path, 0, 0), buf) in
  let zok = ((r / 4) % 2) == 1 ? 1 : 0 in
  let w = zok == 1
    ? sys_write(1, "{\"ok\":true,\"zeroDep\":true}\n", 27)
    : sys_write(1, "{\"ok\":false,\"zeroDep\":false}\n", 29) in
  sys_exit((zok == 1 && w > 0) ? 0 : 1);

effect(openat, read, write, close, mmap, exit_group)
fn emit_summary(checked:int, exec_ok:int, zero_libc:int, total_bytes:int, failed:int) -> int =
  let ok = (failed == 0 && checked == 13 && exec_ok == 13 && zero_libc == 13) ? 1 : 0 in
  let w1 = ok == 1
    ? sys_write(1, "{\"ok\":true,\"bins\":", 18)
    : sys_write(1, "{\"ok\":false,\"bins\":", 19) in
  let w2 = sys_write_i64(1, checked) in
  let w3 = sys_write(1, ",\"execOk\":", 10) in
  let w4 = sys_write_i64(1, exec_ok) in
  let w5 = sys_write(1, ",\"zeroLibc\":", 12) in
  let w6 = sys_write_i64(1, zero_libc) in
  let w7 = sys_write(1, ",\"totalBytes\":", 14) in
  let w8 = sys_write_i64(1, total_bytes) in
  let w9 = sys_write(1, ",\"failed\":", 10) in
  let w10 = sys_write_i64(1, failed) in
  let w11 = sys_write(1, "}\n", 2) in
  let all_w = (w1 > 0 && w2 > 0 && w3 > 0 && w4 > 0 && w5 > 0 && w6 > 0 && w7 > 0 && w8 > 0 && w9 > 0 && w10 > 0 && w11 == 2) ? 1 : 0 in
  sys_exit((ok == 1 && all_w == 1) ? 0 : 1);

effect(openat, read, write, close, mmap, exit_group)
fn run_verify_dir(root_fd:int, buf:int) -> int =
  let dfd = (root_fd >= 0 || root_fd == 0 - 100)
    ? sys_openat(root_fd, "selfhost-pure-gs/bin\0", 65536, 0)
    : (0 - 1) in
  let c_root = root_fd >= 0 ? sys_close(root_fd) : 0 in
  dfd < 0 ? emit_summary(0, 0, 0, 0, 13) :
  let r0  = check_fd(sys_openat(dfd, "gs_launcher_p2.elf\0", 0, 0), buf) in
  let r1  = check_fd(sys_openat(dfd, "gs_elf64_guard.elf\0", 0, 0), buf) in
  let r2  = check_fd(sys_openat(dfd, "gs_system_gate.elf\0", 0, 0), buf) in
  let r3  = check_fd(sys_openat(dfd, "gs_app_policy.elf\0", 0, 0), buf) in
  let r4  = check_fd(sys_openat(dfd, "gs_abi_guard.elf\0", 0, 0), buf) in
  let r5  = check_fd(sys_openat(dfd, "gs_cas_guard.elf\0", 0, 0), buf) in
  let r6  = check_fd(sys_openat(dfd, "gs_sha256.elf\0", 0, 0), buf) in
  let r7  = check_fd(sys_openat(dfd, "gs_core_util.elf\0", 0, 0), buf) in
  let r8  = check_fd(sys_openat(dfd, "gs_fs_ops.elf\0", 0, 0), buf) in
  let r9  = check_fd(sys_openat(dfd, "gs_mktemp.elf\0", 0, 0), buf) in
  let r10 = check_fd(sys_openat(dfd, "gs_pack_le.elf\0", 0, 0), buf) in
  let r11 = check_fd(sys_openat(dfd, "gs_env_exec.elf\0", 0, 0), buf) in
  let r12 = check_fd(sys_openat(dfd, "gs_od_read.elf\0", 0, 0), buf) in
  let cl  = sys_close(dfd) in
  let chk = acc_checked(r0)+acc_checked(r1)+acc_checked(r2)+acc_checked(r3)+acc_checked(r4)+acc_checked(r5)+acc_checked(r6)+acc_checked(r7)+acc_checked(r8)+acc_checked(r9)+acc_checked(r10)+acc_checked(r11)+acc_checked(r12) in
  let eok = acc_exec(r0)+acc_exec(r1)+acc_exec(r2)+acc_exec(r3)+acc_exec(r4)+acc_exec(r5)+acc_exec(r6)+acc_exec(r7)+acc_exec(r8)+acc_exec(r9)+acc_exec(r10)+acc_exec(r11)+acc_exec(r12) in
  let zok = acc_zlib(r0)+acc_zlib(r1)+acc_zlib(r2)+acc_zlib(r3)+acc_zlib(r4)+acc_zlib(r5)+acc_zlib(r6)+acc_zlib(r7)+acc_zlib(r8)+acc_zlib(r9)+acc_zlib(r10)+acc_zlib(r11)+acc_zlib(r12) in
  let fl  = acc_fail(r0)+acc_fail(r1)+acc_fail(r2)+acc_fail(r3)+acc_fail(r4)+acc_fail(r5)+acc_fail(r6)+acc_fail(r7)+acc_fail(r8)+acc_fail(r9)+acc_fail(r10)+acc_fail(r11)+acc_fail(r12) in
  let tb  = acc_sz(r0)+acc_sz(r1)+acc_sz(r2)+acc_sz(r3)+acc_sz(r4)+acc_sz(r5)+acc_sz(r6)+acc_sz(r7)+acc_sz(r8)+acc_sz(r9)+acc_sz(r10)+acc_sz(r11)+acc_sz(r12) in
  emit_summary(chk, eok, zok, tb, fl + (cl == 0 ? 0 : 1));

effect(openat, read, write, close, mmap, exit_group)
fn bad_args(x:int) -> int =
  let w = sys_write(2, "{\"ok\":false,\"error\":\"bad args\"}\n", 32) in
  sys_exit(w >= 0 ? 2 : 2);

effect(openat, read, write, close, mmap, exit_group)
fn dispatch_cli(ac:int, buf:int) -> int =
  ac == 1 ? run_verify_dir(0 - 100, buf) :
  ac != 3 ? bad_args(0) :
  let fd = sys_openat(0 - 100, cli_argv_ptr(2), 65536, 0) in
  fd == 0 - 20 ? do_check_one(cli_argv_ptr(2), buf) :
  run_verify_dir(fd, buf);

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let buf = sys_mmap_rw(8192) in
  buf <= 0 ? sys_exit(1) :
  dispatch_cli(cli_argc(), buf);
