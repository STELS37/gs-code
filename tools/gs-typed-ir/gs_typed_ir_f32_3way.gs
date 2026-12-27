import "std/slice.gs"

// tools/gs-typed-ir/gs_typed_ir_f32_3way.gs
// Phase 2 Revolution Core: Unified Typed IR (GSTI1) -> 3-Way Hardware IEEE-754 f32 + i32 Compiler
// Targets: x86_64 Linux ELF64 (SSE2 f32 + ALU), AArch64 Linux ELF64 (ARMv8 FP + ALU), WASM32 (.wasm)
// Zero libc, deterministic (DET=2/2), fail-closed type & target capability verifier.
//
// GSTI1 IR stream format (in-memory buffer, 8 bytes per instruction after 16-byte header):
//   Header (16 B):
//     +0..3  : magic "GST1" (0x31545347 = 827609927)
//     +4..7  : n_insns (u32, 1..254)
//     +8..11 : req_caps (u32 bitmask: 0=pure, 1=fs, 2=net, 4=proc)
//     +12..15: reserved (0)
//   Instruction i (at offset 16 + i*8):
//     +0..3  : opcode (u32)
//     +4..7  : imm32 (i32 or IEEE-754 f32 raw bits)
//
// Opcodes:
//   1 = I32_CONST(imm32)    -> push i32
//   2 = F32_CONST(bits32)   -> push f32
//   3 = I32_ADD             -> i32,i32 -> i32
//   4 = I32_SUB             -> i32,i32 -> i32
//   5 = I32_MUL             -> i32,i32 -> i32
//   6 = I32_XOR             -> i32,i32 -> i32
//  10 = F32_ADD             -> f32,f32 -> f32
//  11 = F32_SUB             -> f32,f32 -> f32
//  12 = F32_MUL             -> f32,f32 -> f32
//  13 = F32_DIV             -> f32,f32 -> f32
//  14 = I32_TO_F32          -> i32 -> f32
//  15 = F32_TO_I32          -> f32 -> i32
//  16 = RET_I32             -> i32 -> exit/return
//
// Error codes (negative, fail-closed):
//  -10 = E_BAD_MAGIC
//  -11 = E_BAD_LEN
//  -12 = E_UNKNOWN_OP
//  -20 = E_TARGET_UNSUPPORTED_CAP
//  -21 = E_TYPE_MISMATCH
//  -22 = E_STACK_UNDERFLOW
//  -23 = E_STACK_OVERFLOW
//  -24 = E_NO_RET

/// Loads an unsigned byte from a buffer at the given offset.
fn w27_tf32_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a single byte into a buffer at the given offset.
fn w27_tf32_put_b(b:int, o:int, v:int) -> int = b + (buf_set_byte(b, o, v & 255) & 0);

/// Writes eight consecutive bytes packed into a 64-bit value.
fn put_b_pack8(b:int, off:int, w:int, n:int) -> int =
  let z0 = w27_tf32_put_b(b, off, w & 255) in
  let z1 = n > 1 ? w27_tf32_put_b(b, off + 1, (w >> 8) & 255) : z0 in
  let z2 = n > 2 ? w27_tf32_put_b(b, off + 2, (w >> 16) & 255) : z1 in
  let z3 = n > 3 ? w27_tf32_put_b(b, off + 3, (w >> 24) & 255) : z2 in
  let z4 = n > 4 ? w27_tf32_put_b(b, off + 4, (w >> 32) & 255) : z3 in
  let z5 = n > 5 ? w27_tf32_put_b(b, off + 5, (w >> 40) & 255) : z4 in
  let z6 = n > 6 ? w27_tf32_put_b(b, off + 6, (w >> 48) & 255) : z5 in
  n > 7 ? w27_tf32_put_b(b, off + 7, (w >> 56) & 255) : z6;


/// Initializes an empty typed f32 IR instruction buffer.
fn ir_begin(ir:int, caps:int) -> int =
  let u0 = bslice_put_u32_le_ret(ir, 0, 827609927) in
  let u1 = bslice_put_u32_le_ret(u0, 4, 0) in
  let u2 = bslice_put_u32_le_ret(u1, 8, caps) in
  let u3 = bslice_put_u32_le_ret(u2, 12, 0) in
  0 + (u3 & 0);

