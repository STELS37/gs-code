// Standalone pure-GS zero-libc parity & negative gate for gs-typed-ir/v1.
// Verifies GSF1->FNV-1a-64->GSR1 wire framing (5 payloads + 4 bad frames + tamper)
// and game_tick_crc_core.gs (4 vectors) under empty env={} with zero libc.
/// Reads an unsigned byte from buffer p at offset off.
fn tipg_ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
/// Writes byte v into buffer p at offset off.
fn poke_byte(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;
/// Reads a 32-bit little-endian integer from buffer p at offset off.
fn peek32(p:int, off:int) -> int = tipg_ub(p, off) | (tipg_ub(p, off + 1) << 8) | (tipg_ub(p, off + 2) << 16) | (tipg_ub(p, off + 3) << 24);
/// Reads a 64-bit little-endian integer from buffer p at offset off.
fn peek64(p:int, off:int) -> int = (peek32(p, off) & 4294967295) | ((peek32(p, off + 4) & 4294967295) << 32);
/// Writes a 32-bit little-endian integer v into buffer p at offset off.
fn poke32(p:int, off:int, v:int) -> int =
  let p1 = poke_byte(p, off, v) in
  let p2 = poke_byte(p1, off + 1, v >> 8) in
  let p3 = poke_byte(p2, off + 2, v >> 16) in
  poke_byte(p3, off + 3, v >> 24);
/// Writes a 64-bit little-endian integer v into buffer p at offset off.
fn poke64(p:int, off:int, v:int) -> int =
  let p1 = poke32(p, off, v) in poke32(p1, off + 4, v >> 32);

/// Updates 64-bit FNV-1a hash state with one byte at index i.
fn fnv64_step(h:int, i:int, addr:int) -> int = (h ^ tipg_ub(addr, i)) * 1099511628211;
/// Computes 64-bit FNV-1a hash over n bytes starting at addr.
fn w23_typed_ir_parity_gate_0be8ce_fnv1a_slice(addr:int, n:int) -> int = iterate(fnv64_step, n, (0 - 3750763034362895579), addr);

/// Processes one GSF1 memory frame and writes parity result into out_p.
fn handle_frame_mem(in_p:int, in_len:int, out_p:int) -> int =
  in_len < 8 ? 3 :
  peek32(in_p, 0) != 826692423 ? 3 :
  let plen = peek32(in_p, 4) in
  (plen < 0 || plen > 504 || in_len < 8 + plen) ? 3 :
  let h = w23_typed_ir_parity_gate_0be8ce_fnv1a_slice(in_p + 8, plen) in
  let o1 = poke32(out_p, 0, 827478855) in
  let o2 = poke32(o1, 4, plen) in
  let o3 = poke64(o2, 8, h) in
  0 + (o3 & 0);

/// Writes one generated sequence byte at index i during buffer fill.
fn fill_seq_step(st:int, i:int, args:int) -> int =
  let addr = peek64(args, 0) in
  let mul = peek64(args, 8) in
  let add = peek64(args, 16) in
  let u = poke_byte(addr, i, (i * mul + add) & 255) in
  st + (u & 0);
/// Fills buffer slice with deterministic linear congruential byte sequence.
fn fill_seq(base:int, off:int, n:int, mul:int, add:int) -> int =
  let a1 = poke64(base + 3072, 0, base + off) in
  let a2 = poke64(a1, 8, mul) in
  let a3 = poke64(a2, 16, add) in
  iterate(fill_seq_step, n, 0, a3);

/// Verifies GSF1 frame payload hash matches expected digest exp_h.
fn check_gsf1(base:int, plen:int, exp_h:int) -> int =
  let b1 = poke32(base, 0, 826692423) in
  let b2 = poke32(b1, 4, plen) in
  handle_frame_mem(b2, 8 + plen, base + 1024) != 0 ? 1 :
  peek32(base + 1024, 0) != 827478855 ? 2 :
  peek32(base + 1024, 4) != plen ? 3 :
  peek64(base + 1024, 8) != exp_h ? 4 : 0;

/// Truncates integer value to unsigned 32-bit range via bitmask.
fn tipg_u32(x:int) -> int = x & 4294967295;
/// Updates 32-bit FNV-1a hash state with one byte.
fn w23_typed_ir_parity_gate_0be8ce_fnv1a_byte(h:int, b:int) -> int = tipg_u32((tipg_u32(h) ^ (b & 255)) * 16777619);
/// Updates 32-bit FNV-1a hash state with a 32-bit word.
fn w23_typed_ir_parity_gate_0be8ce_fnv1a_u32(h:int, v:int) -> int = w23_typed_ir_parity_gate_0be8ce_fnv1a_byte(w23_typed_ir_parity_gate_0be8ce_fnv1a_byte(w23_typed_ir_parity_gate_0be8ce_fnv1a_byte(w23_typed_ir_parity_gate_0be8ce_fnv1a_byte(h, v & 255), (v >> 8) & 255), (v >> 16) & 255), (v >> 24) & 255);
/// Advances bounded coordinate mod 1000 by signed delta.
fn w23_typed_ir_parity_gate_0be8ce_step_coord(pos:int, delta:int) -> int = (pos + 1000 + (delta % 1000)) % 1000;
/// Computes one deterministic game tick transition step for parity verification.
fn w23_typed_ir_parity_gate_0be8ce_game_tick_step(sh:int, dir:int, dt:int) -> int =
  w23_typed_ir_parity_gate_0be8ce_fnv1a_u32(w23_typed_ir_parity_gate_0be8ce_fnv1a_u32(w23_typed_ir_parity_gate_0be8ce_fnv1a_u32(w23_typed_ir_parity_gate_0be8ce_fnv1a_u32(sh,
    w23_typed_ir_parity_gate_0be8ce_step_coord(sh % 1000, ((dir & 3) - 1) * (dt & 63))),
    w23_typed_ir_parity_gate_0be8ce_step_coord((sh >> 10) % 1000, (((dir >> 2) & 3) - 1) * (dt & 63))),
    (sh >> 20) & 4095), dt & 255);

/// Writes the typed-IR parity PASS line to stdout.
effect(write, mem) fn emit_pass(base:int) -> int =
  let p = poke64(base + 2048, 0, 6000800463372632400) in
  let p = poke64(p, 8, 5272945803212182573) in
  let p = poke64(p, 16, 5128831770565815634) in
  let p = poke_byte(poke_byte(poke_byte(poke_byte(poke_byte(poke_byte(poke_byte(p, 24, 83), 25, 45), 26, 71), 27, 65), 28, 84), 29, 69), 30, 10) in
  sys_write(1, p, 31) != 31 ? 4 : 0;

/// CLI entry point executing typed-IR frame and tick parity checks.
effect(mmap, write, exit_group, mem) fn main(argc:int) -> int =
  let base = sys_mmap_rw(8192) in
  base <= 0 ? sys_exit(1) :
  check_gsf1(base, 0, (0 - 3750763034362895579)) != 0 ? sys_exit(11) :
  let h0 = poke_byte(base, 8, 104) in
  let h1 = poke_byte(h0, 9, 101) in
  let h2 = poke_byte(h1, 10, 108) in
  let h3 = poke_byte(h2, 11, 108) in
  let h4 = poke_byte(h3, 12, 111) in
  check_gsf1(base, 5, (0 - 6615550055289275125)) != 0 ? sys_exit(12) :
  let t0 = poke_byte(base, 12, 112) in
  check_gsf1(base, 5, (0 - 6615550055289275125)) == 0 ? sys_exit(13) :
  check_gsf1(base, 5, (0 - 6615535761638108382)) != 0 ? sys_exit(14) :
  let q1 = fill_seq(base, 8, 64, 37, 13) in
  check_gsf1(base, 64, 57068293282256741) != 0 ? sys_exit(15) :
  let q2 = fill_seq(base, 8, 256, 73, 19) in
  check_gsf1(base, 256, 3409783955105416997) != 0 ? sys_exit(16) :
  let q3 = fill_seq(base, 8, 504, 131, 7) in
  check_gsf1(base, 504, (0 - 6286254801477620827)) != 0 ? sys_exit(17) :
  handle_frame_mem(base, 5, base + 1024) != 3 ? sys_exit(21) :
  let b1 = poke32(poke32(base, 0, 558121282), 4, 0) in
  handle_frame_mem(base, 8, base + 1024) != 3 ? sys_exit(22) :
  let b2 = poke32(poke32(base, 0, 826692423), 4, 10) in
  handle_frame_mem(base, 13, base + 1024) != 3 ? sys_exit(23) :
  let b3 = poke32(poke32(base, 0, 826692423), 4, 505) in
  handle_frame_mem(base, 512, base + 1024) != 3 ? sys_exit(24) :
  w23_typed_ir_parity_gate_0be8ce_game_tick_step(0, 0, 16) != 3462407424 ? sys_exit(31) :
  w23_typed_ir_parity_gate_0be8ce_game_tick_step(12345, 5, 16) != 1441552903 ? sys_exit(32) :
  w23_typed_ir_parity_gate_0be8ce_game_tick_step(3735928559, 9, 33) != 2616194037 ? sys_exit(33) :
  w23_typed_ir_parity_gate_0be8ce_game_tick_step(987654321, 15, 63) != 3319197524 ? sys_exit(34) :
  sys_exit(emit_pass(base));
