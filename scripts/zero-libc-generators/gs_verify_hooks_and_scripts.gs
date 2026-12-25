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
  check_elf_hdr(buf, got);

effect(openat, read, write, close, mmap, exit_group)
fn do_check_one(path:int, buf:int) -> int =
  let zok = check_elf_fd(sys_openat(0 - 100, path, 0, 0), buf) in
  let w = zok == 1
    ? sys_write(1, "{\"ok\":true,\"zeroDep\":true}\n", 27)
    : sys_write(1, "{\"ok\":false,\"zeroDep\":false}\n", 29) in
  sys_exit((zok == 1 && w > 0) ? 0 : 1);

fn is_delim(c:int) -> int =
  (c == 32 || c == 9 || c == 124 || c == 59 || c == 38 || c == 40 || c == 41) ? 1 : 0;

fn is_forb_tok(b:int, tlen:int) -> int =
  let c0 = buf_byte(b, 128) in
  let c1 = buf_byte(b, 129) in
  let c2 = buf_byte(b, 130) in
  let c3 = buf_byte(b, 131) in
  let c4 = buf_byte(b, 132) in
  let c5 = buf_byte(b, 133) in
  let c6 = buf_byte(b, 134) in
  (tlen == 3 && c0 == 97 && c1 == 119 && c2 == 107) ? 1 :
  (tlen == 4 && c0 == 103 && c1 == 97 && c2 == 119 && c3 == 107) ? 1 :
  (tlen == 4 && c0 == 109 && c1 == 97 && c2 == 119 && c3 == 107) ? 1 :
  (tlen == 4 && c0 == 110 && c1 == 111 && c2 == 100 && c3 == 101) ? 1 :
  (tlen == 4 && c0 == 112 && c1 == 101 && c2 == 114 && c3 == 108) ? 1 :
  (tlen == 4 && c0 == 114 && c1 == 117 && c2 == 98 && c3 == 121) ? 1 :
  (tlen == 6 && c0 == 112 && c1 == 121 && c2 == 116 && c3 == 104 && c4 == 111 && c5 == 110) ? 1 :
  (tlen == 7 && c0 == 112 && c1 == 121 && c2 == 116 && c3 == 104 && c4 == 111 && c5 == 110 && c6 == 51) ? 1 : 0;

fn store_tok_byte(b:int, tlen:int, c:int) -> int =
  tlen < 8 ? (buf_set_byte(b, 128 + tlen, c) >= 0 ? tlen + 1 : tlen + 1) : 8;

fn scan_code_byte(b:int, c:int, tlen:int, hits:int) -> int =
  c == 10 ? (0 + 0 * 4 + (hits + (tlen > 0 ? is_forb_tok(b, tlen) : 0)) * 64) :
  is_delim(c) == 1 ? (2 + 0 * 4 + (hits + (tlen > 0 ? is_forb_tok(b, tlen) : 0)) * 64) :
  (2 + store_tok_byte(b, tlen, c) * 4 + hits * 64);

fn scan_step(acc:int, i:int, b:int) -> int =
  let c = buf_byte(b, 4096 + i) in
  let mode = acc % 4 in
  let tlen = (acc / 4) % 16 in
  let hits = acc / 64 in
  mode == 1 ? (c == 10 ? (hits * 64) : acc) :
  mode == 0 ? (
    (c == 32 || c == 9) ? acc :
    c == 10 ? acc :
    c == 35 ? (1 + hits * 64) :
    scan_code_byte(b, c, 0, hits)
  ) :
  scan_code_byte(b, c, tlen, hits);

fn scan_buf(b:int, sz:int) -> int =
  let acc = iterate(scan_step, sz, 0, b) in
  let mode = acc % 4 in
  let tlen = (acc / 4) % 16 in
  let hits = acc / 64 in
  hits + ((mode == 2 && tlen > 0) ? is_forb_tok(b, tlen) : 0);

