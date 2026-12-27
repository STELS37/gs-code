// tools/gs-swarm-daemon/gs_mcp_gmc_ci_gate.gs — Pure-GS zero-libc CI gate
// Unified entrypoint for:
//   slot50       (gsd-gmc-slot50-e2e: spawns gmc.elf mcp --gsd-port 1)
//   gsd1-persist (test-gs-mcp-gsd1-persist-e2e: spawns gs_mcp_stdio.elf)
// Optional arg2 overrides target ELF path (default: .gs-cache/cas/<bin>).
// Fails closed with rc=2 on missing/unknown mode, rc=1 on assertion failure.

/// Allocates an anonymous read-write memory mapping for the CI gate.
effect(mmap)     fn w27_gmc_fx_mmap(sz:int) -> int = sys_mmap_rw(sz);
/// Reads bytes from an open file descriptor into a buffer.
effect(read)     fn w27_gmc_fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
/// Writes bytes from a buffer to an open file descriptor.
effect(write)    fn w27_gmc_fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
/// Closes an open file descriptor.
effect(close)    fn w27_gmc_fx_close(fd:int) -> int = sys_close(fd);
/// Creates a pipe with close-on-exec flags via pipe2.
effect(proc)     fn w27_gmc_fx_pipe2(fds:int, fl:int) -> int = sys_pipe2(fds, fl);
/// Duplicates a file descriptor onto a target descriptor number.
effect(proc)     fn w27_gmc_fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
/// Forks a child process for isolated gate execution.
effect(proc)     fn w27_gmc_fx_fork() -> int = sys_fork();
/// Replaces the current process image via execve.
effect(proc)     fn w27_gmc_fx_execve(p:int, av:int, ev:int) -> int = sys_execve(p, av, ev);
/// Waits for a child process state change via wait4.
effect(proc)     fn w27_gmc_fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
/// Terminates the current process immediately with status code.
effect(exit_group) fn w27_gmc_fx_exit(c:int) -> int = sys_exit(c);

/// Implements w27 gmc ub.
fn w27_gmc_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
/// Implements w22 gs mcp gmc ci gate 4e9518 p1.
fn w22_gs_mcp_gmc_ci_gate_4e9518_p1(b:int, o:int, c0:int) -> int = o + 1 + (buf_set_byte(b, o, c0) & 0);

/// Implements p1 pack8.
fn p1_pack8(out:int, pos:int, w:int, n:int) -> int =
  let w22_gs_mcp_gmc_ci_gate_4e9518_p1 = w22_gs_mcp_gmc_ci_gate_4e9518_p1(out, pos, w & 255) in
  let w22_gs_mcp_gmc_ci_gate_4e9518_p2 = n > 1 ? w22_gs_mcp_gmc_ci_gate_4e9518_p1(out, w22_gs_mcp_gmc_ci_gate_4e9518_p1, (w >> 8) & 255) : w22_gs_mcp_gmc_ci_gate_4e9518_p1 in
  let p3 = n > 2 ? w22_gs_mcp_gmc_ci_gate_4e9518_p1(out, w22_gs_mcp_gmc_ci_gate_4e9518_p2, (w >> 16) & 255) : w22_gs_mcp_gmc_ci_gate_4e9518_p2 in
  let w22_gs_mcp_gmc_ci_gate_4e9518_p4 = n > 3 ? w22_gs_mcp_gmc_ci_gate_4e9518_p1(out, p3, (w >> 24) & 255) : p3 in
  let p5 = n > 4 ? w22_gs_mcp_gmc_ci_gate_4e9518_p1(out, w22_gs_mcp_gmc_ci_gate_4e9518_p4, (w >> 32) & 255) : w22_gs_mcp_gmc_ci_gate_4e9518_p4 in
  let p6 = n > 5 ? w22_gs_mcp_gmc_ci_gate_4e9518_p1(out, p5, (w >> 40) & 255) : p5 in let p7 = n > 6 ? w22_gs_mcp_gmc_ci_gate_4e9518_p1(out, p6, (w >> 48) & 255) : p6 in
  n > 7 ? w22_gs_mcp_gmc_ci_gate_4e9518_p1(out, p7, (w >> 56) & 255) : p7;
/// Implements w22 gs mcp gmc ci gate 4e9518 p2.
fn w22_gs_mcp_gmc_ci_gate_4e9518_p2(b:int, o:int, c0:int, c1:int) -> int = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, c0), c1);
/// Implements w22 gs mcp gmc ci gate 4e9518 p4.
fn w22_gs_mcp_gmc_ci_gate_4e9518_p4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int = w22_gs_mcp_gmc_ci_gate_4e9518_p2(b, w22_gs_mcp_gmc_ci_gate_4e9518_p2(b, o, c0, c1), c2, c3);
/// Implements w22 gs mcp gmc ci gate 4e9518 p8.
fn w22_gs_mcp_gmc_ci_gate_4e9518_p8(b:int, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  w22_gs_mcp_gmc_ci_gate_4e9518_p4(b, w22_gs_mcp_gmc_ci_gate_4e9518_p4(b, o, c0, c1, c2, c3), c4, c5, c6, c7);
/// Implements w22 gs mcp gmc ci gate 4e9518 pz.
fn w22_gs_mcp_gmc_ci_gate_4e9518_pz(b:int, o:int) -> int = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 0) - 1;

/// Implements u32 le.
fn u32_le(b:int, o:int) -> int =
  w27_gmc_ub(b, o) | (w27_gmc_ub(b, o + 1) << 8) | (w27_gmc_ub(b, o + 2) << 16) | (w27_gmc_ub(b, o + 3) << 24);

/// Implements put64.
fn put64(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(b, o + 4, (v >> 32) & 255) in let _5 = buf_set_byte(b, o + 5, (v >> 40) & 255) in let _6 = buf_set_byte(b, o + 6, (v >> 48) & 255) in let _7 = buf_set_byte(b, o + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

/// Implements get64.
fn get64(b:int, o:int) -> int =
  w27_gmc_ub(b, o)
  | (w27_gmc_ub(b, o + 1) << 8)
  | (w27_gmc_ub(b, o + 2) << 16)
  | (w27_gmc_ub(b, o + 3) << 24)
  | (w27_gmc_ub(b, o + 4) << 32)
  | (w27_gmc_ub(b, o + 5) << 40)
  | (w27_gmc_ub(b, o + 6) << 48)
  | (w27_gmc_ub(b, o + 7) << 56);

/// Decodes wait rc.
fn decode_wait_rc(ws:int) -> int =
  let sig = ws & 127 in
  sig != 0 ? (128 + sig) : ((ws >> 8) & 255);

/// Implements mode id.
fn mode_id(p:int) -> int =
  // "slot50"
  (w27_gmc_ub(p, 0) == 115 && w27_gmc_ub(p, 1) == 108 && w27_gmc_ub(p, 2) == 111 && w27_gmc_ub(p, 3) == 116 && w27_gmc_ub(p, 4) == 53 && w27_gmc_ub(p, 5) == 48 && w27_gmc_ub(p, 6) == 0) ? 1 :
  // "gsd1-persist"
  (w27_gmc_ub(p, 0) == 103 && w27_gmc_ub(p, 1) == 115 && w27_gmc_ub(p, 2) == 100 && w27_gmc_ub(p, 3) == 49 && w27_gmc_ub(p, 4) == 45 && w27_gmc_ub(p, 5) == 112 && w27_gmc_ub(p, 6) == 101 && w27_gmc_ub(p, 7) == 114 && w27_gmc_ub(p, 8) == 115 && w27_gmc_ub(p, 9) == 105 && w27_gmc_ub(p, 10) == 115 && w27_gmc_ub(p, 11) == 116 && w27_gmc_ub(p, 12) == 0) ? 2 :
  // "stress"
  (w27_gmc_ub(p, 0) == 115 && w27_gmc_ub(p, 1) == 116 && w27_gmc_ub(p, 2) == 114 && w27_gmc_ub(p, 3) == 101 && w27_gmc_ub(p, 4) == 115 && w27_gmc_ub(p, 5) == 115 && w27_gmc_ub(p, 6) == 0) ? 3 :
  // "mcp-handshake"
  (w27_gmc_ub(p, 0) == 109 && w27_gmc_ub(p, 1) == 99 && w27_gmc_ub(p, 2) == 112 && w27_gmc_ub(p, 3) == 45 && w27_gmc_ub(p, 4) == 104 && w27_gmc_ub(p, 5) == 97 && w27_gmc_ub(p, 6) == 110 && w27_gmc_ub(p, 7) == 100 && w27_gmc_ub(p, 8) == 115 && w27_gmc_ub(p, 9) == 104 && w27_gmc_ub(p, 10) == 97 && w27_gmc_ub(p, 11) == 107 && w27_gmc_ub(p, 12) == 101 && w27_gmc_ub(p, 13) == 0) ? 4 : 0;

/// Stores gmc path.
fn put_gmc_path(b:int) -> int =
  let o = 0 in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 46, 103, 115, 45, 99, 97, 99, 104) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 101, 47, 99, 97, 115, 47, 103, 109) in
  let o = p1_pack8(b, o, 439905234531, 5) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores mcp path.
