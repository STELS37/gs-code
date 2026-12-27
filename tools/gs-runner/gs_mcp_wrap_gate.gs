// Pure-GS zero-libc test-gs-mcp-wrapper-ghb3-e2e gate.
// Spawns /usr/local/libexec/gs/gs.elf dispatch --root . mcp directly (no shell):
//   1. initialize (id:1), ping (id:2), gsd_status (gsd_sock), 0 NUL bytes
//   2. poisoned GS_MCP_BIN env -> still returns gsd_sock with 0 NUL bytes
//      (native gs.elf serves MCP directly without materializing $GS_CAS_DIR copy).


/// Stores a byte value at offset inside the MCP wrap gate buffer.
effect(mmap) fn w28_mcpwg_bsb_p8(b:int, o:int, v:int) -> int =
  (buf_set_byte(b,o,v&255)+buf_set_byte(b,o+1,(v>>8)&255)+buf_set_byte(b,o+2,(v>>16)&255)+buf_set_byte(b,o+3,(v>>24)&255)+buf_set_byte(b,o+4,(v>>32)&255)+buf_set_byte(b,o+5,(v>>40)&255)+buf_set_byte(b,o+6,(v>>48)&255)+buf_set_byte(b,o+7,(v>>56)&255)) & 0;

/// Reads an unsigned byte from raw memory at offset.
fn w28_mcpwg_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
/// Reads a byte from the wrap gate scratch buffer.
fn w23_gs_mcp_wrap_gate_1f58ce_sget(st:int, slot:int) -> int =
  let o = slot * 8 in
  w28_mcpwg_ub(st, o) | (w28_mcpwg_ub(st, o+1) << 8) | (w28_mcpwg_ub(st, o+2) << 16) | (w28_mcpwg_ub(st, o+3) << 24) |
  (w28_mcpwg_ub(st, o+4) << 32) | (w28_mcpwg_ub(st, o+5) << 40) | (w28_mcpwg_ub(st, o+6) << 48) | (w28_mcpwg_ub(st, o+7) << 56);
/// Writes a byte to the wrap gate scratch buffer.
fn w23_gs_mcp_wrap_gate_1f58ce_sset(st:int, slot:int, v:int) -> int =
  let o = slot * 8 in
  let u0 = buf_set_byte(st, o, v & 255) + buf_set_byte(st, o+1, (v >> 8) & 255) +
           buf_set_byte(st, o+2, (v >> 16) & 255) + buf_set_byte(st, o+3, (v >> 24) & 255) in
  let u1 = buf_set_byte(st, o+4, (v >> 32) & 255) + buf_set_byte(st, o+5, (v >> 40) & 255) +
           buf_set_byte(st, o+6, (v >> 48) & 255) + buf_set_byte(st, o+7, (v >> 56) & 255) in
  st + ((u0 + u1) & 0);

/// Writes the gs.elf binary path literal into the buffer.
effect(mmap) fn lit_gs_elf(b:int, o:int) -> int =
  ((w28_mcpwg_bsb_p8(b,o+0,7165064483209180463)+w28_mcpwg_bsb_p8(b,o+8,8675448462125263969)+w28_mcpwg_bsb_p8(b,o+16,8315667409661813605)+buf_set_byte(b,o+24,46)+buf_set_byte(b,o+25,101)+buf_set_byte(b,o+26,108)+buf_set_byte(b,o+27,102)+buf_set_byte(b,o+28,0)) & 0) + 28;
/// Writes the dispatch subcommand literal into the buffer.
effect(mmap) fn lit_dispatch(b:int, o:int) -> int = ((w28_mcpwg_bsb_p8(b,o+0,7521983764486121828)+buf_set_byte(b,o+8,0)) & 0) + 8;
/// Writes the --root flag literal into the buffer.
effect(mmap) fn lit_root_flag(b:int, o:int) -> int =
  ((buf_set_byte(b,o+0,45)+buf_set_byte(b,o+1,45)+buf_set_byte(b,o+2,114)+buf_set_byte(b,o+3,111)+buf_set_byte(b,o+4,111)+buf_set_byte(b,o+5,116)+buf_set_byte(b,o+6,0)) & 0) + 6;
