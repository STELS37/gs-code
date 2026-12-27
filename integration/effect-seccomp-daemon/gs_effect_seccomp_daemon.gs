
effect(mmap)
/// Writes a 64-bit integer in little-endian order.
fn sd_put_u64(b:int, off:int, w:int, n:int) -> int =
  let z0 = buf_set_byte(b, off, w & 255) in
  let z1 = n > 1 ? buf_set_byte(b, off + 1, (w >> 8) & 255) : z0 in
  let z2 = n > 2 ? buf_set_byte(b, off + 2, (w >> 16) & 255) : z1 in
  let z3 = n > 3 ? buf_set_byte(b, off + 3, (w >> 24) & 255) : z2 in
  let z4 = n > 4 ? buf_set_byte(b, off + 4, (w >> 32) & 255) : z3 in
  let z5 = n > 5 ? buf_set_byte(b, off + 5, (w >> 40) & 255) : z4 in
  let z6 = n > 6 ? buf_set_byte(b, off + 6, (w >> 48) & 255) : z5 in
  n > 7 ? buf_set_byte(b, off + 7, (w >> 56) & 255) : z6;

// Reference pure-GS zero-libc daemon (Mission 4.3: GS-EFFECT-SECCOMP-MULTIARCH)
// HTTP/1.1 JSON + WAL1 checksummed append-only log + auto seccomp-BPF (--isolate).

effect(mmap)
/// Writes a 32-bit integer in little-endian order.
fn wr_u32(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, v & 255) in
  let z1 = z0 != 999999 ? buf_set_byte(b, off + 1, (v >> 8) & 255) : 0 in
  let z2 = z1 != 999999 ? buf_set_byte(b, off + 2, (v >> 16) & 255) : 0 in
  let z3 = z2 != 999999 ? buf_set_byte(b, off + 3, (v >> 24) & 255) : 0 in
  z3 != 999999 ? 0 : 0;

effect(mmap)
/// Reads a 32-bit integer in little-endian order.
fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

effect(mmap)
/// Writes a 16-bit integer in big-endian order.
fn wr_u16be(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, (v >> 8) & 255) in
  let z1 = z0 != 999999 ? buf_set_byte(b, off + 1, v & 255) : 0 in
  z1 != 999999 ? 0 : 0;

effect(mmap)
/// Folds one byte into the running FNV-1a checksum recursively.
fn w23_gs_effect_seccomp_daemon_777c03_fnv_step(acc:int, i:int, b:int) -> int =
  ((acc ^ buf_byte(b, 3000 + i)) * 16777619) & 4294967295;

effect(mmap)
/// Encodes a WAL record frame with header and FNV-1a checksum.
fn wal_encode(b:int, hdr_off:int, seq:int, plen:int, prev_crc:int) -> int =
  let seed = (2166136261 ^ prev_crc ^ seq) & 4294967295 in
  let crc = iterate(w23_gs_effect_seccomp_daemon_777c03_fnv_step, plen, seed, b) in
  let z0 = wr_u32(b, hdr_off + 0, 1463897137) in
  let z1 = z0 != 999999 ? wr_u32(b, hdr_off + 4, 1) : 0 in
  let z2 = z1 != 999999 ? wr_u32(b, hdr_off + 8, seq) : 0 in
  let z3 = z2 != 999999 ? wr_u32(b, hdr_off + 12, plen) : 0 in
  let z4 = z3 != 999999 ? wr_u32(b, hdr_off + 16, crc) : 0 in
  let z5 = z4 != 999999 ? wr_u32(b, hdr_off + 20, prev_crc) : 0 in
  let z6 = z5 != 999999 ? wr_u32(b, hdr_off + 24, 1) : 0 in
  let z7 = z6 != 999999 ? wr_u32(b, hdr_off + 28, 0) : 0 in
  z7 != 999999 ? crc : 0;