/// Appends one typed f32 IR instruction to the program buffer.
fn ir_push(ir:int, op:int, imm:int) -> int =
  let n = bslice_get_u32_le(ir, 4) in
  let off = 16 + n * 8 in
  let u0 = bslice_put_u32_le_ret(ir, off, op) in
  let u1 = bslice_put_u32_le_ret(u0, off + 4, imm) in
  let u2 = bslice_put_u32_le_ret(u1, 4, n + 1) in
  n + 1 + (u2 & 0);

// Target capability mask:
//   target 0 (x86_64-linux): caps 7 (fs|net|proc)
//   target 1 (aarch64-linux): caps 7 (fs|net|proc)
//   target 2 (wasm32-pure): caps 0 (pure compute only; fs/net/proc rejected fail-closed)
/// Returns the capability bitmask supported by a compilation target.
fn target_cap_mask(tgt:int) -> int =
  tgt == 0 ? 7 : tgt == 1 ? 7 : tgt == 2 ? 0 : (0 - 1);

// ---- Fail-closed Typed IR Verifier ----
/// Type-checks a single typed f32 IR instruction step.
fn verify_step(st:int, i:int, base:int) -> int =
  st < 0 ? st :
  let ir = base + 1024 in
  let stk = base + 4096 in
  let sp = st & 65535 in
  let has_ret = (st >> 16) & 1 in
  let op = bslice_get_u32_le(ir, 16 + i * 8) in
  op == 1 ? (
    sp >= 128 ? (0 - 23) :
    let uw = bslice_put_u32_le_ret(stk, sp * 4, 1) in
    ((has_ret << 16) | (sp + 1)) + (uw & 0)
  ) :
  op == 2 ? (
    sp >= 128 ? (0 - 23) :
    let uw = bslice_put_u32_le_ret(stk, sp * 4, 2) in
    ((has_ret << 16) | (sp + 1)) + (uw & 0)
  ) :
  (op >= 3 && op <= 6) ? (
    sp < 2 ? (0 - 22) :
    (bslice_get_u32_le(stk, (sp - 1) * 4) != 1 || bslice_get_u32_le(stk, (sp - 2) * 4) != 1) ? (0 - 21) :
    let uw = bslice_put_u32_le_ret(stk, (sp - 2) * 4, 1) in
    ((has_ret << 16) | (sp - 1)) + (uw & 0)
  ) :
  (op >= 10 && op <= 13) ? (
    sp < 2 ? (0 - 22) :
    (bslice_get_u32_le(stk, (sp - 1) * 4) != 2 || bslice_get_u32_le(stk, (sp - 2) * 4) != 2) ? (0 - 21) :
    let uw = bslice_put_u32_le_ret(stk, (sp - 2) * 4, 2) in
    ((has_ret << 16) | (sp - 1)) + (uw & 0)
  ) :
  op == 14 ? (
    sp < 1 ? (0 - 22) :
    bslice_get_u32_le(stk, (sp - 1) * 4) != 1 ? (0 - 21) :
    let uw = bslice_put_u32_le_ret(stk, (sp - 1) * 4, 2) in
    ((has_ret << 16) | sp) + (uw & 0)
  ) :
  op == 15 ? (
    sp < 1 ? (0 - 22) :
    bslice_get_u32_le(stk, (sp - 1) * 4) != 2 ? (0 - 21) :
    let uw = bslice_put_u32_le_ret(stk, (sp - 1) * 4, 1) in
    ((has_ret << 16) | sp) + (uw & 0)
  ) :
  op == 16 ? (
    sp < 1 ? (0 - 22) :
    bslice_get_u32_le(stk, (sp - 1) * 4) != 1 ? (0 - 21) :
    (1 << 16) | (sp - 1)
  ) :
  (0 - 12);

/// Validates the entire typed f32 IR instruction sequence.
fn ir_verify(base:int, tgt:int) -> int =
  let ir = base + 1024 in
  let magic = bslice_get_u32_le(ir, 0) in
  magic != 827609927 ? (0 - 10) :
  let n = bslice_get_u32_le(ir, 4) in
  (n < 1 || n > 254) ? (0 - 11) :
  let caps = bslice_get_u32_le(ir, 8) in
  let tmask = target_cap_mask(tgt) in
  tmask < 0 ? (0 - 20) :
  (caps & (tmask ^ (0 - 1))) != 0 ? (0 - 20) :
  let fin = iterate(verify_step, n, 0, base) in
  fin < 0 ? fin :
  ((fin >> 16) & 1) == 0 ? (0 - 24) : 0;

