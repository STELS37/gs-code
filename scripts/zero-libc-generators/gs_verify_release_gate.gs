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

fn gs_doc_step(acc:int, i:int, b:int) -> int =
  acc == 1 ? 1 :
  (buf_byte(b, 256 + i) == 60 && buf_byte(b, 257 + i) == 33 && buf_byte(b, 258 + i) == 45 && buf_byte(b, 259 + i) == 45
    && buf_byte(b, 260 + i) == 32 && buf_byte(b, 261 + i) == 71 && buf_byte(b, 262 + i) == 101 && buf_byte(b, 263 + i) == 110
    && buf_byte(b, 264 + i) == 101 && buf_byte(b, 265 + i) == 114 && buf_byte(b, 266 + i) == 97 && buf_byte(b, 267 + i) == 116
    && buf_byte(b, 268 + i) == 101 && buf_byte(b, 269 + i) == 100 && buf_byte(b, 270 + i) == 32 && buf_byte(b, 271 + i) == 98
    && buf_byte(b, 272 + i) == 121 && buf_byte(b, 273 + i) == 32 && buf_byte(b, 274 + i) == 71 && buf_byte(b, 275 + i) == 83
    && buf_byte(b, 276 + i) == 32 && buf_byte(b, 277 + i) == 67 && buf_byte(b, 278 + i) == 111 && buf_byte(b, 279 + i) == 100
    && buf_byte(b, 280 + i) == 101 && buf_byte(b, 281 + i) == 46) ? 1 : 0;

fn check_marker_gs_doc(b:int, got:int) -> int =
  got < 26 ? 0 :
  iterate(gs_doc_step, got - 25, 0, b);

fn vision_step(acc:int, i:int, b:int) -> int =
  acc == 1 ? 1 :
  (buf_byte(b, 256 + i) == 60 && buf_byte(b, 257 + i) == 33 && buf_byte(b, 258 + i) == 45 && buf_byte(b, 259 + i) == 45
    && buf_byte(b, 260 + i) == 32 && buf_byte(b, 261 + i) == 71 && buf_byte(b, 262 + i) == 101 && buf_byte(b, 263 + i) == 110
    && buf_byte(b, 264 + i) == 101 && buf_byte(b, 265 + i) == 114 && buf_byte(b, 266 + i) == 97 && buf_byte(b, 267 + i) == 116
    && buf_byte(b, 268 + i) == 101 && buf_byte(b, 269 + i) == 100 && buf_byte(b, 270 + i) == 32 && buf_byte(b, 271 + i) == 102
    && buf_byte(b, 272 + i) == 114 && buf_byte(b, 273 + i) == 111 && buf_byte(b, 274 + i) == 109 && buf_byte(b, 275 + i) == 32
    && buf_byte(b, 276 + i) == 100 && buf_byte(b, 277 + i) == 111 && buf_byte(b, 278 + i) == 99 && buf_byte(b, 279 + i) == 115
    && buf_byte(b, 280 + i) == 47 && buf_byte(b, 281 + i) == 118 && buf_byte(b, 282 + i) == 105 && buf_byte(b, 283 + i) == 115
    && buf_byte(b, 284 + i) == 105 && buf_byte(b, 285 + i) == 111 && buf_byte(b, 286 + i) == 110) ? 1 : 0;

fn check_marker_vision(b:int, got:int) -> int =
  got < 31 ? 0 :
  iterate(vision_step, got - 30, 0, b);

fn agent_step(acc:int, i:int, b:int) -> int =
  acc == 1 ? 1 :
  (buf_byte(b, 256 + i) == 34 && buf_byte(b, 257 + i) == 115 && buf_byte(b, 258 + i) == 99
    && buf_byte(b, 259 + i) == 104 && buf_byte(b, 260 + i) == 101 && buf_byte(b, 261 + i) == 109
    && buf_byte(b, 262 + i) == 97 && buf_byte(b, 263 + i) == 34 && buf_byte(b, 264 + i) == 58
    && buf_byte(b, 265 + i) == 32 && buf_byte(b, 266 + i) == 34 && buf_byte(b, 267 + i) == 103
    && buf_byte(b, 268 + i) == 115 && buf_byte(b, 269 + i) == 45 && buf_byte(b, 270 + i) == 99
    && buf_byte(b, 271 + i) == 111 && buf_byte(b, 272 + i) == 100 && buf_byte(b, 273 + i) == 101
    && buf_byte(b, 274 + i) == 47 && buf_byte(b, 275 + i) == 97 && buf_byte(b, 276 + i) == 103
    && buf_byte(b, 277 + i) == 101 && buf_byte(b, 278 + i) == 110 && buf_byte(b, 279 + i) == 116
    && buf_byte(b, 280 + i) == 45 && buf_byte(b, 281 + i) == 103 && buf_byte(b, 282 + i) == 117
    && buf_byte(b, 283 + i) == 105 && buf_byte(b, 284 + i) == 100 && buf_byte(b, 285 + i) == 101
    && buf_byte(b, 286 + i) == 45 && buf_byte(b, 287 + i) == 118 && buf_byte(b, 288 + i) == 49
    && buf_byte(b, 289 + i) == 34) ? 1 : 0;