/// Writes the '.' current directory literal into the buffer.
effect(mmap) fn lit_dot(b:int, o:int) -> int = ((buf_set_byte(b,o+0,46)+buf_set_byte(b,o+1,0)) & 0) + 1;
/// Writes the mcp subcommand literal into the buffer.
effect(mmap) fn lit_mcp(b:int, o:int) -> int = ((buf_set_byte(b,o+0,109)+buf_set_byte(b,o+1,99)+buf_set_byte(b,o+2,112)+buf_set_byte(b,o+3,0)) & 0) + 3;
/// Writes the invalid-environment diagnostic literal into the buffer.
effect(mmap) fn lit_bad_env(b:int, o:int) -> int =
  ((w28_mcpwg_bsb_p8(b,o+0,4782629579281879879)+w28_mcpwg_bsb_p8(b,o+8,3418352462950387273)+w28_mcpwg_bsb_p8(b,o+16,7308901765107377966)+w28_mcpwg_bsb_p8(b,o+24,6878243912926062968)+w28_mcpwg_bsb_p8(b,o+32,7881139297878372208)+buf_set_byte(b,o+40,99)+buf_set_byte(b,o+41,112)+buf_set_byte(b,o+42,46)+buf_set_byte(b,o+43,101)+buf_set_byte(b,o+44,108)+buf_set_byte(b,o+45,102)+buf_set_byte(b,o+46,0)) & 0) + 46;
/// Writes the first MCP JSON-RPC request fixture into the buffer.
effect(mmap) fn lit_req1(b:int, o:int) -> int =
  ((w28_mcpwg_bsb_p8(b,o+0,8102660104549704315)+w28_mcpwg_bsb_p8(b,o+8,2463519789029139043)+w28_mcpwg_bsb_p8(b,o+16,3184390330915562028)+w28_mcpwg_bsb_p8(b,o+24,2478228189380701474)+w28_mcpwg_bsb_p8(b,o+32,7019269490406400570)+w28_mcpwg_bsb_p8(b,o+40,8080069207699122540)+w28_mcpwg_bsb_p8(b,o+48,8879447494466040417)+w28_mcpwg_bsb_p8(b,o+56,8030879256857443709)+w28_mcpwg_bsb_p8(b,o+64,3612513770476171886)+w28_mcpwg_bsb_p8(b,o+72,2478221290450858030)+w28_mcpwg_bsb_p8(b,o+80,7526752396642103866)+w28_mcpwg_bsb_p8(b,o+88,7956013509033223279)+w28_mcpwg_bsb_p8(b,o+96,7021781903261573735)+w28_mcpwg_bsb_p8(b,o+104,755898280677897069)+w28_mcpwg_bsb_p8(b,o+112,8102660104549704315)+w28_mcpwg_bsb_p8(b,o+120,2463519789029139043)+w28_mcpwg_bsb_p8(b,o+128,3184953280868983340)+w28_mcpwg_bsb_p8(b,o+136,2478228189380701474)+w28_mcpwg_bsb_p8(b,o+144,3419195767971390010)+w28_mcpwg_bsb_p8(b,o+152,8080069207815643491)+w28_mcpwg_bsb_p8(b,o+160,8879447494466040417)+w28_mcpwg_bsb_p8(b,o+168,2466321564960910882)+w28_mcpwg_bsb_p8(b,o+176,8386112020011053927)+w28_mcpwg_bsb_p8(b,o+184,7454127132648829813)+w28_mcpwg_bsb_p8(b,o+192,4189037547313524085)+buf_set_byte(b,o+200,123)+buf_set_byte(b,o+201,125)+buf_set_byte(b,o+202,125)+buf_set_byte(b,o+203,125)+buf_set_byte(b,o+204,10)) & 0) + 205;
/// Writes the second MCP JSON-RPC request fixture into the buffer.
effect(mmap) fn lit_req2(b:int, o:int) -> int =
  ((w28_mcpwg_bsb_p8(b,o+0,8102660104549704315)+w28_mcpwg_bsb_p8(b,o+8,2463519789029139043)+w28_mcpwg_bsb_p8(b,o+16,3186642130729247276)+w28_mcpwg_bsb_p8(b,o+24,2478228189380701474)+w28_mcpwg_bsb_p8(b,o+32,3419195767971390010)+w28_mcpwg_bsb_p8(b,o+40,8080069207815643491)+w28_mcpwg_bsb_p8(b,o+48,8879447494466040417)+w28_mcpwg_bsb_p8(b,o+56,2466321564960910882)+w28_mcpwg_bsb_p8(b,o+64,8386112020011053927)+w28_mcpwg_bsb_p8(b,o+72,7454127132648829813)+w28_mcpwg_bsb_p8(b,o+80,4189037547313524085)+buf_set_byte(b,o+88,123)+buf_set_byte(b,o+89,125)+buf_set_byte(b,o+90,125)+buf_set_byte(b,o+91,125)+buf_set_byte(b,o+92,10)) & 0) + 93;