// ---- Shared ELF64 static zero-libc header (120 B: 64 B Ehdr + 56 B Phdr) ----
/// Writes a minimal ELF64 executable header into the output buffer.
fn emit_elf64_hdr(out:int, e_machine:int, filesz:int) -> int =
  let p = w27_tf32_put_b(out, 0, 127) in
  let p = put_b_pack8(p, 1, 1103844756549, 7) in
  let p = bslice_put_u32_le_ret(bslice_put_u32_le_ret(p, 8, 0), (8) + 4, 0) in
  let p = bslice_put_u16_le_ret(p, 16, 2) in
  let p = bslice_put_u16_le_ret(p, 18, e_machine) in
  let p = bslice_put_u32_le_ret(p, 20, 1) in
  let p = bslice_put_u32_le_ret(bslice_put_u32_le_ret(p, 24, 4194424), (24) + 4, 0) in
  let p = bslice_put_u32_le_ret(bslice_put_u32_le_ret(p, 32, 64), (32) + 4, 0) in
  let p = bslice_put_u32_le_ret(bslice_put_u32_le_ret(p, 40, 0), (40) + 4, 0) in
  let p = bslice_put_u32_le_ret(p, 48, 0) in
  let p = bslice_put_u16_le_ret(p, 52, 64) in
  let p = bslice_put_u16_le_ret(p, 54, 56) in
  let p = bslice_put_u16_le_ret(p, 56, 1) in
  let p = bslice_put_u16_le_ret(p, 58, 64) in
  let p = bslice_put_u16_le_ret(p, 60, 0) in
  let p = bslice_put_u16_le_ret(p, 62, 0) in
  let p = bslice_put_u32_le_ret(p, 64, 1) in
  let p = bslice_put_u32_le_ret(p, 68, 5) in
  let p = bslice_put_u32_le_ret(bslice_put_u32_le_ret(p, 72, 0), (72) + 4, 0) in
  let p = bslice_put_u32_le_ret(bslice_put_u32_le_ret(p, 80, 4194304), (80) + 4, 0) in
  let p = bslice_put_u32_le_ret(bslice_put_u32_le_ret(p, 88, 4194304), (88) + 4, 0) in
  let p = bslice_put_u32_le_ret(bslice_put_u32_le_ret(p, 96, filesz), (96) + 4, 0) in
  let p = bslice_put_u32_le_ret(bslice_put_u32_le_ret(p, 104, filesz), (104) + 4, 0) in
  let p = bslice_put_u32_le_ret(bslice_put_u32_le_ret(p, 112, 4096), (112) + 4, 0) in
  120 + (p & 0);

// ---- Backend 0: x86_64 Linux ELF64 (SSE2 f32 + ALU) ----
/// Appends one raw x86-64 machine code byte.
fn x64_b1(c:int, p:int, a:int) -> int =
  let u = w27_tf32_put_b(c, p, a) in p + 1 + (u & 0);
/// Appends two raw x86-64 machine code bytes.
fn x64_b2(c:int, p:int, a:int, b:int) -> int =
  let u1 = w27_tf32_put_b(c, p, a) in
  let u2 = w27_tf32_put_b(u1, p + 1, b) in p + 2 + (u2 & 0);
/// Appends a 32-bit little-endian x86-64 immediate or displacement.
fn x64_b4(c:int, p:int, a:int, b:int, d:int, e:int) -> int =
  let u1 = w27_tf32_put_b(c, p, a) in
  let u2 = w27_tf32_put_b(u1, p + 1, b) in
  let u3 = w27_tf32_put_b(u2, p + 2, d) in
  let u4 = w27_tf32_put_b(u3, p + 3, e) in p + 4 + (u4 & 0);

/// Emits x86-64 SSE instructions for one f32 IR operation.
fn x64_emit_fop(c:int, p:int, sse_op:int) -> int =
  let p = x64_b2(c, p, 89, 88) in
  let p = x64_b4(c, p, 102, 15, 110, 201) in
  let p = x64_b4(c, p, 102, 15, 110, 192) in
  let p = x64_b4(c, p, 243, 15, sse_op, 193) in
  let p = x64_b4(c, p, 102, 15, 126, 192) in
  x64_b1(c, p, 80);

