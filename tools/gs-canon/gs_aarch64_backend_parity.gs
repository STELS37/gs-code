import "gs_a64_enc_common.gs"
// tools/gs-canon/gs_aarch64_backend_parity.gs
// Contour 4 Multi-Arch native backend parity gate (pure-GS, zero-libc).
// Emits static zero-libc binaries implementing compute(10) with:
//   - functions & calls (step_hash, compute via bl / call / wasm call)
//   - conditional branch ((i & 1) == 0 via cbnz / jnz / if-else)
//   - loops (for i in 0..n via cmp+b.lt / cmp+jl / block+loop+br_if)
//   - memory load/store (str/ldr [sp, x21, lsl #2] / mov [rsp+rbx*4] / i32.store+load)
//   - syscall write(1, sp, 8) + exit(0) (AArch64/x86_64) & Wasm32 exports
// Compile: scripts/gs-selfhost-compile.sh tools/gs-canon/gs_aarch64_backend_parity.gs <out.elf> --cli
// Runtime writes <tmp>/gs_c4_aarch64.elf (308 B), <tmp>/gs_c4_x86_64.elf (265 B), <tmp>/gs_c4_wasm32.wasm (226 B).

/// gs_aarch64_backend_parity: mp u8 [effect(mmap)] (b, o) -> int = buf_byte(b, o) & 255;.
effect(mmap) fn mp_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// gs_aarch64_backend_parity: mp sb [effect(mmap)] (b, o, v) -> int = buf_set_byte(b, o, v & 255);.
effect(mmap) fn mp_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// gs_aarch64_backend_parity: mp p16 [effect(mmap)] (b, o, v) -> int =.
effect(mmap) fn mp_p16(b:int, o:int, v:int) -> int =
  let _0 = mp_sb(b, o, v & 255) in
  let _1 = mp_sb(b, o + 1, (v >> 8) & 255) in
  (_0 + _1) & 0;

/// gs_aarch64_backend_parity: mp p32 [effect(mmap)] (b, o, v) -> int =.
effect(mmap) fn mp_p32(b:int, o:int, v:int) -> int =
  let _0 = mp_p16(b, o, v & 65535) in
  let _1 = mp_p16(b, o + 2, (v >> 16) & 65535) in
  (_0 + _1) & 0;

/// gs_aarch64_backend_parity: mp p64 [effect(mmap)] (b, o, v) -> int =.
effect(mmap) fn mp_p64(b:int, o:int, v:int) -> int =
  let _0 = mp_p32(b, o, v & 4294967295) in
  let _1 = mp_p32(b, o + 4, (v >> 32) & 4294967295) in
  (_0 + _1) & 0;

/// gs_aarch64_backend_parity: mp g16 [effect(mmap)] (b, o) -> int =.
effect(mmap) fn mp_g16(b:int, o:int) -> int =
  mp_u8(b, o) | (mp_u8(b, o + 1) << 8);

/// gs_aarch64_backend_parity: mp g32 [effect(mmap)] (b, o) -> int =.
effect(mmap) fn mp_g32(b:int, o:int) -> int =
  mp_u8(b, o) | (mp_u8(b, o + 1) << 8) | (mp_u8(b, o + 2) << 16) | (mp_u8(b, o + 3) << 24);

/// gs_aarch64_backend_parity: mp zero s [effect(mmap)] (dst, i, _u) -> int =.
effect(mmap) fn mp_zero_s(dst:int, i:int, _u:int) -> int =
  let _w = mp_sb(dst, i, 0) in dst + (_w & 0);

/// gs_aarch64_backend_parity: mp zero [effect(mmap)] (b, n) -> int =.
effect(mmap) fn mp_zero(b:int, n:int) -> int =
  (n <= 0) ? 0 : (iterate(mp_zero_s, n, b, 0) & 0);

/// gs_aarch64_backend_parity: mp emit w [effect(mmap)] (b, off, w) -> int =.
effect(mmap) fn mp_emit_w(b:int, off:int, w:int) -> int =
  let _0 = mp_p32(b, off, w & 4294967295) in off + 4 + (_0 & 0);

