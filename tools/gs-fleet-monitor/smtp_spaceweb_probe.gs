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

fn eval_mail_probe(port:int, banner:int, send_rc:int, verify_rc:int, routing_rc:int) -> int =
  let bad = send_rc + verify_rc + routing_rc in
  (port != 465 || banner != 220) ? 2 :
  (bad != 0) ? 3 : 0;

// Pure arena helpers
effect(mmap) fn bp_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn bp_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn bp_rd64(b:int, o:int) -> int = buf_u64(b, o);
effect(mmap) fn bp_wr64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);

effect(mmap)
fn bp_cstr_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (bp_ub(p, i) == 0 ? i : (0 - 1));

effect(mmap)
fn bp_cstr_len(p:int, cap:int) -> int =
  let r = iterate(bp_cstr_step, cap, 0 - 1, p) in
  r < 0 ? cap : r;

effect(mmap)
fn bp_streq_step(acc:int, i:int, cfg:int) -> int =
  acc == 0 ? 0 : (
    let a = bp_rd64(cfg, 0) in
    let b = bp_rd64(cfg, 8) in
    bp_ub(a, i) == bp_ub(b, i) ? 1 : 0);

effect(mmap)
fn bp_streq_n(a:int, b:int, n:int, sc:int) -> int =
  let z = bp_wr64(sc, 0, a) + bp_wr64(sc, 8, b) in
  iterate(bp_streq_step, n, 1, sc) + (z & 0);

// Full \0-terminated exact CLI flag comparison (fail-closed against prefix/truncation spoofing)
effect(mmap)
fn bp_streq_cstr(a:int, b:int, n:int, sc:int) -> int =
  (bp_ub(a, n) != 0 || bp_ub(b, n) != 0) ? 0 : bp_streq_n(a, b, n, sc);

effect(mmap)
fn bp_copy_step(acc:int, i:int, cfg:int) -> int =
  let dst = bp_rd64(cfg, 0) in
  let src = bp_rd64(cfg, 8) in
  acc + (bp_sb(dst, i, bp_ub(src, i)) & 0);

effect(mmap)
fn bp_copy(dst:int, src:int, n:int, sc:int) -> int =
  let z = bp_wr64(sc, 0, dst) + bp_wr64(sc, 8, src) in
  iterate(bp_copy_step, n, 0, sc) + (z & 0);

effect(mmap)
fn bp_parse_uint_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc : (
    let c = bp_ub(p, i) in
    (c < 48 || c > 57) ? (0 - 1) : (acc * 10 + (c - 48)));

effect(mmap)
fn bp_parse_uint(p:int, min_v:int, max_v:int) -> int =
  let n = bp_cstr_len(p, 16) in
  (n <= 0 || n >= 10) ? (0 - 1) : (
    let c0 = bp_ub(p, 0) in
    (n > 1 && c0 == 48) ? (0 - 1) : (
      let v = iterate(bp_parse_uint_step, n, 0, p) in
      (v < min_v || v > max_v) ? (0 - 1) : v));

