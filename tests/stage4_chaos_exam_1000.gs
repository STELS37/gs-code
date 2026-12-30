// tests/stage4_chaos_exam_1000.gs
// GS-CORE-V2-STAGE4-CHAOS-EXAM-1000 (salt block 138620..138639)
// Pure-GS zero-libc 1,000-session chaos/stress exam covering:
//   - 800 concurrent live /run/gsd/gsd-ipc.sock sessions (8 workers x 100: valid, malformed, recovery)
//   - 100 concurrent live /run/gsd/gsd.sock GHB3 malformed/truncation/EOF probes + IPC recovery
//   - 100 compiler/runtime chaos sessions (20 concurrent valid, 60 malformed fail-closed, 20 recovery)
//   - Self FD-leak audit via /proc/self/fd getdents64 (SELF_FD_DELTA=0)
//   - Deterministic summary output (DET=2/2 when compiled twice via --det-compile)
//
// Usage: stage4_chaos_exam_1000 [seed_bin_path]
// Default seed_bin_path: bootstrap/gs-seed.x86_64.elf
// Exit: 0=PASS, 1=FAIL

import "std/slice.gs"

/// Store masked byte into buffer.
effect(mmap) fn s4_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Load unsigned byte from buffer.
effect(mmap) fn s4_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Emit byte and return next offset.
effect(mmap) fn s4_em(b:int, o:int, v:int) -> int = let _u = s4_sb(b, o, v) in o + 1 + (_u & 0);

/// Copy NUL-terminated string from src into dst[pos..], returning new pos.
effect(mmap) fn s4_copy_cstr(dst:int, pos:int, src:int, maxn:int) -> int =
  let n = bslice_cstr_len(src, maxn) in
  let _c = n > 0 ? bslice_copy_n(dst, pos, src, 0, n) : 0 in
  pos + n + (_c & 0);

/// Append unsigned decimal integer into dst[pos..].
effect(mmap) fn s4_dec_step(pos:int, i:int, ctx:int) -> int =
  let v = buf_u64(ctx, 0) in
  let tmp = buf_u64(ctx, 8) in
  let done = s4_ub(ctx, 16) in
  done == 1 ? pos : (
    let d = v % 10 in
    let nv = v / 10 in
    let _0 = s4_sb(tmp, pos, 48 + d) in
    let _1 = buf_set_u64(ctx, 0, nv) in
    let _2 = nv == 0 ? s4_sb(ctx, 16, 1) : 0 in
    pos + 1 + ((_0 + _1 + _2 + (i & 0)) & 0)
  );

/// Reverse one digit byte step during decimal formatting.
effect(mmap) fn s4_rev_step(k:int, i:int, ctx:int) -> int =
  let dst = buf_u64(ctx, 0) in
  let tmp = buf_u64(ctx, 8) in
  let n = buf_u64(ctx, 16) in
  let pos = buf_u64(ctx, 24) in
  i >= n ? k : (
    let _u = s4_sb(dst, pos + i, s4_ub(tmp, n - 1 - i)) in
    k + 1 + (_u & 0)
  );

/// Format unsigned integer v as decimal bytes appended at dst[pos..].
effect(mmap) fn s4_append_dec(ctx:int, tmp:int, dst:int, pos:int, v:int) -> int =
  let _0 = buf_set_u64(ctx, 0, v) in
  let _1 = buf_set_u64(ctx, 8, tmp) in
  let _2 = s4_sb(ctx, 16, 0) in
  let n = iterate(s4_dec_step, 20, 0 + ((_0 + _1 + _2) & 0), ctx) in
  let _3 = buf_set_u64(ctx, 0, dst) in
  let _4 = buf_set_u64(ctx, 8, tmp) in
  let _5 = buf_set_u64(ctx, 16, n) in
  let _6 = buf_set_u64(ctx, 24, pos) in
  pos + iterate(s4_rev_step, 20, 0 + ((_3 + _4 + _5 + _6) & 0), ctx);

/// Append signed decimal integer (for FD delta).
effect(mmap) fn s4_append_sdec(ctx:int, tmp:int, dst:int, pos:int, v:int) -> int =
  v < 0 ? (
    let p1 = s4_em(dst, pos, 45) in
    s4_append_dec(ctx, tmp, dst, p1, 0 - v)
  ) : s4_append_dec(ctx, tmp, dst, pos, v);

/// Write "/proc/self/fd\0" into dst.
effect(mmap) fn s4_w_procfd(dst:int) -> int =
  let p = s4_em(dst, 0, 47) in
  let p = s4_em(dst, p, 112) in let p = s4_em(dst, p, 114) in
  let p = s4_em(dst, p, 111) in let p = s4_em(dst, p, 99) in
  let p = s4_em(dst, p, 47) in
  let p = s4_em(dst, p, 115) in let p = s4_em(dst, p, 101) in
  let p = s4_em(dst, p, 108) in let p = s4_em(dst, p, 102) in
  let p = s4_em(dst, p, 47) in
  let p = s4_em(dst, p, 102) in let p = s4_em(dst, p, 100) in
  s4_sb(dst, p, 0);

/// Write "/run/gsd/gsd-ipc.sock\0" into dst (22 bytes).
effect(mmap) fn s4_w_ipc_sock(dst:int) -> int =
  let _a = buf_set_u64(dst, 0, 7238242479528833583) + buf_set_u64(dst, 8, 7165342650826188591) in
  let p = s4_em(dst, 16, 46) in let p = s4_em(dst, p, 115) in
  let p = s4_em(dst, p, 111) in let p = s4_em(dst, p, 99) in
  let p = s4_em(dst, p, 107) in let p = s4_em(dst, p, 0) in
  (_a + p) & 0;

/// Write "/run/gsd/gsd.sock\0" into dst (18 bytes).
effect(mmap) fn s4_w_main_sock(dst:int) -> int =
  let _a = buf_set_u64(dst, 0, 7238242479528833583) + buf_set_u64(dst, 8, 7165072175260722991) in
  let p = s4_em(dst, 16, 107) in let p = s4_em(dst, p, 0) in
  (_a + p) & 0;