/// gs_aarch64_backend_parity: mp emit b [effect(mmap)] (b, off, v) -> int =.
effect(mmap) fn mp_emit_b(b:int, off:int, v:int) -> int =
  let _0 = mp_sb(b, off, v & 255) in off + 1 + (_0 & 0);

// Shared pure-GS oracle for compute(n)
/// gs_aarch64_backend_parity: mp step hash (acc, i) -> int =.
fn mp_step_hash(acc:int, i:int) -> int =
  ((i & 1) == 0)
    ? (((acc * 33) + i + 7) & 4294967295)
    : (((acc ^ ((i * 131) & 4294967295)) + 19) & 4294967295);

/// gs_aarch64_backend_parity: mp oracle fill s [effect(mmap)] (state, i, arr) -> int =.
effect(mmap) fn mp_oracle_fill_s(state:int, i:int, arr:int) -> int =
  let nxt = mp_step_hash(state, i) in
  let _w = mp_p32(arr, i * 4, nxt) in
  nxt + (_w & 0);

/// gs_aarch64_backend_parity: mp oracle sum s [effect(mmap)] (acc, i, arr) -> int =.
effect(mmap) fn mp_oracle_sum_s(acc:int, i:int, arr:int) -> int =
  (acc + mp_g32(arr, i * 4)) & 4294967295;

/// gs_aarch64_backend_parity: mp oracle compute [effect(mmap)] (n, arr) -> int =.
effect(mmap) fn mp_oracle_compute(n:int, arr:int) -> int =
  let _f = iterate(mp_oracle_fill_s, n, 5381, arr) in
  iterate(mp_oracle_sum_s, n, _f & 0, arr);

// ELF64 header builder (EM_X86_64=62, page=4096; EM_AARCH64=183, page=65536)
/// gs_aarch64_backend_parity: mp elf64 hdr [effect(mmap)] (b, mach, vaddr, entry_off, ...) -> int =.
effect(mmap) fn mp_elf64_hdr(b:int, mach:int, vaddr:int, entry_off:int, filesz:int, page:int) -> int =
  let _z = mp_zero(b, 120) in
  let _0 = mp_sb(b, 0 + (_z & 0), 127) in
  let _1 = mp_sb(b, 1, 69) in
  let _2 = mp_sb(b, 2, 76) in
  let _3 = mp_sb(b, 3, 70) in
  let _4 = mp_sb(b, 4, 2) in
  let _5 = mp_sb(b, 5, 1) in
  let _6 = mp_sb(b, 6, 1) in
  let _7 = mp_p16(b, 16, 2) in
  let _8 = mp_p16(b, 18, mach) in
  let _9 = mp_p32(b, 20, 1) in
  let _a = mp_p64(b, 24, vaddr + 120 + entry_off) in
  let _b = mp_p64(b, 32, 64) in
  let _c = mp_p16(b, 52, 64) in
  let _d = mp_p16(b, 54, 56) in
  let _e = mp_p16(b, 56, 1) in
  let _f = mp_p16(b, 58, 64) in
  let _g = mp_p32(b, 64, 1) in
  let _h = mp_p32(b, 68, 5) in
  let _i = mp_p64(b, 72, 0) in
  let _j = mp_p64(b, 80, vaddr) in
  let _k = mp_p64(b, 88, vaddr) in
  let _l = mp_p64(b, 96, filesz) in
  let _m = mp_p64(b, 104, filesz) in
  let _n = mp_p64(b, 112, page) in
  120 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d + _e + _f + _g + _h + _i + _j + _k + _l + _m + _n) & 0);