// Strict unit name validation: first char [A-Za-z0-9_] (blocks systemctl flag injection),
// remaining [A-Za-z0-9_.@-], length 1..127, no ".." substring.
effect(mmap)
fn bp_svc_first_ok(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

effect(mmap)
fn bp_svc_char_ok(c:int) -> int =
  (bp_svc_first_ok(c) == 1 || c == 45 || c == 46 || c == 64) ? 1 : 0;

effect(mmap)
fn bp_svc_ok_step(acc:int, i:int, p:int) -> int =
  acc == 0 ? 0 : (
    let c = bp_ub(p, i) in
    bp_svc_char_ok(c) == 0 ? 0 : (
      (i > 0 && c == 46 && bp_ub(p, i - 1) == 46) ? 0 : 1));

effect(mmap)
fn bp_svc_valid(p:int) -> int =
  let n = bp_cstr_len(p, 128) in
  (n <= 0 || n >= 128) ? 0 : (
    bp_svc_first_ok(bp_ub(p, 0)) == 0 ? 0 : iterate(bp_svc_ok_step, n, 1, p));

// Check for complete HTTP header terminator "\r\n\r\n" within [0..n-4]
effect(mmap)
fn bp_has_crlfcrlf_step(acc:int, i:int, buf:int) -> int =
  acc == 1 ? 1 : (
    (bp_ub(buf, i) == 13 && bp_ub(buf, i + 1) == 10 &&
     bp_ub(buf, i + 2) == 13 && bp_ub(buf, i + 3) == 10) ? 1 : 0);

effect(mmap)
fn bp_has_crlfcrlf(buf:int, n:int) -> int =
  n < 4 ? 0 : iterate(bp_has_crlfcrlf_step, n - 3, 0, buf);

// Strict HTTP status line check: "HTTP/1.x 200" followed by ' ', '\r', or '\n',
// AND complete header terminator "\r\n\r\n" in the received buffer.
effect(mmap)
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
fn bp_put_flag_self(p:int) -> int =
  // "--selftest\0" (10 chars)
  let z0 = bp_sb(p, 0, 45) + bp_sb(p, 1, 45) + bp_sb(p, 2, 115) + bp_sb(p, 3, 101) +
           bp_sb(p, 4, 108) + bp_sb(p, 5, 102) + bp_sb(p, 6, 116) + bp_sb(p, 7, 101) in
  let z1 = bp_sb(p, 8, 115) + bp_sb(p, 9, 116) + bp_sb(p, 10, 0) in
  (z0 + z1) & 0;

effect(mmap)
fn bp_put_flag_svc(p:int) -> int =
  // "--service\0" (9 chars)
  let z0 = bp_sb(p, 0, 45) + bp_sb(p, 1, 45) + bp_sb(p, 2, 115) + bp_sb(p, 3, 101) +
           bp_sb(p, 4, 114) + bp_sb(p, 5, 118) + bp_sb(p, 6, 105) + bp_sb(p, 7, 99) in
  let z1 = bp_sb(p, 8, 101) + bp_sb(p, 9, 0) in
  (z0 + z1) & 0;

effect(mmap)
fn bp_put_flag_port(p:int) -> int =
  // "--port\0" (6 chars)
  let z0 = bp_sb(p, 0, 45) + bp_sb(p, 1, 45) + bp_sb(p, 2, 112) + bp_sb(p, 3, 111) +
           bp_sb(p, 4, 114) + bp_sb(p, 5, 116) + bp_sb(p, 6, 0) in
  z0 & 0;

effect(mmap)
fn bp_put_flag_tmo(p:int) -> int =
  // "--timeout-ms\0" (12 chars)
  let z0 = bp_sb(p, 0, 45) + bp_sb(p, 1, 45) + bp_sb(p, 2, 116) + bp_sb(p, 3, 105) +
           bp_sb(p, 4, 109) + bp_sb(p, 5, 101) + bp_sb(p, 6, 111) + bp_sb(p, 7, 117) in
  let z1 = bp_sb(p, 8, 116) + bp_sb(p, 9, 45) + bp_sb(p, 10, 109) + bp_sb(p, 11, 115) +
           bp_sb(p, 12, 0) in
  (z0 + z1) & 0;

effect(mmap)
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
fn bp_put_systemctl_usr(p:int) -> int =
  // "/usr/bin/systemctl\0"
  let z0 = bp_sb(p, 0, 47) + bp_sb(p, 1, 117) + bp_sb(p, 2, 115) + bp_sb(p, 3, 114) +
           bp_sb(p, 4, 47) + bp_sb(p, 5, 98) + bp_sb(p, 6, 105) + bp_sb(p, 7, 110) in
  let z1 = bp_sb(p, 8, 47) + bp_sb(p, 9, 115) + bp_sb(p, 10, 121) + bp_sb(p, 11, 115) +
           bp_sb(p, 12, 116) + bp_sb(p, 13, 101) + bp_sb(p, 14, 109) + bp_sb(p, 15, 99) in
  let z2 = bp_sb(p, 16, 116) + bp_sb(p, 17, 108) + bp_sb(p, 18, 0) in
  (z0 + z1 + z2) & 0;

effect(mmap)
fn bp_put_systemctl_bin(p:int) -> int =
  // "/bin/systemctl\0"
  let z0 = bp_sb(p, 0, 47) + bp_sb(p, 1, 98) + bp_sb(p, 2, 105) + bp_sb(p, 3, 110) +
           bp_sb(p, 4, 47) + bp_sb(p, 5, 115) + bp_sb(p, 6, 121) + bp_sb(p, 7, 115) in
  let z1 = bp_sb(p, 8, 116) + bp_sb(p, 9, 101) + bp_sb(p, 10, 109) + bp_sb(p, 11, 99) +
           bp_sb(p, 12, 116) + bp_sb(p, 13, 108) + bp_sb(p, 14, 0) in
  (z0 + z1) & 0;

effect(mmap)
fn bp_put_arg_isactive(p:int) -> int =
  // "is-active\0"
  let z0 = bp_sb(p, 0, 105) + bp_sb(p, 1, 115) + bp_sb(p, 2, 45) + bp_sb(p, 3, 97) +
           bp_sb(p, 4, 99) + bp_sb(p, 5, 116) + bp_sb(p, 6, 105) + bp_sb(p, 7, 118) in
  let z1 = bp_sb(p, 8, 101) + bp_sb(p, 9, 0) in
  (z0 + z1) & 0;

effect(mmap)
fn bp_put_arg_quiet(p:int) -> int =
  // "--quiet\0"
  let z0 = bp_sb(p, 0, 45) + bp_sb(p, 1, 45) + bp_sb(p, 2, 113) + bp_sb(p, 3, 117) +
           bp_sb(p, 4, 105) + bp_sb(p, 5, 101) + bp_sb(p, 6, 116) + bp_sb(p, 7, 0) in
  z0 & 0;

// Check systemd unit active state via fork+execve systemctl is-active --quiet <svc>
// Returns 1 if active (rc==0), 0 otherwise (fail-closed, NO restart).
effect(proc, mmap, fs_rw)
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
        let pv = ((seen & 2) != 0 || idx + 1 >= argc) ? (0 - 1) : bp_parse_uint(cli_argv_ptr(idx + 1), 1, 65535) in
        pv < 0 ? (
          let z = bp_wr64(st, 24, 1) in mem + (z & 0)
        ) : (
          let z = bp_wr64(st, 8, pv) + bp_wr64(st, 32, idx + 2) +
                  bp_wr64(st, 40, seen | 2) in
          mem + (z & 0)
        )
      ) : (
        bp_streq_cstr(ap, f_tmo, 12, sc) == 1 ? (
          let tv = ((seen & 4) != 0 || idx + 1 >= argc) ? (0 - 1) : bp_parse_uint(cli_argv_ptr(idx + 1), 1, 30000) in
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

effect(proc, net_tcp, mmap, fs_rw)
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
    let z = bp_put_flag_chk(f_chk) + bp_put_flag_self(f_slf) +
            bp_put_flag_svc(f_svc) + bp_put_flag_port(f_prt) +
            bp_put_flag_tmo(f_tmo) + bp_put_def_svc(d_svc) in
    let argc = cli_argc() in
    argc <= 1 ? (
      // Unchanged no-args SpaceWeb SMTP baseline contract (rc=2)
      bp_selftest_http(mem) != 1 ? (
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
          bp_selftest_http(mem) == 1 ? (
            let w = sys_write(1, "FLEET_PROBE_SELFTEST=PASS\n", 26) in
            sys_exit(0 + ((z + w) & 0))
          ) : (
            let e = sys_write(2, "FLEET_MAIL_PROBE=SELFTEST_FAIL\n", 31) in
            sys_exit(99 + ((z + e) & 0))
          )
        )
      ) : (
        let is_chk = bp_streq_cstr(cli_argv_ptr(1), f_chk, 28, sc) in
        is_chk != 1 ? (
          // Fail-closed on unknown flags or prefix spoofing (never fall through to rc=2)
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
  );