fn put_mcp_path(b:int) -> int =
  let o = 0 in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 46, 103, 115, 45, 99, 97, 99, 104) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 101, 47, 99, 97, 115, 47, 103, 115) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 95, 109, 99, 112, 95, 115, 116, 100) in let o = p1_pack8(b, o, 112615740043113, 6) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores arg mcp.
fn put_arg_mcp(b:int) -> int =
  let o = 0 in let o = p1_pack8(b, o, 7365485, 3) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores arg port flag.
fn put_arg_port_flag(b:int) -> int =
  let o = 0 in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 45, 45, 103, 115, 100, 45, 112, 111) in let o = p1_pack8(b, o, 29810, 2) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores arg 1.
fn put_arg_1(b:int) -> int =
  let o = 0 in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 49) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);

/// Stores req slot50.
fn put_req_slot50(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 123, 34, 106, 115, 111, 110, 114, 112) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 99, 34, 58, 34, 50, 46, 48, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 44, 34, 105, 100, 34, 58, 49, 44) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 109, 101, 116, 104, 111, 100, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 58, 34, 116, 111, 111, 108, 115, 47) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 99, 97, 108, 108, 34, 44, 34, 112) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 97, 114, 97, 109, 115, 34, 58, 123) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 110, 97, 109, 101, 34, 58, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 103, 115, 95, 101, 118, 97, 108, 34) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 44, 34, 97, 114, 103, 117, 109, 101) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 110, 116, 115, 34, 58, 123, 34, 112) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 97, 116, 104, 34, 58, 34, 115, 116) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 100, 47, 115, 119, 97, 114, 109, 95) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 101, 112, 111, 99, 104, 46, 103, 115) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 44, 34, 115, 121, 109, 98, 111) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 108, 34, 58, 34, 115, 119, 97, 114) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 109, 95, 115, 104, 97, 114, 100, 95) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 105, 100, 34, 44, 34, 97, 114, 103) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 115, 34, 58, 34, 50, 54, 49, 34) in let o = p1_pack8(b, o, 175996285, 4) in
  o;
/// Stores req fb.
fn put_req_fb(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 123, 34, 106, 115, 111, 110, 114, 112) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 99, 34, 58, 34, 50, 46, 48, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 44, 34, 105, 100, 34, 58, 49, 44) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 109, 101, 116, 104, 111, 100, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 58, 34, 116, 111, 111, 108, 115, 47) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 99, 97, 108, 108, 34, 44, 34, 112) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 97, 114, 97, 109, 115, 34, 58, 123) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 110, 97, 109, 101, 34, 58, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 99, 111, 110, 116, 101, 120, 116, 34) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 44, 34, 97, 114, 103, 117, 109, 101) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 110, 116, 115, 34, 58, 123, 34, 112) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 97, 121, 108, 111, 97, 100, 34, 58) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 115, 116, 100, 47, 97, 114, 101) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 110, 97, 46, 103, 115, 34, 44, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 103, 115, 100, 95, 112, 111, 114, 116) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 58, 49, 57, 52, 57, 57, 125) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 125, 125, 10, 123, 34, 106, 115, 111) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 110, 114, 112, 99, 34, 58, 34, 50) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 46, 48, 34, 44, 34, 105, 100, 34) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 58, 50, 44, 34, 109, 101, 116, 104) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 111, 100, 34, 58, 34, 116, 111, 111) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 108, 115, 47, 99, 97, 108, 108, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 44, 34, 112, 97, 114, 97, 109, 115) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 58, 123, 34, 110, 97, 109, 101) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 58, 34, 63, 104, 111, 108, 101) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 44, 34, 97, 114, 103, 117, 109) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 101, 110, 116, 115, 34, 58, 123, 34) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 112, 97, 121, 108, 111, 97, 100, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 58, 34, 115, 116, 100, 47, 97, 114) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 101, 110, 97, 46, 103, 115, 34, 44) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 103, 115, 100, 95, 112, 111, 114) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 116, 34, 58, 49, 57, 52, 57, 57) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 125, 125, 125, 10, 123, 34, 106, 115) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 111, 110, 114, 112, 99, 34, 58, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 50, 46, 48, 34, 44, 34, 105, 100) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 58, 51, 44, 34, 109, 101, 116) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 104, 111, 100, 34, 58, 34, 116, 111) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 111, 108, 115, 47, 99, 97, 108, 108) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 44, 34, 112, 97, 114, 97, 109) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 115, 34, 58, 123, 34, 110, 97, 109) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 101, 34, 58, 34, 101, 118, 97, 108) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 44, 34, 97, 114, 103, 117, 109) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 101, 110, 116, 115, 34, 58, 123, 34) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 112, 97, 121, 108, 111, 97, 100, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 58, 34, 115, 116, 100, 47, 97, 114) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 101, 110, 97, 46, 103, 115, 34, 44) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 103, 115, 100, 95, 112, 111, 114) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 116, 34, 58, 49, 57, 52, 57, 57) in let o = p1_pack8(b, o, 175996285, 4) in
  o;
/// Stores req neg1.
fn put_req_neg1(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 123, 34, 106, 115, 111, 110, 114, 112) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 99, 34, 58, 34, 50, 46, 48, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 44, 34, 105, 100, 34, 58, 52, 44) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 109, 101, 116, 104, 111, 100, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 58, 34, 116, 111, 111, 108, 115, 47) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 99, 97, 108, 108, 34, 44, 34, 112) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 97, 114, 97, 109, 115, 34, 58, 123) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 110, 97, 109, 101, 34, 58, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 99, 111, 110, 116, 101, 120, 116, 34) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 44, 34, 97, 114, 103, 117, 109, 101) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 110, 116, 115, 34, 58, 123, 34, 102) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 114, 97, 109, 101, 34, 58, 34, 66) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 65, 68, 49, 120, 120, 120, 120, 34) in let o = p1_pack8(b, o, 175996285, 4) in
  o;
/// Stores req neg2.
fn put_req_neg2(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 123, 34, 106, 115, 111, 110, 114, 112) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 99, 34, 58, 34, 50, 46, 48, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 44, 34, 105, 100, 34, 58, 53, 44) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 109, 101, 116, 104, 111, 100, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 58, 34, 116, 111, 111, 108, 115, 47) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 99, 97, 108, 108, 34, 44, 34, 112) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 97, 114, 97, 109, 115, 34, 58, 123) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 110, 97, 109, 101, 34, 58, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 101, 118, 97, 108, 34, 44, 34, 97) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 114, 103, 117, 109, 101, 110, 116, 115) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 58, 123, 34, 103, 115, 100, 95) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 112, 111, 114, 116, 34, 58, 55, 48) in let o = p1_pack8(b, o, 2952727691800624, 7) in
  o;

/// Stores pat exit5.
fn put_pat_exit5(b:int) -> int =
  let o = 0 in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 101, 120, 105, 116, 95, 99, 111) in let o = p1_pack8(b, o, 228608599396, 5) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores pat direct.
fn put_pat_direct(b:int) -> int =
  let o = 0 in let o = p1_pack8(b, o, 127970252581220, 6) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores pat error.
fn put_pat_error(b:int) -> int =
  let o = 0 in let o = p1_pack8(b, o, 9695972195198242, 7) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores pat malformed.
fn put_pat_malformed(b:int) -> int =
  let o = 0 in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 77, 97, 108, 102, 111, 114, 109, 101) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 100, 32, 71, 83, 68, 49, 32, 102) in
  let o = p1_pack8(b, o, 1701667186, 4) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);

/// Stores msg slot50 ok.
fn put_msg_slot50_ok(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 71, 83, 68, 95, 71, 77, 67, 95) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 83, 76, 79, 84, 53, 48, 95, 69) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 50, 69, 61, 80, 65, 83, 83, 10) in
  o;
/// Stores msg gsd1 ok.
fn put_msg_gsd1_ok(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 71, 83, 95, 77, 67, 80, 95, 71) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 83, 68, 49, 95, 80, 69, 82, 83) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 73, 83, 84, 95, 69, 50, 69, 61) in let o = p1_pack8(b, o, 44347638096, 5) in
  o;

// Substring match helpers (loop-free via iterate)
/// Matches step.
fn match_step(acc:int, i:int, ctx:int) -> int =
  acc == 0 ? 0 :
  let hay = get64(ctx, 0) in let pos = get64(ctx, 8) in let ndl = get64(ctx, 16) in
  w27_gmc_ub(hay, pos + i) == w27_gmc_ub(ndl, i) ? 1 : 0;

/// Counts step.
fn count_step(cnt:int, i:int, ctx:int) -> int =
  let hlen = get64(ctx, 24) in let nlen = get64(ctx, 32) in
  i + nlen > hlen ? cnt :
  let _p = put64(ctx, 8, i) in let ok = iterate(match_step, nlen, 1, ctx + _p) in
  cnt + (ok == 1 ? 1 : 0);