/// Writes the expected ID-1 response substring into the buffer.
effect(mmap) fn lit_id1(b:int, o:int) -> int =
  ((buf_set_byte(b,o+0,34)+buf_set_byte(b,o+1,105)+buf_set_byte(b,o+2,100)+buf_set_byte(b,o+3,34)+buf_set_byte(b,o+4,58)+buf_set_byte(b,o+5,49)) & 0) + 6;
/// Writes the expected ID-2 response substring into the buffer.
effect(mmap) fn lit_id2(b:int, o:int) -> int =
  ((buf_set_byte(b,o+0,34)+buf_set_byte(b,o+1,105)+buf_set_byte(b,o+2,100)+buf_set_byte(b,o+3,34)+buf_set_byte(b,o+4,58)+buf_set_byte(b,o+5,50)) & 0) + 6;
/// Writes the socket path literal into the buffer.
effect(mmap) fn lit_sock(b:int, o:int) -> int = ((w28_mcpwg_bsb_p8(b,o+0,7738151126064984935)) & 0) + 8;
/// Writes the PASS status banner literal into the buffer.
effect(mmap) fn w28_mcpwg_lit_pass(b:int, o:int) -> int =
  ((w28_mcpwg_bsb_p8(b,o+0,5782993931735155533)+w28_mcpwg_bsb_p8(b,o+8,4706328978577770335)+buf_set_byte(b,o+16,83)+buf_set_byte(b,o+17,83)+buf_set_byte(b,o+18,32)+buf_set_byte(b,o+19,53)+buf_set_byte(b,o+20,47)+buf_set_byte(b,o+21,53)+buf_set_byte(b,o+22,10)) & 0) + 23;
/// Writes the FAIL status prefix literal into the buffer.
effect(mmap) fn lit_fail_pre(b:int, o:int) -> int =
  ((w28_mcpwg_bsb_p8(b,o+0,5782993931735155533)+w28_mcpwg_bsb_p8(b,o+8,4703514228810663775)+buf_set_byte(b,o+16,73)+buf_set_byte(b,o+17,76)+buf_set_byte(b,o+18,32)+buf_set_byte(b,o+19,109)+buf_set_byte(b,o+20,61)) & 0) + 21;

/// Compares one byte position against a target substring.
fn w23_gs_mcp_wrap_gate_1f58ce_match_at_step(ok:int, i:int, hay:int, off:int, needle:int, nlen:int) -> int = (ok == 0 || i >= nlen) ? ok : (w28_mcpwg_ub(hay, off + i) == w28_mcpwg_ub(needle, i) ? 1 : 0);

/// Returns 1 if memory slice matches a target literal at offset.
fn w23_gs_mcp_wrap_gate_1f58ce_match_at(hay:int, off:int, needle:int, nlen:int) -> int = iterate(w23_gs_mcp_wrap_gate_1f58ce_match_at_step, 32, 1, hay, off, needle, nlen);

/// Advances the substring search cursor by one offset.
fn w28_mcpwg_find_sub_step(found:int, pos:int, hay:int, hlen:int, needle:int, nlen:int) -> int = (found == 1 || pos + nlen > hlen) ? found : w23_gs_mcp_wrap_gate_1f58ce_match_at(hay, pos, needle, nlen);

/// Locates the first occurrence of a substring in the buffer.
fn w23_gs_mcp_wrap_gate_1f58ce_find_sub(hay:int, hlen:int, needle:int, nlen:int) -> int = iterate(w28_mcpwg_find_sub_step, 2048, 0, hay, hlen, needle, nlen);

/// Increments the NUL-byte counter by one step.
fn count_nul_step(acc:int, i:int, buf:int, n:int) -> int = i >= n ? acc : (w28_mcpwg_ub(buf, i) == 0 ? acc + 1 : acc);

/// Counts NUL bytes in a buffer slice.
fn count_nul(buf:int, n:int) -> int = iterate(count_nul_step, 2048, 0, buf, n);

/// Reads and discards one chunk from an open pipe descriptor.
effect(fs_ro, fs_rw, proc, mmap) fn drain_fd_step(pos:int, i:int, fd:int, out:int, cap:int) -> int =
  pos >= cap ? pos :
  let n = sys_read(fd, out + pos, cap - pos) in
  n <= 0 ? pos : (pos + n);

/// Drains remaining bytes from a file descriptor until EOF.
effect(fs_ro, fs_rw, proc, mmap) fn drain_fd(fd:int, out:int, cap:int) -> int = iterate(drain_fd_step, 32, 0, fd, out, cap);

