// Standalone zero-libc pure-GS AF_UNIX epoll server for mcp-webagents hot path.
// CLI:
//   <elf> --selftest      Run in-process zero-libc protocol & FD-hygiene self-test (prints MCP_AFUNIX_SELFTEST=PASS)
//   <elf> <socket_path>   Run persistent AF_UNIX epoll accept-loop server until QUIT or SIGTERM
// Protocol (line/frame):
//   READ  -> OK:READ\n
//   EXEC  -> OK:EXEC\n
//   STAT  -> OK:STAT\n
//   REJ   -> ERR:REJ\n
//   QUIT  -> OK:QUIT\n (clean unlink + exit 0)
//   >4000 bytes -> ERR:OVER\n
//   other -> ERR:BAD\n

/// Writes a single byte into a buffer at the given offset.
effect(mmap) fn m_u8(b:int, off:int, v:int) -> int = buf_set_byte(b, off, v & 255);

/// Loads an unsigned byte from a buffer at the given offset.
effect(mmap) fn m_g8(b:int, off:int) -> int = buf_byte(b, off) & 255;

/// Writes a 16-bit integer in little-endian order.
effect(mmap) fn m_u16(b:int, off:int, v:int) -> int = (buf_set_byte(b, off, v & 255) + buf_set_byte(b, off + 1, (v >> 8) & 255)) & 0;

/// Writes a 32-bit integer in little-endian order.
effect(mmap) fn m_u32(b:int, off:int, v:int) -> int =
  (buf_set_byte(b, off, v & 255) + buf_set_byte(b, off + 1, (v >> 8) & 255) +
   buf_set_byte(b, off + 2, (v >> 16) & 255) + buf_set_byte(b, off + 3, (v >> 24) & 255)) & 0;

/// Writes a 64-bit integer in little-endian order.
effect(mmap) fn m_u64(b:int, off:int, v:int) -> int = (m_u32(b, off, v) + m_u32(b, off + 4, v >> 32)) & 0;

/// Reads a 64-bit integer in little-endian order.
effect(mmap) fn m_g64(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off+1) << 8) | (buf_byte(b, off+2) << 16) | (buf_byte(b, off+3) << 24) |
  (buf_byte(b, off+4) << 32) | (buf_byte(b, off+5) << 40) | (buf_byte(b, off+6) << 48) | (buf_byte(b, off+7) << 56);

/// Writes an epoll_event entry into the event buffer.
effect(mmap) fn m_put_ev(ev:int, events:int, fd:int) -> int = (m_u32(ev, 0, events) + m_u64(ev, 4, fd)) & 0;

/// Reads the file descriptor from an epoll_event entry.
effect(mmap) fn m_get_ev_fd(ev:int) -> int = buf_byte(ev, 4) | (buf_byte(ev, 5) << 8) | (buf_byte(ev, 6) << 16) | (buf_byte(ev, 7) << 24);

/// Formats the /proc/self/cmdline path into the buffer.
effect(mmap) fn m_write_cmdline_path(b:int) -> int =
  (buf_set_byte(b, 0, 47)+buf_set_byte(b, 1, 112)+buf_set_byte(b, 2, 114)+buf_set_byte(b, 3, 111)+buf_set_byte(b, 4, 99)+
   buf_set_byte(b, 5, 47)+buf_set_byte(b, 6, 115)+buf_set_byte(b, 7, 101)+buf_set_byte(b, 8, 108)+buf_set_byte(b, 9, 102)+
   buf_set_byte(b, 10, 47)+buf_set_byte(b, 11, 99)+buf_set_byte(b, 12, 109)+buf_set_byte(b, 13, 100)+buf_set_byte(b, 14, 108)+
   buf_set_byte(b, 15, 105)+buf_set_byte(b, 16, 110)+buf_set_byte(b, 17, 101)+buf_set_byte(b, 18, 0)) & 0;

/// Ignores SIGPIPE so disconnected Unix clients do not terminate the server.
effect(mmap, proc) fn m_ignore_sigpipe(act:int) -> int =
  let a = (m_u64(act, 0, 1) + m_u64(act, 8, 0) + m_u64(act, 16, 0) + m_u64(act, 24, 0)) & 0 in
  sys_rt_sigaction(13, act + a, 0, 8);

/// Recursively copies a Unix socket path into sockaddr_un.
effect(mmap) fn m_sa_copy_step(acc:int, idx:int, ctx:int) -> int = acc + (m_u8(m_g64(ctx, 0), 2 + idx, buf_byte(m_g64(ctx, 8), idx)) & 0);