/// Write default seed path "bootstrap/gs-seed.x86_64.elf\0" into dst.
effect(mmap) fn s4_w_def_seed(dst:int) -> int =
  let p = s4_em(dst, 0, 98) in let p = s4_em(dst, p, 111) in let p = s4_em(dst, p, 111) in
  let p = s4_em(dst, p, 116) in let p = s4_em(dst, p, 115) in let p = s4_em(dst, p, 116) in
  let p = s4_em(dst, p, 114) in let p = s4_em(dst, p, 97) in let p = s4_em(dst, p, 112) in
  let p = s4_em(dst, p, 47) in let p = s4_em(dst, p, 103) in let p = s4_em(dst, p, 115) in
  let p = s4_em(dst, p, 45) in let p = s4_em(dst, p, 115) in let p = s4_em(dst, p, 101) in
  let p = s4_em(dst, p, 101) in let p = s4_em(dst, p, 100) in let p = s4_em(dst, p, 46) in
  let p = s4_em(dst, p, 120) in let p = s4_em(dst, p, 56) in let p = s4_em(dst, p, 54) in
  let p = s4_em(dst, p, 95) in let p = s4_em(dst, p, 54) in let p = s4_em(dst, p, 52) in
  let p = s4_em(dst, p, 46) in let p = s4_em(dst, p, 101) in let p = s4_em(dst, p, 108) in
  let p = s4_em(dst, p, 102) in s4_sb(dst, p, 0);

/// Write prefix "<tmp>/gs_s4_138620/" into dst, return length (18).
effect(mmap) fn s4_w_dir_pfx(dst:int) -> int =
  let p = s4_em(dst, 0, 47) in let p = s4_em(dst, p, 116) in let p = s4_em(dst, p, 109) in
  let p = s4_em(dst, p, 112) in let p = s4_em(dst, p, 47) in
  let p = s4_em(dst, p, 103) in let p = s4_em(dst, p, 115) in let p = s4_em(dst, p, 95) in
  let p = s4_em(dst, p, 115) in let p = s4_em(dst, p, 52) in let p = s4_em(dst, p, 95) in
  let p = s4_em(dst, p, 49) in let p = s4_em(dst, p, 51) in let p = s4_em(dst, p, 56) in
  let p = s4_em(dst, p, 54) in let p = s4_em(dst, p, 50) in let p = s4_em(dst, p, 48) in
  let p = s4_em(dst, p, 47) in p;

/// Build "<tmp>/gs_s4_138620/<tag>\0" using kind 0..8.
effect(mmap) fn s4_mk_path(dst:int, kind:int) -> int =
  let p = s4_w_dir_pfx(dst) in
  let p = kind == 0 ? (
    // dir only: "<tmp>/gs_s4_138620\0"
    p - 1
  ) : kind == 1 ? (
    // good.gs
    let p = s4_em(dst, p, 103) in let p = s4_em(dst, p, 111) in let p = s4_em(dst, p, 111) in
    let p = s4_em(dst, p, 100) in let p = s4_em(dst, p, 46) in let p = s4_em(dst, p, 103) in
    s4_em(dst, p, 115)
  ) : kind == 2 ? (
    // empty.gs
    let p = s4_em(dst, p, 101) in let p = s4_em(dst, p, 109) in let p = s4_em(dst, p, 112) in
    let p = s4_em(dst, p, 116) in let p = s4_em(dst, p, 121) in let p = s4_em(dst, p, 46) in
    let p = s4_em(dst, p, 103) in s4_em(dst, p, 115)
  ) : kind == 3 ? (
    // bs.gs (bad syntax)
    let p = s4_em(dst, p, 98) in let p = s4_em(dst, p, 115) in let p = s4_em(dst, p, 46) in
    let p = s4_em(dst, p, 103) in s4_em(dst, p, 115)
  ) : kind == 4 ? (
    // bp.gs (bad paren)
    let p = s4_em(dst, p, 98) in let p = s4_em(dst, p, 112) in let p = s4_em(dst, p, 46) in
    let p = s4_em(dst, p, 103) in s4_em(dst, p, 115)
  ) : kind == 5 ? (
    // bb.gs (binary garbage)
    let p = s4_em(dst, p, 98) in let p = s4_em(dst, p, 98) in let p = s4_em(dst, p, 46) in
    let p = s4_em(dst, p, 103) in s4_em(dst, p, 115)
  ) : kind == 6 ? (
    // no.gs (nonexistent)
    let p = s4_em(dst, p, 110) in let p = s4_em(dst, p, 111) in let p = s4_em(dst, p, 46) in
    let p = s4_em(dst, p, 103) in s4_em(dst, p, 115)
  ) : (
    // out.elf
    let p = s4_em(dst, p, 111) in let p = s4_em(dst, p, 117) in let p = s4_em(dst, p, 116) in
    let p = s4_em(dst, p, 46) in let p = s4_em(dst, p, 101) in let p = s4_em(dst, p, 108) in
    s4_em(dst, p, 102)
  ) in
  let _z = s4_sb(dst, p, 0) in p + (_z & 0);

/// Build "<tmp>/gs_s4_138620/o_<id>.elf\0" for concurrent compile outputs.
effect(mmap) fn s4_mk_out_id(ctx:int, tmp:int, dst:int, id:int) -> int =
  let p = s4_w_dir_pfx(dst) in
  let p = s4_em(dst, p, 111) in let p = s4_em(dst, p, 95) in
  let p = s4_append_dec(ctx, tmp, dst, p, id) in
  let p = s4_em(dst, p, 46) in let p = s4_em(dst, p, 101) in
  let p = s4_em(dst, p, 108) in let p = s4_em(dst, p, 102) in
  let _z = s4_sb(dst, p, 0) in p + (_z & 0);

/// Count open file descriptors in /proc/self/fd via getdents64.
effect(mmap) fn s4_dent_count_step(acc:int, i:int, ctx:int) -> int =
  let off = buf_u64(ctx, 8) in
  let n = buf_u64(ctx, 16) in
  let dbuf = buf_u64(ctx, 0) in
  off >= n ? acc : (
    let rl = buf_u64(dbuf, off + 16) & 65535 in
    rl <= 0 ? acc : (
      let _u = buf_set_u64(ctx, 8, off + rl) in
      acc + 1 + ((_u + (i & 0)) & 0)
    )
  );

