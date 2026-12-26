// tests/stage3_multiarch_e2e.gs
// Stage 3.3 E2E: dynamic WASM32 section loader + multi-func call/frame stack + i32.load/store/trap + WASI fd_write.

effect(mmap) fn b_u8(p:int, off:int, v:int) -> int = buf_set_byte(p, off, v & 255);
effect(mmap) fn b_r8(p:int, off:int) -> int = buf_byte(p, off) & 255;
effect(mmap) fn b_u16le(p:int, off:int, v:int) -> int =
  let _0 = b_u8(p, off, v) in b_u8(p, off + 1, v >> 8);
effect(mmap) fn b_u32le(p:int, off:int, v:int) -> int =
  let _0 = b_u16le(p, off, v) in b_u16le(p, off + 2, v >> 16);
effect(mmap) fn b_r32le(p:int, off:int) -> int =
  b_r8(p, off) | (b_r8(p, off + 1) << 8) | (b_r8(p, off + 2) << 16) | (b_r8(p, off + 3) << 24);
effect(mmap) fn b_u64le(p:int, off:int, v:int) -> int =
  let _0 = b_u32le(p, off, v) in b_u32le(p, off + 4, v >> 32);
effect(mmap) fn b_r64le(p:int, off:int) -> int =
  b_r8(p, off) | (b_r8(p, off + 1) << 8) | (b_r8(p, off + 2) << 16) | (b_r8(p, off + 3) << 24) |
  (b_r8(p, off + 4) << 32) | (b_r8(p, off + 5) << 40) | (b_r8(p, off + 6) << 48) | (b_r8(p, off + 7) << 56);

fn wasm_linmem_ok(addr:int, width:int, cap:int) -> int =
  ((addr >= 0) && (width > 0) && (addr <= cap) && (width <= (cap - addr))) ? 1 : 0;

effect(mmap)
fn wasm_sec_step(mod:int, mlen:int, st:int) -> int =
  (b_r64le(st, 16) != 0) ? 0 :
  let pos = b_r64le(st, 0) in
  (pos >= mlen) ? b_u64le(st, 16, 2) :
  let sid = b_r8(mod, pos) in
  let ssz = b_r8(mod, pos + 1) in
  let nxt = pos + 2 + ssz in
  (nxt > mlen) ? b_u64le(st, 16, 3) :
  (sid == 10) ? (
    let cpos = pos + 2 in
    let fcnt = b_r8(mod, cpos) in
    let bsz = b_r8(mod, cpos + 1) in
    let ldecl = b_r8(mod, cpos + 2) in
    let lskip = (ldecl == 0) ? 1 : (1 + ldecl * 2) in
    let boff = cpos + 2 + lskip in
    let blen = bsz - lskip in
    let _o = b_u64le(st, 8, (boff << 32) | (blen & 4294967295)) in
    (fcnt >= 1 && blen > 0 && boff + blen <= mlen) ? b_u64le(st, 16, 1) : b_u64le(st, 16, 4)
  ) : b_u64le(st, 0, nxt);

effect(mmap)
fn wasm_find_code_body(mod:int, mlen:int, st:int) -> int =
  (mlen < 8 || b_r8(mod, 0) != 0 || b_r8(mod, 1) != 97 || b_r8(mod, 2) != 115 ||
   b_r8(mod, 3) != 109 || b_r32le(mod, 4) != 1) ? -1 :
  let _0 = b_u64le(st, 0, 8) in let _1 = b_u64le(st, 8, 0) in let _2 = b_u64le(st, 16, 0) in
  let _s0 = wasm_sec_step(mod, mlen, st) in let _s1 = wasm_sec_step(mod, mlen, st) in
  let _s2 = wasm_sec_step(mod, mlen, st) in let _s3 = wasm_sec_step(mod, mlen, st) in
  let _s4 = wasm_sec_step(mod, mlen, st) in let _s5 = wasm_sec_step(mod, mlen, st) in
  let _s6 = wasm_sec_step(mod, mlen, st) in let _s7 = wasm_sec_step(mod, mlen, st) in
  (b_r64le(st, 16) != 1) ? -1 : b_r64le(st, 8);