// AArch64 instruction encoders
/// gs_aarch64_backend_parity: a64 add reg (rd, rn, rm) -> int = 184549376 | (rm << 16) | (rn << 5) | rd;.
fn a64_add_reg(rd:int, rn:int, rm:int) -> int = 184549376 | (rm << 16) | (rn << 5) | rd;
/// gs_aarch64_backend_parity: a64 add lsl (rd, rn, rm, sh) -> int = 184549376 | (rm << 16) | ((sh & 31) << 10) | (rn << 5) | rd;.
fn a64_add_lsl(rd:int, rn:int, rm:int, sh:int) -> int = 184549376 | (rm << 16) | ((sh & 31) << 10) | (rn << 5) | rd;
/// gs_aarch64_backend_parity: a64 mov reg (rd, rm) -> int = 704644064 | (rm << 16) | rd;.
fn a64_mov_reg(rd:int, rm:int) -> int = 704644064 | (rm << 16) | rd;
/// gs_aarch64_backend_parity: a64 and imm1 (rd, rn) -> int = 301989888 | (rn << 5) | rd;.
fn a64_and_imm1(rd:int, rn:int) -> int = 301989888 | (rn << 5) | rd;
/// gs_aarch64_backend_parity: a64 cbnz (rt, off) -> int = 889192448 | ((off & 524287) << 5) | rt;.
fn a64_cbnz(rt:int, off:int) -> int = 889192448 | ((off & 524287) << 5) | rt;
/// gs_aarch64_backend_parity: a64 b lt (off) -> int = 1409286155 | ((off & 524287) << 5);.
fn a64_b_lt(off:int) -> int = 1409286155 | ((off & 524287) << 5);
/// gs_aarch64_backend_parity: a64 str w sc (rt, rn, rm) -> int = 3089135616 | (rm << 16) | (rn << 5) | rt;.
fn a64_str_w_sc(rt:int, rn:int, rm:int) -> int = 3089135616 | (rm << 16) | (rn << 5) | rt;
/// gs_aarch64_backend_parity: a64 ldr w sc (rt, rn, rm) -> int = 3093329920 | (rm << 16) | (rn << 5) | rt;.
fn a64_ldr_w_sc(rt:int, rn:int, rm:int) -> int = 3093329920 | (rm << 16) | (rn << 5) | rt;
/// gs_aarch64_backend_parity: a64 str x sp (rt, imm8) -> int = 4177527776 | ((imm8 & 4095) << 10) | rt;.
fn a64_str_x_sp(rt:int, imm8:int) -> int = 4177527776 | ((imm8 & 4095) << 10) | rt;

/// gs_aarch64_backend_parity: mp build a64 part1 [effect(mmap)] (b, o) -> int =.
effect(mmap) fn mp_build_a64_part1(b:int, o:int) -> int =
  let o1 = mp_emit_w(b, o, a64_and_imm1(2, 1)) in
  let o2 = mp_emit_w(b, o1, a64_cbnz(2, 5)) in
  let o3 = mp_emit_w(b, o2, a64_add_lsl(0, 0, 0, 5)) in
  let o4 = mp_emit_w(b, o3, a64_add_reg(0, 0, 1)) in
  let o5 = mp_emit_w(b, o4, a64_add_imm(0, 0, 7)) in
  let o6 = mp_emit_w(b, o5, 3596551104) in
  let o7 = mp_emit_w(b, o6, a64_movz(3, 131)) in
  let o8 = mp_emit_w(b, o7, a64_mul_reg(3, 1, 3)) in
  let o9 = mp_emit_w(b, o8, a64_eor_reg(0, 0, 3)) in
  let o10 = mp_emit_w(b, o9, a64_add_imm(0, 0, 19)) in
  mp_emit_w(b, o10, 3596551104);

/// gs_aarch64_backend_parity: mp build a64 part2 [effect(mmap)] (b, o) -> int =.
effect(mmap) fn mp_build_a64_part2(b:int, o:int) -> int =
  let o1 = mp_emit_w(b, o, 2847898621) in
  let o2 = mp_emit_w(b, o1, a64_sub64_imm(31, 31, 64)) in
  let o3 = mp_emit_w(b, o2, a64_mov_reg(19, 0)) in
  let o4 = mp_emit_w(b, o3, a64_movz(20, 5381)) in
  let o5 = mp_emit_w(b, o4, a64_movz(21, 0)) in
  let o6 = mp_emit_w(b, o5, a64_mov_reg(0, 20)) in
  let o7 = mp_emit_w(b, o6, a64_mov_reg(1, 21)) in
  let o8 = mp_emit_w(b, o7, a64_bl(0 - 18)) in
  let o9 = mp_emit_w(b, o8, a64_mov_reg(20, 0)) in
  let o10 = mp_emit_w(b, o9, a64_str_w_sc(20, 31, 21)) in
  let o11 = mp_emit_w(b, o10, a64_add_imm(21, 21, 1)) in
  let o12 = mp_emit_w(b, o11, a64_cmp_reg(21, 19)) in
  mp_emit_w(b, o12, a64_b_lt(0 - 7));