fn check_marker_agent(b:int, got:int) -> int =
  got < 34 ? 0 :
  iterate(agent_step, got - 33, 0, b);

effect(openat, read, close, mmap)
fn check_doc_fd(fd:int, b:int, kind:int) -> int =
  fd < 0 ? 0 :
  let fst = sys_fstat(fd, b) in
  let mode = fst == 0 ? rd_u32(b, 24) : 0 in
  let sz = fst == 0 ? rd_u64(b, 48) : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8 && sz > 0) ? 1 : 0 in
  let want = sz < 256 ? sz : 256 in
  let got = is_reg == 1 ? sys_read(fd, b + 256, want) : 0 in
  let cl = sys_close(fd) in
  (is_reg == 0 || got <= 0 || cl != 0) ? 0 :
  kind == 0 ? check_marker_agent(b, got) :
  kind == 1 ? check_marker_vision(b, got) :
  check_marker_gs_doc(b, got);

effect(openat, read, close, mmap)
fn count_elfs_ok(root_fd:int, b:int) -> int =
  let e0 = check_elf_fd(sys_openat(root_fd, "src/generated/gs-native-linux.elf\0", 0, 0), b) in
  let e1 = check_elf_fd(sys_openat(root_fd, "selfhost-pure-gs/bin/gs_launcher_p2.elf\0", 0, 0), b) in
  let e2 = check_elf_fd(sys_openat(root_fd, "selfhost-pure-gs/bin/gs_driver_p3.elf\0", 0, 0), b) in
  let e3 = check_elf_fd(sys_openat(root_fd, "selfhost-pure-gs/gen/native-record-elf-linker-linux.elf\0", 0, 0), b) in
  let e4 = check_elf_fd(sys_openat(root_fd, "selfhost-pure-gs/gen/native-record-emitter-linux.elf\0", 0, 0), b) in
  let e5 = check_elf_fd(sys_openat(root_fd, "selfhost-pure-gs/gen/native-record-projector-linux.elf\0", 0, 0), b) in
  let e6 = check_elf_fd(sys_openat(root_fd, "selfhost-pure-gs/gen/native-source-inventory-builder-linux.elf\0", 0, 0), b) in
  let e7 = check_elf_fd(sys_openat(root_fd, "selfhost-pure-gs/gen/native-source-inventory-resolver-linux.elf\0", 0, 0), b) in
  e0 + e1 + e2 + e3 + e4 + e5 + e6 + e7;

effect(openat, read, close, mmap)
fn count_docs_ok(root_fd:int, b:int) -> int =
  let d0 = check_doc_fd(sys_openat(root_fd, "gs-agent.json\0", 0, 0), b, 0) in
  let d1 = check_doc_fd(sys_openat(root_fd, "docs/VISION.md\0", 0, 0), b, 1) in
  let d2 = check_doc_fd(sys_openat(root_fd, "docs/generated/index.md\0", 0, 0), b, 2) in
  let d3 = check_doc_fd(sys_openat(root_fd, "docs/generated/providers.md\0", 0, 0), b, 2) in
  let d4 = check_doc_fd(sys_openat(root_fd, "docs/generated/wallet.md\0", 0, 0), b, 2) in
  let d5 = check_doc_fd(sys_openat(root_fd, "docs/generated/python-wallet.md\0", 0, 0), b, 2) in
  let d6 = check_doc_fd(sys_openat(root_fd, "docs/generated/http-wallet.md\0", 0, 0), b, 2) in
  d0 + d1 + d2 + d3 + d4 + d5 + d6;

effect(openat, read, write, close, mmap, exit_group)
fn emit_summary(elf_fail:int, doc_fail:int) -> int =
  let ok = (elf_fail == 0 && doc_fail == 0) ? 1 : 0 in
  let w0 = sys_write(1, "{\"ok\":", 6) in
  let w1 = ok == 1
    ? sys_write(1, "true,\"elfChecked\":8,\"elfFailed\":", 32)
    : sys_write(1, "false,\"elfChecked\":8,\"elfFailed\":", 33) in
  let w2 = sys_write_i64(1, elf_fail) in
  let w3 = sys_write(1, ",\"docsChecked\":7,\"docsFailed\":", 30) in
  let w4 = sys_write_i64(1, doc_fail) in
  let w5 = sys_write(1, "}\n", 2) in
  let all_w = (w0 == 6 && w1 > 0 && w2 > 0 && w3 > 0 && w4 > 0 && w5 == 2) ? 1 : 0 in
  sys_exit((ok == 1 && all_w == 1) ? 0 : 1);

effect(openat, read, write, close, mmap, exit_group)
fn run_verify_dir(root_fd:int, b:int) -> int =
  let eok = count_elfs_ok(root_fd, b) in
  let dok = count_docs_ok(root_fd, b) in
  let cl = root_fd >= 0 ? sys_close(root_fd) : 0 in
  let ef = (8 - eok) + (cl == 0 ? 0 : 1) in
  let df = 7 - dok in
  emit_summary(ef, df);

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
  let b = sys_mmap_rw(16384) in
  b <= 0 ? sys_exit(1) :
  dispatch_cli(cli_argc(), b);
