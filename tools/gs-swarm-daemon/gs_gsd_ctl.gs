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

effect(mmap) fn gc_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn gc_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn gc_em(b:int, o:int, v:int) -> int = let u = gc_sb(b, o, v) in o + 1 + (u & 0);

effect(mmap) fn gc_write_sock_path(dst:int) -> int =
  // "/run/gsd/gsd-ipc.sock\0" (22 bytes)
  let p = gc_em(dst, 0, 47) in
  let p = gc_em(dst, p, 114) in
  let p = gc_em(dst, p, 117) in
  let p = gc_em(dst, p, 110) in
  let p = gc_em(dst, p, 47) in
  let p = gc_em(dst, p, 103) in
  let p = gc_em(dst, p, 115) in
  let p = gc_em(dst, p, 100) in
  let p = gc_em(dst, p, 47) in
  let p = gc_em(dst, p, 103) in
  let p = gc_em(dst, p, 115) in
  let p = gc_em(dst, p, 100) in
  let p = gc_em(dst, p, 45) in
  let p = gc_em(dst, p, 105) in
  let p = gc_em(dst, p, 112) in
  let p = gc_em(dst, p, 99) in
  let p = gc_em(dst, p, 46) in
  let p = gc_em(dst, p, 115) in
  let p = gc_em(dst, p, 111) in
  let p = gc_em(dst, p, 99) in
  let p = gc_em(dst, p, 107) in
  let p = gc_em(dst, p, 0) in
  p & 0;

effect(mmap) fn gc_write_main_sock_path(dst:int) -> int =
  // "/run/gsd/gsd.sock\0" (18 bytes)
  let p = gc_em(dst, 0, 47) in let p = gc_em(dst, p, 114) in let p = gc_em(dst, p, 117) in
  let p = gc_em(dst, p, 110) in let p = gc_em(dst, p, 47) in let p = gc_em(dst, p, 103) in
  let p = gc_em(dst, p, 115) in let p = gc_em(dst, p, 100) in let p = gc_em(dst, p, 47) in
  let p = gc_em(dst, p, 103) in let p = gc_em(dst, p, 115) in let p = gc_em(dst, p, 100) in
  let p = gc_em(dst, p, 46) in let p = gc_em(dst, p, 115) in let p = gc_em(dst, p, 111) in
  let p = gc_em(dst, p, 99) in let p = gc_em(dst, p, 107) in let p = gc_em(dst, p, 0) in
  p & 0;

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

effect(mmap) fn gc_copy_cstr_step(pos:int, i:int, ctx:int) -> int =
  let dst = (gc_ub(ctx, 0) | (gc_ub(ctx, 1) << 8) | (gc_ub(ctx, 2) << 16) | (gc_ub(ctx, 3) << 24) |
            (gc_ub(ctx, 4) << 32) | (gc_ub(ctx, 5) << 40) | (gc_ub(ctx, 6) << 48) | (gc_ub(ctx, 7) << 56)) in
  let src = (gc_ub(ctx, 8) | (gc_ub(ctx, 9) << 8) | (gc_ub(ctx, 10) << 16) | (gc_ub(ctx, 11) << 24) |
            (gc_ub(ctx, 12) << 32) | (gc_ub(ctx, 13) << 40) | (gc_ub(ctx, 14) << 48) | (gc_ub(ctx, 15) << 56)) in
  let done = gc_ub(ctx, 16) in
  done == 1 ? pos : (
    let c = gc_ub(src, i) in
    c == 0 ? (let u = gc_sb(ctx, 16, 1) in pos + (u & 0)) :
             (let u = gc_sb(dst, pos, c) in pos + 1 + (u & 0))
  );

effect(mmap) fn gc_put64(b:int, o:int, v:int) -> int =
  let a = gc_sb(b, o, v & 255) + gc_sb(b, o + 1, (v >> 8) & 255) + gc_sb(b, o + 2, (v >> 16) & 255) + gc_sb(b, o + 3, (v >> 24) & 255) in
  let c = gc_sb(b, o + 4, (v >> 32) & 255) + gc_sb(b, o + 5, (v >> 40) & 255) + gc_sb(b, o + 6, (v >> 48) & 255) + gc_sb(b, o + 7, (v >> 56) & 255) in
  (a + c) & 0;