/// gs_aarch64_backend_parity: mp build a64 part3 [effect(mmap)] (b, o) -> int =.
effect(mmap) fn mp_build_a64_part3(b:int, o:int) -> int =
  let o1 = mp_emit_w(b, o, a64_movz(20, 0)) in
  let o2 = mp_emit_w(b, o1, a64_movz(21, 0)) in
  let o3 = mp_emit_w(b, o2, a64_ldr_w_sc(2, 31, 21)) in
  let o4 = mp_emit_w(b, o3, a64_add_reg(20, 20, 2)) in
  let o5 = mp_emit_w(b, o4, a64_add_imm(21, 21, 1)) in
  let o6 = mp_emit_w(b, o5, a64_cmp_reg(21, 19)) in
  let o7 = mp_emit_w(b, o6, a64_b_lt(0 - 4)) in
  let o8 = mp_emit_w(b, o7, a64_mov_reg(0, 20)) in
  let o9 = mp_emit_w(b, o8, a64_add64_imm(31, 31, 64)) in
  let o10 = mp_emit_w(b, o9, 2831252477) in
  mp_emit_w(b, o10, 3596551104);

/// gs_aarch64_backend_parity: mp build a64 start [effect(mmap)] (b, o) -> int =.
effect(mmap) fn mp_build_a64_start(b:int, o:int) -> int =
  let o1 = mp_emit_w(b, o, a64_movz(0, 10)) in
  let o2 = mp_emit_w(b, o1, a64_bl(0 - 25)) in
  let o3 = mp_emit_w(b, o2, a64_sub64_imm(31, 31, 16)) in
  let o4 = mp_emit_w(b, o3, a64_str_x_sp(0, 0)) in
  let o5 = mp_emit_w(b, o4, a64_movz64(0, 1)) in
  let o6 = mp_emit_w(b, o5, 2432697313) in
  let o7 = mp_emit_w(b, o6, a64_movz64(2, 8)) in
  let o8 = mp_emit_w(b, o7, a64_movz64(8, 64)) in
  let o9 = mp_emit_w(b, o8, 3556769793) in
  let o10 = mp_emit_w(b, o9, a64_movz64(0, 0)) in
  let o11 = mp_emit_w(b, o10, a64_movz64(8, 93)) in
  mp_emit_w(b, o11, 3556769793);

/// gs_aarch64_backend_parity: mp build aarch64 [effect(mmap)] (b) -> int =.
effect(mmap) fn mp_build_aarch64(b:int) -> int =
  let o0 = mp_elf64_hdr(b, 183, 4194304, 140, 308, 65536) in
  let o1 = mp_build_a64_part1(b, o0) in
  let o2 = mp_build_a64_part2(b, o1) in
  let o3 = mp_build_a64_part3(b, o2) in
  mp_build_a64_start(b, o3);

// x86_64 code emitter (byte stream, 145 bytes -> total 265 B)
/// gs_aarch64_backend_parity: mp b2 [effect(mmap)] (b, o, x0, x1) -> int =.
effect(mmap) fn mp_b2(b:int, o:int, x0:int, x1:int) -> int =
  let o1 = mp_emit_b(b, o, x0) in mp_emit_b(b, o1, x1);

/// gs_aarch64_backend_parity: mp b3 [effect(mmap)] (b, o, x0, x1, ...) -> int =.
effect(mmap) fn mp_b3(b:int, o:int, x0:int, x1:int, x2:int) -> int =
  let o1 = mp_b2(b, o, x0, x1) in mp_emit_b(b, o1, x2);

/// gs_aarch64_backend_parity: mp b4 [effect(mmap)] (b, o, x0, x1, ...) -> int =.
effect(mmap) fn mp_b4(b:int, o:int, x0:int, x1:int, x2:int, x3:int) -> int =
  let o1 = mp_b2(b, o, x0, x1) in mp_b2(b, o1, x2, x3);

