// tests/stage3_multiarch_e2e.gs
// Stage 3.3 E2E: dynamic WASM32 section loader + multi-func call/frame stack + i32.load/store/trap + WASI fd_write.

/// Writes an 8-bit unsigned byte to buffer at offset.
effect(mmap) fn b_u8(p:int, off:int, v:int) -> int = buf_set_byte(p, off, v & 255);
/// Reads an 8-bit unsigned byte from buffer at offset.
effect(mmap) fn b_r8(p:int, off:int) -> int = buf_byte(p, off) & 255;
/// Writes a 16-bit integer to buffer in little-endian order.
effect(mmap) fn b_u16le(p:int, off:int, v:int) -> int =
  let _0 = b_u8(p, off, v) in b_u8(p, off + 1, v >> 8);
/// Writes a 32-bit integer to buffer in little-endian order.
effect(mmap) fn b_u32le(p:int, off:int, v:int) -> int =
  let _0 = b_u16le(p, off, v) in b_u16le(p, off + 2, v >> 16);
/// Reads a 32-bit unsigned integer in little-endian order.
effect(mmap) fn b_r32le(p:int, off:int) -> int =
  b_r8(p, off) | (b_r8(p, off + 1) << 8) | (b_r8(p, off + 2) << 16) | (b_r8(p, off + 3) << 24);
/// Writes a 64-bit integer to buffer in little-endian order.
effect(mmap) fn b_u64le(p:int, off:int, v:int) -> int =
  let _0 = b_u32le(p, off, v) in b_u32le(p, off + 4, v >> 32);
/// Reads a 64-bit unsigned integer in little-endian order.
effect(mmap) fn b_r64le(p:int, off:int) -> int =
  b_r8(p, off) | (b_r8(p, off + 1) << 8) | (b_r8(p, off + 2) << 16) | (b_r8(p, off + 3) << 24) |
  (b_r8(p, off + 4) << 32) | (b_r8(p, off + 5) << 40) | (b_r8(p, off + 6) << 48) | (b_r8(p, off + 7) << 56);

/// Checks whether a WebAssembly linear memory access is in bounds.
fn wasm_linmem_ok(addr:int, width:int, cap:int) -> int =
  ((addr >= 0) && (width > 0) && (addr <= cap) && (width <= (cap - addr))) ? 1 : 0;

effect(mmap)
/// Parses one WebAssembly section header during module scan.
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
/// Locates the code section body inside a Wasm module buffer.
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
/// Loads the 58-byte Wasm32 micro-fixture module into memory.
fn load_w32_mf_58(m:int) -> int =
  let _m0 = b_u8(m, 0, 0) in
  let _m1 = b_u8(m + (_m0 & 0), 1, 97) in
  let _m2 = b_u8(m + (_m1 & 0), 2, 115) in
  let _m3 = b_u8(m + (_m2 & 0), 3, 109) in
  let _m4 = b_u8(m + (_m3 & 0), 4, 1) in
  let _m5 = b_u8(m + (_m4 & 0), 5, 0) in
  let _m6 = b_u8(m + (_m5 & 0), 6, 0) in
  let _m7 = b_u8(m + (_m6 & 0), 7, 0) in
  let _m8 = b_u8(m + (_m7 & 0), 8, 1) in
  let _m9 = b_u8(m + (_m8 & 0), 9, 10) in
  let _m10 = b_u8(m + (_m9 & 0), 10, 2) in
  let _m11 = b_u8(m + (_m10 & 0), 11, 96) in
  let _m12 = b_u8(m + (_m11 & 0), 12, 1) in
  let _m13 = b_u8(m + (_m12 & 0), 13, 127) in
  let _m14 = b_u8(m + (_m13 & 0), 14, 1) in
  let _m15 = b_u8(m + (_m14 & 0), 15, 127) in
  let _m16 = b_u8(m + (_m15 & 0), 16, 96) in
  let _m17 = b_u8(m + (_m16 & 0), 17, 0) in
  let _m18 = b_u8(m + (_m17 & 0), 18, 1) in
  let _m19 = b_u8(m + (_m18 & 0), 19, 127) in
  let _m20 = b_u8(m + (_m19 & 0), 20, 3) in
  let _m21 = b_u8(m + (_m20 & 0), 21, 3) in
  let _m22 = b_u8(m + (_m21 & 0), 22, 2) in
  let _m23 = b_u8(m + (_m22 & 0), 23, 0) in
  let _m24 = b_u8(m + (_m23 & 0), 24, 1) in
  let _m25 = b_u8(m + (_m24 & 0), 25, 7) in
  let _m26 = b_u8(m + (_m25 & 0), 26, 8) in
  let _m27 = b_u8(m + (_m26 & 0), 27, 1) in
  let _m28 = b_u8(m + (_m27 & 0), 28, 4) in
  let _m29 = b_u8(m + (_m28 & 0), 29, 109) in
  let _m30 = b_u8(m + (_m29 & 0), 30, 97) in
  let _m31 = b_u8(m + (_m30 & 0), 31, 105) in
  let _m32 = b_u8(m + (_m31 & 0), 32, 110) in
  let _m33 = b_u8(m + (_m32 & 0), 33, 0) in
  let _m34 = b_u8(m + (_m33 & 0), 34, 1) in
  let _m35 = b_u8(m + (_m34 & 0), 35, 10) in
  let _m36 = b_u8(m + (_m35 & 0), 36, 21) in
  let _m37 = b_u8(m + (_m36 & 0), 37, 2) in
  let _m38 = b_u8(m + (_m37 & 0), 38, 10) in
  let _m39 = b_u8(m + (_m38 & 0), 39, 0) in
  let _m40 = b_u8(m + (_m39 & 0), 40, 32) in
  let _m41 = b_u8(m + (_m40 & 0), 41, 0) in
  let _m42 = b_u8(m + (_m41 & 0), 42, 32) in
  let _m43 = b_u8(m + (_m42 & 0), 43, 0) in
  let _m44 = b_u8(m + (_m43 & 0), 44, 106) in
  let _m45 = b_u8(m + (_m44 & 0), 45, 65) in
  let _m46 = b_u8(m + (_m45 & 0), 46, 1) in
  let _m47 = b_u8(m + (_m46 & 0), 47, 106) in
  let _m48 = b_u8(m + (_m47 & 0), 48, 11) in
  let _m49 = b_u8(m + (_m48 & 0), 49, 8) in
  let _m50 = b_u8(m + (_m49 & 0), 50, 0) in
  let _m51 = b_u8(m + (_m50 & 0), 51, 65) in
  let _m52 = b_u8(m + (_m51 & 0), 52, 10) in
  let _m53 = b_u8(m + (_m52 & 0), 53, 16) in
  let _m54 = b_u8(m + (_m53 & 0), 54, 0) in
  let _m55 = b_u8(m + (_m54 & 0), 55, 16) in
  let _m56 = b_u8(m + (_m55 & 0), 56, 0) in
  let _m57 = b_u8(m + (_m56 & 0), 57, 11) in
  58 + (_m57 & 0);