/// Implements w27 gmc count sub.
fn w27_gmc_count_sub(hay:int, hlen:int, ndl:int, nlen:int, ctx:int) -> int =
  let _0 = put64(ctx, 0, hay) in let _1 = put64(ctx, 8, 0) in let _2 = put64(ctx, 16, ndl) in let _3 = put64(ctx, 24, hlen) in let _4 = put64(ctx, 32, nlen) in let _d = (_0 + _1 + _2 + _3 + _4) & 0 in
  hlen < nlen ? 0 : iterate(count_step, hlen - nlen + 1, 0, ctx + _d);

/// Implements nul step.
fn nul_step(acc:int, i:int, hay:int) -> int =
  acc + (w27_gmc_ub(hay, i) == 0 ? 1 : 0);

/// Counts nuls.
fn count_nuls(hay:int, hlen:int) -> int =
  iterate(nul_step, hlen, 0, hay);

/// Performs one partial write step inside w27_gmc_wr_all.
effect(write,mmap) fn w27_gmc_wr_all_step(acc:int, i:int, ctx:int) -> int =
  let off = get64(ctx, 16) in let tot = get64(ctx, 24) in
  off >= tot ? acc :
  let fd = get64(ctx, 0) in let buf = get64(ctx, 8) in let n = w27_gmc_fx_write(fd, buf + off, tot - off) in
  n <= 0 ? (0 - 1) :
  let _u = put64(ctx, 16, off + n) in
  acc + n + _u;

/// Writes an entire buffer slice to a file descriptor.
effect(write,mmap) fn w27_gmc_wr_all(fd:int, buf:int, tot:int, ctx:int) -> int =
  let _0 = put64(ctx, 0, fd) in let _1 = put64(ctx, 8, buf) in let _2 = put64(ctx, 16, 0) in let _3 = put64(ctx, 24, tot) in let _w = iterate(w27_gmc_wr_all_step, 32, 0, ctx + ((_0 + _1 + _2 + _3) & 0)) in
  get64(ctx, 16 + (_w & 0)) == tot ? 0 : (0 - 1);

/// Performs one read iteration inside w27_gmc_rd_all.
effect(read,mmap) fn w27_gmc_rd_all_step(acc:int, i:int, ctx:int) -> int =
  let off = get64(ctx, 16) in let cap = get64(ctx, 24) in let done = get64(ctx, 32) in
  (done != 0 || off >= cap) ? acc :
  let fd = get64(ctx, 0) in let buf = get64(ctx, 8) in let n = w27_gmc_fx_read(fd, buf + off, cap - off) in
  n <= 0 ?
    let _f = put64(ctx, 32, 1) in
    acc + _f
  :
    let _u = put64(ctx, 16, off + n) in
    acc + n + _u;

/// Reads from a file descriptor until EOF or buffer capacity.
effect(read,mmap) fn w27_gmc_rd_all(fd:int, buf:int, cap:int, ctx:int) -> int =
  let _0 = put64(ctx, 0, fd) in let _1 = put64(ctx, 8, buf) in let _2 = put64(ctx, 16, 0) in let _3 = put64(ctx, 24, cap) in let _4 = put64(ctx, 32, 0) in
  let _r = iterate(w27_gmc_rd_all_step, 256, 0, ctx + ((_0 + _1 + _2 + _3 + _4) & 0)) in
  get64(ctx, 16 + (_r & 0));

// Run child with argv, feed req[0..rlen], capture stdout into out[0..cap].
// Returns stdout len >= 0 if child exit code == 0, else negative error.
/// Executes a child subprocess with captured pipe output.
effect(openat,read,write,close,pipe2,dup2,fork,execve,wait4,mmap,exit_group,mkdirat,time,socket,bind,connect,fsync,net_tcp,net_udp) fn w27_gmc_run_child(target:int, argv:int, envp:int, req:int, rlen:int, out:int, cap:int, mem:int) -> int =
  let pin = mem + 2048 in let pout = mem + 2064 in let wst = mem + 2080 in let ctx = mem + 2112 in let _p1 = w27_gmc_fx_pipe2(pin, 0) in let _p2 = w27_gmc_fx_pipe2(pout, 0) in let _d = (_p1 + _p2) & 0 in
  let in_r = u32_le(pin, 0 + _d) in let in_w = u32_le(pin, 4 + _d) in let out_r = u32_le(pout, 0 + _d) in let out_w = u32_le(pout, 4 + _d) in let pid = w27_gmc_fx_fork() in
  pid < 0 ? (0 - 10) :
  pid == 0 ?
    let _c1 = w27_gmc_fx_close(in_w) in let _c2 = w27_gmc_fx_close(out_r) in let _d0 = w27_gmc_fx_dup2(in_r, 0 + (_c1 & 0)) in let _d1 = w27_gmc_fx_dup2(out_w, 1 + (_c2 & 0)) in
    let _c3 = w27_gmc_fx_close(in_r + (_d0 & 0)) in let _c4 = w27_gmc_fx_close(out_w + (_d1 & 0)) in let _ex = w27_gmc_fx_execve(target, argv, envp) in
    w27_gmc_fx_exit(127 + ((_ex + _c3 + _c4) & 0))
  :
    let _c1 = w27_gmc_fx_close(in_r) in let _c2 = w27_gmc_fx_close(out_w) in let _w = w27_gmc_wr_all(in_w + ((_c1 + _c2) & 0), req, rlen, ctx) in let _c3 = w27_gmc_fx_close(in_w + (_w & 0)) in
    let olen = w27_gmc_rd_all(out_r + (_c3 & 0), out, cap, ctx) in let _c4 = w27_gmc_fx_close(out_r + (olen & 0)) in let _ws = put64(wst, 0, 0) in let _wp = w27_gmc_fx_wait4(pid, wst + ((_c4 + _ws) & 0)) in
    let rc = decode_wait_rc(u32_le(wst, 0 + (_wp & 0))) in
    (_w != 0 || rc != 0) ? (0 - 1 - rc) : olen;

/// Runs the 50-slot CI gate verification check.
effect(openat,read,write,close,pipe2,dup2,fork,execve,wait4,mmap,exit_group,mkdirat,time,socket,bind,connect,fsync,net_tcp,net_udp) fn run_slot50(mem:int, target:int) -> int =
  let argv = mem + 1024 in let envp = mem + 1088 in let a1 = mem + 1152 in let a2 = mem + 1184 in let a3 = mem + 1216 in let req = mem + 4096 in let out = mem + 8192 in let pat = mem + 73728 in let ctx = mem + 74000 in
  let msg = mem + 74200 in let _1 = put_arg_mcp(a1) in let _2 = put_arg_port_flag(a2) in let _3 = put_arg_1(a3) in let _v0 = put64(argv, 0, target) in let _v1 = put64(argv, 8, a1 + (_1 & 0)) in
  let _v2 = put64(argv, 16, a2 + (_2 & 0)) in let _v3 = put64(argv, 24, a3 + (_3 & 0)) in let _v4 = put64(argv, 32, 0) in let _e0 = put64(envp, 0, 0) in let rlen = put_req_slot50(req, 0) in let plen = put_pat_exit5(pat) in
  let _d = (_v0 + _v1 + _v2 + _v3 + _v4 + _e0) & 0 in let olen = w27_gmc_run_child(target, argv + _d, envp, req, rlen, out, 65536, mem) in
  olen <= 0 ? w27_gmc_fx_exit(1) :
  let nuls = count_nuls(out, olen) in let hits = w27_gmc_count_sub(out, olen, pat, plen, ctx) in
  (nuls == 0 && hits >= 1) ?
    let mlen = put_msg_slot50_ok(msg, 0) in let _wr = w27_gmc_fx_write(1, msg, mlen) in
    w27_gmc_fx_exit(0 + (_wr & 0))
  : w27_gmc_fx_exit(1);