/// gs_aarch64_backend_parity: mp build x64 step [effect(mmap)] (b, o) -> int =.
effect(mmap) fn mp_build_x64_step(b:int, o:int) -> int =
  let o1 = mp_b2(b, o, 137, 248) in
  let o2 = mp_b4(b, o1, 247, 198, 1, 0) in
  let o3 = mp_b2(b, o2, 0, 0) in
  let o4 = mp_b2(b, o3, 117, 9) in
  let o5 = mp_b3(b, o4, 107, 192, 33) in
  let o6 = mp_b2(b, o5, 1, 240) in
  let o7 = mp_b3(b, o6, 131, 192, 7) in
  let o8 = mp_emit_b(b, o7, 195) in
  let o9 = mp_b4(b, o8, 105, 214, 131, 0) in
  let o10 = mp_b2(b, o9, 0, 0) in
  let o11 = mp_b2(b, o10, 49, 208) in
  let o12 = mp_b3(b, o11, 131, 192, 19) in
  mp_emit_b(b, o12, 195);

/// gs_aarch64_backend_parity: mp build x64 comp [effect(mmap)] (b, o) -> int =.
effect(mmap) fn mp_build_x64_comp(b:int, o:int) -> int =
  let o1 = mp_b3(b, o, 83, 65, 84) in
  let o2 = mp_b2(b, o1, 65, 85) in
  let o3 = mp_b4(b, o2, 72, 131, 236, 64) in
  let o4 = mp_b3(b, o3, 65, 137, 252) in
  let o5 = mp_b4(b, o4, 65, 189, 5, 21) in
  let o6 = mp_b4(b, o5, 0, 0, 49, 219) in
  let o7 = mp_b3(b, o6, 68, 137, 239) in
  let o8 = mp_b2(b, o7, 137, 222) in
  let o9 = mp_emit_b(b, o8, 232) in
  let o10 = mp_emit_w(b, o9, 0 - 61) in
  let o11 = mp_b3(b, o10, 65, 137, 197) in
  let o12 = mp_b3(b, o11, 137, 4, 156) in
  let o13 = mp_b2(b, o12, 255, 195) in
  let o14 = mp_b3(b, o13, 68, 57, 227) in
  let o15 = mp_b2(b, o14, 124, 233) in
  let o16 = mp_b4(b, o15, 49, 192, 49, 219) in
  let o17 = mp_b3(b, o16, 3, 4, 156) in
  let o18 = mp_b2(b, o17, 255, 195) in
  let o19 = mp_b3(b, o18, 68, 57, 227) in
  let o20 = mp_b2(b, o19, 124, 246) in
  let o21 = mp_b4(b, o20, 72, 131, 196, 64) in
  let o22 = mp_b4(b, o21, 65, 93, 65, 92) in
  mp_b2(b, o22, 91, 195);

/// gs_aarch64_backend_parity: mp build x64 start [effect(mmap)] (b, o) -> int =.
effect(mmap) fn mp_build_x64_start(b:int, o:int) -> int =
  let o1 = mp_b3(b, o, 191, 10, 0) in
  let o2 = mp_b2(b, o1, 0, 0) in
  let o3 = mp_emit_b(b, o2, 232) in
  let o4 = mp_emit_w(b, o3, 0 - 77) in
  let o5 = mp_b4(b, o4, 72, 131, 236, 16) in
  let o6 = mp_b4(b, o5, 72, 137, 4, 36) in
  let o7 = mp_b3(b, o6, 184, 1, 0) in
  let o8 = mp_b2(b, o7, 0, 0) in
  let o9 = mp_b3(b, o8, 191, 1, 0) in
  let o10 = mp_b2(b, o9, 0, 0) in
  let o11 = mp_b3(b, o10, 72, 137, 230) in
  let o12 = mp_b3(b, o11, 186, 8, 0) in
  let o13 = mp_b2(b, o12, 0, 0) in
  let o14 = mp_b2(b, o13, 15, 5) in
  let o15 = mp_b3(b, o14, 184, 60, 0) in
  let o16 = mp_b4(b, o15, 0, 0, 49, 255) in
  mp_b2(b, o16, 15, 5);