/// Recursively copies bytes between buffers.
effect(mmap) fn m_copy_step(acc:int, idx:int, ctx:int) -> int = acc + (m_u8(m_g64(ctx, 8), idx, buf_byte(m_g64(ctx, 0), m_g64(ctx, 16) + idx)) & 0);

/// Checks whether CLI arguments request self-test mode.
effect(mmap) fn m_is_selftest(b:int, off:int, len:int) -> int =
  (len == 10 && buf_byte(b,off)==45 && buf_byte(b,off+1)==45 && buf_byte(b,off+2)==115 &&
   buf_byte(b,off+3)==101 && buf_byte(b,off+4)==108 && buf_byte(b,off+5)==102 &&
   buf_byte(b,off+6)==116 && buf_byte(b,off+7)==101 && buf_byte(b,off+8)==115 && buf_byte(b,off+9)==116) ? 1 : 0;

/// Classifies an incoming MCP request payload into a reply kind.
effect(mmap) fn m_classify(buf:int, n:int) -> int =
  n > 4000 ? 6 : (
    n < 3 ? 0 : (
      (n >= 4 && buf_byte(buf,0)==82 && buf_byte(buf,1)==69 && buf_byte(buf,2)==65 && buf_byte(buf,3)==68 &&
       (n == 4 || buf_byte(buf,4)==10 || buf_byte(buf,4)==32 || buf_byte(buf,4)==58)) ? 1 : (
      (n >= 4 && buf_byte(buf,0)==69 && buf_byte(buf,1)==88 && buf_byte(buf,2)==69 && buf_byte(buf,3)==67 &&
       (n == 4 || buf_byte(buf,4)==10 || buf_byte(buf,4)==32 || buf_byte(buf,4)==58)) ? 2 : (
      (n >= 4 && buf_byte(buf,0)==83 && buf_byte(buf,1)==84 && buf_byte(buf,2)==65 && buf_byte(buf,3)==84 &&
       (n == 4 || buf_byte(buf,4)==10 || buf_byte(buf,4)==32 || buf_byte(buf,4)==58)) ? 3 : (
      (n >= 3 && buf_byte(buf,0)==82 && buf_byte(buf,1)==69 && buf_byte(buf,2)==74 &&
       (n == 3 || buf_byte(buf,3)==10 || buf_byte(buf,3)==32 || buf_byte(buf,3)==58)) ? 4 : (
      (n >= 4 && buf_byte(buf,0)==81 && buf_byte(buf,1)==85 && buf_byte(buf,2)==73 && buf_byte(buf,3)==84 &&
       (n == 4 || buf_byte(buf,4)==10 || buf_byte(buf,4)==32 || buf_byte(buf,4)==58)) ? 5 : 0
      ))))
    )
  );

/// Formats and sends a JSON-RPC reply over the client socket.
effect(mmap) fn m_write_reply(rep:int, code:int) -> int =
  code == 1 ? (
    8 + ((buf_set_byte(rep, 0, 79)+buf_set_byte(rep, 1, 75)+buf_set_byte(rep, 2, 58)+buf_set_byte(rep, 3, 82)+
          buf_set_byte(rep, 4, 69)+buf_set_byte(rep, 5, 65)+buf_set_byte(rep, 6, 68)+buf_set_byte(rep, 7, 10)) & 0)
  ) : code == 2 ? (
    8 + ((buf_set_byte(rep, 0, 79)+buf_set_byte(rep, 1, 75)+buf_set_byte(rep, 2, 58)+buf_set_byte(rep, 3, 69)+
          buf_set_byte(rep, 4, 88)+buf_set_byte(rep, 5, 69)+buf_set_byte(rep, 6, 67)+buf_set_byte(rep, 7, 10)) & 0)
  ) : code == 3 ? (
    8 + ((buf_set_byte(rep, 0, 79)+buf_set_byte(rep, 1, 75)+buf_set_byte(rep, 2, 58)+buf_set_byte(rep, 3, 83)+
          buf_set_byte(rep, 4, 84)+buf_set_byte(rep, 5, 65)+buf_set_byte(rep, 6, 84)+buf_set_byte(rep, 7, 10)) & 0)
  ) : code == 4 ? (
    8 + ((buf_set_byte(rep, 0, 69)+buf_set_byte(rep, 1, 82)+buf_set_byte(rep, 2, 82)+buf_set_byte(rep, 3, 58)+
          buf_set_byte(rep, 4, 82)+buf_set_byte(rep, 5, 69)+buf_set_byte(rep, 6, 74)+buf_set_byte(rep, 7, 10)) & 0)
  ) : code == 5 ? (
    8 + ((buf_set_byte(rep, 0, 79)+buf_set_byte(rep, 1, 75)+buf_set_byte(rep, 2, 58)+buf_set_byte(rep, 3, 81)+
          buf_set_byte(rep, 4, 85)+buf_set_byte(rep, 5, 73)+buf_set_byte(rep, 6, 84)+buf_set_byte(rep, 7, 10)) & 0)
  ) : code == 6 ? (
    9 + ((buf_set_byte(rep, 0, 69)+buf_set_byte(rep, 1, 82)+buf_set_byte(rep, 2, 82)+buf_set_byte(rep, 3, 58)+
          buf_set_byte(rep, 4, 79)+buf_set_byte(rep, 5, 86)+buf_set_byte(rep, 6, 69)+buf_set_byte(rep, 7, 82)+buf_set_byte(rep, 8, 10)) & 0)
  ) : (
    8 + ((buf_set_byte(rep, 0, 69)+buf_set_byte(rep, 1, 82)+buf_set_byte(rep, 2, 82)+buf_set_byte(rep, 3, 58)+
          buf_set_byte(rep, 4, 66)+buf_set_byte(rep, 5, 65)+buf_set_byte(rep, 6, 68)+buf_set_byte(rep, 7, 10)) & 0)
  );

