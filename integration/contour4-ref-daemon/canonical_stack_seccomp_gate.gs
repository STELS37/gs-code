import "std/arena.gs"
import "std/slice.gs"
import "std/io.gs"
import "std/net_core_proto.gs"
import "std/http_core.gs"
import "std/codec_json.gs"
import "std/net_dns.gs"
import "std/kv_wal_core.gs"
import "std/http_wal_mmap.gs"

// integration/contour4-ref-daemon/canonical_stack_seccomp_gate.gs
// Live multi-message AF_INET kernel loopback + on-disk chained GSW1 WAL gate
// directly consuming canonical std/{arena,slice,io,net,http,json,dns,wal} with zero duplicated parsing/framing logic.
// Exit codes: 0=PASS, 10..19=net/socket/fork, 20..29=http smuggling, 30..39=json, 40..49=dns, 50..59=wal/disk replay.

/// Populate a sockaddr structure with the specified port bytes.
effect(mmap)
fn k4c_mk_addr(sa:int, p_hi:int, p_lo:int) -> int =
  let _0 = bslice_set_u8(sa, 0, 2) in
  let _1 = bslice_set_u8(sa, 1, 0) in
  let _2 = bslice_set_u8(sa, 2, p_hi) in
  let _3 = bslice_set_u8(sa, 3, p_lo) in
  let _4 = bslice_set_u8(sa, 4, 127) in
  let _5 = bslice_set_u8(sa, 5, 0) in
  let _6 = bslice_set_u8(sa, 6, 0) in
  let _7 = bslice_set_u8(sa, 7, 1) in
  let _8 = bslice_set_u8(sa, 8, 0) in
  let _9 = bslice_set_u8(sa, 9, 0) in
  let _a = bslice_set_u8(sa, 10, 0) in
  let _b = bslice_set_u8(sa, 11, 0) in
  let _c = bslice_set_u8(sa, 12, 0) in
  let _d = bslice_set_u8(sa, 13, 0) in
  let _e = bslice_set_u8(sa, 14, 0) in
  let _f = bslice_set_u8(sa, 15, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d+_e+_f) & 0;

/// Write the canonical WAL file path string into buffer p.
effect(mmap)
fn k4c_mk_wal_path(p:int) -> int =
  // "<tmp>/gs_k4_canon.wal\0" (21B)
  let _0 = bslice_set_u8(p, 0, 47) in
  let _1 = bslice_set_u8(p, 1, 116) in
  let _2 = bslice_set_u8(p, 2, 109) in
  let _3 = bslice_set_u8(p, 3, 112) in
  let _4 = bslice_set_u8(p, 4, 47) in
  let _5 = bslice_set_u8(p, 5, 103) in
  let _6 = bslice_set_u8(p, 6, 115) in
  let _7 = bslice_set_u8(p, 7, 95) in
  let _8 = bslice_set_u8(p, 8, 107) in
  let _9 = bslice_set_u8(p, 9, 52) in
  let _a = bslice_set_u8(p, 10, 95) in
  let _b = bslice_set_u8(p, 11, 99) in
  let _c = bslice_set_u8(p, 12, 97) in
  let _d = bslice_set_u8(p, 13, 110) in
  let _e = bslice_set_u8(p, 14, 111) in
  let _f = bslice_set_u8(p, 15, 110) in
  let _g = bslice_set_u8(p, 16, 46) in
  let _h = bslice_set_u8(p, 17, 119) in
  let _i = bslice_set_u8(p, 18, 97) in
  let _j = bslice_set_u8(p, 19, 108) in
  let _k = bslice_set_u8(p, 20, 0) in
  (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d+_e+_f+_g+_h+_i+_j+_k) & 0;