/// gs_aarch64_backend_parity: mp build x86 64 [effect(mmap)] (b) -> int =.
effect(mmap) fn mp_build_x86_64(b:int) -> int =
  let o0 = mp_elf64_hdr(b, 62, 4194304, 98, 265, 4096) in
  let o1 = mp_build_x64_step(b, o0) in
  let o2 = mp_build_x64_comp(b, o1) in
  mp_build_x64_start(b, o2);

// Wasm32 MVP module builder (226 B)
/// gs_aarch64_backend_parity: mp build wasm hdr [effect(mmap)] (b, o) -> int =.
effect(mmap) fn mp_build_wasm_hdr(b:int, o:int) -> int =
  let o1 = mp_b4(b, o, 0, 97, 115, 109) in
  let o2 = mp_b4(b, o1, 1, 0, 0, 0) in
  // Type section (id=1, len=16)
  let o3 = mp_b4(b, o2, 1, 16, 3, 96) in
  let o4 = mp_b4(b, o3, 2, 127, 127, 1) in
  let o5 = mp_b4(b, o4, 127, 96, 1, 127) in
  let o6 = mp_b4(b, o5, 1, 127, 96, 0) in
  let o7 = mp_b2(b, o6, 1, 127) in
  // Function section (id=3, len=4) + Memory section (id=5, len=3)
  let o8 = mp_b4(b, o7, 3, 4, 3, 0) in
  let o9 = mp_b2(b, o8, 1, 2) in
  mp_b4(b, o9, 5, 3, 1, 0);

/// gs_aarch64_backend_parity: mp build wasm exp [effect(mmap)] (b, o) -> int =.
effect(mmap) fn mp_build_wasm_exp(b:int, o:int) -> int =
  let o1 = mp_emit_b(b, o, 1) in
  // Export section (id=7, len=38, 4 exports: memory, step_hash, compute, _start)
  let o2 = mp_b4(b, o1, 7, 41, 4, 6) in
  let o3 = mp_b4(b, o2, 109, 101, 109, 111) in
  let o4 = mp_b4(b, o3, 114, 121, 2, 0) in
  let o5 = mp_b4(b, o4, 9, 115, 116, 101) in
  let o6 = mp_b4(b, o5, 112, 95, 104, 97) in
  let o7 = mp_b4(b, o6, 115, 104, 0, 0) in
  let o8 = mp_b4(b, o7, 7, 99, 111, 109) in
  let o9 = mp_b4(b, o8, 112, 117, 116, 101) in
  let o10 = mp_b3(b, o9, 0, 1, 6) in
  let o11 = mp_b4(b, o10, 95, 115, 116, 97) in
  mp_b4(b, o11, 114, 116, 0, 2);

/// gs_aarch64_backend_parity: mp build wasm code0 [effect(mmap)] (b, o) -> int =.
effect(mmap) fn mp_build_wasm_code0(b:int, o:int) -> int =
  // Code section (id=10, len=143? computed below: 1 + 1+32 + 1+100 + 1+6 = 142 -> len=142)
  let o1 = mp_b4(b, o, 10, 143, 1, 3) in
  // body0 (32 bytes): step_hash
  let o2 = mp_b4(b, o1, 35, 0, 32, 1) in
  let o3 = mp_b4(b, o2, 65, 1, 113, 69) in
  let o4 = mp_b4(b, o3, 4, 127, 32, 0) in
  let o5 = mp_b4(b, o4, 65, 33, 108, 32) in
  let o6 = mp_b4(b, o5, 1, 106, 65, 7) in
  let o7 = mp_b4(b, o6, 106, 5, 32, 0) in
  let o8 = mp_b4(b, o7, 32, 1, 65, 131) in
  let o9 = mp_b4(b, o8, 1, 108, 115, 65) in
  mp_b4(b, o9, 19, 106, 11, 11);