effect(mmap)
fn load_w32_full_module(m:int) -> int =
  let _0 = b_u32le(m, 0, 1836278016) in
  let _4 = b_u32le(m, 4, 1) in
  let _8 = b_u32le(m, 8, 1610679809) in
  let _12 = b_u32le(m, 12, 2130804481) in
  let _16 = b_u32le(m, 16, 66051) in
  let _20 = b_u32le(m, 20, 100731399) in
  let _24 = b_u32le(m, 24, 1601009011) in
  let _28 = b_u32le(m, 28, 28532) in
  let _32 = b_u32le(m, 32, 721497354) in
  let _36 = b_u32le(m, 36, 1098842625) in
  let _40 = b_u32le(m, 40, 1090593024) in
  let _44 = b_u32le(m, 44, 33693953) in
  let _48 = b_u32le(m, 48, 541066048) in
  let _52 = b_u32le(m, 52, 1241522178) in
  let _56 = b_u32le(m, 56, 18874637) in
  let _60 = b_u32le(m, 60, 560595488) in
  let _64 = b_u32le(m, 64, 1090658305) in
  let _68 = b_u32le(m, 68, 35744257) in
  let _72 = b_u32le(m, 72, 185270284) in
  let _76 = b_u8(m, 76, 32) in
  let _77 = b_u8(m, 77, 1) in
  let _78 = b_u8(m, 78, 11) in
  79;

// VM state layout at `st`:
//   [0]=pc, [8]=sp, [16]=done(0=run,1=ok,2=badop,3=oob), [24]=loop_pc, [32]=brk_pc,
//   [40]=l0, [48]=l1, [56]=l2, [64..191]=value stack (16 slots),
//   [192]=csp, [200..263]=call return PCs (8 frames), [264..327]=saved l0 per frame
effect(mmap)
fn vm_step(code:int, code_len:int, st:int, linmem:int, lmcap:int) -> int =
  (b_r64le(st, 16) != 0) ? 0 :
  let pc = b_r64le(st, 0) in
  (pc >= code_len) ? b_u64le(st, 16, 1) :
  let op = b_r8(code, pc) in
  let sp = b_r64le(st, 8) in
  (op == 65) ?
    let _p = b_u64le(st, 64 + sp * 8, b_r8(code, pc + 1)) in
    let _s = b_u64le(st, 8, sp + 1) in b_u64le(st, 0, pc + 2) :
  (op == 32) ?
    let idx = b_r8(code, pc + 1) in
    let _p = b_u64le(st, 64 + sp * 8, b_r64le(st, 40 + idx * 8)) in
    let _s = b_u64le(st, 8, sp + 1) in b_u64le(st, 0, pc + 2) :
  (op == 33) ?
    let idx = b_r8(code, pc + 1) in
    let _l = b_u64le(st, 40 + idx * 8, b_r64le(st, 64 + (sp - 1) * 8)) in
    let _s = b_u64le(st, 8, sp - 1) in b_u64le(st, 0, pc + 2) :
  (op == 106) ?
    let a = b_r64le(st, 64 + (sp - 2) * 8) in
    let b = b_r64le(st, 64 + (sp - 1) * 8) in
    let _p = b_u64le(st, 64 + (sp - 2) * 8, a + b) in
    let _s = b_u64le(st, 8, sp - 1) in b_u64le(st, 0, pc + 1) :
  (op == 74) ?
    let a = b_r64le(st, 64 + (sp - 2) * 8) in
    let b = b_r64le(st, 64 + (sp - 1) * 8) in
    let _p = b_u64le(st, 64 + (sp - 2) * 8, (a > b) ? 1 : 0) in
    let _s = b_u64le(st, 8, sp - 1) in b_u64le(st, 0, pc + 1) :
  (op == 40) ?
    let addr = b_r64le(st, 64 + (sp - 1) * 8) + b_r8(code, pc + 2) in
    (wasm_linmem_ok(addr, 4, lmcap) == 0) ? b_u64le(st, 16, 3) :
    let _p = b_u64le(st, 64 + (sp - 1) * 8, b_r32le(linmem, addr)) in
    b_u64le(st, 0, pc + 3) :
  (op == 54) ?
    let val = b_r64le(st, 64 + (sp - 1) * 8) in
    let addr = b_r64le(st, 64 + (sp - 2) * 8) + b_r8(code, pc + 2) in
    (wasm_linmem_ok(addr, 4, lmcap) == 0) ? b_u64le(st, 16, 3) :
    let _w = b_u32le(linmem, addr, val) in
    let _s = b_u64le(st, 8, sp - 2) in b_u64le(st, 0, pc + 3) :
  (op == 16) ? // call target_off (single-byte offset into multi-func code image, 1 arg -> l0)
    let csp = b_r64le(st, 192) in
    (csp >= 8) ? b_u64le(st, 16, 3) :
    let arg = b_r64le(st, 64 + (sp - 1) * 8) in
    let _sp = b_u64le(st, 8, sp - 1) in
    let _rpc = b_u64le(st, 200 + csp * 8, pc + 2) in
    let _sl0 = b_u64le(st, 264 + csp * 8, b_r64le(st, 40)) in
    let _nc = b_u64le(st, 192, csp + 1) in
    let _nl0 = b_u64le(st, 40, arg) in
    b_u64le(st, 0, b_r8(code, pc + 1)) :
  (op == 2) ? let _b = b_u64le(st, 32, 37) in b_u64le(st, 0, pc + 2) :
  (op == 3) ? let _l = b_u64le(st, 24, pc + 2) in b_u64le(st, 0, pc + 2) :
  (op == 13) ?
    let cond = b_r64le(st, 64 + (sp - 1) * 8) in
    let _s = b_u64le(st, 8, sp - 1) in
    let d = b_r8(code, pc + 1) in
    b_u64le(st, 0, (cond != 0) ? ((d == 1) ? b_r64le(st, 32) : b_r64le(st, 24)) : (pc + 2)) :
  (op == 12) ?
    let d = b_r8(code, pc + 1) in
    b_u64le(st, 0, (d == 0) ? b_r64le(st, 24) : b_r64le(st, 32)) :
  (op == 11) ? // end: if inside call frame (csp>0) return to caller, else advance/halt
    let csp = b_r64le(st, 192) in
    (csp > 0) ?
      let nc = csp - 1 in
      let _c = b_u64le(st, 192, nc) in
      let _rl = b_u64le(st, 40, b_r64le(st, 264 + nc * 8)) in
      b_u64le(st, 0, b_r64le(st, 200 + nc * 8)) :
    ((pc + 1 >= code_len) ? b_u64le(st, 16, 1) : b_u64le(st, 0, pc + 1)) :
  b_u64le(st, 16, 2);