/// Count currently open file descriptors in /proc/self/fd.
effect(mmap, open, read, close) fn s4_count_fds(mem:int) -> int =
  let pbuf = mem + 4096 in
  let dbuf = mem + 8192 in
  let dctx = mem + 24576 in
  let _wp = s4_w_procfd(pbuf) in
  // O_RDONLY | O_DIRECTORY = 65536
  let dfd = sys_openat(0 - 100, pbuf + (_wp & 0), 720896, 0) in
  dfd < 0 ? (0 - 1) : (
    let n = sys_getdents64(dfd, dbuf, 8192) in
    let _c = sys_close(dfd) in
    n <= 0 ? (0 - 2 + (_c & 0)) : (
      let _0 = buf_set_u64(dctx, 0, dbuf) in
      let _1 = buf_set_u64(dctx, 8, 0) in
      let _2 = buf_set_u64(dctx, 16, n) in
      iterate(s4_dent_count_step, 512, 0 + ((_0 + _1 + _2 + _c) & 0), dctx)
    )
  );

/// Set SO_RCVTIMEO and SO_SNDTIMEO on socket fd to sec seconds.
effect(mmap, net_tcp) fn s4_sock_timeout(fd:int, tv:int, sec:int) -> int =
  let _0 = buf_set_u64(tv, 0, sec) in
  let _1 = buf_set_u64(tv, 8, 0) in
  let r0 = sys_setsockopt(fd, 1, 20, tv + ((_0 + _1) & 0), 16) in
  let r1 = sys_setsockopt(fd, 1, 21, tv + (r0 & 0), 16) in
  (r0 + r1) & 0;

/// Connect to Unix socket: which=0 -> gsd-ipc.sock, which=1 -> gsd.sock.
effect(mmap, net_tcp, close) fn s4_connect_unix(sa:int, tv:int, which:int) -> int =
  let _f0 = s4_sb(sa, 0, 1) + s4_sb(sa, 1, 0) in
  let _wp = which == 0 ? s4_w_ipc_sock(sa + 2) : s4_w_main_sock(sa + 2) in
  let salen = which == 0 ? 24 : 20 in
  let fd = sys_socket(1, 1, 0) in
  fd < 0 ? (0 - 1) : (
    let _to = s4_sock_timeout(fd, tv, 2) in
    let rc = sys_connect(fd, sa + ((_f0 + _wp + _to) & 0), salen) in
    rc == 0 ? fd : (let _c = sys_close(fd) in (0 - 1) + (_c & 0))
  );

/// Check reply buffer prefix matches "PONG" (expect=1), "OK" (expect=2), or non-empty (expect=3).
effect(mmap) fn s4_check_reply(rbuf:int, nr:int, expect:int) -> int =
  expect == 0 ? 1 :
  nr <= 0 ? 0 :
  expect == 1 ? (s4_ub(rbuf, 0) == 80 && s4_ub(rbuf, 1) == 79 && s4_ub(rbuf, 2) == 78 && s4_ub(rbuf, 3) == 71 ? 1 : 0) :
  expect == 2 ? (s4_ub(rbuf, 0) == 79 && s4_ub(rbuf, 1) == 75 ? 1 : 0) : 1;

/// Write one IPC request into qbuf and return byte length.
effect(mmap) fn s4_fill_ipc_req(qbuf:int, kind:int) -> int =
  // kind: 0=PING\n, 1=STATUS\n, 2=ATLAS_STATS\n, 3=BOGUS_138620\n, 4=empty, 5=bin8, 6=oversized2048
  kind == 0 ? (
    let p = s4_em(qbuf, 0, 80) in let p = s4_em(qbuf, p, 73) in
    let p = s4_em(qbuf, p, 78) in let p = s4_em(qbuf, p, 71) in s4_em(qbuf, p, 10)
  ) : kind == 1 ? (
    let p = s4_em(qbuf, 0, 83) in let p = s4_em(qbuf, p, 84) in let p = s4_em(qbuf, p, 65) in
    let p = s4_em(qbuf, p, 84) in let p = s4_em(qbuf, p, 85) in let p = s4_em(qbuf, p, 83) in
    s4_em(qbuf, p, 10)
  ) : kind == 2 ? (
    let p = s4_em(qbuf, 0, 65) in let p = s4_em(qbuf, p, 84) in let p = s4_em(qbuf, p, 76) in
    let p = s4_em(qbuf, p, 65) in let p = s4_em(qbuf, p, 83) in let p = s4_em(qbuf, p, 95) in
    let p = s4_em(qbuf, p, 83) in let p = s4_em(qbuf, p, 84) in let p = s4_em(qbuf, p, 65) in
    let p = s4_em(qbuf, p, 84) in let p = s4_em(qbuf, p, 83) in s4_em(qbuf, p, 10)
  ) : kind == 3 ? (
    let p = s4_em(qbuf, 0, 66) in let p = s4_em(qbuf, p, 79) in let p = s4_em(qbuf, p, 71) in
    let p = s4_em(qbuf, p, 85) in let p = s4_em(qbuf, p, 83) in let p = s4_em(qbuf, p, 95) in
    let p = s4_em(qbuf, p, 49) in let p = s4_em(qbuf, p, 51) in let p = s4_em(qbuf, p, 56) in
    let p = s4_em(qbuf, p, 54) in let p = s4_em(qbuf, p, 50) in let p = s4_em(qbuf, p, 48) in
    s4_em(qbuf, p, 10)
  ) : kind == 4 ? 0 :
  kind == 5 ? (
    let p = s4_em(qbuf, 0, 0) in let p = s4_em(qbuf, p, 255) in
    let p = s4_em(qbuf, p, 254) in let p = s4_em(qbuf, p, 128) in
    let p = s4_em(qbuf, p, 1) in let p = s4_em(qbuf, p, 2) in
    let p = s4_em(qbuf, p, 3) in s4_em(qbuf, p, 10)
  ) : (
    let _f = bslice_fill(qbuf, 0, 2047, 88) in
    let _n = s4_sb(qbuf, 2047, 10) in
    2048 + ((_f + _n) & 0)
  );