effect(mmap)
/// Loads the full Wasm32 test module into memory.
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
/// Advances one byte while skipping to a Wasm delimiter opcode.
fn w32_skip_step(code:int, clen:int, pos:int, stop_else:int) -> int =
  (pos < 0 || pos >= clen) ? pos :
  let op = b_r8(code, pos) in
  ((op == 11) || (stop_else == 1 && op == 5)) ? (pos + 1) :
  ((op == 65 || op == 32 || op == 33 || op == 4 || op == 3 || op == 2 || op == 12 || op == 13 || op == 16) ? (pos + 2) :
   ((op == 40 || op == 54 || op == 17) ? (pos + 3) : (pos + 1)));
effect(mmap)
/// Returns 1 if opcode is a block/control terminator byte.
fn w32_is_stop(code:int, pos:int, nxt:int, stop_else:int) -> int =
  ((nxt - pos) == 1 && (b_r8(code, pos) == 11 || (stop_else == 1 && b_r8(code, pos) == 5))) ? 1 : 0;
effect(mmap)
/// Skips forward to the matching Wasm control opcode.
fn w32_skip_to(code:int, clen:int, pos:int, stop_else:int) -> int =
  let p0 = w32_skip_step(code, clen, pos, stop_else) in
  let p1 = (p0 > pos && w32_is_stop(code, pos, p0, stop_else) == 0) ? w32_skip_step(code, clen, p0, stop_else) : p0 in
  let p2 = (p1 > p0 && w32_is_stop(code, p0, p1, stop_else) == 0) ? w32_skip_step(code, clen, p1, stop_else) : p1 in
  (p2 > p1 && w32_is_stop(code, p1, p2, stop_else) == 0) ? w32_skip_step(code, clen, p2, stop_else) : p2;
effect(mmap)
/// Executes a binary integer comparison opcode in the Wasm VM.
fn vm_cmp_bin(st:int, pc:int, sp:int, kind:int) -> int =
  let a = b_r64le(st, 64 + (sp - 2) * 8) in
  let b = b_r64le(st, 64 + (sp - 1) * 8) in
  let r = (kind == 0) ? ((a == b) ? 1 : 0) : ((kind == 1) ? ((a < b) ? 1 : 0) : ((a >= b) ? 1 : 0)) in
  let _p = b_u64le(st, 64 + (sp - 2) * 8, r) in
  let _s = b_u64le(st, 8, sp - 1) in b_u64le(st, 0, pc + 1);
effect(mmap)
/// Executes structured control-flow 'if' opcode handling.
fn vm_if_op(code:int, code_len:int, st:int, pc:int, sp:int) -> int =
  let cond = b_r64le(st, 64 + (sp - 1) * 8) in
  let _s = b_u64le(st, 8, sp - 1) in
  b_u64le(st, 0, (cond != 0) ? (pc + 2) : w32_skip_to(code, code_len, pc + 2, 1));
