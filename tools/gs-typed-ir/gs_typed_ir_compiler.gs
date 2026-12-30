/// Module: gs_typed_ir_compiler — typed IR compiler pipeline, validation, and lowering routines.
/// Contract: deterministic zero-libc compilation passes operating on explicit compiler state buffers.
/// Safety: fail-closed on invalid IR/type states; callers own state buffers and must check returned status codes.

import "std/slice.gs"

/// Returns stderr file descriptor (2) for structured error output.
effect(pure) fn tir_stderr_fd() -> int = 2;
// tools/gs-typed-ir/gs_typed_ir_compiler.gs
// Phase 1: Unified Pure-GS Zero-Libc Typed SSA IR Multi-Arch Compiler (GS-TIR v1)
// Pipeline: .gs (struct/i64/f32/ptr/v128) -> Lexer/Parser -> Typed SSA IR ->
//           Fail-Closed Type-Checker -> Const-Fold + DCE -> {x86_64 ELF64, AArch64 ELF64, WASM32}
//
// CLI:
//   gs_typed_ir_compiler --target <x86_64|aarch64|wasm32> <input.gs> <output>
//   gs_typed_ir_compiler --check <input.gs>
//   gs_typed_ir_compiler --selftest
//
// Exit codes (fail-closed):
//   0  = OK
//   2  = usage / bad args
//   10 = I/O error
//   21 = E_TYPE_MISMATCH
//   22 = E_UNKNOWN_SYMBOL_OR_FIELD
//   23 = E_PARSE

// === Arena Layout (2 MiB) ===
// 0..262143       : src_buf (256 KiB)
// 262144..266239  : structs[64] * 32B (name_hash, f_start, f_cnt, total_sz)
// 266240..282623  : fields[512] * 32B (st_idx, name_hash, ty, byte_off)
// 282624..290815  : syms[256]   * 32B (name_hash, ty, slot, cflag/cval)
// 294912..425983  : ir[4096]    * 32B (op, ty, dst, a, b, c, imm64)
// 425984..442367  : live[4096]  * 4B  (DCE liveness bitmap)
// 458752..475135  : opt_c[256]  * 16B (const-fold flag, val)
// 524288..1048575 : out_buf (512 KiB)
// 1048576..1064959: state (16 KiB)
//   st+0   : src_len
//   st+8   : n_structs
//   st+16  : n_fields
//   st+24  : n_syms
//   st+32  : n_ir
//   st+40  : next_slot
//   st+48  : err_code
//   st+56  : pos (parser cursor)
//   st+64  : has_ret
//   st+72  : folded_cnt
//   st+80  : dce_cnt
//   st+88  : out_len
//   st+96  : wasm_body_off
//   st+104 : tmp_hash
//   st+112 : tmp_ty
//   st+120 : tmp_val
//   st+280 : undefined identifier byte offset (diagnostic-only)
//   st+288 : identifier byte length; zero means no recorded diagnostic
//   st+296 : first local operand in a bounded lexical binary tail (diagnostic-only)
//   st+312 : number of complete root function bodies
//   st+320 : undefined identifier category (0 local, 1 struct, 2 field; diagnostic-only)
//   st+328 : scalar mismatch context (0 none; 1 let initializer, 2 return, 3 assign value, 4 destination)
//   st+336 : scalar mismatch first token byte offset (diagnostic-only)
//   st+344 : scalar mismatch token byte length (diagnostic-only)
//   st+352 : scalar mismatch expected canonical type tag (diagnostic-only)
//   st+360 : scalar mismatch actual canonical type tag (diagnostic-only)

/// Return arena offset for the struct descriptor table.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn o_structs() -> int = 262144;
/// Return arena offset for the struct field descriptor table.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn o_fields() -> int = 266240;
/// Return arena offset for the symbol table.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn o_syms() -> int = 282624;
/// Return arena offset for the emitted typed IR instruction buffer.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn o_ir() -> int = 294912;
/// Return arena offset for the liveness bitset/array.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn o_live() -> int = 425984;
/// Return arena offset for optimization constant-value tracking.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn o_optc() -> int = 458752;
/// Return arena offset for copy-propagation tracking.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn o_optcp() -> int = 475136;
/// Return arena offset for IR definition counts.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn o_defc() -> int = 479232;
/// Return arena offset for common subexpression tracking.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn o_optcse() -> int = 480256;
/// Return arena offset for the structured if/else control stack.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn o_ifstk() -> int = 488448;
/// Return arena offset for the last-definition map.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn o_lastdef() -> int = 490496;
/// Return arena offset for the compiled binary output buffer.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn w28_tirc_o_out() -> int = 524288;
/// Return arena offset for the compiler state structure.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn w28_tirc_o_st() -> int = 1048576;

// Types
/// Return the void type identifier.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ty_void() -> int = 0;
/// Return the 64-bit signed integer type identifier.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ty_i64() -> int = 1;
/// Return the 32-bit IEEE 754 float type identifier.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ty_f32() -> int = 2;
/// Return the opaque pointer type identifier.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn ty_ptr() -> int = 3;

// Opcodes
/// Return typed IR opcode for nop.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_nop() -> int = 0;
/// Return typed IR opcode for const_i64.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_const_i64() -> int = 1;
/// Return typed IR opcode for arena.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_arena() -> int = 2;
/// Return typed IR opcode for add.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_add() -> int = 3;
/// Return typed IR opcode for sub.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_sub() -> int = 4;
/// Return typed IR opcode for mul.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_mul() -> int = 5;
/// Return typed IR opcode for and.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_and() -> int = 6;
/// Return typed IR opcode for or.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_or() -> int = 7;
/// Return typed IR opcode for xor.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_xor() -> int = 8;
/// Return typed IR opcode for shl.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_shl() -> int = 9;
/// Return typed IR opcode for sar.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_sar() -> int = 10;
/// Return typed IR opcode for eq.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_eq() -> int = 11;
/// Return typed IR opcode for ne.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_ne() -> int = 12;
/// Return typed IR opcode for lt.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_lt() -> int = 13;
/// Return typed IR opcode for gt.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_gt() -> int = 14;
/// Return typed IR opcode for select.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_select() -> int = 15;
/// Return typed IR opcode for shl_imm.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_shl_imm() -> int = 16;
/// Return typed IR opcode for and_imm.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_and_imm() -> int = 17;
/// Return typed IR opcode for shr_imm.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_shr_imm() -> int = 18;
/// Return typed IR opcode for div.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_div() -> int = 19;
/// Return typed IR opcode for rem.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_rem() -> int = 28;
/// Return typed IR opcode for f32_from_i64.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_f32_from_i64() -> int = 20;
/// Return typed IR opcode for f32_to_i64.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_f32_to_i64() -> int = 21;
/// Return typed IR opcode for f32_bits.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_f32_bits() -> int = 22;
/// Return typed IR opcode for f32_from_bits.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_f32_from_bits() -> int = 23;
/// Return typed IR opcode for f32_add.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_f32_add() -> int = 24;
/// Return typed IR opcode for f32_sub.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn op_f32_sub() -> int = 25;
/// Return typed IR opcode for f32_mul.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_f32_mul() -> int = 26;
/// Return typed IR opcode for f32_div.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_f32_div() -> int = 27;
/// Return typed IR opcode for load_i64.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_load_i64() -> int = 30;
/// Return typed IR opcode for store_i64.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_store_i64() -> int = 31;
/// Return typed IR opcode for load_f32.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_load_f32() -> int = 32;
/// Return typed IR opcode for store_f32.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_store_f32() -> int = 33;
/// Return typed IR opcode for load_i32.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_load_i32() -> int = 34;
/// Return typed IR opcode for store_i32.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_store_i32() -> int = 35;
/// Return typed IR opcode for slice_get_i64.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_slice_get_i64() -> int = 36;
/// Return typed IR opcode for slice_set_i64.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_slice_set_i64() -> int = 37;
/// Return typed IR opcode for mul_shr_u.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_mul_shr_u() -> int = 38;
/// Return typed IR opcode for rem_magic.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_rem_magic() -> int = 39;
/// Return typed IR opcode for v128_add_i32x4.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_v128_add_i32x4() -> int = 40;
/// Return typed IR opcode for v128_add_f32x4.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_v128_add_f32x4() -> int = 41;
/// Return typed IR opcode for ret.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_ret() -> int = 50;
/// Return typed IR opcode for assign.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_assign() -> int = 51;
/// Return typed IR opcode for if.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_if() -> int = 52;
/// Return typed IR opcode for else.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_else() -> int = 53;
/// Return typed IR opcode for end_if.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_end_if() -> int = 54;
/// Return typed IR opcode for while_begin.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_while_begin() -> int = 55;
/// Return typed IR opcode for while_end.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn op_while_end() -> int = 56;

// === Low-level memory helpers ===
/// Load an unsigned byte from a buffer at the given offset.
effect(mmap) fn w28_tirc_ub(p:int, o:int) -> int = buf_byte(p, o) & 255;
/// Load a sign-extended byte from a buffer at the given offset.
effect(mmap) fn w28_tirc_sb(p:int, o:int, v:int) -> int = buf_set_byte(p, o, v & 255) & 0;

/// Load a little-endian 32-bit integer from a buffer.
effect(mmap) fn w28_tirc_g32(p:int, o:int) -> int = buf_u64(p, o) & 4294967295;

/// Load a little-endian 64-bit integer from a buffer.
effect(mmap) fn w28_tirc_g64(p:int, o:int) -> int = buf_u64(p, o);

/// Store a little-endian 16-bit integer into a buffer.
effect(mmap) fn w28_tirc_p16(p:int, o:int, v:int) -> int = (w28_tirc_sb(p, o, v) + w28_tirc_sb(p, o + 1, v >> 8)) & 0;

/// Store a little-endian 32-bit integer into a buffer.
effect(mmap) fn w28_tirc_p32(p:int, o:int, v:int) -> int = (w28_tirc_p16(p, o, v) + w28_tirc_p16(p, o + 2, v >> 16)) & 0;

/// Store a little-endian 64-bit integer into a buffer.
effect(mmap) fn w28_tirc_p64(p:int, o:int, v:int) -> int = (w28_tirc_p32(p, o, v) + w28_tirc_p32(p, o + 4, v >> 32)) & 0;

/// Read a 64-bit field from the compiler state structure.
effect(mmap) fn w28_tirc_st_g(m:int, off:int) -> int = w28_tirc_g64(m + w28_tirc_o_st(), off);
/// Write a 64-bit field in the compiler state structure.
effect(mmap) fn w28_tirc_st_s(m:int, off:int, v:int) -> int = w28_tirc_p64(m + w28_tirc_o_st(), off, v);

/// Zero one step of bytes in a memory range.
effect(mmap) fn zero_s(p:int, i:int, _u:int) -> int = p + w28_tirc_sb(p, i, 0);

/// Zero a bounded byte range in memory.
effect(mmap) fn w28_tirc_zero_mem(p:int, n:int) -> int = (n <= 0) ? 0 : (iterate(zero_s, n, p, 0) & 0);

/// Copy one step of bytes between memory buffers.
effect(mmap) fn copy_s(st:int, i:int, ctx:int) -> int =
  let dst = w28_tirc_g64(ctx, 0) in let src = w28_tirc_g64(ctx, 8) in
  st + w28_tirc_sb(dst, i, w28_tirc_ub(src, i));

/// Copy a bounded byte range between memory buffers.
effect(mmap) fn w28_tirc_copy_mem(m:int, dst:int, src:int, n:int) -> int =
  (n <= 0) ? 0 : (
    let c = m + w28_tirc_o_st() + 4096 in let _0 = w28_tirc_p64(c, 0, dst) + w28_tirc_p64(c, 8, src) in
    iterate(copy_s, n, _0 & 0, c) & 0
  );

// === Output emitter helpers ===
/// Append one raw byte to the output buffer.
effect(mmap) fn eb(m:int, v:int) -> int =
  let n = w28_tirc_st_g(m, 88) in let _0 = w28_tirc_sb(m + w28_tirc_o_out(), n, v) in
  w28_tirc_st_s(m, 88, n + 1 + _0);

/// Append two raw bytes to the output buffer.
effect(mmap) fn eb2(m:int, a:int, b:int) -> int = (eb(m, a) + eb(m, b)) & 0;
/// Append three raw bytes to the output buffer.
effect(mmap) fn eb3(m:int, a:int, b:int, c:int) -> int = (eb2(m, a, b) + eb(m, c)) & 0;
/// Append four raw bytes to the output buffer.
effect(mmap) fn eb4(m:int, a:int, b:int, c:int, d:int) -> int = (eb2(m, a, b) + eb2(m, c, d)) & 0;
/// Append five raw bytes to the output buffer.
effect(mmap) fn eb5(m:int, a:int, b:int, c:int, d:int, e:int) -> int = (eb4(m, a, b, c, d) + eb(m, e)) & 0;
/// Append six raw bytes to the output buffer.

/// Append a little-endian 32-bit word to the output buffer.
effect(mmap) fn ew32(m:int, v:int) -> int =
  let n = w28_tirc_st_g(m, 88) in let _0 = w28_tirc_p32(m + w28_tirc_o_out(), n, v) in
  w28_tirc_st_s(m, 88, n + 4 + _0);

/// Append a little-endian 64-bit word to the output buffer.
effect(mmap) fn ew64(m:int, v:int) -> int =
  let n = w28_tirc_st_g(m, 88) in let _0 = w28_tirc_p64(m + w28_tirc_o_out(), n, v) in
  w28_tirc_st_s(m, 88, n + 8 + _0);

// === FNV-1a 64-bit identifier hash ===
/// Mix one byte into a running FNV-1a hash.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn w28_tirc_fnv_step(h:int, c:int) -> int = (h ^ (c & 255)) * 1099511628211;
/// Return the FNV-1a 64-bit offset basis.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn fnv_init() -> int = 0 - 3750763034362895579;

// Known keyword / intrinsic FNV-1a-64 hashes (computed deterministically)
/// Compute the FNV-1a hash of a 2-byte literal.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn h2(a:int, b:int) -> int = w28_tirc_fnv_step(w28_tirc_fnv_step(fnv_init(), a), b);
/// Compute the FNV-1a hash of a 3-byte literal.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn h3(a:int, b:int, c:int) -> int = w28_tirc_fnv_step(h2(a, b), c);
/// Compute the FNV-1a hash of a 4-byte literal.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn h4(a:int, b:int, c:int, d:int) -> int = w28_tirc_fnv_step(h3(a, b, c), d);
/// Compute the FNV-1a hash of a 5-byte literal.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn h5(a:int, b:int, c:int, d:int, e:int) -> int = w28_tirc_fnv_step(h4(a, b, c, d), e);
/// Compute the FNV-1a hash of a 6-byte literal.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn h6(a:int, b:int, c:int, d:int, e:int, f:int) -> int = w28_tirc_fnv_step(h5(a, b, c, d, e), f);

/// Return FNV-1a keyword hash for struct.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn kw_struct() -> int = h6(115, 116, 114, 117, 99, 116); // struct
/// Return FNV-1a keyword hash for fn.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn kw_fn() -> int = h2(102, 110); // fn
/// Return FNV-1a keyword hash for let.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn kw_let() -> int = h3(108, 101, 116); // let
/// Return FNV-1a keyword hash for return.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn kw_return() -> int = h6(114, 101, 116, 117, 114, 110); // return
/// Return FNV-1a keyword hash for assign.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn kw_assign() -> int = 0 - 8095376746590842388; // assign
/// Return FNV-1a keyword hash for if.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn kw_if() -> int = 628023482707099174; // if
/// Return FNV-1a keyword hash for else.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn kw_else() -> int = 9163537027783908656; // else
/// Return FNV-1a keyword hash for while_bounded.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn kw_while_bounded() -> int = 3335861388042377808; // while_bounded
/// Return FNV-1a keyword hash for for.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn kw_for() -> int = 0 - 2543838790760670576; // for
/// Return FNV-1a keyword hash for slice_get.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn kw_slice_get() -> int = 0 - 8339065737393998170; // slice_get
/// Return FNV-1a keyword hash for slice_set.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn kw_slice_set() -> int = 0 - 1025224339637938870; // slice_set
/// Return FNV-1a keyword hash for i64.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn kw_i64() -> int = h3(105, 54, 52); // i64
/// Return FNV-1a keyword hash for int.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn kw_int() -> int = h3(105, 110, 116); // int
/// Return FNV-1a keyword hash for f32.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn kw_f32() -> int = h3(102, 51, 50); // f32
/// Return FNV-1a keyword hash for ptr.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn kw_ptr() -> int = h3(112, 116, 114); // ptr
/// Return FNV-1a keyword hash for arena.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn kw_arena() -> int = h5(97, 114, 101, 110, 97); // arena
/// Return FNV-1a keyword hash for get.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn kw_get() -> int = h3(103, 101, 116); // get
/// Return FNV-1a keyword hash for set.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn kw_set() -> int = h3(115, 101, 116); // set
/// Return FNV-1a keyword hash for select.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn kw_select() -> int = h6(115, 101, 108, 101, 99, 116); // select
/// Return FNV-1a keyword hash for get_i32.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn kw_get_i32() -> int = w28_tirc_fnv_step(h6(103, 101, 116, 95, 105, 51), 50); // get_i32
/// Return FNV-1a keyword hash for set_i32.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn kw_set_i32() -> int = w28_tirc_fnv_step(h6(115, 101, 116, 95, 105, 51), 50); // set_i32
/// Return FNV-1a keyword hash for get_f32.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn kw_get_f32() -> int = w28_tirc_fnv_step(h6(103, 101, 116, 95, 102, 51), 50); // get_f32
/// Return FNV-1a keyword hash for set_f32.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn kw_set_f32() -> int = w28_tirc_fnv_step(h6(115, 101, 116, 95, 102, 51), 50); // set_f32

/// Return FNV-1a keyword hash for f32_add.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn kw_f32_add() -> int = w28_tirc_fnv_step(h6(102, 51, 50, 95, 97, 100), 100); // f32_add
/// Return FNV-1a keyword hash for f32_sub.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn kw_f32_sub() -> int = w28_tirc_fnv_step(h6(102, 51, 50, 95, 115, 117), 98);  // f32_sub
/// Return FNV-1a keyword hash for f32_mul.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn kw_f32_mul() -> int = w28_tirc_fnv_step(h6(102, 51, 50, 95, 109, 117), 108); // f32_mul
/// Return FNV-1a keyword hash for f32_div.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn kw_f32_div() -> int = w28_tirc_fnv_step(h6(102, 51, 50, 95, 100, 105), 118); // f32_div
/// Return FNV-1a keyword hash for f32_bits.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn kw_f32_bits() -> int = w28_tirc_fnv_step(w28_tirc_fnv_step(h6(102, 51, 50, 95, 98, 105), 116), 115); // f32_bits
/// Return FNV-1a keyword hash for f32_from_i64.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn kw_f32_from_i64() -> int = w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(h6(102, 51, 50, 95, 102, 114), 111), 109), 95), 105), 54), 52);
/// Return FNV-1a keyword hash for f32_to_i64.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn kw_f32_to_i64() -> int = w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(h6(102, 51, 50, 95, 116, 111), 95), 105), 54), 52);
/// Return FNV-1a keyword hash for f32_from_bits.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn kw_f32_from_bits() -> int = w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(h6(102, 51, 50, 95, 102, 114), 111), 109), 95), 98), 105), 116), 115);
/// Return FNV-1a keyword hash for v128_add_i32x4.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn kw_v128_add_i32x4() -> int = w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(h6(118, 49, 50, 56, 95, 97), 100), 100), 95), 105), 51), 50), 120), 52);
/// Return FNV-1a keyword hash for v128_add_f32x4.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn kw_v128_add_f32x4() -> int = w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(h6(118, 49, 50, 56, 95, 97), 100), 100), 95), 102), 51), 50), 120), 52);

