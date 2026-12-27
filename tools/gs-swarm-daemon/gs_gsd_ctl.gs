// tools/gs-swarm-daemon/gs_gsd_ctl.gs
// Live Zero-Libc Pure-GS Client for Resident gsd-ipc.service (/run/gsd/gsd-ipc.sock)
// Usage:
//   gsd-ctl ping
//   gsd-ctl status
//   gsd-ctl flush
//   gsd-ctl tx <shard> <val>
//   gsd-ctl boot              (RAM atlas-boot.txt)
//   gsd-ctl roadmap           (RAM atlas-roadmap.tsv)
//   gsd-ctl debt              (RAM atlas-debt.tsv)
//   gsd-ctl reload            (reload RAM Atlas from disk)
//   gsd-ctl find <query>      (RAM search across all indexed functions)
//   gsd-ctl raw               (reads one command line from stdin)
// Exit codes: 0 = OK, 1 = ERR/bad_args, 2 = socket/connect/io error

/// Store masked low byte into buffer at offset.
effect(mmap) fn gc_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Load masked unsigned byte from buffer at offset.
effect(mmap) fn gc_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Emit one byte into buffer at offset and return next offset.
effect(mmap) fn gc_em(b:int, o:int, v:int) -> int = let u = gc_sb(b, o, v) in o + 1 + (u & 0);

/// Write primary gsd Unix domain socket path into destination buffer.
effect(mmap) fn gc_write_sock_path(dst:int) -> int =
  // "/run/gsd/gsd-ipc.sock\0" (22 bytes)
  let a = buf_set_u64(dst, 0, 7238242479528833583) + buf_set_u64(dst, 8, 7165342650826188591) in
  let p = gc_em(dst, 16, 46) in
  let p = gc_em(dst, p, 115) in
  let p = gc_em(dst, p, 111) in
  let p = gc_em(dst, p, 99) in
  let p = gc_em(dst, p, 107) in
  let p = gc_em(dst, p, 0) in
  (a + p) & 0;

/// Write fallback main gsd Unix socket path into destination buffer.
effect(mmap) fn gc_write_main_sock_path(dst:int) -> int =
  // "/run/gsd/gsd.sock\0" (18 bytes)
  let a = buf_set_u64(dst, 0, 7238242479528833583) + buf_set_u64(dst, 8, 7165072175260722991) in
  let p = gc_em(dst, 16, 107) in let p = gc_em(dst, p, 0) in
  (a + p) & 0;

/// Create and connect a Unix stream socket to sockaddr buffer.
effect(mmap, net_tcp, close) fn gc_connect_sock(sa:int) -> int =
  let u0 = gc_sb(sa, 0, 1) + gc_sb(sa, 1, 0) + gc_write_main_sock_path(sa + 2) in
  let fd0 = sys_socket(1, 1, 0) in
  let rc0 = fd0 >= 0 ? sys_connect(fd0, sa + (u0 & 0), 20) : (0 - 1) in
  (fd0 >= 0 && rc0 == 0) ? fd0 : (
    let c0 = fd0 >= 0 ? sys_close(fd0) : 0 in
    let u1 = gc_sb(sa, 0, 1) + gc_sb(sa, 1, 0) + gc_write_sock_path(sa + 2) in
    let fd1 = sys_socket(1, 1, 0) in
    let rc1 = fd1 >= 0 ? sys_connect(fd1, sa + ((c0 + u1) & 0), 24) : (0 - 1) in
    (fd1 >= 0 && rc1 == 0) ? fd1 : (let c1 = fd1 >= 0 ? sys_close(fd1) : 0 in (0 - 1) + (c1 & 0))
  );

import "std/slice.gs"

/// Store little-endian 64-bit value into buffer at offset.
effect(mmap) fn gc_put64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v) & 0;

/// Copy NUL-terminated command argument string into request buffer.
effect(mmap) fn gc_copy_cstr(mem:int, dst:int, pos:int, src:int) -> int =
  let n = bslice_cstr_len(src, 500) in
  let _c = n > 0 ? bslice_copy_n(dst, pos, src, 0, n) : 0 in
  pos + n + ((_c + (mem & 0)) & 0);

/// Write ATLAS command prefix bytes into request buffer.
effect(mmap) fn gc_emit_atlas_pfx(req:int) -> int =
  // "ATLAS_"
  let p = gc_em(req, 0, 65) in
  let p = gc_em(req, p, 84) in
  let p = gc_em(req, p, 76) in
  let p = gc_em(req, p, 65) in
  let p = gc_em(req, p, 83) in
  gc_em(req, p, 95);

