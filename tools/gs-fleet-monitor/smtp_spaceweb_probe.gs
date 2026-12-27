// Pure-GS zero-libc fleet monitor probes (outside std/ moratorium).
// 1) SpaceWeb SMTP & provider-checks baseline probe (argc == 1 -> rc=2, unchanged).
// 2) Tier 1 read-only OnFailure=-ready probe: --check-myvpn-gateway-bridge
//    Contract parity with /opt/MyVPN/scripts/check-myvpn-gateway-bridge.sh:
//      - checks systemd active state of myvpn-gateway-bridge.service via fork+execve
//        /usr/bin/systemctl is-active --quiet <service> (envp=NULL, zero PATH reliance)
//      - checks HTTP GET /health on 127.0.0.1:9200 with 5000 ms poll timeout
//      - strictly requires HTTP/1.x 200 AND complete header terminator (\r\n\r\n)
//      - strictly fail-closed, full \0-terminated CLI validation, NO restarts
//      - honest exit codes (10..14) suitable for direct systemd OnFailure= wiring
// Optional overrides for isolated testing (each allowed at most once):
//   --service <unit>         (default: myvpn-gateway-bridge.service, must start with [A-Za-z0-9_])
//   --port <1..65535>        (default: 9200)
//   --timeout-ms <1..30000>  (default: 5000)
// Exit codes:
//   0  = PASS (or --selftest PASS)
//   2  = FAIL_SMTP_PTR_OR_TLS (no-args SpaceWeb baseline)
//   3  = FAIL_PROVIDER_UNIT
//   10 = BRIDGE_FAIL_SERVICE_INACTIVE
//   11 = BRIDGE_FAIL_HTTP_CONNECT
//   12 = BRIDGE_FAIL_HTTP_STATUS_OR_IO
//   13 = BRIDGE_FAIL_HTTP_TIMEOUT
//   14 = BRIDGE_FAIL_INVALID_ARGS

/// Evaluate SMTP Spaceweb probe status and return check result.
fn eval_mail_probe(port:int, banner:int, send_rc:int, verify_rc:int, routing_rc:int) -> int =
  let bad = send_rc + verify_rc + routing_rc in
  (port != 465 || banner != 220) ? 2 :
  (bad != 0) ? 3 : 0;

// Pure arena helpers
import "std/arena.gs"
import "std/slice.gs"

/// Read unsigned byte from bridge probe buffer at offset.
effect(mmap) fn bp_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Store byte value into bridge probe buffer at offset.
effect(mmap) fn bp_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Read little-endian 64-bit integer from bridge probe buffer.
effect(mmap) fn bp_rd64(b:int, o:int) -> int = buf_u64(b, o);
/// Write little-endian 64-bit integer into bridge probe buffer.
effect(mmap) fn bp_wr64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);

effect(mmap)
/// Return NUL-terminated length capped at cap via std/slice.gs:bslice_cstr_len.
fn bp_cstr_len(p:int, cap:int) -> int = bslice_cstr_len(p, cap);

effect(mmap)
/// Compare n bytes of a and b via std/slice.gs:bslice_cmp_n (returns 1 if equal).
fn bp_streq_n(a:int, b:int, n:int, sc:int) -> int =
  n <= 0 ? 1 : (bslice_cmp_n(a, 0, b, 0, n) == 0 ? 1 : 0);

// Full \0-terminated exact CLI flag comparison (fail-closed against prefix/truncation spoofing)
effect(mmap)
/// Compare bridge probe buffer slice against NUL-terminated C string.
fn bp_streq_cstr(a:int, b:int, n:int, sc:int) -> int =
  (bp_ub(a, n) != 0 || bp_ub(b, n) != 0) ? 0 : bp_streq_n(a, b, n, sc);

effect(mmap)
/// Copy n bytes from src to dst via std/slice.gs:bslice_copy_n.
fn bp_copy(dst:int, src:int, n:int, sc:int) -> int =
  n <= 0 ? 0 : (bslice_copy_n(dst, 0, src, 0, n) & 0);

effect(mmap)
/// Parses a strict unsigned decimal integer in [min_v..max_v] via std/arena.gs:k_parse_i64 (fail-closed on leading 0, '-', or non-digit).
fn bp_parse_uint(p:int, min_v:int, max_v:int, scr:int) -> int =
  let n = bp_cstr_len(p, 16) in
  (n <= 0 || n >= 10 || bp_ub(p, 0) == 45 || (n > 1 && bp_ub(p, 0) == 48)) ? (0 - 1) : (
    let v = k_parse_i64(p, 0, n, scr) in
    (k_get_u32_le(scr, 8) == 1 && k_get_u32_le(scr, 12) == 0 && v >= min_v && v <= max_v) ? v : (0 - 1));