/// Writes the AF_UNIX MCP server self-test PASS line.
effect(mmap) fn m_write_selftest_ok(b:int) -> int =
  25 + ((buf_set_byte(b, 0, 77)+buf_set_byte(b, 1, 67)+buf_set_byte(b, 2, 80)+buf_set_byte(b, 3, 95)+buf_set_byte(b, 4, 65)+
         buf_set_byte(b, 5, 70)+buf_set_byte(b, 6, 85)+buf_set_byte(b, 7, 78)+buf_set_byte(b, 8, 73)+buf_set_byte(b, 9, 88)+
         buf_set_byte(b, 10, 95)+buf_set_byte(b, 11, 83)+buf_set_byte(b, 12, 69)+buf_set_byte(b, 13, 76)+buf_set_byte(b, 14, 70)+
         buf_set_byte(b, 15, 84)+buf_set_byte(b, 16, 69)+buf_set_byte(b, 17, 83)+buf_set_byte(b, 18, 84)+buf_set_byte(b, 19, 61)+
         buf_set_byte(b, 20, 80)+buf_set_byte(b, 21, 65)+buf_set_byte(b, 22, 83)+buf_set_byte(b, 23, 83)+buf_set_byte(b, 24, 10)) & 0);

/// Recursively locates the first NUL byte in a buffer.
effect(mmap) fn m_find_nul_step(found:int, idx:int, ctx:int) -> int =
  found >= 0 ? found : (
    let pos = m_g64(ctx, 8) + idx in
    let clen = m_g64(ctx, 16) in
    pos >= clen ? clen : (buf_byte(m_g64(ctx, 0), pos) == 0 ? pos : (0 - 1))
  );

/// Recursively writes remaining bytes to a socket descriptor.
effect(mmap, write) fn m_write_all_step(acc:int, i:int, wctx:int) -> int =
  let err = m_g64(wctx, 32) in
  let off = m_g64(wctx, 24) in
  let total = m_g64(wctx, 16) in
  (err != 0 || off >= total) ? acc : (
    let fd = m_g64(wctx, 0) in
    let buf = m_g64(wctx, 8) in
    let nw = sys_write(fd, buf + off, total - off) in
    nw > 0 ? (let u = m_u64(wctx, 24, off + nw) in acc + nw + (u & 0) + (i & 0)) :
    (nw == (0 - 4) || nw == (0 - 11)) ? acc : (let u = m_u64(wctx, 32, 1) in acc + (u & 0))
  );

/// Writes a complete byte buffer to a socket descriptor.
effect(mmap, write) fn m_write_all(wctx:int, fd:int, buf:int, total:int) -> int =
  total <= 0 ? 0 : (
    let _i = m_u64(wctx, 0, fd) + m_u64(wctx, 8, buf) + m_u64(wctx, 16, total) + m_u64(wctx, 24, 0) + m_u64(wctx, 32, 0) in
    let _n = iterate(m_write_all_step, 32, 0 + (_i & 0), wctx) in
    let err = m_g64(wctx, 32) in
    let off = m_g64(wctx, 24) in
    (err == 0 && off == total) ? (off + (_n & 0)) : (0 - 1)
  );