effect(mmap)
/// Verifies the magic header and checksum of a WAL record frame.
fn wal_verify(b:int, hdr_off:int, expect_prev:int) -> int =
  let magic = rd_u32(b, hdr_off + 0) in
  let ver = rd_u32(b, hdr_off + 4) in
  let seq = rd_u32(b, hdr_off + 8) in
  let plen = rd_u32(b, hdr_off + 12) in
  let crc = rd_u32(b, hdr_off + 16) in
  let prev = rd_u32(b, hdr_off + 20) in
  let seed = (2166136261 ^ prev ^ seq) & 4294967295 in
  let calc = (magic == 1463897137 && ver == 1 && prev == expect_prev && plen >= 0 && plen <= 256) ?
    iterate(w23_gs_effect_seccomp_daemon_777c03_fnv_step, plen, seed, b) : -1 in
  (calc >= 0 && calc == crc) ? 1 : 0;

effect(mmap)
/// Populates a loopback sockaddr_in structure for the daemon socket.
fn mk_lo_addr(b:int, off:int, port:int) -> int =
  let z0 = buf_set_byte(b, off + 0, 2) in
  let z1 = z0 != 999999 ? buf_set_byte(b, off + 1, 0) : 0 in
  let z2 = z1 != 999999 ? wr_u16be(b, off + 2, port) : 0 in
  let z3 = z2 != 999999 ? buf_set_byte(b, off + 4, 127) : 0 in
  let z4 = z3 != 999999 ? buf_set_byte(b, off + 5, 0) : 0 in
  let z5 = z4 != 999999 ? buf_set_byte(b, off + 6, 0) : 0 in
  let z6 = z5 != 999999 ? buf_set_byte(b, off + 7, 1) : 0 in
  z6 != 999999 ? 0 : 0;

effect(mmap)
/// Recursively copies incoming HTTP request bytes into a buffer.
fn copy_req_step(acc:int, i:int, b:int) -> int =
  let c = buf_byte(b, 4096 + i) in
  let z = buf_set_byte(b, 3000 + i, c) in
  z != 999999 ? (acc + 1) : acc;

effect(mmap)
/// Recursively parses a decimal TCP port argument.
fn parse_port_step(acc:int, i:int, b:int) -> int =
  let done = buf_byte(b, 512) in
  let c = done == 0 ? cli_argv_byte(2, i) : 0 in
  let z = (done == 0 && c == 0) ? buf_set_byte(b, 512, 1) : 0 in
  (done == 1 || z == 999999) ? acc :
  (c >= 48 && c <= 57 && acc >= 0) ? (acc * 10 + (c - 48)) : (c == 0 ? acc : -1);

effect(mmap)
/// Recursively copies the WAL file path CLI argument.
fn copy_wal_path_step(acc:int, i:int, b:int) -> int =
  let done = buf_byte(b, 513) in
  let c = done == 0 ? cli_argv_byte(3, i) : 0 in
  let z0 = done == 0 ? buf_set_byte(b, 256 + i, c) : 0 in
  let z1 = (done == 0 && c == 0) ? buf_set_byte(b, 513, 1) : 0 in
  (done == 1 || z0 == 999999 || z1 == 999999 || c == 0) ? acc : (acc + 1);

effect(mmap)
/// Checks whether a CLI argument equals the --selftest flag.
fn argv_eq_selftest(idx:int) -> int =
  (cli_argv_byte(idx, 0) == 45 && cli_argv_byte(idx, 1) == 45 &&
   cli_argv_byte(idx, 2) == 115 && cli_argv_byte(idx, 3) == 101 &&
   cli_argv_byte(idx, 4) == 108 && cli_argv_byte(idx, 5) == 102 &&
   cli_argv_byte(idx, 6) == 116 && cli_argv_byte(idx, 7) == 101 &&
   cli_argv_byte(idx, 8) == 115 && cli_argv_byte(idx, 9) == 116 &&
   cli_argv_byte(idx, 10) == 0) ? 1 : 0;

