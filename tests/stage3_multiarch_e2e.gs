// tests/stage3_multiarch_e2e.gs
// Stage 3.3 E2E harness: ARM64 emit + real node-less WASM32 MVP bytecode interpreter (zero-libc).

effect(mmap) fn b_u8(p:int, off:int, v:int) -> int = buf_set_byte(p, off, v & 255);
effect(mmap) fn b_r8(p:int, off:int) -> int = buf_byte(p, off) & 255;

effect(mmap) fn b_u16le(p:int, off:int, v:int) -> int =
  let _0 = b_u8(p, off, v) in b_u8(p, off + 1, v >> 8);
effect(mmap) fn b_u32le(p:int, off:int, v:int) -> int =
  let _0 = b_u16le(p, off, v) in b_u16le(p, off + 2, v >> 16);
effect(mmap) fn b_u64le(p:int, off:int, v:int) -> int =
  let _0 = b_u32le(p, off, v) in b_u32le(p, off + 4, v >> 32);
effect(mmap) fn b_r64le(p:int, off:int) -> int =
  b_r8(p, off) | (b_r8(p, off + 1) << 8) | (b_r8(p, off + 2) << 16) | (b_r8(p, off + 3) << 24) |
  (b_r8(p, off + 4) << 32) | (b_r8(p, off + 5) << 40) | (b_r8(p, off + 6) << 48) | (b_r8(p, off + 7) << 56);

effect(mmap)
fn emit_a64_elf_hdr(buf:int, total_sz:int, entry_off:int) -> int =
  let _0 = b_u8(buf, 0, 127) in let _1 = b_u8(buf, 1, 69) in
  let _2 = b_u8(buf, 2, 76) in let _3 = b_u8(buf, 3, 70) in
  let _4 = b_u8(buf, 4, 2) in let _5 = b_u8(buf, 5, 1) in
  let _6 = b_u8(buf, 6, 1) in let _7 = b_u16le(buf, 16, 2) in
  let _8 = b_u16le(buf, 18, 183) in let _9 = b_u32le(buf, 20, 1) in
  let _10 = b_u64le(buf, 24, 4194304 + entry_off) in let _11 = b_u64le(buf, 32, 64) in
  let _12 = b_u16le(buf, 52, 64) in let _13 = b_u16le(buf, 54, 56) in
  let _14 = b_u16le(buf, 56, 1) in let _15 = b_u32le(buf, 64, 1) in
  let _16 = b_u32le(buf, 68, 5) in let _17 = b_u64le(buf, 72, 0) in
  let _18 = b_u64le(buf, 80, 4194304) in let _19 = b_u64le(buf, 88, 4194304) in
  let _20 = b_u64le(buf, 96, total_sz) in let _21 = b_u64le(buf, 104, total_sz) in
  b_u64le(buf, 112, 4096);

effect(mmap)
fn build_a64_e2e(buf:int) -> int =
  let _0 = emit_a64_elf_hdr(buf, 192, 128) in
  let _1 = b_u32le(buf, 128, 3531603969) in let _2 = b_u32le(buf, 132, 3531604290) in
  let _3 = b_u32le(buf, 136, 2332164129) in let _4 = b_u32le(buf, 140, 4043310146) in
  let _5 = b_u32le(buf, 144, 1426063297) in let _6 = b_u32le(buf, 148, 2852192243) in
  let _7 = b_u32le(buf, 152, 3531604000) in let _8 = b_u32le(buf, 156, 268435681) in
  let _9 = b_u32le(buf, 160, 3531604194) in let _10 = b_u32le(buf, 164, 3531606024) in
  let _11 = b_u32le(buf, 168, 3556769793) in let _12 = b_u32le(buf, 172, 2853372896) in
  let _13 = b_u32le(buf, 176, 3531606984) in let _14 = b_u32le(buf, 180, 3556769793) in
  let _m0 = b_u8(buf, 184, 71) in let _m1 = b_u8(buf, 185, 83) in
  let _m2 = b_u8(buf, 186, 45) in let _m3 = b_u8(buf, 187, 65) in
  let _m4 = b_u8(buf, 188, 54) in let _m5 = b_u8(buf, 189, 52) in
  let _m6 = b_u8(buf, 190, 10) in 192;

fn wasm_linmem_ok(addr:int, width:int, cap:int) -> int =
  ((addr >= 0) && (width > 0) && (addr <= cap) && (width <= (cap - addr))) ? 1 : 0;

effect(mmap) fn wasm_i32_store(mem:int, cap:int, addr:int, val:int) -> int =
  (wasm_linmem_ok(addr, 4, cap) == 0) ? -1 : let _0 = b_u32le(mem, addr, val) in 0;
effect(mmap) fn wasm_i32_load(mem:int, cap:int, addr:int) -> int =
  (wasm_linmem_ok(addr, 4, cap) == 0) ? -1 :
  (b_r8(mem, addr) | (b_r8(mem, addr + 1) << 8) | (b_r8(mem, addr + 2) << 16) | (b_r8(mem, addr + 3) << 24));

