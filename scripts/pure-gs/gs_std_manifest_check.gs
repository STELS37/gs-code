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

fn copy_step(acc:int, i:int, b:int) -> int =
  let src = rd_u32(b, 4864) in
  let w = buf_set_byte(b, 4352 + i, buf_byte(b, src + i)) in
  acc + w * 0;

effect(openat, close, mmap)
fn check_rel_exists(root_fd:int, b:int, s:int, e:int) -> int =
  let len = e - s in
  (len <= 0 || len >= 250) ? 0 :
  let u = wr_u32(b, 4864, s) in
  let c0 = iterate(copy_step, len + u * 0, 0, b) in
  let z0 = buf_set_byte(b, 4352 + len, 0) in
  let fd = sys_openat(root_fd, b + 4352 + (c0 + z0) * 0, 0, 0) in
  fd < 0 ? 0 :
  let cl = sys_close(fd) in
  cl == 0 ? 1 : 0;

effect(openat, close, mmap)
fn scan_step(acc:int, i:int, b:int) -> int =
  let raw_rfd = rd_u32(b, 4868) in
  let root_fd = raw_rfd == 999999 ? (0 - 100) : raw_rfd in
  let p = 8192 + i in
  let c = buf_byte(b, p) in
  let state = acc % 16 in
  let col2s = (acc / 16) % 1048576 in
  let checked = (acc / 16777216) % 65536 in
  let missing = acc / 1099511627776 in
  state == 0 ? (
    c == 35 ? (3 + 0 * 16 + checked * 16777216 + missing * 1099511627776) :
    (c == 10 || c == 13) ? acc :
    c == 9 ? (2 + (p + 1) * 16 + checked * 16777216 + missing * 1099511627776) :
    (1 + 0 * 16 + checked * 16777216 + missing * 1099511627776)
  ) :
  state == 1 ? (
    c == 9 ? (2 + (p + 1) * 16 + checked * 16777216 + missing * 1099511627776) :
    c == 10 ? (0 + 0 * 16 + checked * 16777216 + missing * 1099511627776) :
    acc
  ) :
  state == 2 ? (
    (c == 9 || c == 10 || c == 13) ? (
      let ok = check_rel_exists(root_fd, b, col2s, p) in
      let nchk = checked + 1 in
      let nmiss = missing + (ok == 1 ? 0 : 1) in
      let nst = c == 10 ? 0 : 3 in
      nst + 0 * 16 + nchk * 16777216 + nmiss * 1099511627776
    ) : acc
  ) : (
    c == 10 ? (0 + 0 * 16 + checked * 16777216 + missing * 1099511627776) : acc
  );

effect(openat, read, write, close, mmap, exit_group)
fn emit_manifest(checked:int, missing:int) -> int =
  let ok = (checked > 0 && missing == 0) ? 1 : 0 in
  let w0 = sys_write(1, "{\"ok\":", 6) in
  let w1 = ok == 1 ? sys_write(1, "true,\"checked\":", 15) : sys_write(1, "false,\"checked\":", 16) in
  let w2 = sys_write_i64(1, checked) in
  let w3 = sys_write(1, ",\"missing\":", 11) in
  let w4 = sys_write_i64(1, missing) in
  let w5 = sys_write(1, "}\n", 2) in
  let wok = (w0 + w1 + w2 + w3 + w4 + w5) > 0 ? 1 : 0 in
  sys_exit((ok == 1 && wok == 1) ? 0 : (wok >= 0 ? 1 : 1));

effect(openat, read, write, close, mmap, exit_group)
fn run_verify_dir(root_fd:int, b:int) -> int =
  let fd = sys_openat(root_fd, "std/manifest.tsv\0", 0, 0) in
  fd < 0 ? (
    let cl = root_fd >= 0 ? sys_close(root_fd) : 0 in
    let w = sys_write(1, "{\"ok\":false,\"checked\":0,\"missing\":1}\n", 37) in
    sys_exit((w + cl) >= 0 ? 1 : 1)
  ) :
  let fst = sys_fstat(fd, b) in
  let sz = fst == 0 ? rd_u64(b, 48) : 0 in
  let ok = (fst == 0 && sz > 0 && sz <= 131072) ? 1 : 0 in
  let got = ok == 1 ? sys_read(fd, b + 8192, sz) : 0 in
  let cl = sys_close(fd) in
  (ok == 0 || got != sz || cl != 0) ? (
    let cr = root_fd >= 0 ? sys_close(root_fd) : 0 in
    let w = sys_write(1, "{\"ok\":false,\"checked\":0,\"missing\":1}\n", 37) in
    sys_exit((w + cr) >= 0 ? 1 : 1)
  ) :
  let u = wr_u32(b, 4868, root_fd < 0 ? 999999 : root_fd) in
  let res = iterate(scan_step, got + u * 0, 0, b) in
  let cr = root_fd >= 0 ? sys_close(root_fd) : 0 in
  let checked = (res / 16777216) % 65536 in
  let missing = (res / 1099511627776) + (cr == 0 ? 0 : 1) in
  emit_manifest(checked, missing);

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
  let b = sys_mmap_rw(147456) in
  b <= 0 ? sys_exit(1) :
  dispatch_cli(cli_argc(), b);