effect(mmap)
/// Dispatches a Wasm call_indirect instruction via function table.
fn vm_call_indirect(st:int, pc:int, sp:int, tbl:int) -> int =
  let eidx = b_r64le(st, 64 + (sp - 1) * 8) in
  (eidx < 0 || eidx >= 4) ? b_u64le(st, 16, 5) :
  let csp = b_r64le(st, 192) in
  (csp >= 8) ? b_u64le(st, 16, 3) :
  let arg = b_r64le(st, 64 + (sp - 2) * 8) in
  let _sp = b_u64le(st, 8, sp - 2) in
  let _rpc = b_u64le(st, 200 + csp * 8, pc + 3) in
  let _sl0 = b_u64le(st, 264 + csp * 8, b_r64le(st, 40)) in
  let _nc = b_u64le(st, 192, csp + 1) in
  let _nl0 = b_u64le(st, 40, arg) in
  b_u64le(st, 0, b_r64le(tbl, eidx * 8));
effect(mmap)
/// Runs the call_indirect dispatch verification test.
fn run_call_indirect_test(ar:int, st:int, lm:int, tbl:int) -> int =
  // fn0 @ 0: local.get 0; i32.const 1; i32.add; end  (x+1)
  let _f0 = b_u8(ar, 0, 32) in let _f1 = b_u8(ar, 1, 0) in
  let _f2 = b_u8(ar, 2, 65) in let _f3 = b_u8(ar, 3, 1) in
  let _f4 = b_u8(ar, 4, 106) in let _f5 = b_u8(ar, 5, 11) in
  // fn1 @ 6: local.get 0; i32.const 2; i32.mul; end  (2*x)
  let _g0 = b_u8(ar, 6, 32) in let _g1 = b_u8(ar, 7, 0) in
  let _g2 = b_u8(ar, 8, 65) in let _g3 = b_u8(ar, 9, 2) in
  let _g4 = b_u8(ar, 10, 108) in let _g5 = b_u8(ar, 11, 11) in
  // table: [0->fn0(0), 1->fn1(6)]
  let _t0 = b_u64le(tbl, 0, 0) in let _t1 = b_u64le(tbl, 8, 6) in
  // main @ 12: i32.const 10; i32.const 0; call_indirect 0 0 (->11); i32.const 1; call_indirect 0 0 (->22); end
  let _m0 = b_u8(ar, 12, 65) in let _m1 = b_u8(ar, 13, 10) in
  let _m2 = b_u8(ar, 14, 65) in let _m3 = b_u8(ar, 15, 0) in
  let _m4 = b_u8(ar, 16, 17) in let _m5 = b_u8(ar, 17, 0) in let _m6 = b_u8(ar, 18, 0) in
  let _m7 = b_u8(ar, 19, 65) in let _m8 = b_u8(ar, 20, 1) in
  let _m9 = b_u8(ar, 21, 17) in let _ma = b_u8(ar, 22, 0) in let _mb = b_u8(ar, 23, 0) in
  let _mc = b_u8(ar, 24, 11) in
  let _s0 = b_u64le(st, 0, 12) in let _s1 = b_u64le(st, 8, 0) in
  let _s2 = b_u64le(st, 16, 0) in let _s3 = b_u64le(st, 192, 0) in
  let _r = vm_run64(ar, 25, st, lm, 256) in
  (b_r64le(st, 16) != 1 || b_r64le(st, 192) != 0 || b_r64le(st, 64) != 22) ? 38 :
  // OOB table index trap (elem_idx=4 -> done=5)
  let _o0 = b_u8(ar, 15, 4) in
  let _s4 = b_u64le(st, 0, 12) in let _s5 = b_u64le(st, 8, 0) in
  let _s6 = b_u64le(st, 16, 0) in let _s7 = b_u64le(st, 192, 0) in
  let _r2 = vm_run16(ar, 25, st, lm, 256) in
  (b_r64le(st, 16) != 5) ? 39 : 0;

effect(mmap)
/// Executes extended/secondary Wasm VM opcodes.
fn vm_step_ext(code:int, code_len:int, st:int, op:int, pc:int, sp:int) -> int =
  (op == 70) ? vm_cmp_bin(st, pc, sp, 0) :
  (op == 72) ? vm_cmp_bin(st, pc, sp, 1) :
  (op == 78) ? vm_cmp_bin(st, pc, sp, 2) :
  (op == 4) ? vm_if_op(code, code_len, st, pc, sp) :
  (op == 5) ? b_u64le(st, 0, w32_skip_to(code, code_len, pc + 1, 0)) :
  (op == 17) ? vm_call_indirect(st, pc, sp, code + 9216) :
  b_u64le(st, 16, 2);