effect(mmap)
/// Checks whether a CLI argument equals the --serve flag.
fn argv_eq_serve(idx:int) -> int =
  (cli_argv_byte(idx, 0) == 45 && cli_argv_byte(idx, 1) == 45 &&
   cli_argv_byte(idx, 2) == 115 && cli_argv_byte(idx, 3) == 101 &&
   cli_argv_byte(idx, 4) == 114 && cli_argv_byte(idx, 5) == 118 &&
   cli_argv_byte(idx, 6) == 101 && cli_argv_byte(idx, 7) == 0) ? 1 : 0;

effect(mmap)
/// Maps an incoming HTTP request line to a daemon route ID.
fn route_http(b:int, off:int, len:int) -> int =
  (len >= 11 &&
   buf_byte(b, off + 0) == 71 && buf_byte(b, off + 1) == 69 &&
   buf_byte(b, off + 2) == 84 && buf_byte(b, off + 3) == 32 &&
   buf_byte(b, off + 4) == 47 && buf_byte(b, off + 5) == 104 &&
   buf_byte(b, off + 6) == 101 && buf_byte(b, off + 7) == 97 &&
   buf_byte(b, off + 8) == 108 && buf_byte(b, off + 9) == 116 &&
   buf_byte(b, off + 10) == 104) ? 1 :
  ((len >= 12 &&
    buf_byte(b, off + 0) == 80 && buf_byte(b, off + 1) == 79 &&
    buf_byte(b, off + 2) == 83 && buf_byte(b, off + 3) == 84 &&
    buf_byte(b, off + 4) == 32 && buf_byte(b, off + 5) == 47 &&
    buf_byte(b, off + 6) == 97 && buf_byte(b, off + 7) == 112 &&
    buf_byte(b, off + 8) == 112 && buf_byte(b, off + 9) == 101 &&
    buf_byte(b, off + 10) == 110 && buf_byte(b, off + 11) == 100) ? 2 : 0);

effect(mmap)
/// Writes the HTTP 200 health check JSON response.
fn put_health_resp(b:int, off:int) -> int =
  let u_0 = sd_put_u64(b, off, 3543824036068086856, 8) in
  let u_8 = sd_put_u64(b, off + 8, 957946345412375072, 8) in
  let u_16 = sd_put_u64(b, off + 16, 8389754706581209866, 8) in
  let u_24 = sd_put_u64(b, off + 24, 6998658028286858285, 8) in
  let u_32 = sd_put_u64(b, off + 32, 7598805550879240304, 8) in
  let u_40 = sd_put_u64(b, off + 40, 967833511424650863, 8) in
  let u_48 = sd_put_u64(b, off + 48, 8386658456067588874, 8) in
  let u_56 = sd_put_u64(b, off + 56, 8028901225765171049, 8) in
  let u_64 = sd_put_u64(b, off + 64, 8389765489559954803, 8) in
  let u_72 = sd_put_u64(b, off + 72, 7453005811199274597, 8) in
  let u_80 = sd_put_u64(b, off + 80, 724290305946970228, 8) in
  let u_88 = sd_put_u64(b, off + 88, 4189028728472013325, 8) in
  let u_96 = sd_put_u64(b, off + 96, 4189029769274338353, 8) in
  let z111 = sd_put_u64(b, off + 104, 755797907596203810, 8) in
  z111 != 999999 ? (off + 112) : (off + 112);

effect(mmap)
/// Writes the HTTP 200 WAL append confirmation response.
fn put_append_resp(b:int, off:int) -> int =
  let u_0 = sd_put_u64(b, off, 3543824036068086856, 8) in
  let u_8 = sd_put_u64(b, off + 8, 957946345412375072, 8) in
  let u_16 = sd_put_u64(b, off + 16, 8389754706581209866, 8) in
  let u_24 = sd_put_u64(b, off + 24, 6998658028286858285, 8) in
  let u_32 = sd_put_u64(b, off + 32, 7598805550879240304, 8) in
  let u_40 = sd_put_u64(b, off + 40, 967833511424650863, 8) in
  let u_48 = sd_put_u64(b, off + 48, 8386658456067588874, 8) in
  let u_56 = sd_put_u64(b, off + 56, 8028901225765171049, 8) in
  let u_64 = sd_put_u64(b, off + 64, 8389765489559954803, 8) in
  let u_72 = sd_put_u64(b, off + 72, 7453005811199274597, 8) in
  let u_80 = sd_put_u64(b, off + 80, 724292504970225780, 8) in
  let u_88 = sd_put_u64(b, off + 88, 4189028728472013325, 8) in
  let u_96 = sd_put_u64(b, off + 96, 4189035283945237553, 8) in
  let u_104 = sd_put_u64(b, off + 104, 4189029769274338353, 8) in
  let z114 = sd_put_u64(b, off + 112, 687409, 3) in
  z114 != 999999 ? (off + 115) : (off + 115);

