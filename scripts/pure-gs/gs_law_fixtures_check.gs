fn rd_u16(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256;

fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + rd_u32(b, off + 4) * 4294967296;

fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v % 256) in
  let w1 = buf_set_byte(b, off + 1, (v / 256) % 256) in
  let w2 = buf_set_byte(b, off + 2, (v / 65536) % 256) in
  let w3 = buf_set_byte(b, off + 3, (v / 16777216) % 256) in
  w0 + w1 + w2 + w3;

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
  check_elf_hdr(buf, got);

effect(openat, read, write, close, mmap, exit_group)
fn do_check_one(path:int, buf:int) -> int =
  let zok = check_elf_fd(sys_openat(0 - 100, path, 0, 0), buf) in
  let w = zok == 1
    ? sys_write(1, "{\"ok\":true,\"zeroDep\":true}\n", 27)
    : sys_write(1, "{\"ok\":false,\"zeroDep\":false}\n", 29) in
  sys_exit((zok == 1 && w > 0) ? 0 : (w >= 0 ? 1 : 1));

fn classify_dir(b:int, p:int, i:int, fsz:int, c:int) -> int =
  (c == 35 || c == 10 || c == 13 || c == 32) ? 0 :
  (i + 5 <= fsz && rd_u32(b, p) == 1836412517 && buf_byte(b, p + 4) == 32) ? 1 :
  (i + 4 <= fsz && rd_u32(b, p) == 544694636) ? 2 :
  (i + 8 <= fsz && rd_u64(b, p) == 2338339511017433463) ? 3 :
  (i + 5 <= fsz && rd_u32(b, p) == 1701274725 && buf_byte(b, p + 4) == 32) ? 4 :
  (i + 9 <= fsz && rd_u64(b, p) == 8748083312707268468 && buf_byte(b, p + 8) == 32) ? 5 : 6;

fn bump_dir(b:int, kind:int) -> int =
  kind == 1 ? wr_u32(b, 4868, rd_u32(b, 4868) + 1) :
  kind == 2 ? wr_u32(b, 4872, rd_u32(b, 4872) + 1) :
  kind == 3 ? wr_u32(b, 4876, rd_u32(b, 4876) + 1) :
  kind == 4 ? wr_u32(b, 4880, rd_u32(b, 4880) + 1) :
  kind == 5 ? wr_u32(b, 4884, rd_u32(b, 4884) + 1) : 0;

fn law_step(acc:int, i:int, b:int) -> int =
  let fsz = rd_u32(b, 4864) in
  let p = 8192 + i in
  let c = buf_byte(b, p) in
  let bol = acc % 2 in
  let op = (acc / 2) % 1024 in
  let cp = (acc / 2048) % 1024 in
  let bad = (acc / 2097152) % 1024 in
  let kind = bol == 1 ? classify_dir(b, p, i, fsz, c) : 0 in
  let u = bump_dir(b, kind) in
  let nb = c == 10 ? 1 : 0 in
  let no = c == 123 ? op + 1 : op in
  let nc = c == 125 ? cp + 1 : cp in
  let nd = kind == 6 ? bad + 1 : bad in
  (u >= 0 ? 0 : 0) + nb + no * 2 + nc * 2048 + nd * 2097152;

effect(openat, read, close, mmap)
fn check_law_fd(fd:int, b:int) -> int =
  fd < 0 ? 1 :
  let fst = sys_fstat(fd, b) in
  let sz = fst == 0 ? rd_u64(b, 48) : 0 in
  let ok = (fst == 0 && sz > 0 && sz <= 65536) ? 1 : 0 in
  let got = ok == 1 ? sys_read(fd, b + 8192, sz) : 0 in
  let cl = sys_close(fd) in
  (ok == 0 || got != sz || cl != 0) ? 1 :
  let u0 = wr_u32(b, 4864, got) in
  let s = iterate(law_step, got + (u0 >= 0 ? 0 : 0), 1, b) in
  let op = (s / 2) % 1024 in
  let cp = (s / 2048) % 1024 in
  let bad = (s / 2097152) % 1024 in
  (op == cp && bad == 0) ? 0 : 1;

effect(openat, read, write, close, mmap, exit_group)
fn emit_law(checked:int, failed:int, b:int) -> int =
  let ok = (checked > 0 && failed == 0) ? 1 : 0 in
  let w0 = sys_write(1, "{\"ok\":", 6) in
  let w1 = ok == 1 ? sys_write(1, "true,\"checked\":", 15) : sys_write(1, "false,\"checked\":", 16) in
  let w2 = sys_write_i64(1, checked) in
  let w3 = sys_write(1, ",\"enums\":", 9) in
  let w4 = sys_write_i64(1, rd_u32(b, 4868)) in
  let w5 = sys_write(1, ",\"laws\":", 8) in
  let w6 = sys_write_i64(1, rd_u32(b, 4872)) in
  let w7 = sys_write(1, ",\"witnesses\":", 13) in
  let w8 = sys_write_i64(1, rd_u32(b, 4876)) in
  let w9 = sys_write(1, ",\"edges\":", 9) in
  let w10 = sys_write_i64(1, rd_u32(b, 4880)) in
  let w11 = sys_write(1, ",\"topo\":", 8) in
  let w12 = sys_write_i64(1, rd_u32(b, 4884)) in
  let w13 = sys_write(1, ",\"failed\":", 10) in
  let w14 = sys_write_i64(1, failed) in
  let w15 = sys_write(1, "}\n", 2) in
  let wok = (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15) > 0 ? 1 : 0 in
  sys_exit((ok == 1 && wok == 1) ? 0 : (wok >= 0 ? 1 : 1));

effect(openat, read, write, close, mmap, exit_group)
fn run_verify_dir(root_fd:int, b:int) -> int =
  let f0 = check_law_fd(sys_openat(root_fd, "selfhost-pure-gs/gates/pillar5-law-gate/fixtures/pass_core.law\0", 0, 0), b) in
  let f1 = check_law_fd(sys_openat(root_fd, "selfhost-pure-gs/gates/pillar5-law-gate/fixtures/fail_law_counterexample.law\0", 0, 0), b) in
  let cl = root_fd >= 0 ? sys_close(root_fd) : 0 in
  let failed = f0 + f1 + (cl == 0 ? 0 : 1) in
  emit_law(2, failed, b);

effect(openat, read, write, close, mmap, exit_group)
fn bad_args(x:int) -> int =
  let w = sys_write(2, "ERR: unknown argument\n", 22) in
  sys_exit(w >= 0 ? 2 : 2);

effect(openat, read, write, close, mmap, exit_group)
fn dispatch_cli(ac:int, b:int) -> int =
  ac == 1 ? run_verify_dir(0 - 100, b) :
  ac != 3 ? bad_args(0) :
  let fd = sys_openat(0 - 100, cli_argv_ptr(2), 65536, 0) in
  fd == 0 - 20 ? do_check_one(cli_argv_ptr(2), b) :
  run_verify_dir(fd, b);

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(81920) in
  b <= 0 ? sys_exit(1) :
  dispatch_cli(cli_argc(), b);