/// Write selected gsd control command verb into request buffer.
effect(mmap) fn gc_emit_cmd_word(req:int, kind:int) -> int =
  // kind: 1=STATS, 2=COMPACT, 3=BOOT, 4=DEBT, 5=ROADMAP, 6=RELOAD
  let p = gc_emit_atlas_pfx(req) in
  kind == 1 ? (
    let p = gc_em(req, p, 83) in let p = gc_em(req, p, 84) in let p = gc_em(req, p, 65) in
    let p = gc_em(req, p, 84) in let p = gc_em(req, p, 83) in gc_em(req, p, 10)
  ) :
  kind == 2 ? (let a = buf_set_u64(req, p, 744293786222153539) in p + 8 + (a & 0)) :
  kind == 3 ? (
    let p = gc_em(req, p, 66) in let p = gc_em(req, p, 79) in let p = gc_em(req, p, 79) in
    let p = gc_em(req, p, 84) in gc_em(req, p, 10)
  ) :
  kind == 4 ? (
    let p = gc_em(req, p, 68) in let p = gc_em(req, p, 69) in let p = gc_em(req, p, 66) in
    let p = gc_em(req, p, 84) in gc_em(req, p, 10)
  ) :
  kind == 5 ? (let a = buf_set_u64(req, p, 743165738629549906) in p + 8 + (a & 0)) : (
    let p = gc_em(req, p, 82) in let p = gc_em(req, p, 69) in let p = gc_em(req, p, 76) in
    let p = gc_em(req, p, 79) in let p = gc_em(req, p, 65) in let p = gc_em(req, p, 68) in
    gc_em(req, p, 10)
  );

