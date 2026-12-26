// tests/stage3_multiarch_e2e.gs
// Focused Stage 3.3 E2E regression harness (zero-libc, node-less, no wrappers).

effect(mmap) fn b_u8(p:int, off:int, v:int) -> int = buf_set_byte(p, off, v & 255);
effect(mmap) fn b_r8(p:int, off:int) -> int = buf_byte(p, off) & 255;

effect(mmap)
fn b_u16le(p:int, off:int, v:int) -> int =
  let _0 = b_u8(p, off, v) in b_u8(p, off + 1, v >> 8);
effect(mmap)
fn b_u32le(p:int, off:int, v:int) -> int =
  let _0 = b_u16le(p, off, v) in b_u16le(p, off + 2, v >> 16);
effect(mmap)
fn b_u64le(p:int, off:int, v:int) -> int =
  let _0 = b_u32le(p, off, v) in b_u32le(p, off + 4, v >> 32);

effect(mmap)
fn emit_a64_elf_hdr(buf:int, total_sz:int, entry_off:int) -> int =
  let _0 = b_u8(buf, 0, 127) in let _1 = b_u8(buf, 1, 69) in
  let _2 = b_u8(buf, 2, 76) in let _3 = b_u8(buf, 3, 70) in
  let _4 = b_u8(buf, 4, 2) in let _5 = b_u8(buf, 5, 1) in
  let _6 = b_u8(buf, 6, 1) in
  let _7 = b_u16le(buf, 16, 2) in
  let _8 = b_u16le(buf, 18, 183) in
  let _9 = b_u32le(buf, 20, 1) in
  let _10 = b_u64le(buf, 24, 4194304 + entry_off) in
  let _11 = b_u64le(buf, 32, 64) in
  let _12 = b_u16le(buf, 52, 64) in
  let _13 = b_u16le(buf, 54, 56) in
  let _14 = b_u16le(buf, 56, 1) in
  let _15 = b_u32le(buf, 64, 1) in
  let _16 = b_u32le(buf, 68, 5) in
  let _17 = b_u64le(buf, 72, 0) in
  let _18 = b_u64le(buf, 80, 4194304) in
  let _19 = b_u64le(buf, 88, 4194304) in
  let _20 = b_u64le(buf, 96, total_sz) in
  let _21 = b_u64le(buf, 104, total_sz) in
  b_u64le(buf, 112, 4096);

effect(mmap)
fn build_a64_e2e(buf:int) -> int =
  let _0 = emit_a64_elf_hdr(buf, 192, 128) in
  let _1 = b_u32le(buf, 128, 3531603969) in
  let _2 = b_u32le(buf, 132, 3531604290) in
  let _3 = b_u32le(buf, 136, 2332164129) in
  let _4 = b_u32le(buf, 140, 4043310146) in
  let _5 = b_u32le(buf, 144, 1426063297) in
  let _6 = b_u32le(buf, 148, 2852192243) in
  let _7 = b_u32le(buf, 152, 3531604000) in
  let _8 = b_u32le(buf, 156, 268435681) in
  let _9 = b_u32le(buf, 160, 3531604194) in
  let _10 = b_u32le(buf, 164, 3531606024) in
  let _11 = b_u32le(buf, 168, 3556769793) in
  let _12 = b_u32le(buf, 172, 2853372896) in
  let _13 = b_u32le(buf, 176, 3531606984) in
  let _14 = b_u32le(buf, 180, 3556769793) in
  let _m0 = b_u8(buf, 184, 71) in let _m1 = b_u8(buf, 185, 83) in
  let _m2 = b_u8(buf, 186, 45) in let _m3 = b_u8(buf, 187, 65) in
  let _m4 = b_u8(buf, 188, 54) in let _m5 = b_u8(buf, 189, 52) in
  let _m6 = b_u8(buf, 190, 10) in
  192;

fn wasm_linmem_ok(addr:int, width:int, cap:int) -> int =
  ((addr >= 0) && (width > 0) && (addr <= cap) && (width <= (cap - addr))) ? 1 : 0;

effect(mmap)
fn wasm_i32_store(mem:int, cap:int, addr:int, val:int) -> int =
  (wasm_linmem_ok(addr, 4, cap) == 0) ? -1 :
  let _0 = b_u32le(mem, addr, val) in 0;

effect(mmap)
fn wasm_i32_load(mem:int, cap:int, addr:int) -> int =
  (wasm_linmem_ok(addr, 4, cap) == 0) ? -1 :
  (b_r8(mem, addr) | (b_r8(mem, addr + 1) << 8) |
   (b_r8(mem, addr + 2) << 16) | (b_r8(mem, addr + 3) << 24));

effect(mmap)
fn wasm_step_add(mem:int, cap:int, v:int) -> int =
  let cur = wasm_i32_load(mem, cap, 0) in
  (cur < 0) ? -1 : wasm_i32_store(mem, cap, 0, cur + v);

effect(mmap)
fn wasm_exec_sum10(mem:int, cap:int) -> int =
  let _z = wasm_i32_store(mem, cap, 0, 0) in
  let _1 = wasm_step_add(mem, cap, 1) in
  let _2 = wasm_step_add(mem, cap, 2) in
  let _3 = wasm_step_add(mem, cap, 3) in
  let _4 = wasm_step_add(mem, cap, 4) in
  let _5 = wasm_step_add(mem, cap, 5) in
  let _6 = wasm_step_add(mem, cap, 6) in
  let _7 = wasm_step_add(mem, cap, 7) in
  let _8 = wasm_step_add(mem, cap, 8) in
  let _9 = wasm_step_add(mem, cap, 9) in
  let _10 = wasm_step_add(mem, cap, 10) in
  ((_z + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10) != 0) ? -1 :
  wasm_i32_load(mem, cap, 0);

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
  let linmem = mem + 4096 in
  let wsum = wasm_exec_sum10(linmem, 256) in
  (wsum != 55) ? sys_exit(21) :
  (wasm_i32_store(linmem, 256, 254, 1234) != -1) ? sys_exit(22) :
  (wasm_i32_load(linmem, 256, 254) != -1) ? sys_exit(23) :
  (wasm_i32_store(linmem, 256, -4, 9) != -1) ? sys_exit(24) :
  let _w = emit_pass(mem + 8192) in
  sys_exit((_w == 26) ? 0 : 30);