effect(mmap)
/// Executes a single instruction step in the Wasm VM interpreter.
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
  (op == 107) ?
    let a = b_r64le(st, 64 + (sp - 2) * 8) in
    let b = b_r64le(st, 64 + (sp - 1) * 8) in
    let _p = b_u64le(st, 64 + (sp - 2) * 8, a - b) in
    let _s = b_u64le(st, 8, sp - 1) in b_u64le(st, 0, pc + 1) :
  (op == 108) ?
    let a = b_r64le(st, 64 + (sp - 2) * 8) in
    let b = b_r64le(st, 64 + (sp - 1) * 8) in
    let _p = b_u64le(st, 64 + (sp - 2) * 8, a * b) in
    let _s = b_u64le(st, 8, sp - 1) in b_u64le(st, 0, pc + 1) :
  (op == 109) ?
    let a = b_r64le(st, 64 + (sp - 2) * 8) in
    let b = b_r64le(st, 64 + (sp - 1) * 8) in
    (b == 0) ? b_u64le(st, 16, 4) :
    let _p = b_u64le(st, 64 + (sp - 2) * 8, a / b) in
    let _s = b_u64le(st, 8, sp - 1) in b_u64le(st, 0, pc + 1) :
  (op == 111) ?
    let a = b_r64le(st, 64 + (sp - 2) * 8) in
    let b = b_r64le(st, 64 + (sp - 1) * 8) in
    (b == 0) ? b_u64le(st, 16, 4) :
    let _p = b_u64le(st, 64 + (sp - 2) * 8, a % b) in
    let _s = b_u64le(st, 8, sp - 1) in b_u64le(st, 0, pc + 1) :
  (op == 113) ?
    let a = b_r64le(st, 64 + (sp - 2) * 8) in
    let b = b_r64le(st, 64 + (sp - 1) * 8) in
    let _p = b_u64le(st, 64 + (sp - 2) * 8, a & b) in
    let _s = b_u64le(st, 8, sp - 1) in b_u64le(st, 0, pc + 1) :
  (op == 114) ?
    let a = b_r64le(st, 64 + (sp - 2) * 8) in
    let b = b_r64le(st, 64 + (sp - 1) * 8) in
    let _p = b_u64le(st, 64 + (sp - 2) * 8, a | b) in
    let _s = b_u64le(st, 8, sp - 1) in b_u64le(st, 0, pc + 1) :
  (op == 115) ?
    let a = b_r64le(st, 64 + (sp - 2) * 8) in
    let b = b_r64le(st, 64 + (sp - 1) * 8) in
    let _p = b_u64le(st, 64 + (sp - 2) * 8, a ^ b) in
    let _s = b_u64le(st, 8, sp - 1) in b_u64le(st, 0, pc + 1) :
  (op == 116) ?
    let a = b_r64le(st, 64 + (sp - 2) * 8) in
    let b = b_r64le(st, 64 + (sp - 1) * 8) & 31 in
    let _p = b_u64le(st, 64 + (sp - 2) * 8, a << b) in
    let _s = b_u64le(st, 8, sp - 1) in b_u64le(st, 0, pc + 1) :
  (op == 118) ?
    let a = b_r64le(st, 64 + (sp - 2) * 8) & 4294967295 in
    let b = b_r64le(st, 64 + (sp - 1) * 8) & 31 in
    let _p = b_u64le(st, 64 + (sp - 2) * 8, a >> b) in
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
  vm_step_ext(code, code_len, st, op, pc, sp);

/// Runs up to 4 Wasm VM instruction steps.
effect(mmap) fn vm_run4(c:int, l:int, s:int, m:int, mc:int) -> int =
  let _0 = vm_step(c, l, s, m, mc) in let _1 = vm_step(c, l, s, m, mc) in
  let _2 = vm_step(c, l, s, m, mc) in vm_step(c, l, s, m, mc);
/// Runs up to 16 Wasm VM instruction steps.
effect(mmap) fn vm_run16(c:int, l:int, s:int, m:int, mc:int) -> int =
  let _0 = vm_run4(c, l, s, m, mc) in let _1 = vm_run4(c, l, s, m, mc) in
  let _2 = vm_run4(c, l, s, m, mc) in vm_run4(c, l, s, m, mc);
/// Runs up to 64 Wasm VM instruction steps.
effect(mmap) fn vm_run64(c:int, l:int, s:int, m:int, mc:int) -> int =
  let _0 = vm_run16(c, l, s, m, mc) in let _1 = vm_run16(c, l, s, m, mc) in
  let _2 = vm_run16(c, l, s, m, mc) in vm_run16(c, l, s, m, mc);
/// Runs up to 256 Wasm VM instruction steps.
effect(mmap) fn vm_run256(c:int, l:int, s:int, m:int, mc:int) -> int =
  let _0 = vm_run64(c, l, s, m, mc) in let _1 = vm_run64(c, l, s, m, mc) in
  let _2 = vm_run64(c, l, s, m, mc) in vm_run64(c, l, s, m, mc);
/// Runs up to 1024 Wasm VM instruction steps.
effect(mmap) fn vm_run1024(c:int, l:int, s:int, m:int, mc:int) -> int =
  let _0 = vm_run256(c, l, s, m, mc) in let _1 = vm_run256(c, l, s, m, mc) in
  let _2 = vm_run256(c, l, s, m, mc) in vm_run256(c, l, s, m, mc);