/// Runs the GSD1 persistence round-trip verification.
effect(openat,read,write,close,pipe2,dup2,fork,execve,wait4,mmap,exit_group,mkdirat,time,socket,bind,connect,fsync,net_tcp,net_udp) fn run_gsd1_persist(mem:int, target:int) -> int =
  let argv = mem + 1024 in let envp = mem + 1088 in let req = mem + 4096 in let out = mem + 8192 in let pat1 = mem + 73728 in let pat2 = mem + 73792 in let pat3 = mem + 73856 in let ctx = mem + 74000 in
  let msg = mem + 74200 in let _v0 = put64(argv, 0, target) in let _v1 = put64(argv, 8, 0) in let _e0 = put64(envp, 0, 0) in let _d = (_v0 + _v1 + _e0) & 0 in
  // Case 1: 3x direct fallback
  let r1 = put_req_fb(req, 0) in let p1l = put_pat_direct(pat1) in let o1 = w27_gmc_run_child(target, argv + _d, envp, req, r1, out, 65536, mem) in
  let ok1 = (o1 > 0 && count_nuls(out, o1) == 0 && w27_gmc_count_sub(out, o1, pat1, p1l, ctx) == 3) ? 1 : 0 in
  ok1 == 0 ? w27_gmc_fx_exit(1) :
  // Case 2: BAD1xxxx -> error + Malformed GSD1 frame
  let r2 = put_req_neg1(req, 0) in let p2l = put_pat_error(pat2) in let p3l = put_pat_malformed(pat3) in let o2 = w27_gmc_run_child(target, argv + _d, envp, req, r2, out, 65536, mem) in
  let ok2 = (o2 > 0 && count_nuls(out, o2) == 0 && w27_gmc_count_sub(out, o2, pat2, p2l, ctx) >= 1 && w27_gmc_count_sub(out, o2, pat3, p3l, ctx) >= 1) ? 1 : 0 in
  ok2 == 0 ? w27_gmc_fx_exit(1) :
  // Case 3: gsd_port 70000 -> error
  let r3 = put_req_neg2(req, 0) in let o3 = w27_gmc_run_child(target, argv + _d, envp, req, r3, out, 65536, mem) in
  let ok3 = (o3 > 0 && count_nuls(out, o3) == 0 && w27_gmc_count_sub(out, o3, pat2, p2l, ctx) >= 1) ? 1 : 0 in
  ok3 == 1 ?
    let mlen = put_msg_gsd1_ok(msg, 0) in let _wr = w27_gmc_fx_write(1, msg, mlen) in
    w27_gmc_fx_exit(0 + (_wr & 0))
  : w27_gmc_fx_exit(1);


// === V37: stress mode (test-gs-mcp-multiagent-stress-e2e) ===
/// Opens or creates a writable file descriptor.
effect(openat) fn w27_gmc_fx_open_w(p:int) -> int = sys_openat(0 - 100, p, 131649, 420);
/// Creates a directory with standard permissions.
effect(mkdirat) fn w27_gmc_fx_mkdir(p:int) -> int = sys_mkdirat(0 - 100, p, 493);
/// Reads the current monotonic clock timestamp.
effect(time) fn fx_clock_mono(ts:int) -> int = sys_clock_gettime(1, ts);

/// Implements w22 gs mcp gmc ci gate 4e9518 hex nib.
fn w22_gs_mcp_gmc_ci_gate_4e9518_hex_nib(v:int) -> int =
  let x = v & 15 in
  x < 10 ? (48 + x) : (87 + x);

/// Stores hex8.
fn put_hex8(b:int, o:int, v:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, w22_gs_mcp_gmc_ci_gate_4e9518_hex_nib(v >> 28)) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, w22_gs_mcp_gmc_ci_gate_4e9518_hex_nib(v >> 24)) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, w22_gs_mcp_gmc_ci_gate_4e9518_hex_nib(v >> 20)) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, w22_gs_mcp_gmc_ci_gate_4e9518_hex_nib(v >> 16)) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, w22_gs_mcp_gmc_ci_gate_4e9518_hex_nib(v >> 12)) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, w22_gs_mcp_gmc_ci_gate_4e9518_hex_nib(v >> 8)) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, w22_gs_mcp_gmc_ci_gate_4e9518_hex_nib(v >> 4)) in
  w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, w22_gs_mcp_gmc_ci_gate_4e9518_hex_nib(v));

/// Implements w22 gs mcp gmc ci gate 4e9518 copy b step.
fn w22_gs_mcp_gmc_ci_gate_4e9518_copy_b_step(acc:int, i:int, ctx:int) -> int =
  let dst = get64(ctx, 0) in let doff = get64(ctx, 8) in let src = get64(ctx, 16) in let _w = buf_set_byte(dst, doff + i, w27_gmc_ub(src, i)) in
  acc + (_w & 0);

/// Implements w22 gs mcp gmc ci gate 4e9518 copy b.
fn w22_gs_mcp_gmc_ci_gate_4e9518_copy_b(dst:int, doff:int, src:int, slen:int, ctx:int) -> int =
  let _0 = put64(ctx, 0, dst) in let _1 = put64(ctx, 8, doff) in let _2 = put64(ctx, 16, src) in let _d = (_0 + _1 + _2) & 0 in let _r = iterate(w22_gs_mcp_gmc_ci_gate_4e9518_copy_b_step, slen, 0, ctx + _d) in
  doff + slen + (_r & 0);

/// Stores dag path.
fn put_dag_path(b:int) -> int =
  let o = 0 in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 46, 103, 115, 45, 99, 97, 99, 104) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 101, 47, 99, 97, 115, 47, 103, 115) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 95, 115, 121, 109, 115, 116, 111, 114) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 101, 95, 100, 97, 103, 46, 101, 108) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 102) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores land path.
fn put_land_path(b:int) -> int =
  let o = 0 in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 46, 103, 115, 45, 99, 97, 99, 104) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 101, 47, 99, 97, 115, 47, 103, 115) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 95, 108, 97, 110, 100, 46, 101, 108) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 102) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores stress prefix.
fn put_stress_prefix(b:int) -> int =
  let o = 0 in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 46, 103, 115, 45, 99, 97, 99, 104) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 101, 47, 99, 97, 115, 47, 46, 109) in let o = p1_pack8(b, o, 24435, 2) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores suf s.
fn put_suf_s(b:int, o:int) -> int =
  let o = p1_pack8(b, o, 29487, 2) in
  o;
/// Stores suf mat.
fn put_suf_mat(b:int, o:int) -> int =
  let o = p1_pack8(b, o, 1952541999, 4) in
  o;
/// Stores suf txlog.
fn put_suf_txlog(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 47, 115, 47, 116, 120, 108, 111, 103) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 47, 116, 120, 108, 111, 103, 46, 106) in let o = p1_pack8(b, o, 1819176819, 4) in
  o;
/// Stores suf lock.
fn put_suf_lock(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 47, 115, 47, 116, 120, 108, 111, 103) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 47, 116, 120, 108, 111, 103, 46, 106) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 115, 111, 110, 108, 46, 108, 111, 99) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 107) in
  o;
/// Stores suf d.
fn put_suf_d(b:int, o:int) -> int =
  let o = p1_pack8(b, o, 25647, 2) in
  o;
/// Stores suf gs.
fn put_suf_gs(b:int, o:int) -> int =
  let o = p1_pack8(b, o, 7563054, 3) in
  o;
/// Stores a init.
fn put_a_init(b:int) -> int =
  let o = 0 in let o = p1_pack8(b, o, 1953066601, 4) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores a dag commit.
fn put_a_dag_commit(b:int) -> int =
  let o = 0 in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 100, 97, 103, 45, 99, 111, 109, 109) in let o = p1_pack8(b, o, 29801, 2) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores a parent.
fn put_a_parent(b:int) -> int =
  let o = 0 in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 45, 45, 112, 97, 114, 101, 110, 116) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores a none.
fn put_a_none(b:int) -> int =
  let o = 0 in let o = p1_pack8(b, o, 1162760014, 4) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores a json.
fn put_a_json(b:int) -> int =
  let o = 0 in let o = p1_pack8(b, o, 121424956763437, 6) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores a mat.
fn put_a_mat(b:int) -> int =
  let o = 0 in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 109, 97, 116, 101, 114, 105, 97, 108) in let o = p1_pack8(b, o, 6650473, 3) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores a txlog.
fn put_a_txlog(b:int) -> int =
  let o = 0 in let o = p1_pack8(b, o, 29114434269228333, 7) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores stale pid.
fn put_stale_pid(b:int, o:int) -> int =
  let o = p1_pack8(b, o, 2877667703077177, 7) in
  o;
/// Stores msg stress ok.
fn put_msg_stress_ok(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 71, 83, 95, 77, 67, 80, 95, 77) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 85, 76, 84, 73, 65, 71, 69, 78) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 84, 95, 83, 84, 82, 69, 83, 83) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 95, 69, 50, 69, 61, 80, 65, 83) in let o = p1_pack8(b, o, 2643, 2) in
  o;

/// Stores pat ok1.
fn put_pat_ok1(b:int) -> int =
  let o = 0 in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 92, 34, 111, 107, 92, 34, 58, 49) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores pat iserr t.
fn put_pat_iserr_t(b:int) -> int =
  let o = 0 in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 105, 115, 69, 114, 114, 111, 114) in let o = p1_pack8(b, o, 111555105798690, 6) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores pat conflict.
fn put_pat_conflict(b:int) -> int =
  let o = 0 in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 67, 79, 78, 70, 76, 73, 67, 84) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores pat land1.
fn put_pat_land1(b:int) -> int =
  let o = 0 in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 97, 112, 112, 108, 105, 101, 100) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 58, 53, 44, 34, 115, 107, 105) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 112, 112, 101, 100, 34, 58, 48, 44) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 108, 111, 99, 107, 95, 98, 117) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 115, 121, 34, 58, 102, 97, 108, 115) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 101, 44, 34, 104, 97, 115, 104, 95) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 109, 105, 115, 109, 97, 116, 99, 104) in let o = p1_pack8(b, o, 28555881975527970, 7) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores pat land2.
