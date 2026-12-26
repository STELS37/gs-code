// tools/gs-swarm-daemon/gs_mcp_gmc_ci_gate.gs — Pure-GS zero-libc CI gate
// Unified entrypoint for:
//   slot50       (gsd-gmc-slot50-e2e: spawns gmc.elf mcp --gsd-port 1)
//   gsd1-persist (test-gs-mcp-gsd1-persist-e2e: spawns gs_mcp_stdio.elf)
// Optional arg2 overrides target ELF path (default: .gs-cache/cas/<bin>).
// Fails closed with rc=2 on missing/unknown mode, rc=1 on assertion failure.

effect(mmap)     fn fx_mmap(sz:int) -> int = sys_mmap_rw(sz);
effect(read)     fn fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
effect(write)    fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(close)    fn fx_close(fd:int) -> int = sys_close(fd);
effect(proc)     fn fx_pipe2(fds:int, fl:int) -> int = sys_pipe2(fds, fl);
effect(proc)     fn fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
effect(proc)     fn fx_fork() -> int = sys_fork();
effect(proc)     fn fx_execve(p:int, av:int, ev:int) -> int = sys_execve(p, av, ev);
effect(proc)     fn fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
effect(exit_group) fn fx_exit(c:int) -> int = sys_exit(c);

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
fn p1(b:int, o:int, c0:int) -> int = o + 1 + (buf_set_byte(b, o, c0) & 0);
fn p2(b:int, o:int, c0:int, c1:int) -> int = p1(b, p1(b, o, c0), c1);
fn p4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int = p2(b, p2(b, o, c0, c1), c2, c3);
fn p8(b:int, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  p4(b, p4(b, o, c0, c1, c2, c3), c4, c5, c6, c7);
fn pz(b:int, o:int) -> int = p1(b, o, 0) - 1;

fn u32_le(b:int, o:int) -> int =
  ub(b, o) | (ub(b, o + 1) << 8) | (ub(b, o + 2) << 16) | (ub(b, o + 3) << 24);

fn put64(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(b, o + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(b, o + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(b, o + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(b, o + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

fn get64(b:int, o:int) -> int =
  ub(b, o)
  | (ub(b, o + 1) << 8)
  | (ub(b, o + 2) << 16)
  | (ub(b, o + 3) << 24)
  | (ub(b, o + 4) << 32)
  | (ub(b, o + 5) << 40)
  | (ub(b, o + 6) << 48)
  | (ub(b, o + 7) << 56);

fn decode_wait_rc(ws:int) -> int =
  let sig = ws & 127 in
  sig != 0 ? (128 + sig) : ((ws >> 8) & 255);

fn mode_id(p:int) -> int =
  // "slot50"
  (ub(p, 0) == 115 && ub(p, 1) == 108 && ub(p, 2) == 111 && ub(p, 3) == 116 && ub(p, 4) == 53 && ub(p, 5) == 48 && ub(p, 6) == 0) ? 1 :
  // "gsd1-persist"
  (ub(p, 0) == 103 && ub(p, 1) == 115 && ub(p, 2) == 100 && ub(p, 3) == 49 && ub(p, 4) == 45 && ub(p, 5) == 112 && ub(p, 6) == 101 && ub(p, 7) == 114 && ub(p, 8) == 115 && ub(p, 9) == 105 && ub(p, 10) == 115 && ub(p, 11) == 116 && ub(p, 12) == 0) ? 2 : 0;

fn put_gmc_path(b:int) -> int =
  let o = 0 in
  let o = p8(b, o, 46, 103, 115, 45, 99, 97, 99, 104) in
  let o = p8(b, o, 101, 47, 99, 97, 115, 47, 103, 109) in
  let o = p1(b, o, 99) in
  let o = p1(b, o, 46) in
  let o = p1(b, o, 101) in
  let o = p1(b, o, 108) in
  let o = p1(b, o, 102) in
  pz(b, o);
fn put_mcp_path(b:int) -> int =
  let o = 0 in
  let o = p8(b, o, 46, 103, 115, 45, 99, 97, 99, 104) in
  let o = p8(b, o, 101, 47, 99, 97, 115, 47, 103, 115) in
  let o = p8(b, o, 95, 109, 99, 112, 95, 115, 116, 100) in
  let o = p1(b, o, 105) in
  let o = p1(b, o, 111) in
  let o = p1(b, o, 46) in
  let o = p1(b, o, 101) in
  let o = p1(b, o, 108) in
  let o = p1(b, o, 102) in
  pz(b, o);
fn put_arg_mcp(b:int) -> int =
  let o = 0 in
  let o = p1(b, o, 109) in
  let o = p1(b, o, 99) in
  let o = p1(b, o, 112) in
  pz(b, o);
fn put_arg_port_flag(b:int) -> int =
  let o = 0 in
  let o = p8(b, o, 45, 45, 103, 115, 100, 45, 112, 111) in
  let o = p1(b, o, 114) in
  let o = p1(b, o, 116) in
  pz(b, o);
fn put_arg_1(b:int) -> int =
  let o = 0 in
  let o = p1(b, o, 49) in
  pz(b, o);

fn put_req_slot50(b:int, o:int) -> int =
  let o = p8(b, o, 123, 34, 106, 115, 111, 110, 114, 112) in
  let o = p8(b, o, 99, 34, 58, 34, 50, 46, 48, 34) in
  let o = p8(b, o, 44, 34, 105, 100, 34, 58, 49, 44) in
  let o = p8(b, o, 34, 109, 101, 116, 104, 111, 100, 34) in
  let o = p8(b, o, 58, 34, 116, 111, 111, 108, 115, 47) in
  let o = p8(b, o, 99, 97, 108, 108, 34, 44, 34, 112) in
  let o = p8(b, o, 97, 114, 97, 109, 115, 34, 58, 123) in
  let o = p8(b, o, 34, 110, 97, 109, 101, 34, 58, 34) in
  let o = p8(b, o, 103, 115, 95, 101, 118, 97, 108, 34) in
  let o = p8(b, o, 44, 34, 97, 114, 103, 117, 109, 101) in
  let o = p8(b, o, 110, 116, 115, 34, 58, 123, 34, 112) in
  let o = p8(b, o, 97, 116, 104, 34, 58, 34, 115, 116) in
  let o = p8(b, o, 100, 47, 115, 119, 97, 114, 109, 95) in
  let o = p8(b, o, 101, 112, 111, 99, 104, 46, 103, 115) in
  let o = p8(b, o, 34, 44, 34, 115, 121, 109, 98, 111) in
  let o = p8(b, o, 108, 34, 58, 34, 115, 119, 97, 114) in
  let o = p8(b, o, 109, 95, 115, 104, 97, 114, 100, 95) in
  let o = p8(b, o, 105, 100, 34, 44, 34, 97, 114, 103) in
  let o = p8(b, o, 115, 34, 58, 34, 50, 54, 49, 34) in
  let o = p1(b, o, 125) in
  let o = p1(b, o, 125) in
  let o = p1(b, o, 125) in
  let o = p1(b, o, 10) in
  o;
fn put_req_fb(b:int, o:int) -> int =
  let o = p8(b, o, 123, 34, 106, 115, 111, 110, 114, 112) in
  let o = p8(b, o, 99, 34, 58, 34, 50, 46, 48, 34) in
  let o = p8(b, o, 44, 34, 105, 100, 34, 58, 49, 44) in
  let o = p8(b, o, 34, 109, 101, 116, 104, 111, 100, 34) in
  let o = p8(b, o, 58, 34, 116, 111, 111, 108, 115, 47) in
  let o = p8(b, o, 99, 97, 108, 108, 34, 44, 34, 112) in
  let o = p8(b, o, 97, 114, 97, 109, 115, 34, 58, 123) in
  let o = p8(b, o, 34, 110, 97, 109, 101, 34, 58, 34) in
  let o = p8(b, o, 99, 111, 110, 116, 101, 120, 116, 34) in
  let o = p8(b, o, 44, 34, 97, 114, 103, 117, 109, 101) in
  let o = p8(b, o, 110, 116, 115, 34, 58, 123, 34, 112) in
  let o = p8(b, o, 97, 121, 108, 111, 97, 100, 34, 58) in
  let o = p8(b, o, 34, 115, 116, 100, 47, 97, 114, 101) in
  let o = p8(b, o, 110, 97, 46, 103, 115, 34, 44, 34) in
  let o = p8(b, o, 103, 115, 100, 95, 112, 111, 114, 116) in
  let o = p8(b, o, 34, 58, 49, 57, 52, 57, 57, 125) in
  let o = p8(b, o, 125, 125, 10, 123, 34, 106, 115, 111) in
  let o = p8(b, o, 110, 114, 112, 99, 34, 58, 34, 50) in
  let o = p8(b, o, 46, 48, 34, 44, 34, 105, 100, 34) in
  let o = p8(b, o, 58, 50, 44, 34, 109, 101, 116, 104) in
  let o = p8(b, o, 111, 100, 34, 58, 34, 116, 111, 111) in
  let o = p8(b, o, 108, 115, 47, 99, 97, 108, 108, 34) in
  let o = p8(b, o, 44, 34, 112, 97, 114, 97, 109, 115) in
  let o = p8(b, o, 34, 58, 123, 34, 110, 97, 109, 101) in
  let o = p8(b, o, 34, 58, 34, 63, 104, 111, 108, 101) in
  let o = p8(b, o, 34, 44, 34, 97, 114, 103, 117, 109) in
  let o = p8(b, o, 101, 110, 116, 115, 34, 58, 123, 34) in
  let o = p8(b, o, 112, 97, 121, 108, 111, 97, 100, 34) in
  let o = p8(b, o, 58, 34, 115, 116, 100, 47, 97, 114) in
  let o = p8(b, o, 101, 110, 97, 46, 103, 115, 34, 44) in
  let o = p8(b, o, 34, 103, 115, 100, 95, 112, 111, 114) in
  let o = p8(b, o, 116, 34, 58, 49, 57, 52, 57, 57) in
  let o = p8(b, o, 125, 125, 125, 10, 123, 34, 106, 115) in
  let o = p8(b, o, 111, 110, 114, 112, 99, 34, 58, 34) in
  let o = p8(b, o, 50, 46, 48, 34, 44, 34, 105, 100) in
  let o = p8(b, o, 34, 58, 51, 44, 34, 109, 101, 116) in
  let o = p8(b, o, 104, 111, 100, 34, 58, 34, 116, 111) in
  let o = p8(b, o, 111, 108, 115, 47, 99, 97, 108, 108) in
  let o = p8(b, o, 34, 44, 34, 112, 97, 114, 97, 109) in
  let o = p8(b, o, 115, 34, 58, 123, 34, 110, 97, 109) in
  let o = p8(b, o, 101, 34, 58, 34, 101, 118, 97, 108) in
  let o = p8(b, o, 34, 44, 34, 97, 114, 103, 117, 109) in
  let o = p8(b, o, 101, 110, 116, 115, 34, 58, 123, 34) in
  let o = p8(b, o, 112, 97, 121, 108, 111, 97, 100, 34) in
  let o = p8(b, o, 58, 34, 115, 116, 100, 47, 97, 114) in
  let o = p8(b, o, 101, 110, 97, 46, 103, 115, 34, 44) in
  let o = p8(b, o, 34, 103, 115, 100, 95, 112, 111, 114) in
  let o = p8(b, o, 116, 34, 58, 49, 57, 52, 57, 57) in
  let o = p1(b, o, 125) in
  let o = p1(b, o, 125) in
  let o = p1(b, o, 125) in
  let o = p1(b, o, 10) in
  o;
fn put_req_neg1(b:int, o:int) -> int =
  let o = p8(b, o, 123, 34, 106, 115, 111, 110, 114, 112) in
  let o = p8(b, o, 99, 34, 58, 34, 50, 46, 48, 34) in
  let o = p8(b, o, 44, 34, 105, 100, 34, 58, 52, 44) in
  let o = p8(b, o, 34, 109, 101, 116, 104, 111, 100, 34) in
  let o = p8(b, o, 58, 34, 116, 111, 111, 108, 115, 47) in
  let o = p8(b, o, 99, 97, 108, 108, 34, 44, 34, 112) in
  let o = p8(b, o, 97, 114, 97, 109, 115, 34, 58, 123) in
  let o = p8(b, o, 34, 110, 97, 109, 101, 34, 58, 34) in
  let o = p8(b, o, 99, 111, 110, 116, 101, 120, 116, 34) in
  let o = p8(b, o, 44, 34, 97, 114, 103, 117, 109, 101) in
  let o = p8(b, o, 110, 116, 115, 34, 58, 123, 34, 102) in
  let o = p8(b, o, 114, 97, 109, 101, 34, 58, 34, 66) in
  let o = p8(b, o, 65, 68, 49, 120, 120, 120, 120, 34) in
  let o = p1(b, o, 125) in
  let o = p1(b, o, 125) in
  let o = p1(b, o, 125) in
  let o = p1(b, o, 10) in
  o;
fn put_req_neg2(b:int, o:int) -> int =
  let o = p8(b, o, 123, 34, 106, 115, 111, 110, 114, 112) in
  let o = p8(b, o, 99, 34, 58, 34, 50, 46, 48, 34) in
  let o = p8(b, o, 44, 34, 105, 100, 34, 58, 53, 44) in
  let o = p8(b, o, 34, 109, 101, 116, 104, 111, 100, 34) in
  let o = p8(b, o, 58, 34, 116, 111, 111, 108, 115, 47) in
  let o = p8(b, o, 99, 97, 108, 108, 34, 44, 34, 112) in
  let o = p8(b, o, 97, 114, 97, 109, 115, 34, 58, 123) in
  let o = p8(b, o, 34, 110, 97, 109, 101, 34, 58, 34) in
  let o = p8(b, o, 101, 118, 97, 108, 34, 44, 34, 97) in
  let o = p8(b, o, 114, 103, 117, 109, 101, 110, 116, 115) in
  let o = p8(b, o, 34, 58, 123, 34, 103, 115, 100, 95) in
  let o = p8(b, o, 112, 111, 114, 116, 34, 58, 55, 48) in
  let o = p1(b, o, 48) in
  let o = p1(b, o, 48) in
  let o = p1(b, o, 48) in
  let o = p1(b, o, 125) in
  let o = p1(b, o, 125) in
  let o = p1(b, o, 125) in
  let o = p1(b, o, 10) in
  o;

fn put_pat_exit5(b:int) -> int =
  let o = 0 in
  let o = p8(b, o, 34, 101, 120, 105, 116, 95, 99, 111) in
  let o = p1(b, o, 100) in
  let o = p1(b, o, 101) in
  let o = p1(b, o, 34) in
  let o = p1(b, o, 58) in
  let o = p1(b, o, 53) in
  pz(b, o);
fn put_pat_direct(b:int) -> int =
  let o = 0 in
  let o = p1(b, o, 100) in
  let o = p1(b, o, 105) in
  let o = p1(b, o, 114) in
  let o = p1(b, o, 101) in
  let o = p1(b, o, 99) in
  let o = p1(b, o, 116) in
  pz(b, o);
fn put_pat_error(b:int) -> int =
  let o = 0 in
  let o = p1(b, o, 34) in
  let o = p1(b, o, 101) in
  let o = p1(b, o, 114) in
  let o = p1(b, o, 114) in
  let o = p1(b, o, 111) in
  let o = p1(b, o, 114) in
  let o = p1(b, o, 34) in
  pz(b, o);
fn put_pat_malformed(b:int) -> int =
  let o = 0 in
  let o = p8(b, o, 77, 97, 108, 102, 111, 114, 109, 101) in
  let o = p8(b, o, 100, 32, 71, 83, 68, 49, 32, 102) in
  let o = p1(b, o, 114) in
  let o = p1(b, o, 97) in
  let o = p1(b, o, 109) in
  let o = p1(b, o, 101) in
  pz(b, o);

fn put_msg_slot50_ok(b:int, o:int) -> int =
  let o = p8(b, o, 71, 83, 68, 95, 71, 77, 67, 95) in
  let o = p8(b, o, 83, 76, 79, 84, 53, 48, 95, 69) in
  let o = p8(b, o, 50, 69, 61, 80, 65, 83, 83, 10) in
  o;
fn put_msg_gsd1_ok(b:int, o:int) -> int =
  let o = p8(b, o, 71, 83, 95, 77, 67, 80, 95, 71) in
  let o = p8(b, o, 83, 68, 49, 95, 80, 69, 82, 83) in
  let o = p8(b, o, 73, 83, 84, 95, 69, 50, 69, 61) in
  let o = p1(b, o, 80) in
  let o = p1(b, o, 65) in
  let o = p1(b, o, 83) in
  let o = p1(b, o, 83) in
  let o = p1(b, o, 10) in
  o;

// Substring match helpers (loop-free via iterate)
fn match_step(acc:int, i:int, ctx:int) -> int =
  acc == 0 ? 0 :
  let hay = get64(ctx, 0) in
  let pos = get64(ctx, 8) in
  let ndl = get64(ctx, 16) in
  ub(hay, pos + i) == ub(ndl, i) ? 1 : 0;

fn count_step(cnt:int, i:int, ctx:int) -> int =
  let hlen = get64(ctx, 24) in
  let nlen = get64(ctx, 32) in
  i + nlen > hlen ? cnt :
  let _p = put64(ctx, 8, i) in
  let ok = iterate(match_step, nlen, 1, ctx + _p) in
  cnt + (ok == 1 ? 1 : 0);

fn count_sub(hay:int, hlen:int, ndl:int, nlen:int, ctx:int) -> int =
  let _0 = put64(ctx, 0, hay) in
  let _1 = put64(ctx, 8, 0) in
  let _2 = put64(ctx, 16, ndl) in
  let _3 = put64(ctx, 24, hlen) in
  let _4 = put64(ctx, 32, nlen) in
  let _d = (_0 + _1 + _2 + _3 + _4) & 0 in
  hlen < nlen ? 0 : iterate(count_step, hlen - nlen + 1, 0, ctx + _d);

fn nul_step(acc:int, i:int, hay:int) -> int =
  acc + (ub(hay, i) == 0 ? 1 : 0);

fn count_nuls(hay:int, hlen:int) -> int =
  iterate(nul_step, hlen, 0, hay);

effect(write,mmap)
fn wr_all_step(acc:int, i:int, ctx:int) -> int =
  let off = get64(ctx, 16) in
  let tot = get64(ctx, 24) in
  off >= tot ? acc :
  let fd = get64(ctx, 0) in
  let buf = get64(ctx, 8) in
  let n = fx_write(fd, buf + off, tot - off) in
  n <= 0 ? (0 - 1) :
  let _u = put64(ctx, 16, off + n) in
  acc + n + _u;

effect(write,mmap)
fn wr_all(fd:int, buf:int, tot:int, ctx:int) -> int =
  let _0 = put64(ctx, 0, fd) in
  let _1 = put64(ctx, 8, buf) in
  let _2 = put64(ctx, 16, 0) in
  let _3 = put64(ctx, 24, tot) in
  let _w = iterate(wr_all_step, 32, 0, ctx + ((_0 + _1 + _2 + _3) & 0)) in
  get64(ctx, 16 + (_w & 0)) == tot ? 0 : (0 - 1);

effect(read,mmap)
fn rd_all_step(acc:int, i:int, ctx:int) -> int =
  let off = get64(ctx, 16) in
  let cap = get64(ctx, 24) in
  let done = get64(ctx, 32) in
  (done != 0 || off >= cap) ? acc :
  let fd = get64(ctx, 0) in
  let buf = get64(ctx, 8) in
  let n = fx_read(fd, buf + off, cap - off) in
  n <= 0 ?
    let _f = put64(ctx, 32, 1) in
    acc + _f
  :
    let _u = put64(ctx, 16, off + n) in
    acc + n + _u;

effect(read,mmap)
fn rd_all(fd:int, buf:int, cap:int, ctx:int) -> int =
  let _0 = put64(ctx, 0, fd) in
  let _1 = put64(ctx, 8, buf) in
  let _2 = put64(ctx, 16, 0) in
  let _3 = put64(ctx, 24, cap) in
  let _4 = put64(ctx, 32, 0) in
  let _r = iterate(rd_all_step, 256, 0, ctx + ((_0 + _1 + _2 + _3 + _4) & 0)) in
  get64(ctx, 16 + (_r & 0));

// Run child with argv, feed req[0..rlen], capture stdout into out[0..cap].
// Returns stdout len >= 0 if child exit code == 0, else negative error.
effect(openat,read,write,close,pipe2,dup2,fork,execve,wait4,mmap,exit_group,mkdirat,time,socket,bind,connect,fsync,net_tcp,net_udp)
fn run_child(target:int, argv:int, envp:int, req:int, rlen:int, out:int, cap:int, mem:int) -> int =
  let pin = mem + 2048 in
  let pout = mem + 2064 in
  let wst = mem + 2080 in
  let ctx = mem + 2112 in
  let _p1 = fx_pipe2(pin, 0) in
  let _p2 = fx_pipe2(pout, 0) in
  let _d = (_p1 + _p2) & 0 in
  let in_r = u32_le(pin, 0 + _d) in
  let in_w = u32_le(pin, 4 + _d) in
  let out_r = u32_le(pout, 0 + _d) in
  let out_w = u32_le(pout, 4 + _d) in
  let pid = fx_fork() in
  pid < 0 ? (0 - 10) :
  pid == 0 ?
    let _c1 = fx_close(in_w) in
    let _c2 = fx_close(out_r) in
    let _d0 = fx_dup2(in_r, 0 + (_c1 & 0)) in
    let _d1 = fx_dup2(out_w, 1 + (_c2 & 0)) in
    let _c3 = fx_close(in_r + (_d0 & 0)) in
    let _c4 = fx_close(out_w + (_d1 & 0)) in
    let _ex = fx_execve(target, argv, envp) in
    fx_exit(127 + ((_ex + _c3 + _c4) & 0))
  :
    let _c1 = fx_close(in_r) in
    let _c2 = fx_close(out_w) in
    let _w = wr_all(in_w + ((_c1 + _c2) & 0), req, rlen, ctx) in
    let _c3 = fx_close(in_w + (_w & 0)) in
    let olen = rd_all(out_r + (_c3 & 0), out, cap, ctx) in
    let _c4 = fx_close(out_r + (olen & 0)) in
    let _ws = put64(wst, 0, 0) in
    let _wp = fx_wait4(pid, wst + ((_c4 + _ws) & 0)) in
    let rc = decode_wait_rc(u32_le(wst, 0 + (_wp & 0))) in
    (_w != 0 || rc != 0) ? (0 - 1 - rc) : olen;

effect(openat,read,write,close,pipe2,dup2,fork,execve,wait4,mmap,exit_group,mkdirat,time,socket,bind,connect,fsync,net_tcp,net_udp)
fn run_slot50(mem:int, target:int) -> int =
  let argv = mem + 1024 in
  let envp = mem + 1088 in
  let a1 = mem + 1152 in
  let a2 = mem + 1184 in
  let a3 = mem + 1216 in
  let req = mem + 4096 in
  let out = mem + 8192 in
  let pat = mem + 73728 in
  let ctx = mem + 74000 in
  let msg = mem + 74200 in
  let _1 = put_arg_mcp(a1) in
  let _2 = put_arg_port_flag(a2) in
  let _3 = put_arg_1(a3) in
  let _v0 = put64(argv, 0, target) in
  let _v1 = put64(argv, 8, a1 + (_1 & 0)) in
  let _v2 = put64(argv, 16, a2 + (_2 & 0)) in
  let _v3 = put64(argv, 24, a3 + (_3 & 0)) in
  let _v4 = put64(argv, 32, 0) in
  let _e0 = put64(envp, 0, 0) in
  let rlen = put_req_slot50(req, 0) in
  let plen = put_pat_exit5(pat) in
  let _d = (_v0 + _v1 + _v2 + _v3 + _v4 + _e0) & 0 in
  let olen = run_child(target, argv + _d, envp, req, rlen, out, 65536, mem) in
  olen <= 0 ? fx_exit(1) :
  let nuls = count_nuls(out, olen) in
  let hits = count_sub(out, olen, pat, plen, ctx) in
  (nuls == 0 && hits >= 1) ?
    let mlen = put_msg_slot50_ok(msg, 0) in
    let _wr = fx_write(1, msg, mlen) in
    fx_exit(0 + (_wr & 0))
  : fx_exit(1);

effect(openat,read,write,close,pipe2,dup2,fork,execve,wait4,mmap,exit_group,mkdirat,time,socket,bind,connect,fsync,net_tcp,net_udp)
fn run_gsd1_persist(mem:int, target:int) -> int =
  let argv = mem + 1024 in
  let envp = mem + 1088 in
  let req = mem + 4096 in
  let out = mem + 8192 in
  let pat1 = mem + 73728 in
  let pat2 = mem + 73792 in
  let pat3 = mem + 73856 in
  let ctx = mem + 74000 in
  let msg = mem + 74200 in
  let _v0 = put64(argv, 0, target) in
  let _v1 = put64(argv, 8, 0) in
  let _e0 = put64(envp, 0, 0) in
  let _d = (_v0 + _v1 + _e0) & 0 in
  // Case 1: 3x direct fallback
  let r1 = put_req_fb(req, 0) in
  let p1l = put_pat_direct(pat1) in
  let o1 = run_child(target, argv + _d, envp, req, r1, out, 65536, mem) in
  let ok1 = (o1 > 0 && count_nuls(out, o1) == 0 && count_sub(out, o1, pat1, p1l, ctx) == 3) ? 1 : 0 in
  ok1 == 0 ? fx_exit(1) :
  // Case 2: BAD1xxxx -> error + Malformed GSD1 frame
  let r2 = put_req_neg1(req, 0) in
  let p2l = put_pat_error(pat2) in
  let p3l = put_pat_malformed(pat3) in
  let o2 = run_child(target, argv + _d, envp, req, r2, out, 65536, mem) in
  let ok2 = (o2 > 0 && count_nuls(out, o2) == 0 && count_sub(out, o2, pat2, p2l, ctx) >= 1 && count_sub(out, o2, pat3, p3l, ctx) >= 1) ? 1 : 0 in
  ok2 == 0 ? fx_exit(1) :
  // Case 3: gsd_port 70000 -> error
  let r3 = put_req_neg2(req, 0) in
  let o3 = run_child(target, argv + _d, envp, req, r3, out, 65536, mem) in
  let ok3 = (o3 > 0 && count_nuls(out, o3) == 0 && count_sub(out, o3, pat2, p2l, ctx) >= 1) ? 1 : 0 in
  ok3 == 1 ?
    let mlen = put_msg_gsd1_ok(msg, 0) in
    let _wr = fx_write(1, msg, mlen) in
    fx_exit(0 + (_wr & 0))
  : fx_exit(1);

effect(openat,read,write,close,pipe2,dup2,fork,execve,wait4,mmap,exit_group,mkdirat,time,socket,bind,connect,fsync,net_tcp,net_udp)
fn dispatch_s(ac:int, mem:int) -> int =
  let _t = put_gmc_path(mem) in
  let target = ac == 3 ? cli_argv_ptr(2) : (mem + (_t & 0)) in
  run_slot50(mem, target);

effect(openat,read,write,close,pipe2,dup2,fork,execve,wait4,mmap,exit_group,mkdirat,time,socket,bind,connect,fsync,net_tcp,net_udp)
fn dispatch_g(ac:int, mem:int) -> int =
  let _t = put_mcp_path(mem) in
  let target = ac == 3 ? cli_argv_ptr(2) : (mem + (_t & 0)) in
  run_gsd1_persist(mem, target);

effect(openat,read,write,close,pipe2,dup2,fork,execve,wait4,mmap,exit_group,mkdirat,time,socket,bind,connect,fsync,net_tcp,net_udp)
fn main() -> int =
  let ac = cli_argc() in
  (ac < 2 || ac > 3) ? fx_exit(2) :
  let m = mode_id(cli_argv_ptr(1)) in
  m == 0 ? fx_exit(2) :
  let mem = fx_mmap(131072) in
  m == 1 ? dispatch_s(ac, mem) : dispatch_g(ac, mem);