fn is_posix_shebang(b:int, sz:int) -> int =
  let s1 = (sz >= 10
    && buf_byte(b, 4096) == 35 && buf_byte(b, 4097) == 33 && buf_byte(b, 4098) == 47
    && buf_byte(b, 4099) == 98 && buf_byte(b, 4100) == 105 && buf_byte(b, 4101) == 110
    && buf_byte(b, 4102) == 47 && buf_byte(b, 4103) == 115 && buf_byte(b, 4104) == 104
    && buf_byte(b, 4105) == 10) ? 1 : 0 in
  let s2 = (sz >= 18
    && buf_byte(b, 4096) == 35 && buf_byte(b, 4097) == 33 && buf_byte(b, 4098) == 47
    && buf_byte(b, 4099) == 117 && buf_byte(b, 4100) == 115 && buf_byte(b, 4101) == 114
    && buf_byte(b, 4102) == 47 && buf_byte(b, 4103) == 98 && buf_byte(b, 4104) == 105
    && buf_byte(b, 4105) == 110 && buf_byte(b, 4106) == 47 && buf_byte(b, 4107) == 101
    && buf_byte(b, 4108) == 110 && buf_byte(b, 4109) == 118 && buf_byte(b, 4110) == 32
    && buf_byte(b, 4111) == 115 && buf_byte(b, 4112) == 104 && buf_byte(b, 4113) == 10) ? 1 : 0 in
  (s1 == 1 || s2 == 1) ? 1 : 0;

effect(openat, read, close, mmap)
fn check_script_fd(fd:int, b:int) -> int =
  fd < 0 ? 0 :
  let fst = sys_fstat(fd, b) in
  let mode = fst == 0 ? rd_u32(b, 24) : 0 in
  let sz = fst == 0 ? rd_u64(b, 48) : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8 && sz > 0 && sz < 1040000) ? 1 : 0 in
  let got = is_reg == 1 ? sys_read(fd, b + 4096, sz) : 0 in
  let cl = sys_close(fd) in
  (is_reg == 0 || got != sz || cl != 0) ? 0 :
  let eok = ((mode % 2) == 1 || ((mode / 8) % 2) == 1 || ((mode / 64) % 2) == 1) ? 1 : 0 in
  let sok = is_posix_shebang(b, sz) in
  let hits = scan_buf(b, sz) in
  1 + eok * 2 + sok * 4 + (hits > 0 ? 8 : 0) + hits * 16 + sz * 1048576;

fn res_chk(r:int) -> int = r > 0 ? 1 : 0;
fn res_eok(r:int) -> int = (r > 0 && ((r / 2) % 2) == 1) ? 1 : 0;
fn res_sok(r:int) -> int = (r > 0 && ((r / 4) % 2) == 1) ? 1 : 0;
fn res_hits(r:int) -> int = r > 0 ? ((r / 16) % 65536) : 0;
fn res_fail(r:int) -> int = r == 0 ? 1 : ((1 - res_eok(r)) + (1 - res_sok(r)) + ((res_hits(r) > 0) ? 1 : 0));
fn res_sz(r:int) -> int = r > 0 ? (r / 1048576) : 0;