fn put_pat_land2(b:int) -> int =
  let o = 0 in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 97, 112, 112, 108, 105, 101, 100) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 58, 48, 44, 34, 115, 107, 105) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 112, 112, 101, 100, 34, 58, 53, 44) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 108, 111, 99, 107, 95, 98, 117) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 115, 121, 34, 58, 102, 97, 108, 115) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 101, 44, 34, 104, 97, 115, 104, 95) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 109, 105, 115, 109, 97, 116, 99, 104) in let o = p1_pack8(b, o, 28555881975527970, 7) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores pat gsd sock.
fn put_pat_gsd_sock(b:int) -> int =
  let o = 0 in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 103, 115, 100, 95, 115, 111, 99, 107) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);
/// Stores pat symd.
fn put_pat_symd(b:int) -> int =
  let o = 0 in let o = p1_pack8(b, o, 431097739635, 5) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);

/// Stores gs fn a.
fn put_gs_fn_a(b:int, o:int) -> int =
  let o = p1_pack8(b, o, 1679847014, 4) in
  o;
/// Stores gs fn b.
fn put_gs_fn_b(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 40, 41, 32, 45, 62, 32, 105, 110) in let o = p1_pack8(b, o, 540876916, 4) in
  o;
/// Stores gs fn c.
fn put_gs_fn_c(b:int, o:int) -> int =
  let o = p1_pack8(b, o, 2619, 2) in
  o;

/// Stores sc a.
fn put_sc_a(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 123, 34, 106, 115, 111, 110, 114, 112) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 99, 34, 58, 34, 50, 46, 48, 34) in let o = p1_pack8(b, o, 63919387910700, 6) in
  o;
/// Stores sc b.
fn put_sc_b(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 44, 34, 109, 101, 116, 104, 111, 100) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 58, 34, 116, 111, 111, 108, 115) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 47, 99, 97, 108, 108, 34, 44, 34) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 112, 97, 114, 97, 109, 115, 34, 58) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 123, 34, 110, 97, 109, 101, 34, 58) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 115, 121, 109, 95, 99, 111, 109) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 109, 105, 116, 34, 44, 34, 97, 114) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 103, 117, 109, 101, 110, 116, 115, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 58, 123, 34, 115, 116, 111, 114, 101) in let o = p1_pack8(b, o, 2243106, 3) in
  o;
/// Stores sc c.
fn put_sc_c(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 44, 34, 115, 121, 109, 98, 111) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 108, 34, 58, 34, 115, 121, 109, 95) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 100) in
  o;
/// Stores sc c race.
fn put_sc_c_race(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 44, 34, 115, 121, 109, 98, 111) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 108, 34, 58, 34, 115, 121, 109, 95) in let o = p1_pack8(b, o, 1701011826, 4) in
  o;
/// Stores sc d.
fn put_sc_d(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 44, 34, 102, 105, 108, 101, 34) in let o = p1_pack8(b, o, 8762, 2) in
  o;
/// Stores sc e.
fn put_sc_e(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 44, 34, 98, 97, 115, 101, 34) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 58, 34, 78, 79, 78, 69, 34, 125) in let o = p1_pack8(b, o, 687485, 3) in
  o;

/// Stores sq b.
fn put_sq_b(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 44, 34, 109, 101, 116, 104, 111, 100) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 58, 34, 116, 111, 111, 108, 115) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 47, 99, 97, 108, 108, 34, 44, 34) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 112, 97, 114, 97, 109, 115, 34, 58) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 123, 34, 110, 97, 109, 101, 34, 58) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 115, 121, 109, 95, 113, 117, 101) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 114, 121, 34, 44, 34, 97, 114, 103) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 117, 109, 101, 110, 116, 115, 34, 58) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 123, 34, 115, 116, 111, 114, 101, 34) in let o = p1_pack8(b, o, 8762, 2) in
  o;
/// Stores sq c.
fn put_sq_c(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 44, 34, 115, 121, 109, 98, 111) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 108, 34, 58, 34, 115, 121, 109, 95) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 100) in
  o;
/// Stores sq e.
fn put_sq_e(b:int, o:int) -> int =
  let o = p1_pack8(b, o, 45055048994, 5) in
  o;

/// Stores req gsd status.
fn put_req_gsd_status(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 123, 34, 106, 115, 111, 110, 114, 112) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 99, 34, 58, 34, 50, 46, 48, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 44, 34, 105, 100, 34, 58, 57, 48) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 44, 34, 109, 101, 116, 104, 111, 100) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 58, 34, 116, 111, 111, 108, 115) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 47, 99, 97, 108, 108, 34, 44, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 112, 97, 114, 97, 109, 115, 34, 58) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 123, 34, 110, 97, 109, 101, 34, 58) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 103, 115, 100, 95, 115, 116, 97) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 116, 117, 115, 34, 44, 34, 97, 114) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 103, 117, 109, 101, 110, 116, 115, 34) in let o = p1_pack8(b, o, 11534092565306, 6) in
  o;
/// Stores neg1 b.
fn put_neg1_b(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 57, 49, 44, 34, 109, 101, 116, 104) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 111, 100, 34, 58, 34, 116, 111, 111) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 108, 115, 47, 99, 97, 108, 108, 34) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 44, 34, 112, 97, 114, 97, 109, 115) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 58, 123, 34, 110, 97, 109, 101) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 58, 34, 115, 121, 109, 95, 113) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 117, 101, 114, 121, 34, 44, 34, 97) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 114, 103, 117, 109, 101, 110, 116, 115) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 58, 123, 34, 115, 116, 111, 114) in let o = p1_pack8(b, o, 574235237, 4) in
  o;
/// Stores neg1 c.
fn put_neg1_c(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 44, 34, 115, 121, 109, 98, 111) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 108, 34, 58, 34, 115, 121, 109, 95) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 100, 48, 34, 44, 34, 103, 115, 100) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 95, 115, 111, 99, 107, 34, 58, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 46, 46, 47, 101, 118, 105, 108, 34) in let o = p1_pack8(b, o, 175996285, 4) in
  o;
/// Stores neg2 b.
fn put_neg2_b(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 57, 50, 44, 34, 109, 101, 116, 104) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 111, 100, 34, 58, 34, 116, 111, 111) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 108, 115, 47, 99, 97, 108, 108, 34) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 44, 34, 112, 97, 114, 97, 109, 115) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 58, 123, 34, 110, 97, 109, 101) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 58, 34, 115, 121, 109, 95, 99) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 111, 109, 109, 105, 116, 34, 44, 34) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 97, 114, 103, 117, 109, 101, 110, 116) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 115, 34, 58, 123, 34, 115, 116, 111) in let o = p1_pack8(b, o, 147004220786, 5) in
  o;
/// Stores neg2 c.
fn put_neg2_c(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 44, 34, 115, 121, 109, 98, 111) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 108, 34, 58, 34, 115, 121, 109, 95) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 98, 97, 100, 34, 44, 34, 102, 105) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 108, 101, 34, 58, 34, 46, 46, 47) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 101, 118, 105, 108, 46, 103, 115, 34) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 44, 34, 98, 97, 115, 101, 34, 58) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 78, 79, 78, 69, 34, 125, 125) in let o = p1_pack8(b, o, 2685, 2) in
  o;

/// Writes a complete buffer payload to a file path.
effect(openat,write,close,mmap) fn w27_gmc_write_file(path:int, buf:int, len:int, ctx:int) -> int =
  let fd = w27_gmc_fx_open_w(path) in
  fd < 0 ? (0 - 1) :
  let _w = w27_gmc_wr_all(fd, buf, len, ctx) in let _c = w27_gmc_fx_close(fd + (_w & 0)) in
  _w + (_c & 0);

