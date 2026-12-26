// scripts/pure-gs/gs_fsize.gs — Zero-libc file-size printer built on std/kit (std/arena, std/args).
// Build: scripts/gs-selfhost-compile.sh scripts/pure-gs/gs_fsize.gs <out> --dep std/arena.gs --dep std/args.gs --cli --no-isolate --scalar-result

effect(read, mmap)
fn fsize_read_s(acc:int, i:int, st:int) -> int =
  k_get_u64_le(st, 0) != 0 ? acc :
  let n = k_fx_read(k_get_u64_le(st, 8), st + 64, 65536) in
  n <= 0 ? (let _u = k_put_u64_le(st, 0, n < 0 ? 2 : 1) in acc + (_u & 0)) :
  acc + n;

effect(openat, read, close, write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = arg_argc_live() in
  argc < 2 ? k_fx_exit(2) :
  let fd = k_fx_openat(0 - 100, cli_argv_ptr(1), 0, 0) in
  fd < 0 ? k_fx_exit(1) :
  let st = k_fx_mmap(131072) in
  let _0 = k_put_u64_le(st, 0, 0) + k_put_u64_le(st, 8, fd) in
  let total = iterate(fsize_read_s, 65536 + (_0 & 0), 0, st) in
  let done = k_get_u64_le(st + (total & 0), 0) in
  let _c = k_fx_close(fd) in
  done == 2 ? k_fx_exit(1 + (_c & 0)) :
  let n = k_put_i64(st + 64, 0, total, st + 16 + (_c & 0)) in
  let _nl = ksb(st + 64, n, 10) in
  let _w = k_print_buf(st + 64 + (_nl & 0), n + 1, st + 16) in
  k_fx_exit(0 + (_w & 0));