/// Assemble full control request line from CLI arguments or stdin.
effect(mmap, read) fn gc_build_cmd(mem:int, req:int) -> int =
  let ac = cli_argc() in
  ac < 2 ? 0 : (
    let a1 = cli_argv_ptr(1) in
    let c0 = gc_ub(a1, 0) in
    let c1 = gc_ub(a1, 1) in
    // "atlas-*" / "atlas_*" aliases for full daemon parity
    (c0 == 97 && c1 == 116 && gc_ub(a1, 2) == 108 && gc_ub(a1, 3) == 97 && gc_ub(a1, 4) == 115 && (gc_ub(a1, 5) == 45 || gc_ub(a1, 5) == 95)) ? (
      let c6 = gc_ub(a1, 6) in
      c6 == 115 ? gc_emit_cmd_word(req, 1) :
      c6 == 99 ? gc_emit_cmd_word(req, 2) :
      c6 == 98 ? gc_emit_cmd_word(req, 3) :
      c6 == 100 ? gc_emit_cmd_word(req, 4) :
      (c6 == 114 && gc_ub(a1, 7) == 111) ? gc_emit_cmd_word(req, 5) :
      (c6 == 114 && gc_ub(a1, 7) == 101) ? gc_emit_cmd_word(req, 6) :
      (c6 == 113 && ac >= 3) ? (
        let p = gc_emit_atlas_pfx(req) in
        let p = gc_em(req, p, 81) in let p = gc_em(req, p, 85) in let p = gc_em(req, p, 69) in
        let p = gc_em(req, p, 82) in let p = gc_em(req, p, 89) in let p = gc_em(req, p, 32) in
        let p = gc_copy_cstr(mem, req, p, cli_argv_ptr(2)) in
        gc_em(req, p, 10)
      ) :
      (c6 == 102 && ac >= 3) ? (
        let p = gc_emit_atlas_pfx(req) in
        let p = gc_em(req, p, 70) in let p = gc_em(req, p, 73) in let p = gc_em(req, p, 78) in
        let p = gc_em(req, p, 68) in let p = gc_em(req, p, 32) in
        let p = gc_copy_cstr(mem, req, p, cli_argv_ptr(2)) in
        gc_em(req, p, 10)
      ) :
      (c6 == 112 && ac >= 3) ? (
        let p = gc_emit_atlas_pfx(req) in
        let p = gc_em(req, p, 80) in let p = gc_em(req, p, 65) in let p = gc_em(req, p, 84) in
        let p = gc_em(req, p, 67) in let p = gc_em(req, p, 72) in let p = gc_em(req, p, 32) in
        let p = gc_copy_cstr(mem, req, p, cli_argv_ptr(2)) in
        gc_em(req, p, 10)
      ) : 0
    ) :
    // "patch" (p, a) + arg2 -> ATLAS_PATCH <tsv>\n (before "ping")
    (c0 == 112 && c1 == 97 && ac >= 3) ? (
      let p = gc_emit_atlas_pfx(req) in
      let p = gc_em(req, p, 80) in let p = gc_em(req, p, 65) in let p = gc_em(req, p, 84) in
      let p = gc_em(req, p, 67) in let p = gc_em(req, p, 72) in let p = gc_em(req, p, 32) in
      let p = gc_copy_cstr(mem, req, p, cli_argv_ptr(2)) in
      gc_em(req, p, 10)
    ) :
    // "ping"
    c0 == 112 ? (
      let p = gc_em(req, 0, 80) in let p = gc_em(req, p, 73) in let p = gc_em(req, p, 78) in let p = gc_em(req, p, 71) in gc_em(req, p, 10)
    ) :
    // "stats" (s, t, a, t, s) -> ATLAS_STATS\n (before "status")
    (c0 == 115 && c1 == 116 && gc_ub(a1, 2) == 97 && gc_ub(a1, 3) == 116 && gc_ub(a1, 4) == 115) ? gc_emit_cmd_word(req, 1) :
    // "status"
    c0 == 115 ? (
      let p = gc_em(req, 0, 83) in let p = gc_em(req, p, 84) in let p = gc_em(req, p, 65) in let p = gc_em(req, p, 84) in
      let p = gc_em(req, p, 85) in let p = gc_em(req, p, 83) in gc_em(req, p, 10)
    ) :
    // "compact" (c) -> ATLAS_COMPACT\n
    c0 == 99 ? gc_emit_cmd_word(req, 2) :
    // "flush" (f, l)
    (c0 == 102 && c1 == 108) ? (
      let p = gc_em(req, 0, 70) in let p = gc_em(req, p, 76) in let p = gc_em(req, p, 85) in let p = gc_em(req, p, 83) in
      let p = gc_em(req, p, 72) in gc_em(req, p, 10)
    ) :
    // "query" (q, u) + arg2 -> ATLAS_QUERY <sym>\n
    (c0 == 113 && c1 == 117 && ac >= 3) ? (
      let p = gc_emit_atlas_pfx(req) in
      let p = gc_em(req, p, 81) in let p = gc_em(req, p, 85) in let p = gc_em(req, p, 69) in
      let p = gc_em(req, p, 82) in let p = gc_em(req, p, 89) in let p = gc_em(req, p, 32) in
      let p = gc_copy_cstr(mem, req, p, cli_argv_ptr(2)) in
      gc_em(req, p, 10)
    ) :
    // "find" (f, i) + arg2 -> ATLAS_FIND <q>\n
    (c0 == 102 && c1 == 105 && ac >= 3) ? (
      let p = gc_emit_atlas_pfx(req) in
      let p = gc_em(req, p, 70) in let p = gc_em(req, p, 73) in let p = gc_em(req, p, 78) in let p = gc_em(req, p, 68) in let p = gc_em(req, p, 32) in
      let p = gc_copy_cstr(mem, req, p, cli_argv_ptr(2)) in
      gc_em(req, p, 10)
    ) :
    // "boot" (b) -> ATLAS_BOOT\n
    c0 == 98 ? gc_emit_cmd_word(req, 3) :
    // "debt" (d) -> ATLAS_DEBT\n
    c0 == 100 ? gc_emit_cmd_word(req, 4) :
    // "roadmap" (r, o) -> ATLAS_ROADMAP\n
    (c0 == 114 && c1 == 111) ? gc_emit_cmd_word(req, 5) :
    // "reload" (r, e) -> ATLAS_RELOAD\n
    (c0 == 114 && c1 == 101) ? gc_emit_cmd_word(req, 6) :
    // "tx" (t)
    (c0 == 116 && ac >= 4) ? (
      let u0 = gc_sb(req, 0, 84) + gc_sb(req, 1, 88) + gc_sb(req, 2, 32) in
      let p1 = gc_copy_cstr(mem, req, 3 + (u0 & 0), cli_argv_ptr(2)) in
      let u1 = gc_sb(req, p1, 32) in
      let p2 = gc_copy_cstr(mem, req, p1 + 1 + (u1 & 0), cli_argv_ptr(3)) in
      let u2 = gc_sb(req, p2, 10) in
      p2 + 1 + (u2 & 0)
    ) :
    // "raw" (r, a) -> read from stdin
    (c0 == 114 && c1 == 97) ? (
      let n = sys_read(0, req, 512) in
      n > 0 ? n : 0
    ) : 0
  );