effect(mmap) fn gc_copy_cstr(mem:int, dst:int, pos:int, src:int) -> int =
  let ctx = mem + 256 in
  let u0 = gc_put64(ctx, 0, dst) in
  let u1 = gc_put64(ctx, 8, src) in
  let u2 = gc_sb(ctx, 16, 0) in
  iterate(gc_copy_cstr_step, 500, pos + ((u0 + u1 + u2) & 0), ctx);

effect(mmap) fn gc_emit_atlas_pfx(req:int) -> int =
  // "ATLAS_"
  let p = gc_em(req, 0, 65) in
  let p = gc_em(req, p, 84) in
  let p = gc_em(req, p, 76) in
  let p = gc_em(req, p, 65) in
  let p = gc_em(req, p, 83) in
  gc_em(req, p, 95);

effect(mmap) fn gc_emit_cmd_word(req:int, kind:int) -> int =
  // kind: 1=STATS, 2=COMPACT, 3=BOOT, 4=DEBT, 5=ROADMAP, 6=RELOAD
  let p = gc_emit_atlas_pfx(req) in
  kind == 1 ? (
    let p = gc_em(req, p, 83) in let p = gc_em(req, p, 84) in let p = gc_em(req, p, 65) in
    let p = gc_em(req, p, 84) in let p = gc_em(req, p, 83) in gc_em(req, p, 10)
  ) :
  kind == 2 ? (
    let p = gc_em(req, p, 67) in let p = gc_em(req, p, 79) in let p = gc_em(req, p, 77) in
    let p = gc_em(req, p, 80) in let p = gc_em(req, p, 65) in let p = gc_em(req, p, 67) in
    let p = gc_em(req, p, 84) in gc_em(req, p, 10)
  ) :
  kind == 3 ? (
    let p = gc_em(req, p, 66) in let p = gc_em(req, p, 79) in let p = gc_em(req, p, 79) in
    let p = gc_em(req, p, 84) in gc_em(req, p, 10)
  ) :
  kind == 4 ? (
    let p = gc_em(req, p, 68) in let p = gc_em(req, p, 69) in let p = gc_em(req, p, 66) in
    let p = gc_em(req, p, 84) in gc_em(req, p, 10)
  ) :
  kind == 5 ? (
    let p = gc_em(req, p, 82) in let p = gc_em(req, p, 79) in let p = gc_em(req, p, 65) in
    let p = gc_em(req, p, 68) in let p = gc_em(req, p, 77) in let p = gc_em(req, p, 65) in
    let p = gc_em(req, p, 80) in gc_em(req, p, 10)
  ) : (
    let p = gc_em(req, p, 82) in let p = gc_em(req, p, 69) in let p = gc_em(req, p, 76) in
    let p = gc_em(req, p, 79) in let p = gc_em(req, p, 65) in let p = gc_em(req, p, 68) in
    gc_em(req, p, 10)
  );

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

effect(mmap, read, write) fn gc_stream_step(tot:int, i:int, ctx:int) -> int =
  let fd = (gc_ub(ctx, 0) | (gc_ub(ctx, 1) << 8) | (gc_ub(ctx, 2) << 16) | (gc_ub(ctx, 3) << 24)) in
  let rsp = (gc_ub(ctx, 8) | (gc_ub(ctx, 9) << 8) | (gc_ub(ctx, 10) << 16) | (gc_ub(ctx, 11) << 24) |
            (gc_ub(ctx, 12) << 32) | (gc_ub(ctx, 13) << 40) | (gc_ub(ctx, 14) << 48) | (gc_ub(ctx, 15) << 56)) in
  let done = gc_ub(ctx, 16) in
  done == 1 ? tot : (
    let rn = sys_read(fd, rsp, 60000) in
    rn <= 0 ? (let u = gc_sb(ctx, 16, 1) in tot + ((u + i) & 0)) : (
      let wo = sys_write(1, rsp, rn) in
      let u_err = (tot == 0 && rn >= 3 && gc_ub(rsp, 0) == 69 && gc_ub(rsp, 1) == 82 && gc_ub(rsp, 2) == 82) ? gc_sb(ctx, 17, 1) : 0 in
      tot + rn + ((wo + u_err + i) & 0)
    )
  );


effect(mmap) fn gc_get64(b:int, o:int) -> int =
  (gc_ub(b, o) | (gc_ub(b, o + 1) << 8) | (gc_ub(b, o + 2) << 16) | (gc_ub(b, o + 3) << 24) |
   (gc_ub(b, o + 4) << 32) | (gc_ub(b, o + 5) << 40) | (gc_ub(b, o + 6) << 48) | (gc_ub(b, o + 7) << 56));

effect(mmap, net_tcp, read, write, close) fn gc_send_one(mem:int, req:int, rlen:int) -> int =
  let sa = mem + 512 in
  let rsp = mem + 4096 in
  let fd = gc_connect_sock(sa) in
  fd < 0 ? 1 : (
    let rc = 0 in
    rc != 0 ? (let cl = sys_close(fd) in 1 + (cl & 0)) : (
      let wn = sys_write(fd, req, rlen) in
      let sctx = mem + 320 in
      let u1 = gc_put64(sctx, 0, fd) in
      let u2 = gc_put64(sctx, 8, rsp) in
      let u3 = gc_sb(sctx, 16, 0) + gc_sb(sctx, 17, 0) in
      let tot = wn > 0 ? iterate(gc_stream_step, 16, 0, sctx + ((u1 + u2 + u3) & 0)) : 0 in
      let cl = sys_close(fd) in
      tot <= 0 ? (1 + (cl & 0)) : ((gc_ub(sctx, 17) == 1 ? 1 : 0) + (cl & 0))
    )
  );

effect(mmap) fn gc_find_nl_step(found:int, i:int, ctx:int) -> int =
  found >= 0 ? found : (
    let pos = gc_get64(ctx, 0) in
    let tot = gc_get64(ctx, 8) in
    let base = gc_get64(ctx, 32) in
    (pos + i >= tot) ? (pos + i) : (gc_ub(base, pos + i) == 10 ? (pos + i) : (0 - 1))
  );

effect(mmap) fn gc_copy_slice_step(acc:int, i:int, ctx:int) -> int =
  let pos = gc_get64(ctx, 0) in
  let base = gc_get64(ctx, 32) in
  let req = gc_get64(ctx, 40) in
  acc + (gc_sb(req, i, gc_ub(base, pos + i)) & 0);

effect(mmap, net_tcp, read, write, close) fn gc_batch_step(acc:int, i:int, mem:int) -> int =
  let bctx = mem + 352 in
  let pos = gc_get64(bctx, 0) in
  let tot = gc_get64(bctx, 8) in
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
    let u_p = gc_put64(bctx, 0, nextp) in
    let u_e = err != 0 ? gc_put64(bctx, 16, 1) : 0 in
    let u_c = llen > 0 ? gc_put64(bctx, 24, gc_get64(bctx, 24) + 1) : 0 in
    acc + ((u_p + u_e + u_c) & 0)
  );

effect(mmap, net_tcp, read, write, close, exit_group) fn gc_run_batch(mem:int) -> int =
  let base = mem + 65536 in
  let tot = sys_read(0, base, 65535) in
  tot <= 0 ? sys_exit(1) : (
    let sa = mem + 512 in
    let u0 = gc_sb(sa, 0, 1) + gc_sb(sa, 1, 0) + gc_write_sock_path(sa + 2) in
    let bctx = mem + 352 in
    let u1 = gc_put64(bctx, 0, 0) + gc_put64(bctx, 8, tot) + gc_put64(bctx, 16, 0) + gc_put64(bctx, 24, 0) in
    let u2 = gc_put64(bctx, 32, base) + gc_put64(bctx, 40, mem + 1024) in
    let st = iterate(gc_batch_step, 1024, 0, mem + ((u0 + u1 + u2) & 0)) in
    let had_err = gc_get64(bctx, 16) in
    let cnt = gc_get64(bctx, 24) in
    sys_exit((cnt == 0 || had_err != 0 ? 1 : 0) + (st & 0))
  );

effect(mmap, net_tcp, read, write, close, exit_group)
fn main() -> int =
  let mem = sys_mmap_rw(131072) in
  let ac = cli_argc() in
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
        let u1 = gc_put64(sctx, 0, fd) in
        let u2 = gc_put64(sctx, 8, rsp) in
        let u3 = gc_sb(sctx, 16, 0) + gc_sb(sctx, 17, 0) in
        let tot = wn > 0 ? iterate(gc_stream_step, 16, 0, sctx + ((u1 + u2 + u3) & 0)) : 0 in
        let cl = sys_close(fd) in
        tot <= 0 ? sys_exit(2 + (cl & 0)) : (
          let is_err = gc_ub(sctx, 17) in
          sys_exit((is_err == 1 ? 1 : 0) + (cl & 0))
        )
      )
    )
  )
  );