/// gs_aarch64_backend_parity: mp build wasm code1 [effect(mmap)] (b, o) -> int =.
effect(mmap) fn mp_build_wasm_code1(b:int, o:int) -> int =
  // body1 (100 bytes): compute
  let o1 = mp_b4(b, o, 98, 1, 3, 127) in
  let o2 = mp_b3(b, o1, 65, 133, 42) in
  let o3 = mp_b4(b, o2, 33, 1, 65, 0) in
  let o4 = mp_b4(b, o3, 33, 2, 2, 64) in
  let o5 = mp_b4(b, o4, 3, 64, 32, 2) in
  let o6 = mp_b4(b, o5, 32, 0, 78, 13) in
  let o7 = mp_b4(b, o6, 1, 32, 1, 32) in
  let o8 = mp_b4(b, o7, 2, 16, 0, 33) in
  let o9 = mp_b4(b, o8, 1, 32, 2, 65) in
  let o10 = mp_b4(b, o9, 2, 116, 32, 1) in
  let o11 = mp_b4(b, o10, 54, 2, 0, 32) in
  let o12 = mp_b4(b, o11, 2, 65, 1, 106) in
  let o13 = mp_b4(b, o12, 33, 2, 12, 0) in
  let o14 = mp_b4(b, o13, 11, 11, 65, 0) in
  let o15 = mp_b4(b, o14, 33, 3, 65, 0) in
  let o16 = mp_b4(b, o15, 33, 2, 2, 64) in
  let o17 = mp_b4(b, o16, 3, 64, 32, 2) in
  let o18 = mp_b4(b, o17, 32, 0, 78, 13) in
  let o19 = mp_b4(b, o18, 1, 32, 3, 32) in
  let o20 = mp_b4(b, o19, 2, 65, 2, 116) in
  let o21 = mp_b4(b, o20, 40, 2, 0, 106) in
  let o22 = mp_b4(b, o21, 33, 3, 32, 2) in
  let o23 = mp_b4(b, o22, 65, 1, 106, 33) in
  let o24 = mp_b4(b, o23, 2, 12, 0, 11) in
  let o25 = mp_b4(b, o24, 11, 32, 3, 11) in
  // body2 (6 bytes): _start() -> compute(10)
  let o26 = mp_b4(b, o25, 6, 0, 65, 10) in
  mp_b3(b, o26, 16, 1, 11);

/// gs_aarch64_backend_parity: mp build wasm32 [effect(mmap)] (b) -> int =.
effect(mmap) fn mp_build_wasm32(b:int) -> int =
  let o1 = mp_build_wasm_hdr(b, 0) in
  let o2 = mp_build_wasm_exp(b, o1) in
  let o3 = mp_build_wasm_code0(b, o2) in
  mp_build_wasm_code1(b, o3);

/// gs_aarch64_backend_parity: mp verify elf64 [effect(mmap)] (b, mach, want) -> int =.
effect(mmap) fn mp_verify_elf64(b:int, mach:int, want:int) -> int =
  (mp_u8(b, 0) == 127 && mp_u8(b, 1) == 69 && mp_u8(b, 2) == 76 && mp_u8(b, 3) == 70 &&
   mp_u8(b, 4) == 2 && mp_u8(b, 5) == 1 && mp_g16(b, 16) == 2 && mp_g16(b, 18) == mach &&
   mp_g32(b, 64) == 1 && mp_g32(b, 68) == 5 && want >= 120) ? 1 : 0;

/// gs_aarch64_backend_parity: mp path c4 a64 [effect(mmap)] (p) -> int =.
effect(mmap) fn mp_path_c4_a64(p:int) -> int =
  let _0 = mp_b4(p, 0, 47, 116, 109, 112) in
  let _1 = mp_b4(p, _0, 47, 103, 115, 95) in
  let _2 = mp_b4(p, _1, 99, 52, 95, 97) in
  let _3 = mp_b4(p, _2, 97, 114, 99, 104) in
  let _4 = mp_b4(p, _3, 54, 52, 46, 101) in
  let _5 = mp_b3(p, _4, 108, 102, 0) in
  p + (_5 & 0);