/// Iteration step streaming daemon response bytes to stdout.
effect(mmap, read, write) fn gc_stream_step(tot:int, i:int, ctx:int) -> int =
  let fd = (buf_u64(ctx, 0) & 4294967295) in
  let rsp = buf_u64(ctx, 8) in
  let done = gc_ub(ctx, 16) in
  done == 1 ? tot : (
    let rn = sys_read(fd, rsp, 60000) in
    rn <= 0 ? (let u = gc_sb(ctx, 16, 1) in tot + ((u + i) & 0)) : (
      let wo = sys_write(1, rsp, rn) in
      let u_err = (tot == 0 && rn >= 3 && gc_ub(rsp, 0) == 69 && gc_ub(rsp, 1) == 82 && gc_ub(rsp, 2) == 82) ? gc_sb(ctx, 17, 1) : 0 in
      tot + rn + ((wo + u_err + i) & 0)
    )
  );


/// Returns 1 when a write syscall transferred the exact expected byte count.
effect() fn gc_write_exact_ok(wr:int, want:int) -> int = wr == want ? 1 : 0;

/// Checks exact NUL-terminated "--write-selftest" flag on argv[1] when argc==2.
effect(mmap) fn gc_is_write_selftest(p:int) -> int =
  (cli_argc() == 2 && p != 0 &&
   gc_ub(p, 0) == 45 && gc_ub(p, 1) == 45 && gc_ub(p, 2) == 119 && gc_ub(p, 3) == 114 &&
   gc_ub(p, 4) == 105 && gc_ub(p, 5) == 116 && gc_ub(p, 6) == 101 && gc_ub(p, 7) == 45 &&
   gc_ub(p, 8) == 115 && gc_ub(p, 9) == 101 && gc_ub(p, 10) == 108 && gc_ub(p, 11) == 102 &&
   gc_ub(p, 12) == 116 && gc_ub(p, 13) == 101 && gc_ub(p, 14) == 115 && gc_ub(p, 15) == 116 &&
   gc_ub(p, 16) == 0) ? 1 : 0;

/// Runs read-only exact-write negative checks for IPC client request writes.
effect(write) fn gc_write_selftest() -> int =
  let ok = (gc_write_exact_ok(10, 10) == 1 && gc_write_exact_ok(9, 10) == 0 && gc_write_exact_ok(0 - 1, 10) == 0) ? 1 : 0 in
  let _w = ok == 1 ? sys_write(1, "GC_WRITE_SELFTEST:PASS\n", 23) : sys_write(2, "GC_WRITE_SELFTEST:FAIL\n", 23) in
  ok == 1 ? (0 + (_w & 0)) : (1 + (_w & 0));

/// Read little-endian 64-bit integer from buffer at offset.
effect(mmap) fn gc_get64(b:int, o:int) -> int =
  buf_u64(b, o);

/// Connect to gsd socket, send one request line, and stream reply.
effect(mmap, net_tcp, read, write, close) fn gc_send_one(mem:int, req:int, rlen:int) -> int =
  let sa = mem + 512 in
  let rsp = mem + 4096 in
  let fd = gc_connect_sock(sa) in
  fd < 0 ? 1 : (
    let rc = 0 in
    rc != 0 ? (let cl = sys_close(fd) in 1 + (cl & 0)) : (
      let wn = sys_write(fd, req, rlen) in
      let sctx = mem + 320 in
      let u1 = buf_set_u64(sctx, 0, fd) in
      let u2 = buf_set_u64(sctx, 8, rsp) in
      let u3 = gc_sb(sctx, 16, 0) + gc_sb(sctx, 17, 0) in
      let tot = gc_write_exact_ok(wn, rlen) == 1 ? iterate(gc_stream_step, 16, 0, sctx + ((u1 + u2 + u3) & 0)) : 0 in
      let cl = sys_close(fd) in
      tot <= 0 ? (1 + (cl & 0)) : ((gc_ub(sctx, 17) == 1 ? 1 : 0) + (cl & 0))
    )
  );

/// Iteration step locating the next newline byte in batch buffer.
effect(mmap) fn gc_find_nl_step(found:int, i:int, ctx:int) -> int =
  found >= 0 ? found : (
    let pos = buf_u64(ctx, 0) in
    let tot = buf_u64(ctx, 8) in
    let base = buf_u64(ctx, 32) in
    (pos + i >= tot) ? (pos + i) : (gc_ub(base, pos + i) == 10 ? (pos + i) : (0 - 1))
  );

/// Iteration step copying a line slice into request buffer.
effect(mmap) fn gc_copy_slice_step(acc:int, i:int, ctx:int) -> int =
  let pos = buf_u64(ctx, 0) in
  let base = buf_u64(ctx, 32) in
  let req = buf_u64(ctx, 40) in
  acc + (gc_sb(req, i, gc_ub(base, pos + i)) & 0);