/// Runs the wrapped MCP stdio protocol verification sequence.
effect(fs_ro, fs_rw, proc, mmap) fn run_mcp(b:int, req:int, rlen:int, out:int, cap:int, envp:int) -> int =
  let p_in = b + 256 in
  let p_out = b + 320 in
  let _r1 = sys_pipe2(p_in, 0) in
  let _r2 = sys_pipe2(p_out, 0) in
  (_r1 < 0 || _r2 < 0) ? (0 - 1) :
  let in_r = w28_mcpwg_ub(p_in, 0) | (w28_mcpwg_ub(p_in, 1) << 8) | (w28_mcpwg_ub(p_in, 2) << 16) | (w28_mcpwg_ub(p_in, 3) << 24) in
  let in_w = w28_mcpwg_ub(p_in, 4) | (w28_mcpwg_ub(p_in, 5) << 8) | (w28_mcpwg_ub(p_in, 6) << 16) | (w28_mcpwg_ub(p_in, 7) << 24) in
  let out_r = w28_mcpwg_ub(p_out, 0) | (w28_mcpwg_ub(p_out, 1) << 8) | (w28_mcpwg_ub(p_out, 2) << 16) | (w28_mcpwg_ub(p_out, 3) << 24) in
  let out_w = w28_mcpwg_ub(p_out, 4) | (w28_mcpwg_ub(p_out, 5) << 8) | (w28_mcpwg_ub(p_out, 6) << 16) | (w28_mcpwg_ub(p_out, 7) << 24) in
  let pid = sys_fork() in
  pid < 0 ? (0 - 2) :
  pid == 0 ? (
    let _d0 = sys_dup2(in_r, 0) in
    let _d1 = sys_dup2(out_w, 1) in
    let _c1 = sys_close(in_r) + sys_close(in_w) + sys_close(out_r) + sys_close(out_w) in
    let _ex = sys_execve(b + 1024, b + 4096, envp) in
    sys_exit(127 + ((_d0 + _d1 + _c1 + _ex) & 0))
  ) : (
    let _c0 = sys_close(in_r) + sys_close(out_w) in
    let _wr = wg_write_all(p_out + 16, in_w, req, rlen) in
    let _cw = sys_close(in_w) in
    let n = drain_fd(out_r, out, cap) in
    let _cr = sys_close(out_r) in
    let _z = w23_gs_mcp_wrap_gate_1f58ce_sset(b + 0, 0, 0) in
    let _w4 = sys_wait4(pid, b + 0, 0, 0) in
    n + ((_c0 + _wr + _cw + _cr + _z + _w4) & 0)
  );

/// Performs one partial write step inside wg_write_all.
effect(mmap, write) fn wg_write_all_step(acc:int, i:int, wctx:int) -> int =
  let err = w23_gs_mcp_wrap_gate_1f58ce_sget(wctx, 4) in
  let off = w23_gs_mcp_wrap_gate_1f58ce_sget(wctx, 3) in
  let total = w23_gs_mcp_wrap_gate_1f58ce_sget(wctx, 2) in
  (err != 0 || off >= total) ? acc : (
    let fd = w23_gs_mcp_wrap_gate_1f58ce_sget(wctx, 0) in
    let buf = w23_gs_mcp_wrap_gate_1f58ce_sget(wctx, 1) in
    let nw = sys_write(fd, buf + off, total - off) in
    nw > 0 ? (let u = w23_gs_mcp_wrap_gate_1f58ce_sset(wctx, 3, off + nw) in acc + nw + (u & 0) + (i & 0)) :
    (nw == (0 - 4) || nw == (0 - 11)) ? acc : (let u = w23_gs_mcp_wrap_gate_1f58ce_sset(wctx, 4, 1) in acc + (u & 0))
  );

/// Writes an entire buffer slice to a file descriptor.
effect(mmap, write) fn wg_write_all(wctx:int, fd:int, buf:int, total:int) -> int =
  total <= 0 ? 0 : (
    let _i = w23_gs_mcp_wrap_gate_1f58ce_sset(wctx, 0, fd) + w23_gs_mcp_wrap_gate_1f58ce_sset(wctx, 1, buf) + w23_gs_mcp_wrap_gate_1f58ce_sset(wctx, 2, total) + w23_gs_mcp_wrap_gate_1f58ce_sset(wctx, 3, 0) + w23_gs_mcp_wrap_gate_1f58ce_sset(wctx, 4, 0) in
    let _n = iterate(wg_write_all_step, 32, 0 + (_i & 0), wctx) in
    let err = w23_gs_mcp_wrap_gate_1f58ce_sget(wctx, 4) in
    let off = w23_gs_mcp_wrap_gate_1f58ce_sget(wctx, 3) in
    (err == 0 && off == total) ? (off + (_n & 0)) : (0 - 1)
  );