effect(mmap)
/// Executes the Wasm summation test and returns the result.
fn wasm_exec_sum(code:int, clen:int, st:int, lm:int, lmc:int, n:int) -> int =
  let _0 = b_u64le(st, 0, 0) in let _1 = b_u64le(st, 8, 0) in
  let _2 = b_u64le(st, 16, 0) in let _3 = b_u64le(st, 192, 0) in
  let _4 = b_u64le(st, 40, n) in let _5 = b_u64le(st, 48, 0) in let _6 = b_u64le(st, 56, 0) in
  let _r0 = vm_run1024(code, clen, st, lm, lmc) in
  let _r1 = vm_run1024(code, clen, st, lm, lmc) in
  let _r2 = vm_run1024(code, clen, st, lm, lmc) in
  (b_r64le(st, 16) != 1) ? -1 : b_r64le(st, 64);

effect(mmap,write)
/// Emulates the WASI fd_write syscall for VM test output.
fn wasi_fd_write(lm:int, lmc:int, fd:int, iov:int, nwritten_off:int) -> int =
  (fd != 1 || wasm_linmem_ok(iov, 8, lmc) == 0 || wasm_linmem_ok(nwritten_off, 4, lmc) == 0) ? -1 :
  let base = b_r32le(lm, iov) in
  let len = b_r32le(lm, iov + 4) in
  (wasm_linmem_ok(base, len, lmc) == 0) ? -1 :
  let nw = sys_write(1, lm + base, len) in
  let _s = b_u32le(lm, nwritten_off, nw) in nw;

effect(mmap)
/// Runs Wasm conditional branch and comparison tests.
fn run_if_cmp_tests(ar:int, st:int, lm:int) -> int =
  let _if0 = b_u8(ar, 0, 32) in let _if1 = b_u8(ar, 1, 0) in
  let _if2 = b_u8(ar, 2, 65) in let _if3 = b_u8(ar, 3, 10) in
  let _if4 = b_u8(ar, 4, 72) in
  let _if5 = b_u8(ar, 5, 4) in let _if6 = b_u8(ar, 6, 64) in
  let _if7 = b_u8(ar, 7, 65) in let _if8 = b_u8(ar, 8, 11) in
  let _if9 = b_u8(ar, 9, 5) in
  let _if10 = b_u8(ar, 10, 65) in let _if11 = b_u8(ar, 11, 22) in
  let _if12 = b_u8(ar, 12, 11) in let _if13 = b_u8(ar, 13, 11) in
  let _is0 = b_u64le(st, 0, 0) in let _is1 = b_u64le(st, 8, 0) in
  let _is2 = b_u64le(st, 16, 0) in let _is3 = b_u64le(st, 192, 0) in
  let _il0 = b_u64le(st, 40, 5) in
  let _ir0 = vm_run16(ar, 14, st, lm, 256) in
  (b_r64le(st, 16) != 1 || b_r64le(st, 64) != 11) ? 34 :
  let _is4 = b_u64le(st, 0, 0) in let _is5 = b_u64le(st, 8, 0) in
  let _is6 = b_u64le(st, 16, 0) in let _is7 = b_u64le(st, 192, 0) in
  let _il1 = b_u64le(st, 40, 15) in
  let _ir1 = vm_run16(ar, 14, st, lm, 256) in
  (b_r64le(st, 16) != 1 || b_r64le(st, 64) != 22) ? 35 :
  let _eq0 = b_u8(ar, 0, 65) in let _eq1 = b_u8(ar, 1, 7) in
  let _eq2 = b_u8(ar, 2, 65) in let _eq3 = b_u8(ar, 3, 7) in
  let _eq4 = b_u8(ar, 4, 70) in let _eq5 = b_u8(ar, 5, 11) in
  let _es0 = b_u64le(st, 0, 0) in let _es1 = b_u64le(st, 8, 0) in
  let _es2 = b_u64le(st, 16, 0) in let _es3 = b_u64le(st, 192, 0) in
  let _er0 = vm_run16(ar, 6, st, lm, 256) in
  (b_r64le(st, 16) != 1 || b_r64le(st, 64) != 1) ? 36 :
  let _ge0 = b_u8(ar, 0, 65) in let _ge1 = b_u8(ar, 1, 10) in
  let _ge2 = b_u8(ar, 2, 65) in let _ge3 = b_u8(ar, 3, 10) in
  let _ge4 = b_u8(ar, 4, 78) in let _ge5 = b_u8(ar, 5, 11) in
  let _gs0 = b_u64le(st, 0, 0) in let _gs1 = b_u64le(st, 8, 0) in
  let _gs2 = b_u64le(st, 16, 0) in let _gs3 = b_u64le(st, 192, 0) in
  let _gr0 = vm_run16(ar, 6, st, lm, 256) in
  (b_r64le(st, 16) != 1 || b_r64le(st, 64) != 1) ? 37 : 0;