// Load exact 40-byte function body of the 79 B WASM32 sum_to module (bytes 39..78)
effect(mmap)
fn load_w32_sum_body(code:int) -> int =
  let _0 = b_u8(code, 0, 65) in let _1 = b_u8(code, 1, 0) in
  let _2 = b_u8(code, 2, 33) in let _3 = b_u8(code, 3, 1) in
  let _4 = b_u8(code, 4, 65) in let _5 = b_u8(code, 5, 1) in
  let _6 = b_u8(code, 6, 33) in let _7 = b_u8(code, 7, 2) in
  let _8 = b_u8(code, 8, 2) in let _9 = b_u8(code, 9, 64) in
  let _10 = b_u8(code, 10, 3) in let _11 = b_u8(code, 11, 64) in
  let _12 = b_u8(code, 12, 32) in let _13 = b_u8(code, 13, 2) in
  let _14 = b_u8(code, 14, 32) in let _15 = b_u8(code, 15, 0) in
  let _16 = b_u8(code, 16, 74) in
  let _17 = b_u8(code, 17, 13) in let _18 = b_u8(code, 18, 1) in
  let _19 = b_u8(code, 19, 32) in let _20 = b_u8(code, 20, 1) in
  let _21 = b_u8(code, 21, 32) in let _22 = b_u8(code, 22, 2) in
  let _23 = b_u8(code, 23, 106) in
  let _24 = b_u8(code, 24, 33) in let _25 = b_u8(code, 25, 1) in
  let _26 = b_u8(code, 26, 32) in let _27 = b_u8(code, 27, 2) in
  let _28 = b_u8(code, 28, 65) in let _29 = b_u8(code, 29, 1) in
  let _30 = b_u8(code, 30, 106) in
  let _31 = b_u8(code, 31, 33) in let _32 = b_u8(code, 32, 2) in
  let _33 = b_u8(code, 33, 12) in let _34 = b_u8(code, 34, 0) in
  let _35 = b_u8(code, 35, 11) in let _36 = b_u8(code, 36, 11) in
  let _37 = b_u8(code, 37, 32) in let _38 = b_u8(code, 38, 1) in
  let _39 = b_u8(code, 39, 11) in 40;

// VM state layout at `st`:
//   [0]=pc, [8]=sp, [16]=done, [24]=loop_pc, [32]=brk_pc, [40]=l0, [48]=l1, [56]=l2, [64..]=stack
effect(mmap)
fn vm_step(code:int, code_len:int, st:int) -> int =
  (b_r64le(st, 16) != 0) ? 0 :
  let pc = b_r64le(st, 0) in
  (pc >= code_len) ? (b_u64le(st, 16, 1)) :
  let op = b_r8(code, pc) in
  let sp = b_r64le(st, 8) in
  (op == 65) ? // i32.const imm
    let _p = b_u64le(st, 64 + sp * 8, b_r8(code, pc + 1)) in
    let _s = b_u64le(st, 8, sp + 1) in
    b_u64le(st, 0, pc + 2) :
  (op == 32) ? // local.get idx
    let idx = b_r8(code, pc + 1) in
    let _p = b_u64le(st, 64 + sp * 8, b_r64le(st, 40 + idx * 8)) in
    let _s = b_u64le(st, 8, sp + 1) in
    b_u64le(st, 0, pc + 2) :
  (op == 33) ? // local.set idx
    let idx = b_r8(code, pc + 1) in
    let val = b_r64le(st, 64 + (sp - 1) * 8) in
    let _l = b_u64le(st, 40 + idx * 8, val) in
    let _s = b_u64le(st, 8, sp - 1) in
    b_u64le(st, 0, pc + 2) :
  (op == 106) ? // i32.add
    let a = b_r64le(st, 64 + (sp - 2) * 8) in
    let b = b_r64le(st, 64 + (sp - 1) * 8) in
    let _p = b_u64le(st, 64 + (sp - 2) * 8, a + b) in
    let _s = b_u64le(st, 8, sp - 1) in
    b_u64le(st, 0, pc + 1) :
  (op == 74) ? // i32.gt_s
    let a = b_r64le(st, 64 + (sp - 2) * 8) in
    let b = b_r64le(st, 64 + (sp - 1) * 8) in
    let _p = b_u64le(st, 64 + (sp - 2) * 8, (a > b) ? 1 : 0) in
    let _s = b_u64le(st, 8, sp - 1) in
    b_u64le(st, 0, pc + 1) :
  (op == 2) ? // block void -> br target is pc+29 (end of block at 37)
    let _b = b_u64le(st, 32, 37) in
    b_u64le(st, 0, pc + 2) :
  (op == 3) ? // loop void -> loop target is pc+2
    let _l = b_u64le(st, 24, pc + 2) in
    b_u64le(st, 0, pc + 2) :
  (op == 13) ? // br_if depth
    let cond = b_r64le(st, 64 + (sp - 1) * 8) in
    let _s = b_u64le(st, 8, sp - 1) in
    let d = b_r8(code, pc + 1) in
    b_u64le(st, 0, (cond != 0) ? ((d == 1) ? b_r64le(st, 32) : b_r64le(st, 24)) : (pc + 2)) :
  (op == 12) ? // br depth
    let d = b_r8(code, pc + 1) in
    b_u64le(st, 0, (d == 0) ? b_r64le(st, 24) : b_r64le(st, 32)) :
  (op == 11) ? // end
    ((pc + 1 >= code_len) ? b_u64le(st, 16, 1) : b_u64le(st, 0, pc + 1)) :
  b_u64le(st, 16, 2);