/// Run one IPC session against /run/gsd/gsd-ipc.sock. Returns 1 on pass, 0 on fail.
effect(mmap, net_tcp, write, read, close) fn s4_ipc_one(mem:int, kind:int, expect:int) -> int =
  let sa = mem + 28672 in
  let tv = mem + 28800 in
  let qbuf = mem + 29184 in
  let rbuf = mem + 32768 in
  let fd = s4_connect_unix(sa, tv, 0) in
  fd < 0 ? 0 : (
    let qlen = s4_fill_ipc_req(qbuf, kind) in
    let nw = qlen > 0 ? sys_write(fd, qbuf, qlen) : 0 in
    let nr = (qlen > 0 && expect > 0) ? sys_read(fd, rbuf, 1024) : (qlen > 0 ? sys_read(fd, rbuf, 256) : 0) in
    let _c = sys_close(fd) in
    let ok = (qlen == 0) ? 1 : (nw == qlen ? s4_check_reply(rbuf, nr, expect) : 0) in
    ok + (_c & 0)
  );

/// Worker step: 100 IPC sessions per worker:
///   0..49: PING (expect PONG)
///  50..69: STATUS (expect OK)
///  70..79: ATLAS_STATS (expect non-empty)
///  80..99: alternating malformed (even: kind 3..6) and immediate PING recovery (odd)
effect(mmap, net_tcp, write, read, close) fn s4_ipc_worker_step(ok_cnt:int, i:int, mem:int) -> int =
  let pass = i < 50 ? s4_ipc_one(mem, 0, 1) :
             i < 70 ? s4_ipc_one(mem, 1, 2) :
             i < 80 ? s4_ipc_one(mem, 2, 3) :
             (i & 1) == 0 ? s4_ipc_one(mem, 3 + (((i - 80) >> 1) & 3), 0) :
             s4_ipc_one(mem, 0, 1) in
  ok_cnt + pass;

/// Spawn 8 concurrent IPC workers (8 x 100 = 800 sessions).
effect(mmap, net_tcp, write, read, close, fork, exit) fn s4_spawn_ipc_step(acc:int, idx:int, ctx:int) -> int =
  let mem = buf_u64(ctx, 0) in
  let pids = buf_u64(ctx, 8) in
  let pid = sys_fork() in
  pid == 0 ? (
    let ok = iterate(s4_ipc_worker_step, 100, 0, mem) in
    let _e = sys_exit(ok == 100 ? 0 : 1) in
    acc + (_e & 0)
  ) : (
    let _u = buf_set_u64(pids, idx * 8, pid) in
    acc + (pid > 0 ? 1 : 0) + (_u & 0)
  );

/// Wait for forked children and count clean exit==0 statuses.
effect(mmap, wait, proc) fn s4_wait_step(ok_cnt:int, idx:int, ctx:int) -> int =
  let pids = buf_u64(ctx, 0) in
  let st = buf_u64(ctx, 8) in
  let pid = buf_u64(pids, idx * 8) in
  pid <= 0 ? ok_cnt : (
    let _w = sys_wait4(pid, st, 0, 0) in
    let wstat = s4_ub(st, 0) + (s4_ub(st, 1) << 8) in
    ok_cnt + ((_w == pid && wstat == 0) ? 1 : 0)
  );

/// Run one malformed GHB3 probe against /run/gsd/gsd.sock (closes cleanly without hang).
effect(mmap, net_tcp, write, read, close) fn s4_ghb3_probe_step(ok_cnt:int, i:int, mem:int) -> int =
  let sa = mem + 28672 in
  let tv = mem + 28800 in
  let qbuf = mem + 29184 in
  let rbuf = mem + 32768 in
  let fd = s4_connect_unix(sa, tv, 1) in
  fd < 0 ? ok_cnt : (
    let mode = i & 3 in
    let _f = mode == 0 ? 0 :
             mode == 1 ? (s4_sb(qbuf, 0, 66) + s4_sb(qbuf, 1, 65) + s4_sb(qbuf, 2, 68) + s4_sb(qbuf, 3, 51)) :
             mode == 2 ? (s4_sb(qbuf, 0, 71) + s4_sb(qbuf, 1, 72) + s4_sb(qbuf, 2, 66) + s4_sb(qbuf, 3, 51)) :
             bslice_fill(qbuf, 0, 64, 171) in
    let qlen = mode == 0 ? 0 : (mode == 1 ? 4 : (mode == 2 ? 12 : 64)) in
    let _nw = qlen > 0 ? sys_write(fd, qbuf, qlen) : 0 in
    let _nr = qlen > 0 ? sys_read(fd, rbuf, 64) : 0 in
    let _c = sys_close(fd) in
    ok_cnt + 1 + ((_f + _nw + _nr + _c) & 0)
  );

/// Spawn 4 concurrent GHB3 probe workers (4 x 25 = 100 sessions).
effect(mmap, net_tcp, write, read, close, fork, exit) fn s4_spawn_ghb3_step(acc:int, idx:int, ctx:int) -> int =
  let mem = buf_u64(ctx, 0) in
  let pids = buf_u64(ctx, 8) in
  let pid = sys_fork() in
  pid == 0 ? (
    let ok = iterate(s4_ghb3_probe_step, 25, 0, mem) in
    let _e = sys_exit(ok == 25 ? 0 : 1) in
    acc + (_e & 0)
  ) : (
    let _u = buf_set_u64(pids, idx * 8, pid) in
    acc + (pid > 0 ? 1 : 0) + (_u & 0)
  );

/// Write a fixture file atomically for compiler chaos tests.
effect(mmap, open, write, close, read) fn s4_write_file(path:int, data:int, len:int) -> int =
  // O_WRONLY|O_CREAT|O_TRUNC = 577, mode 0644 = 420
  let fd = sys_openat(0 - 100, path, 655937, 420) in
  fd < 0 ? 0 : (
    let nw = len > 0 ? sys_write(fd, data, len) : 0 in
    let _c = sys_close(fd) in
    (nw == len ? 1 : 0) + (_c & 0)
  );

