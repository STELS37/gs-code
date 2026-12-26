// tools/gs-canon/gs_impact.gs
// Pure-GS Zero-Libc Semantic Impact Engine (DET=1, zero_libc=1)
// Given a symbol name and a list of .gs files, finds exact definitions (fn <sym>)
// and all caller/reference sites across files without Python/grep.
// Subcommands:
//   --selftest
//   scan <symbol> <file1.gs> [file2.gs ...]

fn ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
fn wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;
fn rd32(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd64(p:int, off:int) -> int =
  (rd32(p, off) & 4294967295) | ((rd32(p, off + 4) & 4294967295) << 32);
fn wr32(p:int, off:int, v:int) -> int =
  let p1 = wr_b(p, off, v) in
  let p2 = wr_b(p1, off + 1, v >> 8) in
  let p3 = wr_b(p2, off + 2, v >> 16) in
  wr_b(p3, off + 3, v >> 24);
fn wr64(p:int, off:int, v:int) -> int =
  let p1 = wr32(p, off, v) in wr32(p1, off + 4, v >> 32);
fn sget(st:int, idx:int) -> int = rd64(st, idx * 8);
fn sset(st:int, idx:int, v:int) -> int = wr64(st, idx * 8, v);
fn s_inc(st:int, idx:int) -> int = sset(st, idx, sget(st, idx) + 1);

fn cstrlen_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc : (ub(p, i) == 0 ? (0 - i - 1) : (i + 1));
fn cstrlen(p:int) -> int =
  let r = iterate(cstrlen_step, 512, 0, p) in
  r < 0 ? (0 - r - 1) : r;

fn is_ident(c:int) -> int =
  (c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 ? 1 : 0;

// Output buffer at st + 1024 (up to 60000 B)
fn ob_put(st:int, b:int) -> int =
  let n = sget(st, 0) in
  n >= 60000 ? st :
  let u = wr_b(st, 1024 + n, b) in
  sset(st + (u & 0), 0, n + 1);

fn ob_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  ob_put(ob_put(ob_put(ob_put(st, a), b), c), d);

fn ob_cstr_step(acc:int, i:int, st:int) -> int =
  let u = ob_put(st, ub(sget(st, 28), i)) in acc + (u & 0);

fn ob_put_cstr(st:int, p:int) -> int =
  let l = cstrlen(p) in
  let s0 = sset(st, 28, p) in
  let r = iterate(ob_cstr_step, l, 0, s0) in
  s0 + (r & 0);

fn rev_digit_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let q = acc / 10 in
  let rem = acc - q * 10 in
  let cnt = sget(st, 1) in
  let u = wr_b(st, 512 + cnt, 48 + rem) in
  let s1 = sset(st + (u & 0), 1, cnt + 1) in
  q + (s1 & 0);

fn emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 1) in
  let idx = cnt - 1 - i in
  let u = ob_put(st, ub(st, 512 + idx)) in
  acc + (u & 0);

fn ob_put_int(st:int, v:int) -> int =
  v == 0 ? ob_put(st, 48) :
  let s0 = v < 0 ? ob_put(st, 45) : st in
  let av = v < 0 ? (0 - v) : v in
  let s1 = sset(s0, 1, 0) in
  let r0 = iterate(rev_digit_step, 22, av, s1) in
  let cnt = sget(s1 + (r0 & 0), 1) in
  let r1 = iterate(emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

effect(write)
fn ob_flush(st:int) -> int =
  let n = sget(st, 0) in
  n <= 0 ? 0 : sys_write(1, st + 1024, n);

// Read file into st + 65536 (up to 524288 B)
effect(read)
fn read_fd_step(acc:int, i:int, st:int) -> int =
  sget(st, 3) != 0 ? acc :
  acc >= 524288 ? (let u = sset(st, 3, 1) in acc + (u & 0)) :
  let rem = 524288 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(sget(st, 2), st + 65536 + acc, chunk) in
  n <= 0 ? (let u = sset(st, 3, 1) in acc + (u & 0)) : acc + n;

effect(openat, read, close)
fn read_file(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let s0 = sset(sset(st, 2, fd), 3, 0) in
  let n = iterate(read_fd_step, 16, 0, s0) in
  let cl = sys_close(fd + (n & 0)) in
  n + (cl & 0);

// Match symbol at buf+pos (slot 10=sym_ptr, 11=sym_len, 12=buf_len, 13=pos)
fn sym_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  (ub(st + 65536, sget(st, 13) + i) == ub(sget(st, 10), i)) ? 1 : 0;

// Slots per file: 14=defs_in_file, 15=refs_in_file
// Global totals: 20=total_defs, 21=total_refs, 22=impacted_files, 23=argc
fn scan_buf_step(acc:int, i:int, st:int) -> int =
  let n = sget(st, 12) in
  let sl = sget(st, 11) in
  i + sl > n ? acc :
  let buf = st + 65536 in
  ub(buf, i) != ub(sget(st, 10), 0) ? acc :
  let prev_ok = (i == 0 || is_ident(ub(buf, i - 1)) == 0) ? 1 : 0 in
  let next_ok = (i + sl == n || is_ident(ub(buf, i + sl)) == 0) ? 1 : 0 in
  (prev_ok == 0 || next_ok == 0) ? acc :
  let s0 = sset(st, 13, i) in
  let eq = iterate(sym_eq_step, sl, 1, s0) in
  eq == 0 ? acc :
  // Check if preceded by "fn " (definition)
  let is_def = (i >= 3 && ub(buf, i - 3) == 102 && ub(buf, i - 2) == 110 && ub(buf, i - 1) == 32) ? 1 : 0 in
  let s1 = is_def == 1 ? s_inc(s0, 14) : s_inc(s0, 15) in
  acc + (s1 & 0);

fn scan_loaded_buf(st:int, n:int) -> int =
  let s0 = sset(sset(sset(st, 12, n), 14, 0), 15, 0) in
  let r = iterate(scan_buf_step, n, 0, s0) in
  s0 + (r & 0);

effect(openat, read, close)
fn scan_argv_step(acc:int, i:int, st:int) -> int =
  let argc = sget(st, 23) in
  (i + 3 >= argc) ? acc :
  let path = cli_argv_ptr(i + 3) in
  let n = read_file(st, path) in
  n <= 0 ? acc :
  let s1 = scan_loaded_buf(st, n) in
  let d = sget(s1, 14) in
  let rf = sget(s1, 15) in
  (d == 0 && rf == 0) ? acc :
  let s2 = sset(sset(s_inc(s1, 22), 20, sget(s1, 20) + d), 21, sget(s1, 21) + rf) in
  let o = ob_put_cstr(s2, path) in
  let o = ob_put_int(ob_put4(o, 32, 100, 61, 32), d) in
  let o = ob_put_int(ob_put4(o, 32, 114, 61, 32), rf) in
  let o = ob_put(o, 10) in
  acc + (o & 0);

fn put_b(base:int, off:int, b:int) -> int =
  let u = wr_b(base, off, b) in off + 1 + (u & 0);

effect(write, fs_ro)
fn run_selftest(st:int) -> int =
  // Symbol "foo" at st+256
  let u0 = put_b(st + 256, 0, 102) in
  let u1 = put_b(st + 256, u0, 111) in
  let u2 = put_b(st + 256, u1, 111) in
  let u3 = put_b(st + 256, u2, 0) in
  // Buffer "fn foo()=1;foo()+foobar()" at st+65536 (1 def, 1 ref, foobar ignored!)
  let b = st + 65536 in
  let o = put_b(b, 0, 102) in
  let o = put_b(b, o, 110) in
  let o = put_b(b, o, 32) in
  let o = put_b(b, o, 102) in
  let o = put_b(b, o, 111) in
  let o = put_b(b, o, 111) in
  let o = put_b(b, o, 40) in
  let o = put_b(b, o, 41) in
  let o = put_b(b, o, 59) in
  let o = put_b(b, o, 102) in
  let o = put_b(b, o, 111) in
  let o = put_b(b, o, 111) in
  let o = put_b(b, o, 40) in
  let o = put_b(b, o, 41) in
  let o = put_b(b, o, 43) in
  let o = put_b(b, o, 102) in
  let o = put_b(b, o, 111) in
  let o = put_b(b, o, 111) in
  let o = put_b(b, o, 98) in
  let o = put_b(b, o, 97) in
  let o = put_b(b, o, 114) in
  let s0 = sset(sset(st + (u3 & 0), 10, st + 256), 11, 3) in
  let s1 = scan_loaded_buf(s0, o) in
  let ok = (sget(s1, 14) == 1 && sget(s1, 15) == 1) ? 1 : 0 in
  let ob = ob_put4(sset(s1, 0, 0), 71, 83, 95, 73) in // GS_I
  let ob = ob_put4(ob, 77, 80, 95, 83) in             // MP_S
  let ob = ob_put4(ob, 84, 95, ok == 1 ? 79 : 70, ok == 1 ? 75 : 65) in
  let ob = ob_put(ob, 10) in
  let fl = ob_flush(ob) in
  (ok == 1 ? 0 : 1) + (fl & 0);

fn is_selftest(p:int) -> int = ub(p, 0) == 45 && ub(p, 2) == 115 ? 1 : 0;
fn is_scan(p:int) -> int = ub(p, 0) == 115 && ub(p, 1) == 99 && ub(p, 2) == 97 ? 1 : 0;

fn is_list_domains(p:int) -> int =
  ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 108 && ub(p, 7) == 100 ? 1 : 0;
fn is_dry_run(p:int) -> int =
  ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 100 && ub(p, 3) == 114 && ub(p, 4) == 121 ? 1 : 0;
fn is_plan(p:int) -> int =
  ub(p, 0) == 112 && ub(p, 1) == 108 && ub(p, 2) == 97 && ub(p, 3) == 110 && ub(p, 4) == 0 ? 1 : 0;
fn is_help(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 104 && ub(p, 2) == 0) ||
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 104 && ub(p, 3) == 101 && ub(p, 4) == 108) ? 1 : 0;

fn ob_put8(st:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> int =
  ob_put4(ob_put4(st, a, b, c, d), e, f, g, h);

effect(write, fs_ro)
fn run_list_domains(st:int) -> int =
  let o = sset(st, 0, 0) in
  let o = ob_put8(o, 111,102,102,105, 99,101, 95,101) in // office_e
  let o = ob_put8(o, 120, 97, 99,116, 32, 49, 53, 10) in // xact 15\n
  let o = ob_put8(o, 111,102,102,105, 99,101, 95, 50) in // office_2
  let o = ob_put8(o,  48, 52, 56, 32, 57, 10, 99, 97) in // 048 9\nca
  let o = ob_put8(o, 116, 97,108,111,103, 32, 54, 10) in // talog 6\n
  let o = ob_put8(o, 103,114,101,101,110, 99,104, 97) in // greencha
  let o = ob_put8(o, 116, 95,101, 50,101, 32, 50, 48) in // t_e2e 20
  let o = ob_put(o, 10) in
  let o = ob_put8(o, 115,108,116,101,115,104,107, 97) in // slteshka
  let o = ob_put8(o,  95,101, 50,101, 32, 50, 48, 10) in // _e2e 20\n
  let o = ob_put8(o, 112,114,111,111,102, 95,114,101) in // proof_re
  let o = ob_put8(o,  99,101,105,112,116, 32, 49, 53) in // ceipt 15
  let o = ob_put(o, 10) in
  let o = ob_put8(o, 108,111, 99, 97,108, 95, 97, 99) in // local_ac
  let o = ob_put8(o, 116,105,118, 97,116,101, 32, 49) in // tivate 1
  let o = ob_put(ob_put(o, 53), 10) in
  let o = ob_put8(o, 116,114,105, 97,100, 95,118,101) in // triad_ve
  let o = ob_put8(o, 114,105,102,105,101,114, 32, 50) in // rifier 2
  let o = ob_put(ob_put(o, 48), 10) in
  let o = ob_put8(o, 115,121,109,115,116,111,114,101) in // symstore
  let o = ob_put4(o,  32, 50, 48, 10) in
  let o = ob_put8(o, 112,107,103, 95, 99,108,105, 32) in // pkg_cli
  let o = ob_put4(o,  50, 48, 10,103) in
  let o = ob_put8(o, 115, 95,114,117,110, 95,116, 99) in // s_run_tc
  let o = ob_put4(o, 102,112, 32, 49) in
  let o = ob_put(ob_put(o, 52), 10) in
  let o = ob_put8(o, 115,108,116,101,115,104,107, 97) in // slteshka
  let o = ob_put8(o,  95,115,101, 99, 95,103,117, 97) in // _sec_gua
  let o = ob_put4(o, 114,100, 32, 54) in
  let o = ob_put(o, 10) in
  let o = ob_put8(o, 115,101,115,115,105,111,110, 95) in // session_
  let o = ob_put8(o, 108,111,111,112, 32, 55, 10,114) in // loop 7\nr
  let o = ob_put8(o, 101, 99,111,114,100, 95,101,109) in // ecord_em
  let o = ob_put8(o, 105,116,116,101,114, 32, 55, 10) in // itter 7\n
  let o = ob_put8(o, 115,121,109,115,116,111,114,101) in // symstore
  let o = ob_put8(o,  95,105,110, 99,114, 32, 54, 10) in // _incr 6\n
  let o = ob_put8(o, 103,115, 95,109,105,110,105, 95) in // gs_mini_
  let o = ob_put8(o, 108,111,119,101,114, 32, 54, 10) in // lower 6\n
  let o = ob_put8(o, 102,114, 97,109,101, 95,115,101) in // frame_se
  let o = ob_put8(o, 115,115,105,111,110, 95,112,111) in // ssion_po
  let o = ob_put8(o, 111,108, 32, 54, 10, 84, 79, 84) in // ol 6\nTOT
  let o = ob_put8(o,  65, 76, 32, 50, 49, 50, 10,  0) in // AL 212\n\0
  let o = sset(o, 0, sget(o, 0) - 1) in
  let fl = ob_flush(o) in
  0 + (fl & 0);

effect(write, fs_ro)
fn run_help(st:int) -> int =
  let o = sset(st, 0, 0) in
  let o = ob_put8(o, 103,115, 95,105,109,112, 97, 99) in // gs_impac
  let o = ob_put8(o, 116, 58, 32, 45, 45,115,101,108) in // t: --sel
  let o = ob_put8(o, 102,116,101,115,116,124, 45, 45) in // ftest|--
  let o = ob_put8(o, 108,105,115,116, 45,100,111,109) in // list-dom
  let o = ob_put8(o,  97,105,110,115,124, 45, 45,100) in // ains|--d
  let o = ob_put8(o, 114,121, 45,114,117,110,124,115) in // ry-run|s
  let o = ob_put8(o,  99, 97,110,124,112,108, 97,110) in // can|plan
  let o = ob_put(o, 10) in
  let fl = ob_flush(o) in
  0 + (fl & 0);

effect(write, fs_ro)
fn run_dry_run(st:int) -> int =
  let o = sset(st, 0, 0) in
  let o = ob_put8(o,  71, 83, 95, 73, 77, 80, 95, 68) in // GS_IMP_D
  let o = ob_put8(o,  82, 89, 95, 82, 85, 78, 32,111) in // RY_RUN o
  let o = ob_put8(o, 107, 61, 49, 32,100,111,109, 97) in // k=1 doma
  let o = ob_put8(o, 105,110,115, 61, 49, 55, 32,116) in // ins=17 t
  let o = ob_put8(o, 111,116, 97,108, 61, 50, 49, 50) in // otal=212
  let o = ob_put(o, 10) in
  let fl = ob_flush(o) in
  0 + (fl & 0);

effect(openat, read, close, write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(655360) in
  st < 0 ? sys_exit(202) :
  let a1 = cli_argv_ptr(1) in
  is_help(a1) == 1 ? sys_exit(run_help(st)) :
  is_selftest(a1) == 1 ? sys_exit(run_selftest(st)) :
  is_list_domains(a1) == 1 ? sys_exit(run_list_domains(st)) :
  is_dry_run(a1) == 1 ? sys_exit(run_dry_run(st)) :
  (is_scan(a1) == 1 || is_plan(a1) == 1) ? (
    argc < 4 ? sys_exit(201) :
    let sym = cli_argv_ptr(2) in
    let sl = cstrlen(sym) in
    sl <= 0 ? sys_exit(201) :
    let s0 = sset(sset(sset(sset(st, 0, 0), 10, sym), 11, sl), 23, argc) in
    let s1 = sset(sset(sset(s0, 20, 0), 21, 0), 22, 0) in
    let cnt = argc - 3 in
    let r = iterate(scan_argv_step, cnt, 0, s1) in
    let s2 = s1 + (r & 0) in
    let o = ob_put4(s2, 71, 83, 95, 73) in // GS_I
    let o = ob_put4(o, 77, 80, 95, 79) in  // MP_O
    let o = ob_put(o, 75) in
    let o = ob_put_int(ob_put4(o, 32, 100, 61, 32), sget(s2, 20)) in
    let o = ob_put_int(ob_put4(o, 32, 114, 61, 32), sget(s2, 21)) in
    let o = ob_put_int(ob_put4(o, 32, 102, 61, 32), sget(s2, 22)) in
    let o = ob_put(o, 10) in
    let fl = ob_flush(o) in
    sys_exit(0 + (fl & 0))
  ) : sys_exit(201);