/// Lowers the next typed f32 IR instruction to x86-64 code.
fn x64_step(pos:int, i:int, base:int) -> int =
  let ir = base + 1024 in
  let c = base + 8192 + 120 in
  let op = bslice_get_u32_le(ir, 16 + i * 8) in
  let imm = bslice_get_u32_le(ir, 16 + i * 8 + 4) in
  (op == 1 || op == 2) ? (
    let p = x64_b1(c, pos, 184) in
    let uw = bslice_put_u32_le_ret(c, p, imm) in
    x64_b1(uw, p + 4, 80)
  ) :
  op == 3 ? (
    let p = x64_b2(c, pos, 89, 88) in
    let p = x64_b2(c, p, 1, 200) in
    x64_b1(c, p, 80)
  ) :
  op == 4 ? (
    let p = x64_b2(c, pos, 89, 88) in
    let p = x64_b2(c, p, 41, 200) in
    x64_b1(c, p, 80)
  ) :
  op == 5 ? (
    let p = x64_b2(c, pos, 89, 88) in
    x64_b4(c, p, 15, 175, 193, 80)
  ) :
  op == 6 ? (
    let p = x64_b2(c, pos, 89, 88) in
    let p = x64_b2(c, p, 49, 200) in
    x64_b1(c, p, 80)
  ) :
  op == 10 ? x64_emit_fop(c, pos, 88) :
  op == 11 ? x64_emit_fop(c, pos, 92) :
  op == 12 ? x64_emit_fop(c, pos, 89) :
  op == 13 ? x64_emit_fop(c, pos, 94) :
  op == 14 ? (
    let p = x64_b1(c, pos, 88) in
    let p = x64_b4(c, p, 243, 15, 42, 192) in
    let p = x64_b4(c, p, 102, 15, 126, 192) in
    x64_b1(c, p, 80)
  ) :
  op == 15 ? (
    let p = x64_b1(c, pos, 88) in
    let p = x64_b4(c, p, 102, 15, 110, 192) in
    let p = x64_b4(c, p, 243, 15, 44, 192) in
    x64_b1(c, p, 80)
  ) :
  op == 16 ? (
    let p = x64_b2(c, pos, 95, 184) in
    let uw = bslice_put_u32_le_ret(c, p, 60) in
    x64_b2(uw, p + 4, 15, 5)
  ) : pos;

/// Compiles a verified typed f32 IR program into an x86-64 ELF64 binary.
fn compile_x86_64(base:int) -> int =
  let v = ir_verify(base, 0) in
  v < 0 ? v :
  let n = bslice_get_u32_le(base + 1024, 4) in
  let clen = iterate(x64_step, n, 0, base) in
  let total = 120 + clen in
  let uh = emit_elf64_hdr(base + 8192, 62, total) in
  total + (uh & 0);

// ---- Backend 1: AArch64 Linux ELF64 (ARMv8 FP s0/s1 + ALU) ----
/// Appends a 32-bit little-endian AArch64 instruction word.
fn a64_w(c:int, p:int, insn:int) -> int =
  let u = bslice_put_u32_le_ret(c, p, insn) in p + 4 + (u & 0);

/// Emits AArch64 NEON/FP instructions for one f32 IR operation.
fn a64_fop(c:int, p:int, fp_insn:int) -> int =
  let p = a64_w(c, p, 3091269601) in
  let p = a64_w(c, p, 3091269600) in
  let p = a64_w(c, p, 505872417) in
  let p = a64_w(c, p, 505872384) in
  let p = a64_w(c, p, fp_insn) in
  let p = a64_w(c, p, 505806848) in
  a64_w(c, p, 3089043424);

/// Lowers the next typed f32 IR instruction to AArch64 code.
fn a64_step(pos:int, i:int, base:int) -> int =
  let ir = base + 1024 in
  let c = base + 8192 + 120 in
  let op = bslice_get_u32_le(ir, 16 + i * 8) in
  let imm = bslice_get_u32_le(ir, 16 + i * 8 + 4) in
  (op == 1 || op == 2) ? (
    let lo = imm & 65535 in
    let hi = (imm >> 16) & 65535 in
    let p = a64_w(c, pos, 1384120320 | (lo << 5)) in
    let p = a64_w(c, p, 1923088384 | (hi << 5)) in
    a64_w(c, p, 3089043424)
  ) :
  op == 3 ? (
    let p = a64_w(c, pos, 3091269601) in
    let p = a64_w(c, p, 3091269600) in
    let p = a64_w(c, p, 184614912) in
    a64_w(c, p, 3089043424)
  ) :
  op == 4 ? (
    let p = a64_w(c, pos, 3091269601) in
    let p = a64_w(c, p, 3091269600) in
    let p = a64_w(c, p, 1258356736) in
    a64_w(c, p, 3089043424)
  ) :
  op == 5 ? (
    let p = a64_w(c, pos, 3091269601) in
    let p = a64_w(c, p, 3091269600) in
    let p = a64_w(c, p, 453082112) in
    a64_w(c, p, 3089043424)
  ) :
  op == 6 ? (
    let p = a64_w(c, pos, 3091269601) in
    let p = a64_w(c, p, 3091269600) in
    let p = a64_w(c, p, 1241579520) in
    a64_w(c, p, 3089043424)
  ) :
  op == 10 ? a64_fop(c, pos, 505489408) :
  op == 11 ? a64_fop(c, pos, 505493504) :
  op == 12 ? a64_fop(c, pos, 505481216) :
  op == 13 ? a64_fop(c, pos, 505485312) :
  op == 14 ? (
    let p = a64_w(c, pos, 3091269600) in
    let p = a64_w(c, p, 505544704) in
    let p = a64_w(c, p, 505806848) in
    a64_w(c, p, 3089043424)
  ) :
  op == 15 ? (
    let p = a64_w(c, pos, 3091269600) in
    let p = a64_w(c, p, 505872384) in
    let p = a64_w(c, p, 506986496) in
    a64_w(c, p, 3089043424)
  ) :
  op == 16 ? (
    let p = a64_w(c, pos, 3091269600) in
    let p = a64_w(c, p, 3531606952) in
    a64_w(c, p, 3556769793)
  ) : pos;