// Build path = base[0..blen] + suf_fn + 'NUL'
/// Builds path s.
fn build_path_s(dst:int, base:int, blen:int, kind:int, ctx:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_copy_b(dst, 0, base, blen, ctx) in
  let o2 = kind == 0 ? put_suf_s(dst, o) :
           kind == 1 ? put_suf_mat(dst, o) :
           kind == 2 ? put_suf_txlog(dst, o) :
           put_suf_lock(dst, o) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(dst, o2);

/// Builds d path.
fn build_d_path(dst:int, base:int, blen:int, idx:int, ctx:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_copy_b(dst, 0, base, blen, ctx) in let o = put_suf_d(dst, o) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(dst, o, 48 + idx) in let o = put_suf_gs(dst, o) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(dst, o);

// Build sym_commit request for sym_d<i> (race==0) or sym_race (race==1)
/// Builds sc req.
fn build_sc_req(dst:int, base:int, blen:int, idx:int, race:int, fpath:int, flen:int, ctx:int) -> int =
  let o = put_sc_a(dst, 0) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(dst, o, race == 0 ? (49 + idx) : (48 + idx)) in let o = put_sc_b(dst, o) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_copy_b(dst, o, base, blen, ctx) in
  let o = put_suf_s(dst, o) in let o = race == 0 ? w22_gs_mcp_gmc_ci_gate_4e9518_p1(dst, put_sc_c(dst, o), 48 + idx) : put_sc_c_race(dst, o) in let o = put_sc_d(dst, o) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_copy_b(dst, o, fpath, flen, ctx) in
  put_sc_e(dst, o);

/// Builds sq req.
fn build_sq_req(dst:int, base:int, blen:int, idx:int, ctx:int) -> int =
  let o = put_sc_a(dst, 0) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(dst, o, 50) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(dst, o, 48 + idx) in let o = put_sq_b(dst, o) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_copy_b(dst, o, base, blen, ctx) in let o = put_suf_s(dst, o) in let o = put_sq_c(dst, o) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(dst, o, 48 + idx) in
  put_sq_e(dst, o);

// Spawn 1 child asynchronously (returns pid or <0), writes req[0..rlen], closes stdin, stores out_r fd.
/// Spawns an asynchronous child worker process.
effect(read,write,close,proc,mmap,exit_group) fn spawn_async(target:int, argv:int, envp:int, req:int, rlen:int, pout_fd:int, off_slot:int, mem:int) -> int =
  let pin = mem + 2048 in let pout = mem + 2064 in let ctx = mem + 2112 in let _p1 = w27_gmc_fx_pipe2(pin, 0) in let _p2 = w27_gmc_fx_pipe2(pout, 0) in let _d = (_p1 + _p2) & 0 in let in_r = u32_le(pin, 0 + _d) in
  let in_w = u32_le(pin, 4 + _d) in let out_r = u32_le(pout, 0 + _d) in let out_w = u32_le(pout, 4 + _d) in let pid = w27_gmc_fx_fork() in
  pid < 0 ? (0 - 10) :
  pid == 0 ?
    let _c1 = w27_gmc_fx_close(in_w) in let _c2 = w27_gmc_fx_close(out_r) in let _d0 = w27_gmc_fx_dup2(in_r, 0 + (_c1 & 0)) in let _d1 = w27_gmc_fx_dup2(out_w, 1 + (_c2 & 0)) in
    let _c3 = w27_gmc_fx_close(in_r + (_d0 & 0)) in let _c4 = w27_gmc_fx_close(out_w + (_d1 & 0)) in let _ex = w27_gmc_fx_execve(target, argv, envp) in
    w27_gmc_fx_exit(127 + ((_ex + _c3 + _c4) & 0))
  :
    let _c1 = w27_gmc_fx_close(in_r) in let _c2 = w27_gmc_fx_close(out_w) in let _w = w27_gmc_wr_all(in_w + ((_c1 + _c2) & 0), req, rlen, ctx) in let _c3 = w27_gmc_fx_close(in_w + (_w & 0)) in
    let _s = put64(pout_fd, off_slot, out_r + (_c3 & 0)) in
    pid + (_s & 0);

/// Reaps a single completed child worker process.
effect(read,write,close,proc,mmap,exit_group) fn reap_one(pid:int, out_r:int, out:int, cap:int, mem:int) -> int =
  let wst = mem + 2080 in let ctx = mem + 2112 in let olen = w27_gmc_rd_all(out_r, out, cap, ctx) in let _c = w27_gmc_fx_close(out_r + (olen & 0)) in let _ws = put64(wst, 0, 0) in
  let _wp = w27_gmc_fx_wait4(pid, wst + ((_c + _ws) & 0)) in let rc = decode_wait_rc(u32_le(wst, 0 + (_wp & 0))) in
  rc != 0 ? (0 - 1 - rc) : olen;

// Run 4 parallel mcp calls; kind=0 commit, 1 race, 2 query.
/// Executes four parallel child worker checks.
effect(openat,read,write,close,pipe2,dup2,fork,execve,wait4,mmap,exit_group,mkdirat,time,socket,bind,connect,fsync,net_tcp,net_udp) fn run_par4(mem:int, mcp:int, argv:int, envp:int, base:int, blen:int, kind:int, ctx:int) -> int =
  let pids = mem + 76000 in let fds = mem + 76064 in let req = mem + 76128 in let fp0 = mem + 76800 in let fp1 = mem + 76928 in let fp2 = mem + 77056 in let fp3 = mem + 77184 in
  let fl0 = build_d_path(fp0, base, blen, 0, ctx) in let fl1 = build_d_path(fp1, base, blen, 1, ctx) in let fl2 = build_d_path(fp2, base, blen, 2, ctx) in let fl3 = build_d_path(fp3, base, blen, 3, ctx) in
  let r0 = kind == 2 ? build_sq_req(req, base, blen, 0, ctx) : build_sc_req(req, base, blen, 0, kind, fp0, fl0, ctx) in let p0 = spawn_async(mcp, argv, envp, req, r0, fds, 0, mem) in
  let r1 = kind == 2 ? build_sq_req(req, base, blen, 1, ctx) : build_sc_req(req, base, blen, 1, kind, kind == 1 ? fp0 : fp1, kind == 1 ? fl0 : fl1, ctx) in let p1v = spawn_async(mcp, argv, envp, req, r1, fds, 8, mem) in
  let r2 = kind == 2 ? build_sq_req(req, base, blen, 2, ctx) : build_sc_req(req, base, blen, 2, kind, kind == 1 ? fp0 : fp2, kind == 1 ? fl0 : fl2, ctx) in let p2v = spawn_async(mcp, argv, envp, req, r2, fds, 16, mem) in
  let r3 = kind == 2 ? build_sq_req(req, base, blen, 3, ctx) : build_sc_req(req, base, blen, 3, kind, kind == 1 ? fp0 : fp3, kind == 1 ? fl0 : fl3, ctx) in let p3v = spawn_async(mcp, argv, envp, req, r3, fds, 24, mem) in
  let _sp0 = put64(pids, 0, p0) in let _sp1 = put64(pids, 8, p1v) in let _sp2 = put64(pids, 16, p2v) in let _sp3 = put64(pids, 24, p3v) in let _d = (_sp0 + _sp1 + _sp2 + _sp3) & 0 in
  (p0 <= 0 || p1v <= 0 || p2v <= 0 || p3v <= 0) ? 0 :
  let out = mem + 8192 in let p_ok1 = mem + 77400 in let p_err = mem + 77464 in let p_cf = mem + 77528 in let p_sd = mem + 77592 in let l_ok1 = put_pat_ok1(p_ok1) in let l_err = put_pat_iserr_t(p_err) in
  let l_cf = put_pat_conflict(p_cf) in let l_sd = put_pat_symd(p_sd) in let o0 = reap_one(p0 + _d, get64(fds, 0), out, 8192, mem) in
  let c0_ok = (o0 > 0 && count_nuls(out, o0) == 0 && w27_gmc_count_sub(out, o0, kind == 2 ? p_sd : p_ok1, kind == 2 ? l_sd : l_ok1, ctx) >= 1 && w27_gmc_count_sub(out, o0, p_err, l_err, ctx) == 0) ? 1 : 0 in
  let c0_cf = (o0 > 0 && count_nuls(out, o0) == 0 && w27_gmc_count_sub(out, o0, p_cf, l_cf, ctx) >= 1) ? 1 : 0 in let o1 = reap_one(p1v, get64(fds, 8), out, 8192, mem) in
  let c1_ok = (o1 > 0 && count_nuls(out, o1) == 0 && w27_gmc_count_sub(out, o1, kind == 2 ? p_sd : p_ok1, kind == 2 ? l_sd : l_ok1, ctx) >= 1 && w27_gmc_count_sub(out, o1, p_err, l_err, ctx) == 0) ? 1 : 0 in
  let c1_cf = (o1 > 0 && count_nuls(out, o1) == 0 && w27_gmc_count_sub(out, o1, p_cf, l_cf, ctx) >= 1) ? 1 : 0 in let o2 = reap_one(p2v, get64(fds, 16), out, 8192, mem) in
  let c2_ok = (o2 > 0 && count_nuls(out, o2) == 0 && w27_gmc_count_sub(out, o2, kind == 2 ? p_sd : p_ok1, kind == 2 ? l_sd : l_ok1, ctx) >= 1 && w27_gmc_count_sub(out, o2, p_err, l_err, ctx) == 0) ? 1 : 0 in
  let c2_cf = (o2 > 0 && count_nuls(out, o2) == 0 && w27_gmc_count_sub(out, o2, p_cf, l_cf, ctx) >= 1) ? 1 : 0 in let o3 = reap_one(p3v, get64(fds, 24), out, 8192, mem) in
  let c3_ok = (o3 > 0 && count_nuls(out, o3) == 0 && w27_gmc_count_sub(out, o3, kind == 2 ? p_sd : p_ok1, kind == 2 ? l_sd : l_ok1, ctx) >= 1 && w27_gmc_count_sub(out, o3, p_err, l_err, ctx) == 0) ? 1 : 0 in
  let c3_cf = (o3 > 0 && count_nuls(out, o3) == 0 && w27_gmc_count_sub(out, o3, p_cf, l_cf, ctx) >= 1) ? 1 : 0 in let n_ok = c0_ok + c1_ok + c2_ok + c3_ok in let n_cf = c0_cf + c1_cf + c2_cf + c3_cf in
  kind == 1 ? ((n_ok == 1 && n_cf == 3) ? 1 : 0) : (n_ok == 4 ? 1 : 0);

/// Writes a temporary diagnostic fixture file.
effect(openat,read,write,close,pipe2,dup2,fork,execve,wait4,mmap,exit_group,mkdirat,time,socket,bind,connect,fsync,net_tcp,net_udp) fn write_d_file(base:int, blen:int, idx:int, fp:int, fb:int, ctx:int) -> int =
  let _p = build_d_path(fp, base, blen, idx, ctx) in let o = put_gs_fn_a(fb, 0) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(fb, o, 48 + idx) in let o = put_gs_fn_b(fb, o) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(fb, o, 48 + idx) in let o = put_gs_fn_c(fb, o) in
  w27_gmc_write_file(fp + (_p & 0), fb, o, ctx);

/// Runs negative stress tests for land validation.
effect(openat,read,write,close,pipe2,dup2,fork,execve,wait4,mmap,exit_group,mkdirat,time,socket,bind,connect,fsync,net_tcp,net_udp) fn run_stress_land_neg(mem:int, base:int, blen:int, ctx:int) -> int =
  let argv = mem + 1024 in let envp = mem + 1088 in let req = mem + 4096 in let out = mem + 8192 in let fb = mem + 78400 in let land = mem + 78728 in let mcp = mem + 78856 in let txlog = mem + 79400 in
  let lkfile = mem + 79600 in let a_tx = mem + 79992 in let _l0 = put64(argv, 0, land) in let _l1 = put64(argv, 8, a_tx) in let _l2 = put64(argv, 16, txlog) in let _l3 = put64(argv, 24, 0) in
  let _ld = (_l0 + _l1 + _l2 + _l3) & 0 in let pl1 = mem + 80100 in let pl2 = mem + 80228 in let pl1_l = put_pat_land1(pl1) in let pl2_l = put_pat_land2(pl2) in
  let ol1 = w27_gmc_run_child(land, argv + _ld, envp, req, 0, out, 8192, mem) in
  (ol1 <= 0 || w27_gmc_count_sub(out, ol1, pl1, pl1_l, ctx) < 1) ? w27_gmc_fx_exit(1) :
  let ol2 = w27_gmc_run_child(land, argv + _ld, envp, req, 0, out, 8192, mem) in
  (ol2 <= 0 || w27_gmc_count_sub(out, ol2, pl2, pl2_l, ctx) < 1) ? w27_gmc_fx_exit(1) :
  let sllen = put_stale_pid(fb, 0) in let _wl = w27_gmc_write_file(lkfile, fb, sllen, ctx) in let ol3 = w27_gmc_run_child(land, argv + _ld + (_wl & 0), envp, req, 0, out, 8192, mem) in
  (ol3 <= 0 || w27_gmc_count_sub(out, ol3, pl2, pl2_l, ctx) < 1) ? w27_gmc_fx_exit(1) :
  let _g0 = put64(argv, 0, mcp) in let _g1 = put64(argv, 8, 0) in let _gd = (_g0 + _g1) & 0 in let pgs = mem + 80400 in let pdr = mem + 80464 in let per = mem + 80528 in let pgs_l = put_pat_gsd_sock(pgs) in
  let pdr_l = put_pat_direct(pdr) in let per_l = put_pat_error(per) in let rg = put_req_gsd_status(req, 0) in let og = w27_gmc_run_child(mcp, argv + _gd, envp, req, rg, out, 8192, mem) in
  (og <= 0 || count_nuls(out, og) != 0 || w27_gmc_count_sub(out, og, pgs, pgs_l, ctx) < 1 || w27_gmc_count_sub(out, og, pdr, pdr_l, ctx) < 1) ? w27_gmc_fx_exit(1) :
  let rn1 = put_neg1_c(req, w22_gs_mcp_gmc_ci_gate_4e9518_copy_b(req, put_neg1_b(req, put_sc_a(req, 0)), base, blen, ctx)) in let on1 = w27_gmc_run_child(mcp, argv + _gd, envp, req, rn1, out, 8192, mem) in
  (on1 <= 0 || count_nuls(out, on1) != 0 || w27_gmc_count_sub(out, on1, per, per_l, ctx) < 1) ? w27_gmc_fx_exit(1) :
  let rn2 = put_neg2_c(req, w22_gs_mcp_gmc_ci_gate_4e9518_copy_b(req, put_neg2_b(req, put_sc_a(req, 0)), base, blen, ctx)) in let on2 = w27_gmc_run_child(mcp, argv + _gd, envp, req, rn2, out, 8192, mem) in
  (on2 <= 0 || count_nuls(out, on2) != 0 || w27_gmc_count_sub(out, on2, per, per_l, ctx) < 1) ? w27_gmc_fx_exit(1) :
  let mlen = put_msg_stress_ok(fb, 0) in let _wr = w27_gmc_fx_write(1, fb, mlen) in
  w27_gmc_fx_exit(0 + (_wr & 0));

/// Runs stress tests for DAG query operations.
effect(openat,read,write,close,pipe2,dup2,fork,execve,wait4,mmap,exit_group,mkdirat,time,socket,bind,connect,fsync,net_tcp,net_udp) fn run_stress_dag_q(mem:int, base:int, blen:int, ctx:int) -> int =
  let argv = mem + 1024 in let envp = mem + 1088 in let req = mem + 4096 in let out = mem + 8192 in let dag = mem + 78600 in let mcp = mem + 78856 in let sdir = mem + 79000 in let mdir = mem + 79200 in
  let _c0 = put64(argv, 0, dag) in let _c1 = put64(argv, 8, mem + 79832) in let _c2 = put64(argv, 16, sdir) in let _c3 = put64(argv, 24, mem + 79864) in let _c4 = put64(argv, 32, mem + 79896) in
  let _c5 = put64(argv, 40, mem + 79928) in let _c6 = put64(argv, 48, 0) in let odc = w27_gmc_run_child(dag, argv + ((_c0+_c1+_c2+_c3+_c4+_c5+_c6) & 0), envp, req, 0, out, 8192, mem) in
  odc < 0 ? w27_gmc_fx_exit(1) :
  let _t0 = put64(argv, 0, dag) in let _t1 = put64(argv, 8, mem + 79960) in let _t2 = put64(argv, 16, sdir) in let _t3 = put64(argv, 24, mdir) in let _t4 = put64(argv, 32, 0) in
  let omat = w27_gmc_run_child(dag, argv + ((_t0+_t1+_t2+_t3+_t4) & 0), envp, req, 0, out, 8192, mem) in
  omat < 0 ? w27_gmc_fx_exit(1) :
  let _q0 = put64(argv, 0, mcp) in let _q1 = put64(argv, 8, 0) in let ok_q = run_par4(mem, mcp, argv + ((_q0+_q1) & 0), envp, base, blen, 2, ctx) in
  ok_q != 1 ? w27_gmc_fx_exit(1) :
  run_stress_land_neg(mem, base, blen, ctx);

/// Runs the full parallel CI gate stress suite.
effect(openat,read,write,close,pipe2,dup2,fork,execve,wait4,mmap,exit_group,mkdirat,time,socket,bind,connect,fsync,net_tcp,net_udp) fn run_stress(mem:int) -> int =
  let ctx = mem + 74000 in let ts = mem + 78000 in let _ck = fx_clock_mono(ts) in let base = mem + 78064 in let blen = put_hex8(base, put_stress_prefix(base), (get64(ts, 0 + (_ck & 0)) * 1000003) ^ get64(ts, 8)) in
  let _bz = w22_gs_mcp_gmc_ci_gate_4e9518_pz(base, blen) in let _mk = w27_gmc_fx_mkdir(base + (_bz & 0)) in let _f0 = write_d_file(base, blen + (_mk & 0), 0, mem + 78200, mem + 78400, ctx) in
  let _f1 = write_d_file(base, blen, 1, mem + 78200, mem + 78400, ctx) in let _f2 = write_d_file(base, blen, 2, mem + 78200, mem + 78400, ctx) in let _f3 = write_d_file(base, blen, 3, mem + 78200, mem + 78400, ctx) in
  let _dp = put_dag_path(mem + 78600) in let _lp = put_land_path(mem + 78728) in let _mp = put_mcp_path(mem + 78856) in let _sd = build_path_s(mem + 79000, base, blen, 0, ctx) in
  let _md = build_path_s(mem + 79200, base, blen, 1, ctx) in let _tx = build_path_s(mem + 79400, base, blen, 2, ctx) in let _lk = build_path_s(mem + 79600, base, blen, 3, ctx) in let _ai = put_a_init(mem + 79800) in
  let _ad = put_a_dag_commit(mem + 79832) in let _ap = put_a_parent(mem + 79864) in let _an = put_a_none(mem + 79896) in let _aj = put_a_json(mem + 79928) in let _am = put_a_mat(mem + 79960) in
  let _at = put_a_txlog(mem + 79992) in let argv = mem + 1024 in let envp = mem + 1088 in let _e0 = put64(envp, 0, 0) in let _i0 = put64(argv, 0, mem + 78600 + (_dp & 0)) in
  let _i1 = put64(argv, 8, mem + 79800 + (_ai & 0)) in let _i2 = put64(argv, 16, mem + 79000 + (_sd & 0)) in let _i3 = put64(argv, 24, 0) in
  let _d1 = (_f0+_f1+_f2+_f3+_lp+_md+_tx+_lk+_ad+_ap+_an+_aj+_am+_at+_e0+_i0+_i1+_i2+_i3) & 0 in let oi = w27_gmc_run_child(mem + 78600, argv + _d1, envp, mem + 4096, 0, mem + 8192, 8192, mem) in
  oi < 0 ? w27_gmc_fx_exit(1) :
  let _m0 = put64(argv, 0, mem + 78856 + (_mp & 0)) in let _m1 = put64(argv, 8, 0) in let _md0 = (_m0 + _m1) & 0 in let ok_c = run_par4(mem, mem + 78856, argv + _md0, envp, base, blen, 0, ctx) in
  ok_c != 1 ? w27_gmc_fx_exit(1) :
  let ok_r = run_par4(mem, mem + 78856, argv + _md0, envp, base, blen, 1, ctx) in
  ok_r != 1 ? w27_gmc_fx_exit(1) :
  run_stress_dag_q(mem, base, blen, ctx);


// === V46: mcp-handshake mode (monolithic gs_mcp_stdio.elf contract) ===

/// Stores usr mcp path.
fn put_usr_mcp_path(b:int) -> int =
  let o = 0 in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 47, 117, 115, 114, 47, 108, 111, 99) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 97, 108, 47, 108, 105, 98, 101, 120) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 101, 99, 47, 103, 115, 47, 103, 115) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 95, 109, 99, 112, 95, 115, 116, 100) in let o = p1_pack8(b, o, 112615740043113, 6) in
  w22_gs_mcp_gmc_ci_gate_4e9518_pz(b, o);