/// Seed a valid HTTP request fixture into buf up to cap bytes.
effect(mmap)
fn k4c_seed_http_ok(buf:int, cap:int) -> int =
  // "POST / HTTP/1.1\r\n\r\n{\"a\":1}" (header 19B, body 7B at off 19, total 26B)
  let _0 = bslice_write_u8(buf, cap, 0, 80) in
  let _1 = bslice_write_u8(buf, cap, 1, 79) in
  let _2 = bslice_write_u8(buf, cap, 2, 83) in
  let _3 = bslice_write_u8(buf, cap, 3, 84) in
  let _4 = bslice_write_u8(buf, cap, 4, 32) in
  let _5 = bslice_write_u8(buf, cap, 5, 47) in
  let _6 = bslice_write_u8(buf, cap, 6, 32) in
  let _7 = bslice_write_u8(buf, cap, 7, 72) in
  let _8 = bslice_write_u8(buf, cap, 8, 84) in
  let _9 = bslice_write_u8(buf, cap, 9, 84) in
  let _a = bslice_write_u8(buf, cap, 10, 80) in
  let _b = bslice_write_u8(buf, cap, 11, 47) in
  let _c = bslice_write_u8(buf, cap, 12, 49) in
  let _d = bslice_write_u8(buf, cap, 13, 46) in
  let _e = bslice_write_u8(buf, cap, 14, 49) in
  let _f = bslice_write_u8(buf, cap, 15, 13) in
  let _g = bslice_write_u8(buf, cap, 16, 10) in
  let _h = bslice_write_u8(buf, cap, 17, 13) in
  let _i = bslice_write_u8(buf, cap, 18, 10) in
  let _j = bslice_write_u8(buf, cap, 19, 123) in
  let _k = bslice_write_u8(buf, cap, 20, 34) in
  let _l = bslice_write_u8(buf, cap, 21, 97) in
  let _m = bslice_write_u8(buf, cap, 22, 34) in
  let _n = bslice_write_u8(buf, cap, 23, 58) in
  let _o = bslice_write_u8(buf, cap, 24, 49) in
  let _p = bslice_write_u8(buf, cap, 25, 125) in
  ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d+_e+_f+_g+_h+_i+_j+_k+_l+_m+_n+_o+_p) & 0) + 26;

/// Seed a valid DNS query/response fixture into buf up to cap bytes.
effect(mmap)
fn k4c_seed_dns_ok(buf:int, cap:int) -> int =
  // 12B DNS header (QDCOUNT=1) + "\x02gs\x00" = 16B
  let _0 = bslice_write_u8(buf, cap, 0, 0) in
  let _1 = bslice_write_u8(buf, cap, 1, 1) in
  let _2 = bslice_write_u8(buf, cap, 2, 1) in
  let _3 = bslice_write_u8(buf, cap, 3, 0) in
  let _4 = bslice_write_u8(buf, cap, 4, 0) in
  let _5 = bslice_write_u8(buf, cap, 5, 1) in
  let _6 = bslice_write_u8(buf, cap, 6, 0) in
  let _7 = bslice_write_u8(buf, cap, 7, 0) in
  let _8 = bslice_write_u8(buf, cap, 8, 0) in
  let _9 = bslice_write_u8(buf, cap, 9, 0) in
  let _a = bslice_write_u8(buf, cap, 10, 0) in
  let _b = bslice_write_u8(buf, cap, 11, 0) in
  let _c = bslice_write_u8(buf, cap, 12, 2) in
  let _d = bslice_write_u8(buf, cap, 13, 103) in
  let _e = bslice_write_u8(buf, cap, 14, 115) in
  let _f = bslice_write_u8(buf, cap, 15, 0) in
  ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b+_c+_d+_e+_f) & 0) + 16;

// Canonical request gate: zero duplicated parsing/framing logic.
/// Validate HTTP header end, framing result, and JSON body depth for one request.
effect(mmap, net_tcp)
fn k4c_validate_http_json(req_ptr:int, req_len:int, body_off:int, body_len:int, max_depth:int, fr:int) -> int =
  let he = std_http_find_hdr_end(req_ptr, req_len) in
  he < 0 ? he :
  he == 0 ? (0 - 11) :
  fr != 0 ? fr :
  let jrc = std_json_bslice_validate_depth(req_ptr + body_off, body_len, max_depth) in
  jrc != 0 ? (0 - 50) : 0;

/// Validate DNS header and qname bounds at offset 12.
fn k4c_validate_dns(dns_ptr:int, dns_len:int) -> int =
  let dh = std_dns_pkt_hdr_check(dns_ptr, dns_len) in
  dh != 0 ? dh :
  std_dns_qname_bounds_check(dns_ptr, dns_len, 12);

/// Emit the canonical stack seccomp gate OK verdict with result code rc.
effect(mmap, write)
fn k4c_emit_ok(rc:int) -> int =
  let b = std_io_mmap_rw(64) in
  // "K4LIVE=PASS\n" or "K4LIVE=FAIL\n"
  let c7 = rc == 0 ? 80 : 70 in
  let c9 = rc == 0 ? 83 : 73 in
  let c10 = rc == 0 ? 83 : 76 in
  let _0 = bslice_set_u8(b, 0, 75) in
  let _1 = bslice_set_u8(b, 1, 52) in
  let _2 = bslice_set_u8(b, 2, 76) in
  let _3 = bslice_set_u8(b, 3, 73) in
  let _4 = bslice_set_u8(b, 4, 86) in
  let _5 = bslice_set_u8(b, 5, 69) in
  let _6 = bslice_set_u8(b, 6, 61) in
  let _7 = bslice_set_u8(b, 7, c7) in
  let _8 = bslice_set_u8(b, 8, 65) in
  let _9 = bslice_set_u8(b, 9, c9) in
  let _a = bslice_set_u8(b, 10, c10) in
  let _b = bslice_set_u8(b, 11, 10) in
  let dz = (_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_a+_b) & 0 in
  sys_write(1, b + dz, 12);