/// Compiles a verified typed f32 IR program into an AArch64 ELF64 binary.
fn compile_aarch64(base:int) -> int =
  let v = ir_verify(base, 1) in
  v < 0 ? v :
  let n = bslice_get_u32_le(base + 1024, 4) in
  let clen = iterate(a64_step, n, 0, base) in
  let total = 120 + clen in
  let uh = emit_elf64_hdr(base + 8192, 183, total) in
  total + (uh & 0);

// ---- Backend 2: WASM32 Binary Module (.wasm) ----
/// Encodes a signed 32-bit integer in WebAssembly LEB128 format.
fn wasm_sleb32(c:int, p:int, v:int) -> int =
  let sv = (v & 2147483648) != 0 ? (v | (0 - 4294967296)) : (v & 2147483647) in
  let u0 = w27_tf32_put_b(c, p, (sv & 127) | 128) in
  let u1 = w27_tf32_put_b(u0, p + 1, ((sv >> 7) & 127) | 128) in
  let u2 = w27_tf32_put_b(u1, p + 2, ((sv >> 14) & 127) | 128) in
  let u3 = w27_tf32_put_b(u2, p + 3, ((sv >> 21) & 127) | 128) in
  let u4 = w27_tf32_put_b(u3, p + 4, (sv >> 28) & 127) in
  p + 5 + (u4 & 0);

/// Encodes an unsigned integer in WebAssembly LEB128 format.
fn wasm_uleb(c:int, p:int, v:int) -> int =
  v < 128 ? (let u = w27_tf32_put_b(c, p, v) in p + 1 + (u & 0)) :
  let u1 = w27_tf32_put_b(c, p, (v & 127) | 128) in
  let u2 = w27_tf32_put_b(u1, p + 1, (v >> 7) & 127) in
  p + 2 + (u2 & 0);

/// Lowers the next typed f32 IR instruction to WebAssembly bytecode.
fn wasm_step(pos:int, i:int, base:int) -> int =
  let ir = base + 1024 in
  let c = base + 24576 in
  let op = bslice_get_u32_le(ir, 16 + i * 8) in
  let imm = bslice_get_u32_le(ir, 16 + i * 8 + 4) in
  op == 1 ? (let u = w27_tf32_put_b(c, pos, 65) in wasm_sleb32(u, pos + 1, imm)) :
  op == 2 ? (let u = w27_tf32_put_b(c, pos, 67) in let u2 = bslice_put_u32_le_ret(u, pos + 1, imm) in pos + 5 + (u2 & 0)) :
  op == 3 ? (let u = w27_tf32_put_b(c, pos, 106) in pos + 1 + (u & 0)) :
  op == 4 ? (let u = w27_tf32_put_b(c, pos, 107) in pos + 1 + (u & 0)) :
  op == 5 ? (let u = w27_tf32_put_b(c, pos, 108) in pos + 1 + (u & 0)) :
  op == 6 ? (let u = w27_tf32_put_b(c, pos, 115) in pos + 1 + (u & 0)) :
  op == 10 ? (let u = w27_tf32_put_b(c, pos, 146) in pos + 1 + (u & 0)) :
  op == 11 ? (let u = w27_tf32_put_b(c, pos, 147) in pos + 1 + (u & 0)) :
  op == 12 ? (let u = w27_tf32_put_b(c, pos, 148) in pos + 1 + (u & 0)) :
  op == 13 ? (let u = w27_tf32_put_b(c, pos, 149) in pos + 1 + (u & 0)) :
  op == 14 ? (let u = w27_tf32_put_b(c, pos, 178) in pos + 1 + (u & 0)) :
  op == 15 ? (let u = w27_tf32_put_b(c, pos, 168) in pos + 1 + (u & 0)) :
  op == 16 ? (let u = w27_tf32_put_b(c, pos, 15) in pos + 1 + (u & 0)) : pos;