/// gs_aarch64_backend_parity: mp path c4 x64 [effect(mmap)] (p) -> int =.
effect(mmap) fn mp_path_c4_x64(p:int) -> int =
  let _0 = mp_b4(p, 0, 47, 116, 109, 112) in
  let _1 = mp_b4(p, _0, 47, 103, 115, 95) in
  let _2 = mp_b4(p, _1, 99, 52, 95, 120) in
  let _3 = mp_b4(p, _2, 56, 54, 95, 54) in
  let _4 = mp_b4(p, _3, 52, 46, 101, 108) in
  let _5 = mp_b2(p, _4, 102, 0) in
  p + (_5 & 0);

/// gs_aarch64_backend_parity: mp path c4 wasm [effect(mmap)] (p) -> int =.
effect(mmap) fn mp_path_c4_wasm(p:int) -> int =
  let _0 = mp_b4(p, 0, 47, 116, 109, 112) in
  let _1 = mp_b4(p, _0, 47, 103, 115, 95) in
  let _2 = mp_b4(p, _1, 99, 52, 95, 119) in
  let _3 = mp_b4(p, _2, 97, 115, 109, 51) in
  let _4 = mp_b4(p, _3, 50, 46, 119, 97) in
  let _5 = mp_b3(p, _4, 115, 109, 0) in
  p + (_5 & 0);

/// gs_aarch64_backend_parity: mp write file [effect(openat,write,fsync,close)] (path, buf, n) -> int =.
effect(openat,write,fsync,close) fn mp_write_file(path:int, buf:int, n:int) -> int =
  let fd = sys_openat(0 - 100, path, a64_open_wr_flags(0), 493) in
  (fd < 0) ? (0 - 1) : (
    let wr = sys_write(fd, buf, n) in
    let _fs = sys_fsync(fd) in
    let _cl = sys_close(fd) in
    ((wr == n) ? 0 : (0 - 2)) + ((_fs + _cl) & 0)
  );

/// gs_aarch64_backend_parity: mp print ok [effect(mmap,write)] (out) -> int =.
effect(mmap,write) fn mp_print_ok(out:int) -> int =
  let _0 = mp_b4(out, 0, 77, 65, 95, 80) in
  let _1 = mp_b4(out, _0, 65, 82, 73, 84) in
  let _2 = mp_b4(out, _1, 89, 95, 69, 77) in
  let _3 = mp_b4(out, _2, 73, 84, 61, 80) in
  let _4 = mp_b4(out, _3, 65, 83, 83, 10) in
  sys_write(1, out, _4);

/// gs_aarch64_backend_parity: main [effect(mmap,openat,write,fsync,close,exit_group)] (argc) -> int =.
effect(mmap,openat,write,fsync,close,exit_group) fn main(argc:int) -> int =
  let _a = argc & 0 in
  let mem = sys_mmap_rw(8192) in
  (mem <= 0) ? sys_exit(11) : (
    let oracle = mp_oracle_compute(10, mem + 4096 + (_a & 0)) in
    (oracle != 274618658) ? sys_exit(12) : (
      let ba = mem in
      let bx = mem + 1024 in
      let bw = mem + 2048 in
      let la = mp_build_aarch64(ba) in
      let lx = mp_build_x86_64(bx + (la & 0)) in
      let lw = mp_build_wasm32(bw + (lx & 0)) in
      (la != 308 || mp_verify_elf64(ba, 183, la) != 1) ? sys_exit(21) :
      (lx != 265 || mp_verify_elf64(bx, 62, lx) != 1) ? sys_exit(22) :
      (lw != 226 || mp_u8(bw, 0) != 0 || mp_u8(bw, 1) != 97 ||
       mp_u8(bw, 2) != 115 || mp_u8(bw, 3) != 109 || mp_g32(bw, 4) != 1) ? sys_exit(23) :
      (mp_write_file(mp_path_c4_a64(mem + 3072), ba, la) != 0) ? sys_exit(24) :
      (mp_write_file(mp_path_c4_x64(mem + 3200), bx, lx) != 0) ? sys_exit(25) :
      (mp_write_file(mp_path_c4_wasm(mem + 3328), bw, lw) != 0) ? sys_exit(26) :
      let wr = mp_print_ok(mem + 3584) in
      sys_exit((wr == 20) ? 0 : 27)
    )
  );