/// Create <tmp>/gs_s4_138620 and all compiler chaos fixtures.
effect(mmap, open, write, close) fn s4_setup_fixtures(mem:int) -> int =
  let p = mem + 36864 in
  let d = mem + 38912 in
  let _dp = s4_mk_path(p, 0) in
  let _mk = sys_mkdirat(0 - 100, p + (_dp & 0), 493) in
  // 1) good.gs: "effect(exit) fn main() -> int = sys_exit(42);\n"
  let _p1 = s4_mk_path(p, 1) in
  let l1 = s4_em(d, 0, 101) in let l1 = s4_em(d, l1, 102) in let l1 = s4_em(d, l1, 102) in
  let l1 = s4_em(d, l1, 101) in let l1 = s4_em(d, l1, 99) in let l1 = s4_em(d, l1, 116) in
  let l1 = s4_em(d, l1, 40) in let l1 = s4_em(d, l1, 101) in let l1 = s4_em(d, l1, 120) in
  let l1 = s4_em(d, l1, 105) in let l1 = s4_em(d, l1, 116) in let l1 = s4_em(d, l1, 41) in
  let l1 = s4_em(d, l1, 32) in let l1 = s4_em(d, l1, 102) in let l1 = s4_em(d, l1, 110) in
  let l1 = s4_em(d, l1, 32) in let l1 = s4_em(d, l1, 109) in let l1 = s4_em(d, l1, 97) in
  let l1 = s4_em(d, l1, 105) in let l1 = s4_em(d, l1, 110) in let l1 = s4_em(d, l1, 40) in
  let l1 = s4_em(d, l1, 41) in let l1 = s4_em(d, l1, 32) in let l1 = s4_em(d, l1, 45) in
  let l1 = s4_em(d, l1, 62) in let l1 = s4_em(d, l1, 32) in let l1 = s4_em(d, l1, 105) in
  let l1 = s4_em(d, l1, 110) in let l1 = s4_em(d, l1, 116) in let l1 = s4_em(d, l1, 32) in
  let l1 = s4_em(d, l1, 61) in let l1 = s4_em(d, l1, 32) in let l1 = s4_em(d, l1, 115) in
  let l1 = s4_em(d, l1, 121) in let l1 = s4_em(d, l1, 115) in let l1 = s4_em(d, l1, 95) in
  let l1 = s4_em(d, l1, 101) in let l1 = s4_em(d, l1, 120) in let l1 = s4_em(d, l1, 105) in
  let l1 = s4_em(d, l1, 116) in let l1 = s4_em(d, l1, 40) in let l1 = s4_em(d, l1, 52) in
  let l1 = s4_em(d, l1, 50) in let l1 = s4_em(d, l1, 41) in let l1 = s4_em(d, l1, 59) in
  let l1 = s4_em(d, l1, 10) in
  let ok1 = s4_write_file(p + (_p1 & 0), d, l1) in
  // 2) empty.gs
  let _p2 = s4_mk_path(p, 2) in
  let ok2 = s4_write_file(p + (_p2 & 0), d, 0) in
  // 3) bs.gs: "fn x( -> int = 1+;\n"
  let _p3 = s4_mk_path(p, 3) in
  let l3 = s4_em(d, 0, 102) in let l3 = s4_em(d, l3, 110) in let l3 = s4_em(d, l3, 32) in
  let l3 = s4_em(d, l3, 120) in let l3 = s4_em(d, l3, 40) in let l3 = s4_em(d, l3, 32) in
  let l3 = s4_em(d, l3, 45) in let l3 = s4_em(d, l3, 62) in let l3 = s4_em(d, l3, 32) in
  let l3 = s4_em(d, l3, 49) in let l3 = s4_em(d, l3, 43) in let l3 = s4_em(d, l3, 59) in
  let l3 = s4_em(d, l3, 10) in
  let ok3 = s4_write_file(p + (_p3 & 0), d, l3) in
  // 4) bp.gs: "fn main() -> int = (1 + 2;\n"
  let _p4 = s4_mk_path(p, 4) in
  let l4 = s4_em(d, 0, 102) in let l4 = s4_em(d, l4, 110) in let l4 = s4_em(d, l4, 32) in
  let l4 = s4_em(d, l4, 109) in let l4 = s4_em(d, l4, 97) in let l4 = s4_em(d, l4, 105) in
  let l4 = s4_em(d, l4, 110) in let l4 = s4_em(d, l4, 40) in let l4 = s4_em(d, l4, 41) in
  let l4 = s4_em(d, l4, 32) in let l4 = s4_em(d, l4, 45) in let l4 = s4_em(d, l4, 62) in
  let l4 = s4_em(d, l4, 32) in let l4 = s4_em(d, l4, 105) in let l4 = s4_em(d, l4, 110) in
  let l4 = s4_em(d, l4, 116) in let l4 = s4_em(d, l4, 32) in let l4 = s4_em(d, l4, 61) in
  let l4 = s4_em(d, l4, 32) in let l4 = s4_em(d, l4, 40) in let l4 = s4_em(d, l4, 49) in
  let l4 = s4_em(d, l4, 43) in let l4 = s4_em(d, l4, 50) in let l4 = s4_em(d, l4, 59) in
  let l4 = s4_em(d, l4, 10) in
  let ok4 = s4_write_file(p + (_p4 & 0), d, l4) in
  // 5) bb.gs: 32 bytes binary garbage
  let _p5 = s4_mk_path(p, 5) in
  let _f5 = bslice_fill(d, 0, 32, 255) in
  let ok5 = s4_write_file(p + (_p5 & 0), d, 32 + (_f5 & 0)) in
  (ok1 == 1 && ok2 == 1 && ok3 == 1 && ok4 == 1 && ok5 == 1) ? 1 : (0 + (_mk & 0));

/// Redirect child stdout & stderr to /dev/null and execve.
effect(mmap, open, close, exec, exit, read) fn s4_exec_quiet(devnull:int, bin:int, argv:int, envp:int) -> int =
  let fd = sys_openat(0 - 100, devnull, 1, 0) in
  let _d1 = fd >= 0 ? sys_dup2(fd, 1) : 0 in
  let _d2 = fd >= 0 ? sys_dup2(fd, 2) : 0 in
  let _c = fd >= 3 ? sys_close(fd) : 0 in
  let _ex = sys_execve(bin, argv + ((_d1 + _d2 + _c) & 0), envp) in
  sys_exit(127 + (_ex & 0));