/// Stores req mcp handshake.
fn put_req_mcp_handshake(b:int, o:int) -> int =
  // {"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}\n
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 123, 34, 106, 115, 111, 110, 114, 112) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 99, 34, 58, 34, 50, 46, 48, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 44, 34, 105, 100, 34, 58, 49, 44) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 109, 101, 116, 104, 111, 100, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 58, 34, 105, 110, 105, 116, 105, 97) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 108, 105, 122, 101, 34, 44, 34, 112) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 97, 114, 97, 109, 115, 34, 58, 123) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 125) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 125) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 10) in
  // {"jsonrpc":"2.0","id":2,"method":"ping","params":{}}\n
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 123, 34, 106, 115, 111, 110, 114, 112) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 99, 34, 58, 34, 50, 46, 48, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 44, 34, 105, 100, 34, 58, 50, 44) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 109, 101, 116, 104, 111, 100, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 58, 34, 112, 105, 110, 103, 34, 44) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 112, 97, 114, 97, 109, 115, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 58) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 123) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 125) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 125) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 10) in
  // {"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"gsd_status","arguments":{}}}\n
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 123, 34, 106, 115, 111, 110, 114, 112) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 99, 34, 58, 34, 50, 46, 48, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 44, 34, 105, 100, 34, 58, 51, 44) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 109, 101, 116, 104, 111, 100, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 58, 34, 116, 111, 111, 108, 115, 47) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 99, 97, 108, 108, 34, 44, 34, 112) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 97, 114, 97, 109, 115, 34, 58, 123) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 34, 110, 97, 109, 101, 34, 58, 34) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 103, 115, 100, 95, 115, 116, 97, 116) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 117, 115, 34, 44, 34, 97, 114, 103) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 117, 109, 101, 110, 116, 115, 34, 58) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 123) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 125) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 125) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 125) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 10) in
  o;