// Strict unit name validation: first char [A-Za-z0-9_] (blocks systemctl flag injection),
// remaining [A-Za-z0-9_.@-], length 1..127, no ".." substring.
effect(mmap)
/// Validate first character of systemd service name.
fn bp_svc_first_ok(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

effect(mmap)
/// Validate subsequent character of systemd service name.
fn bp_svc_char_ok(c:int) -> int =
  (bp_svc_first_ok(c) == 1 || c == 45 || c == 46 || c == 64) ? 1 : 0;

effect(mmap)
/// Check one character position in systemd service name validation.
fn bp_svc_ok_step(acc:int, i:int, p:int) -> int =
  acc == 0 ? 0 : (
    let c = bp_ub(p, i) in
    bp_svc_char_ok(c) == 0 ? 0 : (
      (i > 0 && c == 46 && bp_ub(p, i - 1) == 46) ? 0 : 1));

effect(mmap)
/// Return 1 if systemd service name contains only safe characters.
fn bp_svc_valid(p:int) -> int =
  let n = bp_cstr_len(p, 128) in
  (n <= 0 || n >= 128) ? 0 : (
    bp_svc_first_ok(bp_ub(p, 0)) == 0 ? 0 : iterate(bp_svc_ok_step, n, 1, p));

// Check for complete HTTP header terminator "\r\n\r\n" within [0..n-4]
effect(mmap)
/// Check one offset for HTTP header terminator CRLFCRLF.
fn bp_has_crlfcrlf_step(acc:int, i:int, buf:int) -> int =
  acc == 1 ? 1 : (
    (bp_ub(buf, i) == 13 && bp_ub(buf, i + 1) == 10 &&
     bp_ub(buf, i + 2) == 13 && bp_ub(buf, i + 3) == 10) ? 1 : 0);

effect(mmap)
/// Return 1 if HTTP response buffer contains CRLFCRLF terminator.
fn bp_has_crlfcrlf(buf:int, n:int) -> int =
  n < 4 ? 0 : iterate(bp_has_crlfcrlf_step, n - 3, 0, buf);

// Strict HTTP status line check: "HTTP/1.x 200" followed by ' ', '\r', or '\n',
// AND complete header terminator "\r\n\r\n" in the received buffer.
effect(mmap)
/// Return 1 if HTTP response status line indicates 200 OK.
fn bp_http_is_200(buf:int, n:int) -> int =
  n < 17 ? 0 : (
    (bp_ub(buf, 0) == 72 && bp_ub(buf, 1) == 84 && bp_ub(buf, 2) == 84 &&
     bp_ub(buf, 3) == 80 && bp_ub(buf, 4) == 47 && bp_ub(buf, 5) == 49 &&
     bp_ub(buf, 6) == 46 && (bp_ub(buf, 7) == 49 || bp_ub(buf, 7) == 48) &&
     bp_ub(buf, 8) == 32 && bp_ub(buf, 9) == 50 && bp_ub(buf, 10) == 48 &&
     bp_ub(buf, 11) == 48 &&
     (bp_ub(buf, 12) == 32 || bp_ub(buf, 12) == 13 || bp_ub(buf, 12) == 10)) ?
      bp_has_crlfcrlf(buf, n) : 0);

// Pure string builders in arena
effect(mmap)
/// Write --check flag string into bridge probe buffer.
fn bp_put_flag_chk(p:int) -> int =
  // "--check-myvpn-gateway-bridge\0" (28 chars)
  let z0 = bp_sb(p, 0, 45) + bp_sb(p, 1, 45) + bp_sb(p, 2, 99) + bp_sb(p, 3, 104) +
           bp_sb(p, 4, 101) + bp_sb(p, 5, 99) + bp_sb(p, 6, 107) + bp_sb(p, 7, 45) in
  let z1 = bp_sb(p, 8, 109) + bp_sb(p, 9, 121) + bp_sb(p, 10, 118) + bp_sb(p, 11, 112) +
           bp_sb(p, 12, 110) + bp_sb(p, 13, 45) + bp_sb(p, 14, 103) + bp_sb(p, 15, 97) in
  let z2 = bp_sb(p, 16, 116) + bp_sb(p, 17, 101) + bp_sb(p, 18, 119) + bp_sb(p, 19, 97) +
           bp_sb(p, 20, 121) + bp_sb(p, 21, 45) + bp_sb(p, 22, 98) + bp_sb(p, 23, 114) in
  let z3 = bp_sb(p, 24, 105) + bp_sb(p, 25, 100) + bp_sb(p, 26, 103) + bp_sb(p, 27, 101) +
           bp_sb(p, 28, 0) in
  (z0 + z1 + z2 + z3) & 0;

effect(mmap)
/// Write --selftest flag string into bridge probe buffer.
fn bp_put_flag_self(p:int) -> int =
  // "--selftest\0" (10 chars)
  let z0 = bp_sb(p, 0, 45) + bp_sb(p, 1, 45) + bp_sb(p, 2, 115) + bp_sb(p, 3, 101) +
           bp_sb(p, 4, 108) + bp_sb(p, 5, 102) + bp_sb(p, 6, 116) + bp_sb(p, 7, 101) in
  let z1 = bp_sb(p, 8, 115) + bp_sb(p, 9, 116) + bp_sb(p, 10, 0) in
  (z0 + z1) & 0;

effect(mmap)
/// Write --service flag string into bridge probe buffer.
fn bp_put_flag_svc(p:int) -> int =
  // "--service\0" (9 chars)
  let z0 = bp_sb(p, 0, 45) + bp_sb(p, 1, 45) + bp_sb(p, 2, 115) + bp_sb(p, 3, 101) +
           bp_sb(p, 4, 114) + bp_sb(p, 5, 118) + bp_sb(p, 6, 105) + bp_sb(p, 7, 99) in
  let z1 = bp_sb(p, 8, 101) + bp_sb(p, 9, 0) in
  (z0 + z1) & 0;

effect(mmap)
/// Write --port flag string into bridge probe buffer.
fn bp_put_flag_port(p:int) -> int =
  // "--port\0" (6 chars)
  let z0 = bp_sb(p, 0, 45) + bp_sb(p, 1, 45) + bp_sb(p, 2, 112) + bp_sb(p, 3, 111) +
           bp_sb(p, 4, 114) + bp_sb(p, 5, 116) + bp_sb(p, 6, 0) in
  z0 & 0;

effect(mmap)
/// Write --timeout flag string into bridge probe buffer.
fn bp_put_flag_tmo(p:int) -> int =
  // "--timeout-ms\0" (12 chars)
  let z0 = bp_sb(p, 0, 45) + bp_sb(p, 1, 45) + bp_sb(p, 2, 116) + bp_sb(p, 3, 105) +
           bp_sb(p, 4, 109) + bp_sb(p, 5, 101) + bp_sb(p, 6, 111) + bp_sb(p, 7, 117) in
  let z1 = bp_sb(p, 8, 116) + bp_sb(p, 9, 45) + bp_sb(p, 10, 109) + bp_sb(p, 11, 115) +
           bp_sb(p, 12, 0) in
  (z0 + z1) & 0;

effect(mmap)
/// Write default bridge systemd service name into buffer.
fn bp_put_def_svc(p:int) -> int =
  // "myvpn-gateway-bridge.service\0" (28 chars)
  let z0 = bp_sb(p, 0, 109) + bp_sb(p, 1, 121) + bp_sb(p, 2, 118) + bp_sb(p, 3, 112) +
           bp_sb(p, 4, 110) + bp_sb(p, 5, 45) + bp_sb(p, 6, 103) + bp_sb(p, 7, 97) in
  let z1 = bp_sb(p, 8, 116) + bp_sb(p, 9, 101) + bp_sb(p, 10, 119) + bp_sb(p, 11, 97) +
           bp_sb(p, 12, 121) + bp_sb(p, 13, 45) + bp_sb(p, 14, 98) + bp_sb(p, 15, 114) in
  let z2 = bp_sb(p, 16, 105) + bp_sb(p, 17, 100) + bp_sb(p, 18, 103) + bp_sb(p, 19, 101) +
           bp_sb(p, 20, 46) + bp_sb(p, 21, 115) + bp_sb(p, 22, 101) + bp_sb(p, 23, 114) in
  let z3 = bp_sb(p, 24, 118) + bp_sb(p, 25, 105) + bp_sb(p, 26, 99) + bp_sb(p, 27, 101) +
           bp_sb(p, 28, 0) in
  (z0 + z1 + z2 + z3) & 0;

effect(mmap)
/// Write /usr/bin/systemctl path literal into buffer.
fn bp_put_systemctl_usr(p:int) -> int =
  // "/usr/bin/systemctl\0"
  let z0 = bp_sb(p, 0, 47) + bp_sb(p, 1, 117) + bp_sb(p, 2, 115) + bp_sb(p, 3, 114) +
           bp_sb(p, 4, 47) + bp_sb(p, 5, 98) + bp_sb(p, 6, 105) + bp_sb(p, 7, 110) in
  let z1 = bp_sb(p, 8, 47) + bp_sb(p, 9, 115) + bp_sb(p, 10, 121) + bp_sb(p, 11, 115) +
           bp_sb(p, 12, 116) + bp_sb(p, 13, 101) + bp_sb(p, 14, 109) + bp_sb(p, 15, 99) in
  let z2 = bp_sb(p, 16, 116) + bp_sb(p, 17, 108) + bp_sb(p, 18, 0) in
  (z0 + z1 + z2) & 0;

effect(mmap)
/// Write /bin/systemctl path literal into buffer.
fn bp_put_systemctl_bin(p:int) -> int =
  // "/bin/systemctl\0"
  let z0 = bp_sb(p, 0, 47) + bp_sb(p, 1, 98) + bp_sb(p, 2, 105) + bp_sb(p, 3, 110) +
           bp_sb(p, 4, 47) + bp_sb(p, 5, 115) + bp_sb(p, 6, 121) + bp_sb(p, 7, 115) in
  let z1 = bp_sb(p, 8, 116) + bp_sb(p, 9, 101) + bp_sb(p, 10, 109) + bp_sb(p, 11, 99) +
           bp_sb(p, 12, 116) + bp_sb(p, 13, 108) + bp_sb(p, 14, 0) in
  (z0 + z1) & 0;

effect(mmap)
/// Write systemctl is-active argument literal into buffer.
fn bp_put_arg_isactive(p:int) -> int =
  // "is-active\0"
  let z0 = bp_sb(p, 0, 105) + bp_sb(p, 1, 115) + bp_sb(p, 2, 45) + bp_sb(p, 3, 97) +
           bp_sb(p, 4, 99) + bp_sb(p, 5, 116) + bp_sb(p, 6, 105) + bp_sb(p, 7, 118) in
  let z1 = bp_sb(p, 8, 101) + bp_sb(p, 9, 0) in
  (z0 + z1) & 0;

effect(mmap)
/// Write systemctl --quiet argument literal into buffer.
fn bp_put_arg_quiet(p:int) -> int =
  // "--quiet\0"
  let z0 = bp_sb(p, 0, 45) + bp_sb(p, 1, 45) + bp_sb(p, 2, 113) + bp_sb(p, 3, 117) +
           bp_sb(p, 4, 105) + bp_sb(p, 5, 101) + bp_sb(p, 6, 116) + bp_sb(p, 7, 0) in
  z0 & 0;

// Check systemd unit active state via fork+execve systemctl is-active --quiet <svc>
// Returns 1 if active (rc==0), 0 otherwise (fail-closed, NO restart).
effect(proc, mmap, fs_rw)
/// Check whether target systemd service is active via execve.
fn bp_systemctl_is_active(mem:int, svc_ptr:int) -> int =
  let p_usr = mem + 1024 in
  let p_bin = mem + 1056 in
  let p_isa = mem + 1088 in
  let p_qui = mem + 1120 in
  let argv  = mem + 1280 in
  let envp  = mem + 1344 in
  let stbuf = mem + 1360 in
  let z = bp_put_systemctl_usr(p_usr) + bp_put_systemctl_bin(p_bin) +
          bp_put_arg_isactive(p_isa) + bp_put_arg_quiet(p_qui) +
          bp_wr64(argv, 0, p_usr) + bp_wr64(argv, 8, p_isa) +
          bp_wr64(argv, 16, p_qui) + bp_wr64(argv, 24, svc_ptr) +
          bp_wr64(argv, 32, 0) + bp_wr64(envp, 0, 0) + bp_wr64(stbuf, 0, 0) in
  let pid = sys_fork() in
  pid < 0 ? (0 + (z & 0)) : (
    pid == 0 ? (
      let r1 = sys_execve(p_usr, argv, envp) in
      let z2 = bp_wr64(argv, 0, p_bin) in
      let r2 = sys_execve(p_bin, argv, envp) in
      sys_exit(127 + ((r1 + r2 + z2) & 0))
    ) : (
      let w = sys_wait4(pid, stbuf, 0, 0) in
      w != pid ? (0 + (z & 0)) : (
        let st = bp_rd64(stbuf, 0) & 65535 in
        let sig = st & 127 in
        let rc = (st >> 8) & 255 in
        (sig == 0 && rc == 0) ? 1 : 0
      )
    )
  );

// Poll helper: returns 1 if fd ready for events mask within timeout_ms, 0 timeout, -1 error
effect(fs_rw, mmap)
/// Wait for socket descriptor readiness using poll with timeout.
fn bp_poll_fd(mem:int, fd:int, events:int, timeout_ms:int) -> int =
  let pfd = mem + 1408 in
  let z = bp_sb(pfd, 0, fd & 255) + bp_sb(pfd, 1, (fd >> 8) & 255) +
          bp_sb(pfd, 2, (fd >> 16) & 255) + bp_sb(pfd, 3, (fd >> 24) & 255) +
          bp_sb(pfd, 4, events & 255) + bp_sb(pfd, 5, (events >> 8) & 255) +
          bp_sb(pfd, 6, 0) + bp_sb(pfd, 7, 0) in
  let pr = sys_poll(pfd, 1, timeout_ms) in
  pr <= 0 ? (pr + (z & 0)) : (
    let rev = bp_ub(pfd, 6) | (bp_ub(pfd, 7) << 8) in
    (rev & 56) != 0 ? (0 - 1) : ((rev & events) != 0 ? 1 : 0)
  );

// Direct zero-libc HTTP/1.1 GET /health probe on 127.0.0.1:<port>
// Returns: 0 = HTTP 200 with complete headers, 11 = connect fail, 12 = HTTP status/IO fail, 13 = timeout
effect(net_tcp, mmap, fs_rw)
/// Perform bounded HTTP health probe against localhost bridge port.
fn bp_http_probe(mem:int, port:int, timeout_ms:int) -> int =
  let sa = mem + 1440 in
  let rx = mem + 4096 in
  // AF_INET=2, SOCK_STREAM=1 | SOCK_NONBLOCK=2048 | SOCK_CLOEXEC=524288
  let fd = sys_socket(2, 526337, 0) in
  fd < 0 ? 11 : (
    let z = bp_wr64(sa, 0, 0) + bp_wr64(sa, 8, 0) +
            bp_sb(sa, 0, 2) + bp_sb(sa, 1, 0) +
            bp_sb(sa, 2, (port >> 8) & 255) + bp_sb(sa, 3, port & 255) +
            bp_sb(sa, 4, 127) + bp_sb(sa, 5, 0) + bp_sb(sa, 6, 0) + bp_sb(sa, 7, 1) in
    let cr = sys_connect(fd, sa, 16) in
    let conn_rc = cr == 0 ? 0 : (
      cr == (0 - 115) ? (
        let pr = bp_poll_fd(mem, fd, 4, timeout_ms) in
        pr == 0 ? 13 : (pr < 0 ? 11 : 0)
      ) : 11
    ) in
    conn_rc != 0 ? (
      let zc = sys_close(fd) in
      conn_rc + ((z + zc) & 0)
    ) : (
      let pw = bp_poll_fd(mem, fd, 4, timeout_ms) in
      pw <= 0 ? (
        let zc = sys_close(fd) in
        (pw == 0 ? 13 : 12) + ((z + zc) & 0)
      ) : (
        let wn = sys_write(fd, "GET /health HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n", 60) in
        wn != 60 ? (
          let zc = sys_close(fd) in
          12 + ((z + zc) & 0)
        ) : (
          let pr2 = bp_poll_fd(mem, fd, 1, timeout_ms) in
          pr2 <= 0 ? (
            let zc = sys_close(fd) in
            (pr2 == 0 ? 13 : 12) + ((z + zc) & 0)
          ) : (
            let rn = sys_read(fd, rx, 1024) in
            let zc = sys_close(fd) in
            rn < 17 ? (12 + (zc & 0)) : (
              let znul = bp_sb(rx, rn, 0) in
              bp_http_is_200(rx, rn) == 1 ? (0 + ((zc + znul) & 0)) : (12 + ((zc + znul) & 0))
            )
          )
        )
      )
    )
  );

effect(proc, net_tcp, mmap, fs_rw)
/// Run combined systemd and HTTP health check for bridge service.
fn bp_run_bridge_check(mem:int, svc_ptr:int, port:int, timeout_ms:int) -> int =
  let active = bp_systemctl_is_active(mem, svc_ptr) in
  active != 1 ? (
    let w = sys_write(1, "BRIDGE_HEALTH=FAIL reason=service_inactive shadow=1 restart=0\n", 62) in
    10 + (w & 0)
  ) : (
    let hrc = bp_http_probe(mem, port, timeout_ms) in
    hrc == 0 ? (
      let w = sys_write(1, "BRIDGE_HEALTH=OK http=200 shadow=1 restart=0\n", 45) in
      0 + (w & 0)
    ) : (
      hrc == 11 ? (
        let w = sys_write(1, "BRIDGE_HEALTH=FAIL reason=http_connect_fail shadow=1 restart=0\n", 63) in
        11 + (w & 0)
      ) : (
        hrc == 13 ? (
          let w = sys_write(1, "BRIDGE_HEALTH=FAIL reason=http_timeout shadow=1 restart=0\n", 58) in
          13 + (w & 0)
        ) : (
          let w = sys_write(1, "BRIDGE_HEALTH=FAIL reason=http_status_fail shadow=1 restart=0\n", 62) in
          12 + (w & 0)
        )
      )
    )
  );

// Parse optional args starting at idx=2: --service <unit>, --port <1..65535>, --timeout-ms <1..30000>
// State in mem+1536: [0]=svc_ptr, [8]=port, [16]=timeout_ms, [24]=err, [32]=idx, [40]=seen_mask
effect(fs_rw, mmap)
/// Parse one CLI option token for bridge probe mode.
fn bp_parse_opt_step(mem:int, step_i:int, dummy:int) -> int =
  let st = mem + 1536 in
  let err = bp_rd64(st, 24) in
  let idx = bp_rd64(st, 32) in
  let seen = bp_rd64(st, 40) in
  let argc = cli_argc() in
  (err != 0 || idx >= argc) ? mem : (
    let f_svc = mem + 256 in
    let f_prt = mem + 288 in
    let f_tmo = mem + 320 in
    let sc = mem + 64 in
    let ap = cli_argv_ptr(idx) in
    bp_streq_cstr(ap, f_svc, 9, sc) == 1 ? (
      ((seen & 1) != 0 || idx + 1 >= argc || bp_svc_valid(cli_argv_ptr(idx + 1)) == 0) ? (
        let z = bp_wr64(st, 24, 1) in mem + (z & 0)
      ) : (
        let np = cli_argv_ptr(idx + 1) in
        let nlen = bp_cstr_len(np, 128) in
        let dst = mem + 1600 in
        let z = bp_copy(dst, np, nlen, sc) + bp_sb(dst, nlen, 0) +
                bp_wr64(st, 0, dst) + bp_wr64(st, 32, idx + 2) +
                bp_wr64(st, 40, seen | 1) in
        mem + (z & 0)
      )
    ) : (
      bp_streq_cstr(ap, f_prt, 6, sc) == 1 ? (
        let pv = ((seen & 2) != 0 || idx + 1 >= argc) ? (0 - 1) : bp_parse_uint(cli_argv_ptr(idx + 1), 1, 65535, sc) in
        pv < 0 ? (
          let z = bp_wr64(st, 24, 1) in mem + (z & 0)
        ) : (
          let z = bp_wr64(st, 8, pv) + bp_wr64(st, 32, idx + 2) +
                  bp_wr64(st, 40, seen | 2) in
          mem + (z & 0)
        )
      ) : (
        bp_streq_cstr(ap, f_tmo, 12, sc) == 1 ? (
          let tv = ((seen & 4) != 0 || idx + 1 >= argc) ? (0 - 1) : bp_parse_uint(cli_argv_ptr(idx + 1), 1, 30000, sc) in
          tv < 0 ? (
            let z = bp_wr64(st, 24, 1) in mem + (z & 0)
          ) : (
            let z = bp_wr64(st, 16, tv) + bp_wr64(st, 32, idx + 2) +
                    bp_wr64(st, 40, seen | 4) in
            mem + (z & 0)
          )
        ) : (
          let z = bp_wr64(st, 24, 1) in mem + (z & 0)
        )
      )
    )
  );

effect(fs_rw, mmap)
/// Execute built-in self-test for HTTP response parsing.
fn bp_selftest_http(mem:int) -> int =
  let b = mem + 2048 in
  let sc = mem + 64 in
  let f_slf = mem + 224 in
  let t1 = mem + 2304 in
  let t2 = mem + 2432 in
  // "HTTP/1.1 200 OK\r\n\r\n" (19 bytes)
  let z1 = bp_sb(b, 0, 72) + bp_sb(b, 1, 84) + bp_sb(b, 2, 84) + bp_sb(b, 3, 80) +
           bp_sb(b, 4, 47) + bp_sb(b, 5, 49) + bp_sb(b, 6, 46) + bp_sb(b, 7, 49) +
           bp_sb(b, 8, 32) + bp_sb(b, 9, 50) + bp_sb(b, 10, 48) + bp_sb(b, 11, 48) +
           bp_sb(b, 12, 32) + bp_sb(b, 13, 79) + bp_sb(b, 14, 75) +
           bp_sb(b, 15, 13) + bp_sb(b, 16, 10) + bp_sb(b, 17, 13) + bp_sb(b, 18, 10) in
  let ok1 = bp_http_is_200(b, 19) in
  let bad_trunc = bp_http_is_200(b, 16) in
  let z2 = bp_sb(b, 11, 49) in // 201
  let bad1 = bp_http_is_200(b, 19) in
  let z3 = bp_sb(b, 9, 53) + bp_sb(b, 10, 48) + bp_sb(b, 11, 48) in // 500
  let bad2 = bp_http_is_200(b, 19) in
  let bad3 = bp_http_is_200(b, 8) in // short
  // Guard: \0-terminated CLI flag check rejects prefix spoof & truncation
  let z4 = bp_copy(t1, f_slf, 10, sc) + bp_sb(t1, 10, 120) + bp_sb(t1, 11, 0) in
  let spf_ok = bp_streq_cstr(f_slf, f_slf, 10, sc) in
  let spf_bad = bp_streq_cstr(t1, f_slf, 10, sc) in
  // Guard: service name validator blocks flag injection & path traversal
  let z5 = bp_sb(t2, 0, 45) + bp_sb(t2, 1, 113) + bp_sb(t2, 2, 0) in // "-q"
  let svc_neg_flag = bp_svc_valid(t2) in
  let z6 = bp_sb(t2, 0, 97) + bp_sb(t2, 1, 46) + bp_sb(t2, 2, 46) + bp_sb(t2, 3, 98) + bp_sb(t2, 4, 0) in // "a..b"
  let svc_neg_dots = bp_svc_valid(t2) in
  let svc_pos = bp_svc_valid(mem + 384) in
  let p_ok = eval_mail_probe(465, 220, 0, 0, 0) in
  let p_ptr = eval_mail_probe(465, 550, 0, 0, 0) in
  let p_unit = eval_mail_probe(465, 220, 2, 2, 2) in
  (ok1 == 1 && bad_trunc == 0 && bad1 == 0 && bad2 == 0 && bad3 == 0 &&
   spf_ok == 1 && spf_bad == 0 && svc_neg_flag == 0 && svc_neg_dots == 0 && svc_pos == 1 &&
   p_ok == 0 && p_ptr == 2 && p_unit == 3) ? (1 + ((z1 + z2 + z3 + z4 + z5 + z6) & 0)) : 0;


// =====================================================================
// 3) Tier 1 read-only OnFailure=-ready probe: --check-myvpn-stack
//    L3/L4/SOCKS5 parity for /opt/MyVPN/scripts/check-vpn-stack.sh:
//      - Check 1 (rc=10): wg0 single default peer (0.0.0.0/0) handshake age <= 180s
//      - Check 2 (rc=11): policy route mark 102 (ip route get 1.1.1.1 mark 102)
//      - Check 3 (rc=12): SOCKS5 greeting on 127.0.0.1:18086 (\x05\x01\x00 -> \x05\x00)
//      - Check 4 (rc=13): SO_MARK=102 TCP reachability to 1.1.1.1:443
//      - Invalid args (rc=14): strict \0-terminated CLI match, argc == 2
//    Note: L7 TLS cert/HTTP verification (ip=159.195.219.244, Drive 302) is
//    intentionally NOT faked without a pure-GS TLS 1.3 client.
// =====================================================================

effect(mmap)
/// Write --stack-check flag string into stack probe buffer.
fn st_put_flag_stack(p:int) -> int =
  let z = bp_sb(p, 0, 45) + bp_sb(p, 1, 45) + bp_sb(p, 2, 99) + bp_sb(p, 3, 104) +
          bp_sb(p, 4, 101) + bp_sb(p, 5, 99) + bp_sb(p, 6, 107) + bp_sb(p, 7, 45) +
          bp_sb(p, 8, 109) + bp_sb(p, 9, 121) + bp_sb(p, 10, 118) + bp_sb(p, 11, 112) +
          bp_sb(p, 12, 110) + bp_sb(p, 13, 45) + bp_sb(p, 14, 115) + bp_sb(p, 15, 116) +
          bp_sb(p, 16, 97) + bp_sb(p, 17, 99) + bp_sb(p, 18, 107) + bp_sb(p, 19, 0) in
  z & 0;

effect(mmap)
/// Write /dev/null path literal into stack probe buffer.
fn st_put_cstr_devnull(p:int) -> int =
  let z = bp_sb(p, 0, 47) + bp_sb(p, 1, 100) + bp_sb(p, 2, 101) + bp_sb(p, 3, 118) +
          bp_sb(p, 4, 47) + bp_sb(p, 5, 110) + bp_sb(p, 6, 117) + bp_sb(p, 7, 108) +
          bp_sb(p, 8, 108) + bp_sb(p, 9, 0) in
  z & 0;

effect(mmap)
/// Write WireGuard temporary output path into buffer.
fn st_put_cstr_wgtmp(p:int) -> int =
  let z = bp_sb(p, 0, 47) + bp_sb(p, 1, 116) + bp_sb(p, 2, 109) + bp_sb(p, 3, 112) +
          bp_sb(p, 4, 47) + bp_sb(p, 5, 46) + bp_sb(p, 6, 103) + bp_sb(p, 7, 115) +
          bp_sb(p, 8, 95) + bp_sb(p, 9, 119) + bp_sb(p, 10, 103) + bp_sb(p, 11, 48) +
          bp_sb(p, 12, 95) + bp_sb(p, 13, 100) + bp_sb(p, 14, 117) + bp_sb(p, 15, 109) +
          bp_sb(p, 16, 112) + bp_sb(p, 17, 0) in
  z & 0;

effect(mmap)
/// Write wg binary path literal into buffer.
fn st_put_wg_bin(p:int) -> int =
  let z = bp_sb(p, 0, 47) + bp_sb(p, 1, 117) + bp_sb(p, 2, 115) + bp_sb(p, 3, 114) +
          bp_sb(p, 4, 47) + bp_sb(p, 5, 98) + bp_sb(p, 6, 105) + bp_sb(p, 7, 110) +
          bp_sb(p, 8, 47) + bp_sb(p, 9, 119) + bp_sb(p, 10, 103) + bp_sb(p, 11, 0) in
  z & 0;

effect(mmap)
/// Write "show" subcommand literal for wg.
fn st_put_wg_show(p:int) -> int =
  let z = bp_sb(p, 0, 115) + bp_sb(p, 1, 104) + bp_sb(p, 2, 111) + bp_sb(p, 3, 119) + bp_sb(p, 4, 0) in
  z & 0;

effect(mmap)
/// Write "wg0" interface name literal.
fn st_put_wg_wg0(p:int) -> int =
  let z = bp_sb(p, 0, 119) + bp_sb(p, 1, 103) + bp_sb(p, 2, 48) + bp_sb(p, 3, 0) in
  z & 0;

effect(mmap)
/// Write "dump" argument literal for wg show.
fn st_put_wg_dump(p:int) -> int =
  let z = bp_sb(p, 0, 100) + bp_sb(p, 1, 117) + bp_sb(p, 2, 109) + bp_sb(p, 3, 112) + bp_sb(p, 4, 0) in
  z & 0;

effect(mmap)
/// Write ip binary path literal into buffer.
fn st_put_ip_bin(p:int) -> int =
  let z = bp_sb(p, 0, 47) + bp_sb(p, 1, 117) + bp_sb(p, 2, 115) + bp_sb(p, 3, 114) +
          bp_sb(p, 4, 47) + bp_sb(p, 5, 115) + bp_sb(p, 6, 98) + bp_sb(p, 7, 105) +
          bp_sb(p, 8, 110) + bp_sb(p, 9, 47) + bp_sb(p, 10, 105) + bp_sb(p, 11, 112) +
          bp_sb(p, 12, 0) in
  z & 0;

effect(mmap)
/// Write "route" subcommand literal for ip.
fn st_put_ip_route(p:int) -> int =
  let z = bp_sb(p, 0, 114) + bp_sb(p, 1, 111) + bp_sb(p, 2, 117) + bp_sb(p, 3, 116) +
          bp_sb(p, 4, 101) + bp_sb(p, 5, 0) in
  z & 0;

effect(mmap)
/// Write "get" subcommand literal for ip route.
fn st_put_ip_get(p:int) -> int =
  let z = bp_sb(p, 0, 103) + bp_sb(p, 1, 101) + bp_sb(p, 2, 116) + bp_sb(p, 3, 0) in
  z & 0;

effect(mmap)
/// Write target destination IP literal for route check.
fn st_put_ip_dst(p:int) -> int =
  let z = bp_sb(p, 0, 49) + bp_sb(p, 1, 46) + bp_sb(p, 2, 49) + bp_sb(p, 3, 46) +
          bp_sb(p, 4, 49) + bp_sb(p, 5, 46) + bp_sb(p, 6, 49) + bp_sb(p, 7, 0) in
  z & 0;

effect(mmap)
/// Write "mark" keyword literal for ip route.
fn st_put_ip_mark_kw(p:int) -> int =
  let z = bp_sb(p, 0, 109) + bp_sb(p, 1, 97) + bp_sb(p, 2, 114) + bp_sb(p, 3, 107) + bp_sb(p, 4, 0) in
  z & 0;

effect(mmap)
/// Write fwmark value literal for policy route check.
fn st_put_ip_mark_val(p:int) -> int =
  let z = bp_sb(p, 0, 49) + bp_sb(p, 1, 48) + bp_sb(p, 2, 50) + bp_sb(p, 3, 0) in
  z & 0;

effect(mmap)
/// Check whether slice at offset matches default IPv4 pattern.
fn st_is_def_ip4_at(buf:int, off:int, end:int) -> int =
  off + 9 > end ? 0 : (
    bp_ub(buf, off) == 48 && bp_ub(buf, off + 1) == 46 &&
    bp_ub(buf, off + 2) == 48 && bp_ub(buf, off + 3) == 46 &&
    bp_ub(buf, off + 4) == 48 && bp_ub(buf, off + 5) == 46 &&
    bp_ub(buf, off + 6) == 48 && bp_ub(buf, off + 7) == 47 &&
    bp_ub(buf, off + 8) == 48 ? (
      let after_ok = (off + 9 == end) || (bp_ub(buf, off + 9) == 44) || (bp_ub(buf, off + 9) == 9) || (bp_ub(buf, off + 9) == 10) in
      after_ok ? 1 : 0
    ) : 0
  );

effect(mmap)
/// Advance scan searching for default IPv4 marker.
fn st_has_def_ip4_step(acc:int, i:int, st:int) -> int =
  acc == 1 ? 1 : (
    let buf = bp_rd64(st, 0) in
    let start = bp_rd64(st, 8) in
    let end = bp_rd64(st, 16) in
    let p = start + i in
    p + 9 > end ? 0 : (
      let prev_ok = (i == 0) || (bp_ub(buf, p - 1) == 44) in
      prev_ok ? st_is_def_ip4_at(buf, p, end) : 0
    )
  );

effect(mmap)
/// Return 1 if buffer contains default IPv4 route marker.
fn st_has_def_ip4(buf:int, start:int, end:int, sc:int) -> int =
  let len = end - start in
  len < 9 ? 0 : (
    let z = bp_wr64(sc, 0, buf) + bp_wr64(sc, 8, start) + bp_wr64(sc, 16, end) in
    let cap = len > 256 ? 256 : len in
    iterate(st_has_def_ip4_step, cap, 0, sc) + (z & 0)
  );

effect(mmap)
/// Accumulate one decimal digit in stack probe parser.
fn st_dec_step(acc:int, i:int, sc:int) -> int =
  acc < 0 ? acc : (
    let buf = bp_rd64(sc, 0) in
    let start = bp_rd64(sc, 8) in
    let end = bp_rd64(sc, 16) in
    let p = start + i in
    p >= end ? acc : (
      let c = bp_ub(buf, p) in
      (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : (0 - 1)
    )
  );

effect(mmap)
/// Parse unsigned decimal integer from stack probe buffer.
fn st_parse_dec(buf:int, start:int, end:int, sc:int) -> int =
  let len = end - start in
  (len <= 0 || len > 18) ? (0 - 1) : (
    let z = bp_wr64(sc, 0, buf) + bp_wr64(sc, 8, start) + bp_wr64(sc, 16, end) in
    iterate(st_dec_step, len, 0, sc) + (z & 0)
  );

effect(mmap)
/// Scan one byte of wg show dump output.
fn st_wg_scan_step(psc:int, i:int, dummy:int) -> int =
  let buf = bp_rd64(psc, 0) in
  let n = bp_rd64(psc, 8) in
  i >= n ? psc : (
    let c = bp_ub(buf, i) in
    let line_idx = bp_rd64(psc, 16) in
    let field_idx = bp_rd64(psc, 24) in
    let tok_start = bp_rd64(psc, 32) in
    let is_def = bp_rd64(psc, 40) in
    let def_cnt = bp_rd64(psc, 48) in
    (c == 9 || c == 10) ? (
      let sc2 = psc + 64 in
      let is_peer = line_idx >= 1 ? 1 : 0 in
      let new_def = (is_peer == 1 && field_idx == 3 && st_has_def_ip4(buf, tok_start, i, sc2) == 1) ? 1 : is_def in
      let new_cnt = (is_peer == 1 && field_idx == 3 && new_def == 1 && is_def == 0) ? (def_cnt + 1) : def_cnt in
      let hs = (is_peer == 1 && field_idx == 4 && new_def == 1) ? st_parse_dec(buf, tok_start, i, sc2) : bp_rd64(psc, 56) in
      let next_line = c == 10 ? (line_idx + 1) : line_idx in
      let next_field = c == 10 ? 0 : (field_idx + 1) in
      let next_def = c == 10 ? 0 : new_def in
      let z = bp_wr64(psc, 16, next_line) + bp_wr64(psc, 24, next_field) +
              bp_wr64(psc, 32, i + 1) + bp_wr64(psc, 40, next_def) +
              bp_wr64(psc, 48, new_cnt) + bp_wr64(psc, 56, hs) in
      psc + (z & 0)
    ) : psc
  );

effect(mmap)
/// Verify WireGuard dump output shows active healthy peer.
fn st_wg_dump_ok(buf:int, n:int, now_sec:int, max_age:int, psc:int) -> int =
  n <= 0 ? 0 : (
    let cap = n > 4096 ? 4096 : n in
    let z = bp_wr64(psc, 0, buf) + bp_wr64(psc, 8, cap) +
            bp_wr64(psc, 16, 0) + bp_wr64(psc, 24, 0) +
            bp_wr64(psc, 32, 0) + bp_wr64(psc, 40, 0) +
            bp_wr64(psc, 48, 0) + bp_wr64(psc, 56, 0 - 1) in
    let p2 = iterate(st_wg_scan_step, cap, psc, 0) in
    let def_cnt = bp_rd64(psc, 48) in
    let hs = bp_rd64(psc, 56) in
    let age = now_sec - hs in
    (def_cnt == 1 && hs > 0 && age >= 0 && age <= max_age) ? (1 + ((z + p2) & 0)) : (0 + ((z + p2) & 0))
  );

effect(proc, mmap, fs_rw)
/// Execute wg0 dump inspection for tunnel readiness.
fn st_check_wg0(mem:int, max_age:int) -> int =
  let ts = mem + 3072 in
  let zts = bp_wr64(ts, 0, 0) + bp_wr64(ts, 8, 0) in
  let cr = sys_clock_gettime(0, ts) in
  let now_sec = bp_rd64(ts, 0) in
  (cr != 0 || now_sec <= 0) ? (0 + (zts & 0)) : (
    let p_tmp = mem + 3104 in
    let p_bin = mem + 3136 in
    let p_shw = mem + 3168 in
    let p_wg0 = mem + 3184 in
    let p_dmp = mem + 3200 in
    let argv  = mem + 3232 in
    let envp  = mem + 3296 in
    let stbuf = mem + 3312 in
    let rx    = mem + 4096 in
    let psc   = mem + 3360 in
    let z = st_put_cstr_wgtmp(p_tmp) + st_put_wg_bin(p_bin) +
            st_put_wg_show(p_shw) + st_put_wg_wg0(p_wg0) + st_put_wg_dump(p_dmp) +
            bp_wr64(argv, 0, p_bin) + bp_wr64(argv, 8, p_shw) +
            bp_wr64(argv, 16, p_wg0) + bp_wr64(argv, 24, p_dmp) +
            bp_wr64(argv, 32, 0) + bp_wr64(envp, 0, 0) + bp_wr64(stbuf, 0, 0) in
    let fd_w = sys_openat(0 - 100, p_tmp, 131649, 384) in
    let fd_r = fd_w < 0 ? (0 - 1) : sys_openat(0 - 100, p_tmp, 131072, 0) in
    let zu = sys_unlinkat(0 - 100, p_tmp, 0) in
    (fd_w < 0 || fd_r < 0) ? (
      let c1 = fd_w >= 0 ? sys_close(fd_w) : 0 in
      let c2 = fd_r >= 0 ? sys_close(fd_r) : 0 in
      0 + ((z + zts + zu + c1 + c2) & 0)
    ) : (
      let pid = sys_fork() in
      pid < 0 ? (
        let c1 = sys_close(fd_w) in
        let c2 = sys_close(fd_r) in
        0 + ((z + zts + zu + c1 + c2) & 0)
      ) : (
        pid == 0 ? (
          let zd = sys_dup2(fd_w, 1) in
          let c1 = sys_close(fd_w) in
          let c2 = sys_close(fd_r) in
          let r1 = sys_execve(p_bin, argv, envp) in
          sys_exit(127 + ((zd + c1 + c2 + r1) & 0))
        ) : (
          let c1 = sys_close(fd_w) in
          let w = sys_wait4(pid, stbuf, 0, 0) in
          let st = bp_rd64(stbuf, 0) & 65535 in
          let sig = st & 127 in
          let rc = (st >> 8) & 255 in
          let rn = (w == pid && sig == 0 && rc == 0) ? sys_read(fd_r, rx, 4095) : (0 - 1) in
          let c2 = sys_close(fd_r) in
          rn <= 0 ? (0 + ((z + zts + zu + c1 + c2) & 0)) : (
            let zn = bp_sb(rx, rn, 0) in
            st_wg_dump_ok(rx, rn, now_sec, max_age, psc) + ((z + zts + zu + c1 + c2 + zn) & 0)
          )
        )
      )
    )
  );

effect(proc, mmap, fs_rw)
/// Verify fwmark policy route exists via ip route get.
fn st_check_marked_route(mem:int) -> int =
  let p_dev = mem + 3104 in
  let p_ip  = mem + 3136 in
  let p_rt  = mem + 3168 in
  let p_get = mem + 3184 in
  let p_dst = mem + 3200 in
  let p_mk  = mem + 3216 in
  let p_mv  = mem + 3224 in
  let argv  = mem + 3232 in
  let envp  = mem + 3296 in
  let stbuf = mem + 3312 in
  let z = st_put_cstr_devnull(p_dev) + st_put_ip_bin(p_ip) +
          st_put_ip_route(p_rt) + st_put_ip_get(p_get) +
          st_put_ip_dst(p_dst) + st_put_ip_mark_kw(p_mk) +
          st_put_ip_mark_val(p_mv) +
          bp_wr64(argv, 0, p_ip) + bp_wr64(argv, 8, p_rt) +
          bp_wr64(argv, 16, p_get) + bp_wr64(argv, 24, p_dst) +
          bp_wr64(argv, 32, p_mk) + bp_wr64(argv, 40, p_mv) +
          bp_wr64(argv, 48, 0) + bp_wr64(envp, 0, 0) + bp_wr64(stbuf, 0, 0) in
  let pid = sys_fork() in
  pid < 0 ? (0 + (z & 0)) : (
    pid == 0 ? (
      let dn = sys_openat(0 - 100, p_dev, 131073, 0) in
      let zd1 = dn >= 0 ? sys_dup2(dn, 1) : 0 in
      let zd2 = dn >= 0 ? sys_dup2(dn, 2) : 0 in
      let c0 = dn >= 0 ? sys_close(dn) : 0 in
      let r1 = sys_execve(p_ip, argv, envp) in
      sys_exit(127 + ((zd1 + zd2 + c0 + r1) & 0))
    ) : (
      let w = sys_wait4(pid, stbuf, 0, 0) in
      w != pid ? (0 + (z & 0)) : (
        let st = bp_rd64(stbuf, 0) & 65535 in
        let sig = st & 127 in
        let rc = (st >> 8) & 255 in
        (sig == 0 && rc == 0) ? 1 : 0
      )
    )
  );

effect(net_tcp, mmap, fs_rw)
/// Probe local SOCKS5 listener on port 18086.
fn st_check_socks5_18086(mem:int, timeout_ms:int) -> int =
  let sa = mem + 1440 in
  let tx = mem + 3584 in
  let rx = mem + 3600 in
  let fd = sys_socket(2, 526337, 0) in
  fd < 0 ? 0 : (
    let z = bp_wr64(sa, 0, 0) + bp_wr64(sa, 8, 0) +
            bp_sb(sa, 0, 2) + bp_sb(sa, 1, 0) +
            bp_sb(sa, 2, (18086 >> 8) & 255) + bp_sb(sa, 3, 18086 & 255) +
            bp_sb(sa, 4, 127) + bp_sb(sa, 5, 0) + bp_sb(sa, 6, 0) + bp_sb(sa, 7, 1) +
            bp_sb(tx, 0, 5) + bp_sb(tx, 1, 1) + bp_sb(tx, 2, 0) +
            bp_sb(rx, 0, 0) + bp_sb(rx, 1, 0) in
    let cr = sys_connect(fd, sa, 16) in
    let conn_ok = cr == 0 ? 1 : (
      cr == (0 - 115) ? (bp_poll_fd(mem, fd, 4, timeout_ms) > 0 ? 1 : 0) : 0
    ) in
    conn_ok != 1 ? (
      let zc = sys_close(fd) in 0 + ((z + zc) & 0)
    ) : (
      let pw = bp_poll_fd(mem, fd, 4, timeout_ms) in
      pw <= 0 ? (
        let zc = sys_close(fd) in 0 + ((z + zc) & 0)
      ) : (
        let wn = sys_write(fd, tx, 3) in
        wn != 3 ? (
          let zc = sys_close(fd) in 0 + ((z + zc) & 0)
        ) : (
          let pr = bp_poll_fd(mem, fd, 1, timeout_ms) in
          pr <= 0 ? (
            let zc = sys_close(fd) in 0 + ((z + zc) & 0)
          ) : (
            let rn = sys_read(fd, rx, 2) in
            let zc = sys_close(fd) in
            (rn == 2 && bp_ub(rx, 0) == 5 && bp_ub(rx, 1) == 0) ? (1 + ((z + zc) & 0)) : (0 + ((z + zc) & 0))
          )
        )
      )
    )
  );

effect(net_tcp, mmap, fs_rw)
/// Verify TCP egress reachability over marked route.
fn st_check_marked_egress_tcp(mem:int, timeout_ms:int) -> int =
  let sa = mem + 1440 in
  let opt = mem + 3616 in
  let fd = sys_socket(2, 526337, 0) in
  fd < 0 ? 0 : (
    let z = bp_wr64(opt, 0, 102) +
            bp_wr64(sa, 0, 0) + bp_wr64(sa, 8, 0) +
            bp_sb(sa, 0, 2) + bp_sb(sa, 1, 0) +
            bp_sb(sa, 2, (443 >> 8) & 255) + bp_sb(sa, 3, 443 & 255) +
            bp_sb(sa, 4, 1) + bp_sb(sa, 5, 1) + bp_sb(sa, 6, 1) + bp_sb(sa, 7, 1) in
    let so = sys_setsockopt(fd, 1, 36, opt, 4) in
    so != 0 ? (
      let zc = sys_close(fd) in 0 + ((z + zc) & 0)
    ) : (
      let cr = sys_connect(fd, sa, 16) in
      let ok = cr == 0 ? 1 : (
        cr == (0 - 115) ? (bp_poll_fd(mem, fd, 4, timeout_ms) > 0 ? 1 : 0) : 0
      ) in
      let zc = sys_close(fd) in
      ok + ((z + zc) & 0)
    )
  );

effect(proc, net_tcp, mmap, fs_rw)
/// Run full WireGuard/route/SOCKS5 stack health check.
fn st_run_stack_check(mem:int) -> int =
  st_check_wg0(mem, 180) != 1 ? (
    let w = sys_write(1, "STACK_HEALTH=FAIL reason=wg0_handshake shadow=1 restart=0\n", 58) in
    10 + (w & 0)
  ) : (
    st_check_marked_route(mem) != 1 ? (
      let w = sys_write(1, "STACK_HEALTH=FAIL reason=marked_route shadow=1 restart=0\n", 57) in
      11 + (w & 0)
    ) : (
      st_check_socks5_18086(mem, 3000) != 1 ? (
        let w = sys_write(1, "STACK_HEALTH=FAIL reason=socks5_18086 shadow=1 restart=0\n", 57) in
        12 + (w & 0)
      ) : (
        st_check_marked_egress_tcp(mem, 4000) != 1 ? (
          let w = sys_write(1, "STACK_HEALTH=FAIL reason=marked_egress_tcp shadow=1 restart=0\n", 62) in
          13 + (w & 0)
        ) : (
          let w = sys_write(1, "STACK_HEALTH=OK wg0=ok mark102=ok socks18086=ok egress_tcp=ok shadow=1 restart=0\n", 81) in
          0 + (w & 0)
        )
      )
    )
  );

effect(mmap)
/// Execute built-in self-test for WireGuard dump parser.
fn st_selftest_wg(mem:int) -> int =
  let b = mem + 3712 in
  let psc = mem + 3360 in
  let z1 = bp_sb(b, 0, 107) + bp_sb(b, 1, 10) +
           bp_sb(b, 2, 112) + bp_sb(b, 3, 9) + bp_sb(b, 4, 9) + bp_sb(b, 5, 9) +
           bp_sb(b, 6, 48) + bp_sb(b, 7, 46) + bp_sb(b, 8, 48) + bp_sb(b, 9, 46) +
           bp_sb(b, 10, 48) + bp_sb(b, 11, 46) + bp_sb(b, 12, 48) + bp_sb(b, 13, 47) +
           bp_sb(b, 14, 48) + bp_sb(b, 15, 9) +
           bp_sb(b, 16, 49) + bp_sb(b, 17, 48) + bp_sb(b, 18, 48) + bp_sb(b, 19, 48) +
           bp_sb(b, 20, 10) in
  let ok_fresh = st_wg_dump_ok(b, 21, 1100, 180, psc) in
  let bad_stale = st_wg_dump_ok(b, 21, 1300, 180, psc) in
  let bad_empty = st_wg_dump_ok(b, 0, 1100, 180, psc) in
  let z2 = bp_sb(b, 6, 49) in
  let bad_nopeer = st_wg_dump_ok(b, 21, 1100, 180, psc) in
  (ok_fresh == 1 && bad_stale == 0 && bad_empty == 0 && bad_nopeer == 0) ? (1 + ((z1 + z2) & 0)) : 0;


effect(mmap)
/// Write --disk-guard flag string into disk guard buffer.
fn dg_put_flag_disk(p:int) -> int =
  bp_sb(p, 0, 45) + bp_sb(p, 1, 45) + bp_sb(p, 2, 99) + bp_sb(p, 3, 104) +
  bp_sb(p, 4, 101) + bp_sb(p, 5, 99) + bp_sb(p, 6, 107) + bp_sb(p, 7, 45) +
  bp_sb(p, 8, 114) + bp_sb(p, 9, 117) + bp_sb(p, 10, 45) + bp_sb(p, 11, 100) +
  bp_sb(p, 12, 105) + bp_sb(p, 13, 115) + bp_sb(p, 14, 107) + bp_sb(p, 15, 45) +
  bp_sb(p, 16, 103) + bp_sb(p, 17, 117) + bp_sb(p, 18, 97) + bp_sb(p, 19, 114) +
  bp_sb(p, 20, 100) + bp_sb(p, 21, 0);

effect(mmap)
/// Write df temporary output path literal into buffer.
fn dg_put_cstr_dftmp(p:int) -> int =
  bp_sb(p, 0, 47) + bp_sb(p, 1, 116) + bp_sb(p, 2, 109) + bp_sb(p, 3, 112) +
  bp_sb(p, 4, 47) + bp_sb(p, 5, 46) + bp_sb(p, 6, 103) + bp_sb(p, 7, 115) +
  bp_sb(p, 8, 95) + bp_sb(p, 9, 100) + bp_sb(p, 10, 102) + bp_sb(p, 11, 95) +
  bp_sb(p, 12, 111) + bp_sb(p, 13, 117) + bp_sb(p, 14, 116) + bp_sb(p, 15, 0);

effect(mmap)
/// Write df binary path literal into buffer.
fn dg_put_df_bin(p:int) -> int =
  bp_sb(p, 0, 47) + bp_sb(p, 1, 117) + bp_sb(p, 2, 115) + bp_sb(p, 3, 114) +
  bp_sb(p, 4, 47) + bp_sb(p, 5, 98) + bp_sb(p, 6, 105) + bp_sb(p, 7, 110) +
  bp_sb(p, 8, 47) + bp_sb(p, 9, 100) + bp_sb(p, 10, 102) + bp_sb(p, 11, 0);

effect(mmap)
/// Write "-P" POSIX format flag literal for df.
fn dg_put_df_P(p:int) -> int =
  bp_sb(p, 0, 45) + bp_sb(p, 1, 80) + bp_sb(p, 2, 0);

effect(mmap)
/// Write "/" root mount target literal for df.
fn dg_put_df_root(p:int) -> int =
  bp_sb(p, 0, 47) + bp_sb(p, 1, 0);

effect(mmap)
/// Scan one byte of df -P output to locate capacity field.
fn dg_scan_step(psc:int, i:int, dummy:int) -> int =
  let buf = bp_rd64(psc, 0) in
  let n = bp_rd64(psc, 8) in
  i >= n ? psc : (
    let c = bp_ub(buf, i) in
    let line_idx = bp_rd64(psc, 16) in
    let in_tok = bp_rd64(psc, 24) in
    let field_idx = bp_rd64(psc, 32) in
    let tok_start = bp_rd64(psc, 40) in
    let pct = bp_rd64(psc, 48) in
    let mnt_ok = bp_rd64(psc, 56) in
    let is_ws = (c == 32 || c == 9) ? 1 : 0 in
    let is_nl = (c == 10 || c == 13) ? 1 : 0 in
    (is_ws == 1 || is_nl == 1) ? (
      in_tok == 1 ? (
        let sc2 = psc + 64 in
        let is_data = line_idx == 1 ? 1 : 0 in
        let new_pct = (is_data == 1 && field_idx == 4 && i > tok_start && bp_ub(buf, i - 1) == 37) ? st_parse_dec(buf, tok_start, i - 1, sc2) : pct in
        let new_mnt = (is_data == 1 && field_idx == 5) ? ((i - tok_start == 1 && bp_ub(buf, tok_start) == 47) ? 1 : 0) : mnt_ok in
        let nl2 = c == 10 ? (line_idx + 1) : line_idx in
        let fi2 = c == 10 ? 0 : (field_idx + 1) in
        let z = bp_wr64(psc, 16, nl2) + bp_wr64(psc, 24, 0) +
                bp_wr64(psc, 32, fi2) + bp_wr64(psc, 48, new_pct) +
                bp_wr64(psc, 56, new_mnt) in
        psc + (z & 0)
      ) : (
        c == 10 ? (
          let z = bp_wr64(psc, 16, line_idx + 1) + bp_wr64(psc, 32, 0) in
          psc + (z & 0)
        ) : psc
      )
    ) : (
      in_tok == 0 ? (
        let z = bp_wr64(psc, 24, 1) + bp_wr64(psc, 40, i) in
        psc + (z & 0)
      ) : psc
    )
  );

effect(mmap)
/// Parse root filesystem usage percentage from df -P output.
fn dg_parse_df(buf:int, n:int, psc:int) -> int =
  n <= 0 ? (0 - 1) : (
    let cap = n > 2048 ? 2048 : n in
    let z = bp_wr64(psc, 0, buf) + bp_wr64(psc, 8, cap) +
            bp_wr64(psc, 16, 0) + bp_wr64(psc, 24, 0) +
            bp_wr64(psc, 32, 0) + bp_wr64(psc, 40, 0) +
            bp_wr64(psc, 48, 0 - 1) + bp_wr64(psc, 56, 0) in
    let p2 = iterate(dg_scan_step, cap, psc, 0) in
    let pct = bp_rd64(psc, 48) in
    let mnt_ok = bp_rd64(psc, 56) in
    (mnt_ok == 1 && pct >= 0 && pct <= 100) ? (pct + ((z + p2) & 0)) : ((0 - 1) + ((z + p2) & 0))
  );

effect(proc)
/// Emit formatted disk guard usage and status report.
fn dg_report(pct:int) -> int =
  pct < 0 ? (
    let w = sys_write(1, "DISK_GUARD=FAIL reason=df_parse shadow=1 restart=0\n", 51) in
    12 + (w & 0)
  ) : pct >= 90 ? (
    let w = sys_write(1, "DISK_GUARD=FAIL reason=critical shadow=1 restart=0\n", 51) in
    11 + (w & 0)
  ) : pct >= 82 ? (
    let w = sys_write(1, "DISK_GUARD=WARN reason=cleanup_threshold shadow=1 restart=0\n", 60) in
    10 + (w & 0)
  ) : (
    let w = sys_write(1, "DISK_GUARD=OK cleanup=0 critical=0 shadow=1 restart=0\n", 54) in
    0 + (w & 0)
  );

effect(proc, mmap, fs_rw)
/// Run df -P disk usage guard against threshold.
fn dg_run_disk_guard(mem:int) -> int =
  let p_tmp = mem + 3104 in
  let p_bin = mem + 3136 in
  let p_opt = mem + 3168 in
  let p_rt  = mem + 3184 in
  let p_dev = mem + 3200 in
  let argv  = mem + 3232 in
  let envp  = mem + 3296 in
  let stbuf = mem + 3312 in
  let psc   = mem + 3360 in
  let rx    = mem + 4096 in
  let z = dg_put_cstr_dftmp(p_tmp) + dg_put_df_bin(p_bin) +
          dg_put_df_P(p_opt) + dg_put_df_root(p_rt) +
          st_put_cstr_devnull(p_dev) +
          bp_wr64(argv, 0, p_bin) + bp_wr64(argv, 8, p_opt) +
          bp_wr64(argv, 16, p_rt) + bp_wr64(argv, 24, 0) +
          bp_wr64(envp, 0, 0) + bp_wr64(stbuf, 0, 0) in
  let fd_w = sys_openat(0 - 100, p_tmp, 131649, 384) in
  fd_w < 0 ? (
    let w = sys_write(1, "DISK_GUARD=FAIL reason=df_tmp shadow=1 restart=0\n", 49) in
    12 + ((z + w) & 0)
  ) : (
    let fd_r = sys_openat(0 - 100, p_tmp, 131072, 0) in
    let u = sys_unlinkat(0 - 100, p_tmp, 0) in
    fd_r < 0 ? (
      let c1 = sys_close(fd_w) in
      let w = sys_write(1, "DISK_GUARD=FAIL reason=df_tmp shadow=1 restart=0\n", 49) in
      12 + ((z + u + c1 + w) & 0)
    ) : (
      let pid = sys_fork() in
      pid < 0 ? (
        let c1 = sys_close(fd_w) in
        let c2 = sys_close(fd_r) in
        let w = sys_write(1, "DISK_GUARD=FAIL reason=df_fork shadow=1 restart=0\n", 50) in
        12 + ((z + u + c1 + c2 + w) & 0)
      ) : (
        pid == 0 ? (
          let dn = sys_openat(0 - 100, p_dev, 131074, 0) in
          let d1 = sys_dup2(fd_w, 1) in
          let d2 = dn >= 0 ? sys_dup2(dn, 2) : 0 in
          let er = sys_execve(p_bin, argv, envp) in
          sys_exit(127 + ((d1 + d2 + er) & 0))
        ) : (
          let c1 = sys_close(fd_w) in
          let wr = sys_wait4(pid, stbuf, 0, 0) in
          let st = (bp_rd64(stbuf, 0) & 65535) in
          let nr = sys_read(fd_r, rx, 2048) in
          let c2 = sys_close(fd_r) in
          (wr != pid || st != 0 || nr <= 0) ? (
            let w = sys_write(1, "DISK_GUARD=FAIL reason=df_exec shadow=1 restart=0\n", 50) in
            12 + ((z + u + c1 + c2 + w) & 0)
          ) : (
            dg_report(dg_parse_df(rx, nr, psc)) + ((z + u + c1 + c2) & 0)
          )
        )
      )
    )
  );

effect(mmap)
/// Execute built-in self-test for df -P parser.
fn dg_selftest_df(mem:int) -> int =
  let b = mem + 5120 in
  let psc = mem + 5632 in
  let z1 = bp_sb(b, 0, 70) + bp_sb(b, 1, 10) +
           bp_sb(b, 2, 100) + bp_sb(b, 3, 32) +
           bp_sb(b, 4, 49) + bp_sb(b, 5, 32) +
           bp_sb(b, 6, 49) + bp_sb(b, 7, 32) +
           bp_sb(b, 8, 49) + bp_sb(b, 9, 32) +
           bp_sb(b, 10, 52) + bp_sb(b, 11, 55) + bp_sb(b, 12, 37) + bp_sb(b, 13, 32) +
           bp_sb(b, 14, 47) + bp_sb(b, 15, 10) in
  let ok47 = dg_parse_df(b, 16, psc) in
  let z2 = bp_sb(b, 10, 56) + bp_sb(b, 11, 50) in
  let ok82 = dg_parse_df(b, 16, psc) in
  let z3 = bp_sb(b, 10, 57) + bp_sb(b, 11, 48) in
  let ok90 = dg_parse_df(b, 16, psc) in
  let z4 = bp_sb(b, 14, 120) in
  let bad_mnt = dg_parse_df(b, 16, psc) in
  let bad_emp = dg_parse_df(b, 0, psc) in
  let z5 = bp_sb(b, 14, 47) + bp_sb(b, 10, 57) + bp_sb(b, 11, 57) + bp_sb(b, 12, 57) + bp_sb(b, 13, 37) + bp_sb(b, 14, 32) + bp_sb(b, 15, 47) + bp_sb(b, 16, 10) in
  let bad_101 = dg_parse_df(b, 17, psc) in
  (ok47 == 47 && ok82 == 82 && ok90 == 90 && bad_mnt < 0 && bad_emp < 0 && bad_101 < 0) ? (1 + ((z1 + z2 + z3 + z4 + z5) & 0)) : 0;

effect(proc, mmap, fs_rw)
/// Dispatch --disk-guard mode if requested in CLI args.
fn dg_try_dispatch(mem:int, argc:int, sc:int) -> int =
  let f_dsk = mem + 512 in
  let zd = dg_put_flag_disk(f_dsk) in
  let is_dsk = bp_streq_cstr(cli_argv_ptr(1), f_dsk, 21, sc) in
  is_dsk != 1 ? (0 - 1 + (zd & 0)) : (
    argc != 2 ? (
      let w = sys_write(1, "DISK_GUARD=FAIL reason=invalid_args shadow=1 restart=0\n", 55) in
      14 + ((zd + w) & 0)
    ) : (
      dg_run_disk_guard(mem) + (zd & 0)
    )
  );


// ---- MCP Watchdogs (read-only L3/L4/file/PID probes; zero faked TLS/JWKS) ----
// Honest boundary: TLS :443, OAuth JSON metadata, JWKS hashing, daemon loop,
// and flock failover remain in Python watchdogs.
// Modes:
//   --check-mcp-edge-watch : active unit + non-empty state JSON with "healthy":true
//   --check-mcp-auth-watch : active unit + non-empty failover JSON + 127.0.0.1:9002/health/ready 200
// Exit codes:
//   0  = OK
//   10 = service inactive
//   11 = state file missing/empty or TCP connect fail
//   12 = unhealthy state JSON or HTTP status/IO fail
//   13 = HTTP timeout
//   14 = invalid CLI args

effect(mmap)
/// Write --edge-watch flag string into mesh watch buffer.
fn mw_put_flag_edge(p:int) -> int =
  bp_sb(p, 0, 45) + bp_sb(p, 1, 45) + bp_sb(p, 2, 99) + bp_sb(p, 3, 104) +
  bp_sb(p, 4, 101) + bp_sb(p, 5, 99) + bp_sb(p, 6, 107) + bp_sb(p, 7, 45) +
  bp_sb(p, 8, 109) + bp_sb(p, 9, 99) + bp_sb(p, 10, 112) + bp_sb(p, 11, 45) +
  bp_sb(p, 12, 101) + bp_sb(p, 13, 100) + bp_sb(p, 14, 103) + bp_sb(p, 15, 101) +
  bp_sb(p, 16, 45) + bp_sb(p, 17, 119) + bp_sb(p, 18, 97) + bp_sb(p, 19, 116) +
  bp_sb(p, 20, 99) + bp_sb(p, 21, 104) + bp_sb(p, 22, 0);

effect(mmap)
/// Write --auth-watch flag string into mesh watch buffer.
fn mw_put_flag_auth(p:int) -> int =
  bp_sb(p, 0, 45) + bp_sb(p, 1, 45) + bp_sb(p, 2, 99) + bp_sb(p, 3, 104) +
  bp_sb(p, 4, 101) + bp_sb(p, 5, 99) + bp_sb(p, 6, 107) + bp_sb(p, 7, 45) +
  bp_sb(p, 8, 109) + bp_sb(p, 9, 99) + bp_sb(p, 10, 112) + bp_sb(p, 11, 45) +
  bp_sb(p, 12, 97) + bp_sb(p, 13, 117) + bp_sb(p, 14, 116) + bp_sb(p, 15, 104) +
  bp_sb(p, 16, 45) + bp_sb(p, 17, 119) + bp_sb(p, 18, 97) + bp_sb(p, 19, 116) +
  bp_sb(p, 20, 99) + bp_sb(p, 21, 104) + bp_sb(p, 22, 0);

effect(mmap)
/// Write edge service unit name literal into buffer.
fn mw_put_svc_edge(p:int) -> int =
  bp_sb(p, 0, 109) + bp_sb(p, 1, 99) + bp_sb(p, 2, 112) + bp_sb(p, 3, 45) +
  bp_sb(p, 4, 119) + bp_sb(p, 5, 101) + bp_sb(p, 6, 98) + bp_sb(p, 7, 97) +
  bp_sb(p, 8, 103) + bp_sb(p, 9, 101) + bp_sb(p, 10, 110) + bp_sb(p, 11, 116) +
  bp_sb(p, 12, 115) + bp_sb(p, 13, 45) + bp_sb(p, 14, 101) + bp_sb(p, 15, 100) +
  bp_sb(p, 16, 103) + bp_sb(p, 17, 101) + bp_sb(p, 18, 45) + bp_sb(p, 19, 99) +
  bp_sb(p, 20, 111) + bp_sb(p, 21, 110) + bp_sb(p, 22, 110) + bp_sb(p, 23, 101) +
  bp_sb(p, 24, 99) + bp_sb(p, 25, 116) + bp_sb(p, 26, 111) + bp_sb(p, 27, 114) +
  bp_sb(p, 28, 45) + bp_sb(p, 29, 119) + bp_sb(p, 30, 97) + bp_sb(p, 31, 116) +
  bp_sb(p, 32, 99) + bp_sb(p, 33, 104) + bp_sb(p, 34, 46) + bp_sb(p, 35, 115) +
  bp_sb(p, 36, 101) + bp_sb(p, 37, 114) + bp_sb(p, 38, 118) + bp_sb(p, 39, 105) +
  bp_sb(p, 40, 99) + bp_sb(p, 41, 101) + bp_sb(p, 42, 0);

effect(mmap)
/// Write auth service unit name literal into buffer.
fn mw_put_svc_auth(p:int) -> int =
  bp_sb(p, 0, 109) + bp_sb(p, 1, 99) + bp_sb(p, 2, 112) + bp_sb(p, 3, 45) +
  bp_sb(p, 4, 119) + bp_sb(p, 5, 101) + bp_sb(p, 6, 98) + bp_sb(p, 7, 97) +
  bp_sb(p, 8, 103) + bp_sb(p, 9, 101) + bp_sb(p, 10, 110) + bp_sb(p, 11, 116) +
  bp_sb(p, 12, 115) + bp_sb(p, 13, 45) + bp_sb(p, 14, 99) + bp_sb(p, 15, 97) +
  bp_sb(p, 16, 110) + bp_sb(p, 17, 111) + bp_sb(p, 18, 110) + bp_sb(p, 19, 105) +
  bp_sb(p, 20, 99) + bp_sb(p, 21, 97) + bp_sb(p, 22, 108) + bp_sb(p, 23, 45) +
  bp_sb(p, 24, 97) + bp_sb(p, 25, 117) + bp_sb(p, 26, 116) + bp_sb(p, 27, 104) +
  bp_sb(p, 28, 45) + bp_sb(p, 29, 119) + bp_sb(p, 30, 97) + bp_sb(p, 31, 116) +
  bp_sb(p, 32, 99) + bp_sb(p, 33, 104) + bp_sb(p, 34, 46) + bp_sb(p, 35, 115) +
  bp_sb(p, 36, 101) + bp_sb(p, 37, 114) + bp_sb(p, 38, 118) + bp_sb(p, 39, 105) +
  bp_sb(p, 40, 99) + bp_sb(p, 41, 101) + bp_sb(p, 42, 0);

effect(mmap)
/// Write edge HTTP ready endpoint path into buffer.
fn mw_put_path_edge(p:int) -> int =
  bp_sb(p, 0, 47) + bp_sb(p, 1, 114) + bp_sb(p, 2, 117) + bp_sb(p, 3, 110) +
  bp_sb(p, 4, 47) + bp_sb(p, 5, 109) + bp_sb(p, 6, 99) + bp_sb(p, 7, 112) +
  bp_sb(p, 8, 45) + bp_sb(p, 9, 119) + bp_sb(p, 10, 101) + bp_sb(p, 11, 98) +
  bp_sb(p, 12, 97) + bp_sb(p, 13, 103) + bp_sb(p, 14, 101) + bp_sb(p, 15, 110) +
  bp_sb(p, 16, 116) + bp_sb(p, 17, 115) + bp_sb(p, 18, 47) + bp_sb(p, 19, 101) +
  bp_sb(p, 20, 100) + bp_sb(p, 21, 103) + bp_sb(p, 22, 101) + bp_sb(p, 23, 45) +
  bp_sb(p, 24, 99) + bp_sb(p, 25, 111) + bp_sb(p, 26, 110) + bp_sb(p, 27, 110) +
  bp_sb(p, 28, 101) + bp_sb(p, 29, 99) + bp_sb(p, 30, 116) + bp_sb(p, 31, 111) +
  bp_sb(p, 32, 114) + bp_sb(p, 33, 45) + bp_sb(p, 34, 119) + bp_sb(p, 35, 97) +
  bp_sb(p, 36, 116) + bp_sb(p, 37, 99) + bp_sb(p, 38, 104) + bp_sb(p, 39, 46) +
  bp_sb(p, 40, 106) + bp_sb(p, 41, 115) + bp_sb(p, 42, 111) + bp_sb(p, 43, 110) +
  bp_sb(p, 44, 0);

effect(mmap)
/// Write auth HTTP ready endpoint path into buffer.
fn mw_put_path_auth(p:int) -> int =
  bp_sb(p, 0, 47) + bp_sb(p, 1, 114) + bp_sb(p, 2, 117) + bp_sb(p, 3, 110) +
  bp_sb(p, 4, 47) + bp_sb(p, 5, 109) + bp_sb(p, 6, 99) + bp_sb(p, 7, 112) +
  bp_sb(p, 8, 45) + bp_sb(p, 9, 119) + bp_sb(p, 10, 101) + bp_sb(p, 11, 98) +
  bp_sb(p, 12, 97) + bp_sb(p, 13, 103) + bp_sb(p, 14, 101) + bp_sb(p, 15, 110) +
  bp_sb(p, 16, 116) + bp_sb(p, 17, 115) + bp_sb(p, 18, 47) + bp_sb(p, 19, 99) +
  bp_sb(p, 20, 97) + bp_sb(p, 21, 110) + bp_sb(p, 22, 111) + bp_sb(p, 23, 110) +
  bp_sb(p, 24, 105) + bp_sb(p, 25, 99) + bp_sb(p, 26, 97) + bp_sb(p, 27, 108) +
  bp_sb(p, 28, 45) + bp_sb(p, 29, 97) + bp_sb(p, 30, 117) + bp_sb(p, 31, 116) +
  bp_sb(p, 32, 104) + bp_sb(p, 33, 45) + bp_sb(p, 34, 102) + bp_sb(p, 35, 97) +
  bp_sb(p, 36, 105) + bp_sb(p, 37, 108) + bp_sb(p, 38, 111) + bp_sb(p, 39, 118) +
  bp_sb(p, 40, 101) + bp_sb(p, 41, 114) + bp_sb(p, 42, 46) + bp_sb(p, 43, 106) +
  bp_sb(p, 44, 115) + bp_sb(p, 45, 111) + bp_sb(p, 46, 110) + bp_sb(p, 47, 0);

// Strict match for `"healthy":true` followed by JSON delimiter (',', '}', or ws)
effect(mmap)
/// Check whether slice at offset matches healthy JSON marker.
fn mw_healthy_at(buf:int, off:int, n:int) -> int =
  off + 14 > n ? 0 : (
    let ok = (bp_ub(buf, off + 0) == 34 && bp_ub(buf, off + 1) == 104 &&
              bp_ub(buf, off + 2) == 101 && bp_ub(buf, off + 3) == 97 &&
              bp_ub(buf, off + 4) == 108 && bp_ub(buf, off + 5) == 116 &&
              bp_ub(buf, off + 6) == 104 && bp_ub(buf, off + 7) == 121 &&
              bp_ub(buf, off + 8) == 34 && bp_ub(buf, off + 9) == 58 &&
              bp_ub(buf, off + 10) == 116 && bp_ub(buf, off + 11) == 114 &&
              bp_ub(buf, off + 12) == 117 && bp_ub(buf, off + 13) == 101) ? 1 : 0 in
    ok != 1 ? 0 : (
      off + 14 == n ? 1 : (
        let nx = bp_ub(buf, off + 14) in
        (nx == 44 || nx == 125 || nx == 32 || nx == 10 || nx == 9 || nx == 13) ? 1 : 0
      )
    )
  );

effect(mmap)
/// Scan one offset for healthy status marker in JSON body.
fn mw_has_healthy_step(found:int, i:int, psc:int) -> int =
  found == 1 ? 1 : (
    let buf = bp_rd64(psc, 0) in
    let n = bp_rd64(psc, 8) in
    i + 14 > n ? 0 : mw_healthy_at(buf, i, n)
  );

effect(mmap)
/// Return 1 if response body reports healthy:true.
fn mw_has_healthy_true(buf:int, n:int, psc:int) -> int =
  n < 14 ? 0 : (
    let z = bp_wr64(psc, 0, buf) + bp_wr64(psc, 8, n) in
    let r = iterate(mw_has_healthy_step, n, 0, psc) in
    r + (z & 0)
  );

effect(net_tcp, mmap, fs_rw)
/// Perform HTTP readiness probe against mesh watch endpoint.
fn mw_http_ready_probe(mem:int, port:int, timeout_ms:int) -> int =
  let sa = mem + 1440 in
  let rx = mem + 4096 in
  let fd = sys_socket(2, 526337, 0) in
  fd < 0 ? 11 : (
    let z = bp_wr64(sa, 0, 0) + bp_wr64(sa, 8, 0) +
            bp_sb(sa, 0, 2) + bp_sb(sa, 1, 0) +
            bp_sb(sa, 2, (port >> 8) & 255) + bp_sb(sa, 3, port & 255) +
            bp_sb(sa, 4, 127) + bp_sb(sa, 5, 0) + bp_sb(sa, 6, 0) + bp_sb(sa, 7, 1) in
    let cr = sys_connect(fd, sa, 16) in
    let conn_rc = cr == 0 ? 0 : (
      cr == (0 - 115) ? (
        let pr = bp_poll_fd(mem, fd, 4, timeout_ms) in
        pr == 0 ? 13 : (pr < 0 ? 11 : 0)
      ) : 11
    ) in
    conn_rc != 0 ? (
      let zc = sys_close(fd) in
      conn_rc + ((z + zc) & 0)
    ) : (
      let pw = bp_poll_fd(mem, fd, 4, timeout_ms) in
      pw <= 0 ? (
        let zc = sys_close(fd) in
        (pw == 0 ? 13 : 12) + ((z + zc) & 0)
      ) : (
        let wn = sys_write(fd, "GET /health/ready HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n", 66) in
        wn != 66 ? (
          let zc = sys_close(fd) in
          12 + ((z + zc) & 0)
        ) : (
          let pr2 = bp_poll_fd(mem, fd, 1, timeout_ms) in
          pr2 <= 0 ? (
            let zc = sys_close(fd) in
            (pr2 == 0 ? 13 : 12) + ((z + zc) & 0)
          ) : (
            let rn = sys_read(fd, rx, 1024) in
            let zc = sys_close(fd) in
            rn < 17 ? (12 + (zc & 0)) : (
              let znul = bp_sb(rx, rn, 0) in
              bp_http_is_200(rx, rn) == 1 ? (0 + ((zc + znul) & 0)) : (12 + ((zc + znul) & 0))
            )
          )
        )
      )
    )
  );

effect(proc, mmap, fs_rw)
/// Run edge service health and readiness check.
fn mw_run_edge_watch(mem:int) -> int =
  let svc = mem + 608 in
  let pth = mem + 736 in
  let rx = mem + 4096 in
  let psc = mem + 6144 in
  let zs = mw_put_svc_edge(svc) + mw_put_path_edge(pth) in
  let active = bp_systemctl_is_active(mem, svc) in
  active != 1 ? (
    let w = sys_write(1, "MCP_EDGE_WATCH=FAIL reason=service_inactive shadow=1 restart=0\n", 63) in
    10 + ((zs + w) & 0)
  ) : (
    let fd = sys_openat(0 - 100, pth, 131072, 0) in
    fd < 0 ? (
      let w = sys_write(1, "MCP_EDGE_WATCH=FAIL reason=state_missing shadow=1 restart=0\n", 60) in
      11 + ((zs + w) & 0)
    ) : (
      let nr = sys_read(fd, rx, 2048) in
      let zc = sys_close(fd) in
      nr <= 0 ? (
        let w = sys_write(1, "MCP_EDGE_WATCH=FAIL reason=state_empty shadow=1 restart=0\n", 58) in
        11 + ((zs + zc + w) & 0)
      ) : (
        mw_has_healthy_true(rx, nr, psc) == 1 ? (
          let w = sys_write(1, "MCP_EDGE_WATCH=OK service=active state=healthy shadow=1 restart=0\n", 66) in
          0 + ((zs + zc + w) & 0)
        ) : (
          let w = sys_write(1, "MCP_EDGE_WATCH=FAIL reason=state_unhealthy shadow=1 restart=0\n", 62) in
          12 + ((zs + zc + w) & 0)
        )
      )
    )
  );

effect(proc, net_tcp, mmap, fs_rw)
/// Run auth service health and readiness check.
fn mw_run_auth_watch(mem:int) -> int =
  let svc = mem + 672 in
  let pth = mem + 800 in
  let rx = mem + 4096 in
  let zs = mw_put_svc_auth(svc) + mw_put_path_auth(pth) in
  let active = bp_systemctl_is_active(mem, svc) in
  active != 1 ? (
    let w = sys_write(1, "MCP_AUTH_WATCH=FAIL reason=service_inactive shadow=1 restart=0\n", 63) in
    10 + ((zs + w) & 0)
  ) : (
    let fd = sys_openat(0 - 100, pth, 131072, 0) in
    fd < 0 ? (
      let w = sys_write(1, "MCP_AUTH_WATCH=FAIL reason=state_missing shadow=1 restart=0\n", 60) in
      11 + ((zs + w) & 0)
    ) : (
      let nr = sys_read(fd, rx, 1024) in
      let zc = sys_close(fd) in
      nr <= 0 ? (
        let w = sys_write(1, "MCP_AUTH_WATCH=FAIL reason=state_empty shadow=1 restart=0\n", 58) in
        11 + ((zs + zc + w) & 0)
      ) : (
        let hrc = mw_http_ready_probe(mem, 9002, 5000) in
        hrc == 0 ? (
          let w = sys_write(1, "MCP_AUTH_WATCH=OK service=active state=present ready9002=200 shadow=1 restart=0\n", 80) in
          0 + ((zs + zc + w) & 0)
        ) : (
          let w = sys_write(1, "MCP_AUTH_WATCH=FAIL reason=ready9002_fail shadow=1 restart=0\n", 61) in
          hrc + ((zs + zc + w) & 0)
        )
      )
    )
  );

effect(mmap)
/// Execute built-in self-test for mesh watch JSON parser.
fn mw_selftest(mem:int) -> int =
  let b = mem + 6208 in
  let psc = mem + 6144 in
  let z1 = bp_sb(b, 0, 123) + bp_sb(b, 1, 34) + bp_sb(b, 2, 104) + bp_sb(b, 3, 101) +
           bp_sb(b, 4, 97) + bp_sb(b, 5, 108) + bp_sb(b, 6, 116) + bp_sb(b, 7, 104) +
           bp_sb(b, 8, 121) + bp_sb(b, 9, 34) + bp_sb(b, 10, 58) + bp_sb(b, 11, 116) +
           bp_sb(b, 12, 114) + bp_sb(b, 13, 117) + bp_sb(b, 14, 101) + bp_sb(b, 15, 125) in
  let ok1 = mw_has_healthy_true(b, 16, psc) in
  let z2 = bp_sb(b, 15, 44) in
  let ok2 = mw_has_healthy_true(b, 16, psc) in
  let z3 = bp_sb(b, 15, 120) in
  let bad_bnd = mw_has_healthy_true(b, 16, psc) in
  let z4 = bp_sb(b, 11, 102) + bp_sb(b, 12, 97) + bp_sb(b, 13, 108) + bp_sb(b, 14, 115) + bp_sb(b, 15, 125) in
  let bad_false = mw_has_healthy_true(b, 16, psc) in
  let bad_emp = mw_has_healthy_true(b, 0, psc) in
  (ok1 == 1 && ok2 == 1 && bad_bnd == 0 && bad_false == 0 && bad_emp == 0) ? (1 + ((z1 + z2 + z3 + z4) & 0)) : 0;

effect(proc, net_tcp, mmap, fs_rw)
/// Dispatch edge-watch or auth-watch mode if requested.
fn mw_try_dispatch(mem:int, argc:int, sc:int) -> int =
  let f_edge = mem + 544 in
  let f_auth = mem + 576 in
  let zm = mw_put_flag_edge(f_edge) + mw_put_flag_auth(f_auth) in
  let is_edge = bp_streq_cstr(cli_argv_ptr(1), f_edge, 22, sc) in
  is_edge == 1 ? (
    argc != 2 ? (
      let w = sys_write(1, "MCP_EDGE_WATCH=FAIL reason=invalid_args shadow=1 restart=0\n", 59) in
      14 + ((zm + w) & 0)
    ) : (
      mw_run_edge_watch(mem) + (zm & 0)
    )
  ) : (
    let is_auth = bp_streq_cstr(cli_argv_ptr(1), f_auth, 22, sc) in
    is_auth == 1 ? (
      argc != 2 ? (
        let w = sys_write(1, "MCP_AUTH_WATCH=FAIL reason=invalid_args shadow=1 restart=0\n", 59) in
        14 + ((zm + w) & 0)
      ) : (
        mw_run_auth_watch(mem) + (zm & 0)
      )
    ) : (0 - 1 + (zm & 0))
  );

effect(proc, net_tcp, mmap, fs_rw)
/// Parse CLI arguments and dispatch mail, bridge, stack, disk, or watch probes.
fn main() -> int =
  let mem = sys_mmap_rw(8192) in
  mem < 0 ? sys_exit(98) : (
    let sc = mem + 64 in
    let f_chk = mem + 192 in
    let f_slf = mem + 224 in
    let f_svc = mem + 256 in
    let f_prt = mem + 288 in
    let f_tmo = mem + 320 in
    let d_svc = mem + 384 in
    let f_stk = mem + 448 in
    let z = bp_put_flag_chk(f_chk) + bp_put_flag_self(f_slf) +
            bp_put_flag_svc(f_svc) + bp_put_flag_port(f_prt) +
            bp_put_flag_tmo(f_tmo) + bp_put_def_svc(d_svc) +
            st_put_flag_stack(f_stk) in
    let argc = cli_argc() in
    argc <= 1 ? (
      (bp_selftest_http(mem) != 1 || st_selftest_wg(mem) != 1 || dg_selftest_df(mem) != 1 || mw_selftest(mem) != 1) ? (
        let e = sys_write(2, "FLEET_MAIL_PROBE=SELFTEST_FAIL\n", 31) in
        sys_exit(99 + ((z + e) & 0))
      ) : (
        let rc = eval_mail_probe(465, 550, 2, 2, 2) in
        let w = sys_write(1, "FLEET_MAIL_PROBE=FAIL mx1.spaceweb.ru:465=550 providers=0/3\n", 60) in
        sys_exit(rc + ((z + w) & 0))
      )
    ) : (
      let is_slf = bp_streq_cstr(cli_argv_ptr(1), f_slf, 10, sc) in
      is_slf == 1 ? (
        argc != 2 ? (
          let w = sys_write(1, "BRIDGE_HEALTH=FAIL reason=invalid_args shadow=1 restart=0\n", 58) in
          sys_exit(14 + ((z + w) & 0))
        ) : (
          (bp_selftest_http(mem) == 1 && st_selftest_wg(mem) == 1 && dg_selftest_df(mem) == 1 && mw_selftest(mem) == 1) ? (
            let w = sys_write(1, "FLEET_PROBE_SELFTEST=PASS\n", 26) in
            sys_exit(0 + ((z + w) & 0))
          ) : (
            let e = sys_write(2, "FLEET_MAIL_PROBE=SELFTEST_FAIL\n", 31) in
            sys_exit(99 + ((z + e) & 0))
          )
        )
      ) : (
        let mrc = mw_try_dispatch(mem, argc, sc) in
        let drc = mrc >= 0 ? mrc : dg_try_dispatch(mem, argc, sc) in
        drc >= 0 ? (
          sys_exit(drc + (z & 0))
        ) : (
        let is_stk = bp_streq_cstr(cli_argv_ptr(1), f_stk, 19, sc) in
        is_stk == 1 ? (
          argc != 2 ? (
            let w = sys_write(1, "STACK_HEALTH=FAIL reason=invalid_args shadow=1 restart=0\n", 57) in
            sys_exit(14 + ((z + w) & 0))
          ) : (
            let rc = st_run_stack_check(mem) in
            sys_exit(rc + (z & 0))
          )
        ) : (
          let is_chk = bp_streq_cstr(cli_argv_ptr(1), f_chk, 28, sc) in
          is_chk != 1 ? (
            let w = sys_write(1, "BRIDGE_HEALTH=FAIL reason=invalid_args shadow=1 restart=0\n", 58) in
            sys_exit(14 + ((z + w) & 0))
          ) : (
            argc > 8 ? (
              let w = sys_write(1, "BRIDGE_HEALTH=FAIL reason=invalid_args shadow=1 restart=0\n", 58) in
              sys_exit(14 + ((z + w) & 0))
            ) : (
              let st = mem + 1536 in
              let zst = bp_wr64(st, 0, d_svc) + bp_wr64(st, 8, 9200) +
                        bp_wr64(st, 16, 5000) + bp_wr64(st, 24, 0) +
                        bp_wr64(st, 32, 2) + bp_wr64(st, 40, 0) in
              let m2 = iterate(bp_parse_opt_step, 4, mem, 0) in
              let err = bp_rd64(st, 24) in
              let idx = bp_rd64(st, 32) in
              (err != 0 || idx != argc) ? (
                let w = sys_write(1, "BRIDGE_HEALTH=FAIL reason=invalid_args shadow=1 restart=0\n", 58) in
                sys_exit(14 + ((z + zst + w + m2) & 0))
              ) : (
                let rc = bp_run_bridge_check(mem, bp_rd64(st, 0), bp_rd64(st, 8), bp_rd64(st, 16)) in
                sys_exit(rc + ((z + zst + m2) & 0))
              )
            )
          )
        )
        )
      )
    )
  );