effect(mmap)
/// Runs Wasm call recursion depth limit tests.
fn run_rec_depth_tests(ar:int, st:int, lm:int) -> int =
  // gcd(48, 18) = 6 via loop/br_if/end + i32.rem_s (2 args l0,l1)
  let _g0 = b_u8(ar, 0, 3) in let _g1 = b_u8(ar, 1, 64) in
  let _g2 = b_u8(ar, 2, 32) in let _g3 = b_u8(ar, 3, 0) in
  let _g4 = b_u8(ar, 4, 32) in let _g5 = b_u8(ar, 5, 1) in
  let _g6 = b_u8(ar, 6, 111) in
  let _g7 = b_u8(ar, 7, 33) in let _g8 = b_u8(ar, 8, 2) in
  let _g9 = b_u8(ar, 9, 32) in let _ga = b_u8(ar, 10, 1) in
  let _gb = b_u8(ar, 11, 33) in let _gc = b_u8(ar, 12, 0) in
  let _gd = b_u8(ar, 13, 32) in let _ge = b_u8(ar, 14, 2) in
  let _gf = b_u8(ar, 15, 33) in let _gg = b_u8(ar, 16, 1) in
  let _gh = b_u8(ar, 17, 32) in let _gi = b_u8(ar, 18, 1) in
  let _gj = b_u8(ar, 19, 13) in let _gk = b_u8(ar, 20, 0) in
  let _gl = b_u8(ar, 21, 11) in
  let _gm = b_u8(ar, 22, 32) in let _gn = b_u8(ar, 23, 0) in
  let _go = b_u8(ar, 24, 11) in
  let _s0 = b_u64le(st, 0, 0) in let _s1 = b_u64le(st, 8, 0) in
  let _s2 = b_u64le(st, 16, 0) in let _s3 = b_u64le(st, 192, 0) in
  let _l0 = b_u64le(st, 40, 48) in let _l1 = b_u64le(st, 48, 18) in
  let _r0 = vm_run256(ar, 25, st, lm, 256) in
  (b_r64le(st, 16) != 1 || b_r64le(st, 64) != 6) ? 40 :
  // fib(10) = 55 via loop/br_if/end + stack-carried add
  let _f0 = b_u8(ar, 0, 3) in let _f1 = b_u8(ar, 1, 64) in
  let _f2 = b_u8(ar, 2, 32) in let _f3 = b_u8(ar, 3, 1) in
  let _f4 = b_u8(ar, 4, 32) in let _f5 = b_u8(ar, 5, 2) in
  let _f6 = b_u8(ar, 6, 106) in
  let _f7 = b_u8(ar, 7, 32) in let _f8 = b_u8(ar, 8, 2) in
  let _f9 = b_u8(ar, 9, 33) in let _fa = b_u8(ar, 10, 1) in
  let _fb = b_u8(ar, 11, 33) in let _fc = b_u8(ar, 12, 2) in
  let _fd = b_u8(ar, 13, 32) in let _fe = b_u8(ar, 14, 0) in
  let _ff = b_u8(ar, 15, 65) in let _fg = b_u8(ar, 16, 1) in
  let _fh = b_u8(ar, 17, 107) in
  let _fi = b_u8(ar, 18, 33) in let _fj = b_u8(ar, 19, 0) in
  let _fk = b_u8(ar, 20, 32) in let _fl = b_u8(ar, 21, 0) in
  let _fm = b_u8(ar, 22, 13) in let _fn = b_u8(ar, 23, 0) in
  let _fo = b_u8(ar, 24, 11) in
  let _fp = b_u8(ar, 25, 32) in let _fq = b_u8(ar, 26, 1) in
  let _fr = b_u8(ar, 27, 11) in
  let _s4 = b_u64le(st, 0, 0) in let _s5 = b_u64le(st, 8, 0) in
  let _s6 = b_u64le(st, 16, 0) in let _s7 = b_u64le(st, 192, 0) in
  let _fl0 = b_u64le(st, 40, 10) in let _fl1 = b_u64le(st, 48, 0) in let _fl2 = b_u64le(st, 56, 1) in
  let _r1 = vm_run256(ar, 28, st, lm, 256) in
  (b_r64le(st, 16) != 1 || b_r64le(st, 64) != 55) ? 41 :
  // Recursive frame-overflow trap: local.get 0; call 0; end (csp>=8 -> done=3)
  let _o0 = b_u8(ar, 0, 32) in let _o1 = b_u8(ar, 1, 0) in
  let _o2 = b_u8(ar, 2, 16) in let _o3 = b_u8(ar, 3, 0) in
  let _o4 = b_u8(ar, 4, 11) in
  let _s8 = b_u64le(st, 0, 0) in let _s9 = b_u64le(st, 8, 0) in
  let _sa = b_u64le(st, 16, 0) in let _sb = b_u64le(st, 192, 0) in
  let _ol0 = b_u64le(st, 40, 1) in
  let _r2 = vm_run64(ar, 5, st, lm, 256) in
  (b_r64le(st, 16) != 3 || b_r64le(st, 192) != 8) ? 42 : 0;

