// scripts/pure-gs/gs_service_path_guard.gs — Canonical zero-libc pure-GS systemd preflight path guard.
// Built on std/arena.gs and std/args.gs. Zero libc, zero /bin/sh, zero python.
// Modes:
//   --selftest
//   --file <path>         (follow symlinks, require regular file with size > 0)
//   --file-nosym <path>   (O_NOFOLLOW, require regular file with size > 0)
//   --exec <path>         (follow symlinks, require regular file with S_IXUSR and size > 0)

effect(openat, fstat, close, mmap, exit_group)
fn check_path(path:int, flags:int, need_exec:int, st:int) -> int =
  let fd = k_fx_openat(0 - 100, path, flags, 0) in
  fd < 0 ? 2 :
  let sr = k_fx_fstat(fd, st) in
  let _c = k_fx_close(fd) in
  sr < 0 ? (2 + (_c & 0)) :
  let mode = k_get_u32_le(st + (_c & 0), 24) in
  let ftype = mode & 61440 in
  ftype != 32768 ? 3 :
  let sz = k_get_u64_le(st, 48) in
  sz <= 0 ? 4 :
  (need_exec != 0 && (mode & 64) == 0) ? 5 :
  0;

effect(mmap)
fn mk_selftest(b:int) -> int =
  let o0 = k_p8(b, 0, 45, 45, 115, 101, 108, 102, 116, 101) in
  let o1 = k_p2(b, o0, 115, 116) in
  k_pz(b, o1);

effect(mmap)
fn mk_file(b:int) -> int =
  let o0 = k_p4(b, 0, 45, 45, 102, 105) in
  let o1 = k_p2(b, o0, 108, 101) in
  k_pz(b, o1);

effect(mmap)
fn mk_file_nosym(b:int) -> int =
  let o0 = k_p8(b, 0, 45, 45, 102, 105, 108, 101, 45, 110) in
  let o1 = k_p4(b, o0, 111, 115, 121, 109) in
  k_pz(b, o1);

effect(mmap)
fn mk_exec(b:int) -> int =
  let o0 = k_p4(b, 0, 45, 45, 101, 120) in
  let o1 = k_p2(b, o0, 101, 99) in
  k_pz(b, o1);

effect(mmap)
fn mk_ok_msg(b:int) -> int =
  let o0 = k_p2(b, 0, 79, 75) in
  let o1 = ksb(b, o0, 10) in
  o0 + 1 + (o1 & 0);

effect(openat, fstat, close, write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = k_fx_mmap(16384) in
  let st = mem + 0 in
  let scr = mem + 512 in
  let p_self = mem + 1024 in
  let p_file = mem + 1088 in
  let p_nosym = mem + 1152 in
  let p_exec = mem + 1216 in
  let p_ok = mem + 1280 in
  let _0 = mk_selftest(p_self) + mk_file(p_file) + mk_file_nosym(p_nosym) + mk_exec(p_exec) + mk_ok_msg(p_ok) in
  let argc = arg_argc_live() + (_0 & 0) in
  argc < 2 ? k_fx_exit(64) :
  let a1 = cli_argv_ptr(1) in
  (argc == 2 && k_cstr_eq(a1, 0, p_self, 0, 32, scr) == 1) ?
    (let _w = k_write_all_fd(1, p_ok, 0, 3, scr) in k_fx_exit(0 + (_w & 0))) :
  argc != 3 ? k_fx_exit(64) :
  let a2 = cli_argv_ptr(2) in
  k_cstr_eq(a1, 0, p_file, 0, 32, scr) == 1 ?
    k_fx_exit(check_path(a2, 524288, 0, st)) :
  k_cstr_eq(a1, 0, p_nosym, 0, 32, scr) == 1 ?
    k_fx_exit(check_path(a2, 655360, 0, st)) :
  k_cstr_eq(a1, 0, p_exec, 0, 32, scr) == 1 ?
    k_fx_exit(check_path(a2, 524288, 1, st)) :
  k_fx_exit(64);
