import "std/arena.gs"
import "std/exec.gs"
import "std/fs_io.gs"
import "std/test.gs"
// scripts/verify_servers_session_worker_gate.gs — Pure-GS zero-libc replacement for
// scripts/verify-servers-session-worker.py built on std/kit (Layer 2).
// Verifies kv_session.elf protocol fail-closed framing (5 cases), ELF64 headers,
// and SELFTEST (mode=5) parity vs kv_core.elf under env={}.
// Compiled on-demand to /tmp/verify_servers_session_worker_gate.elf (TRACKED_ELF_COUNT=7).

/// Perform p2 (effect: mmap).
effect(mmap) fn p2(b:int, o:int, c0:int, c1:int) -> int =
  let _0 = ksb(b, o, c0) in let _1 = ksb(b + (_0 & 0), o + 1, c1) in o + 2 + (_1 & 0);
/// Perform p4 (effect: mmap).
effect(mmap) fn p4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int =
  p2(b, p2(b, o, c0, c1), c2, c3);
/// Perform p8 (effect: mmap).
effect(mmap) fn p8(b:int, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  p4(b, p4(b, o, c0, c1, c2, c3), c4, c5, c6, c7);
/// Perform pz (effect: mmap).
effect(mmap) fn pz(b:int, o:int) -> int = let _0 = ksb(b, o, 0) in o + 1 + (_0 & 0);

effect(openat,read,write,close,proc,mmap,exit_group)
/// Run program prog with stdin inp[0..in_len) and capture output into out_buf.
fn kv_run_stdin(prog:int, inp:int, in_len:int, out_buf:int, out_cap:int, wrk:int) -> int =
  let pin = wrk in
  let pout = wrk + 16 in
  let av = wrk + 32 in
  let ep = wrk + 48 in
  let wst = wrk + 64 in
  let _p1 = k_fx_pipe2(pin, 0) in
  let _p2 = k_fx_pipe2(pout + (_p1 & 0), 0) in
  let _a0 = k_put_u64_le(av + (_p2 & 0), 0, prog) in
  let _a1 = k_put_u64_le(av + (_a0 & 0), 8, 0) in
  let _e0 = k_put_u64_le(ep + (_a1 & 0), 0, 0) in
  let _pre = (_p1 + _p2 + _a0 + _a1 + _e0) & 0 in
  let r_in = k_get_u32_le(pin, _pre) in
  let w_in = k_get_u32_le(pin, 4 + _pre) in
  let r_out = k_get_u32_le(pout, _pre) in
  let w_out = k_get_u32_le(pout, 4 + _pre) in
  let pid = k_fx_fork() in
  pid == 0 ?
    let _c1 = k_fx_close(w_in) in
    let _c2 = k_fx_close(r_out + (_c1 & 0)) in
    let _d1 = k_fx_dup2(r_in + (_c2 & 0), 0) in
    let _d2 = k_fx_dup2(w_out + (_d1 & 0), 1) in
    let _ex = k_fx_execve(prog, av + (_d2 & 0), ep) in
    k_fx_exit(127 + (_ex & 0)) :
  let _c3 = k_fx_close(r_in) in
  let _c4 = k_fx_close(w_out + (_c3 & 0)) in
  let _wr = in_len > 0 ? k_fx_write(w_in + (_c4 & 0), inp, in_len) : (_c4 & 0) in
  let _c5 = k_fx_close(w_in + (_wr & 0)) in
  let _rd = out_cap > 0 ? k_fx_read(r_out + (_c5 & 0), out_buf, out_cap) : (_c5 & 0) in
  let _c6 = k_fx_close(r_out + (_rd & 0)) in
  let _w = k_fx_wait4(pid, wst + (_c6 & 0), 0) in
  exec_decode_status(k_get_u32_le(wst, _w & 0));

effect(mmap)
/// Pack slot_count and flags into the session worker gate header buffer.
fn kv_pack_hdr(buf:int, slot_count:int, flags:int) -> int =
  let _0 = k_put_u32_le(buf, 0, slot_count) in
  let _1 = k_put_u32_le(buf, 4, flags) in
  8 + ((_0 + _1) & 0);

effect(openat,read,write,fstat,close,proc,mmap,exit_group)
/// Entry point verifying the server session worker gate.
fn main() -> int =
  let mem = k_fx_mmap(65536) in
  let st = mem in
  let out = mem + 64 in
  let scr = mem + 512 in
  let a = arena_init(mem + 1024, 49152) in
  let _ti = test_init(st) in
  let dir = arena_alloc(a + (_ti & 0), 64) in
  let d0 = p8(dir, 0, 101, 120, 97, 109, 112, 108, 101, 115) in
  let d1 = p8(dir, d0, 47, 115, 101, 114, 118, 101, 114, 115) in
  let d2 = p8(dir, d1, 45, 115, 101, 115, 115, 105, 111, 110) in
  let d3 = p8(dir, d2, 45, 119, 111, 114, 107, 101, 114, 47) in
  let sess = arena_alloc(a + (d3 & 0), 64) in
  let s0 = k_memcpy(sess, 0, dir, 0, d3) in
  let s1 = p8(sess, d3 + (s0 & 0), 107, 118, 95, 115, 101, 115, 115, 105) in
  let _se = pz(sess, p2(sess, p4(sess, s1, 111, 110, 46, 101), 108, 102)) in
  let core = arena_alloc(a + (_se & 0), 64) in
  let c0 = k_memcpy(core, 0, dir, 0, d3) in
  let c1 = p4(core, d3 + (c0 & 0), 107, 118, 95, 99) in
  let _ce = pz(core, p2(core, p4(core, c1, 111, 114, 101, 46), 101, 108)) in
  let _cf = pz(core, ksb(core, _ce - 1, 102)) in
  let nm = arena_alloc(a + (_cf & 0), 16) in
  let n0 = pz(nm, p4(nm, 0, 107, 118, 95, 102)) in
  let elfh = arena_alloc(a + (n0 & 0), 256) in
  let _hn = fs_read_all(sess, elfh, 128, scr) in
  let a1 = assert_eq(st + (_hn & 0), out, kb(elfh, 0), 127, nm) in
  let a2 = assert_eq(st + (a1 & 0), out, kb(elfh, 4), 2, nm) in
  let _hc = fs_read_all(core, elfh, 128, scr + (a2 & 0)) in
  let a3 = assert_eq(st + (_hc & 0), out, kb(elfh, 4), 2, nm) in
  let wrk = arena_alloc(a + (a3 & 0), 128) in
  let inp = arena_alloc(a, 512) in
  let r1 = arena_alloc(a, 512) in
  let r2 = arena_alloc(a, 512) in
  let p0 = pz(nm, p4(nm, 0, 101, 111, 102, 0)) in
  let t1 = assert_rc(st + (p0 & 0), out, kv_run_stdin(sess, inp, 0, r1, 256, wrk), 0, nm) in
  let _h1 = kv_pack_hdr(inp, 64, 0) in
  let p1 = pz(nm, p4(nm, 0, 116, 114, 110, 52)) in
  let t2 = assert_rc(st + ((_h1 + p1 + t1) & 0), out, kv_run_stdin(sess, inp, 4, r1, 256, wrk), 2, nm) in
  let _z1 = k_memset(inp, 8, 0, 100) in
  let p2n = pz(nm, p4(nm, 0, 116, 114, 112, 0)) in
  let t3 = assert_rc(st + ((_z1 + p2n + t2) & 0), out, kv_run_stdin(sess, inp, 108, r1, 256, wrk), 2, nm) in
  let _h2 = kv_pack_hdr(inp, 63, 0) in
  let p3 = pz(nm, p4(nm, 0, 115, 108, 111, 116)) in
  let t4 = assert_rc(st + ((_h2 + p3 + t3) & 0), out, kv_run_stdin(sess, inp, 8, r1, 256, wrk), 3, nm) in
  let _h3 = kv_pack_hdr(inp, 64, 1) in
  let p4n = pz(nm, p4(nm, 0, 102, 108, 97, 103)) in
  let t5 = assert_rc(st + ((_h3 + p4n + t4) & 0), out, kv_run_stdin(sess, inp, 8, r1, 256, wrk), 3, nm) in
  let _h4 = kv_pack_hdr(inp, 64, 0) in
  let _z2 = k_memset(inp, 8, 0, 256) in
  let _m5 = k_put_u32_le(inp, 8, 5) in
  let pn = pz(nm, p4(nm, 0, 115, 101, 108, 102)) in
  let t6 = assert_rc(st + ((_h4 + _z2 + _m5 + pn + t5) & 0), out, kv_run_stdin(sess, inp, 264, r1, 256, wrk), 0, nm) in
  let t7 = assert_rc(st + (t6 & 0), out, kv_run_stdin(core, inp, 264, r2, 256, wrk), 0, nm) in
  let t8 = assert_eq(st + (t7 & 0), out, k_get_u32_le(r1, 4), 0, nm) in
  let t9 = assert_eq(st + (t8 & 0), out, k_get_u32_le(r1, 8), 6, nm) in
  let t10 = assert_str_eq(st + (t9 & 0), out, r1, r2, 256, nm) in
  test_finish(st + (t10 & 0), out);