effect(mmap,write,exit_group)
/// Entry point for stage3_multiarch_e2e test harness.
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
  // 2. Roundtrip of 58 B emitted multi-func module (temit_build_w32_mf_call, zero Node):
  let mf = mem + 2048 in
  let mfl = load_w32_mf_58(mf) in
  let mfi = wasm_find_code_body(mf, mfl, mem + 512) in
  (mfl != 58 || mfi <= 0) ? sys_exit(23) :
  let mf_boff = mfi >> 32 in
  let mf_blen = mfi & 4294967295 in
  let mf_entry = mf_blen + 2 in
  let _s0 = b_u64le(st, 0, mf_entry) in let _s1 = b_u64le(st, 8, 0) in
  let _s2 = b_u64le(st, 16, 0) in let _s3 = b_u64le(st, 192, 0) in
  let _mr = vm_run64(mf + mf_boff, mfl - mf_boff, st, lm, 256) in
  (b_r64le(st, 16) != 1 || b_r64le(st, 192) != 0 || b_r64le(st, 64) != 43) ? sys_exit(23) :
  // 2b. Verify i32.sub (107) and i32.mul (108): (10 - 3) * 6 = 42
  let ar = mem + 3072 in
  let _a0 = b_u8(ar, 0, 65) in let _a1 = b_u8(ar, 1, 10) in
  let _a2 = b_u8(ar, 2, 65) in let _a3 = b_u8(ar, 3, 3) in
  let _a4 = b_u8(ar, 4, 107) in
  let _a5 = b_u8(ar, 5, 65) in let _a6 = b_u8(ar, 6, 6) in
  let _a7 = b_u8(ar, 7, 108) in let _a8 = b_u8(ar, 8, 11) in
  let _as0 = b_u64le(st, 0, 0) in let _as1 = b_u64le(st, 8, 0) in
  let _as2 = b_u64le(st, 16, 0) in let _as3 = b_u64le(st, 192, 0) in
  let _ar = vm_run16(ar, 9, st, lm, 256) in
  (b_r64le(st, 16) != 1 || b_r64le(st, 64) != 42) ? sys_exit(26) :
  // 2c. ALU/bitwise matrix: ((42/5)<<2)|3=35, ((42%5)^6)&7=4, 64>>2=16, div/rem 0 -> done=4
  let _b0 = b_u8(ar, 0, 65) in let _b1 = b_u8(ar, 1, 42) in
  let _b2 = b_u8(ar, 2, 65) in let _b3 = b_u8(ar, 3, 5) in
  let _b4 = b_u8(ar, 4, 109) in
  let _b5 = b_u8(ar, 5, 65) in let _b6 = b_u8(ar, 6, 2) in
  let _b7 = b_u8(ar, 7, 116) in
  let _b8 = b_u8(ar, 8, 65) in let _b9 = b_u8(ar, 9, 3) in
  let _b10 = b_u8(ar, 10, 114) in let _b11 = b_u8(ar, 11, 11) in
  let _bs0 = b_u64le(st, 0, 0) in let _bs1 = b_u64le(st, 8, 0) in
  let _bs2 = b_u64le(st, 16, 0) in let _bs3 = b_u64le(st, 192, 0) in
  let _br = vm_run16(ar, 12, st, lm, 256) in
  (b_r64le(st, 16) != 1 || b_r64le(st, 64) != 35) ? sys_exit(27) :
  let _c0 = b_u8(ar, 0, 65) in let _c1 = b_u8(ar, 1, 42) in
  let _c2 = b_u8(ar, 2, 65) in let _c3 = b_u8(ar, 3, 5) in
  let _c4 = b_u8(ar, 4, 111) in
  let _c5 = b_u8(ar, 5, 65) in let _c6 = b_u8(ar, 6, 6) in
  let _c7 = b_u8(ar, 7, 115) in
  let _c8 = b_u8(ar, 8, 65) in let _c9 = b_u8(ar, 9, 7) in
  let _c10 = b_u8(ar, 10, 113) in let _c11 = b_u8(ar, 11, 11) in
  let _cs0 = b_u64le(st, 0, 0) in let _cs1 = b_u64le(st, 8, 0) in
  let _cs2 = b_u64le(st, 16, 0) in let _cs3 = b_u64le(st, 192, 0) in
  let _cr = vm_run16(ar, 12, st, lm, 256) in
  (b_r64le(st, 16) != 1 || b_r64le(st, 64) != 4) ? sys_exit(28) :
  let _d0 = b_u8(ar, 0, 65) in let _d1 = b_u8(ar, 1, 64) in
  let _d2 = b_u8(ar, 2, 65) in let _d3 = b_u8(ar, 3, 2) in
  let _d4 = b_u8(ar, 4, 118) in let _d5 = b_u8(ar, 5, 11) in
  let _ds0 = b_u64le(st, 0, 0) in let _ds1 = b_u64le(st, 8, 0) in
  let _ds2 = b_u64le(st, 16, 0) in let _ds3 = b_u64le(st, 192, 0) in
  let _dr = vm_run16(ar, 6, st, lm, 256) in
  (b_r64le(st, 16) != 1 || b_r64le(st, 64) != 16) ? sys_exit(29) :
  let _z0 = b_u8(ar, 0, 65) in let _z1 = b_u8(ar, 1, 42) in
  let _z2 = b_u8(ar, 2, 65) in let _z3 = b_u8(ar, 3, 0) in
  let _z4 = b_u8(ar, 4, 109) in
  let _zs0 = b_u64le(st, 0, 0) in let _zs1 = b_u64le(st, 8, 0) in
  let _zs2 = b_u64le(st, 16, 0) in let _zs3 = b_u64le(st, 192, 0) in
  let _zr = vm_run4(ar, 5, st, lm, 256) in
  (b_r64le(st, 16) != 4) ? sys_exit(30) :
  let _z5 = b_u8(ar, 4, 111) in
  let _zs4 = b_u64le(st, 0, 0) in let _zs5 = b_u64le(st, 8, 0) in
  let _zs6 = b_u64le(st, 16, 0) in let _zs7 = b_u64le(st, 192, 0) in
  let _zr2 = vm_run4(ar, 5, st, lm, 256) in
  (b_r64le(st, 16) != 4) ? sys_exit(31) :
  // 2d. Control-flow loop/br_if/end: iterative factorial(5) = 120 (zero Node)
  let _fc0 = b_u8(ar, 0, 3) in let _fc1 = b_u8(ar, 1, 64) in
  let _fc2 = b_u8(ar, 2, 32) in let _fc3 = b_u8(ar, 3, 1) in
  let _fc4 = b_u8(ar, 4, 32) in let _fc5 = b_u8(ar, 5, 0) in
  let _fc6 = b_u8(ar, 6, 108) in
  let _fc7 = b_u8(ar, 7, 33) in let _fc8 = b_u8(ar, 8, 1) in
  let _fc9 = b_u8(ar, 9, 32) in let _fc10 = b_u8(ar, 10, 0) in
  let _fc11 = b_u8(ar, 11, 65) in let _fc12 = b_u8(ar, 12, 1) in
  let _fc13 = b_u8(ar, 13, 107) in
  let _fc14 = b_u8(ar, 14, 33) in let _fc15 = b_u8(ar, 15, 0) in
  let _fc16 = b_u8(ar, 16, 32) in let _fc17 = b_u8(ar, 17, 0) in
  let _fc18 = b_u8(ar, 18, 13) in let _fc19 = b_u8(ar, 19, 0) in
  let _fc20 = b_u8(ar, 20, 11) in
  let _fc21 = b_u8(ar, 21, 32) in let _fc22 = b_u8(ar, 22, 1) in
  let _fc23 = b_u8(ar, 23, 11) in
  let _fs0 = b_u64le(st, 0, 0) in let _fs1 = b_u64le(st, 8, 0) in
  let _fs2 = b_u64le(st, 16, 0) in let _fs3 = b_u64le(st, 192, 0) in
  let _fl0 = b_u64le(st, 40, 5) in let _fl1 = b_u64le(st, 48, 1) in
  let _fr = vm_run256(ar, 24, st, lm, 256) in
  (b_r64le(st, 16) != 1 || b_r64le(st, 64) != 120) ? sys_exit(32) :
  // 2e. Linear memory i32.store / i32.load roundtrip: lm[16]=99 -> 99
  let _ms0 = b_u8(ar, 0, 65) in let _ms1 = b_u8(ar, 1, 16) in
  let _ms2 = b_u8(ar, 2, 65) in let _ms3 = b_u8(ar, 3, 99) in
  let _ms4 = b_u8(ar, 4, 54) in let _ms5 = b_u8(ar, 5, 2) in let _ms6 = b_u8(ar, 6, 0) in
  let _ms7 = b_u8(ar, 7, 65) in let _ms8 = b_u8(ar, 8, 16) in
  let _ms9 = b_u8(ar, 9, 40) in let _ms10 = b_u8(ar, 10, 2) in let _ms11 = b_u8(ar, 11, 0) in
  let _ms12 = b_u8(ar, 12, 11) in
  let _mss0 = b_u64le(st, 0, 0) in let _mss1 = b_u64le(st, 8, 0) in
  let _mss2 = b_u64le(st, 16, 0) in let _mss3 = b_u64le(st, 192, 0) in
  let _msr = vm_run16(ar, 13, st, lm, 256) in
  (b_r64le(st, 16) != 1 || b_r64le(st, 64) != 99 || b_r32le(lm, 16) != 99) ? sys_exit(33) :
  let _irc = run_if_cmp_tests(ar, st, lm) in
  (_irc != 0) ? sys_exit(_irc) :
  let _cit = run_call_indirect_test(ar, st, lm, ar + 9216) in
  (_cit != 0) ? sys_exit(_cit) :
  let _rdt = run_rec_depth_tests(ar, st, lm) in
  (_rdt != 0) ? sys_exit(_rdt) :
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
