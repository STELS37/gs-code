// std/zero_copy_io_selftest.gs — Contour 4 unified zero-copy byte-buffer I/O selftest gate.
// Compile: bootstrap/gs-seed.x86_64.elf --det-compile std/zero_copy_io_selftest.gs <out.elf> --dep std/slice.gs --dep std/io.gs --dep std/net.gs --no-isolate --cli --regions 0 --scalars 0


effect(mmap)
fn zcio_emit_pass(b:int) -> int =
  let _0 = buf_set_byte(b, 0, 90) in let _1 = buf_set_byte(b, 1, 69) in
  let _2 = buf_set_byte(b, 2, 82) in let _3 = buf_set_byte(b, 3, 79) in
  let _4 = buf_set_byte(b, 4, 95) in let _5 = buf_set_byte(b, 5, 67) in
  let _6 = buf_set_byte(b, 6, 79) in let _7 = buf_set_byte(b, 7, 80) in
  let _8 = buf_set_byte(b, 8, 89) in let _9 = buf_set_byte(b, 9, 95) in
  let _a = buf_set_byte(b, 10, 73) in let _b = buf_set_byte(b, 11, 79) in
  let _c = buf_set_byte(b, 12, 95) in let _d = buf_set_byte(b, 13, 83) in
  let _e = buf_set_byte(b, 14, 69) in let _f = buf_set_byte(b, 15, 76) in
  let _g = buf_set_byte(b, 16, 70) in let _h = buf_set_byte(b, 17, 84) in
  let _i = buf_set_byte(b, 18, 69) in let _j = buf_set_byte(b, 19, 83) in
  let _k = buf_set_byte(b, 20, 84) in let _l = buf_set_byte(b, 21, 61) in
  let _m = buf_set_byte(b, 22, 80) in let _n = buf_set_byte(b, 23, 65) in
  let _o = buf_set_byte(b, 24, 83) in let _p = buf_set_byte(b, 25, 83) in
  let _q = buf_set_byte(b, 26, 10) in 27;

effect(mmap, write, close, read)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(4096) in
  let c0 = bslice_selftest(0) == 0 ? 0 : 1 in
  let c1 = bslice_selftest_ext(mem) == 0 ? 0 : 2 in
  let c2 = (std_io_epoll_create_flags_valid(std_io_epoll_cloexec()) == 1 && std_io_is_wouldblock(0 - 11) == 1 && std_io_is_retryable(0 - 4) == 1) ? 0 : 3 in
  let c3 = (std_io_buf_pending(4, 12, 64) == 8 && std_io_buf_avail(12, 64) == 52 && std_io_nb_read_step(12, 64, 8) == 20) ? 0 : 4 in
  let c4 = (std_io_read_fd(0 - 1, mem, 0, 8) == (0 - 22) && std_io_write_fd(0 - 1, mem, 0, 8) == (0 - 22) && std_io_close_fd(0 - 1) == (0 - 9)) ? 0 : 5 in
  let c5 = (std_net_close_sock(0 - 1) == (0 - 9) && std_net_listen_backlog_valid(128) == 1 && std_net_shutdown_how_valid(2) == 1 && std_net_tcp_sock_opt_valid(6, 1) == 1) ? 0 : 6 in
  let _p = std_io_wr64le(mem + 256, 0, 305419896) in
  let c6 = std_io_rd32le(mem + 256 + (_p & 0), 0) == 305419896 ? 0 : 7 in
  let rc = c0 != 0 ? c0 : c1 != 0 ? c1 : c2 != 0 ? c2 : c3 != 0 ? c3 : c4 != 0 ? c4 : c5 != 0 ? c5 : c6 in
  let msg = mem + 512 in
  let n = zcio_emit_pass(msg) in
  let _h = bslice_pack(mem + 640, msg, n) in
  rc == 0 ? (std_io_write_slice(1, mem + 640 + (_h & 0)) == n ? 0 : 9) : rc;