/// Copies a byte slice between buffers recursively.
fn w27_tf32_copy_step(st:int, i:int, base:int) -> int =
  let src = base + 24576 in
  let dst = base + 8192 + st in
  let u = w27_tf32_put_b(dst, i, w27_tf32_ub(src, i)) in
  st + (u & 0);

/// Writes the WebAssembly module header and type section.
fn wasm_hdr_emit(o:int) -> int =
  let p = w27_tf32_put_b(o, 0, 0) in
  let p_u0 = put_b_pack8(p, 1, 72057594061878113, 8) in
  let p_u1 = put_b_pack8(p, 9, 145099255283974405, 8) in
  let p_u2 = put_b_pack8(p, 17, 7020271796616626177, 8) in
  let p = put_b_pack8(p, 25, 28265, 3) in
  w27_tf32_put_b(p, 28, 0);

/// Compiles a verified typed f32 IR program into a wasm32 module.
fn compile_wasm32(base:int) -> int =
  let v = ir_verify(base, 2) in
  v < 0 ? v :
  let n = bslice_get_u32_le(base + 1024, 4) in
  let blen = iterate(wasm_step, n, 0, base) in
  let o = wasm_hdr_emit(base + 8192) in
  let body_payload = 1 + blen + 1 in
  let body_uleb_sz = body_payload < 128 ? 1 : 2 in
  let sec_payload = 1 + body_uleb_sz + body_payload in
  let o1 = w27_tf32_put_b(o, 29, 10) in
  let p = wasm_uleb(o1, 30, sec_payload) in
  let o2 = w27_tf32_put_b(o1, p, 1) in
  let p = wasm_uleb(o2, p + 1, body_payload) in
  let o3 = w27_tf32_put_b(o2, p, 0) in
  let p = p + 1 + (o3 & 0) in
  let ucp = iterate(w27_tf32_copy_step, blen, p, base) in
  let p = p + blen + (ucp & 0) in
  let o4 = w27_tf32_put_b(o3, p, 11) in
  p + 1 + (o4 & 0);

// ---- Built-in Canonical Typed IR Programs ----
// Prog 0 (arith): ((17 + 25) * 3 - 6) = 120 -> f32(120.0) * 1.5 + 3.25 = 183.25 / 2.0 = 91.625 -> i32(91) ^ 10 = 81
/// Constructs the sample arithmetic f32 IR test program.
fn build_prog_arith(ir:int) -> int =
  let u = ir_begin(ir, 0) in
  let u = ir_push(ir, 1, 17) in
  let u = ir_push(ir, 1, 25) in
  let u = ir_push(ir, 3, 0) in
  let u = ir_push(ir, 1, 3) in
  let u = ir_push(ir, 5, 0) in
  let u = ir_push(ir, 1, 6) in
  let u = ir_push(ir, 4, 0) in
  let u = ir_push(ir, 14, 0) in
  let u = ir_push(ir, 2, 1069547520) in
  let u = ir_push(ir, 12, 0) in
  let u = ir_push(ir, 2, 1078984704) in
  let u = ir_push(ir, 10, 0) in
  let u = ir_push(ir, 2, 1073741824) in
  let u = ir_push(ir, 13, 0) in
  let u = ir_push(ir, 15, 0) in
  let u = ir_push(ir, 1, 10) in
  let u = ir_push(ir, 6, 0) in
  ir_push(ir, 16, 0);