/// Entry point for gs_mcp_wrap_gate CLI.
effect(fs_ro, fs_rw, proc, mmap) fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(65536) in
  b <= 0 ? 90 :
  let _l0 = lit_gs_elf(b + 1024, 0) + lit_dispatch(b + 1088, 0) + lit_root_flag(b + 1120, 0) + lit_dot(b + 1152, 0) + lit_mcp(b + 1184, 0) + lit_bad_env(b + 1216, 0) in
  let av = b + 4096 in
  let _av = w23_gs_mcp_wrap_gate_1f58ce_sset(av, 0, b + 1024) + w23_gs_mcp_wrap_gate_1f58ce_sset(av, 1, b + 1088) + w23_gs_mcp_wrap_gate_1f58ce_sset(av, 2, b + 1120) + w23_gs_mcp_wrap_gate_1f58ce_sset(av, 3, b + 1152) + w23_gs_mcp_wrap_gate_1f58ce_sset(av, 4, b + 1184) + w23_gs_mcp_wrap_gate_1f58ce_sset(av, 5, 0) in
  let env_ok = b + 4224 in let _eo = w23_gs_mcp_wrap_gate_1f58ce_sset(env_ok, 0, 0) in
  let env_fb = b + 4288 in let _ef = w23_gs_mcp_wrap_gate_1f58ce_sset(env_fb, 0, b + 1216) + w23_gs_mcp_wrap_gate_1f58ce_sset(env_fb, 1, 0) in
  let req1 = b + 2048 in let rlen1 = lit_req1(req1, 0) in
  let req2 = b + 2560 in let rlen2 = lit_req2(req2, 0) in
  let k_id1 = b + 3072 in let n_id1 = lit_id1(k_id1, 0) in
  let k_id2 = b + 3104 in let n_id2 = lit_id2(k_id2, 0) in
  let k_sock = b + 3136 in let n_sock = lit_sock(k_sock, 0) in
  let out1 = b + 16384 in let out2 = b + 32768 in
  let _g = (_l0 + _av + _eo + _ef + argc_dummy) & 0 in
  let n1 = run_mcp(b, req1, rlen1, out1, 16000, env_ok + _g) in
  let n2 = run_mcp(b, req2, rlen2, out2, 16000, env_fb) in
  let f0 = (n1 > 0 && w23_gs_mcp_wrap_gate_1f58ce_find_sub(out1, n1, k_id1, n_id1) == 1) ? 0 : 1 in
  let f1 = (n1 > 0 && w23_gs_mcp_wrap_gate_1f58ce_find_sub(out1, n1, k_id2, n_id2) == 1) ? 0 : 2 in
  let f2 = (n1 > 0 && w23_gs_mcp_wrap_gate_1f58ce_find_sub(out1, n1, k_sock, n_sock) == 1) ? 0 : 4 in
  let f3 = (n1 > 0 && count_nul(out1, n1) == 0) ? 0 : 8 in
  let f4 = (n2 > 0 && w23_gs_mcp_wrap_gate_1f58ce_find_sub(out2, n2, k_sock, n_sock) == 1 && count_nul(out2, n2) == 0) ? 0 : 16 in
  let mask = f0 + f1 + f2 + f3 + f4 in
  let msg = b + 8192 in
  mask == 0 ? (
    let nm = w28_mcpwg_lit_pass(msg, 0) in
    let _o = sys_write(1, msg, nm) in
    0 + (_o & 0)
  ) : (
    let nm = lit_fail_pre(msg, 0) in
    let _d0 = buf_set_byte(msg, nm, 48 + ((mask >> 4) & 1)) in
    let _d1 = buf_set_byte(msg, nm + 1, 48 + ((mask >> 3) & 1)) in
    let _d2 = buf_set_byte(msg, nm + 2, 48 + ((mask >> 2) & 1)) in
    let _d3 = buf_set_byte(msg, nm + 3, 48 + ((mask >> 1) & 1)) in
    let _d4 = buf_set_byte(msg, nm + 4, 48 + (mask & 1)) in
    let _nl = buf_set_byte(msg, nm + 5, 10) in
    let _o = sys_write(1, msg, nm + 6 + ((_d0 + _d1 + _d2 + _d3 + _d4 + _nl) & 0)) in
    mask + (_o & 0)
  );