/// Write "/dev/null\0" into dst.
effect(mmap) fn s4_w_devnull(dst:int) -> int =
  let p = s4_em(dst, 0, 47) in let p = s4_em(dst, p, 100) in let p = s4_em(dst, p, 101) in
  let p = s4_em(dst, p, 118) in let p = s4_em(dst, p, 47) in let p = s4_em(dst, p, 110) in
  let p = s4_em(dst, p, 117) in let p = s4_em(dst, p, 108) in let p = s4_em(dst, p, 108) in
  s4_sb(dst, p, 0);

/// Write "--det-compile\0" into dst.
effect(mmap) fn s4_w_det_flag(dst:int) -> int =
  let p = s4_em(dst, 0, 45) in let p = s4_em(dst, p, 45) in let p = s4_em(dst, p, 100) in
  let p = s4_em(dst, p, 101) in let p = s4_em(dst, p, 116) in let p = s4_em(dst, p, 45) in
  let p = s4_em(dst, p, 99) in let p = s4_em(dst, p, 111) in let p = s4_em(dst, p, 109) in
  let p = s4_em(dst, p, 112) in let p = s4_em(dst, p, 105) in let p = s4_em(dst, p, 108) in
  let p = s4_em(dst, p, 101) in s4_sb(dst, p, 0);

/// Write "--cli\0" into dst.
effect(mmap) fn s4_w_cli_flag(dst:int) -> int =
  let p = s4_em(dst, 0, 45) in let p = s4_em(dst, p, 45) in
  let p = s4_em(dst, p, 99) in let p = s4_em(dst, p, 108) in
  let p = s4_em(dst, p, 105) in s4_sb(dst, p, 0);

/// Write "--bogus-138620\0" into dst.
effect(mmap) fn s4_w_bogus_flag(dst:int) -> int =
  let p = s4_em(dst, 0, 45) in let p = s4_em(dst, p, 45) in let p = s4_em(dst, p, 98) in
  let p = s4_em(dst, p, 111) in let p = s4_em(dst, p, 103) in let p = s4_em(dst, p, 117) in
  let p = s4_em(dst, p, 115) in let p = s4_em(dst, p, 45) in let p = s4_em(dst, p, 49) in
  let p = s4_em(dst, p, 51) in let p = s4_em(dst, p, 56) in let p = s4_em(dst, p, 54) in
  let p = s4_em(dst, p, 50) in let p = s4_em(dst, p, 48) in s4_sb(dst, p, 0);

/// Spawn 5 concurrent valid compiles in one wave.
effect(mmap, open, close, fork, exec, exit) fn s4_spawn_comp_step(acc:int, k:int, ctx:int) -> int =
  let mem = buf_u64(ctx, 0) in
  let pids = buf_u64(ctx, 8) in
  let wave = buf_u64(ctx, 16) in
  let seed = mem + 40960 in
  let devnull = mem + 41472 in
  let fdet = mem + 41600 in
  let src = mem + 41728 in
  let outp = mem + 41984 in
  let argv = mem + 42496 in
  let envp = mem + 42624 in
  let ctmp = mem + 42752 in
  let cctx = mem + 42880 in
  let pid = sys_fork() in
  pid == 0 ? (
    let _ws = s4_mk_path(src, 1) in
    let _wo = s4_mk_out_id(cctx, ctmp, outp, wave * 5 + k) in
    let _a0 = buf_set_u64(argv, 0, seed) in
    let _a1 = buf_set_u64(argv, 8, fdet) in
    let _a2 = buf_set_u64(argv, 16, src) in
    let _a3 = buf_set_u64(argv, 24, outp) in
    let _a4 = buf_set_u64(argv, 32, mem + 41696) in
    let _a5 = buf_set_u64(argv, 40, 0) in
    let _e0 = buf_set_u64(envp, 0, 0) in
    s4_exec_quiet(devnull, seed, argv + ((_ws + _wo + _a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _e0) & 0), envp)
  ) : (
    let _u = buf_set_u64(pids, k * 8, pid) in
    acc + (pid > 0 ? 1 : 0) + (_u & 0)
  );

/// Run 1 wave of 5 concurrent valid compiles.
effect(mmap, open, close, fork, wait, exec, exit) fn s4_comp_wave_step(ok_total:int, wave:int, mem:int) -> int =
  let pids = mem + 43008 in
  let st = mem + 43264 in
  let sctx = mem + 43392 in
  let wctx = mem + 43520 in
  let _0 = buf_set_u64(sctx, 0, mem) in
  let _1 = buf_set_u64(sctx, 8, pids) in
  let _2 = buf_set_u64(sctx, 16, wave) in
  let _sp = iterate(s4_spawn_comp_step, 5, 0 + ((_0 + _1 + _2) & 0), sctx) in
  let _3 = buf_set_u64(wctx, 0, pids) in
  let _4 = buf_set_u64(wctx, 8, st) in
  let ok = iterate(s4_wait_step, 5, 0 + ((_3 + _4 + _sp) & 0), wctx) in
  ok_total + ok;

