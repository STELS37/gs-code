fn rd_u16(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256;

fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  w0 + w1 + w2 + w3;

fn wr_u64(b:int, off:int, v:int) -> int =
  let w0 = wr_u32(b, off, v & 4294967295) in
  let w1 = wr_u32(b, off + 4, (v >> 32) & 4294967295) in
  w0 + w1;

fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + (rd_u32(b, off + 4) << 32);

fn cstr_len_step(acc:int, i:int, p:int) -> int =
  (acc & 1) == 1 ? acc :
  buf_byte(p, i) == 0 ? (acc + 1) :
  (acc + 2);

fn cstr_len(p:int) -> int =
  iterate(cstr_len_step, 512, 0, p) / 2;

fn parse_u_step(acc:int, i:int, p:int) -> int =
  let c = buf_byte(p, i) in
  (c < 48 || c > 57) ? acc :
  acc * 10 + (c - 48);

fn parse_u(p:int) -> int =
  let n = cstr_len(p) in
  iterate(parse_u_step, n, 0, p);

fn match_sig(b:int, off:int) -> int =
  (buf_byte(b, off) == 32 &&
   buf_byte(b, off + 1) == 0 &&
   buf_byte(b, off + 2) == 0 &&
   buf_byte(b, off + 3) == 0 &&
   buf_byte(b, off + 4) == 4 &&
   buf_byte(b, off + 5) == 0 &&
   buf_byte(b, off + 6) == 0 &&
   buf_byte(b, off + 7) == 0 &&
   buf_byte(b, off + 8) == 21 &&
   buf_byte(b, off + 9) == 0 &&
   buf_byte(b, off + 10) == 1 &&
   buf_byte(b, off + 11) == 0 &&
   buf_byte(b, off + 12) == 62 &&
   buf_byte(b, off + 13) == 0 &&
   buf_byte(b, off + 14) == 0 &&
   buf_byte(b, off + 15) == 192) ? 1 : 0;

fn find_sig_step(acc:int, i:int, ctx:int) -> int =
  acc != 0 ? acc :
  let b = rd_u64(ctx, 0) in
  match_sig(b, i) == 1 ? (i + 1) : 0;

fn find_bpf(b:int, sz:int, ctx:int) -> int =
  sz < 16 ? (0 - 1) :
  let u0 = wr_u64(ctx, 0, b) in
  let r = iterate(find_sig_step, sz - 15 + u0 * 0, 0, ctx) in
  r == 0 ? (0 - 1) : (r - 1);

fn bpf_step(acc:int, step_i:int, ctx:int) -> int =
  let done = acc & 1 in
  done != 0 ? acc :
  let pc = (acc >> 1) & 65535 in
  let n_insns = rd_u64(ctx, 16) in
  pc >= n_insns ? (1 + (4294967294 << 1)) :
  let bpf = rd_u64(ctx, 0) in
  let sd = rd_u64(ctx, 8) in
  let reg_a = rd_u64(ctx, 24) in
  let reg_x = rd_u64(ctx, 32) in
  let off = bpf + pc * 8 in
  let code = rd_u16(off, 0) in
  let jt = buf_byte(off, 2) in
  let jf = buf_byte(off, 3) in
  let k = rd_u32(off, 4) in
  let next_pc = pc + 1 in
  let w_ld = code == 32 ? wr_u64(ctx, 24, rd_u32(sd, k)) : 0 in
  let w_ldx = code == 33 ? wr_u64(ctx, 32, rd_u32(sd, k)) : 0 in
  let w_and = code == 84 ? wr_u64(ctx, 24, (reg_a & k) & 4294967295) : 0 in
  let w_or = code == 68 ? wr_u64(ctx, 24, (reg_a | k) & 4294967295) : 0 in
  let w_rsh = code == 116 ? wr_u64(ctx, 24, (reg_a >> (k & 31)) & 4294967295) : 0 in
  let w_lsh = code == 100 ? wr_u64(ctx, 24, (reg_a << (k & 31)) & 4294967295) : 0 in
  let w_add = code == 4 ? wr_u64(ctx, 24, (reg_a + k) & 4294967295) : 0 in
  let w_sub = code == 20 ? wr_u64(ctx, 24, (reg_a - k) & 4294967295) : 0 in
  let touch = (w_ld + w_ldx + w_and + w_or + w_rsh + w_lsh + w_add + w_sub) * 0 in
  code == 6 ? (1 + (k << 1) + touch) :
  code == 22 ? (1 + ((reg_a & 4294967295) << 1) + touch) :
  code == 5 ? (((next_pc + k) << 1) + touch) :
  code == 21 ? (((next_pc + (reg_a == k ? jt : jf)) << 1) + touch) :
  code == 37 ? (((next_pc + (reg_a > k ? jt : jf)) << 1) + touch) :
  code == 53 ? (((next_pc + (reg_a >= k ? jt : jf)) << 1) + touch) :
  code == 69 ? (((next_pc + ((reg_a & k) != 0 ? jt : jf)) << 1) + touch) :
  code == 2 ? (let _st = wr_u32(ctx, 64 + (k & 15) * 4, reg_a) in ((next_pc << 1) + _st * 0)) :
  code == 3 ? (let _sx = wr_u32(ctx, 64 + (k & 15) * 4, reg_x) in ((next_pc << 1) + _sx * 0)) :
  code == 96 ? (let _lm = wr_u64(ctx, 24, rd_u32(ctx, 64 + (k & 15) * 4)) in ((next_pc << 1) + _lm * 0)) :
  code == 97 ? (let _lx = wr_u64(ctx, 32, rd_u32(ctx, 64 + (k & 15) * 4)) in ((next_pc << 1) + _lx * 0)) :
  code == 0 ? (let _li = wr_u64(ctx, 24, k) in ((next_pc << 1) + _li * 0)) :
  ((next_pc << 1) + touch);

fn eval_bpf(bpf:int, n_insns:int, nr:int, a0:int, a1:int, a2:int, sd:int, ctx:int) -> int =
  let w0 = wr_u32(sd, 0, nr) in
  let w1 = wr_u32(sd, 4, 3221225534) in
  let w2 = wr_u64(sd, 8, 0) in
  let w3 = wr_u64(sd, 16, a0) in
  let w4 = wr_u64(sd, 24, a1) in
  let w5 = wr_u64(sd, 32, a2) in
  let w6 = wr_u64(sd, 40, 0) in
  let w7 = wr_u64(sd, 48, 0) in
  let w8 = wr_u64(sd, 56, 0) in
  let u0 = wr_u64(ctx, 0, bpf) in
  let u1 = wr_u64(ctx, 8, sd) in
  let u2 = wr_u64(ctx, 16, n_insns) in
  let u3 = wr_u64(ctx, 24, 0) in
  let u4 = wr_u64(ctx, 32, 0) in
  let r = iterate(bpf_step, 512 + (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + u0 + u1 + u2 + u3 + u4) * 0, 0, ctx) in
  let ret = (r >> 1) & 4294967295 in
  ret == 2147418112 ? 1 :
  (ret == 0 || ret == 2147483648) ? 2 :
  0;

effect(openat, read, close, mmap)
fn load_elf(path:int, meta:int, dst:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let fst = sys_fstat(fd, meta) in
  let sz = fst == 0 ? rd_u64(meta, 48) : 0 in
  let want = sz < cap ? sz : cap in
  let got = (fst == 0 && want > 0) ? sys_read(fd, dst, want) : 0 in
  let cl = sys_close(fd) in
  (fst != 0 || cl != 0 || got < 0) ? (0 - 1) : got;

effect(write)
fn chk_fs_ro(b_ro:int, n_ro:int, sd:int, ctx:int) -> int =
  let r1 = eval_bpf(b_ro, n_ro, 257, 0 - 100, 0, 131072, sd, ctx) == 1 ? 1 : 0 in
  let w1 = r1 == 1 ? sys_write(1, "PASS: BPF fs_ro allow openat(O_RDONLY|O_NOFOLLOW)\n", 50) : sys_write(1, "FAIL: BPF fs_ro allow openat(O_RDONLY|O_NOFOLLOW)\n", 50) in
  let r2 = eval_bpf(b_ro, n_ro, 257, 0 - 100, 0, 0, sd, ctx) == 2 ? 1 : 0 in
  let w2 = r2 == 1 ? sys_write(1, "PASS: BPF fs_ro kill openat(no O_NOFOLLOW)\n", 43) : sys_write(1, "FAIL: BPF fs_ro kill openat(no O_NOFOLLOW)\n", 43) in
  let r3 = eval_bpf(b_ro, n_ro, 257, 0 - 100, 0, 131073, sd, ctx) == 2 ? 1 : 0 in
  let w3 = r3 == 1 ? sys_write(1, "PASS: BPF fs_ro kill openat(O_WRONLY|O_NOFOLLOW)\n", 49) : sys_write(1, "FAIL: BPF fs_ro kill openat(O_WRONLY|O_NOFOLLOW)\n", 49) in
  let r4 = eval_bpf(b_ro, n_ro, 41, 2, 1, 0, sd, ctx) == 2 ? 1 : 0 in
  let w4 = r4 == 1 ? sys_write(1, "PASS: BPF fs_ro kill socket(AF_INET)\n", 37) : sys_write(1, "FAIL: BPF fs_ro kill socket(AF_INET)\n", 37) in
  let r5 = eval_bpf(b_ro, n_ro, 59, 0, 0, 0, sd, ctx) == 2 ? 1 : 0 in
  let w5 = r5 == 1 ? sys_write(1, "PASS: BPF fs_ro kill execve\n", 28) : sys_write(1, "FAIL: BPF fs_ro kill execve\n", 28) in
  let r6 = eval_bpf(b_ro, n_ro, 3, 99, 0, 0, sd, ctx) == 1 ? 1 : 0 in
  let w6 = r6 == 1 ? sys_write(1, "PASS: BPF fs_ro allow close(99)\n", 32) : sys_write(1, "FAIL: BPF fs_ro allow close(99)\n", 32) in
  r1 + r2 + r3 + r4 + r5 + r6 + (w1 + w2 + w3 + w4 + w5 + w6) * 0;

effect(write)
fn chk_net_tm_mm(b_nt:int, n_nt:int, b_tm:int, n_tm:int, b_mm:int, n_mm:int, sd:int, ctx:int) -> int =
  let r07 = eval_bpf(b_nt, n_nt, 41, 2, 1, 0, sd, ctx) == 1 ? 1 : 0 in
  let w07 = r07 == 1 ? sys_write(1, "PASS: BPF net_tcp allow socket(AF_INET)\n", 40) : sys_write(1, "FAIL: BPF net_tcp allow socket(AF_INET)\n", 40) in
  let r08 = eval_bpf(b_nt, n_nt, 41, 1, 1, 0, sd, ctx) == 2 ? 1 : 0 in
  let w08 = r08 == 1 ? sys_write(1, "PASS: BPF net_tcp kill socket(AF_UNIX)\n", 39) : sys_write(1, "FAIL: BPF net_tcp kill socket(AF_UNIX)\n", 39) in
  let r09 = eval_bpf(b_nt, n_nt, 257, 0 - 100, 0, 131072, sd, ctx) == 2 ? 1 : 0 in
  let w09 = r09 == 1 ? sys_write(1, "PASS: BPF net_tcp kill openat(O_RDONLY|O_NOFOLLOW)\n", 51) : sys_write(1, "FAIL: BPF net_tcp kill openat(O_RDONLY|O_NOFOLLOW)\n", 51) in
  let r10 = eval_bpf(b_nt, n_nt, 232, 0 - 1, 0, 0, sd, ctx) == 1 ? 1 : 0 in
  let w10 = r10 == 1 ? sys_write(1, "PASS: BPF net_tcp allow epoll_wait\n", 35) : sys_write(1, "FAIL: BPF net_tcp allow epoll_wait\n", 35) in
  let r11 = eval_bpf(b_tm, n_tm, 228, 1, 0, 0, sd, ctx) == 1 ? 1 : 0 in
  let w11 = r11 == 1 ? sys_write(1, "PASS: BPF time allow clock_gettime(MONOTONIC)\n", 46) : sys_write(1, "FAIL: BPF time allow clock_gettime(MONOTONIC)\n", 46) in
  let r12 = eval_bpf(b_tm, n_tm, 228, 99, 0, 0, sd, ctx) == 2 ? 1 : 0 in
  let w12 = r12 == 1 ? sys_write(1, "PASS: BPF time kill clock_gettime(99)\n", 38) : sys_write(1, "FAIL: BPF time kill clock_gettime(99)\n", 38) in
  let r13 = eval_bpf(b_mm, n_mm, 11, 0, 0, 0, sd, ctx) == 1 ? 1 : 0 in
  let w13 = r13 == 1 ? sys_write(1, "PASS: BPF mem allow munmap\n", 27) : sys_write(1, "FAIL: BPF mem allow munmap\n", 27) in
  let r14 = eval_bpf(b_mm, n_mm, 41, 2, 1, 0, sd, ctx) == 2 ? 1 : 0 in
  let w14 = r14 == 1 ? sys_write(1, "PASS: BPF mem kill socket(AF_INET)\n", 35) : sys_write(1, "FAIL: BPF mem kill socket(AF_INET)\n", 35) in
  r07 + r08 + r09 + r10 + r11 + r12 + r13 + r14 + (w07 + w08 + w09 + w10 + w11 + w12 + w13 + w14) * 0;

effect(openat, read, write, close, mmap, exit_group)
fn run_all(p_ro:int, p_nt:int, p_tm:int, p_mm:int, n_ro:int, n_nt:int, n_tm:int, n_mm:int) -> int =
  let meta = sys_mmap_rw(4096) in
  let ctx = sys_mmap_rw(4096) in
  let sd = sys_mmap_rw(4096) in
  let cap = 262144 in
  let e_ro = sys_mmap_rw(cap) in
  let e_nt = sys_mmap_rw(cap) in
  let e_tm = sys_mmap_rw(cap) in
  let e_mm = sys_mmap_rw(cap) in
  let sz_ro = load_elf(p_ro, meta, e_ro, cap) in
  let off_ro = sz_ro > 0 ? find_bpf(e_ro, sz_ro, ctx) : (0 - 1) in
  let sz_nt = load_elf(p_nt, meta, e_nt, cap) in
  let off_nt = sz_nt > 0 ? find_bpf(e_nt, sz_nt, ctx) : (0 - 1) in
  let sz_tm = load_elf(p_tm, meta, e_tm, cap) in
  let off_tm = sz_tm > 0 ? find_bpf(e_tm, sz_tm, ctx) : (0 - 1) in
  let sz_mm = load_elf(p_mm, meta, e_mm, cap) in
  let off_mm = sz_mm > 0 ? find_bpf(e_mm, sz_mm, ctx) : (0 - 1) in
  (off_ro < 0 || off_nt < 0 || off_tm < 0 || off_mm < 0) ? sys_exit(2) :
  let passed = chk_fs_ro(e_ro + off_ro, n_ro, sd, ctx) + chk_net_tm_mm(e_nt + off_nt, n_nt, e_tm + off_tm, n_tm, e_mm + off_mm, n_mm, sd, ctx) in
  let failed = 14 - passed in
  let s0 = sys_write(1, "BPF_RUNTIME_SUBSUITE pass=", 26) in
  let s1 = sys_write_i64(1, passed) in
  let s2 = sys_write(1, " fail=", 6) in
  let s3 = sys_write_i64(1, failed) in
  let s4 = sys_write(1, "\n", 1) in
  sys_exit((failed == 0 && (s0 + s1 + s2 + s3 + s4) > 0) ? 0 : 1);

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let argc = cli_argc() in
  argc < 9 ? sys_exit(2) :
  let p_ro = cli_argv_ptr(1) in
  let p_nt = cli_argv_ptr(2) in
  let p_tm = cli_argv_ptr(3) in
  let p_mm = cli_argv_ptr(4) in
  let n_ro = parse_u(cli_argv_ptr(5)) in
  let n_nt = parse_u(cli_argv_ptr(6)) in
  let n_tm = parse_u(cli_argv_ptr(7)) in
  let n_mm = parse_u(cli_argv_ptr(8)) in
  run_all(p_ro, p_nt, p_tm, p_mm, n_ro, n_nt, n_tm, n_mm);