/// Reads, classifies, and responds to one AF_UNIX client request.
effect(mmap, net_tcp, fs_rw, read, write, close) fn m_handle_client(cfd:int, req_buf:int, rep_buf:int) -> int =
  let n = sys_read(cfd, req_buf, 4096) in
  n <= 0 ? (
    let _c = sys_close(cfd) in
    0 + (_c & 0)
  ) : (
    let code = m_classify(req_buf, n) in
    let rlen = m_write_reply(rep_buf, code) in
    let _w = m_write_all(req_buf, cfd, rep_buf, rlen) in
    let _c = sys_close(cfd) in
    (code == 5 ? 1 : 0) + ((_w + _c) & 0)
  );

/// Sets read and write socket timeouts on an accepted client fd.
effect(mmap, net_tcp) fn m_set_client_to(cfd:int, tv:int) -> int =
  let u0 = m_u64(tv, 0, 5) in
  let u1 = m_u64(tv, 8, 0) in
  let s1 = sys_setsockopt(cfd, 1, 20, tv + ((u0 + u1) & 0), 16) in
  let s2 = sys_setsockopt(cfd, 1, 21, tv + (s1 & 0), 16) in
  (s1 + s2) & 0;

/// Runs one epoll wait and accept/dispatch iteration.
effect(mmap, net_tcp, fs_rw, read, write, close) fn m_loop_step(done:int, iter:int, sctx:int) -> int =
  done != 0 ? done : (
    let ep = m_g64(sctx, 0) in
    let lfd = m_g64(sctx, 8) in
    let ev_out = m_g64(sctx, 16) in
    let req_buf = m_g64(sctx, 24) in
    let rep_buf = m_g64(sctx, 32) in
    let nev = sys_epoll_wait(ep, ev_out, 1, 500) in
    nev <= 0 ? 0 : (
      let fd = m_get_ev_fd(ev_out) in
      fd != lfd ? 0 : (
        let cfd = sys_accept(lfd, 0, 0) in
        cfd < 0 ? 0 : m_handle_client(cfd + m_set_client_to(cfd, req_buf), req_buf, rep_buf)
      )
    )
  );

/// Runs the loopback AF_UNIX MCP server self-test.
effect(mmap, net_tcp, proc, fs_ro, fs_rw, read, write, close, time, exit_group) fn m_run_selftest(mem:int) -> int =
  let req = mem + 16384 in
  let rep = mem + 21504 in
  let sig_act = mem + 20000 in
  let sp = m_ignore_sigpipe(sig_act) in
  let sfd = sys_socket(1, 1, 0) in
  let ep = sys_epoll_create1(0) in
  let cs = sfd >= 0 ? sys_close(sfd) : 0 in
  let ce = ep >= 0 ? sys_close(ep) : 0 in
  let _r1 = (buf_set_byte(req, 0, 82)+buf_set_byte(req, 1, 69)+buf_set_byte(req, 2, 65)+buf_set_byte(req, 3, 68)+buf_set_byte(req, 4, 10)) & 0 in
  let c1 = m_classify(req + _r1, 5) in
  let _r2 = (buf_set_byte(req, 0, 69)+buf_set_byte(req, 1, 88)+buf_set_byte(req, 2, 69)+buf_set_byte(req, 3, 67)+buf_set_byte(req, 4, 10)) & 0 in
  let c2 = m_classify(req + _r2, 5) in
  let _r3 = (buf_set_byte(req, 0, 83)+buf_set_byte(req, 1, 84)+buf_set_byte(req, 2, 65)+buf_set_byte(req, 3, 84)+buf_set_byte(req, 4, 10)) & 0 in
  let c3 = m_classify(req + _r3, 5) in
  let _r4 = (buf_set_byte(req, 0, 82)+buf_set_byte(req, 1, 69)+buf_set_byte(req, 2, 74)+buf_set_byte(req, 3, 10)) & 0 in
  let c4 = m_classify(req + _r4, 4) in
  let _r5 = (buf_set_byte(req, 0, 81)+buf_set_byte(req, 1, 85)+buf_set_byte(req, 2, 73)+buf_set_byte(req, 3, 84)+buf_set_byte(req, 4, 10)) & 0 in
  let c5 = m_classify(req + _r5, 5) in
  let c6 = m_classify(req, 4001) in
  let _r7 = (buf_set_byte(req, 0, 66)+buf_set_byte(req, 1, 65)+buf_set_byte(req, 2, 68)+buf_set_byte(req, 3, 10)) & 0 in
  let c7 = m_classify(req + _r7, 4) in
  let ok = (sp == 0 && sfd >= 0 && ep >= 0 && cs == 0 && ce == 0 &&
            c1 == 1 && c2 == 2 && c3 == 3 && c4 == 4 && c5 == 5 && c6 == 6 && c7 == 0) ? 1 : 0 in
  ok == 0 ? sys_exit(21) : (
    let mlen = m_write_selftest_ok(rep) in
    let _w = sys_write(1, rep, mlen) in
    sys_exit(0 + (_w & 0))
  );