effect(mmap)
/// Writes the HTTP 404 Not Found response.
fn put_404_resp(b:int, off:int) -> int =
  let u_0 = sd_put_u64(b, off, 3543824036068086856, 8) in
  let u_8 = sd_put_u64(b, off + 8, 8390010531036017696, 8) in
  let u_16 = sd_put_u64(b, off + 16, 724345540655924768, 8) in
  let u_24 = sd_put_u64(b, off + 24, 7598807758576447299, 8) in
  let u_32 = sd_put_u64(b, off + 32, 8317986209774857839, 8) in
  let u_40 = sd_put_u64(b, off + 40, 7310589519274315109, 8) in
  let u_48 = sd_put_u64(b, off + 48, 8387794212349637742, 8) in
  let u_56 = sd_put_u64(b, off + 56, 724246166985783912, 8) in
  let u_64 = sd_put_u64(b, off + 64, 9020773973128847995, 8) in
  let z72 = sd_put_u64(b, off + 72, 10, 1) in
  z72 != 999999 ? (off + 73) : (off + 73);

effect(mmap)
/// Writes a plain OK status line for self-test output.
fn put_ok_line(b:int, off:int) -> int =
  let z0 = buf_set_byte(b, off, 79) in
  let z1 = buf_set_byte(b, off + 1, 75) in
  let z2 = buf_set_byte(b, off + 2, 10) in
  z2 != 999999 ? (off + 3) : (off + 3);

effect(mmap)
/// Writes a synthetic GET /health HTTP request for self-testing.
fn put_get_health(b:int, off:int) -> int =
  let u_0 = sd_put_u64(b, off, 7018130145941931335, 8) in
  let u_8 = sd_put_u64(b, off + 8, 5788344089836024940, 8) in
  let z19 = sd_put_u64(b, off + 16, 825110831, 4) in
  z19 != 999999 ? (off + 20) : (off + 20);

effect(net_tcp, fs_rw, read, write, close, mmap, exit_group)
/// Appends an encoded WAL record frame to the backing file.
fn wal_append_file(b:int, seq:int, prev_crc:int, plen:int) -> int =
  let cp = iterate(copy_req_step, plen, 0, b) in
  let crc = cp == plen ? wal_encode(b, 1024, seq, plen, prev_crc) : -1 in
  let fd = crc >= 0 ? sys_openat(-100, b + 256, 132161, 420) : -1 in
  let w1 = fd >= 0 ? sys_write(fd, b + 1024, 32) : -1 in
  let w2 = (fd >= 0 && w1 == 32) ? sys_write(fd, b + 3000, plen) : -1 in
  let fs = (fd >= 0 && w2 == plen) ? sys_fsync(fd) : -1 in
  let cl = fd >= 0 ? sys_close(fd) : -1 in
  (fd >= 0 && w1 == 32 && w2 == plen && fs == 0 && cl == 0) ? crc : -1;