effect(mmap) fn vm_run4(c:int, l:int, s:int, m:int, mc:int) -> int =
  let _0 = vm_step(c, l, s, m, mc) in let _1 = vm_step(c, l, s, m, mc) in
  let _2 = vm_step(c, l, s, m, mc) in vm_step(c, l, s, m, mc);
effect(mmap) fn vm_run16(c:int, l:int, s:int, m:int, mc:int) -> int =
  let _0 = vm_run4(c, l, s, m, mc) in let _1 = vm_run4(c, l, s, m, mc) in
  let _2 = vm_run4(c, l, s, m, mc) in vm_run4(c, l, s, m, mc);
effect(mmap) fn vm_run64(c:int, l:int, s:int, m:int, mc:int) -> int =
  let _0 = vm_run16(c, l, s, m, mc) in let _1 = vm_run16(c, l, s, m, mc) in
  let _2 = vm_run16(c, l, s, m, mc) in vm_run16(c, l, s, m, mc);
effect(mmap) fn vm_run256(c:int, l:int, s:int, m:int, mc:int) -> int =
  let _0 = vm_run64(c, l, s, m, mc) in let _1 = vm_run64(c, l, s, m, mc) in
  let _2 = vm_run64(c, l, s, m, mc) in vm_run64(c, l, s, m, mc);
effect(mmap) fn vm_run1024(c:int, l:int, s:int, m:int, mc:int) -> int =
  let _0 = vm_run256(c, l, s, m, mc) in let _1 = vm_run256(c, l, s, m, mc) in
  let _2 = vm_run256(c, l, s, m, mc) in vm_run256(c, l, s, m, mc);

effect(mmap)
fn wasm_exec_sum(code:int, clen:int, st:int, lm:int, lmc:int, n:int) -> int =
  let _0 = b_u64le(st, 0, 0) in let _1 = b_u64le(st, 8, 0) in
  let _2 = b_u64le(st, 16, 0) in let _3 = b_u64le(st, 192, 0) in
  let _4 = b_u64le(st, 40, n) in let _5 = b_u64le(st, 48, 0) in let _6 = b_u64le(st, 56, 0) in
  let _r0 = vm_run1024(code, clen, st, lm, lmc) in
  let _r1 = vm_run1024(code, clen, st, lm, lmc) in
  let _r2 = vm_run1024(code, clen, st, lm, lmc) in
  (b_r64le(st, 16) != 1) ? -1 : b_r64le(st, 64);