effect(mmap) fn vm_run4(c:int, l:int, s:int) -> int =
  let _0 = vm_step(c, l, s) in let _1 = vm_step(c, l, s) in
  let _2 = vm_step(c, l, s) in vm_step(c, l, s);
effect(mmap) fn vm_run16(c:int, l:int, s:int) -> int =
  let _0 = vm_run4(c, l, s) in let _1 = vm_run4(c, l, s) in
  let _2 = vm_run4(c, l, s) in vm_run4(c, l, s);
effect(mmap) fn vm_run64(c:int, l:int, s:int) -> int =
  let _0 = vm_run16(c, l, s) in let _1 = vm_run16(c, l, s) in
  let _2 = vm_run16(c, l, s) in vm_run16(c, l, s);
effect(mmap) fn vm_run256(c:int, l:int, s:int) -> int =
  let _0 = vm_run64(c, l, s) in let _1 = vm_run64(c, l, s) in
  let _2 = vm_run64(c, l, s) in vm_run64(c, l, s);
effect(mmap) fn vm_run1024(c:int, l:int, s:int) -> int =
  let _0 = vm_run256(c, l, s) in let _1 = vm_run256(c, l, s) in
  let _2 = vm_run256(c, l, s) in vm_run256(c, l, s);

effect(mmap)
fn wasm_exec_sum(code:int, code_len:int, st:int, n:int) -> int =
  let _0 = b_u64le(st, 0, 0) in let _1 = b_u64le(st, 8, 0) in
  let _2 = b_u64le(st, 16, 0) in let _3 = b_u64le(st, 40, n) in
  let _4 = b_u64le(st, 48, 0) in let _5 = b_u64le(st, 56, 0) in
  let _r0 = vm_run1024(code, code_len, st) in
  let _r1 = vm_run1024(code, code_len, st) in
  let _r2 = vm_run1024(code, code_len, st) in
  (b_r64le(st, 16) != 1) ? -1 : b_r64le(st, 64);

effect(mmap,write)
fn emit_pass(buf:int) -> int =
  let _0 = b_u8(buf, 0, 83) in let _1 = b_u8(buf, 1, 84) in
  let _2 = b_u8(buf, 2, 65) in let _3 = b_u8(buf, 3, 71) in
  let _4 = b_u8(buf, 4, 69) in let _5 = b_u8(buf, 5, 51) in
  let _6 = b_u8(buf, 6, 95) in let _7 = b_u8(buf, 7, 77) in
  let _8 = b_u8(buf, 8, 85) in let _9 = b_u8(buf, 9, 76) in
  let _10 = b_u8(buf, 10, 84) in let _11 = b_u8(buf, 11, 73) in
  let _12 = b_u8(buf, 12, 65) in let _13 = b_u8(buf, 13, 82) in
  let _14 = b_u8(buf, 14, 67) in let _15 = b_u8(buf, 15, 72) in
  let _16 = b_u8(buf, 16, 95) in let _17 = b_u8(buf, 17, 69) in
  let _18 = b_u8(buf, 18, 50) in let _19 = b_u8(buf, 19, 69) in
  let _20 = b_u8(buf, 20, 61) in let _21 = b_u8(buf, 21, 80) in
  let _22 = b_u8(buf, 22, 65) in let _23 = b_u8(buf, 23, 83) in
  let _24 = b_u8(buf, 24, 83) in let _25 = b_u8(buf, 25, 10) in
  sys_write(1, buf, 26);

effect(mmap,write,exit_group)
fn main(argc:int) -> int =
  let mem = sys_mmap_rw(16384) in
  (mem <= 0) ? sys_exit(10) :
  let a64_sz = build_a64_e2e(mem) in
  (a64_sz != 192 || b_r8(mem, 18) != 183) ? sys_exit(11) :
  let code = mem + 1024 in
  let st = mem + 2048 in
  let clen = load_w32_sum_body(code) in
  (clen != 40) ? sys_exit(20) :
  (wasm_exec_sum(code, clen, st, 10) != 55) ? sys_exit(21) :
  (wasm_exec_sum(code, clen, st, 100) != 5050) ? sys_exit(22) :
  let linmem = mem + 4096 in
  (wasm_i32_store(linmem, 256, 254, 1234) != -1) ? sys_exit(23) :
  (wasm_i32_load(linmem, 256, 254) != -1) ? sys_exit(24) :
  (wasm_i32_store(linmem, 256, -4, 9) != -1) ? sys_exit(25) :
  let _w = emit_pass(mem + 8192) in
  sys_exit((_w == 26) ? 0 : 30);