// === Character classification ===
/// Check whether a byte can start an identifier.
/// Returns: int result.
fn w28_tirc_is_id0(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;
/// Check whether a byte is valid inside an identifier.
/// Returns: int result.
fn w28_tirc_is_id(c:int) -> int = (w28_tirc_is_id0(c) != 0 || bslice_is_digit(c) != 0) ? 1 : 0;

// === Lexer helpers ===
/// Skip characters until the next newline byte.
effect(mmap) fn w28_tirc_skip_line_s(pos:int, _i:int, m:int) -> int =
  let n = w28_tirc_st_g(m, 0) in
  (pos >= n || w28_tirc_ub(m, pos) == 10) ? pos : (pos + 1);

/// Advance past whitespace and line comments step.
effect(mmap) fn w28_tirc_skip_ws_s(pos:int, _i:int, m:int) -> int =
  let n = w28_tirc_st_g(m, 0) in
  (pos >= n) ? pos :
  (bslice_is_ws(w28_tirc_ub(m, pos)) != 0) ? (pos + 1) :
  ((pos + 1 < n && w28_tirc_ub(m, pos) == 47 && w28_tirc_ub(m, pos + 1) == 47) ? iterate(w28_tirc_skip_line_s, 1024, pos + 2, m) : pos);

/// Skip whitespace and line comments in the source cursor.
effect(mmap) fn w28_tirc_skip_ws(m:int) -> int =
  let p = iterate(w28_tirc_skip_ws_s, 4096, w28_tirc_st_g(m, 56), m) in
  w28_tirc_st_s(m, 56, p);

/// Return the next non-whitespace byte without consuming it.
effect(mmap) fn w28_tirc_peek_c(m:int) -> int =
  let _0 = w28_tirc_skip_ws(m) in let p = w28_tirc_st_g(m, 56) in
  let n = w28_tirc_st_g(m, 0) in
  (p < n) ? w28_tirc_ub(m, p) : 0;

/// Consume and verify an expected syntax delimiter byte.
effect(mmap) fn w28_tirc_expect_c(m:int, ch:int) -> int =
  let c = w28_tirc_peek_c(m) in
  (c == ch) ? (let _0 = w28_tirc_st_s(m, 56, w28_tirc_st_g(m, 56) + 1) in 1) : (let _0 = w28_tirc_st_s(m, 48, 23) in 0);

/// Require a contiguous two-byte return arrow '->' token without intervening trivia.
effect(mmap) fn w28_tirc_expect_arrow(m:int) -> int =
  let c = w28_tirc_peek_c(m) in
  let pos = w28_tirc_st_g(m, 56) in
  let n = w28_tirc_st_g(m, 0) in
  (c == 45 && pos + 1 < n && w28_tirc_ub(m, pos + 1) == 62) ?
    (let _0 = w28_tirc_st_s(m, 56, pos + 2) in 1) :
    (let _0 = w28_tirc_st_s(m, 48, 23) in 0);

/// Accumulate one identifier character into the hash/token state.
effect(mmap) fn w28_tirc_read_id_s(st:int, _i:int, m:int) -> int =
  let pos = w28_tirc_st_g(m, 56) in let n = w28_tirc_st_g(m, 0) in
  (pos >= n || w28_tirc_is_id(w28_tirc_ub(m, pos)) == 0) ? st : (
    let c = w28_tirc_ub(m, pos) in let _0 = w28_tirc_st_s(m, 56, pos + 1) in
    let _1 = w28_tirc_st_s(m, 104, w28_tirc_fnv_step(w28_tirc_st_g(m, 104), c)) in
    st + 1 + ((_0 + _1) & 0)
  );

/// Read an identifier at the current cursor, without additional whitespace skipping.
effect(mmap) fn w28_tirc_read_id_at_cursor(m:int) -> int =
  let pos = w28_tirc_st_g(m, 56) in
  let n = w28_tirc_st_g(m, 0) in
  (pos >= n || w28_tirc_is_id0(w28_tirc_ub(m, pos)) == 0) ? 0 : (
    let _1 = w28_tirc_st_s(m, 104, fnv_init()) in let cnt = iterate(w28_tirc_read_id_s, 128, 0 + _1, m) in
    (cnt > 0) ? w28_tirc_st_g(m, 104) : 0
  );

/// Read an identifier token and return its FNV-1a hash.
effect(mmap) fn w28_tirc_read_id(m:int) -> int =
  let _0 = w28_tirc_skip_ws(m) in w28_tirc_read_id_at_cursor(m + (_0 & 0));

/// Accumulate one decimal digit into an integer literal.
effect(mmap) fn w28_tirc_read_int_s(st:int, _i:int, m:int) -> int =
  let pos = w28_tirc_st_g(m, 56) in let n = w28_tirc_st_g(m, 0) in
  (pos >= n || bslice_is_digit(w28_tirc_ub(m, pos)) == 0) ? st : (
    let d = w28_tirc_ub(m, pos) - 48 in let _0 = w28_tirc_st_s(m, 56, pos + 1) in
    let _1 = w28_tirc_st_s(m, 120, w28_tirc_st_g(m, 120) * 10 + d) in
    st + 1 + ((_0 + _1) & 0)
  );

/// Read a decimal integer literal from the source cursor.
effect(mmap) fn w28_tirc_read_int(m:int) -> int =
  let _0 = w28_tirc_skip_ws(m) in let pos = w28_tirc_st_g(m, 56) in
  let neg = (pos < w28_tirc_st_g(m, 0) && w28_tirc_ub(m, pos) == 45) ? 1 : 0 in let _1 = (neg != 0) ? w28_tirc_st_s(m, 56, pos + 1) : 0 in
  let _2 = w28_tirc_st_s(m, 120, 0) in let cnt = iterate(w28_tirc_read_int_s, 32, 0 + ((_0 + _1 + _2) & 0), m) in
  let v = w28_tirc_st_g(m, 120) in let _3 = w28_tirc_st_s(m, 120, (neg != 0) ? (0 - v) : v) in
  (cnt > 0) ? (1 + _3) : 0;

// === Tables: structs, fields, syms, IR ===
/// Parse a typed-IR type annotation into a type tag.
effect(mmap) fn parse_type(m:int) -> int =
  let h = w28_tirc_read_id(m) in
  (h == kw_i64() || h == kw_int()) ? ty_i64() :
  (h == kw_f32()) ? ty_f32() :
  (h == kw_ptr()) ? ty_ptr() :
  (let _0 = w28_tirc_st_s(m, 48, 23) in 0);

/// Scan one struct table entry by name hash.
effect(mmap) fn find_struct_s(res:int, i:int, m:int) -> int =
  (res >= 0 || i >= w28_tirc_st_g(m, 8)) ? res :
  (w28_tirc_g64(m + o_structs() + i * 32, 0) == w28_tirc_st_g(m, 104)) ? i : res;

/// Look up a struct descriptor index by name hash.
effect(mmap) fn find_struct(m:int, h:int) -> int =
  let _0 = w28_tirc_st_s(m, 104, h) in
  iterate(find_struct_s, 64, (0 - 1) + _0, m);

/// Scan one struct field entry by owner and name hash.
effect(mmap) fn find_field_s(res:int, i:int, m:int) -> int =
  (res >= 0 || i >= w28_tirc_st_g(m, 16)) ? res : (
    let fp = m + o_fields() + i * 32 in
    (w28_tirc_g64(fp, 0) == w28_tirc_st_g(m, 112) && w28_tirc_g64(fp, 8) == w28_tirc_st_g(m, 104)) ? i : res
  );

/// Look up a field descriptor index for a struct.
effect(mmap) fn find_field(m:int, st_idx:int, fh:int) -> int =
  let _0 = w28_tirc_st_s(m, 112, st_idx) + w28_tirc_st_s(m, 104, fh) in
  iterate(find_field_s, 512, (0 - 1) + _0, m);

/// Scan one symbol table entry by name hash.
effect(mmap) fn find_sym_s(res:int, i:int, m:int) -> int =
  (res >= 0 || i >= w28_tirc_st_g(m, 24)) ? res :
  (w28_tirc_g64(m + o_syms() + i * 32, 0) == w28_tirc_st_g(m, 104)) ? i : res;

/// Look up a symbol table index by name hash.
effect(mmap) fn find_sym(m:int, h:int) -> int =
  let _0 = w28_tirc_st_s(m, 104, h) in
  iterate(find_sym_s, 256, (0 - 1) + _0, m);

/// Insert a new symbol entry into the symbol table.
effect(mmap) fn add_sym(m:int, h:int, ty:int, slot:int) -> int =
  let n = w28_tirc_st_g(m, 24) in
  (n >= 255) ? (let _0 = w28_tirc_st_s(m, 48, 23) in 0 - 1) : (
    let p = m + o_syms() + n * 32 in
    let _0 = w28_tirc_p64(p, 0, h) + w28_tirc_p64(p, 8, ty) + w28_tirc_p64(p, 16, slot) + w28_tirc_p64(p, 24, 0) in
    let _1 = w28_tirc_st_s(m, 24, n + 1) in
    n + ((_0 + _1) & 0)
  );

/// Save the current symbol count for a control-flow scope depth.
effect(mmap) fn w28_tirc_scope_save(m:int, sp:int) -> int =
  w28_tirc_p64(m + w28_tirc_o_st() + 11520, sp * 8, w28_tirc_st_g(m, 24));

/// Load the saved symbol count for a control-flow scope depth.
effect(mmap) fn w28_tirc_scope_load(m:int, sp:int) -> int =
  w28_tirc_g64(m + w28_tirc_o_st() + 11520, sp * 8);

/// Restore symbol table visibility to the saved scope count.
effect(mmap) fn w28_tirc_scope_restore(m:int, sp:int) -> int =
  w28_tirc_st_s(m, 24, w28_tirc_scope_load(m, sp));

/// Allocate the next local variable stack slot.
effect(mmap) fn alloc_slot(m:int) -> int =
  let s = w28_tirc_st_g(m, 40) in let _0 = w28_tirc_st_s(m, 40, s + 1) in
  s + _0;

/// Append one typed IR instruction record to the IR buffer.
effect(mmap) fn emit_ir(m:int, opty:int, da:int, bc:int, imm:int) -> int =
  let n = w28_tirc_st_g(m, 32) in
  (n >= 4095) ? (let _0 = w28_tirc_st_s(m, 48, 23) in 0 - 1) : (
    let p = m + o_ir() + n * 32 in
    let _0 = w28_tirc_p32(p, 0, opty) + w28_tirc_p32(p, 4, opty >> 32) + w28_tirc_p32(p, 8, da) + w28_tirc_p32(p, 12, da >> 32) +
             w28_tirc_p32(p, 16, bc) + w28_tirc_p32(p, 20, bc >> 32) + w28_tirc_p64(p, 24, imm) in
    let _1 = w28_tirc_st_s(m, 32, n + 1) in
    n + ((_0 + _1) & 0)
  );

// === Struct Parser: struct Name { f1: f32, f2: i64 } ===
/// Parse all fields inside a struct declaration body.
effect(mmap) fn parse_struct_fields_s(done:int, _i:int, m:int) -> int =
  (done != 0 || w28_tirc_st_g(m, 48) != 0) ? 1 : (
    let c = w28_tirc_peek_c(m) in
    (c == 125) ? (let _0 = w28_tirc_expect_c(m, 125) in 1) : (
      let fh = w28_tirc_read_id(m) in let _1 = w28_tirc_expect_c(m, 58) in
      let fty = parse_type(m) in
      (fh == 0 || w28_tirc_st_g(m, 48) != 0) ? (let _e = w28_tirc_st_s(m, 48, 23) in 1) : (
        let sidx = w28_tirc_st_g(m, 8) - 1 in let sp = m + o_structs() + sidx * 32 in
        (find_field(m, sidx, fh) >= 0) ? (let _e = w28_tirc_st_s(m, 48, 23) in 1) : (
        let nc = w28_tirc_peek_c(m) in
        (nc != 44 && nc != 125) ? (let e = w28_tirc_st_s(m, 48, 23) in 1) : (
          let cur_sz = w28_tirc_g64(sp, 24) in let align = (fty == ty_f32()) ? 4 : 8 in
          let fsz = (fty == ty_f32()) ? 4 : 8 in let off = ((cur_sz + align - 1) / align) * align in
          let fi = w28_tirc_st_g(m, 16) in (fi >= 512) ? (let _e = w28_tirc_st_s(m, 48, 23) in 1) : (let fp = m + o_fields() + fi * 32 in
          let _2 = w28_tirc_p64(fp, 0, sidx) + w28_tirc_p64(fp, 8, fh) + w28_tirc_p64(fp, 16, fty) + w28_tirc_p64(fp, 24, off) in
          let _3 = w28_tirc_st_s(m, 16, fi + 1) + w28_tirc_p64(sp, 16, w28_tirc_g64(sp, 16) + 1) + w28_tirc_p64(sp, 24, off + fsz) in
          let _4 = (nc == 44) ? w28_tirc_expect_c(m, 44) : 0 in
          0 + ((_2 + _3 + _4) & 0))
        )
        )
      )
    )
  );

/// Parse a top-level struct declaration.
effect(mmap) fn w28_tirc_parse_struct(m:int) -> int =
  let sh = w28_tirc_read_id(m) in let _0 = w28_tirc_expect_c(m, 123) in
  let si = w28_tirc_st_g(m, 8) in
  (sh == 0 || si >= 64 || find_struct(m, sh) >= 0 || w28_tirc_st_g(m, 48) != 0) ? (let _e = w28_tirc_st_s(m, 48, 23) in 0) : (
    let sp = m + o_structs() + si * 32 in
    let _1 = w28_tirc_p64(sp, 0, sh) + w28_tirc_p64(sp, 8, w28_tirc_st_g(m, 16)) + w28_tirc_p64(sp, 16, 0) + w28_tirc_p64(sp, 24, 0) in
    let _2 = w28_tirc_st_s(m, 8, si + 1) in
    let closed = iterate(parse_struct_fields_s, 64, 0 + ((_0 + _1 + _2) & 0), m) in
    (closed == 0) ? (let _e = w28_tirc_st_s(m, 48, 23) in 0) : 0
  );

// === Operand / Expression Parser (returns slot; sets st+112 = type) ===
/// Record the first undefined identifier token and category while preserving legacy rc22.
effect(mmap) fn mark_undefined_identifier(m:int, pos:int, len:int, kind:int) -> int =
  let prior = w28_tirc_st_g(m, 48) in
  let _d = (prior == 0 && w28_tirc_st_g(m, 288) == 0 && len > 0) ?
    (w28_tirc_st_s(m, 280, pos) + w28_tirc_st_s(m, 288, len) + w28_tirc_st_s(m, 320, kind)) : 0 in
  let _e = w28_tirc_st_s(m, 48, 22) in
  (_d + _e) & 0;

/// Record the first undefined local-symbol token with unchanged rc22 diagnostics.
effect(mmap) fn mark_undefined_symbol(m:int, pos:int, len:int) -> int =
  mark_undefined_identifier(m, pos, len, 0);

/// Parse an atomic expression operand into a temp slot.
effect(mmap) fn parse_atom(m:int) -> int =
  let c = w28_tirc_peek_c(m) in
  let pos = w28_tirc_st_g(m, 56) in
  (bslice_is_digit(c) != 0 || c == 45) ? (
    let ok = w28_tirc_read_int(m) in
    (ok == 0) ? (let _e = w28_tirc_st_s(m, 48, 23) in 0) : (
      let s = alloc_slot(m) in let _0 = emit_ir(m, ((op_const_i64()) & 4294967295) | (((ty_i64()) & 4294967295) << 32), ((s) & 4294967295) | (((0) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), w28_tirc_st_g(m, 120)) in
      let _1 = w28_tirc_st_s(m, 112, ty_i64()) in
      s + ((_0 + _1) & 0)
    )
  ) : (
    let h = w28_tirc_read_id(m) in
    (h == 0) ? (let _e = w28_tirc_st_s(m, 48, 23) in 0) : (
      let idx = find_sym(m, h) in
      (idx < 0) ? (let _e = mark_undefined_symbol(m, pos, w28_tirc_st_g(m, 56) - pos) in 0 + (_e & 0)) : (
        let sp = m + o_syms() + idx * 32 in let _0 = w28_tirc_st_s(m, 112, w28_tirc_g64(sp, 8)) in
        w28_tirc_g64(sp, 16) + _0
      )
    )
  );

// Parse StructName.field -> returns field index (or -1 + sets err=22)
/// Parse a struct field access expression.
effect(mmap) fn parse_struct_field_ref(m:int) -> int =
  let _sw = w28_tirc_skip_ws(m) in let spos = w28_tirc_st_g(m, 56) in
  let sh = w28_tirc_read_id_at_cursor(m + (_sw & 0)) in
  let slen = w28_tirc_st_g(m, 56) - spos in let _0 = w28_tirc_expect_c(m, 46) in
  let _fw = w28_tirc_skip_ws(m) in let fpos = w28_tirc_st_g(m, 56) in
  let fh = w28_tirc_read_id_at_cursor(m + (_fw & 0)) in
  let flen = w28_tirc_st_g(m, 56) - fpos in
  (w28_tirc_st_g(m, 48) != 0 || sh == 0 || fh == 0) ? (let _e = w28_tirc_st_s(m, 48, 23) in 0 - 1) : (
    let si = find_struct(m, sh) in
    (si < 0) ? (let _e = mark_undefined_identifier(m, spos, slen, 1) in 0 - 1 + (_e & 0)) : (
      let fi = find_field(m, si, fh) in
      (fi < 0) ? (let _e = mark_undefined_identifier(m, fpos, flen, 2) in 0 - 1 + (_e & 0)) : (fi + (_0 & 0))
    )
  );

// Helper for 1-arg intrinsic call: fn(a)
/// Parse a single-argument intrinsic call expression.
effect(mmap) fn parse_call1(m:int, op:int, exp_ty:int, ret_ty:int) -> int =
  let _0 = w28_tirc_expect_c(m, 40) in let a = parse_atom(m) in
  let ta = w28_tirc_st_g(m, 112) in let _1 = w28_tirc_expect_c(m, 41) in
  (w28_tirc_st_g(m, 48) != 0) ? 0 :
  (ta != exp_ty) ? (let _e = w28_tirc_st_s(m, 48, 21) in 0) : (
    let d = alloc_slot(m) in let _2 = emit_ir(m, ((op) & 4294967295) | (((ret_ty) & 4294967295) << 32), ((d) & 4294967295) | (((a) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), 0) in
    let _3 = w28_tirc_st_s(m, 112, ret_ty) in
    d + ((_0 + _1 + _2 + _3) & 0)
  );

// Helper for 2-arg intrinsic call: fn(a, b)
/// Parse a two-argument intrinsic call expression.
effect(mmap) fn parse_call2(m:int, op:int, exp_ty:int, ret_ty:int) -> int =
  let _0 = w28_tirc_expect_c(m, 40) in let a = parse_atom(m) in
  let ta = w28_tirc_st_g(m, 112) in let _1 = w28_tirc_expect_c(m, 44) in
  let b = parse_atom(m) in let tb = w28_tirc_st_g(m, 112) in
  let _2 = w28_tirc_expect_c(m, 41) in
  (w28_tirc_st_g(m, 48) != 0) ? 0 :
  (ta != exp_ty || tb != exp_ty) ? (let _e = w28_tirc_st_s(m, 48, 21) in 0) : (
    let d = alloc_slot(m) in let _3 = emit_ir(m, ((op) & 4294967295) | (((ret_ty) & 4294967295) << 32), ((d) & 4294967295) | (((a) & 4294967295) << 32), ((b) & 4294967295) | (((0) & 4294967295) << 32), 0) in
    let _4 = w28_tirc_st_s(m, 112, ret_ty) in
    d + ((_0 + _1 + _2 + _3 + _4) & 0)
  );

/// Parse a slice_get intrinsic read expression.
effect(mmap) fn parse_slice_get(m:int) -> int =
  let _0 = w28_tirc_expect_c(m, 40) in let ps = parse_atom(m) in let tps = w28_tirc_st_g(m, 112) in
  let _1 = w28_tirc_expect_c(m, 44) in let is = parse_atom(m) in let tis = w28_tirc_st_g(m, 112) in
  let _2 = w28_tirc_expect_c(m, 44) in let ok = w28_tirc_read_int(m) in let len = w28_tirc_st_g(m, 120) in
  let _3 = w28_tirc_expect_c(m, 41) in
  (w28_tirc_st_g(m, 48) != 0) ? 0 :
  (ok == 0 || len <= 0 || len > 256) ? (let _e = w28_tirc_st_s(m, 48, 23) in 0) :
  (tps != ty_ptr() || tis != ty_i64()) ? (let _e = w28_tirc_st_s(m, 48, 21) in 0) : (
    let d = alloc_slot(m) in let _4 = emit_ir(m, ((op_slice_get_i64()) & 4294967295) | (((ty_i64()) & 4294967295) << 32), ((d) & 4294967295) | (((ps) & 4294967295) << 32), ((is) & 4294967295) | (((0) & 4294967295) << 32), len) in
    let _5 = w28_tirc_st_s(m, 112, ty_i64()) in
    d + ((_0 + _1 + _2 + _3 + _4 + _5) & 0)
  );

/// Parse a slice_set intrinsic write statement.
effect(mmap) fn parse_slice_set(m:int) -> int =
  let _0 = w28_tirc_expect_c(m, 40) in let ps = parse_atom(m) in let tps = w28_tirc_st_g(m, 112) in
  let _1 = w28_tirc_expect_c(m, 44) in let is = parse_atom(m) in let tis = w28_tirc_st_g(m, 112) in
  let _2 = w28_tirc_expect_c(m, 44) in let ok = w28_tirc_read_int(m) in let len = w28_tirc_st_g(m, 120) in
  let _3 = w28_tirc_expect_c(m, 44) in let vs = parse_atom(m) in let tvs = w28_tirc_st_g(m, 112) in
  let _4 = w28_tirc_expect_c(m, 41) in let _5 = w28_tirc_expect_c(m, 59) in
  (w28_tirc_st_g(m, 48) != 0) ? 1 :
  (ok == 0 || len <= 0 || len > 256) ? (let _e = w28_tirc_st_s(m, 48, 23) in 1) :
  (tps != ty_ptr() || tis != ty_i64() || tvs != ty_i64()) ? (let _e = w28_tirc_st_s(m, 48, 21) in 1) : (
    let _6 = emit_ir(m, ((op_slice_set_i64()) & 4294967295) | (((ty_void()) & 4294967295) << 32), ((0) & 4294967295) | (((ps) & 4294967295) << 32), ((is) & 4294967295) | (((vs) & 4294967295) << 32), len) in let _7 = w28_tirc_st_s(m, 136, 1) in
    0 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0)
  );

/// Parse and emit the header of a bounded for loop.
effect(mmap) fn parse_for_open(m:int) -> int =
  let _0 = w28_tirc_expect_c(m, 40) in let vh = w28_tirc_read_id(m) in
  let _1 = w28_tirc_expect_c(m, 44) in let init_s = parse_expr(m) in let tinit = w28_tirc_st_g(m, 112) in
  let _2 = w28_tirc_expect_c(m, 44) in let lim_in = parse_expr(m) in let tlim = w28_tirc_st_g(m, 112) in
  let _3 = w28_tirc_expect_c(m, 44) in let ok = w28_tirc_read_int(m) in let max_it = w28_tirc_st_g(m, 120) in
  let _4 = w28_tirc_expect_c(m, 41) in let _5 = w28_tirc_expect_c(m, 123) in
  let sp = w28_tirc_st_g(m, 144) in
  (w28_tirc_st_g(m, 48) != 0) ? 1 :
  (vh == 0 || ok == 0 || max_it <= 0 || max_it > 1000000 || sp >= 32) ? (let _e = w28_tirc_st_s(m, 48, 23) in 1) :
  (tinit != ty_i64() || tlim != ty_i64()) ? (let _e = w28_tirc_st_s(m, 48, 21) in 1) :
  (find_sym(m, vh) >= 0) ? (let _e = w28_tirc_st_s(m, 48, 23) in 1) : (
    let ivar = alloc_slot(m) in let lim_s = alloc_slot(m) in
    let cond_s = alloc_slot(m) in let cslot = alloc_slot(m) in
    let _sc = w28_tirc_scope_save(m, sp) in
    let _6 = add_sym(m, vh, ty_i64(), ivar) + (_sc & 0) in let _7 = emit_ir(m, ((op_assign()) & 4294967295) | (((ty_i64()) & 4294967295) << 32), ((ivar) & 4294967295) | (((init_s) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), 0) in
    let _8 = emit_ir(m, ((op_assign()) & 4294967295) | (((ty_i64()) & 4294967295) << 32), ((lim_s) & 4294967295) | (((lim_in) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), 0) in
    let _9 = emit_ir(m, ((op_lt()) & 4294967295) | (((ty_i64()) & 4294967295) << 32), ((cond_s) & 4294967295) | (((ivar) & 4294967295) << 32), ((lim_s) & 4294967295) | (((0) & 4294967295) << 32), 0) in let _a = emit_ir(m, ((op_const_i64()) & 4294967295) | (((ty_i64()) & 4294967295) << 32), ((cslot) & 4294967295) | (((0) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), 0) in
    let _b = emit_ir(m, ((op_while_begin()) & 4294967295) | (((ty_void()) & 4294967295) << 32), ((0) & 4294967295) | (((cond_s) & 4294967295) << 32), ((cslot) & 4294967295) | (((0) & 4294967295) << 32), max_it) in let pbase = m + w28_tirc_o_st() + 10240 + sp * 40 in
    let _c = w28_tirc_p64(pbase, 0, 4) + w28_tirc_p64(pbase, 8, cslot) + w28_tirc_p64(pbase, 16, ivar) +
             w28_tirc_p64(pbase, 24, lim_s) + w28_tirc_p64(pbase, 32, cond_s) + w28_tirc_st_s(m, 144, sp + 1) in
    let _d = w28_tirc_st_s(m, 136, 1) in
    0 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d) & 0)
  );

/// Emit the closing step and back-edge of a bounded for loop.
effect(mmap) fn close_for(m:int, sp:int, pbase:int) -> int =
  let cslot = w28_tirc_g64(pbase, 8) in let ivar = w28_tirc_g64(pbase, 16) in
  let lim_s = w28_tirc_g64(pbase, 24) in let cond_s = w28_tirc_g64(pbase, 32) in
  let one = alloc_slot(m) in let nxt = alloc_slot(m) in
  let _1 = emit_ir(m, ((op_const_i64()) & 4294967295) | (((ty_i64()) & 4294967295) << 32), ((one) & 4294967295) | (((0) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), 1) in let _2 = emit_ir(m, ((op_add()) & 4294967295) | (((ty_i64()) & 4294967295) << 32), ((nxt) & 4294967295) | (((ivar) & 4294967295) << 32), ((one) & 4294967295) | (((0) & 4294967295) << 32), 0) in
  let _3 = emit_ir(m, ((op_assign()) & 4294967295) | (((ty_i64()) & 4294967295) << 32), ((ivar) & 4294967295) | (((nxt) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), 0) in let _4 = emit_ir(m, ((op_lt()) & 4294967295) | (((ty_i64()) & 4294967295) << 32), ((cond_s) & 4294967295) | (((ivar) & 4294967295) << 32), ((lim_s) & 4294967295) | (((0) & 4294967295) << 32), 0) in
  let _5 = emit_ir(m, ((op_while_end()) & 4294967295) | (((ty_void()) & 4294967295) << 32), ((0) & 4294967295) | (((cslot) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), 0) in let _6 = w28_tirc_scope_restore(m, sp - 1) + w28_tirc_st_s(m, 144, sp - 1) in
  0 + ((_1 + _2 + _3 + _4 + _5 + _6) & 0);

/// Decode the exact existing binary operator grammar for an atomic expression.
/// Returns: int result.
fn tir_expr_binop(oc:int, c2:int) -> int =
  (oc == 43) ? op_add() :
  (oc == 45) ? op_sub() :
  (oc == 42) ? op_mul() :
  (oc == 47 && c2 != 47) ? op_div() :
  (oc == 37) ? op_rem() :
  (oc == 38) ? op_and() :
  (oc == 124) ? op_or() :
  (oc == 94) ? op_xor() :
  (oc == 60 && c2 == 60) ? op_shl() :
  (oc == 62 && c2 == 62) ? op_sar() :
  (oc == 61 && c2 == 61) ? op_eq() :
  (oc == 33 && c2 == 61) ? op_ne() :
  (oc == 60) ? op_lt() :
  (oc == 62) ? op_gt() : 0;

/// Advance over existing trivia without changing the parser cursor.
effect(mmap) fn diag_lhs_skip_ws_from(m:int, pos:int) -> int =
  iterate(w28_tirc_skip_ws_s, 4096, pos, m);

/// Advance over one existing identifier byte without changing the parser cursor.
effect(mmap) fn diag_lhs_id_end_s(p:int, _i:int, m:int) -> int =
  (p < w28_tirc_st_g(m, 0) && w28_tirc_is_id(w28_tirc_ub(m, p)) != 0) ? p + 1 : p;

/// Advance over one existing decimal digit without changing the parser cursor.
effect(mmap) fn diag_lhs_digit_end_s(p:int, _i:int, m:int) -> int =
  (p < w28_tirc_st_g(m, 0) && bslice_is_digit(w28_tirc_ub(m, p)) != 0) ? p + 1 : p;

/// Record a first scalar mismatch at its lexical token without moving the parser cursor.
effect(mmap) fn mark_scalar_type_diag(m:int, role:int, want:int, got:int, rawpos:int) -> int =
  let er = w28_tirc_st_s(m, 48, 21) in
  (role < 1 || role > 4 || want == got || want < ty_i64() || want > ty_f32() ||
   got < ty_i64() || got > ty_f32() || w28_tirc_st_g(m, 328) != 0) ? (er & 0) : (
    let n = w28_tirc_st_g(m, 0) in let p = diag_lhs_skip_ws_from(m, rawpos) in
    let c = (p >= 0 && p < n) ? w28_tirc_ub(m, p) : 0 in
    let first = (c == 45) ? p + 1 : p in
    let end = (w28_tirc_is_id0(c) != 0) ? iterate(diag_lhs_id_end_s, 128, p, m) :
      (bslice_is_digit(c) != 0 || c == 45) ? iterate(diag_lhs_digit_end_s, 32, first, m) : p in
    (p < 0 || end <= first || end > n || end - p > 128) ? (er & 0) :
    (w28_tirc_st_s(m, 336, p) + w28_tirc_st_s(m, 344, end - p) +
     w28_tirc_st_s(m, 352, want) + w28_tirc_st_s(m, 360, got) +
     w28_tirc_st_s(m, 328, role) + er) & 0
  );

/// Recognize the bounded lexical suffix of the existing atom-binop-atom grammar.
/// This is diagnostic lookahead only; it neither parses nor checks the right operand's type.
effect(mmap) fn diag_lhs_has_binary_tail(m:int, pos:int) -> int =
  let n = w28_tirc_st_g(m, 0) in
  let p = diag_lhs_skip_ws_from(m, pos) in
  let oc = (p < n) ? w28_tirc_ub(m, p) : 0 in
  let c2 = (p + 1 < n) ? w28_tirc_ub(m, p + 1) : 0 in
  let bop = tir_expr_binop(oc, c2) in
  (bop == 0) ? 0 : (
    let adv = (bop == op_shl() || bop == op_sar() || bop == op_eq() || bop == op_ne()) ? 2 : 1 in
    let r = diag_lhs_skip_ws_from(m, p + adv) in
    let c = (r < n) ? w28_tirc_ub(m, r) : 0 in
    let is_id = w28_tirc_is_id0(c) in
    let first = (c == 45) ? r + 1 : r in
    let last = (is_id != 0) ? iterate(diag_lhs_id_end_s, 128, r, m) :
      iterate(diag_lhs_digit_end_s, 32, first, m) in
    (last <= first) ? 0 : (
      let q = diag_lhs_skip_ws_from(m, last) in
      let close = (q < n) ? w28_tirc_ub(m, q) : 0 in
      (close == 59 || close == 41 || close == 44) ? 1 : 0
    )
  );

/// Attribute only the first proven undefined left local operand, without changing parse state or rc.
effect(mmap) fn mark_undefined_expr_lhs(m:int, prior:int) -> int =
  let pos = w28_tirc_st_g(m, 56) in
  let start = w28_tirc_st_g(m, 280) in let len = w28_tirc_st_g(m, 288) in
  (prior == 0 && w28_tirc_st_g(m, 48) == 22 && w28_tirc_st_g(m, 320) == 0 && len > 0 && start + len == pos &&
   diag_lhs_has_binary_tail(m, pos) != 0) ? w28_tirc_st_s(m, 296, 1) : 0;

// Parse RHS expression: intrinsic call OR atom [binop atom]
/// Parse a full expression and lower it into typed IR.
effect(mmap) fn parse_expr(m:int) -> int =
  let save_p = w28_tirc_st_g(m, 56) in let c0 = w28_tirc_peek_c(m) in
  let is_call_cand = (w28_tirc_is_id0(c0) != 0) ? 1 : 0 in let h = (is_call_cand != 0) ? w28_tirc_read_id(m) : 0 in
  let after_id = (is_call_cand != 0) ? w28_tirc_peek_c(m) : 0 in
  (is_call_cand != 0 && after_id == 40) ? (
    // Intrinsic call!
    (h == kw_arena()) ? (
      let _0 = w28_tirc_expect_c(m, 40) in let ok = w28_tirc_read_int(m) in
      let off = w28_tirc_st_g(m, 120) in let _1 = w28_tirc_expect_c(m, 41) in
      (ok == 0 || w28_tirc_st_g(m, 48) != 0) ? (let _e = w28_tirc_st_s(m, 48, 23) in 0) : (
        let d = alloc_slot(m) in let _2 = emit_ir(m, ((op_arena()) & 4294967295) | (((ty_ptr()) & 4294967295) << 32), ((d) & 4294967295) | (((0) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), off) in
        let _3 = w28_tirc_st_s(m, 112, ty_ptr()) in
        d + ((_0 + _1 + _2 + _3) & 0)
      )
    ) :
    (h == kw_f32_from_i64()) ? parse_call1(m, op_f32_from_i64(), ty_i64(), ty_f32()) :
    (h == kw_f32_to_i64()) ? parse_call1(m, op_f32_to_i64(), ty_f32(), ty_i64()) :
    (h == kw_f32_bits()) ? parse_call1(m, op_f32_bits(), ty_f32(), ty_i64()) :
    (h == kw_f32_from_bits()) ? parse_call1(m, op_f32_from_bits(), ty_i64(), ty_f32()) :
    (h == kw_f32_add()) ? parse_call2(m, op_f32_add(), ty_f32(), ty_f32()) :
    (h == kw_f32_sub()) ? parse_call2(m, op_f32_sub(), ty_f32(), ty_f32()) :
    (h == kw_f32_mul()) ? parse_call2(m, op_f32_mul(), ty_f32(), ty_f32()) :
    (h == kw_f32_div()) ? parse_call2(m, op_f32_div(), ty_f32(), ty_f32()) :
    (h == kw_select()) ? (
      let _0 = w28_tirc_expect_c(m, 40) in let ca = parse_atom(m) in let tca = w28_tirc_st_g(m, 112) in
      let _1 = w28_tirc_expect_c(m, 44) in let tb_s = parse_atom(m) in let ttb = w28_tirc_st_g(m, 112) in
      let _2 = w28_tirc_expect_c(m, 44) in let fb_s = parse_atom(m) in let tfb = w28_tirc_st_g(m, 112) in
      let _3 = w28_tirc_expect_c(m, 41) in
      (w28_tirc_st_g(m, 48) != 0) ? 0 :
      (tca != ty_i64() || ttb != tfb) ? (let _e = w28_tirc_st_s(m, 48, 21) in 0) : (
        let d = alloc_slot(m) in let _4 = emit_ir(m, ((op_select()) & 4294967295) | (((ttb) & 4294967295) << 32), ((d) & 4294967295) | (((ca) & 4294967295) << 32), ((tb_s) & 4294967295) | (((fb_s) & 4294967295) << 32), 0) in
        let _5 = w28_tirc_st_s(m, 112, ttb) in
        d + ((_0 + _1 + _2 + _3 + _4 + _5) & 0)
      )
    ) :
    (h == kw_get()) ? (
      let _0 = w28_tirc_expect_c(m, 40) in let ps = parse_atom(m) in let tps = w28_tirc_st_g(m, 112) in
      let _1 = w28_tirc_expect_c(m, 44) in let fi = parse_struct_field_ref(m) in
      let _2 = w28_tirc_expect_c(m, 41) in
      (w28_tirc_st_g(m, 48) != 0 || fi < 0) ? 0 :
      (tps != ty_ptr()) ? (let _e = w28_tirc_st_s(m, 48, 21) in 0) : (
        let fp = m + o_fields() + fi * 32 in let fty = w28_tirc_g64(fp, 16) in
        let foff = w28_tirc_g64(fp, 24) in let d = alloc_slot(m) in
        let lop = (fty == ty_f32()) ? op_load_f32() : op_load_i64() in let _3 = emit_ir(m, ((lop) & 4294967295) | (((fty) & 4294967295) << 32), ((d) & 4294967295) | (((ps) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), foff) in
        let _4 = w28_tirc_st_s(m, 112, fty) in
        d + ((_0 + _1 + _2 + _3 + _4) & 0)
      )
    ) :
    (h == kw_get_i32()) ? (
      let _0 = w28_tirc_expect_c(m, 40) in let ps = parse_atom(m) in let tps = w28_tirc_st_g(m, 112) in
      let _1 = w28_tirc_expect_c(m, 44) in let ok = w28_tirc_read_int(m) in let off = w28_tirc_st_g(m, 120) in
      let _2 = w28_tirc_expect_c(m, 41) in
      (ok == 0 || w28_tirc_st_g(m, 48) != 0) ? 0 :
      (tps != ty_ptr()) ? (let _e = w28_tirc_st_s(m, 48, 21) in 0) : (
        let d = alloc_slot(m) in let _3 = emit_ir(m, ((op_load_i32()) & 4294967295) | (((ty_i64()) & 4294967295) << 32), ((d) & 4294967295) | (((ps) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), off) in
        let _4 = w28_tirc_st_s(m, 112, ty_i64()) in
        d + ((_0 + _1 + _2 + _3 + _4) & 0)
      )
    ) :
    (h == kw_slice_get()) ? parse_slice_get(m) :
    (h == kw_get_f32()) ? (
      let _0 = w28_tirc_expect_c(m, 40) in let ps = parse_atom(m) in let tps = w28_tirc_st_g(m, 112) in
      let _1 = w28_tirc_expect_c(m, 44) in let ok = w28_tirc_read_int(m) in let off = w28_tirc_st_g(m, 120) in
      let _2 = w28_tirc_expect_c(m, 41) in
      (ok == 0 || w28_tirc_st_g(m, 48) != 0) ? 0 :
      (tps != ty_ptr()) ? (let _e = w28_tirc_st_s(m, 48, 21) in 0) : (
        let d = alloc_slot(m) in let _3 = emit_ir(m, ((op_load_f32()) & 4294967295) | (((ty_f32()) & 4294967295) << 32), ((d) & 4294967295) | (((ps) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), off) in
        let _4 = w28_tirc_st_s(m, 112, ty_f32()) in
        d + ((_0 + _1 + _2 + _3 + _4) & 0)
      )
    ) :
    (let id_sp = diag_lhs_skip_ws_from(m, save_p) in
     let _d = mark_undefined_identifier(m, id_sp, w28_tirc_st_g(m, 56) - id_sp, 3) in
     let _e = w28_tirc_st_s(m, 48, 23) in 0 + ((_d + _e) & 0))
  ) : (
    // Rewind and parse atom [binop atom]
    let prior = w28_tirc_st_g(m, 48) in
    let _r = w28_tirc_st_s(m, 56, save_p) in let lhs = parse_atom(m + _r) in
    let tl = w28_tirc_st_g(m, 112) in
    (w28_tirc_st_g(m, 48) != 0) ? (let _d = mark_undefined_expr_lhs(m, prior) in 0 + (_d & 0)) : (
      let oc = w28_tirc_peek_c(m) in let p = w28_tirc_st_g(m, 56) in
      let n = w28_tirc_st_g(m, 0) in let c2 = (p + 1 < n) ? w28_tirc_ub(m, p + 1) : 0 in
      let bop = tir_expr_binop(oc, c2) in
      (bop == 0) ? lhs : (
        let adv = (bop == op_shl() || bop == op_sar() || bop == op_eq() || bop == op_ne()) ? 2 : 1 in
        let _0 = w28_tirc_st_s(m, 56, p + adv) in let rhs = parse_atom(m + _0) in
        let tr = w28_tirc_st_g(m, 112) in
        (w28_tirc_st_g(m, 48) != 0) ? 0 :
        (tl != ty_i64() || tr != ty_i64()) ? (let _e = w28_tirc_st_s(m, 48, 21) in 0) : (
          let d = alloc_slot(m) in let _1 = emit_ir(m, ((bop) & 4294967295) | (((ty_i64()) & 4294967295) << 32), ((d) & 4294967295) | (((lhs) & 4294967295) << 32), ((rhs) & 4294967295) | (((0) & 4294967295) << 32), 0) in
          let _2 = w28_tirc_st_s(m, 112, ty_i64()) in
          d + ((_1 + _2) & 0)
        )
      )
    )
  );

// === Statement Parser inside fn main() -> i64 { ... } ===
/// Verify local let binding slot hygiene and isolate copied i64 value bindings from source slots.
effect(mmap) fn w28_tirc_bind_let_slot(m:int, vty:int, s:int, before_slot:int) -> int =
  let next_s = w28_tirc_st_g(m, 40) in
  (s < 0 || s >= next_s) ? (let _e = w28_tirc_st_s(m, 48, 21) in 0 + (_e & 0)) :
  (vty == ty_i64() && s < before_slot) ? (
    let slot = alloc_slot(m) in
    let cp = emit_ir(m, ((op_assign()) & 4294967295) | (((ty_i64()) & 4294967295) << 32), ((slot) & 4294967295) | (((s) & 4294967295) << 32), 0, 0) in
    slot + (cp & 0)
  ) :
  (vty == ty_ptr() && s < before_slot) ? s : s;

/// Parse and lower a single statement inside a function body.
effect(mmap) fn w28_tirc_parse_stmt_s(done:int, _i:int, m:int) -> int =
  (done != 0 || w28_tirc_st_g(m, 48) != 0) ? 1 : (
    let c = w28_tirc_peek_c(m) in
    (c == 125) ? (
      let _0 = w28_tirc_expect_c(m, 125) in let sp = w28_tirc_st_g(m, 144) in
      (sp <= 0) ? (
        let complete = w28_tirc_st_s(m, 312, w28_tirc_st_g(m, 312) + 1) in
        1 + ((_0 + complete) & 0)
      ) : (
        let pbase = m + w28_tirc_o_st() + 10240 + (sp - 1) * 40 in let kind = w28_tirc_g64(pbase, 0) in
        let cslot = w28_tirc_g64(pbase, 8) in
        (kind == 1) ? (
          let saved_pos = w28_tirc_st_g(m, 56) in let nh = w28_tirc_read_id(m) in
          (nh == kw_else()) ? (
            let _1 = w28_tirc_expect_c(m, 123) in let _2 = emit_ir(m, ((op_else()) & 4294967295) | (((ty_void()) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), 0) in
            let _3 = w28_tirc_scope_restore(m, sp - 1) + w28_tirc_p64(pbase, 0, 2) + w28_tirc_p64(pbase, 8, 0) in
            (w28_tirc_st_g(m, 48) != 0) ? 1 : (0 + ((_0 + _1 + _2 + _3) & 0))
          ) : (
            let _1 = w28_tirc_st_s(m, 56, saved_pos) in let _2 = emit_ir(m, ((op_end_if()) & 4294967295) | (((ty_void()) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), 0) in
            let _3 = w28_tirc_scope_restore(m, sp - 1) + w28_tirc_st_s(m, 144, sp - 1) in
            0 + ((_0 + _1 + _2 + _3) & 0)
          )
        ) :
        (kind == 2) ? (
          let _1 = emit_ir(m, ((op_end_if()) & 4294967295) | (((ty_void()) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), 0) in let _2 = w28_tirc_scope_restore(m, sp - 1) + w28_tirc_st_s(m, 144, sp - 1) in
          0 + ((_0 + _1 + _2) & 0)
        ) : (kind == 3) ? (
          let _1 = emit_ir(m, ((op_while_end()) & 4294967295) | (((ty_void()) & 4294967295) << 32), ((0) & 4294967295) | (((cslot) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), 0) in let _2 = w28_tirc_scope_restore(m, sp - 1) + w28_tirc_st_s(m, 144, sp - 1) in
          0 + ((_0 + _1 + _2) & 0)
        ) : (close_for(m, sp, pbase) + (_0 & 0))
      )
    ) : (
      let h = w28_tirc_read_id(m) in
      (h == 0) ? (let _e = w28_tirc_st_s(m, 48, 23) in 1) :
      (h == kw_let()) ? (
        // Measure the exact identifier token, not its hash sentinel.
        let _ws = w28_tirc_skip_ws(m) in
        let name_pos = w28_tirc_st_g(m, 56) + (_ws & 0) in
        let vh = w28_tirc_read_id_at_cursor(m) in
        let name_len = w28_tirc_st_g(m, 56) - name_pos in
        let _0 = w28_tirc_expect_c(m, 58) in
        let vty = parse_type(m) in let _1 = w28_tirc_expect_c(m, 61) in
        let before_slot = w28_tirc_st_g(m, 40) in let init_pos = w28_tirc_st_g(m, 56) in
        let s = parse_expr(m) in let ety = w28_tirc_st_g(m, 112) in
        let _2 = w28_tirc_expect_c(m, 59) in
        (w28_tirc_st_g(m, 48) != 0) ? 1 :
        (vty != ety) ? (let _e = (name_len > 0) ? mark_scalar_type_diag(m, 1, vty, ety, init_pos) : w28_tirc_st_s(m, 48, 21) in 1 + (_e & 0)) :
        (name_len <= 0 || find_sym(m, vh) >= 0) ? (let _e = w28_tirc_st_s(m, 48, 23) in 1) : (
          // An i64 let owns its value. A fresh expression slot can be adopted;
          // an existing identifier slot must be copied so later writes cannot
          // mutate either binding through the other.
          let d = w28_tirc_bind_let_slot(m, vty, s, before_slot) in
          let _3 = add_sym(m, vh, vty, d) in
          0 + ((_0 + _1 + _2 + _3) & 0)
        )
      ) :
      (h == kw_set()) ? (
        let _0 = w28_tirc_expect_c(m, 40) in let ps = parse_atom(m) in let tps = w28_tirc_st_g(m, 112) in
        let _1 = w28_tirc_expect_c(m, 44) in let fi = parse_struct_field_ref(m) in
        let _2 = w28_tirc_expect_c(m, 44) in let vs = parse_atom(m) in let tvs = w28_tirc_st_g(m, 112) in
        let _3 = w28_tirc_expect_c(m, 41) in let _4 = w28_tirc_expect_c(m, 59) in
        (w28_tirc_st_g(m, 48) != 0 || fi < 0) ? 1 : (
          let fp = m + o_fields() + fi * 32 in let fty = w28_tirc_g64(fp, 16) in
          let foff = w28_tirc_g64(fp, 24) in
          (tps != ty_ptr() || tvs != fty) ? (let _e = w28_tirc_st_s(m, 48, 21) in 1) : (
            let sop = (fty == ty_f32()) ? op_store_f32() : op_store_i64() in let _5 = emit_ir(m, ((sop) & 4294967295) | (((ty_void()) & 4294967295) << 32), ((0) & 4294967295) | (((ps) & 4294967295) << 32), ((vs) & 4294967295) | (((0) & 4294967295) << 32), foff) in
            0 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0)
          )
        )
      ) :
      (h == kw_set_i32()) ? (
        let _0 = w28_tirc_expect_c(m, 40) in let ps = parse_atom(m) in let tps = w28_tirc_st_g(m, 112) in
        let _1 = w28_tirc_expect_c(m, 44) in let ok = w28_tirc_read_int(m) in let off = w28_tirc_st_g(m, 120) in
        let _2 = w28_tirc_expect_c(m, 44) in let vs = parse_atom(m) in let tvs = w28_tirc_st_g(m, 112) in
        let _3 = w28_tirc_expect_c(m, 41) in let _4 = w28_tirc_expect_c(m, 59) in
        (ok == 0 || w28_tirc_st_g(m, 48) != 0) ? 1 :
        (tps != ty_ptr() || tvs != ty_i64()) ? (let _e = w28_tirc_st_s(m, 48, 21) in 1) : (
          let _5 = emit_ir(m, ((op_store_i32()) & 4294967295) | (((ty_void()) & 4294967295) << 32), ((0) & 4294967295) | (((ps) & 4294967295) << 32), ((vs) & 4294967295) | (((0) & 4294967295) << 32), off) in
          0 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0)
        )
      ) :
      (h == kw_set_f32()) ? (
        let _0 = w28_tirc_expect_c(m, 40) in let ps = parse_atom(m) in let tps = w28_tirc_st_g(m, 112) in
        let _1 = w28_tirc_expect_c(m, 44) in let ok = w28_tirc_read_int(m) in let off = w28_tirc_st_g(m, 120) in
        let _2 = w28_tirc_expect_c(m, 44) in let vs = parse_atom(m) in let tvs = w28_tirc_st_g(m, 112) in
        let _3 = w28_tirc_expect_c(m, 41) in let _4 = w28_tirc_expect_c(m, 59) in
        (ok == 0 || w28_tirc_st_g(m, 48) != 0) ? 1 :
        (tps != ty_ptr() || tvs != ty_f32()) ? (let _e = w28_tirc_st_s(m, 48, 21) in 1) : (
          let _5 = emit_ir(m, ((op_store_f32()) & 4294967295) | (((ty_void()) & 4294967295) << 32), ((0) & 4294967295) | (((ps) & 4294967295) << 32), ((vs) & 4294967295) | (((0) & 4294967295) << 32), off) in
          0 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0)
        )
      ) :
      (h == kw_v128_add_i32x4() || h == kw_v128_add_f32x4()) ? (
        let vop = (h == kw_v128_add_i32x4()) ? op_v128_add_i32x4() : op_v128_add_f32x4() in let _0 = w28_tirc_expect_c(m, 40) in
        let pa = parse_atom(m) in let ta = w28_tirc_st_g(m, 112) in let _1 = w28_tirc_expect_c(m, 44) in
        let pb = parse_atom(m) in let tb = w28_tirc_st_g(m, 112) in let _2 = w28_tirc_expect_c(m, 44) in
        let pc = parse_atom(m) in let tc = w28_tirc_st_g(m, 112) in let _3 = w28_tirc_expect_c(m, 41) in
        let _4 = w28_tirc_expect_c(m, 59) in
        (w28_tirc_st_g(m, 48) != 0) ? 1 :
        (ta != ty_ptr() || tb != ty_ptr() || tc != ty_ptr()) ? (let _e = w28_tirc_st_s(m, 48, 21) in 1) : (
          let _5 = emit_ir(m, ((vop) & 4294967295) | (((ty_void()) & 4294967295) << 32), ((0) & 4294967295) | (((pa) & 4294967295) << 32), ((pb) & 4294967295) | (((pc) & 4294967295) << 32), 0) in
          0 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0)
        )
      ) :
      (h == kw_return()) ? (
        let value_pos = w28_tirc_st_g(m, 56) in let s = parse_expr(m) in let rty = w28_tirc_st_g(m, 112) in
        let _0 = w28_tirc_expect_c(m, 59) in
        (w28_tirc_st_g(m, 48) != 0) ? 1 :
        (rty != ty_i64()) ? (let _e = mark_scalar_type_diag(m, 2, ty_i64(), rty, value_pos) in 1 + (_e & 0)) : (
          let _1 = emit_ir(m, ((op_ret()) & 4294967295) | (((ty_i64()) & 4294967295) << 32), ((0) & 4294967295) | (((s) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), 0) in let _2 = w28_tirc_st_s(m, 64, 1) in
          0 + ((_0 + _1 + _2) & 0)
        )
      ) :
      (h == kw_assign()) ? (
        let _0 = w28_tirc_expect_c(m, 40) in
        let _ws = w28_tirc_skip_ws(m) in
        let dst_pos = w28_tirc_st_g(m, 56) + (_ws & 0) in
        let dst_h = w28_tirc_read_id(m) in
        let dst_len = w28_tirc_st_g(m, 56) - dst_pos in
        let si = find_sym(m, dst_h) in let _1 = w28_tirc_expect_c(m, 44) in
        let value_pos = w28_tirc_st_g(m, 56) in let vs = parse_expr(m) in let tvs = w28_tirc_st_g(m, 112) in let _2 = w28_tirc_expect_c(m, 41) in
        let _3 = w28_tirc_expect_c(m, 59) in
        (w28_tirc_st_g(m, 48) != 0) ? 1 :
        (si < 0) ? (let _e = mark_undefined_symbol(m, dst_pos, dst_len) in 1 + (_e & 0)) : (
          let symp = m + o_syms() + si * 32 in let dst_ty = w28_tirc_g64(symp, 8) in
          let dst_slot = w28_tirc_g64(symp, 16) in
          (dst_ty != ty_i64() || tvs != ty_i64()) ? (
            let _e = (dst_ty != ty_i64()) ? mark_scalar_type_diag(m, 4, ty_i64(), dst_ty, dst_pos) :
              mark_scalar_type_diag(m, 3, ty_i64(), tvs, value_pos) in 1 + (_e & 0)
          ) : (
            let _4 = emit_ir(m, ((op_assign()) & 4294967295) | (((ty_i64()) & 4294967295) << 32), ((dst_slot) & 4294967295) | (((vs) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), 0) in let _5 = w28_tirc_st_s(m, 136, 1) in
            0 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0)
          )
        )
      ) :
      (h == kw_if()) ? (
        let _0 = w28_tirc_expect_c(m, 40) in let cs = parse_expr(m) in let cty = w28_tirc_st_g(m, 112) in
        let _1 = w28_tirc_expect_c(m, 41) in let _2 = w28_tirc_expect_c(m, 123) in
        let sp = w28_tirc_st_g(m, 144) in
        (w28_tirc_st_g(m, 48) != 0) ? 1 :
        (cty != ty_i64()) ? (let _e = w28_tirc_st_s(m, 48, 21) in 1) :
        (sp >= 32) ? (let _e = w28_tirc_st_s(m, 48, 23) in 1) : (
          let pbase = m + w28_tirc_o_st() + 10240 + sp * 40 in
          let _3 = w28_tirc_scope_save(m, sp) + w28_tirc_p64(pbase, 0, 1) + w28_tirc_p64(pbase, 8, 0) + w28_tirc_st_s(m, 144, sp + 1) in
          let _4 = emit_ir(m, ((op_if()) & 4294967295) | (((ty_void()) & 4294967295) << 32), ((0) & 4294967295) | (((cs) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), 0) in let _5 = w28_tirc_st_s(m, 136, 1) in
          0 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0)
        )
      ) :
      (h == kw_while_bounded()) ? (
        let _0 = w28_tirc_expect_c(m, 40) in let ok = w28_tirc_read_int(m) in let lim = w28_tirc_st_g(m, 120) in
        let _1 = w28_tirc_expect_c(m, 44) in let cs = parse_expr(m) in let cty = w28_tirc_st_g(m, 112) in
        let _2 = w28_tirc_expect_c(m, 41) in let _3 = w28_tirc_expect_c(m, 123) in
        let sp = w28_tirc_st_g(m, 144) in
        (w28_tirc_st_g(m, 48) != 0) ? 1 :
        (ok == 0 || lim <= 0 || lim > 1000000) ? (let _e = w28_tirc_st_s(m, 48, 23) in 1) :
        (cty != ty_i64()) ? (let _e = w28_tirc_st_s(m, 48, 21) in 1) :
        (sp >= 32) ? (let _e = w28_tirc_st_s(m, 48, 23) in 1) : (
          let cslot = alloc_slot(m) in let _4 = emit_ir(m, ((op_const_i64()) & 4294967295) | (((ty_i64()) & 4294967295) << 32), ((cslot) & 4294967295) | (((0) & 4294967295) << 32), ((0) & 4294967295) | (((0) & 4294967295) << 32), 0) in
          let _5 = emit_ir(m, ((op_while_begin()) & 4294967295) | (((ty_void()) & 4294967295) << 32), ((0) & 4294967295) | (((cs) & 4294967295) << 32), ((cslot) & 4294967295) | (((0) & 4294967295) << 32), lim) in let pbase = m + w28_tirc_o_st() + 10240 + sp * 40 in
          let _6 = w28_tirc_scope_save(m, sp) + w28_tirc_p64(pbase, 0, 3) + w28_tirc_p64(pbase, 8, cslot) + w28_tirc_st_s(m, 144, sp + 1) in
          let _7 = w28_tirc_st_s(m, 136, 1) in
          0 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0)
        )
      ) :
      (h == kw_slice_set()) ? parse_slice_set(m) :
      (h == kw_for()) ? parse_for_open(m) :
      (let _e = w28_tirc_st_s(m, 48, 23) in 1)
    )
  );

// === Top-level Module Parser ===
/// Parse top-level struct and fn declarations.
effect(mmap) fn w28_tirc_parse_top_s(done:int, _i:int, m:int) -> int =
  (done != 0 || w28_tirc_st_g(m, 48) != 0) ? 1 : (
    let c = w28_tirc_peek_c(m) in
    (c == 0) ? 1 : (
      let h = w28_tirc_read_id(m) in
      (h == kw_struct()) ? (let _0 = w28_tirc_parse_struct(m) in 0 + _0) :
      (h == kw_fn()) ? (
        let _fn = w28_tirc_read_id(m) in
        // Preserve legacy nonempty root names; emit exactly one zero-argument root body.
        (_fn == 0 || w28_tirc_st_g(m, 312) != 0) ? (let e = w28_tirc_st_s(m, 48, 23) in 1) : (
          let _0 = w28_tirc_expect_c(m, 40) + w28_tirc_expect_c(m, 41) + w28_tirc_expect_arrow(m) in
          let rty = parse_type(m) in let _1 = w28_tirc_expect_c(m, 123) in
          (w28_tirc_st_g(m, 48) != 0) ? 1 :
          (rty != ty_i64()) ? (let _e = w28_tirc_st_s(m, 48, 21) in 1) : (
            let _2 = iterate(w28_tirc_parse_stmt_s, 1024, 0 + ((_fn + _0 + _1) & 0), m) in
            (w28_tirc_st_g(m, 48) == 0 && w28_tirc_st_g(m, 312) != 1) ?
              (let e = w28_tirc_st_s(m, 48, 23) in 1) : 0 + (_2 & 0)
          )
        )
      ) :
      (let _e = w28_tirc_st_s(m, 48, 23) in 1)
    )
  );

// === SSA Optimization Pass: Constant Folding + Dead-Code Elimination ===
/// Count IR definitions per virtual slot.
effect(mmap) fn opt_defcnt_s(st:int, i:int, m:int) -> int =
  (i >= w28_tirc_st_g(m, 32)) ? st : (
    let p = m + o_ir() + i * 32 in let op = w28_tirc_g32(p, 0) in
    let dst = w28_tirc_g32(p, 8) in
    let _lc = (op == op_while_begin() && w28_tirc_g32(p, 12) < 256) ? w28_tirc_p32(m + o_live(), w28_tirc_g32(p, 12) * 4, 1) : 0 in
    let writes_dst = (op != op_nop() && op != op_ret() &&
                      op != op_if() && op != op_else() && op != op_end_if() &&
                      op != op_while_begin() && op != op_while_end() &&
                      op != op_store_i64() && op != op_store_f32() &&
                      op != op_store_i32() && op != op_slice_set_i64() &&
                      dst < 256) ? 1 : 0 in
    (writes_dst != 0) ? (
      let dc = m + o_defc() in let _0 = w28_tirc_p32(dc, dst * 4, w28_tirc_g32(dc, dst * 4) + 1) in
      st + ((_0 + _lc) & 0)
    ) : st + (_lc & 0)
  );

/// Invalidate copy-propagation mappings referencing a modified slot.
effect(mmap) fn opt_cp_inval_src_s(st:int, k:int, m:int) -> int =
  let cp = m + o_optcp() in let target = st in
  (k < 256 && w28_tirc_g64(cp + k * 16, 0) == 1 && w28_tirc_g64(cp + k * 16, 8) == target) ? (
    let _0 = w28_tirc_p64(cp + k * 16, 0, 0) in
    st + (_0 & 0)
  ) : st;

/// Run copy propagation across the typed IR buffer.
effect(mmap) fn opt_copy_s(st:int, i:int, m:int) -> int =
  (i >= w28_tirc_st_g(m, 32)) ? st : (
    let p = m + o_ir() + i * 32 in let op = w28_tirc_g32(p, 0) in
    let dst = w28_tirc_g32(p, 8) in let a = w28_tirc_g32(p, 12) in
    let b = w28_tirc_g32(p, 16) in let c = w28_tirc_g32(p, 20) in
    let cp = m + o_optcp() in let dc = m + o_defc() in
    let is_cf = (op == op_if() || op == op_else() || op == op_end_if() ||
                 op == op_while_begin() || op == op_while_end()) ? 1 : 0 in
    (op == op_nop()) ? st :
    (is_cf != 0) ? (
      let _ra = ((op == op_if() || op == op_while_begin()) && a < 256 && w28_tirc_g64(cp + a * 16, 0) == 1) ?
                w28_tirc_p32(p, 12, w28_tirc_g64(cp + a * 16, 8)) : 0 in
      let _z = w28_tirc_zero_mem(cp, 4096) in
      st + ((_ra + _z) & 0)
    ) :
    (op == op_assign()) ? (
      let na = (a < 256 && w28_tirc_g64(cp + a * 16, 0) == 1) ? w28_tirc_g64(cp + a * 16, 8) : a in
      let _ra = (na != a) ? w28_tirc_p32(p, 12, na) : 0 in
      (dst == na) ? (
        let _n = w28_tirc_p32(p, 0, op_nop()) + w28_tirc_st_s(m, 80, w28_tirc_st_g(m, 80) + 1) in
        st + ((_ra + _n) & 0)
      ) : (
        let _iv = (dst < 256) ? iterate(opt_cp_inval_src_s, 256, dst, m) : 0 in
        let can_rec = (dst < 256 && na < 256 &&
                       w28_tirc_g32(dc, dst * 4) == 1 && w28_tirc_g32(dc, na * 4) == 1) ? 1 : 0 in
        let _sc = (can_rec != 0) ? (w28_tirc_p64(cp + dst * 16, 0, 1) + w28_tirc_p64(cp + dst * 16, 8, na)) :
                  (dst < 256) ? w28_tirc_p64(cp + dst * 16, 0, 0) : 0 in
        let _cnt = (na != a) ? w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) : 0 in
        st + ((_ra + _iv + _sc + _cnt) & 0)
      )
    ) : (
      let has_a = (op != op_const_i64() && op != op_arena()) ? 1 : 0 in
      let has_b = ((op >= op_add() && op <= op_select()) || op == op_div() || op == op_rem() ||
                   (op >= op_f32_add() && op <= op_f32_div()) ||
                   op == op_store_i64() || op == op_store_f32() || op == op_store_i32() ||
                   op == op_slice_get_i64() || op == op_slice_set_i64() ||
                   op == op_v128_add_i32x4() || op == op_v128_add_f32x4()) ? 1 : 0 in
      let has_c = (op == op_select() || op == op_slice_set_i64() ||
                   op == op_v128_add_i32x4() || op == op_v128_add_f32x4()) ? 1 : 0 in
      let na = (has_a != 0 && a < 256 && w28_tirc_g64(cp + a * 16, 0) == 1) ? w28_tirc_g64(cp + a * 16, 8) : a in
      let nb = (has_b != 0 && b < 256 && w28_tirc_g64(cp + b * 16, 0) == 1) ? w28_tirc_g64(cp + b * 16, 8) : b in
      let nc = (has_c != 0 && c < 256 && w28_tirc_g64(cp + c * 16, 0) == 1) ? w28_tirc_g64(cp + c * 16, 8) : c in
      let _ra = (na != a) ? w28_tirc_p32(p, 12, na) : 0 in let _rb = (nb != b) ? w28_tirc_p32(p, 16, nb) : 0 in
      let _rc = (nc != c) ? w28_tirc_p32(p, 20, nc) : 0 in
      let writes_dst = (op != op_ret() && op != op_store_i64() && op != op_store_f32() &&
                        op != op_store_i32() && op != op_slice_set_i64() && dst < 256) ? 1 : 0 in
      let _iv = (writes_dst != 0) ? (iterate(opt_cp_inval_src_s, 256, dst, m) + w28_tirc_p64(cp + dst * 16, 0, 0)) : 0 in
      let _cnt = (na != a || nb != b || nc != c) ? w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) : 0 in
      st + ((_ra + _rb + _rc + _iv + _cnt) & 0)
    )
  );


/// Advance power-of-two exponent calculation.
/// Args: st, k, m.
/// Returns: int result.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn pow2_step(st:int, k:int, m:int) -> int = ((m >> k) == 1 && (m == (1 << k))) ? k : st;

/// Compute magic multiplier step for strength-reduced modulo.
/// Returns: int result.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn magic_u31_s(acc:int, sh:int, d:int) -> int =
  (acc != 0 || sh < 32 || sh > 47) ? acc : (
    let p2 = 1 << sh in let mg = (p2 + d - 1) / d in
    (mg <= 0 || mg >= 4294967296) ? 0 : (
      let e = mg * d - p2 in
      (e >= 0 && e * 2147483647 < p2) ? (mg | (sh << 32) | (d << 38)) : 0
    )
  );

/// Pack magic multiplier and shift for 31-bit division/modulo.
/// Returns: int result.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn magic_u31_pack(d:int) -> int = (d < 3 || d > 65535 || (d & (d - 1)) == 0) ? 0 : iterate(magic_u31_s, 48, 0, d);

/// Return log2 of a power-of-two integer.
/// Args: v.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn pow2_log(v:int) -> int = (v >= 4 && (v & (v - 1)) == 0) ? iterate(pow2_step, 62, 0, v) : 0;

/// Compute bitmask width for power-of-two remainder.
/// Returns: int result.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn mask_bits(v:int) -> int =
  (v == 1) ? 1 :
  (v >= 3 && v <= 2147483647 && ((v + 1) & v) == 0) ? pow2_log(v + 1) : 0;

/// Clear constant-folding table entries.
effect(mmap) fn opt_fold_clear_s(st:int, k:int, m:int) -> int =
  let oc = m + o_optc() in
  (w28_tirc_g64(oc + k * 16, 0) == 4) ? st : (let _0 = w28_tirc_p64(oc + k * 16, 0, 0) in st + (_0 & 0));

/// Evaluate the TIR signed i64 arithmetic right shift with a masked count.
/// Native GS right shift is logical; explicitly restore the sign bits.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn tir_i64_sar(v:int, count:int) -> int =
  let sh = count & 63 in
  sh == 0 ? v :
  v >= 0 ? (v >> sh) :
  ((v >> sh) | ((0 - 1) << (64 - sh)));

/// Run constant folding and algebraic strength reduction on IR.
effect(mmap) fn opt_fold_s(st:int, i:int, m:int) -> int =
  (i >= w28_tirc_st_g(m, 32)) ? st : (
    let _r0 = (i == 0) ? w28_tirc_st_s(m, 272, 0) : 0 in let p = m + o_ir() + i * 32 in
    let op = w28_tirc_g32(p, 0) in let dst = w28_tirc_g32(p, 8) in
    let a = w28_tirc_g32(p, 12) in let b = w28_tirc_g32(p, 16) in
    let oc = m + o_optc() in
    let is_cf = (op == op_if() || op == op_else() || op == op_end_if() ||
                 op == op_while_begin() || op == op_while_end()) ? 1 : 0 in
    (is_cf != 0) ? (
      let cfd = w28_tirc_st_g(m, 272) in
      let ncfd = (op == op_if() || op == op_while_begin()) ? (cfd + 1) :
                 (op == op_end_if() || op == op_while_end()) ? ((cfd > 0) ? (cfd - 1) : 0) : cfd in
      let _d = w28_tirc_st_s(m, 272, ncfd) in let _z = iterate(opt_fold_clear_s, 256, st, m) in
      st + ((_d + _z) & 0)
    ) :
    (op == op_assign() && dst < 256 && a < 256 &&
     w28_tirc_g32(m + o_defc(), dst * 4) == 1 && w28_tirc_g64(oc + a * 16, 0) != 0) ? (
      let tsa = w28_tirc_g64(oc + a * 16, 0) in let va = w28_tirc_g64(oc + a * 16, 8) in
      let _tg = (tsa == 4 && w28_tirc_st_g(m, 272) == 0) ? 4 : (tsa == 4) ? 1 : tsa in
      let _0 = w28_tirc_p64(oc + dst * 16, 0, _tg) + w28_tirc_p64(oc + dst * 16, 8, va) in
      st + (_0 & 0)
    ) :
    (op == op_const_i64() && dst < 256) ? (
      let _tg = (w28_tirc_st_g(m, 272) == 0) ? 4 : 1 in
      let _0 = (w28_tirc_g32(m + o_defc(), dst * 4) == 1) ?
               (w28_tirc_p64(oc + dst * 16, 0, _tg) + w28_tirc_p64(oc + dst * 16, 8, w28_tirc_g64(p, 24))) :
               w28_tirc_p64(oc + dst * 16, 0, 0) in
      st + (_0 & 0)
    ) :
    (((op >= op_add() && op <= op_gt()) || op == op_div() || op == op_rem()) && a < 256 && b < 256 &&
     (w28_tirc_g64(oc + a * 16, 0) == 1 || w28_tirc_g64(oc + a * 16, 0) == 4) && (w28_tirc_g64(oc + b * 16, 0) == 1 || w28_tirc_g64(oc + b * 16, 0) == 4) &&
     ((op != op_div() && op != op_rem()) || (w28_tirc_g64(oc + a * 16, 8) >= 0 && w28_tirc_g64(oc + b * 16, 8) > 0))) ? (
      let va = w28_tirc_g64(oc + a * 16, 8) in let vb = w28_tirc_g64(oc + b * 16, 8) in
      let vr =
        (op == op_add()) ? (va + vb) :
        (op == op_sub()) ? (va - vb) :
        (op == op_mul()) ? (va * vb) :
        (op == op_and()) ? (va & vb) :
        (op == op_or()) ? (va | vb) :
        (op == op_xor()) ? (va ^ vb) :
        (op == op_shl()) ? (va << (vb & 63)) :
        (op == op_sar()) ? tir_i64_sar(va, vb) :
        (op == op_div()) ? (va / vb) :
        (op == op_rem()) ? (va % vb) :
        (op == op_eq()) ? ((va == vb) ? 1 : 0) :
        (op == op_ne()) ? ((va != vb) ? 1 : 0) :
        (op == op_lt()) ? ((va < vb) ? 1 : 0) :
        ((va > vb) ? 1 : 0) in
      let _0 = w28_tirc_p32(p, 0, op_const_i64()) + w28_tirc_p32(p, 12, 0) + w28_tirc_p32(p, 16, 0) + w28_tirc_p64(p, 24, vr) in
      let _1 = (dst < 256 && w28_tirc_g32(m + o_defc(), dst * 4) == 1) ? (w28_tirc_p64(oc + dst * 16, 0, 1) + w28_tirc_p64(oc + dst * 16, 8, vr)) :
               (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in
      let _2 = w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
      st + ((_0 + _1 + _2) & 0)
    ) :
    ((op >= op_add() && op <= op_gt()) && a == b) ? (
      (op == op_sub() || op == op_xor() || op == op_ne() || op == op_lt() || op == op_gt()) ? (
        let _0 = w28_tirc_p32(p, 0, op_const_i64()) + w28_tirc_p32(p, 12, 0) + w28_tirc_p32(p, 16, 0) + w28_tirc_p64(p, 24, 0) in
        let _1 = (dst < 256 && w28_tirc_g32(m + o_defc(), dst * 4) == 1) ? (w28_tirc_p64(oc + dst * 16, 0, 1) + w28_tirc_p64(oc + dst * 16, 8, 0)) :
                 (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in
        let _2 = w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + ((_0 + _1 + _2) & 0)
      ) :
      (op == op_eq()) ? (
        let _0 = w28_tirc_p32(p, 0, op_const_i64()) + w28_tirc_p32(p, 12, 0) + w28_tirc_p32(p, 16, 0) + w28_tirc_p64(p, 24, 1) in
        let _1 = (dst < 256 && w28_tirc_g32(m + o_defc(), dst * 4) == 1) ? (w28_tirc_p64(oc + dst * 16, 0, 1) + w28_tirc_p64(oc + dst * 16, 8, 1)) :
                 (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in
        let _2 = w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + ((_0 + _1 + _2) & 0)
      ) :
      (op == op_and() || op == op_or()) ? (
        let _0 = w28_tirc_p32(p, 0, op_assign()) + w28_tirc_p32(p, 16, 0) in let _1 = (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in
        let _2 = w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + ((_0 + _1 + _2) & 0)
      ) : (
        let _k = (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in
        st + (_k & 0)
      )
    ) :
    (((op >= op_add() && op <= op_sar()) || op == op_div() || op == op_rem()) && a < 256 && b < 256 &&
     (w28_tirc_g64(oc + a * 16, 0) == 1 || w28_tirc_g64(oc + a * 16, 0) == 4 || w28_tirc_g64(oc + b * 16, 0) == 1 || w28_tirc_g64(oc + b * 16, 0) == 4)) ? (
      let ta = w28_tirc_g64(oc + a * 16, 0) in let ca = (ta == 1 || ta == 4) ? 1 : 0 in
      let nn_a = (ta == 2 || ta == 3 || (ca != 0 && w28_tirc_g64(oc + a * 16, 8) >= 0)) ? 1 : 0 in
      let u31_a = (ta == 3 || (ca != 0 && w28_tirc_g64(oc + a * 16, 8) >= 0 && w28_tirc_g64(oc + a * 16, 8) <= 2147483647)) ? 1 : 0 in
      let va = (ca != 0) ? w28_tirc_g64(oc + a * 16, 8) : 0 in let tb = w28_tirc_g64(oc + b * 16, 0) in
      let cb = (tb == 1 || tb == 4) ? 1 : 0 in let vb = (cb != 0) ? w28_tirc_g64(oc + b * 16, 8) : 0 in
      let zero_res = (((op == op_mul() || op == op_and()) && ((ca != 0 && va == 0) || (cb != 0 && vb == 0))) ||
                      (op == op_rem() && cb != 0 && vb == 1)) ? 1 : 0 in
      let copy_a = (((op == op_add() || op == op_sub() || op == op_or() || op == op_xor() ||
                      op == op_shl() || op == op_sar()) && cb != 0 && vb == 0) ||
                    ((op == op_mul() || op == op_div()) && cb != 0 && vb == 1)) ? 1 : 0 in
      let copy_b = (((op == op_add() || op == op_or() || op == op_xor()) && ca != 0 && va == 0) ||
                    (op == op_mul() && ca != 0 && va == 1)) ? 1 : 0 in
      let mul2_a = (op == op_mul() && cb != 0 && vb == 2) ? 1 : 0 in let mul2_b = (op == op_mul() && ca != 0 && va == 2) ? 1 : 0 in
      let sh_a = (op == op_mul() && cb != 0) ? pow2_log(vb) : 0 in let sh_b = (op == op_mul() && ca != 0) ? pow2_log(va) : 0 in
      let mb_a = (op == op_and() && cb != 0) ? mask_bits(vb) : 0 in let mb_b = (op == op_and() && ca != 0) ? mask_bits(va) : 0 in
      let lsh_a = (op == op_shl() && cb != 0 && vb >= 1 && vb <= 63) ? vb : 0 in
      let rsh_a = ((op == op_sar() && cb != 0 && vb >= 1 && vb <= 63) ? vb :
                   (op == op_div() && nn_a != 0 && cb != 0 && vb > 0) ? pow2_log(vb) : 0) in
      let rem_mb = (op == op_rem() && nn_a != 0 && cb != 0 && vb > 0) ? pow2_log(vb) : 0 in
      let div_mag = (op == op_div() && u31_a != 0 && cb != 0 && vb >= 3 && vb <= 65535 && pow2_log(vb) == 0) ? magic_u31_pack(vb) : 0 in
      let rem_mag = (op == op_rem() && u31_a != 0 && cb != 0 && vb >= 3 && vb <= 65535 && pow2_log(vb) == 0) ? magic_u31_pack(vb) : 0 in
      (zero_res != 0) ? (
        let _0 = w28_tirc_p32(p, 0, op_const_i64()) + w28_tirc_p32(p, 12, 0) + w28_tirc_p32(p, 16, 0) + w28_tirc_p64(p, 24, 0) in
        let _1 = (dst < 256 && w28_tirc_g32(m + o_defc(), dst * 4) == 1) ? (w28_tirc_p64(oc + dst * 16, 0, 1) + w28_tirc_p64(oc + dst * 16, 8, 0)) :
                 (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in
        let _2 = w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + ((_0 + _1 + _2) & 0)
      ) :
      (copy_a != 0) ? (
        let _0 = w28_tirc_p32(p, 0, op_assign()) + w28_tirc_p32(p, 16, 0) in let _1 = (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in
        let _2 = w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + ((_0 + _1 + _2) & 0)
      ) :
      (copy_b != 0) ? (
        let _0 = w28_tirc_p32(p, 0, op_assign()) + w28_tirc_p32(p, 12, b) + w28_tirc_p32(p, 16, 0) in
        let _1 = (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in let _2 = w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + ((_0 + _1 + _2) & 0)
      ) :
      (mul2_a != 0) ? (
        let _0 = w28_tirc_p32(p, 0, op_add()) + w28_tirc_p32(p, 16, a) in let _1 = (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in
        let _2 = w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + ((_0 + _1 + _2) & 0)
      ) :
      (mul2_b != 0) ? (
        let _0 = w28_tirc_p32(p, 0, op_add()) + w28_tirc_p32(p, 12, b) + w28_tirc_p32(p, 16, b) in
        let _1 = (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in let _2 = w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + ((_0 + _1 + _2) & 0)
      ) :
      (sh_a > 0) ? (
        let _0 = w28_tirc_p32(p, 0, op_shl_imm()) + w28_tirc_p32(p, 16, 0) + w28_tirc_p64(p, 24, sh_a) in
        let _1 = (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in let _2 = w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + ((_0 + _1 + _2) & 0)
      ) :
      (sh_b > 0) ? (
        let _0 = w28_tirc_p32(p, 0, op_shl_imm()) + w28_tirc_p32(p, 12, b) + w28_tirc_p32(p, 16, 0) + w28_tirc_p64(p, 24, sh_b) in
        let _1 = (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in let _2 = w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + ((_0 + _1 + _2) & 0)
      ) :
      (mb_a > 0) ? (
        let _0 = w28_tirc_p32(p, 0, op_and_imm()) + w28_tirc_p32(p, 16, 0) + w28_tirc_p64(p, 24, mb_a) in let _tg = (mb_a <= 31) ? 3 : 2 in
        let _1 = (dst < 256 && w28_tirc_g32(m + o_defc(), dst * 4) == 1) ? w28_tirc_p64(oc + dst * 16, 0, _tg) :
                 (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in
        let _2 = w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + ((_0 + _1 + _2) & 0)
      ) :
      (mb_b > 0) ? (
        let _0 = w28_tirc_p32(p, 0, op_and_imm()) + w28_tirc_p32(p, 12, b) + w28_tirc_p32(p, 16, 0) + w28_tirc_p64(p, 24, mb_b) in
        let _tg = (mb_b <= 31) ? 3 : 2 in
        let _1 = (dst < 256 && w28_tirc_g32(m + o_defc(), dst * 4) == 1) ? w28_tirc_p64(oc + dst * 16, 0, _tg) :
                 (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in
        let _2 = w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + ((_0 + _1 + _2) & 0)
      ) :
      (rem_mb > 0 && rem_mb <= 31) ? (
        let _0 = w28_tirc_p32(p, 0, op_and_imm()) + w28_tirc_p32(p, 16, 0) + w28_tirc_p64(p, 24, rem_mb) in
        let _1 = (dst < 256 && w28_tirc_g32(m + o_defc(), dst * 4) == 1) ? w28_tirc_p64(oc + dst * 16, 0, 3) :
                 (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in
        let _2 = w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + ((_0 + _1 + _2) & 0)
      ) :
      (div_mag != 0) ? (
        let _0 = w28_tirc_p32(p, 0, op_mul_shr_u()) + w28_tirc_p32(p, 16, 0) + w28_tirc_p64(p, 24, div_mag) in
        let _1 = (dst < 256 && w28_tirc_g32(m + o_defc(), dst * 4) == 1) ? w28_tirc_p64(oc + dst * 16, 0, 3) :
                 (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in
        let _2 = w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + ((_0 + _1 + _2) & 0)
      ) :
      (rem_mag != 0) ? (
        let _0 = w28_tirc_p32(p, 0, op_rem_magic()) + w28_tirc_p32(p, 16, 0) + w28_tirc_p64(p, 24, rem_mag) in
        let _1 = (dst < 256 && w28_tirc_g32(m + o_defc(), dst * 4) == 1) ? w28_tirc_p64(oc + dst * 16, 0, 3) :
                 (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in
        let _2 = w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + ((_0 + _1 + _2) & 0)
      ) :
      (lsh_a > 0) ? (
        let _0 = w28_tirc_p32(p, 0, op_shl_imm()) + w28_tirc_p32(p, 16, 0) + w28_tirc_p64(p, 24, lsh_a) in
        let _1 = (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in let _2 = w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + ((_0 + _1 + _2) & 0)
      ) :
      (rsh_a > 0) ? (
        let _0 = w28_tirc_p32(p, 0, op_shr_imm()) + w28_tirc_p32(p, 16, 0) + w28_tirc_p64(p, 24, rsh_a) in
        let _1 = (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in let _2 = w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + ((_0 + _1 + _2) & 0)
      ) : (
        let _k = (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in
        st + (_k & 0)
      )
    ) : (
      let writes_dst = (op != op_nop() && op != op_ret() &&
                        op != op_store_i64() && op != op_store_f32() &&
                        op != op_store_i32() && op != op_slice_set_i64() &&
                        dst < 256) ? 1 : 0 in
      (writes_dst != 0) ? (let _k = w28_tirc_p64(oc + dst * 16, 0, 0) in st + (_k & 0)) : st
    )
  );

// Pure i64 basic-block-local CSE (strictly single-def slots; never touches f32/slice/mem)
/// Search prior IR expressions for a CSE match.
effect(mmap) fn opt_cse_find_s(st:int, k:int, m:int) -> int =
  (st >= 0) ? st : (
    let cs = m + o_optcse() in let e = cs + k * 32 in
    let valid = w28_tirc_g32(e, 0) in
    (valid == 0) ? st : (
      let op = w28_tirc_st_g(m, 152) in let a = w28_tirc_st_g(m, 160) in
      let b = w28_tirc_st_g(m, 168) in let eop = w28_tirc_g32(e, 4) in
      let ea = w28_tirc_g32(e, 8) in let eb = w28_tirc_g32(e, 12) in
      let is_comm = (op == op_add() || op == op_mul() || op == op_and() ||
                     op == op_or() || op == op_xor() || op == op_eq() || op == op_ne()) ? 1 : 0 in
      ((eop == op && ea == a && eb == b) ||
       (is_comm != 0 && eop == op && ea == b && eb == a)) ? w28_tirc_g32(e, 16) : st
    )
  );

/// Run common subexpression elimination on IR.
effect(mmap) fn opt_cse_s(st:int, i:int, m:int) -> int =
  (i >= w28_tirc_st_g(m, 32)) ? st : (
    let p = m + o_ir() + i * 32 in let op = w28_tirc_g32(p, 0) in
    let dst = w28_tirc_g32(p, 8) in let a = w28_tirc_g32(p, 12) in
    let b = w28_tirc_g32(p, 16) in let cs = m + o_optcse() in
    let dc = m + o_defc() in
    let is_cf = (op == op_if() || op == op_else() || op == op_end_if() ||
                 op == op_while_begin() || op == op_while_end()) ? 1 : 0 in
    (is_cf != 0) ? (
      let _z = w28_tirc_zero_mem(cs, 8192) + w28_tirc_st_s(m, 176, 0) in
      st + (_z & 0)
    ) :
    ((op >= op_add() && op <= op_gt()) &&
     dst < 256 && a < 256 && b < 256 &&
     w28_tirc_g32(dc, dst * 4) == 1 && w28_tirc_g32(dc, a * 4) == 1 && w28_tirc_g32(dc, b * 4) == 1) ? (
      let cnt = w28_tirc_st_g(m, 176) in let _s = w28_tirc_st_s(m, 152, op) + w28_tirc_st_s(m, 160, a) + w28_tirc_st_s(m, 168, b) in
      let hit = iterate(opt_cse_find_s, cnt, -1 + (_s & 0), m) in
      (hit >= 0 && hit != dst) ? (
        let _r = w28_tirc_p32(p, 0, op_assign()) + w28_tirc_p32(p, 12, hit) + w28_tirc_p32(p, 16, 0) in
        let _c = w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + ((_r + _c) & 0)
      ) : (
        (cnt < 256) ? (
          let e = cs + cnt * 32 in
          let _w = w28_tirc_p32(e, 0, 1) + w28_tirc_p32(e, 4, op) + w28_tirc_p32(e, 8, a) + w28_tirc_p32(e, 12, b) + w28_tirc_p32(e, 16, dst) in
          let _n = w28_tirc_st_s(m, 176, cnt + 1) in
          st + ((_w + _n) & 0)
        ) : st
      )
    ) : st
  );

/// Run dead code elimination using backward liveness.
effect(mmap) fn opt_dce_s(st:int, k:int, m:int) -> int =
  let n = w28_tirc_st_g(m, 32) in
  (k >= n) ? st : (
    let i = n - 1 - k in let p = m + o_ir() + i * 32 in
    let op = w28_tirc_g32(p, 0) in let dst = w28_tirc_g32(p, 8) in
    let a = w28_tirc_g32(p, 12) in let b = w28_tirc_g32(p, 16) in
    let c = w28_tirc_g32(p, 20) in let lv = m + o_live() in
    let is_root = (op == op_ret() || op == op_assign() ||
                   op == op_if() || op == op_else() || op == op_end_if() ||
                   op == op_while_begin() || op == op_while_end() ||
                   op == op_store_i64() || op == op_store_f32() ||
                   op == op_store_i32() || op == op_slice_get_i64() || op == op_slice_set_i64() || op == op_div() || op == op_rem() ||
                   op == op_v128_add_i32x4() || op == op_v128_add_f32x4()) ? 1 : 0 in
    let needed = (is_root != 0 || (dst < 256 && w28_tirc_g32(lv, dst * 4) != 0)) ? 1 : 0 in
    (op == op_nop()) ? st :
    (needed == 0) ? (
      let _0 = w28_tirc_p32(p, 0, op_nop()) + w28_tirc_st_s(m, 80, w28_tirc_st_g(m, 80) + 1) in
      st + _0
    ) : (
      let has_a = (op != op_const_i64() && op != op_arena()) ? 1 : 0 in
      let has_b = ((op >= op_add() && op <= op_select()) || op == op_div() || op == op_rem() ||
                   (op >= op_f32_add() && op <= op_f32_div()) ||
                   op == op_store_i64() || op == op_store_f32() || op == op_store_i32() || op == op_slice_get_i64() || op == op_slice_set_i64() || op == op_div() || op == op_rem() ||
                   op == op_v128_add_i32x4() || op == op_v128_add_f32x4()) ? 1 : 0 in
      let has_c = (op == op_select() || op == op_slice_set_i64() || op == op_v128_add_i32x4() || op == op_v128_add_f32x4()) ? 1 : 0 in
      let _0 = (has_a != 0 && a < 256) ? w28_tirc_p32(lv, a * 4, 1) : 0 in
      let _1 = (has_b != 0 && b < 256) ? w28_tirc_p32(lv, b * 4, 1) : 0 in
      let _2 = (has_c != 0 && c < 256) ? w28_tirc_p32(lv, c * 4, 1) : 0 in
      st + ((_0 + _1 + _2) & 0)
    )
  );

// Constant-condition if/else dead-branch elimination (nested depth-safe)
// ifstk mode: 0=dyn, 1=live branch of folded if, 2=dead branch (skip until end_if),
//             3=dead then of folded false if (else flips to 1)
/// Fold constant conditional branches in IR.
effect(mmap) fn opt_brfold_s(st:int, i:int, m:int) -> int =
  (i >= w28_tirc_st_g(m, 32)) ? st : (
    let p = m + o_ir() + i * 32 in let op = w28_tirc_g32(p, 0) in
    let dst = w28_tirc_g32(p, 8) in let a = w28_tirc_g32(p, 12) in
    let oc = m + o_optc() in let dc = m + o_defc() in
    let stk = m + o_ifstk() in let sp = w28_tirc_st_g(m, 184) in
    let top = (sp > 0) ? w28_tirc_g64(stk + (sp - 1) * 8, 0) : 1 in let dead = (top == 2 || top == 3 || top == 5) ? 1 : 0 in
    (op == op_nop()) ? st :
    (op == op_if()) ? (
      (sp >= 255) ? (
        let _z = w28_tirc_zero_mem(oc, 4096) in
        st + (_z & 0)
      ) :
      (dead != 0) ? (
        let _0 = w28_tirc_p64(stk + sp * 8, 0, 2) + w28_tirc_st_s(m, 184, sp + 1) +
                 w28_tirc_p32(p, 0, op_nop()) + w28_tirc_st_s(m, 80, w28_tirc_st_g(m, 80) + 1) in
        st + (_0 & 0)
      ) :
      (a < 256 && w28_tirc_g64(oc + a * 16, 0) == 1) ? (
        let cv = w28_tirc_g64(oc + a * 16, 8) in let mode = (cv != 0) ? 1 : 3 in
        let _0 = w28_tirc_p64(stk + sp * 8, 0, mode) + w28_tirc_st_s(m, 184, sp + 1) +
                 w28_tirc_p32(p, 0, op_nop()) + w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + (_0 & 0)
      ) : (
        let _0 = w28_tirc_p64(stk + sp * 8, 0, 0) + w28_tirc_st_s(m, 184, sp + 1) + w28_tirc_zero_mem(oc, 4096) in
        st + (_0 & 0)
      )
    ) :
    (op == op_else()) ? (
      (sp == 0) ? st : (
        let cur = w28_tirc_g64(stk + (sp - 1) * 8, 0) in
        (cur == 0) ? (
          let _z = w28_tirc_zero_mem(oc, 4096) in
          st + (_z & 0)
        ) :
        (cur == 1) ? (
          let _0 = w28_tirc_p64(stk + (sp - 1) * 8, 0, 2) + w28_tirc_p32(p, 0, op_nop()) + w28_tirc_st_s(m, 80, w28_tirc_st_g(m, 80) + 1) in
          st + (_0 & 0)
        ) :
        (cur == 3) ? (
          let _0 = w28_tirc_p64(stk + (sp - 1) * 8, 0, 1) + w28_tirc_p32(p, 0, op_nop()) + w28_tirc_st_s(m, 80, w28_tirc_st_g(m, 80) + 1) in
          st + (_0 & 0)
        ) : (
          let _0 = w28_tirc_p32(p, 0, op_nop()) + w28_tirc_st_s(m, 80, w28_tirc_st_g(m, 80) + 1) in
          st + (_0 & 0)
        )
      )
    ) :
    (op == op_end_if()) ? (
      (sp == 0) ? st : (
        let cur = w28_tirc_g64(stk + (sp - 1) * 8, 0) in let _p = w28_tirc_st_s(m, 184, sp - 1) in
        (cur == 0) ? (
          let _z = w28_tirc_zero_mem(oc, 4096) in
          st + ((_p + _z) & 0)
        ) : (
          let _0 = w28_tirc_p32(p, 0, op_nop()) + w28_tirc_st_s(m, 80, w28_tirc_st_g(m, 80) + 1) in
          st + ((_p + _0) & 0)
        )
      )
    ) :
    (op == op_while_begin()) ? (
      (sp >= 255) ? (
        let _z = w28_tirc_zero_mem(oc, 4096) in
        st + (_z & 0)
      ) :
      (dead != 0) ? (
        let _0 = w28_tirc_p64(stk + sp * 8, 0, 5) + w28_tirc_st_s(m, 184, sp + 1) +
                 w28_tirc_p32(p, 0, op_nop()) + w28_tirc_st_s(m, 80, w28_tirc_st_g(m, 80) + 1) in
        st + (_0 & 0)
      ) :
      (a < 256 && w28_tirc_g64(oc + a * 16, 0) == 1 && w28_tirc_g64(oc + a * 16, 8) == 0) ? (
        let _0 = w28_tirc_p64(stk + sp * 8, 0, 5) + w28_tirc_st_s(m, 184, sp + 1) +
                 w28_tirc_p32(p, 0, op_nop()) + w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + (_0 & 0)
      ) : (
        let _0 = w28_tirc_p64(stk + sp * 8, 0, 4) + w28_tirc_st_s(m, 184, sp + 1) + w28_tirc_zero_mem(oc, 4096) in
        st + (_0 & 0)
      )
    ) :
    (op == op_while_end()) ? (
      (sp == 0) ? (
        let _z = w28_tirc_zero_mem(oc, 4096) in
        st + (_z & 0)
      ) : (
        let cur = w28_tirc_g64(stk + (sp - 1) * 8, 0) in let _p = w28_tirc_st_s(m, 184, sp - 1) in
        (cur == 5) ? (
          let _0 = w28_tirc_p32(p, 0, op_nop()) + w28_tirc_st_s(m, 80, w28_tirc_st_g(m, 80) + 1) in
          st + ((_p + _0) & 0)
        ) : (
          let _z = w28_tirc_zero_mem(oc, 4096) in
          st + ((_p + _z) & 0)
        )
      )
    ) :
    (dead != 0) ? (
      let _0 = w28_tirc_p32(p, 0, op_nop()) + w28_tirc_st_s(m, 80, w28_tirc_st_g(m, 80) + 1) in
      st + (_0 & 0)
    ) :
    (op == op_const_i64()) ? (
      let _0 = (dst < 256 && w28_tirc_g32(dc, dst * 4) == 1) ?
               (w28_tirc_p64(oc + dst * 16, 0, 1) + w28_tirc_p64(oc + dst * 16, 8, w28_tirc_g64(p, 24))) :
               (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in
      st + (_0 & 0)
    ) :
    (op == op_assign()) ? (
      let _0 = (dst < 256 && a < 256 && w28_tirc_g32(dc, dst * 4) == 1 && w28_tirc_g64(oc + a * 16, 0) == 1) ?
               (w28_tirc_p64(oc + dst * 16, 0, 1) + w28_tirc_p64(oc + dst * 16, 8, w28_tirc_g64(oc + a * 16, 8))) :
               (dst < 256) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in
      st + (_0 & 0)
    ) : (
      let writes_dst = (op != op_ret() && op != op_store_i64() && op != op_store_f32() &&
                        op != op_store_i32() && op != op_slice_set_i64() && dst < 256) ? 1 : 0 in
      let _k = (writes_dst != 0) ? w28_tirc_p64(oc + dst * 16, 0, 0) : 0 in
      st + (_k & 0)
    )
  );

// BB-local redundant-assign (dead-store) elimination: NOP earlier assign(dst, _)
// if dst is reassigned before any read or CF boundary in the same basic block
/// Eliminate redundant dead stores in IR.
effect(mmap) fn opt_dstore_s(st:int, i:int, m:int) -> int =
  (i >= w28_tirc_st_g(m, 32)) ? st : (
    let p = m + o_ir() + i * 32 in let op = w28_tirc_g32(p, 0) in
    let dst = w28_tirc_g32(p, 8) in let a = w28_tirc_g32(p, 12) in
    let b = w28_tirc_g32(p, 16) in let c = w28_tirc_g32(p, 20) in
    let ld = m + o_lastdef() in
    let is_cf = (op == op_if() || op == op_else() || op == op_end_if() ||
                 op == op_while_begin() || op == op_while_end()) ? 1 : 0 in
    (op == op_nop()) ? st :
    (is_cf != 0) ? (
      let _z = w28_tirc_zero_mem(ld, 2048) in
      st + (_z & 0)
    ) : (
      let has_a = (op != op_const_i64() && op != op_arena()) ? 1 : 0 in
      let has_b = ((op >= op_add() && op <= op_select()) || op == op_div() || op == op_rem() ||
                   (op >= op_f32_add() && op <= op_f32_div()) ||
                   op == op_store_i64() || op == op_store_f32() || op == op_store_i32() ||
                   op == op_slice_get_i64() || op == op_slice_set_i64() ||
                   op == op_v128_add_i32x4() || op == op_v128_add_f32x4()) ? 1 : 0 in
      let has_c = (op == op_select() || op == op_slice_set_i64() ||
                   op == op_v128_add_i32x4() || op == op_v128_add_f32x4()) ? 1 : 0 in
      let _ca = (has_a != 0 && a < 256) ? w28_tirc_p64(ld + a * 8, 0, 0) : 0 in
      let _cb = (has_b != 0 && b < 256) ? w28_tirc_p64(ld + b * 8, 0, 0) : 0 in
      let _cc = (has_c != 0 && c < 256) ? w28_tirc_p64(ld + c * 8, 0, 0) : 0 in
      (op == op_assign() && dst < 256) ? (
        let prev = w28_tirc_g64(ld + dst * 8, 0) in
        let _kp = (prev > 0) ? (
          let pp = m + o_ir() + (prev - 1) * 32 in
          w28_tirc_p32(pp, 0, op_nop()) + w28_tirc_st_s(m, 80, w28_tirc_st_g(m, 80) + 1)
        ) : 0 in
        let _sv = w28_tirc_p64(ld + dst * 8, 0, i + 1) in
        st + ((_ca + _cb + _cc + _kp + _sv) & 0)
      ) : (
        let writes_dst = (op != op_ret() && op != op_store_i64() && op != op_store_f32() &&
                          op != op_store_i32() && op != op_slice_set_i64() && dst < 256) ? 1 : 0 in
        let _kd = (writes_dst != 0) ? w28_tirc_p64(ld + dst * 8, 0, 0) : 0 in
        st + ((_ca + _cb + _cc + _kd) & 0)
      )
    )
  );


// Phase 6S: Safe innermost while_bounded LICM (pure i64/const/shift/cmp/select only).
// Reuses o_lastdef() (256 * 8 B) as per-loop write count table.
// Only hoists instructions at if_depth == 0 whose dst has global defc == 1 and
// loop write count == 1, and whose source operands have loop write count == 0.
/// Check whether an IR opcode is pure for loop hoisting.
effect(mmap) fn is_licm_pure(op:int) -> int = (op == op_const_i64() || (op >= op_add() && op <= op_shr_imm()) || op == op_mul_shr_u() || op == op_rem_magic()) ? 1 : 0;

/// Check whether an IR opcode writes memory.
effect(mmap) fn is_licm_memw(op:int) -> int =
  (op == op_store_i64() || op == op_store_f32() || op == op_store_i32() || op == op_slice_set_i64() ||
   op == op_v128_add_i32x4() || op == op_v128_add_f32x4()) ? 1 : 0;

/// Check whether an instruction overwrites a given destination slot.
effect(mmap) fn licm_writes_dst(op:int) -> int =
  (op != op_nop() && op != op_ret() && op != op_if() && op != op_else() &&
   op != op_end_if() && op != op_while_begin() && op != op_while_end() &&
   op != op_store_i64() && op != op_store_f32() && op != op_store_i32() &&
   op != op_slice_set_i64()) ? 1 : 0;

/// Locate the matching while_end instruction for a loop.
effect(mmap) fn licm_find_end_s(st:int, i:int, m:int) -> int =
  let wb = w28_tirc_st_g(m, 192) in let found = w28_tirc_st_g(m, 200) in
  let depth = w28_tirc_st_g(m, 208) in
  (i <= wb || found >= 0) ? st : (
    let p = m + o_ir() + i * 32 in let op = w28_tirc_g32(p, 0) in
    (op == op_while_begin()) ? (
      let _0 = w28_tirc_st_s(m, 208, depth + 1) in
      let _1 = w28_tirc_st_s(m, 216, 1) in // has nested while
      st + ((_0 + _1) & 0)
    ) :
    (op == op_while_end()) ? (
      (depth == 0) ? (let _0 = w28_tirc_st_s(m, 200, i) in st + (_0 & 0)) :
      (let _0 = w28_tirc_st_s(m, 208, depth - 1) in st + (_0 & 0))
    ) : st
  );

/// Count loop-local writes to a candidate slot.
effect(mmap) fn licm_cnt_w_s(st:int, i:int, m:int) -> int =
  let wb = w28_tirc_st_g(m, 192) in let we = w28_tirc_st_g(m, 200) in
  (i <= wb || i >= we) ? st : (
    let p = m + o_ir() + i * 32 in let op = w28_tirc_g32(p, 0) in
    let dst = w28_tirc_g32(p, 8) in let _mw = (is_licm_memw(op) != 0) ? w28_tirc_st_s(m, 240, 1) : 0 in
    let cs = w28_tirc_g32(p, 16) in
    let _cw = ((op == op_while_begin() || op == op_while_end()) && cs < 256) ? (
      let ld0 = m + o_lastdef() in
      w28_tirc_p64(ld0 + cs * 8, 0, w28_tirc_g64(ld0 + cs * 8, 0) + 1)
    ) : 0 in
    (licm_writes_dst(op) != 0 && dst < 256) ? (
      let ld = m + o_lastdef() in let _0 = w28_tirc_p64(ld + dst * 8, 0, w28_tirc_g64(ld + dst * 8, 0) + 1) in
      st + ((_0 + _mw + _cw) & 0)
    ) : (st + ((_mw + _cw) & 0))
  );

/// Shift IR instructions backward after hoisting a loop invariant.
effect(mmap) fn licm_shift_back_s(st:int, idx:int, m:int) -> int =
  let wb = w28_tirc_st_g(m, 192) in let k = w28_tirc_st_g(m, 224) in
  let j = k - idx in
  (j <= wb || j > k) ? st : (
    let dst_p = m + o_ir() + j * 32 in let src_p = m + o_ir() + (j - 1) * 32 in
    let _0 = w28_tirc_p64(dst_p, 0, w28_tirc_g64(src_p, 0)) + w28_tirc_p64(dst_p, 8, w28_tirc_g64(src_p, 8)) +
             w28_tirc_p64(dst_p, 16, w28_tirc_g64(src_p, 16)) + w28_tirc_p64(dst_p, 24, w28_tirc_g64(src_p, 24)) in
    st + (_0 & 0)
  );

/// Verify non-zero divisor invariant inside a loop body.
effect(mmap) fn licm_nz_scan_s(st:int, k:int, m:int) -> int =
  let p = m + o_ir() + k * 32 in let op = w28_tirc_g32(p, 0) in
  let dst = w28_tirc_g32(p, 8) in let imm = w28_tirc_g64(p, 24) in
  let tgt = w28_tirc_st_g(m, 256) in
  (op == op_const_i64() && dst == tgt && imm != 0 && imm != (0 - 1)) ?
    (let _0 = w28_tirc_st_s(m, 264, 1) in st + (_0 & 0)) : st;

/// Hoist loop-invariant instructions out of a loop body.
effect(mmap) fn licm_hoist_body_s(st:int, i:int, m:int) -> int =
  let wb = w28_tirc_st_g(m, 192) in let we = w28_tirc_st_g(m, 200) in
  let ifd = w28_tirc_st_g(m, 232) in let wd = w28_tirc_st_g(m, 248) in
  (i <= wb || i >= we) ? st : (
    let p = m + o_ir() + i * 32 in let op = w28_tirc_g32(p, 0) in
    let dst = w28_tirc_g32(p, 8) in let a = w28_tirc_g32(p, 12) in
    let b = w28_tirc_g32(p, 16) in let c = w28_tirc_g32(p, 20) in
    (op == op_if()) ? (let _0 = w28_tirc_st_s(m, 232, ifd + 1) in st + (_0 & 0)) :
    (op == op_end_if()) ? (let _0 = w28_tirc_st_s(m, 232, (ifd > 0) ? (ifd - 1) : 0) in st + (_0 & 0)) :
    (op == op_while_begin()) ? (let _0 = w28_tirc_st_s(m, 248, wd + 1) in st + (_0 & 0)) :
    (op == op_while_end()) ? (let _0 = w28_tirc_st_s(m, 248, (wd > 0) ? (wd - 1) : 0) in st + (_0 & 0)) :
    let has_mw = w28_tirc_st_g(m, 240) in let is_dr = (op == op_div() || op == op_rem()) ? 1 : 0 in
    let dr_ok = (is_dr == 0) ? 0 : (
      (b < 256 && w28_tirc_g32(m + o_defc(), b * 4) == 1) ? (
        let _s0 = w28_tirc_st_s(m, 256, b) + w28_tirc_st_s(m, 264, 0) in let _sc = iterate(licm_nz_scan_s, wb, _s0, m) in
        w28_tirc_st_g(m, 264) + (_sc & 0)
      ) : 0
    ) in
    let can_h = (is_licm_pure(op) != 0 || (has_mw == 0 && op == op_slice_get_i64()) || dr_ok != 0) ? 1 : 0 in
    (ifd == 0 && wd == 0 && can_h != 0 && dst < 256) ? (
      let ld = m + o_lastdef() in let dc = w28_tirc_g32(m + o_defc(), dst * 4) in
      let wc = w28_tirc_g64(ld + dst * 8, 0) in let has_a = (op != op_const_i64()) ? 1 : 0 in
      let has_b = ((op >= op_add() && op <= op_select()) || op == op_div() || op == op_rem() || op == op_slice_get_i64()) ? 1 : 0 in
      let has_c = (op == op_select()) ? 1 : 0 in let ok_a = (has_a == 0 || (a < 256 && w28_tirc_g64(ld + a * 8, 0) == 0)) ? 1 : 0 in
      let ok_b = (has_b == 0 || (b < 256 && w28_tirc_g64(ld + b * 8, 0) == 0)) ? 1 : 0 in
      let ok_c = (has_c == 0 || (c < 256 && w28_tirc_g64(ld + c * 8, 0) == 0)) ? 1 : 0 in
      (dc == 1 && wc == 1 && ok_a != 0 && ok_b != 0 && ok_c != 0) ? (
        // Save IR[i], shift [wb .. i-1] right by 1, place at wb, wb = wb + 1, ld[dst] = 0
        let w0 = w28_tirc_g64(p, 0) in let w1 = w28_tirc_g64(p, 8) in
        let w2 = w28_tirc_g64(p, 16) in let w3 = w28_tirc_g64(p, 24) in
        let _sk = w28_tirc_st_s(m, 224, i) in let _sh = iterate(licm_shift_back_s, i - wb, _sk, m) in
        let wp = m + o_ir() + wb * 32 in
        let _wr = w28_tirc_p64(wp, 0, w0) + w28_tirc_p64(wp, 8, w1) + w28_tirc_p64(wp, 16, w2) + w28_tirc_p64(wp, 24, w3) in
        let _wb = w28_tirc_st_s(m, 192, wb + 1) in let _ld = w28_tirc_p64(ld + dst * 8, 0, 0) in
        let _cn = w28_tirc_st_s(m, 72, w28_tirc_st_g(m, 72) + 1) in
        st + ((_sh + _wr + _wb + _ld + _cn) & 0)
      ) : st
    ) : st
  );

/// Run loop-invariant code motion across the IR buffer.
effect(mmap) fn opt_licm_s(st:int, i:int, m:int) -> int =
  let n = w28_tirc_st_g(m, 32) in let p = m + o_ir() + i * 32 in
  let op = w28_tirc_g32(p, 0) in
  (op != op_while_begin()) ? st : (
    let _init = w28_tirc_st_s(m, 192, i) + w28_tirc_st_s(m, 200, 0 - 1) + w28_tirc_st_s(m, 208, 0) + w28_tirc_st_s(m, 216, 0) in
    let _fe = iterate(licm_find_end_s, n, _init, m) in let we = w28_tirc_st_g(m, 200) in
    let nested = w28_tirc_st_g(m, 216) in
    (we <= i) ? (st + (_fe & 0)) : (
      let _z = w28_tirc_zero_mem(m + o_lastdef(), 2048) + w28_tirc_st_s(m, 232, 0) + w28_tirc_st_s(m, 240, 0) + w28_tirc_st_s(m, 248, 0) in
      let _cw = iterate(licm_cnt_w_s, we, _z, m) in let _hb = iterate(licm_hoist_body_s, we, _cw, m) in
      st + ((_fe + _hb) & 0)
    )
  );

/// Execute the full typed IR optimization pipeline.
effect(mmap) fn run_optimize(m:int) -> int =
  let _0 = w28_tirc_zero_mem(m + o_defc(), 1024) + w28_tirc_zero_mem(m + o_optcp(), 4096) +
           w28_tirc_zero_mem(m + o_optc(), 4096) + w28_tirc_zero_mem(m + o_optcse(), 8192) +
           w28_tirc_zero_mem(m + o_ifstk(), 2048) + w28_tirc_zero_mem(m + o_live(), 1024) +
           w28_tirc_st_s(m, 176, 0) + w28_tirc_st_s(m, 184, 0) in
  let n = w28_tirc_st_g(m, 32) in let _1 = iterate(opt_defcnt_s, n, _0, m) in
  let _2 = iterate(opt_copy_s, n, _1, m) in let _3 = iterate(opt_fold_s, n, _2, m) in
  let _3b = w28_tirc_zero_mem(m + o_optc(), 4096) + w28_tirc_st_s(m, 184, 0) + (_3 & 0) in let _3c = iterate(opt_brfold_s, n, _3b, m) in
  let _3d = w28_tirc_zero_mem(m + o_defc(), 1024) + w28_tirc_zero_mem(m + o_live(), 1024) +
            w28_tirc_zero_mem(m + o_optcp(), 4096) + w28_tirc_zero_mem(m + o_optc(), 4096) +
            w28_tirc_zero_mem(m + o_optcse(), 8192) + w28_tirc_st_s(m, 176, 0) + (_3c & 0) in
  let _3e = iterate(opt_defcnt_s, n, _3d, m) in let _3f = iterate(opt_copy_s, n, _3e, m) in
  let _3g = iterate(opt_fold_s, n, _3f, m) in let _4 = iterate(opt_cse_s, n, _3g, m) in
  let _5 = w28_tirc_zero_mem(m + o_optcp(), 4096) + w28_tirc_zero_mem(m + o_optc(), 4096) + (_4 & 0) in
  let _6 = iterate(opt_copy_s, n, _5, m) in let _7 = iterate(opt_fold_s, n, _6, m) in
  let _7l0 = w28_tirc_zero_mem(m + o_defc(), 1024) + (_7 & 0) in let _7l1 = iterate(opt_defcnt_s, n, _7l0, m) in
  let _7l2 = iterate(opt_licm_s, n, _7l1, m) in let _7l3 = iterate(opt_licm_s, n, _7l2, m) in
  let _7l4 = iterate(opt_licm_s, n, _7l3, m) in let _7l5 = iterate(opt_licm_s, n, _7l4, m) in
  let _7b = w28_tirc_zero_mem(m + o_lastdef(), 2048) + (_7l5 & 0) in let _7c = iterate(opt_dstore_s, n, _7b, m) in
  let _8 = iterate(opt_dce_s, n, _7c, m) in
  _8 & 0;

// === Shared ELF64 Header (120 B) ===
/// Emit a minimal static zero-libc ELF64 header.
effect(mmap) fn write_elf64_hdr(m:int, mach:int, filesz:int) -> int =
  let b = m + w28_tirc_o_out() in let _z = w28_tirc_zero_mem(b, 120) in
  let _0 = w28_tirc_sb(b, 0, 127) + w28_tirc_sb(b, 1, 69) + w28_tirc_sb(b, 2, 76) + w28_tirc_sb(b, 3, 70) +
           w28_tirc_sb(b, 4, 2) + w28_tirc_sb(b, 5, 1) + w28_tirc_sb(b, 6, 1) in
  let _1 = w28_tirc_p16(b, 16, 2) + w28_tirc_p16(b, 18, mach) + w28_tirc_p32(b, 20, 1) in
  let _2 = w28_tirc_p64(b, 24, 4194304 + 120) + w28_tirc_p64(b, 32, 64) in
  let _3 = w28_tirc_p16(b, 52, 64) + w28_tirc_p16(b, 54, 56) + w28_tirc_p16(b, 56, 1) + w28_tirc_p16(b, 58, 64) in
  let _4 = w28_tirc_p32(b, 64, 1) + w28_tirc_p32(b, 68, 5) + w28_tirc_p64(b, 80, 4194304) + w28_tirc_p64(b, 88, 4194304) in
  let _5 = w28_tirc_p64(b, 96, filesz) + w28_tirc_p64(b, 104, filesz) + w28_tirc_p64(b, 112, 4096) in
  (_z + _0 + _1 + _2 + _3 + _4 + _5) & 0;

// === BACKEND 1: x86_64 Linux ELF64 (SSE2 f32 + v128 SIMD) ===
// Slot v -> [rbp - 8*(v+1)]; r12 = arena base [rbp - 4096]
/// Return stack frame byte offset for a virtual slot on x86-64.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn x_off(v:int) -> int = 0 - ((v + 1) * 8);

/// Emit x86-64 load of a virtual slot into rax.
effect(mmap) fn x_ld_rax(m:int, v:int) -> int = (eb3(m, 72, 139, 133) + ew32(m, x_off(v))) & 0;
/// Emit x86-64 load of a virtual slot into rcx.
effect(mmap) fn x_ld_rcx(m:int, v:int) -> int = (eb3(m, 72, 139, 141) + ew32(m, x_off(v))) & 0;
/// Emit x86-64 load of a virtual slot into rdx.
effect(mmap) fn x_ld_rdx(m:int, v:int) -> int = (eb3(m, 72, 139, 149) + ew32(m, x_off(v))) & 0;
/// Emit x86-64 store of rax into a virtual slot.
effect(mmap) fn x_st_rax(m:int, v:int) -> int = (eb3(m, 72, 137, 133) + ew32(m, x_off(v))) & 0;
/// Emit x86-64 scalar f32 load into xmm0.
effect(mmap) fn x_ld_xmm0(m:int, v:int) -> int = (eb4(m, 243, 15, 16, 133) + ew32(m, x_off(v))) & 0;
/// Emit x86-64 scalar f32 load into xmm1.
effect(mmap) fn x_ld_xmm1(m:int, v:int) -> int = (eb4(m, 243, 15, 16, 141) + ew32(m, x_off(v))) & 0;
/// Emit x86-64 scalar f32 store from xmm0.
effect(mmap) fn x_st_xmm0(m:int, v:int) -> int = (eb4(m, 243, 15, 17, 133) + ew32(m, x_off(v))) & 0;

/// Emit x86-64 code for slice_get_i64.
effect(mmap) fn x_slice_get(m:int, dst:int, a:int, b:int, imm:int) -> int =
  (x_ld_rax(m, b) + eb2(m, 72, 185) + ew64(m, imm) + eb3(m, 72, 57, 200) +
   eb2(m, 114, 12) + eb5(m, 184, 60, 0, 0, 0) + eb5(m, 191, 99, 0, 0, 0) + eb2(m, 15, 5) +
   eb4(m, 72, 193, 224, 3) + x_ld_rcx(m, a) + eb3(m, 72, 1, 200) +
   eb4(m, 73, 139, 4, 4) + x_st_rax(m, dst)) & 0;

/// Emit x86-64 code for slice_set_i64.
effect(mmap) fn x_slice_set(m:int, a:int, b:int, c:int, imm:int) -> int =
  (x_ld_rax(m, b) + eb2(m, 72, 185) + ew64(m, imm) + eb3(m, 72, 57, 200) +
   eb2(m, 114, 12) + eb5(m, 184, 60, 0, 0, 0) + eb5(m, 191, 99, 0, 0, 0) + eb2(m, 15, 5) +
   eb4(m, 72, 193, 224, 3) + x_ld_rcx(m, a) + eb3(m, 72, 1, 200) +
   x_ld_rcx(m, c) + eb4(m, 73, 137, 12, 4)) & 0;

/// Emit x86-64 machine code for one IR instruction.
effect(mmap) fn x86_emit_s(st:int, i:int, m:int) -> int =
  (i >= w28_tirc_st_g(m, 32)) ? st : (
    let p = m + o_ir() + i * 32 in let op = w28_tirc_g32(p, 0) in
    let dst = w28_tirc_g32(p, 8) in let a = w28_tirc_g32(p, 12) in
    let b = w28_tirc_g32(p, 16) in let c = w28_tirc_g32(p, 20) in
    let imm = w28_tirc_g64(p, 24) in
    (op == op_nop()) ? st :
    (op == op_const_i64() || op == op_arena()) ? (
      let _0 = eb2(m, 72, 184) + ew64(m, imm) + x_st_rax(m, dst) in st + _0
    ) :
    (op == op_add()) ? (let _0 = x_ld_rax(m, a) + x_ld_rcx(m, b) + eb3(m, 72, 1, 200) + x_st_rax(m, dst) in st + _0) :
    (op == op_sub()) ? (let _0 = x_ld_rax(m, a) + x_ld_rcx(m, b) + eb3(m, 72, 41, 200) + x_st_rax(m, dst) in st + _0) :
    (op == op_mul()) ? (let _0 = x_ld_rax(m, a) + x_ld_rcx(m, b) + eb4(m, 72, 15, 175, 193) + x_st_rax(m, dst) in st + _0) :
    (op == op_and()) ? (let _0 = x_ld_rax(m, a) + x_ld_rcx(m, b) + eb3(m, 72, 33, 200) + x_st_rax(m, dst) in st + _0) :
    (op == op_or())  ? (let _0 = x_ld_rax(m, a) + x_ld_rcx(m, b) + eb3(m, 72, 9, 200) + x_st_rax(m, dst) in st + _0) :
    (op == op_xor()) ? (let _0 = x_ld_rax(m, a) + x_ld_rcx(m, b) + eb3(m, 72, 49, 200) + x_st_rax(m, dst) in st + _0) :
    (op == op_shl()) ? (let _0 = x_ld_rax(m, a) + x_ld_rcx(m, b) + eb3(m, 72, 211, 224) + x_st_rax(m, dst) in st + _0) :
    (op == op_shl_imm()) ? (let _0 = x_ld_rax(m, a) + eb3(m, 72, 193, 224) + eb(m, imm & 63) + x_st_rax(m, dst) in st + _0) :
    (op == op_and_imm()) ? (let mask = (1 << imm) - 1 in let _0 = (imm <= 7) ? (x_ld_rax(m, a) + eb3(m, 72, 131, 224) + eb(m, mask) + x_st_rax(m, dst)) : (x_ld_rax(m, a) + eb3(m, 72, 129, 224) + ew32(m, mask) + x_st_rax(m, dst)) in st + _0) :
    (op == op_shr_imm()) ? (let _0 = x_ld_rax(m, a) + eb3(m, 72, 193, 248) + eb(m, imm & 63) + x_st_rax(m, dst) in st + _0) :
    (op == op_sar()) ? (let _0 = x_ld_rax(m, a) + x_ld_rcx(m, b) + eb3(m, 72, 211, 248) + x_st_rax(m, dst) in st + _0) :
    (op == op_div()) ? (let _0 = x_ld_rax(m, a) + x_ld_rcx(m, b) + eb3(m, 72, 133, 201) + eb2(m, 117, 12) + eb(m, 184) + ew32(m, 60) + eb(m, 191) + ew32(m, 98) + eb2(m, 15, 5) + eb4(m, 72, 131, 249, 255) + eb2(m, 117, 27) + eb2(m, 72, 186) + eb4(m, 0, 0, 0, 0) + eb4(m, 0, 0, 0, 128) + eb3(m, 72, 57, 208) + eb2(m, 117, 12) + eb(m, 184) + ew32(m, 60) + eb(m, 191) + ew32(m, 98) + eb2(m, 15, 5) + eb2(m, 72, 153) + eb3(m, 72, 247, 249) + x_st_rax(m, dst) in st + _0) :
    (op == op_rem()) ? (let _0 = x_ld_rax(m, a) + x_ld_rcx(m, b) + eb3(m, 72, 133, 201) + eb2(m, 117, 12) + eb(m, 184) + ew32(m, 60) + eb(m, 191) + ew32(m, 98) + eb2(m, 15, 5) + eb4(m, 72, 131, 249, 255) + eb2(m, 117, 27) + eb2(m, 72, 186) + eb4(m, 0, 0, 0, 0) + eb4(m, 0, 0, 0, 128) + eb3(m, 72, 57, 208) + eb2(m, 117, 12) + eb(m, 184) + ew32(m, 60) + eb(m, 191) + ew32(m, 98) + eb2(m, 15, 5) + eb2(m, 72, 153) + eb3(m, 72, 247, 249) + eb3(m, 72, 137, 208) + x_st_rax(m, dst) in st + _0) :
    (op == op_mul_shr_u()) ? (let _0 = x_ld_rax(m, a) + eb2(m, 72, 185) + ew64(m, imm & 4294967295) + eb3(m, 72, 15, 175) + eb(m, 193) + eb3(m, 72, 193, 232) + eb(m, (imm >> 32) & 63) + x_st_rax(m, dst) in st + _0) :
    (op == op_rem_magic()) ? (let _0 = x_ld_rax(m, a) + eb3(m, 72, 137, 194) + eb2(m, 72, 185) + ew64(m, imm & 4294967295) + eb3(m, 72, 15, 175) + eb(m, 193) + eb3(m, 72, 193, 232) + eb(m, (imm >> 32) & 63) + eb2(m, 72, 185) + ew64(m, (imm >> 38) & 65535) + eb3(m, 72, 15, 175) + eb(m, 193) + eb3(m, 72, 41, 194) + eb3(m, 72, 137, 208) + x_st_rax(m, dst) in st + _0) :
    (op >= op_eq() && op <= op_gt()) ? (
      let cc = (op == op_eq()) ? 148 : (op == op_ne()) ? 149 : (op == op_lt()) ? 156 : 159 in
      let _0 = x_ld_rax(m, a) + x_ld_rcx(m, b) + eb3(m, 72, 57, 200) +
               eb3(m, 15, cc, 192) + eb4(m, 72, 15, 182, 192) + x_st_rax(m, dst) in st + _0
    ) :
    (op == op_select()) ? (
      let _0 = x_ld_rax(m, a) + x_ld_rcx(m, b) + x_ld_rdx(m, c) +
               eb3(m, 72, 133, 192) + eb4(m, 72, 15, 68, 202) +
               eb3(m, 72, 137, 141) + ew32(m, x_off(dst)) in st + _0
    ) :
    (op == op_f32_from_i64()) ? (let _0 = x_ld_rax(m, a) + eb5(m, 243, 72, 15, 42, 192) + x_st_xmm0(m, dst) in st + _0) :
    (op == op_f32_to_i64())   ? (let _0 = x_ld_xmm0(m, a) + eb5(m, 243, 72, 15, 44, 192) + x_st_rax(m, dst) in st + _0) :
    (op == op_f32_bits())     ? (let _0 = x_ld_xmm0(m, a) + eb4(m, 102, 15, 126, 192) + x_st_rax(m, dst) in st + _0) :
    (op == op_f32_from_bits())? (let _0 = x_ld_rax(m, a) + eb4(m, 102, 15, 110, 192) + x_st_xmm0(m, dst) in st + _0) :
    (op == op_f32_add()) ? (let _0 = x_ld_xmm0(m, a) + x_ld_xmm1(m, b) + eb4(m, 243, 15, 88, 193) + x_st_xmm0(m, dst) in st + _0) :
    (op == op_f32_sub()) ? (let _0 = x_ld_xmm0(m, a) + x_ld_xmm1(m, b) + eb4(m, 243, 15, 92, 193) + x_st_xmm0(m, dst) in st + _0) :
    (op == op_f32_mul()) ? (let _0 = x_ld_xmm0(m, a) + x_ld_xmm1(m, b) + eb4(m, 243, 15, 89, 193) + x_st_xmm0(m, dst) in st + _0) :
    (op == op_f32_div()) ? (let _0 = x_ld_xmm0(m, a) + x_ld_xmm1(m, b) + eb4(m, 243, 15, 94, 193) + x_st_xmm0(m, dst) in st + _0) :
    (op == op_load_i64()) ? (
      // mov rax, [r12 + rax + imm32]: 49 8B 84 04 <imm32>
      let _0 = x_ld_rax(m, a) + eb4(m, 73, 139, 132, 4) + ew32(m, imm) + x_st_rax(m, dst) in st + _0
    ) :
    (op == op_store_i64()) ? (
      // mov [r12 + rax + imm32], rcx: 49 89 8C 04 <imm32>
      let _0 = x_ld_rax(m, a) + x_ld_rcx(m, b) + eb4(m, 73, 137, 140, 4) + ew32(m, imm) in st + _0
    ) :
    (op == op_load_f32()) ? (
      // movss xmm0, [r12 + rax + imm32]: F3 41 0F 10 84 04 <imm32>
      let _0 = x_ld_rax(m, a) + ((eb4(m, 243, 65, 15, 16) + eb2(m, 132, 4)) & 0) + ew32(m, imm) + x_st_xmm0(m, dst) in st + _0
    ) :
    (op == op_store_f32()) ? (
      // movss [r12 + rax + imm32], xmm0: F3 41 0F 11 84 04 <imm32>
      let _0 = x_ld_rax(m, a) + x_ld_xmm0(m, b) + ((eb4(m, 243, 65, 15, 17) + eb2(m, 132, 4)) & 0) + ew32(m, imm) in st + _0
    ) :
    (op == op_load_i32()) ? (
      // mov eax, [r12 + rax + imm32]: 41 8B 84 04 <imm32>
      let _0 = x_ld_rax(m, a) + eb4(m, 65, 139, 132, 4) + ew32(m, imm) + x_st_rax(m, dst) in st + _0
    ) :
    (op == op_store_i32()) ? (
      // mov [r12 + rax + imm32], ecx: 41 89 8C 04 <imm32>
      let _0 = x_ld_rax(m, a) + x_ld_rcx(m, b) + eb4(m, 65, 137, 140, 4) + ew32(m, imm) in st + _0
    ) :
    (op == op_slice_get_i64()) ? (st + x_slice_get(m, dst, a, b, imm)) :
    (op == op_slice_set_i64()) ? (st + x_slice_set(m, a, b, c, imm)) :
    (op == op_v128_add_i32x4() || op == op_v128_add_f32x4()) ? (
      // movdqu xmm0, [r12+rax]: F3 41 0F 6F 04 04
      // movdqu xmm1, [r12+rcx]: F3 41 0F 6F 0C 0C
      // paddd (66 0F FE C1) or addps (0F 58 C1)
      // movdqu [r12+rdx], xmm0: F3 41 0F 7F 04 14
      let _0 = x_ld_rax(m, a) + x_ld_rcx(m, b) + x_ld_rdx(m, c) +
               ((eb4(m, 243, 65, 15, 111) + eb2(m, 4, 4)) & 0) +
               ((eb4(m, 243, 65, 15, 111) + eb2(m, 12, 12)) & 0) in
      let _1 = (op == op_v128_add_i32x4()) ? eb4(m, 102, 15, 254, 193) : eb3(m, 15, 88, 193) in let _2 = ((eb4(m, 243, 65, 15, 127) + eb2(m, 4, 20)) & 0) in
      st + ((_0 + _1 + _2) & 0)
    ) :
    (op == op_ret()) ? (
      // mov [rbp-8], rax; write(1, rbp-8, 8); exit(0)
      let _0 = x_ld_rax(m, a) + x_st_rax(m, 0) +
               eb5(m, 184, 1, 0, 0, 0) +           // mov eax, 1 (sys_write)
               eb5(m, 191, 1, 0, 0, 0) +           // mov edi, 1
               eb4(m, 72, 141, 117, 248) +         // lea rsi, [rbp-8]
               eb5(m, 186, 8, 0, 0, 0) +           // mov edx, 8
               eb2(m, 15, 5) +                     // syscall
               eb5(m, 184, 60, 0, 0, 0) +          // mov eax, 60 (sys_exit)
               eb2(m, 49, 255) +                   // xor edi, edi
               eb2(m, 15, 5) in                    // syscall
      st + _0
    ) :
    (op == op_assign()) ? (
      let _0 = x_ld_rax(m, a) in let _1 = x_st_rax(m, dst) in
      st + ((_0 + _1) & 0)
    ) :
    (op == op_if()) ? (
      let _0 = x_ld_rax(m, a) in let _1 = eb3(m, 72, 133, 192) in
      let _2 = eb2(m, 15, 132) in let ppos = w28_tirc_st_g(m, 88) in
      let _3 = ew32(m, 0) in let sp = w28_tirc_st_g(m, 128) in
      let bbase = m + w28_tirc_o_st() + 8192 + sp * 32 in let _4 = w28_tirc_p64(bbase, 0, 1) in
      let _5 = w28_tirc_p64(bbase, 8, ppos) in let _6 = w28_tirc_st_s(m, 128, sp + 1) in
      st + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0)
    ) :
    (op == op_else()) ? (
      let _0 = eb(m, 233) in let jpos = w28_tirc_st_g(m, 88) in
      let _1 = ew32(m, 0) in let cur = w28_tirc_st_g(m, 88) in
      let sp = w28_tirc_st_g(m, 128) in let bbase = m + w28_tirc_o_st() + 8192 + (sp - 1) * 32 in
      let ppos = w28_tirc_g64(bbase, 8) in let _2 = w28_tirc_p32(m + w28_tirc_o_out(), ppos, cur - (ppos + 4)) in
      let _3 = w28_tirc_p64(bbase, 0, 2) in let _4 = w28_tirc_p64(bbase, 8, jpos) in
      st + ((_0 + _1 + _2 + _3 + _4) & 0)
    ) :
    (op == op_end_if()) ? (
      let cur = w28_tirc_st_g(m, 88) in let sp = w28_tirc_st_g(m, 128) in
      let bbase = m + w28_tirc_o_st() + 8192 + (sp - 1) * 32 in let ppos = w28_tirc_g64(bbase, 8) in
      let _0 = w28_tirc_p32(m + w28_tirc_o_out(), ppos, cur - (ppos + 4)) in let _1 = w28_tirc_st_s(m, 128, sp - 1) in
      st + ((_0 + _1) & 0)
    ) :
    (op == op_while_begin()) ? (
      let lstart = w28_tirc_st_g(m, 88) in let _0 = x_ld_rax(m, b) in
      let _1 = eb2(m, 72, 185) in let _2 = ew64(m, imm) in
      let _3 = eb3(m, 72, 57, 200) in let _4 = eb2(m, 15, 141) in
      let p1 = w28_tirc_st_g(m, 88) in let _5 = ew32(m, 0) in
      let _6 = x_ld_rax(m, a) in let _7 = eb3(m, 72, 133, 192) in
      let _8 = eb2(m, 15, 132) in let p2 = w28_tirc_st_g(m, 88) in
      let _9 = ew32(m, 0) in let sp = w28_tirc_st_g(m, 128) in
      let bbase = m + w28_tirc_o_st() + 8192 + sp * 32 in
      let _a = w28_tirc_p64(bbase, 0, 3) + w28_tirc_p64(bbase, 8, lstart) + w28_tirc_p64(bbase, 16, p1) + w28_tirc_p64(bbase, 24, p2) + w28_tirc_st_s(m, 128, sp + 1) in
      st + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a) & 0)
    ) :
    (op == op_while_end()) ? (
      let _0 = x_ld_rax(m, a) in let _1 = eb4(m, 72, 131, 192, 1) in
      let _2 = x_st_rax(m, a) in let sp = w28_tirc_st_g(m, 128) in
      let bbase = m + w28_tirc_o_st() + 8192 + (sp - 1) * 32 in let lstart = w28_tirc_g64(bbase, 8) in
      let p1 = w28_tirc_g64(bbase, 16) in let p2 = w28_tirc_g64(bbase, 24) in
      let _3 = eb(m, 233) in let jpos = w28_tirc_st_g(m, 88) in
      let _4 = ew32(m, lstart - (jpos + 4)) in let cur = w28_tirc_st_g(m, 88) in
      let _5 = w28_tirc_p32(m + w28_tirc_o_out(), p1, cur - (p1 + 4)) in let _6 = w28_tirc_p32(m + w28_tirc_o_out(), p2, cur - (p2 + 4)) in
      let _7 = w28_tirc_st_s(m, 128, sp - 1) in
      st + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0)
    ) : st
  );

/// Emit a complete static ELF64 x86-64 binary from typed IR.
effect(mmap) fn emit_x86_64(m:int) -> int =
  let _0 = w28_tirc_st_s(m, 88, 120) + w28_tirc_st_s(m, 128, 0) in
  // Prologue: push rbp; mov rbp, rsp; sub rsp, 4096; lea r12, [rbp - 4096]
  let _1 = eb4(m, 85, 72, 137, 229) +
           eb3(m, 72, 129, 236) + ew32(m, 4096) +
           eb3(m, 76, 141, 165) + ew32(m, 0 - 4096) in
  let _2 = iterate(x86_emit_s, w28_tirc_st_g(m, 32), (_0 + _1) & 0, m) in let _3 = write_elf64_hdr(m, 62, w28_tirc_st_g(m, 88)) in
  (_2 + _3) & 0;

// === BACKEND 2: AArch64 Linux ELF64 (ARM64 FP f32 + NEON v128 SIMD) ===
// SSA slots v=0..255 at [sp, #8*v]; x19 = sp + 2048 (arena base)
/// Emit AArch64 load of a virtual slot into x0.
effect(mmap) fn a_ld_x0(m:int, v:int) -> int = ew32(m, 4181722080 | (v << 10)); // ldr x0, [sp, #8*v]
/// Emit AArch64 load of a virtual slot into x1.
effect(mmap) fn a_ld_x1(m:int, v:int) -> int = ew32(m, 4181722081 | (v << 10)); // ldr x1, [sp, #8*v]
/// Emit AArch64 load of a virtual slot into x2.
effect(mmap) fn a_ld_x2(m:int, v:int) -> int = ew32(m, 4181722082 | (v << 10)); // ldr x2, [sp, #8*v]
/// Emit AArch64 store of x0 into a virtual slot.
effect(mmap) fn a_st_x0(m:int, v:int) -> int = ew32(m, 4177527776 | (v << 10)); // str x0, [sp, #8*v]
/// Emit AArch64 scalar f32 load into s0.
effect(mmap) fn a_ld_s0(m:int, v:int) -> int = ew32(m, 3175089120 | ((v * 2) << 10)); // ldr s0, [sp, #8*v]
/// Emit AArch64 scalar f32 load into s1.
effect(mmap) fn a_ld_s1(m:int, v:int) -> int = ew32(m, 3175089121 | ((v * 2) << 10)); // ldr s1, [sp, #8*v]
/// Emit AArch64 scalar f32 store from s0.
effect(mmap) fn a_st_s0(m:int, v:int) -> int = ew32(m, 3170894816 | ((v * 2) << 10)); // str s0, [sp, #8*v]

/// Emit AArch64 64-bit immediate materialization into x0.
effect(mmap) fn a_mov64_x0(m:int, v:int) -> int =
  let _0 = ew32(m, 3531603968 | ((v & 65535) << 5)) in                   // movz x0, lo16
  let _1 = ew32(m, 4070572032 | (((v >> 16) & 65535) << 5)) in           // movk x0, lsl 16
  let _2 = ew32(m, 4072669184 | (((v >> 32) & 65535) << 5)) in           // movk x0, lsl 32
  let _3 = ew32(m, 4074766336 | (((v >> 48) & 65535) << 5)) in           // movk x0, lsl 48
  (_0 + _1 + _2 + _3) & 0;

/// Emit AArch64 code for slice_get_i64.
effect(mmap) fn a_slice_get(m:int, dst:int, a:int, b:int, imm:int) -> int =
  (a_ld_x0(m, b) + ew32(m, 3531603969 | ((imm & 65535) << 5)) +
   ew32(m, 3942711327) + ew32(m, 1409286275) +
   ew32(m, 3531606952) + ew32(m, 3531607136) + ew32(m, 3556769793) +
   ew32(m, 3548246016) + a_ld_x1(m, a) + ew32(m, 2332098560) +
   ew32(m, 2332033635) + ew32(m, 4181721184) + a_st_x0(m, dst)) & 0;

/// Emit AArch64 code for slice_set_i64.
effect(mmap) fn a_slice_set(m:int, a:int, b:int, c:int, imm:int) -> int =
  (a_ld_x0(m, b) + ew32(m, 3531603969 | ((imm & 65535) << 5)) +
   ew32(m, 3942711327) + ew32(m, 1409286275) +
   ew32(m, 3531606952) + ew32(m, 3531607136) + ew32(m, 3556769793) +
   ew32(m, 3548246016) + a_ld_x1(m, a) + ew32(m, 2332098560) +
   ew32(m, 2332033635) + a_ld_x1(m, c) + ew32(m, 4177526881)) & 0;

/// Emit AArch64 machine code for one IR instruction.
effect(mmap) fn a64_emit_s(st:int, i:int, m:int) -> int =
  (i >= w28_tirc_st_g(m, 32)) ? st : (
    let p = m + o_ir() + i * 32 in let op = w28_tirc_g32(p, 0) in
    let dst = w28_tirc_g32(p, 8) in let a = w28_tirc_g32(p, 12) in
    let b = w28_tirc_g32(p, 16) in let c = w28_tirc_g32(p, 20) in
    let imm = w28_tirc_g64(p, 24) in
    (op == op_nop()) ? st :
    (op == op_const_i64() || op == op_arena()) ? (let _0 = a_mov64_x0(m, imm) + a_st_x0(m, dst) in st + _0) :
    (op == op_add()) ? (let _0 = a_ld_x0(m, a) + a_ld_x1(m, b) + ew32(m, 2332098560) + a_st_x0(m, dst) in st + _0) : // add x0,x0,x1
    (op == op_sub()) ? (let _0 = a_ld_x0(m, a) + a_ld_x1(m, b) + ew32(m, 3405840384) + a_st_x0(m, dst) in st + _0) : // sub x0,x0,x1
    (op == op_mul()) ? (let _0 = a_ld_x0(m, a) + a_ld_x1(m, b) + ew32(m, 2600565760) + a_st_x0(m, dst) in st + _0) : // mul x0,x0,x1
    (op == op_and()) ? (let _0 = a_ld_x0(m, a) + a_ld_x1(m, b) + ew32(m, 2315321344) + a_st_x0(m, dst) in st + _0) : // and x0,x0,x1
    (op == op_or())  ? (let _0 = a_ld_x0(m, a) + a_ld_x1(m, b) + ew32(m, 2852192256) + a_st_x0(m, dst) in st + _0) : // orr x0,x0,x1
    (op == op_xor()) ? (let _0 = a_ld_x0(m, a) + a_ld_x1(m, b) + ew32(m, 3389063168) + a_st_x0(m, dst) in st + _0) : // eor x0,x0,x1
    (op == op_shl()) ? (let _0 = a_ld_x0(m, a) + a_ld_x1(m, b) + ew32(m, 2596347904) + a_st_x0(m, dst) in st + _0) : // lslv x0,x0,x1
    (op == op_shl_imm()) ? (let sh = imm & 63 in let immr = (64 - sh) & 63 in let imms = 63 - sh in let _0 = a_ld_x0(m, a) + ew32(m, 3544186880 | (immr << 16) | (imms << 10)) + a_st_x0(m, dst) in st + _0) : // lsl x0,x0,#imm
    (op == op_and_imm()) ? (let _0 = a_ld_x0(m, a) + ew32(m, 3544186880 | ((imm - 1) << 10)) + a_st_x0(m, dst) in st + _0) : // ubfm x0,x0,#0,#(k-1)
    (op == op_shr_imm()) ? (let sh = imm & 63 in let _0 = a_ld_x0(m, a) + ew32(m, 2470509568 | (sh << 16)) + a_st_x0(m, dst) in st + _0) : // asr x0,x0,#imm
    (op == op_sar()) ? (let _0 = a_ld_x0(m, a) + a_ld_x1(m, b) + ew32(m, 2596349952) + a_st_x0(m, dst) in st + _0) : // asrv x0,x0,x1
    (op == op_div()) ? (let _0 = a_ld_x0(m, a) + a_ld_x1(m, b) + ew32(m, 3036676225) + ew32(m, 3531606952) + ew32(m, 3531607104) + ew32(m, 3556769793) + ew32(m, 2596342786) + ew32(m, 2852258784) + a_st_x0(m, dst) in st + _0) : // sdiv
    (op == op_rem()) ? (let _0 = a_ld_x0(m, a) + a_ld_x1(m, b) + ew32(m, 3036676225) + ew32(m, 3531606952) + ew32(m, 3531607104) + ew32(m, 3556769793) + ew32(m, 2596342786) + ew32(m, 2600566848) + a_st_x0(m, dst) in st + _0) : // msub
    (op == op_mul_shr_u()) ? (let mg = imm & 4294967295 in let sh = (imm >> 32) & 63 in let _0 = a_mov64_x0(m, mg) + ew32(m, 2852127713) + a_ld_x0(m, a) + ew32(m, 2600565760) + ew32(m, 3544251392 | (sh << 16)) + a_st_x0(m, dst) in st + _0) : // mul+lsr
    (op == op_rem_magic()) ? (let mg = imm & 4294967295 in let sh = (imm >> 32) & 63 in let dv = (imm >> 38) & 65535 in let _0 = a_mov64_x0(m, mg) + ew32(m, 2852127713) + a_ld_x0(m, a) + ew32(m, 2852127714) + ew32(m, 2600565760) + ew32(m, 3544251392 | (sh << 16)) + ew32(m, 2852127715) + a_mov64_x0(m, dv) + ew32(m, 2600503392) + a_st_x0(m, dst) in st + _0) : // mul+lsr+msub
    (op >= op_eq() && op <= op_gt()) ? (
      // cond: eq=0, ne=1, lt=11, gt=12; cset inverts cond (cond^1)
      let ic = (op == op_eq()) ? 1 : (op == op_ne()) ? 0 : (op == op_lt()) ? 10 : 13 in
      let _0 = a_ld_x0(m, a) + a_ld_x1(m, b) + ew32(m, 3942711327) + // cmp x0, x1
               ew32(m, 2594113504 | (ic << 12)) + a_st_x0(m, dst) in st + _0
    ) :
    (op == op_select()) ? (
      // cmp x0, #0 (0xF100001F); csel x0, x1, x2, ne (0x9A821020)
      let _0 = a_ld_x0(m, a) + a_ld_x1(m, b) + a_ld_x2(m, c) +
               ew32(m, 4043309087) + ew32(m, 2592215072) + a_st_x0(m, dst) in st + _0
    ) :
    (op == op_f32_from_i64())  ? (let _0 = a_ld_x0(m, a) + ew32(m, 2653028352) + a_st_s0(m, dst) in st + _0) : // scvtf s0, x0
    (op == op_f32_to_i64())    ? (let _0 = a_ld_s0(m, a) + ew32(m, 2654470144) + a_st_x0(m, dst) in st + _0) : // fcvtzs x0, s0
    (op == op_f32_bits())      ? (let _0 = a_ld_s0(m, a) + ew32(m, 505806848) + a_st_x0(m, dst) in st + _0) :  // fmov w0, s0
    (op == op_f32_from_bits()) ? (let _0 = a_ld_x0(m, a) + ew32(m, 505872384) + a_st_s0(m, dst) in st + _0) :  // fmov s0, w0
    (op == op_f32_add()) ? (let _0 = a_ld_s0(m, a) + a_ld_s1(m, b) + ew32(m, 505489408) + a_st_s0(m, dst) in st + _0) : // fadd s0,s0,s1
    (op == op_f32_sub()) ? (let _0 = a_ld_s0(m, a) + a_ld_s1(m, b) + ew32(m, 505493504) + a_st_s0(m, dst) in st + _0) : // fsub s0,s0,s1
    (op == op_f32_mul()) ? (let _0 = a_ld_s0(m, a) + a_ld_s1(m, b) + ew32(m, 505481216) + a_st_s0(m, dst) in st + _0) : // fmul s0,s0,s1
    (op == op_f32_div()) ? (let _0 = a_ld_s0(m, a) + a_ld_s1(m, b) + ew32(m, 505485312) + a_st_s0(m, dst) in st + _0) : // fdiv s0,s0,s1
    (op == op_load_i64()) ? (
      // add x3, x19, x0 (0x8B000263); add x3, x3, #imm (0x91000063|(imm<<10)); ldr x0, [x3] (0xF9400060)
      let _0 = a_ld_x0(m, a) + ew32(m, 2332033635) + ew32(m, 2432696419 | ((imm & 4095) << 10)) +
               ew32(m, 4181721184) + a_st_x0(m, dst) in st + _0
    ) :
    (op == op_store_i64()) ? (
      let _0 = a_ld_x0(m, a) + a_ld_x1(m, b) + ew32(m, 2332033635) +
               ew32(m, 2432696419 | ((imm & 4095) << 10)) + ew32(m, 4177526881) in st + _0
    ) :
    (op == op_load_f32()) ? (
      let _0 = a_ld_x0(m, a) + ew32(m, 2332033635) + ew32(m, 2432696419 | ((imm & 4095) << 10)) +
               ew32(m, 3175088224) + a_st_s0(m, dst) in st + _0
    ) :
    (op == op_store_f32()) ? (
      let _0 = a_ld_x0(m, a) + a_ld_s0(m, b) + ew32(m, 2332033635) +
               ew32(m, 2432696419 | ((imm & 4095) << 10)) + ew32(m, 3170893920) in st + _0
    ) :
    (op == op_load_i32()) ? (
      let _0 = a_ld_x0(m, a) + ew32(m, 2332033635) + ew32(m, 2432696419 | ((imm & 4095) << 10)) +
               ew32(m, 3107979360) + a_st_x0(m, dst) in st + _0
    ) :
    (op == op_store_i32()) ? (
      let _0 = a_ld_x0(m, a) + a_ld_x1(m, b) + ew32(m, 2332033635) +
               ew32(m, 2432696419 | ((imm & 4095) << 10)) + ew32(m, 3103785057) in st + _0
    ) :
    (op == op_slice_get_i64()) ? (st + a_slice_get(m, dst, a, b, imm)) :
    (op == op_slice_set_i64()) ? (st + a_slice_set(m, a, b, c, imm)) :
    (op == op_v128_add_i32x4() || op == op_v128_add_f32x4()) ? (
      // add x3, x19, x0; add x4, x19, x1; add x5, x19, x2
      // ldr q0, [x3] (0x3DC00060); ldr q1, [x4] (0x3DC00081)
      // add v0.4s,v0.4s,v1.4s (0x4EA18400) or fadd v0.4s,v0.4s,v1.4s (0x4E21D400)
      // str q0, [x5] (0x3D8000A0)
      let _0 = a_ld_x0(m, a) + a_ld_x1(m, b) + a_ld_x2(m, c) +
               ew32(m, 2332033635) + ew32(m, 2332099172) + ew32(m, 2332164709) +
               ew32(m, 1035993184) + ew32(m, 1035993217) in
      let _1 = (op == op_v128_add_i32x4()) ? ew32(m, 1319207936) : ew32(m, 1310839808) in let _2 = ew32(m, 1031798944) in
      st + ((_0 + _1 + _2) & 0)
    ) :
    (op == op_ret()) ? (
      // str x0, [sp]; write(1, sp, 8); exit(0)
      let _0 = a_ld_x0(m, a) + a_st_x0(m, 0) +
               ew32(m, 3531606024) + // movz x8, #64 (write)
               ew32(m, 3531604000) + // movz x0, #1
               ew32(m, 2432697313) + // mov x1, sp (add x1, sp, #0)
               ew32(m, 3531604226) + // movz x2, #8
               ew32(m, 3556769793) + // svc #0
               ew32(m, 3531606952) + // movz x8, #93 (exit)
               ew32(m, 3531603968) + // movz x0, #0
               ew32(m, 3556769793) in // svc #0
      st + _0
    ) :
    (op == op_assign()) ? (
      let _0 = a_ld_x0(m, a) in let _1 = a_st_x0(m, dst) in
      st + ((_0 + _1) & 0)
    ) :
    (op == op_if()) ? (
      let _0 = a_ld_x0(m, a) in let ppos = w28_tirc_st_g(m, 88) in
      let _1 = ew32(m, 3019898880) in let sp = w28_tirc_st_g(m, 128) in
      let bbase = m + w28_tirc_o_st() + 8192 + sp * 32 in
      let _2 = w28_tirc_p64(bbase, 0, 1) + w28_tirc_p64(bbase, 8, ppos) + w28_tirc_st_s(m, 128, sp + 1) in
      st + ((_0 + _1 + _2) & 0)
    ) :
    (op == op_else()) ? (
      let jpos = w28_tirc_st_g(m, 88) in let _0 = ew32(m, 335544320) in
      let cur = w28_tirc_st_g(m, 88) in let sp = w28_tirc_st_g(m, 128) in
      let bbase = m + w28_tirc_o_st() + 8192 + (sp - 1) * 32 in let ppos = w28_tirc_g64(bbase, 8) in
      let imm19 = ((cur - ppos) >> 2) & 524287 in let _1 = w28_tirc_p32(m + w28_tirc_o_out(), ppos, 3019898880 | (imm19 << 5)) in
      let _2 = w28_tirc_p64(bbase, 0, 2) + w28_tirc_p64(bbase, 8, jpos) in
      st + ((_0 + _1 + _2) & 0)
    ) :
    (op == op_end_if()) ? (
      let cur = w28_tirc_st_g(m, 88) in let sp = w28_tirc_st_g(m, 128) in
      let bbase = m + w28_tirc_o_st() + 8192 + (sp - 1) * 32 in let kind = w28_tirc_g64(bbase, 0) in
      let ppos = w28_tirc_g64(bbase, 8) in let off = (cur - ppos) >> 2 in
      let ins = (kind == 1) ? (3019898880 | ((off & 524287) << 5)) : (335544320 | (off & 67108863)) in
      let _0 = w28_tirc_p32(m + w28_tirc_o_out(), ppos, ins) + w28_tirc_st_s(m, 128, sp - 1) in
      st + (_0 & 0)
    ) :
    (op == op_while_begin()) ? (
      let lstart = w28_tirc_st_g(m, 88) in let _0 = a_ld_x0(m, b) in
      let _1 = ew32(m, 2852127713) in let _2 = a_mov64_x0(m, imm) in
      let _3 = ew32(m, 3942645823) in let p1 = w28_tirc_st_g(m, 88) in
      let _4 = ew32(m, 1409286154) in let _5 = a_ld_x0(m, a) in
      let p2 = w28_tirc_st_g(m, 88) in let _6 = ew32(m, 3019898880) in
      let sp = w28_tirc_st_g(m, 128) in let bbase = m + w28_tirc_o_st() + 8192 + sp * 32 in
      let _7 = w28_tirc_p64(bbase, 0, 3) + w28_tirc_p64(bbase, 8, lstart) + w28_tirc_p64(bbase, 16, p1) + w28_tirc_p64(bbase, 24, p2) + w28_tirc_st_s(m, 128, sp + 1) in
      st + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0)
    ) :
    (op == op_while_end()) ? (
      let _0 = a_ld_x0(m, a) in let _1 = ew32(m, 2432697344) in
      let _2 = a_st_x0(m, a) in let sp = w28_tirc_st_g(m, 128) in
      let bbase = m + w28_tirc_o_st() + 8192 + (sp - 1) * 32 in let lstart = w28_tirc_g64(bbase, 8) in
      let p1 = w28_tirc_g64(bbase, 16) in let p2 = w28_tirc_g64(bbase, 24) in
      let jpos = w28_tirc_st_g(m, 88) in let boff = ((lstart - jpos) >> 2) & 67108863 in
      let _3 = ew32(m, 335544320 | boff) in let cur = w28_tirc_st_g(m, 88) in
      let off1 = ((cur - p1) >> 2) & 524287 in let off2 = ((cur - p2) >> 2) & 524287 in
      let _4 = w28_tirc_p32(m + w28_tirc_o_out(), p1, 1409286154 | (off1 << 5)) in
      let _5 = w28_tirc_p32(m + w28_tirc_o_out(), p2, 3019898880 | (off2 << 5)) in let _6 = w28_tirc_st_s(m, 128, sp - 1) in
      st + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0)
    ) : st
  );

/// Emit a complete static ELF64 AArch64 binary from typed IR.
effect(mmap) fn emit_aarch64(m:int) -> int =
  let _0 = w28_tirc_st_s(m, 88, 120) + w28_tirc_st_s(m, 128, 0) in
  // Prologue: sub sp, sp, #4096 (0xD14007FF); add x19, sp, #2048 (0x912003F3)
  let _1 = ew32(m, 3510634495) + ew32(m, 2434794483) in let _2 = iterate(a64_emit_s, w28_tirc_st_g(m, 32), (_0 + _1) & 0, m) in
  let _3 = write_elf64_hdr(m, 183, w28_tirc_st_g(m, 88)) in
  (_2 + _3) & 0;

// === BACKEND 3: WASM32 MVP + SIMD 128 ===
// Locals: 0..n_slots-1 = i64; n_slots..2*n_slots-1 = f32
/// Emit one continuation byte of an unsigned LEB128 integer.
effect(mmap) fn uleb_s(v:int, _i:int, m:int) -> int =
  (v < 0) ? v : (
    let b = v & 127 in let nv = v >> 7 in
    let _0 = eb(m, (nv != 0) ? (b | 128) : b) in
    (nv == 0) ? ((0 - 1) + _0) : (nv + _0)
  );

/// Encode an unsigned integer as LEB128 into the output buffer.
effect(mmap) fn e_uleb(m:int, v:int) -> int = (v == 0) ? eb(m, 0) : (iterate(uleb_s, 10, v, m) & 0);

/// Emit one continuation byte of a signed LEB128 integer.
effect(mmap) fn sleb_s(v:int, _i:int, m:int) -> int =
  (w28_tirc_st_g(m, 120) != 0) ? v : (
    let b = v & 127 in let nv = (v < 0) ? ((v >> 7) | (0 - 144115188075855872)) : (v >> 7) in
    let done = ((nv == 0 && (b & 64) == 0) || (nv == (0 - 1) && (b & 64) != 0)) ? 1 : 0 in let _0 = eb(m, (done != 0) ? b : (b | 128)) in
    let _1 = (done != 0) ? w28_tirc_st_s(m, 120, 1) : 0 in
    nv + ((_0 + _1) & 0)
  );

/// Encode a signed integer as LEB128 into the output buffer.
effect(mmap) fn e_sleb(m:int, v:int) -> int =
  let _0 = w28_tirc_st_s(m, 120, 0) in
  iterate(sleb_s, 12, v + _0, m) & 0;

/// Emit Wasm32 local.get for a virtual slot.
effect(mmap) fn w28_tirc_w_get(m:int, idx:int) -> int = (eb(m, 32) + e_uleb(m, idx)) & 0;
/// Emit Wasm32 local.set for a virtual slot.
effect(mmap) fn w28_tirc_w_set(m:int, idx:int) -> int = (eb(m, 33) + e_uleb(m, idx)) & 0;

/// Emit Wasm32 code for slice_get_i64.
effect(mmap) fn w_slice_get(m:int, dst:int, a:int, b:int, imm:int) -> int =
  (w28_tirc_w_get(m, b) + eb(m, 66) + e_sleb(m, imm) + eb5(m, 90, 4, 64, 0, 11) +
   w28_tirc_w_get(m, a) + w28_tirc_w_get(m, b) + eb5(m, 66, 3, 134, 124, 167) +
   eb3(m, 41, 0, 0) + w28_tirc_w_set(m, dst)) & 0;

/// Emit Wasm32 code for slice_set_i64.
effect(mmap) fn w_slice_set(m:int, a:int, b:int, c:int, imm:int) -> int =
  (w28_tirc_w_get(m, b) + eb(m, 66) + e_sleb(m, imm) + eb5(m, 90, 4, 64, 0, 11) +
   w28_tirc_w_get(m, a) + w28_tirc_w_get(m, b) + eb5(m, 66, 3, 134, 124, 167) +
   w28_tirc_w_get(m, c) + eb3(m, 55, 0, 0)) & 0;

/// Emit Wasm32 bytecode for one IR instruction.
effect(mmap) fn wasm_emit_s(st:int, i:int, m:int) -> int =
  (i >= w28_tirc_st_g(m, 32)) ? st : (
    let p = m + o_ir() + i * 32 in let op = w28_tirc_g32(p, 0) in
    let ty = w28_tirc_g32(p, 4) in let dst = w28_tirc_g32(p, 8) in
    let a = w28_tirc_g32(p, 12) in let b = w28_tirc_g32(p, 16) in
    let c = w28_tirc_g32(p, 20) in let imm = w28_tirc_g64(p, 24) in
    let ns = w28_tirc_st_g(m, 40) in
    (op == op_nop()) ? st :
    (op == op_const_i64() || op == op_arena()) ? (let _0 = eb(m, 66) + e_sleb(m, imm) + w28_tirc_w_set(m, dst) in st + _0) :
    (op >= op_add() && op <= op_sar()) ? (
      let wb = (op == op_add()) ? 124 : (op == op_sub()) ? 125 : (op == op_mul()) ? 126 :
               (op == op_and()) ? 131 : (op == op_or()) ? 132 : (op == op_xor()) ? 133 :
               (op == op_shl()) ? 134 : 135 in
      let _0 = w28_tirc_w_get(m, a) + w28_tirc_w_get(m, b) + eb(m, wb) + w28_tirc_w_set(m, dst) in st + _0
    ) :
    (op == op_shl_imm()) ? (let _0 = w28_tirc_w_get(m, a) + eb(m, 66) + eb(m, imm & 63) + eb(m, 134) + w28_tirc_w_set(m, dst) in st + _0) :
    (op == op_and_imm()) ? (let _0 = w28_tirc_w_get(m, a) + eb(m, 66) + e_sleb(m, (1 << imm) - 1) + eb(m, 131) + w28_tirc_w_set(m, dst) in st + _0) :
    (op == op_shr_imm()) ? (let _0 = w28_tirc_w_get(m, a) + eb(m, 66) + eb(m, imm & 63) + eb(m, 135) + w28_tirc_w_set(m, dst) in st + _0) :
    (op == op_div()) ? (let _0 = w28_tirc_w_get(m, a) + w28_tirc_w_get(m, b) + eb(m, 127) + w28_tirc_w_set(m, dst) in st + _0) :
    (op == op_rem()) ? (let _0 = w28_tirc_w_get(m, a) + w28_tirc_w_get(m, b) + eb(m, 129) + w28_tirc_w_set(m, dst) in st + _0) :
    (op == op_mul_shr_u()) ? (let mg = imm & 4294967295 in let sh = (imm >> 32) & 63 in let _0 = w28_tirc_w_get(m, a) + eb(m, 66) + e_sleb(m, mg) + eb(m, 126) + eb(m, 66) + e_sleb(m, sh) + eb(m, 136) + w28_tirc_w_set(m, dst) in st + _0) :
    (op == op_rem_magic()) ? (let mg = imm & 4294967295 in let sh = (imm >> 32) & 63 in let dv = (imm >> 38) & 65535 in let _0 = w28_tirc_w_get(m, a) + w28_tirc_w_get(m, a) + eb(m, 66) + e_sleb(m, mg) + eb(m, 126) + eb(m, 66) + e_sleb(m, sh) + eb(m, 136) + eb(m, 66) + e_sleb(m, dv) + eb(m, 126) + eb(m, 125) + w28_tirc_w_set(m, dst) in st + _0) :
    (op >= op_eq() && op <= op_gt()) ? (
      let wb = (op == op_eq()) ? 81 : (op == op_ne()) ? 82 : (op == op_lt()) ? 83 : 85 in
      let _0 = w28_tirc_w_get(m, a) + w28_tirc_w_get(m, b) + eb2(m, wb, 173) + w28_tirc_w_set(m, dst) in st + _0
    ) :
    (op == op_select()) ? (
      let base = (ty == ty_f32()) ? ns : 0 in
      // push b, push c, push (a != 0 : i32), select (0x1B), set dst
      let _0 = w28_tirc_w_get(m, base + b) + w28_tirc_w_get(m, base + c) + w28_tirc_w_get(m, a) +
               eb4(m, 66, 0, 82, 27) + w28_tirc_w_set(m, base + dst) in st + _0
    ) :
    (op == op_f32_from_i64())  ? (let _0 = w28_tirc_w_get(m, a) + eb(m, 180) + w28_tirc_w_set(m, ns + dst) in st + _0) :
    (op == op_f32_to_i64())    ? (let _0 = w28_tirc_w_get(m, ns + a) + eb(m, 174) + w28_tirc_w_set(m, dst) in st + _0) :
    (op == op_f32_bits())      ? (let _0 = w28_tirc_w_get(m, ns + a) + eb2(m, 188, 173) + w28_tirc_w_set(m, dst) in st + _0) :
    (op == op_f32_from_bits()) ? (let _0 = w28_tirc_w_get(m, a) + eb2(m, 167, 190) + w28_tirc_w_set(m, ns + dst) in st + _0) :
    (op >= op_f32_add() && op <= op_f32_div()) ? (
      let wb = (op == op_f32_add()) ? 146 : (op == op_f32_sub()) ? 147 : (op == op_f32_mul()) ? 148 : 149 in
      let _0 = w28_tirc_w_get(m, ns + a) + w28_tirc_w_get(m, ns + b) + eb(m, wb) + w28_tirc_w_set(m, ns + dst) in st + _0
    ) :
    (op == op_load_i64()) ? (let _0 = w28_tirc_w_get(m, a) + eb3(m, 167, 41, 0) + e_uleb(m, imm) + w28_tirc_w_set(m, dst) in st + _0) :
    (op == op_store_i64()) ? (let _0 = w28_tirc_w_get(m, a) + eb(m, 167) + w28_tirc_w_get(m, b) + eb2(m, 55, 0) + e_uleb(m, imm) in st + _0) :
    (op == op_load_f32()) ? (let _0 = w28_tirc_w_get(m, a) + eb3(m, 167, 42, 0) + e_uleb(m, imm) + w28_tirc_w_set(m, ns + dst) in st + _0) :
    (op == op_store_f32()) ? (let _0 = w28_tirc_w_get(m, a) + eb(m, 167) + w28_tirc_w_get(m, ns + b) + eb2(m, 56, 0) + e_uleb(m, imm) in st + _0) :
    (op == op_load_i32()) ? (let _0 = w28_tirc_w_get(m, a) + eb3(m, 167, 40, 0) + e_uleb(m, imm) + eb(m, 173) + w28_tirc_w_set(m, dst) in st + _0) :
    (op == op_store_i32()) ? (let _0 = w28_tirc_w_get(m, a) + eb(m, 167) + w28_tirc_w_get(m, b) + eb3(m, 167, 54, 0) + e_uleb(m, imm) in st + _0) :
    (op == op_slice_get_i64()) ? (st + w_slice_get(m, dst, a, b, imm)) :
    (op == op_slice_set_i64()) ? (st + w_slice_set(m, a, b, c, imm)) :
    (op == op_v128_add_i32x4() || op == op_v128_add_f32x4()) ? (
      let vop = (op == op_v128_add_i32x4()) ? 174 : 228 in
      let _0 = w28_tirc_w_get(m, c) + eb(m, 167) +
               w28_tirc_w_get(m, a) + eb5(m, 167, 253, 0, 0, 0) +
               w28_tirc_w_get(m, b) + eb5(m, 167, 253, 0, 0, 0) +
               eb3(m, 253, vop, 1) +
               eb4(m, 253, 11, 0, 0) in st + _0
    ) :
    (op == op_ret()) ? (let _0 = w28_tirc_w_get(m, a) in let _1 = eb(m, 15) in st + ((_0 + _1) & 0)) :
    (op == op_assign()) ? (let _0 = w28_tirc_w_get(m, a) in let _1 = w28_tirc_w_set(m, dst) in st + ((_0 + _1) & 0)) :
    (op == op_if()) ? (let _0 = w28_tirc_w_get(m, a) in let _1 = eb4(m, 66, 0, 82, 4) in let _2 = eb(m, 64) in st + ((_0 + _1 + _2) & 0)) :
    (op == op_else()) ? (let _0 = eb(m, 5) in st + _0) :
    (op == op_end_if()) ? (let _0 = eb(m, 11) in st + _0) :
    (op == op_while_begin()) ? (
      let _0 = eb4(m, 2, 64, 3, 64) in let _1 = w28_tirc_w_get(m, b) in
      let _2 = eb(m, 66) in let _3 = e_sleb(m, imm) in
      let _4 = eb3(m, 89, 13, 1) in let _5 = w28_tirc_w_get(m, a) in
      let _6 = eb3(m, 80, 13, 1) in
      st + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0)
    ) :
    (op == op_while_end()) ? (
      let _0 = w28_tirc_w_get(m, a) in let _1 = eb3(m, 66, 1, 124) in
      let _2 = w28_tirc_w_set(m, a) in let _3 = eb4(m, 12, 0, 11, 11) in
      st + ((_0 + _1 + _2 + _3) & 0)
    ) : st
  );

/// Emit a complete WebAssembly MVP module from typed IR.
effect(mmap) fn emit_wasm32(m:int) -> int =
  // First emit function body into temporary region at out_buf + 262144
  let _0 = w28_tirc_st_s(m, 88, 262144) in let ns = w28_tirc_st_g(m, 40) in
  let n_loc = (ns > 0) ? ns : 1 in
  // Locals header: 2 groups: (n_loc, i64=0x7E), (n_loc, f32=0x7D)
  let _1 = eb(m, 2) + e_uleb(m, n_loc) + eb(m, 126) + e_uleb(m, n_loc) + eb(m, 125) in
  let _2 = iterate(wasm_emit_s, w28_tirc_st_g(m, 32), (_0 + _1) & 0, m) in
  let _3 = eb(m, 0) + eb(m, 11) in // unreachable; end (handles all-branch-returning if/else)
  let body_len = w28_tirc_st_g(m, 88) - 262144 in
  // Now emit full WASM32 module at out_buf + 0
  let _4 = w28_tirc_st_s(m, 88, 0) in
  // Magic + version
  let _5 = eb4(m, 0, 97, 115, 109) + eb4(m, 1, 0, 0, 0) in
  // Type section (id=1): 1 func () -> i64
  let _6 = ((eb4(m, 1, 5, 1, 96) + eb2(m, 0, 1)) & 0) + eb(m, 126) in
  // Function section (id=3): 1 func of type 0
  let _7 = eb4(m, 3, 2, 1, 0) in
  // Memory section (id=5): 1 memory min=1 page
  let _8 = eb5(m, 5, 3, 1, 0, 1) in
  // Export section (id=7): "main"->func 0, "memory"->mem 0
  let _9 = eb5(m, 7, 17, 2, 4, 109) + eb5(m, 97, 105, 110, 0, 0) +
           eb5(m, 6, 109, 101, 109, 111) + eb4(m, 114, 121, 2, 0) in
  // Code section (id=10): 1 body
  // Compute uleb size of body_len
  let bl_sz = (body_len < 128) ? 1 : (body_len < 16384) ? 2 : 3 in let sec_sz = 1 + bl_sz + body_len in
  let _a = eb(m, 10) + e_uleb(m, sec_sz) + eb(m, 1) + e_uleb(m, body_len) in let cur = w28_tirc_st_g(m, 88) in
  let _b = w28_tirc_copy_mem(m, m + w28_tirc_o_out() + cur, m + w28_tirc_o_out() + 262144, body_len) in
  let _c = w28_tirc_st_s(m, 88, cur + body_len) in
  (_2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c) & 0;

// === Compile pipeline entry ===
/// Parse, optionally optimize, and emit target output from a source buffer.
effect(mmap) fn compile_buf_opt(m:int, slen:int, target:int, do_opt:int) -> int =
  let _0 = w28_tirc_zero_mem(m + w28_tirc_o_st(), 256) in let _1 = w28_tirc_st_s(m, 0, slen) in
  let _root = w28_tirc_st_s(m, 312, 0) in
  let _d = w28_tirc_st_s(m, 280, 0) + w28_tirc_st_s(m, 288, 0) + w28_tirc_st_s(m, 296, 0) + w28_tirc_st_s(m, 320, 0) in
  let _td = w28_tirc_st_s(m, 328, 0) + w28_tirc_st_s(m, 336, 0) + w28_tirc_st_s(m, 344, 0) + w28_tirc_st_s(m, 352, 0) + w28_tirc_st_s(m, 360, 0) in
  let _2 = iterate(w28_tirc_parse_top_s, 128, (_0 + _1 + _root + _d + _td) & 0, m) in let err = w28_tirc_st_g(m, 48) in
  (err != 0) ? err :
  let end = w28_tirc_peek_c(m) in
  // Shared backend/optimizer slot contract: 256 eight-byte local lanes.
  // Independent copies may increase slot count; never emit outside this bound.
  (end != 0 || w28_tirc_st_g(m, 56) != slen || w28_tirc_st_g(m, 144) != 0 ||
   w28_tirc_st_g(m, 312) != 1 || w28_tirc_st_g(m, 64) == 0 ||
   w28_tirc_st_g(m, 40) > 256) ? 23 : (
    let _3 = (do_opt != 0) ? run_optimize(m) : 0 in
    (target == 0) ? 0 :
    (target == 1) ? emit_x86_64(m + _3) :
    (target == 2) ? emit_aarch64(m + _3) :
    (target == 3) ? emit_wasm32(m + _3) : 2
  );

/// Parse, optimize, and emit target output from a source buffer.
effect(mmap) fn compile_buf(m:int, slen:int, target:int) -> int = compile_buf_opt(m, slen, target, 1);

// === CLI helpers ===
/// Compare a NUL-terminated C string against a literal byte sequence.
effect(mmap) fn streq_c(p:int, q:int, n:int) -> int = (n <= 0) ? 1 : (w28_tirc_ub(p, n - 1) == w28_tirc_ub(q, n - 1) ? streq_c(p, q, n - 1) : 0);


/// Check whether a CLI argument equals --check.
effect(mmap) fn w28_tirc_is_flag_check(p:int) -> int =
  (buf_u64(p, 0) == 30227109702217005) ? 1 : 0;

/// Check whether a CLI argument equals --no-opt (exact NUL-terminated match).
effect(mmap) fn is_flag_no_opt(p:int) -> int =
  (buf_u64(p, 0) == 8390328346724937005 && buf_u64(p, 1) == 32774720104394285) ? 1 : 0;

/// Check whether a CLI argument equals --target.
effect(mmap) fn is_flag_target(p:int) -> int =
  (buf_u64(p, 0) == 8387223622006353197 && buf_u64(p, 1) == 32762592273462317) ? 1 : 0;

/// Parse a target architecture string into a target ID.
effect(mmap) fn parse_target_arg(p:int) -> int =
  (w28_tirc_ub(p, 0) == 120 && w28_tirc_ub(p, 1) == 56 && w28_tirc_ub(p, 2) == 54 && w28_tirc_ub(p, 3) == 95 && w28_tirc_ub(p, 4) == 54 && w28_tirc_ub(p, 5) == 52 && w28_tirc_ub(p, 6) == 0) ? 1 :
  (buf_u64(p, 0) == 14696520761893217) ? 2 :
  (w28_tirc_ub(p, 0) == 119 && w28_tirc_ub(p, 1) == 97 && w28_tirc_ub(p, 2) == 115 && w28_tirc_ub(p, 3) == 109 && w28_tirc_ub(p, 4) == 51 && w28_tirc_ub(p, 5) == 50 && w28_tirc_ub(p, 6) == 0) ? 3 : 0;

/// Read an entire input source file into arena memory.
/// Write the compiled output buffer to a file path.
effect(openat, write, close, mmap) fn w28_tirc_write_file(m:int, path_p:int, len:int, mode:int) -> int =
  let fd = sys_openat(0 - 100, path_p, 131649, mode) in
  (fd < 0) ? (0 - 1) : (
    let w = sys_write(fd, m + w28_tirc_o_out(), len) in let _c = sys_close(fd) in
    (w != len) ? (0 - 1) : (0 + (_c & 0))
  );

/// Write a concise status line on successful compilation.
effect(write, mmap) fn w28_tirc_emit_ok(m:int) -> int =
  let p = m + w28_tirc_o_st() + 8192 in
  // "GS_TYPED_IR_OK\n" (15 bytes)
  let _0 = w28_tirc_sb(p, 0, 71) + w28_tirc_sb(p, 1, 83) + w28_tirc_sb(p, 2, 95) + w28_tirc_sb(p, 3, 84) +
           w28_tirc_sb(p, 4, 89) + w28_tirc_sb(p, 5, 80) + w28_tirc_sb(p, 6, 69) + w28_tirc_sb(p, 7, 68) +
           w28_tirc_sb(p, 8, 95) + w28_tirc_sb(p, 9, 73) + w28_tirc_sb(p, 10, 82) + w28_tirc_sb(p, 11, 95) +
           w28_tirc_sb(p, 12, 79) + w28_tirc_sb(p, 13, 75) + w28_tirc_sb(p, 14, 10) in
  let _w = sys_write(1, p + (_0 & 0), 15) in
  (_w == 15) ? 0 : 10;

/// Populate arena memory with the built-in compiler selftest source.
effect(mmap) fn fill_selftest_src(m:int) -> int =
  // "fn main()->i64{let a:i64=20+22;return a;}" (41 bytes)
  let _0 = (buf_set_u64(m, 0, 2913381876118875750) & 0) in
  let _1 = (buf_set_u64(m, 8, 7816898986530188585) & 0) in
  let _2 = (buf_set_u64(m, 16, 3762310238173164645) & 0) in
  let _3 = (buf_set_u64(m, 24, 8231227935004045885) & 0) in
  let _4 = (buf_set_u64(m, 32, 4278736779717473381) & 0) + w28_tirc_sb(m, 40, 125) in
  41 + ((_0 + _1 + _2 + _3 + _4) & 0);

/// Encode a tagged enum variant (tag, payload) into a 16-byte slot with fail-closed variant bound check.
effect(mmap) fn w28_tirc_enum_pack(slot:int, tag:int, n_variants:int, payload:int) -> int =
  (n_variants <= 0 || tag < 0 || tag >= n_variants) ? (0 - 1) :
  let _t = w28_tirc_p64(slot, 0, tag) in
  let _v = w28_tirc_p64(slot + (_t & 0), 8, payload) in 0;
/// Read the discriminant tag from an encoded 16-byte enum slot.
effect(mmap) fn w28_tirc_enum_tag(slot:int) -> int = w28_tirc_g64(slot, 0);
/// Read the 64-bit payload from an encoded 16-byte enum slot.
effect(mmap) fn w28_tirc_enum_payload(slot:int) -> int = w28_tirc_g64(slot, 8);
/// Match an encoded enum slot against 3 variants (0->10, 1->20, 2->payload) failing closed on invalid tag.
effect(mmap) fn w28_tirc_enum_match3(slot:int, n_variants:int) -> int =
  let t = w28_tirc_enum_tag(slot) in
  (n_variants <= 0 || t < 0 || t >= n_variants) ? (0 - 1) :
  (t == 0) ? 10 : (t == 1) ? 20 : (t == 2) ? w28_tirc_enum_payload(slot) : (0 - 1);
/// Permanent regression guard for tagged enum pack/tag/payload/match and fail-closed out-of-range rejection.
effect(mmap) fn w28_tirc_enum_selftest(m:int) -> int =
  let slot = m + w28_tirc_o_st() + 8192 + 128 in
  (w28_tirc_enum_pack(slot, 2, 3, 42) != 0) ? 61 :
  (w28_tirc_enum_tag(slot) != 2 || w28_tirc_enum_payload(slot) != 42) ? 62 :
  (w28_tirc_enum_match3(slot, 3) != 42) ? 63 :
  (w28_tirc_enum_pack(slot, 3, 3, 99) != (0 - 1) || w28_tirc_enum_pack(slot, (0 - 1), 3, 99) != (0 - 1)) ? 64 :
  (w28_tirc_enum_pack(slot, 0, 3, 0) != 0 || w28_tirc_enum_match3(slot, 3) != 10) ? 65 : 0;

/// Accumulate 1-based line and byte column up to a source token offset.
effect(mmap) fn diag_line_col_s(acc:int, i:int, m:int) -> int =
  w28_tirc_ub(m, i) == 10 ? ((((acc >> 32) + 1) << 32) | 1) : (acc + 1);

/// Emit a recorded scalar mismatch context and lexical token on final rc21 only.
effect(mmap, write) fn tir_diag_scalar_type_rc(m:int, rc:int, path:int) -> int =
  let role = w28_tirc_st_g(m, 328) in let pos = w28_tirc_st_g(m, 336) in let len = w28_tirc_st_g(m, 344) in
  let want = w28_tirc_st_g(m, 352) in let got = w28_tirc_st_g(m, 360) in
  (rc != 21 || role < 1 || role > 4 || len <= 0 || len > 128 || pos < 0 || pos + len > w28_tirc_st_g(m, 0) ||
   want == got || want < ty_i64() || want > ty_f32() || got < ty_i64() || got > ty_f32()) ? rc : (
    let lc = iterate(diag_line_col_s, pos, (1 << 32) | 1, m) in
    let _a = sys_write(2, "GS_TYPED_IR=FAIL code=E_TYPE_MISMATCH file=", 43) + sys_write(2, path, bslice_cstr_len(path, 4096)) in
    let _b = sys_write(tir_stderr_fd(), " line=", 6) + sys_write_i64(2, lc >> 32) + sys_write(tir_stderr_fd(), " column=", 8) + sys_write_i64(2, lc & 4294967295) in
    let _c = sys_write(tir_stderr_fd(), " context=", 9) +
      ((role == 1) ? sys_write(tir_stderr_fd(), "let_initializer", 15) : (role == 2) ? sys_write(tir_stderr_fd(), "return_value", 12) :
       (role == 3) ? sys_write(tir_stderr_fd(), "assign_value", 12) : sys_write(tir_stderr_fd(), "assign_destination", 18)) in
    let _d = sys_write(tir_stderr_fd(), " expected=", 10) + ((want == ty_i64()) ? sys_write(tir_stderr_fd(), "i64", 3) : sys_write(tir_stderr_fd(), "f32", 3)) +
             sys_write(tir_stderr_fd(), " actual=", 8) + ((got == ty_i64()) ? sys_write(tir_stderr_fd(), "i64", 3) : sys_write(tir_stderr_fd(), "f32", 3)) in
    let _e = sys_write(tir_stderr_fd(), " token_bytes=", 13) + sys_write_i64(2, len) + sys_write(tir_stderr_fd(), " token=", 7) + sys_write(2, m + pos, len) + sys_write(2, "\n", 1) in
    rc + ((_a + _b + _c + _d + _e) & 0)
  );

/// Emit a plain stderr source location for a recorded identifier, preserving legacy rc22 and attributed rc23.
effect(mmap, write) fn tir_diag_rc(m:int, rc:int, path:int) -> int =
  (rc == 21) ? tir_diag_scalar_type_rc(m, rc, path) :
  let pos = w28_tirc_st_g(m, 280) in
  let len = w28_tirc_st_g(m, 288) in let kind = w28_tirc_st_g(m, 320) in
  let unk_call = (rc == 23 && kind == 3) ? 1 : 0 in
  let lhs = (rc == 23 && kind == 0 && w28_tirc_st_g(m, 296) != 0) ? 1 : 0 in
  ((rc != 22 && lhs == 0 && unk_call == 0) || len <= 0 || pos < 0 || pos + len > w28_tirc_st_g(m, 0)) ? rc : (
    let lc = iterate(diag_line_col_s, pos, (1 << 32) | 1, m) in
    let _a = (unk_call != 0) ? sys_write(2, "GS_TYPED_IR=FAIL code=E_UNKNOWN_INTRINSIC_CALL legacy_rc=23 file=", 65) :
      (lhs != 0) ? sys_write(2, "GS_TYPED_IR=FAIL code=E_UNDEFINED_EXPRESSION_LHS legacy_rc=23 file=", 67) :
      (kind == 1) ? sys_write(2, "GS_TYPED_IR=FAIL code=E_UNDEFINED_STRUCT file=", 46) :
      (kind == 2) ? sys_write(2, "GS_TYPED_IR=FAIL code=E_UNDEFINED_FIELD file=", 45) :
      sys_write(2, "GS_TYPED_IR=FAIL code=E_UNDEFINED_SYMBOL file=", 46) in
    let _b = sys_write(2, path, bslice_cstr_len(path, 4096)) in
    let _c = sys_write(tir_stderr_fd(), " line=", 6) + sys_write_i64(2, lc >> 32) in
    let _d = sys_write(tir_stderr_fd(), " column=", 8) + sys_write_i64(2, lc & 4294967295) in
    let _e = sys_write(tir_stderr_fd(), " symbol=", 8) + sys_write(2, m + pos, len) in
    let _n = sys_write(2, "\n", 1) in
    rc + ((_a + _b + _c + _d + _e + _n) & 0)
  );

/// CLI entry point for gs_typed_ir_compiler; exact documented arity before input or output.
effect(openat, read, write, close, mmap, exit_group) fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in let m = sys_mmap_rw(2097152) in
  (m <= 0) ? sys_exit(10) :
  (argc < 2) ? sys_exit(2) :
  let a1 = cli_argv_ptr(1) in
  (bslice_is_selftest(a1) != 0 && argc == 2) ? (
    let slen = fill_selftest_src(m) in let rc1 = compile_buf(m, slen, 1) in
    let rc2 = (rc1 == 0) ? compile_buf(m, slen, 2) : rc1 in let rc3 = (rc2 == 0) ? compile_buf(m, slen, 3) : rc2 in
    let rc4 = (rc3 == 0) ? w28_tirc_enum_selftest(m) : rc3 in
    sys_exit((rc4 == 0) ? w28_tirc_emit_ok(m) : rc4)
  ) :
  (w28_tirc_is_flag_check(a1) != 0 && argc == 3) ? (
    let n = bslice_read_file_262k(m, cli_argv_ptr(2)) in
    (n <= 0) ? sys_exit(10) : (
      let rc = compile_buf(m, n, 0) in
      sys_exit((rc == 0) ? w28_tirc_emit_ok(m) : tir_diag_rc(m, rc, cli_argv_ptr(2)))
    )
  ) :
  (is_flag_no_opt(a1) != 0 && argc == 6 && is_flag_target(cli_argv_ptr(2)) != 0) ? (
    let tgt = parse_target_arg(cli_argv_ptr(3)) in
    (tgt == 0) ? sys_exit(2) : (
      let n = bslice_read_file_262k(m, cli_argv_ptr(4)) in
      (n <= 0) ? sys_exit(10) : (
        let rc = compile_buf_opt(m, n, tgt, 0) in
        (rc != 0) ? sys_exit(tir_diag_rc(m, rc, cli_argv_ptr(4))) : (
          let mode = (tgt == 3) ? 420 : 493 in let wr = w28_tirc_write_file(m, cli_argv_ptr(5), w28_tirc_st_g(m, 88), mode) in
          sys_exit((wr == 0) ? w28_tirc_emit_ok(m) : 10)
        )
      )
    )
  ) :
  (is_flag_target(a1) != 0 && argc == 5) ? (
    let tgt = parse_target_arg(cli_argv_ptr(2)) in
    (tgt == 0) ? sys_exit(2) : (
      let n = bslice_read_file_262k(m, cli_argv_ptr(3)) in
      (n <= 0) ? sys_exit(10) : (
        let rc = compile_buf(m, n, tgt) in
        (rc != 0) ? sys_exit(tir_diag_rc(m, rc, cli_argv_ptr(3))) : (
          let mode = (tgt == 3) ? 420 : 493 in let wr = w28_tirc_write_file(m, cli_argv_ptr(4), w28_tirc_st_g(m, 88), mode) in
          sys_exit((wr == 0) ? w28_tirc_emit_ok(m) : 10)
        )
      )
    )
  ) : sys_exit(2);