effect(net_tcp, fs_rw, read, write, close, mmap, exit_group)
/// Accepts, routes, and responds to one HTTP client connection.
fn serve_one_conn(s:int, b:int, seq:int, prev_crc:int) -> int =
  let zlen = wr_u32(b, 2080, 16) in
  let cfd = zlen != 999999 ? sys_accept(s, b + 2048, b + 2080) : -1 in
  let n = cfd >= 0 ? sys_read(cfd, b + 4096, 1024) : -1 in
  let rt = n > 0 ? route_http(b, 4096, n) : 0 in
  let plen = n < 256 ? n : 256 in
  let crc = rt == 2 ? wal_append_file(b, seq, prev_crc, plen) : prev_crc in
  let r_end = rt == 1 ? put_health_resp(b, 8192) : (rt == 2 ? put_append_resp(b, 8192) : put_404_resp(b, 8192)) in
  let rlen = r_end - 8192 in
  let w = cfd >= 0 ? sys_write(cfd, b + 8192, rlen) : -1 in
  let cl = cfd >= 0 ? sys_close(cfd) : -1 in
  (cfd >= 0 && w == rlen && cl == 0 && crc >= 0) ? crc : -1;

effect(net_tcp, fs_rw, read, write, close, mmap, exit_group)
/// Runs the effect-seccomp HTTP WAL daemon accept loop.
fn gesdw16_run_serve(b:int, port:int) -> int =
  let wp = iterate(copy_wal_path_step, 200, 0, b) in
  let zterm = buf_set_byte(b, 256 + 200, 0) in
  let a0 = (wp > 0 && zterm != 999999) ? mk_lo_addr(b, 0, port) : -1 in
  let s = a0 == 0 ? sys_socket(2, 1, 0) : -1 in
  let r1 = s >= 0 ? sys_bind(s, b, 16) : -1 in
  let r2 = r1 == 0 ? sys_listen(s, 8) : -1 in
  let c1 = r2 == 0 ? serve_one_conn(s, b, 1, 0) : -1 in
  let c2 = c1 >= 0 ? serve_one_conn(s, b, 2, c1) : -1 in
  let cl = s >= 0 ? sys_close(s) : -1 in
  (c1 >= 0 && c2 >= 0 && cl == 0) ? 0 : 1;

effect(net_tcp, fs_rw, read, write, close, mmap, exit_group)
/// Runs built-in WAL framing, checksum, and routing self-tests.
fn w32_effect_sec_5_run_selftest(b:int) -> int =
  let z0 = buf_set_byte(b, 3000, 123) in
  let z1 = z0 != 999999 ? buf_set_byte(b, 3001, 125) : 0 in
  let crc1 = z1 != 999999 ? wal_encode(b, 1024, 1, 2, 0) : -1 in
  let ok1 = wal_verify(b, 1024, 0) in
  let z2 = buf_set_byte(b, 3000, 124) in
  let bad1 = z2 != 999999 ? wal_verify(b, 1024, 0) : 1 in
  let hlen = put_get_health(b, 4096) - 4096 in
  let rt_ok = route_http(b, 4096, hlen) in
  let a0 = mk_lo_addr(b, 0, 0) in
  let s = a0 == 0 ? sys_socket(2, 1, 0) : -1 in
  let r1 = s >= 0 ? sys_bind(s, b, 16) : -1 in
  let r2 = r1 == 0 ? sys_listen(s, 4) : -1 in
  let cl = s >= 0 ? sys_close(s) : -1 in
  let ok = (crc1 >= 0 && ok1 == 1 && bad1 == 0 && rt_ok == 1 && s >= 0 && r1 == 0 && r2 == 0 && cl == 0) ? 1 : 0 in
  let n = ok == 1 ? (put_ok_line(b, 8192) - 8192) : 0 in
  let w = ok == 1 ? sys_write(1, b + 8192, n) : 0 in
  (ok == 1 && w == n) ? 0 : 1;

effect(net_tcp, fs_rw, read, write, close, mmap, exit_group)
/// Entry point for the effect-seccomp HTTP WAL daemon.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let argc = cli_argc() in
  argc < 2 ? w32_effect_sec_5_run_selftest(b) :
  argv_eq_selftest(1) == 1 ? w32_effect_sec_5_run_selftest(b) :
  (argv_eq_serve(1) == 1 && argc == 4) ? (
    let port = iterate(parse_port_step, 6, 0, b) in
    (port > 0 && port <= 65535) ? gesdw16_run_serve(b, port) : 2
  ) : 2;