effect(openat, read, write, close, mmap, exit_group)
fn emit_summary(checked:int, exec_ok:int, sb_ok:int, forb:int, total_bytes:int, failed:int) -> int =
  let ok = (failed == 0 && checked == 7 && exec_ok == 7 && sb_ok == 7 && forb == 0) ? 1 : 0 in
  let w1 = ok == 1
    ? sys_write(1, "{\"ok\":true,\"scripts\":", 21)
    : sys_write(1, "{\"ok\":false,\"scripts\":", 22) in
  let w2 = sys_write_i64(1, checked) in
  let w3 = sys_write(1, ",\"execOk\":", 10) in
  let w4 = sys_write_i64(1, exec_ok) in
  let w5 = sys_write(1, ",\"shebangOk\":", 13) in
  let w6 = sys_write_i64(1, sb_ok) in
  let w7 = sys_write(1, ",\"forbiddenTools\":", 18) in
  let w8 = sys_write_i64(1, forb) in
  let w9 = sys_write(1, ",\"totalBytes\":", 14) in
  let w10 = sys_write_i64(1, total_bytes) in
  let w11 = sys_write(1, ",\"failed\":", 10) in
  let w12 = sys_write_i64(1, failed) in
  let w13 = sys_write(1, "}\n", 2) in
  let all_w = (w1 > 0 && w2 > 0 && w3 > 0 && w4 > 0 && w5 > 0 && w6 > 0 && w7 > 0 && w8 > 0 && w9 > 0 && w10 > 0 && w11 > 0 && w12 > 0 && w13 == 2) ? 1 : 0 in
  sys_exit((ok == 1 && all_w == 1) ? 0 : 1);

effect(openat, read, write, close, mmap, exit_group)
fn run_verify_dir(root_fd:int, b:int) -> int =
  let valid = (root_fd >= 0 || root_fd == 0 - 100) ? 1 : 0 in
  let r0 = valid == 1 ? check_script_fd(sys_openat(root_fd, "scripts/verify-pure-gs-revolution.sh\0", 0, 0), b) : 0 in
  let r1 = valid == 1 ? check_script_fd(sys_openat(root_fd, "scripts/gs-run.sh\0", 0, 0), b) : 0 in
  let r2 = valid == 1 ? check_script_fd(sys_openat(root_fd, "scripts/gs-land.sh\0", 0, 0), b) : 0 in
  let r3 = valid == 1 ? check_script_fd(sys_openat(root_fd, "scripts/gs-self-test.sh\0", 0, 0), b) : 0 in
  let r4 = valid == 1 ? check_script_fd(sys_openat(root_fd, "scripts/gs-doctor.sh\0", 0, 0), b) : 0 in
  let r5 = valid == 1 ? check_script_fd(sys_openat(root_fd, "scripts/build-pure-gs.sh\0", 0, 0), b) : 0 in
  let r6 = valid == 1 ? check_script_fd(sys_openat(root_fd, ".githooks/pre-commit\0", 0, 0), b) : 0 in
  let cl = root_fd >= 0 ? sys_close(root_fd) : 0 in
  let chk = res_chk(r0)+res_chk(r1)+res_chk(r2)+res_chk(r3)+res_chk(r4)+res_chk(r5)+res_chk(r6) in
  let eok = res_eok(r0)+res_eok(r1)+res_eok(r2)+res_eok(r3)+res_eok(r4)+res_eok(r5)+res_eok(r6) in
  let sok = res_sok(r0)+res_sok(r1)+res_sok(r2)+res_sok(r3)+res_sok(r4)+res_sok(r5)+res_sok(r6) in
  let frb = res_hits(r0)+res_hits(r1)+res_hits(r2)+res_hits(r3)+res_hits(r4)+res_hits(r5)+res_hits(r6) in
  let fl  = res_fail(r0)+res_fail(r1)+res_fail(r2)+res_fail(r3)+res_fail(r4)+res_fail(r5)+res_fail(r6)+(cl == 0 ? 0 : 1) in
  let tb  = res_sz(r0)+res_sz(r1)+res_sz(r2)+res_sz(r3)+res_sz(r4)+res_sz(r5)+res_sz(r6) in
  emit_summary(chk, eok, sok, frb, tb, fl);

effect(openat, read, write, close, mmap, exit_group)
fn bad_args(x:int) -> int =
  let w = sys_write(2, "{\"ok\":false,\"error\":\"bad args\"}\n", 32) in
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
  let b = sys_mmap_rw(1048576) in
  b <= 0 ? sys_exit(1) :
  dispatch_cli(cli_argc(), b);