/// Iteration step dispatching one newline-delimited batch command.
effect(mmap, net_tcp, read, write, close) fn gc_batch_step(acc:int, i:int, mem:int) -> int =
  let bctx = mem + 352 in
  let pos = buf_u64(bctx, 0) in
  let tot = buf_u64(bctx, 8) in
  pos >= tot ? (acc + (i & 0)) : (
    let base = mem + 65536 in
    let req = mem + 1024 in
    let rem = tot - pos in
    let lim = rem < 512 ? rem : 512 in
    let nl = iterate(gc_find_nl_step, lim + 1, 0 - 1, bctx) in
    let endp = nl < 0 ? (pos + lim) : nl in
    let llen = endp - pos in
    let nextp = (endp < tot && gc_ub(base, endp) == 10) ? (endp + 1) : endp in
    let err = (llen > 0 && llen < 511) ? (
      let uc = iterate(gc_copy_slice_step, llen, 0, bctx) in
      let un = gc_sb(req, llen, 10) in
      gc_send_one(mem + ((uc + un) & 0), req, llen + 1)
    ) : 0 in
    let u_p = buf_set_u64(bctx, 0, nextp) in
    let u_e = err != 0 ? buf_set_u64(bctx, 16, 1) : 0 in
    let u_c = llen > 0 ? buf_set_u64(bctx, 24, buf_u64(bctx, 24) + 1) : 0 in
    acc + ((u_p + u_e + u_c) & 0)
  );

/// Read batch commands from stdin and execute each against gsd.
effect(mmap, net_tcp, read, write, close, exit_group) fn gc_run_batch(mem:int) -> int =
  let base = mem + 65536 in
  let tot = sys_read(0, base, 65535) in
  tot <= 0 ? sys_exit(1) : (
    let sa = mem + 512 in
    let u0 = gc_sb(sa, 0, 1) + gc_sb(sa, 1, 0) + gc_write_sock_path(sa + 2) in
    let bctx = mem + 352 in
    let u1 = buf_set_u64(bctx, 0, 0) + buf_set_u64(bctx, 8, tot) + buf_set_u64(bctx, 16, 0) + buf_set_u64(bctx, 24, 0) in
    let u2 = buf_set_u64(bctx, 32, base) + buf_set_u64(bctx, 40, mem + 1024) in
    let st = iterate(gc_batch_step, 1024, 0, mem + ((u0 + u1 + u2) & 0)) in
    let had_err = buf_u64(bctx, 16) in
    let cnt = buf_u64(bctx, 24) in
    sys_exit((cnt == 0 || had_err != 0 ? 1 : 0) + (st & 0))
  );

effect(mmap, net_tcp, read, write, close, exit_group)
/// Entry point dispatching single control command or batch mode.
fn main() -> int =
  let mem = sys_mmap_rw(131072) in
  let ac = cli_argc() in
  gc_is_write_selftest(cli_argv_ptr(1)) == 1 ? sys_exit(gc_write_selftest()) :
  (ac >= 2 && gc_ub(cli_argv_ptr(1), 0) == 98 && gc_ub(cli_argv_ptr(1), 1) == 97) ? gc_run_batch(mem) : (
  let req = mem + 1024 in
  let rsp = mem + 4096 in
  let rlen = gc_build_cmd(mem, req) in
  rlen <= 0 ? sys_exit(1) : (
    let sa = mem + 512 in
    let fd = gc_connect_sock(sa) in
    fd < 0 ? sys_exit(2) : (
      let rc = 0 in
      rc != 0 ? (let cl = sys_close(fd) in sys_exit(2 + (cl & 0))) : (
        let wn = sys_write(fd, req, rlen) in
        let sctx = mem + 320 in
        let u1 = buf_set_u64(sctx, 0, fd) in
        let u2 = buf_set_u64(sctx, 8, rsp) in
        let u3 = gc_sb(sctx, 16, 0) + gc_sb(sctx, 17, 0) in
        let tot = gc_write_exact_ok(wn, rlen) == 1 ? iterate(gc_stream_step, 16, 0, sctx + ((u1 + u2 + u3) & 0)) : 0 in
        let cl = sys_close(fd) in
        tot <= 0 ? sys_exit(2 + (cl & 0)) : (
          let is_err = gc_ub(sctx, 17) in
          sys_exit((is_err == 1 ? 1 : 0) + (cl & 0))
        )
      )
    )
  )
  );