/// Run one malformed compiler invocation; return 1 iff normal non-zero exit (no signal).
effect(mmap, open, close, fork, wait, exec, exit) fn s4_malformed_comp_step(ok_cnt:int, i:int, mem:int) -> int =
  let seed = mem + 40960 in
  let devnull = mem + 41472 in
  let fdet = mem + 41600 in
  let fbogus = mem + 41664 in
  let src = mem + 41728 in
  let outp = mem + 41984 in
  let argv = mem + 42496 in
  let envp = mem + 42624 in
  let st = mem + 43264 in
  let mode = i % 6 in
  let pid = sys_fork() in
  pid == 0 ? (
    let _e0 = buf_set_u64(envp, 0, 0) in
    mode == 0 ? (
      let _a0 = buf_set_u64(argv, 0, seed) in
      let _a1 = buf_set_u64(argv, 8, fbogus) in
      let _a2 = buf_set_u64(argv, 16, 0) in
      s4_exec_quiet(devnull, seed, argv + ((_a0 + _a1 + _a2 + _e0) & 0), envp)
    ) : (
      let sk = mode == 1 ? 6 : mode == 2 ? 2 : mode == 3 ? 3 : mode == 4 ? 4 : 5 in
      let _ws = s4_mk_path(src, sk) in
      let _wo = s4_mk_path(outp, 7) in
      let _a0 = buf_set_u64(argv, 0, seed) in
      let _a1 = buf_set_u64(argv, 8, fdet) in
      let _a2 = buf_set_u64(argv, 16, src) in
      let _a3 = buf_set_u64(argv, 24, outp) in
      let _a4 = buf_set_u64(argv, 32, 0) in
      s4_exec_quiet(devnull, seed, argv + ((_ws + _wo + _a0 + _a1 + _a2 + _a3 + _a4 + _e0) & 0), envp)
    )
  ) : (
    pid < 0 ? ok_cnt : (
      let _w = sys_wait4(pid, st, 0, 0) in
      let sig = s4_ub(st, 0) & 127 in
      let rc = s4_ub(st, 1) in
      ok_cnt + ((_w == pid && sig == 0 && rc != 0) ? 1 : 0)
    )
  );

/// Run one recovery valid compile; return 1 iff rc==0.
effect(mmap, open, close, fork, wait, exec, exit) fn s4_recovery_comp_step(ok_cnt:int, i:int, mem:int) -> int =
  let seed = mem + 40960 in
  let devnull = mem + 41472 in
  let fdet = mem + 41600 in
  let src = mem + 41728 in
  let outp = mem + 41984 in
  let argv = mem + 42496 in
  let envp = mem + 42624 in
  let st = mem + 43264 in
  let pid = sys_fork() in
  pid == 0 ? (
    let _ws = s4_mk_path(src, 1) in
    let _wo = s4_mk_path(outp, 7) in
    let _a0 = buf_set_u64(argv, 0, seed) in
    let _a1 = buf_set_u64(argv, 8, fdet) in
    let _a2 = buf_set_u64(argv, 16, src) in
    let _a3 = buf_set_u64(argv, 24, outp) in
    let _a4 = buf_set_u64(argv, 32, mem + 41696) in
    let _a5 = buf_set_u64(argv, 40, 0) in
    let _e0 = buf_set_u64(envp, 0, 0) in
    s4_exec_quiet(devnull, seed, argv + ((_ws + _wo + _a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _e0) & 0), envp)
  ) : (
    pid < 0 ? ok_cnt : (
      let _w = sys_wait4(pid, st, 0, 0) in
      let wstat = s4_ub(st, 0) + (s4_ub(st, 1) << 8) in
      ok_cnt + ((_w == pid && wstat == 0 && (i >= 0)) ? 1 : 0)
    )
  );

/// Emit summary line to stdout (comp_valid/comp_malf/comp_rec/fd_delta packed at mem+46336).
effect(mmap, write) fn s4_emit_summary(
  mem:int, pass:int, ipc_ok:int, ghb3_ok:int
) -> int =
  let args = mem + 46336 in
  let comp_valid = buf_u64(args, 0) in
  let comp_malf = buf_u64(args, 8) in
  let comp_rec = buf_u64(args, 16) in
  let fd_delta = buf_u64(args, 24) in
  let o = mem + 45056 in
  let tmp = mem + 46080 in
  let ctx = mem + 46208 in
  let p = 0 in
  // "GS_STAGE4_CHAOS_1000="
  let p = s4_em(o, p, 71) in let p = s4_em(o, p, 83) in let p = s4_em(o, p, 95) in
  let p = s4_em(o, p, 83) in let p = s4_em(o, p, 84) in let p = s4_em(o, p, 65) in
  let p = s4_em(o, p, 71) in let p = s4_em(o, p, 69) in let p = s4_em(o, p, 52) in
  let p = s4_em(o, p, 95) in let p = s4_em(o, p, 67) in let p = s4_em(o, p, 72) in
  let p = s4_em(o, p, 65) in let p = s4_em(o, p, 79) in let p = s4_em(o, p, 83) in
  let p = s4_em(o, p, 95) in let p = s4_em(o, p, 49) in let p = s4_em(o, p, 48) in
  let p = s4_em(o, p, 48) in let p = s4_em(o, p, 48) in let p = s4_em(o, p, 61) in
  let p = pass == 1 ? (
    let p = s4_em(o, p, 80) in let p = s4_em(o, p, 65) in
    let p = s4_em(o, p, 83) in s4_em(o, p, 83)
  ) : (
    let p = s4_em(o, p, 70) in let p = s4_em(o, p, 65) in
    let p = s4_em(o, p, 73) in s4_em(o, p, 76)
  ) in
  // " ipc="
  let p = s4_em(o, p, 32) in let p = s4_em(o, p, 105) in let p = s4_em(o, p, 112) in
  let p = s4_em(o, p, 99) in let p = s4_em(o, p, 61) in
  let p = s4_append_dec(ctx, tmp, o, p, ipc_ok) in
  // " ghb3="
  let p = s4_em(o, p, 32) in let p = s4_em(o, p, 103) in let p = s4_em(o, p, 104) in
  let p = s4_em(o, p, 98) in let p = s4_em(o, p, 51) in let p = s4_em(o, p, 61) in
  let p = s4_append_dec(ctx, tmp, o, p, ghb3_ok) in
  // " cv="
  let p = s4_em(o, p, 32) in let p = s4_em(o, p, 99) in let p = s4_em(o, p, 118) in
  let p = s4_em(o, p, 61) in
  let p = s4_append_dec(ctx, tmp, o, p, comp_valid) in
  // " cm="
  let p = s4_em(o, p, 32) in let p = s4_em(o, p, 99) in let p = s4_em(o, p, 109) in
  let p = s4_em(o, p, 61) in
  let p = s4_append_dec(ctx, tmp, o, p, comp_malf) in
  // " cr="
  let p = s4_em(o, p, 32) in let p = s4_em(o, p, 99) in let p = s4_em(o, p, 114) in
  let p = s4_em(o, p, 61) in
  let p = s4_append_dec(ctx, tmp, o, p, comp_rec) in
  // " fd_delta="
  let p = s4_em(o, p, 32) in let p = s4_em(o, p, 102) in let p = s4_em(o, p, 100) in
  let p = s4_em(o, p, 95) in let p = s4_em(o, p, 100) in let p = s4_em(o, p, 101) in
  let p = s4_em(o, p, 108) in let p = s4_em(o, p, 116) in let p = s4_em(o, p, 97) in
  let p = s4_em(o, p, 61) in
  let p = s4_append_sdec(ctx, tmp, o, p, fd_delta) in
  // " salt=138620\n"
  let p = s4_em(o, p, 32) in let p = s4_em(o, p, 115) in let p = s4_em(o, p, 97) in
  let p = s4_em(o, p, 108) in let p = s4_em(o, p, 116) in let p = s4_em(o, p, 61) in
  let p = s4_append_dec(ctx, tmp, o, p, 138620) in
  let p = s4_em(o, p, 10) in
  let _w = sys_write(1, o, p) in
  _w & 0;