/// Execute the contour4 reference daemon seccomp gate scenario.
effect(net_tcp, net_udp, socket, bind, connect, fs_ro, fs_rw, mmap, read, write, openat, close, fsync, proc)
fn k4c_run() -> int =
  let mem = std_io_mmap_rw(16384) in
  let a = arena_init(mem, 1024) in
  let h_req = mem + 1024 in
  let _sr = arena_alloc_slice(a, h_req, 64) in
  let req = slice_ptr(h_req) in
  let rlen = k4c_seed_http_ok(req + (_sr & 0), 64) in

  let h_dns = mem + 1104 in
  let _sd = arena_alloc_slice(a, h_dns, 64) in
  let dns = slice_ptr(h_dns) in
  let dlen = k4c_seed_dns_ok(dns + (_sd & 0), 64) in

  let sa_srv = mem + 1200 in
  let sa_cli = mem + 1232 in
  // 18951 = 0x4A07 (74, 7), 18952 = 0x4A08 (74, 8)
  let _as = k4c_mk_addr(sa_srv, 74, 7) in
  let _ac = k4c_mk_addr(sa_cli, 74, 8) in

  let sfd = sys_socket(2, 2, 0) in
  sfd < 0 ? 11 :
  let _bs = sys_bind(sfd, sa_srv + (_as & 0), 16) in
  _bs < 0 ? 12 :
  let cfd = sys_socket(2, 2, 0) in
  cfd < 0 ? 13 :
  let _bc = sys_bind(cfd, sa_cli + (_ac & 0), 16) in
  _bc < 0 ? 14 :
  let _cs = sys_connect(sfd + (_bs & 0), sa_cli, 16) in
  _cs < 0 ? 15 :
  let _cc = sys_connect(cfd + (_bc & 0), sa_srv, 16) in
  _cc < 0 ? 16 :

  // Verify live std/net contract definitions
  let net_ok = (std_net_sys_accept4() == 288 && std_net_classify_err(0 - 38) != 0) ? 1 : 0 in

  let rx = mem + 2048 in
  let wal = mem + 4096 in
  let rwal = mem + 6144 in
  let scr = mem + 8192 in
  let pth = mem + 8320 in
  let _wp = k4c_mk_wal_path(pth) in
  let bad = mem + 9000 in
  let stp = mem + 9200 in

  let pid = sys_fork() in
  pid < 0 ? 17 :
  pid == 0 ? (
    // Client child: send 2 valid HTTP/1.1+JSON requests over real kernel loopback AF_INET socket
    let _w1 = sys_write(cfd, req, rlen) in
    let _w2 = sys_write(cfd, req + (_w1 & 0), rlen) in
    // Also send 1 bare-LF smuggling packet over the socket
    let _lf = bslice_write_u8(bad, 32, 0, 10) in
    let _w3 = sys_write(cfd + (_w2 & 0), bad + (_lf & 0), 1) in
    let _cl = sys_close(cfd + (_w3 & 0)) in
    (_cl & 0)
  ) : (
    // Server parent: read real loopback packets, run canonical stack, persist valid frames to disk WAL + fsync
    let n_r1 = sys_read(sfd, rx, 64) in
    let n_r2 = sys_read(sfd, rx + 128, 64) in
    let n_r3 = sys_read(sfd, rx + 256, 64) in
    let _wt = sys_wait4(pid, stp, 0, 0) in
    let _cs1 = sys_close(sfd) in
    let _cs2 = sys_close(cfd) in

    let f1 = let _v = k4c_validate_http_json(rx, n_r1, 19, 7, 4, std_http_check_framing(1, 0, 1, 7, 1024)) in _v != 0 ? _v : let _d = k4c_validate_dns(dns, dlen) in _d < 0 ? _d : std_wal_encode_frame(wal, 512, 1, 0, rx + 19, 7) in
    let t1 = std_wal_read_u64_le(wal, 512, 24) in
    let f2 = let _v = k4c_validate_http_json(rx + 128, n_r2, 19, 7, 4, std_http_check_framing(1, 0, 1, 7, 1024)) in _v != 0 ? _v : let _d = k4c_validate_dns(dns, dlen) in _d < 0 ? _d : std_wal_encode_frame(wal + f1, 512, 2, t1, rx + 128 + 19, 7) in
    let f3_smug = let _v = k4c_validate_http_json(rx + 256, n_r3, 0, 0, 4, std_http_check_framing(1, 0, 1, 0, 1024)) in _v != 0 ? _v : let _d = k4c_validate_dns(dns, dlen) in _d < 0 ? _d : std_wal_encode_frame(wal + f1 + f2, 512, 3, t1, rx + 256 + 0, 0) in
    let f_clte = let _v = k4c_validate_http_json(rx, n_r1, 19, 7, 4, std_http_check_framing(1, 1, 1, 7, 1024)) in _v != 0 ? _v : let _d = k4c_validate_dns(dns, dlen) in _d < 0 ? _d : std_wal_encode_frame(wal + 256, 256, 3, t1, rx + 19, 7) in
    let f_dup = let _v = k4c_validate_http_json(rx, n_r1, 19, 7, 4, std_http_check_framing(1, 0, 2, 7, 1024)) in _v != 0 ? _v : let _d = k4c_validate_dns(dns, dlen) in _d < 0 ? _d : std_wal_encode_frame(wal + 256, 256, 3, t1, rx + 19, 7) in
    let f_big = let _v = k4c_validate_http_json(rx, n_r1, 19, 7, 4, std_http_check_framing(1, 0, 1, 4096, 1024)) in _v != 0 ? _v : let _d = k4c_validate_dns(dns, dlen) in _d < 0 ? _d : std_wal_encode_frame(wal + 256, 256, 3, t1, rx + 19, 7) in

    // JSON unbalanced rejection
    let _ub = bslice_write_u8(bad, 32, 16, 123) in
    let f_json = std_json_bslice_validate_depth(bad + 16 + (_ub & 0), 1, 4) in

    // DNS truncation & forward compression pointer loop rejection
    let f_dtr = let _v = k4c_validate_http_json(rx, n_r1, 19, 7, 4, std_http_check_framing(1, 0, 1, 7, 1024)) in _v != 0 ? _v : let _d = k4c_validate_dns(dns, 8) in _d < 0 ? _d : std_wal_encode_frame(wal + 256, 256, 3, t1, rx + 19, 7) in
    let _lp0 = bslice_write_u8(dns, 64, 12, 192) in
    let _lp1 = bslice_write_u8(dns, 64, 13, 12) in
    let f_dlp = let _v = k4c_validate_http_json(rx, n_r1, 19, 7, 4, std_http_check_framing(1, 0, 1, 7, 1024)) in _v != 0 ? _v : let _d = k4c_validate_dns(dns + ((_lp0 + _lp1) & 0), 14) in _d < 0 ? _d : std_wal_encode_frame(wal + 256, 256, 3, t1, rx + 19, 7) in

    // Persist 2 valid frames to on-disk WAL + fsync + close
    let wtot = f1 + f2 in
    let wfd = sys_openat(0 - 100, pth + (_wp & 0), 655937, 420) in
    let _ww = wfd >= 0 ? sys_write(wfd, wal, wtot) : (0 - 1) in
    let _ws = wfd >= 0 ? sys_fsync(wfd + (_ww & 0)) : (0 - 1) in
    let _wc = wfd >= 0 ? sys_close(wfd + (_ws & 0)) : (0 - 1) in

    // Re-open on-disk WAL in fresh phase and replay-verify entire chain
    let rfd = sys_openat(0 - 100, pth + (_wc & 0), 655360, 0) in
    let _rr = rfd >= 0 ? sys_read(rfd, rwal, 512) : (0 - 1) in
    let _rc = rfd >= 0 ? sys_close(rfd + (_rr & 0)) : (0 - 1) in
    let ch_ok = std_wal_verify_chain(rwal, _rr, 2, 1, 0, scr) in

    // Flip 1 byte in replayed frame 2 payload -> must fail closed with -75
    let _tm = bslice_write_u8(rwal + f1, f2, 32, 90) in
    let ch_tmp = std_wal_verify_chain(rwal + (_tm & 0), _rr, 2, 1, 0, scr) in
    let dzc = (_wt + _cs1 + _cs2 + _rc) & 0 in

    (net_ok != 1 ? 10 :
     n_r1 != 26 ? 18 :
     n_r2 != 26 ? 19 :
     f1 != 39 ? 50 :
     f2 != 39 ? 51 :
     f3_smug != (0 - 22) ? 20 :
     f_clte != (0 - 400) ? 21 :
     f_dup != (0 - 400) ? 22 :
     f_big != (0 - 413) ? 23 :
     f_json == 0 ? 30 :
     f_dtr != (0 - 70) ? 40 :
     f_dlp != (0 - 73) ? 41 :
     _ww != wtot ? 52 :
     _rr != wtot ? 53 :
     ch_ok != 0 ? 54 :
     ch_tmp != (0 - 75) ? 55 : 0) + dzc
  );

/// Entry point for the canonical stack seccomp integration gate.
effect(net_tcp, net_udp, socket, bind, connect, fs_ro, fs_rw, mmap, read, write, openat, close, fsync, proc)
fn main() -> int =
  let rc = k4c_run() in
  let _e = k4c_emit_ok(rc) in
  rc + (_e & 0);