effect(mmap,write)
fn wasi_fd_write(lm:int, lmc:int, fd:int, iov:int, nwritten_off:int) -> int =
  (fd != 1 || wasm_linmem_ok(iov, 8, lmc) == 0 || wasm_linmem_ok(nwritten_off, 4, lmc) == 0) ? -1 :
  let base = b_r32le(lm, iov) in
  let len = b_r32le(lm, iov + 4) in
  (wasm_linmem_ok(base, len, lmc) == 0) ? -1 :
  let nw = sys_write(1, lm + base, len) in
  let _s = b_u32le(lm, nwritten_off, nw) in nw;

effect(mmap,write,exit_group)
fn main(argc:int) -> int =
  let mem = sys_mmap_rw(16384) in
  (mem <= 0) ? sys_exit(10) :
  // 1. Dynamic WASM32 section parser + sum_to(10)=55, sum_to(100)=5050
  let mod = mem in
  let mlen = load_w32_full_module(mod) in
  let info = wasm_find_code_body(mod, mlen, mem + 512) in
  (info <= 0) ? sys_exit(11) :
  let boff = info >> 32 in
  let blen = info & 4294967295 in
  (boff != 39 || blen != 40) ? sys_exit(12) :
  let st = mem + 1024 in
  let lm = mem + 4096 in
  (wasm_exec_sum(mod + boff, blen, st, lm, 256, 10) != 55) ? sys_exit(21) :
  (wasm_exec_sum(mod + boff, blen, st, lm, 256, 100) != 5050) ? sys_exit(22) :
  // 2. Multi-function `call` opcode + frame stack (zero Node):
  //    fn0 @ 0:  local.get 0; local.get 0; i32.add; i32.const 1; i32.add; end  (2*x+1)
  //    fn1 @ 9:  i32.const 10; call 0 (->21); call 0 (->43); end
  let mf = mem + 2048 in
  let _f0 = b_u8(mf, 0, 32) in let _f1 = b_u8(mf, 1, 0) in
  let _f2 = b_u8(mf, 2, 32) in let _f3 = b_u8(mf, 3, 0) in
  let _f4 = b_u8(mf, 4, 106) in
  let _f5 = b_u8(mf, 5, 65) in let _f6 = b_u8(mf, 6, 1) in
  let _f7 = b_u8(mf, 7, 106) in let _f8 = b_u8(mf, 8, 11) in
  let _g0 = b_u8(mf, 9, 65) in let _g1 = b_u8(mf, 10, 10) in
  let _g2 = b_u8(mf, 11, 16) in let _g3 = b_u8(mf, 12, 0) in
  let _g4 = b_u8(mf, 13, 16) in let _g5 = b_u8(mf, 14, 0) in
  let _g6 = b_u8(mf, 15, 11) in
  let _s0 = b_u64le(st, 0, 9) in let _s1 = b_u64le(st, 8, 0) in
  let _s2 = b_u64le(st, 16, 0) in let _s3 = b_u64le(st, 192, 0) in
  let _mr = vm_run64(mf, 16, st, lm, 256) in
  (b_r64le(st, 16) != 1 || b_r64le(st, 192) != 0 || b_r64le(st, 64) != 43) ? sys_exit(23) :
  // 3. OOB i32.load trap (done==3)
  let _oc0 = b_u8(mf, 0, 65) in let _oc1 = b_u8(mf, 1, 254) in
  let _oc2 = b_u8(mf, 2, 40) in let _oc3 = b_u8(mf, 3, 2) in let _oc4 = b_u8(mf, 4, 0) in
  let _o0 = b_u64le(st, 0, 0) in let _o1 = b_u64le(st, 8, 0) in
  let _o2 = b_u64le(st, 16, 0) in let _o3 = b_u64le(st, 192, 0) in
  let _or = vm_run4(mf, 5, st, lm, 256) in
  (b_r64le(st, 16) != 3) ? sys_exit(24) :
  // 4. WASI fd_write(1, iov, nwritten) -> "GS-WASM\n" (8 B)
  let _t0 = b_u8(lm, 64, 71) in let _t1 = b_u8(lm, 65, 83) in
  let _t2 = b_u8(lm, 66, 45) in let _t3 = b_u8(lm, 67, 87) in
  let _t4 = b_u8(lm, 68, 65) in let _t5 = b_u8(lm, 69, 83) in
  let _t6 = b_u8(lm, 70, 77) in let _t7 = b_u8(lm, 71, 10) in
  let _iv0 = b_u32le(lm, 0, 64) in let _iv1 = b_u32le(lm, 4, 8) in
  let nw = wasi_fd_write(lm, 256, 1, 0, 12) in
  (nw != 8 || b_r32le(lm, 12) != 8) ? sys_exit(25) :
  sys_exit(0);