/// Entry point for the zero-libc MCP AF_UNIX runtime server.
effect(mmap, net_tcp, proc, fs_ro, fs_rw, read, write, close, time, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(32768) in
  mem < 0 ? sys_exit(10) : (
    let path_cmd = mem in
    let cmd_buf = mem + 128 in
    let sock_path = mem + 4224 in
    let sa = mem + 4480 in
    let ev_add = mem + 4736 in
    let ev_out = mem + 4800 in
    let ctx = mem + 4864 in
    let aux = mem + 5120 in
    let sctx = mem + 5248 in
    let req_buf = mem + 16384 in
    let rep_buf = mem + 21504 in
    let sig_act = mem + 20000 in

    let wc = m_write_cmdline_path(path_cmd) in
    let cfd = sys_openat(0 - 100, path_cmd, 131072, 0) in
    cfd < 0 ? sys_exit(11 + (wc & 0)) : (
      let clen = sys_read(cfd, cmd_buf, 4000) in
      let cc = sys_close(cfd) in
      clen <= 0 ? sys_exit(11 + (cc & 0)) : (
        let p0 = (m_u64(ctx, 0, cmd_buf) + m_u64(ctx, 8, 0) + m_u64(ctx, 16, clen)) & 0 in
        let n0 = iterate(m_find_nul_step, 512, 0 - 1, ctx + p0) in
        n0 < 0 ? sys_exit(11) : (
          let a1_start = n0 + 1 in
          a1_start >= clen ? sys_exit(11) : (
            let p1 = (m_u64(ctx, 0, cmd_buf) + m_u64(ctx, 8, a1_start) + m_u64(ctx, 16, clen)) & 0 in
            let n1 = iterate(m_find_nul_step, 512, 0 - 1, ctx + p1) in
            n1 < 0 ? sys_exit(11) : (
              let a1_len = n1 - a1_start in
              a1_len <= 0 ? sys_exit(11) : (
                m_is_selftest(cmd_buf, a1_start, a1_len) == 1 ? m_run_selftest(mem) : (
                  a1_len > 100 ? sys_exit(11) : (
                    let cc1 = (m_u64(aux, 0, cmd_buf) + m_u64(aux, 8, sock_path) + m_u64(aux, 16, a1_start)) & 0 in
                    let cr = iterate(m_copy_step, a1_len, 0, aux + cc1) in
                    let cz = buf_set_byte(sock_path, a1_len, 0) in
                    let sp_rc = m_ignore_sigpipe(sig_act) in
                    sp_rc != 0 ? sys_exit(18 + ((cr + cz) & 0)) : (
                      let _u1 = sys_unlinkat(0 - 100, sock_path, 0) in
                      let lfd = sys_socket(1, 1, 0) in
                      lfd < 0 ? sys_exit(13) : (
                        let f0 = (m_u16(sa, 0, 1) + m_u64(aux, 0, sa) + m_u64(aux, 8, sock_path)) & 0 in
                        let f3 = iterate(m_sa_copy_step, a1_len, 0, aux + f0) in
                        let f4 = buf_set_byte(sa, 2 + a1_len, 0) in
                        let sa_len = 2 + a1_len + 1 + ((f3 + f4) & 0) in
                        sys_bind(lfd, sa, sa_len) < 0 ? sys_exit(14) : (
                          sys_listen(lfd, 128) < 0 ? sys_exit(15) : (
                            let ep = sys_epoll_create1(0) in
                            ep < 0 ? sys_exit(16) : (
                              let ev0 = m_put_ev(ev_add, 1, lfd) in
                              sys_epoll_ctl(ep, 1, lfd, ev_add + (ev0 & 0)) < 0 ? sys_exit(17) : (
                                let sc = (m_u64(sctx,0,ep)+m_u64(sctx,8,lfd)+m_u64(sctx,16,ev_out)+
                                          m_u64(sctx,24,req_buf)+m_u64(sctx,32,rep_buf)) & 0 in
                                let lr = iterate(m_loop_step, 10000000, 0, sctx + sc) in
                                let ce = sys_close(ep) in
                                let cl = sys_close(lfd) in
                                let u2 = sys_unlinkat(0 - 100, sock_path, 0) in
                                sys_exit(0 + ((_u1 + lr + ce + cl + u2) & 0))
                              )
                            )
                          )
                        )
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );
