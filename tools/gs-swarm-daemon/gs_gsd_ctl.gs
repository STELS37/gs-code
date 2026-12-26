// tools/gs-swarm-daemon/gs_gsd_ctl.gs
// Live Zero-Libc Pure-GS Client for Resident gsd.service (/run/gsd/gsd.sock)
// Bridges CLI / gs mcp v2 directly to live /run/gsd/gsd.sock with zero Python and zero libc.
// Usage:
//   gsd-ctl ping
//   gsd-ctl status
//   gsd-ctl flush
//   gsd-ctl tx <shard> <val>
//   gsd-ctl raw          (reads one command line from stdin)
// Exit codes: 0 = PONG/OK, 1 = ERR/bad_args, 2 = socket/connect/io error

effect(mmap) fn gc_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn gc_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;

effect(mmap) fn gc_write_sock_path(dst:int) -> int =
  // "/run/gsd/gsd.sock\0"
  let a = gc_sb(dst, 0, 47) + gc_sb(dst, 1, 114) + gc_sb(dst, 2, 117) + gc_sb(dst, 3, 110) in
  let b = gc_sb(dst, 4, 47) + gc_sb(dst, 5, 103) + gc_sb(dst, 6, 115) + gc_sb(dst, 7, 100) in
  let c = gc_sb(dst, 8, 47) + gc_sb(dst, 9, 103) + gc_sb(dst, 10, 115) + gc_sb(dst, 11, 100) in
  let d = gc_sb(dst, 12, 46) + gc_sb(dst, 13, 115) + gc_sb(dst, 14, 111) + gc_sb(dst, 15, 99) in
  let e = gc_sb(dst, 16, 107) + gc_sb(dst, 17, 0) in
  (a + b + c + d + e) & 0;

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
  iterate(gc_copy_cstr_step, 128, pos + ((u0 + u1 + u2) & 0), ctx);

effect(mmap) fn gc_emit_lit4(dst:int, a:int, b:int, c:int, d:int) -> int =
  let u = gc_sb(dst, 0, a) + gc_sb(dst, 1, b) + gc_sb(dst, 2, c) + gc_sb(dst, 3, d) in
  4 + (u & 0);

effect(mmap, read) fn gc_build_cmd(mem:int, req:int) -> int =
  let ac = cli_argc() in
  ac < 2 ? 0 : (
    let a1 = cli_argv_ptr(1) in
    let c0 = gc_ub(a1, 0) in
    // "ping" (112)
    c0 == 112 ? (
      let p = gc_emit_lit4(req, 80, 73, 78, 71) in
      let u = gc_sb(req, p, 10) in p + 1 + (u & 0)
    ) :
    // "status" (115)
    c0 == 115 ? (
      let p = gc_emit_lit4(req, 83, 84, 65, 84) in
      let u = gc_sb(req, p, 85) + gc_sb(req, p + 1, 83) + gc_sb(req, p + 2, 10) in
      p + 3 + (u & 0)
    ) :
    // "flush" (102)
    c0 == 102 ? (
      let p = gc_emit_lit4(req, 70, 76, 85, 83) in
      let u = gc_sb(req, p, 72) + gc_sb(req, p + 1, 10) in
      p + 2 + (u & 0)
    ) :
    // "tx" (116)
    (c0 == 116 && ac >= 4) ? (
      let u0 = gc_sb(req, 0, 84) + gc_sb(req, 1, 88) + gc_sb(req, 2, 32) in
      let p1 = gc_copy_cstr(mem, req, 3 + (u0 & 0), cli_argv_ptr(2)) in
      let u1 = gc_sb(req, p1, 32) in
      let p2 = gc_copy_cstr(mem, req, p1 + 1 + (u1 & 0), cli_argv_ptr(3)) in
      let u2 = gc_sb(req, p2, 10) in
      p2 + 1 + (u2 & 0)
    ) :
    // "raw" (114) -> read from stdin
    c0 == 114 ? (
      let n = sys_read(0, req, 512) in
      n > 0 ? n : 0
    ) : 0
  );

effect(mmap, net_tcp, read, write, close, exit_group)
fn main() -> int =
  let mem = sys_mmap_rw(8192) in
  let req = mem + 1024 in
  let rsp = mem + 2048 in
  let rlen = gc_build_cmd(mem, req) in
  rlen <= 0 ? sys_exit(1) : (
    let sa = mem + 512 in
    let u0 = gc_sb(sa, 0, 1) + gc_sb(sa, 1, 0) + gc_write_sock_path(sa + 2) in
    let fd = sys_socket(1, 1, 0) in
    fd < 0 ? sys_exit(2 + (u0 & 0)) : (
      let rc = sys_connect(fd, sa + (u0 & 0), 20) in
      rc != 0 ? (let cl = sys_close(fd) in sys_exit(2 + (cl & 0))) : (
        let wn = sys_write(fd, req, rlen) in
        let rn = wn > 0 ? sys_read(fd, rsp, 1024) : 0 in
        let cl = sys_close(fd) in
        rn <= 0 ? sys_exit(2 + (cl & 0)) : (
          let wo = sys_write(1, rsp, rn) in
          let b0 = gc_ub(rsp, 0) in
          let ok = (b0 == 79 || b0 == 80) ? 0 : 1 in
          sys_exit(ok + ((wo + cl) & 0))
        )
      )
    )
  );