// Prog 1 (physics60): Real 60 FPS game physics kinematics step in IEEE-754 f32!
/// Constructs the 60-step physics integration f32 IR test program.
fn build_prog_physics60(ir:int) -> int =
  let u = ir_begin(ir, 0) in
  let u = ir_push(ir, 2, 1095237632) in
  let u = ir_push(ir, 2, 3239892419) in
  let u = ir_push(ir, 2, 1065353216) in
  let u = ir_push(ir, 2, 1114636288) in
  let u = ir_push(ir, 13, 0) in
  let u = ir_push(ir, 12, 0) in
  let u = ir_push(ir, 10, 0) in
  let u = ir_push(ir, 2, 1065353216) in
  let u = ir_push(ir, 2, 1114636288) in
  let u = ir_push(ir, 13, 0) in
  let u = ir_push(ir, 12, 0) in
  let u = ir_push(ir, 2, 1095237632) in
  let u = ir_push(ir, 2, 3248281027) in
  let u = ir_push(ir, 2, 1065353216) in
  let u = ir_push(ir, 2, 1114636288) in
  let u = ir_push(ir, 13, 0) in
  let u = ir_push(ir, 12, 0) in
  let u = ir_push(ir, 10, 0) in
  let u = ir_push(ir, 2, 1065353216) in
  let u = ir_push(ir, 2, 1114636288) in
  let u = ir_push(ir, 13, 0) in
  let u = ir_push(ir, 12, 0) in
  let u = ir_push(ir, 10, 0) in
  let u = ir_push(ir, 2, 1128792064) in
  let u = ir_push(ir, 12, 0) in
  let u = ir_push(ir, 15, 0) in
  ir_push(ir, 16, 0);

// Prog 2 (fdiv): (1000.0f / 7.0f) - 100.0f = 42.85714... -> trunc = 42
/// Constructs the sample floating-point division f32 IR test program.
fn build_prog_fdiv(ir:int) -> int =
  let u = ir_begin(ir, 0) in
  let u = ir_push(ir, 1, 1000) in
  let u = ir_push(ir, 14, 0) in
  let u = ir_push(ir, 1, 7) in
  let u = ir_push(ir, 14, 0) in
  let u = ir_push(ir, 13, 0) in
  let u = ir_push(ir, 2, 1120403456) in
  let u = ir_push(ir, 11, 0) in
  let u = ir_push(ir, 15, 0) in
  ir_push(ir, 16, 0);

// ---- CLI helpers ----
/// Checks whether a CLI argument matches a 4-byte literal.
fn arg_eq4(p:int, a:int, b:int, c:int, d:int) -> int =
  w27_tf32_ub(p, 0) == a && w27_tf32_ub(p, 1) == b && w27_tf32_ub(p, 2) == c && w27_tf32_ub(p, 3) == d && w27_tf32_ub(p, 4) == 0 ? 1 : 0;