/// Stores pat id n.
fn put_pat_id_n(b:int, d:int) -> int =
  let o = 0 in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 34) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 105) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 100) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 34) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 58) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, d) in
  o;

/// Stores msg hs ok.
fn put_msg_hs_ok(b:int, o:int) -> int =
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 77, 67, 80, 95, 72, 65, 78, 68) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p8(b, o, 83, 72, 65, 75, 69, 61, 80, 65) in
  let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 83) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 83) in let o = w22_gs_mcp_gmc_ci_gate_4e9518_p1(b, o, 10) in
  o;

/// Performs and verifies the MCP protocol handshake.
effect(openat,read,write,close,pipe2,dup2,fork,execve,wait4,mmap,exit_group,mkdirat,time,socket,bind,connect,fsync,net_tcp,net_udp) fn run_mcp_handshake(mem:int, target:int) -> int =
  let argv = mem + 1024 in let envp = mem + 1088 in let req = mem + 4096 in let out = mem + 8192 in let p1b = mem + 73728 in let p2b = mem + 73792 in let p3b = mem + 73856 in let p4b = mem + 73920 in
  let ctx = mem + 74000 in let msg = mem + 74200 in let _v0 = put64(argv, 0, target) in let _v1 = put64(argv, 8, 0) in let _e0 = put64(envp, 0, 0) in let _d = (_v0 + _v1 + _e0) & 0 in
  let rlen = put_req_mcp_handshake(req, 0) in let olen = w27_gmc_run_child(target, argv + _d, envp, req, rlen, out, 65536, mem) in
  olen <= 0 ? w27_gmc_fx_exit(1) :
  let nuls = count_nuls(out, olen) in let l1 = put_pat_id_n(p1b, 49) in let l2 = put_pat_id_n(p2b, 50) in let l3 = put_pat_id_n(p3b, 51) in let l4 = put_pat_gsd_sock(p4b) in
  let ok = (nuls == 0 && w27_gmc_count_sub(out, olen, p1b, l1, ctx) >= 1 && w27_gmc_count_sub(out, olen, p2b, l2, ctx) >= 1 && w27_gmc_count_sub(out, olen, p3b, l3, ctx) >= 1 && w27_gmc_count_sub(out, olen, p4b, l4, ctx) >= 1) ? 1 : 0 in
  ok == 1 ?
    let mlen = put_msg_hs_ok(msg, 0) in let _wr = w27_gmc_fx_write(1, msg, mlen) in
    w27_gmc_fx_exit(0 + (_wr & 0))
  : w27_gmc_fx_exit(1);

/// Dispatches handshake test mode.
effect(openat,read,write,close,pipe2,dup2,fork,execve,wait4,mmap,exit_group,mkdirat,time,socket,bind,connect,fsync,net_tcp,net_udp) fn dispatch_h(ac:int, mem:int) -> int =
  let _t = put_usr_mcp_path(mem) in let target = ac == 3 ? cli_argv_ptr(2) : (mem + (_t & 0)) in
  run_mcp_handshake(mem, target);

/// Dispatches stress test mode.
effect(openat,read,write,close,pipe2,dup2,fork,execve,wait4,mmap,exit_group,mkdirat,time,socket,bind,connect,fsync,net_tcp,net_udp) fn dispatch_s(ac:int, mem:int) -> int =
  let _t = put_gmc_path(mem) in let target = ac == 3 ? cli_argv_ptr(2) : (mem + (_t & 0)) in
  run_slot50(mem, target);

/// Dispatches gate verification mode.
effect(openat,read,write,close,pipe2,dup2,fork,execve,wait4,mmap,exit_group,mkdirat,time,socket,bind,connect,fsync,net_tcp,net_udp) fn dispatch_g(ac:int, mem:int) -> int =
  let _t = put_mcp_path(mem) in let target = ac == 3 ? cli_argv_ptr(2) : (mem + (_t & 0)) in
  run_gsd1_persist(mem, target);

/// Entry point for gs_mcp_gmc_ci_gate CLI.
effect(openat,read,write,close,pipe2,dup2,fork,execve,wait4,mmap,exit_group,mkdirat,time,socket,bind,connect,fsync,net_tcp,net_udp) fn main() -> int =
  let ac = cli_argc() in
  (ac < 2 || ac > 3) ? w27_gmc_fx_exit(2) :
  let m = mode_id(cli_argv_ptr(1)) in
  m == 0 ? w27_gmc_fx_exit(2) :
  let mem = w27_gmc_fx_mmap(131072) in
  m == 1 ? dispatch_s(ac, mem) : m == 2 ? dispatch_g(ac, mem) : m == 3 ? run_stress(mem) : dispatch_h(ac, mem);