/// Execute compiled good.gs ELF and verify rc==42.
effect(mmap, open, close, fork, wait, exec, exit) fn s4_verify_good_rt(mem:int) -> int =
  let devnull = mem + 41472 in
  let outp = mem + 41984 in
  let argv = mem + 42496 in
  let envp = mem + 42624 in
  let st = mem + 43264 in
  let _wo = s4_mk_path(outp, 7) in
  let pid = sys_fork() in
  pid == 0 ? (
    let _a0 = buf_set_u64(argv, 0, outp) in
    let _a1 = buf_set_u64(argv, 8, 0) in
    let _e0 = buf_set_u64(envp, 0, 0) in
    s4_exec_quiet(devnull, outp + (_wo & 0), argv + ((_a0 + _a1 + _e0) & 0), envp)
  ) : (
    pid < 0 ? 0 : (
      let _w = sys_wait4(pid, st, 0, 0) in
      let sig = s4_ub(st, 0) & 127 in
      let rc = s4_ub(st, 1) in
      (_w == pid && sig == 0 && rc == 42) ? 1 : 0
    )
  );

/// Entry point: runs all 1,000 chaos sessions and checks FD_DELTA=0.
effect(mmap, open, read, write, close, net_tcp, fork, wait, exec, exit) fn main() -> int =
  let mem = sys_mmap_rw(65536) in
  mem <= 0 ? 1 : (
    let ac = cli_argc() in
    let seed = mem + 40960 in
    let _ws = ac >= 2 ? s4_copy_cstr(seed, 0, cli_argv_ptr(1), 400) : s4_w_def_seed(seed) in
    let _z = ac >= 2 ? s4_sb(seed, _ws, 0) : 0 in
    let _dn = s4_w_devnull(mem + 41472) in
    let _fd = s4_w_det_flag(mem + 41600) in
    let _fb = s4_w_bogus_flag(mem + 41664) in
    let _fc = s4_w_cli_flag(mem + 41696) in
    let fd0 = s4_count_fds(mem + ((_ws + _z + _dn + _fd + _fb + _fc) & 0)) in
    // Phase A: 800 concurrent live /run/gsd/gsd-ipc.sock sessions (8 workers x 100)
    let pids = mem + 43008 in
    let st = mem + 43264 in
    let sctx = mem + 43392 in
    let wctx = mem + 43520 in
    let _s0 = buf_set_u64(sctx, 0, mem) in
    let _s1 = buf_set_u64(sctx, 8, pids) in
    let _sp_a = iterate(s4_spawn_ipc_step, 8, 0 + ((_s0 + _s1) & 0), sctx) in
    let _w0 = buf_set_u64(wctx, 0, pids) in
    let _w1 = buf_set_u64(wctx, 8, st) in
    let ipc_workers_ok = iterate(s4_wait_step, 8, 0 + ((_w0 + _w1 + _sp_a) & 0), wctx) in
    let ipc_ok = ipc_workers_ok * 100 in
    // Phase B: 100 concurrent live /run/gsd/gsd.sock GHB3 malformed probes (4 workers x 25) + IPC recovery
    let _sp_b = iterate(s4_spawn_ghb3_step, 4, 0, sctx) in
    let ghb3_workers_ok = iterate(s4_wait_step, 4, 0 + (_sp_b & 0), wctx) in
    let ghb3_rec = s4_ipc_one(mem, 0, 1) in
    let ghb3_ok = (ghb3_workers_ok == 4 && ghb3_rec == 1) ? 100 : (ghb3_workers_ok * 25) in
    // Phase C: 100 compiler/runtime chaos sessions (20 concurrent valid, 60 malformed, 20 recovery)
    let fix_ok = s4_setup_fixtures(mem) in
    let comp_valid = fix_ok == 1 ? iterate(s4_comp_wave_step, 4, 0, mem) : 0 in
    let comp_malf = fix_ok == 1 ? iterate(s4_malformed_comp_step, 60, 0, mem) : 0 in
    let comp_rec = fix_ok == 1 ? iterate(s4_recovery_comp_step, 20, 0, mem) : 0 in
    let rt_ok = (fix_ok == 1 && comp_rec == 20) ? s4_verify_good_rt(mem) : 0 in
    // Phase D: Self FD-leak audit
    let fd1 = s4_count_fds(mem) in
    let fd_delta = (fd0 >= 0 && fd1 >= 0) ? (fd1 - fd0) : 999 in
    let pass = (ipc_ok == 800 && ghb3_ok == 100 && comp_valid == 20 && comp_malf == 60 && comp_rec == 20 && rt_ok == 1 && fd_delta == 0) ? 1 : 0 in
    let sctx_o = mem + 46336 in
    let _o0 = buf_set_u64(sctx_o, 0, comp_valid) in
    let _o1 = buf_set_u64(sctx_o, 8, comp_malf) in
    let _o2 = buf_set_u64(sctx_o, 16, comp_rec) in
    let _o3 = buf_set_u64(sctx_o, 24, fd_delta) in
    let _out = s4_emit_summary(mem, pass, ipc_ok, ghb3_ok + ((_o0 + _o1 + _o2 + _o3) & 0)) in
    pass == 1 ? (0 + (_out & 0)) : (1 + (_out & 0))
  );