/// Checks whether a CLI argument matches a 6-byte literal.
fn arg_eq6(p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  w27_tf32_ub(p, 0) == a && w27_tf32_ub(p, 1) == b && w27_tf32_ub(p, 2) == c && w27_tf32_ub(p, 3) == d && w27_tf32_ub(p, 4) == e && w27_tf32_ub(p, 5) == f && w27_tf32_ub(p, 6) == 0 ? 1 : 0;

/// Parses the target architecture selector from CLI arguments.
fn parse_target(p:int) -> int =
  arg_eq6(p, 120, 56, 54, 95, 54, 52) == 1 ? 0 :
  (w27_tf32_ub(p, 0) == 97 && w27_tf32_ub(p, 1) == 97 && w27_tf32_ub(p, 2) == 114 && w27_tf32_ub(p, 3) == 99 && w27_tf32_ub(p, 4) == 104 && w27_tf32_ub(p, 5) == 54 && w27_tf32_ub(p, 6) == 52 && w27_tf32_ub(p, 7) == 0) ? 1 :
  arg_eq6(p, 119, 97, 115, 109, 51, 50) == 1 ? 2 : (0 - 1);

/// Parses the built-in test program selector from CLI arguments.
fn parse_prog(p:int) -> int =
  (w27_tf32_ub(p, 0) == 97 && w27_tf32_ub(p, 1) == 114 && w27_tf32_ub(p, 2) == 105 && w27_tf32_ub(p, 3) == 116 && w27_tf32_ub(p, 4) == 104 && w27_tf32_ub(p, 5) == 0) ? 0 :
  (w27_tf32_ub(p, 0) == 112 && w27_tf32_ub(p, 1) == 104 && w27_tf32_ub(p, 2) == 121 && w27_tf32_ub(p, 3) == 115 && w27_tf32_ub(p, 4) == 105 && w27_tf32_ub(p, 5) == 99 && w27_tf32_ub(p, 6) == 115 && w27_tf32_ub(p, 7) == 54 && w27_tf32_ub(p, 8) == 48 && w27_tf32_ub(p, 9) == 0) ? 1 :
  arg_eq4(p, 102, 100, 105, 118) == 1 ? 2 : (0 - 1);

effect(fs_rw, write)
/// Writes the compiled target artifact bytes to an output file.
fn write_out_file(path:int, buf:int, n:int, mode:int) -> int =
  let fd = sys_openat(0 - 100, path, 131649, mode) in
  fd < 0 ? (0 - 30) :
  let w = sys_write(fd, buf, n) in
  let uc = sys_close(fd) in
  w == n ? 0 : (0 - 31);

effect(write)
/// Writes the self-test pass summary line to stdout.
fn emit_pass_msg(m:int) -> int =
  let p = w27_tf32_put_b(m, 0, 71) in
  let p_u0 = put_b_pack8(p, 1, 5495890588589446227, 8) in
  let p_u1 = put_b_pack8(p, 9, 4706366426381112390, 8) in
  let p = put_b_pack8(p, 17, 676691, 3) in
  sys_write(1, p, 20) == 20 ? 0 : 99;

effect(write)
/// Runs the 3-way x86-64, AArch64, and wasm32 f32 IR self-test.
fn w27_tf32_run_selftest(base:int) -> int =
  let ir = base + 1024 in
  let u0 = build_prog_arith(ir) in
  let s0 = compile_x86_64(base) in
  (s0 <= 120 || w27_tf32_ub(base + 8192, 0) != 127 || w27_tf32_ub(base + 8192, 18) != 62) ? 11 :
  let s1 = compile_aarch64(base) in
  (s1 <= 120 || w27_tf32_ub(base + 8192, 0) != 127 || w27_tf32_ub(base + 8192, 18) != 183) ? 12 :
  let s2 = compile_wasm32(base) in
  (s2 <= 32 || w27_tf32_ub(base + 8192, 0) != 0 || w27_tf32_ub(base + 8192, 1) != 97) ? 13 :
  let u1 = build_prog_physics60(ir) in
  compile_x86_64(base) <= 120 ? 14 :
  compile_aarch64(base) <= 120 ? 15 :
  compile_wasm32(base) <= 32 ? 16 :
  let u2 = ir_begin(ir, 0) in
  let u3 = ir_push(ir, 1, 42) in
  let u4 = ir_push(ir, 1, 7) in
  let u5 = ir_push(ir, 10, 0) in
  let u6 = ir_push(ir, 16, 0) in
  ir_verify(base, 0) != (0 - 21) ? 21 :
  let u7 = ir_begin(ir, 0) in
  let u8 = ir_push(ir, 3, 0) in
  ir_verify(base, 0) != (0 - 22) ? 22 :
  let u9 = ir_begin(ir, 0) in
  let u10 = ir_push(ir, 99, 0) in
  ir_verify(base, 0) != (0 - 12) ? 23 :
  let u11 = ir_begin(ir, 4) in
  let u12 = ir_push(ir, 1, 7) in
  let u13 = ir_push(ir, 16, 0) in
  ir_verify(base, 2) != (0 - 20) ? 24 :
  ir_verify(base, 0) != 0 ? 25 :
  ir_verify(base, 1) != 0 ? 26 :
  emit_pass_msg(base + 32768);

effect(mmap, fs_rw, write, exit_group)
/// Entry point for the 3-way typed f32 IR compiler and self-test tool.
fn main(unused:int) -> int =
  let argc = cli_argc() in
  let base = sys_mmap_rw(65536) in
  base <= 0 ? sys_exit(1) :
  argc < 2 ? sys_exit(w27_tf32_run_selftest(base)) :
  let a1 = cli_argv_ptr(1) in
  arg_eq4(a1, 101, 109, 105, 116) == 1 ? (
    argc < 5 ? sys_exit(2) :
    let tgt = parse_target(cli_argv_ptr(2)) in
    let prog = parse_prog(cli_argv_ptr(3)) in
    let outp = cli_argv_ptr(4) in
    (tgt < 0 || prog < 0) ? sys_exit(3) :
    let ir = base + 1024 in
    let ubp = prog == 0 ? build_prog_arith(ir) : prog == 1 ? build_prog_physics60(ir) : build_prog_fdiv(ir) in
    let sz = tgt == 0 ? compile_x86_64(base) : tgt == 1 ? compile_aarch64(base) : compile_wasm32(base) in
    sz <= 0 ? sys_exit(4) :
    let mode = tgt == 2 ? 420 : 493 in
    let wr = write_out_file(outp, base + 8192, sz, mode) in
    sys_exit(wr == 0 ? 0 : 5)
  ) :
  sys_exit(w27_tf32_run_selftest(base));
