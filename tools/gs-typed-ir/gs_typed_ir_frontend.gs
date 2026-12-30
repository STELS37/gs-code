// Module: tools/gs-typed-ir/gs_typed_ir_frontend.gs
// Role: Canonical shared Typed IR (TIR) parser, type validator, and scalar semantics (2 MiB arena).
// Returns: Non-negative counts/status on valid TIR parse & type check; negative/non-zero error code on fault.
// Effects: Operates strictly inside the caller-supplied 2 MiB arena; no optimization passes or backend emit.
// Safety: Fixed-capacity structs[64]/fields[512]/syms[256]/ir[4096]/live[4096]/opt_c[256] bounds checks.
// Invariants: Zero libc, zero hidden global mutable state, fn params <= 6, iterate() nargs <= 6.
import "std/slice.gs"
// Canonical shared TIR parser, type validation and scalar semantics. No optimization passes or backend emission.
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
//   st+280 : undefined local symbol byte offset (diagnostic-only)
//   st+288 : symbol byte length; zero means no recorded symbol diagnostic
//   st+296 : first local operand in a lexically bounded binary expression (diagnostic-only)
//   st+304 : proof-only parser mode (extended symbols in idle output arena)
//   st+312 : number of complete root function bodies observed by both parser modes

/// Return arena offset for the struct descriptor table.
fn o_structs() -> int = 262144;
/// Return arena offset for the struct field descriptor table.
fn o_fields() -> int = 266240;
/// Return arena offset for the symbol table.
fn o_syms() -> int = 282624;
/// Return arena offset for the emitted typed IR instruction buffer.
fn o_ir() -> int = 294912;
/// Return arena offset for the liveness bitset/array.
fn o_live() -> int = 425984;
/// Return arena offset for optimization constant-value tracking.
fn o_optc() -> int = 458752;
/// Return arena offset for copy-propagation tracking.
fn o_optcp() -> int = 475136;
/// Return arena offset for IR definition counts.
fn o_defc() -> int = 479232;
/// Return arena offset for common subexpression tracking.
fn o_optcse() -> int = 480256;
/// Return arena offset for the structured if/else control stack.
fn o_ifstk() -> int = 488448;
/// Return arena offset for the last-definition map.
fn o_lastdef() -> int = 490496;
/// Return arena offset for the compiled binary output buffer.
fn w28_tirc_o_out() -> int = 524288;
/// Return arena offset for the compiler state structure.
fn w28_tirc_o_st() -> int = 1048576;

/// Evaluate the TIR signed i64 arithmetic right shift with a masked count.
/// Native GS right shift is logical; explicitly restore the sign bits.
fn tir_i64_sar(v:int, count:int) -> int =
  let sh = count & 63 in
  sh == 0 ? v :
  v >= 0 ? (v >> sh) :
  ((v >> sh) | ((0 - 1) << (64 - sh)));

// Types
/// Return the void type identifier.
fn ty_void() -> int = 0;
/// Return the 64-bit signed integer type identifier.
fn ty_i64() -> int = 1;
/// Return the 32-bit IEEE 754 float type identifier.
fn ty_f32() -> int = 2;
/// Return the opaque pointer type identifier.
fn ty_ptr() -> int = 3;

// Opcodes
/// Return typed IR opcode for nop.
fn op_nop() -> int = 0;
/// Return typed IR opcode for const_i64.
fn op_const_i64() -> int = 1;
/// Return typed IR opcode for arena.
fn op_arena() -> int = 2;
/// Return typed IR opcode for add.
fn op_add() -> int = 3;
/// Return typed IR opcode for sub.
fn op_sub() -> int = 4;
/// Return typed IR opcode for mul.
fn op_mul() -> int = 5;
/// Return typed IR opcode for and.
fn op_and() -> int = 6;
/// Return typed IR opcode for or.
fn op_or() -> int = 7;
/// Return typed IR opcode for xor.
fn op_xor() -> int = 8;
/// Return typed IR opcode for shl.
fn op_shl() -> int = 9;
/// Return typed IR opcode for sar.
fn op_sar() -> int = 10;
/// Return typed IR opcode for eq.
fn op_eq() -> int = 11;
/// Return typed IR opcode for ne.
fn op_ne() -> int = 12;
/// Return typed IR opcode for lt.
fn op_lt() -> int = 13;
/// Return typed IR opcode for gt.
fn op_gt() -> int = 14;
/// Return typed IR opcode for select.
fn op_select() -> int = 15;
/// Return typed IR opcode for shl_imm.
fn op_shl_imm() -> int = 16;
/// Return typed IR opcode for and_imm.
fn op_and_imm() -> int = 17;
/// Return typed IR opcode for shr_imm.
fn op_shr_imm() -> int = 18;
/// Return typed IR opcode for div.
fn op_div() -> int = 19;
/// Return typed IR opcode for rem.
fn op_rem() -> int = 28;
/// Return typed IR opcode for f32_from_i64.
fn op_f32_from_i64() -> int = 20;
/// Return typed IR opcode for f32_to_i64.
fn op_f32_to_i64() -> int = 21;
/// Return typed IR opcode for f32_bits.
fn op_f32_bits() -> int = 22;
/// Return typed IR opcode for f32_from_bits.
fn op_f32_from_bits() -> int = 23;
/// Return typed IR opcode for f32_add.
fn op_f32_add() -> int = 24;
/// Return typed IR opcode for f32_sub.
fn op_f32_sub() -> int = 25;
/// Return typed IR opcode for f32_mul.
fn op_f32_mul() -> int = 26;
/// Return typed IR opcode for f32_div.
fn op_f32_div() -> int = 27;
/// Return typed IR opcode for load_i64.
fn op_load_i64() -> int = 30;
/// Return typed IR opcode for store_i64.
fn op_store_i64() -> int = 31;
/// Return typed IR opcode for load_f32.
fn op_load_f32() -> int = 32;
/// Return typed IR opcode for store_f32.
fn op_store_f32() -> int = 33;
/// Return typed IR opcode for load_i32.
fn op_load_i32() -> int = 34;
/// Return typed IR opcode for store_i32.
fn op_store_i32() -> int = 35;
/// Return typed IR opcode for slice_get_i64.
fn op_slice_get_i64() -> int = 36;
/// Return typed IR opcode for slice_set_i64.
fn op_slice_set_i64() -> int = 37;
/// Return typed IR opcode for mul_shr_u.
fn op_mul_shr_u() -> int = 38;
/// Return typed IR opcode for rem_magic.
fn op_rem_magic() -> int = 39;
/// Return typed IR opcode for v128_add_i32x4.
fn op_v128_add_i32x4() -> int = 40;
/// Return typed IR opcode for v128_add_f32x4.
fn op_v128_add_f32x4() -> int = 41;
/// Return typed IR opcode for ret.
fn op_ret() -> int = 50;
/// Return typed IR opcode for assign.
fn op_assign() -> int = 51;
/// Return typed IR opcode for if.
fn op_if() -> int = 52;
/// Return typed IR opcode for else.
fn op_else() -> int = 53;
/// Return typed IR opcode for end_if.
fn op_end_if() -> int = 54;
/// Return typed IR opcode for while_begin.
fn op_while_begin() -> int = 55;
/// Return typed IR opcode for while_end.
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

// === FNV-1a 64-bit identifier hash ===
/// Mix one byte into a running FNV-1a hash.
fn w28_tirc_fnv_step(h:int, c:int) -> int = (h ^ (c & 255)) * 1099511628211;
/// Return the FNV-1a 64-bit offset basis.
fn fnv_init() -> int = 0 - 3750763034362895579;

// Known keyword / intrinsic FNV-1a-64 hashes (computed deterministically)
/// Compute the FNV-1a hash of a 2-byte literal.
fn h2(a:int, b:int) -> int = w28_tirc_fnv_step(w28_tirc_fnv_step(fnv_init(), a), b);
/// Compute the FNV-1a hash of a 3-byte literal.
fn h3(a:int, b:int, c:int) -> int = w28_tirc_fnv_step(h2(a, b), c);
/// Compute the FNV-1a hash of a 4-byte literal.
fn h4(a:int, b:int, c:int, d:int) -> int = w28_tirc_fnv_step(h3(a, b, c), d);
/// Compute the FNV-1a hash of a 5-byte literal.
fn h5(a:int, b:int, c:int, d:int, e:int) -> int = w28_tirc_fnv_step(h4(a, b, c, d), e);
/// Compute the FNV-1a hash of a 6-byte literal.
fn h6(a:int, b:int, c:int, d:int, e:int, f:int) -> int = w28_tirc_fnv_step(h5(a, b, c, d, e), f);

/// Return FNV-1a keyword hash for struct.
fn kw_struct() -> int = h6(115, 116, 114, 117, 99, 116); // struct
/// Return FNV-1a keyword hash for fn.
fn kw_fn() -> int = h2(102, 110); // fn
/// Return FNV-1a keyword hash for let.
fn kw_let() -> int = h3(108, 101, 116); // let
/// Return FNV-1a keyword hash for return.
fn kw_return() -> int = h6(114, 101, 116, 117, 114, 110); // return
/// Return FNV-1a keyword hash for assign.
fn kw_assign() -> int = 0 - 8095376746590842388; // assign
/// Return FNV-1a keyword hash for if.
fn kw_if() -> int = 628023482707099174; // if
/// Return FNV-1a keyword hash for else.
fn kw_else() -> int = 9163537027783908656; // else
/// Return FNV-1a keyword hash for while_bounded.
fn kw_while_bounded() -> int = 3335861388042377808; // while_bounded
/// Return FNV-1a keyword hash for for.
fn kw_for() -> int = 0 - 2543838790760670576; // for
/// Return FNV-1a keyword hash for slice_get.
fn kw_slice_get() -> int = 0 - 8339065737393998170; // slice_get
/// Return FNV-1a keyword hash for slice_set.
fn kw_slice_set() -> int = 0 - 1025224339637938870; // slice_set
/// Return FNV-1a keyword hash for i64.
fn kw_i64() -> int = h3(105, 54, 52); // i64
/// Return FNV-1a keyword hash for int.
fn kw_int() -> int = h3(105, 110, 116); // int
/// Return FNV-1a keyword hash for f32.
fn kw_f32() -> int = h3(102, 51, 50); // f32
/// Return FNV-1a keyword hash for ptr.
fn kw_ptr() -> int = h3(112, 116, 114); // ptr
/// Return FNV-1a keyword hash for arena.
fn kw_arena() -> int = h5(97, 114, 101, 110, 97); // arena
/// Return FNV-1a keyword hash for get.
fn kw_get() -> int = h3(103, 101, 116); // get
/// Return FNV-1a keyword hash for set.
fn kw_set() -> int = h3(115, 101, 116); // set
/// Return FNV-1a keyword hash for select.
fn kw_select() -> int = h6(115, 101, 108, 101, 99, 116); // select
/// Return FNV-1a keyword hash for get_i32.
fn kw_get_i32() -> int = w28_tirc_fnv_step(h6(103, 101, 116, 95, 105, 51), 50); // get_i32
/// Return FNV-1a keyword hash for set_i32.
fn kw_set_i32() -> int = w28_tirc_fnv_step(h6(115, 101, 116, 95, 105, 51), 50); // set_i32
/// Return FNV-1a keyword hash for get_f32.
fn kw_get_f32() -> int = w28_tirc_fnv_step(h6(103, 101, 116, 95, 102, 51), 50); // get_f32
/// Return FNV-1a keyword hash for set_f32.
fn kw_set_f32() -> int = w28_tirc_fnv_step(h6(115, 101, 116, 95, 102, 51), 50); // set_f32

/// Return FNV-1a keyword hash for f32_add.
fn kw_f32_add() -> int = w28_tirc_fnv_step(h6(102, 51, 50, 95, 97, 100), 100); // f32_add
/// Return FNV-1a keyword hash for f32_sub.
fn kw_f32_sub() -> int = w28_tirc_fnv_step(h6(102, 51, 50, 95, 115, 117), 98);  // f32_sub
/// Return FNV-1a keyword hash for f32_mul.
fn kw_f32_mul() -> int = w28_tirc_fnv_step(h6(102, 51, 50, 95, 109, 117), 108); // f32_mul
/// Return FNV-1a keyword hash for f32_div.
fn kw_f32_div() -> int = w28_tirc_fnv_step(h6(102, 51, 50, 95, 100, 105), 118); // f32_div
/// Return FNV-1a keyword hash for f32_bits.
fn kw_f32_bits() -> int = w28_tirc_fnv_step(w28_tirc_fnv_step(h6(102, 51, 50, 95, 98, 105), 116), 115); // f32_bits
/// Return FNV-1a keyword hash for f32_from_i64.
fn kw_f32_from_i64() -> int = w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(h6(102, 51, 50, 95, 102, 114), 111), 109), 95), 105), 54), 52);
/// Return FNV-1a keyword hash for f32_to_i64.
fn kw_f32_to_i64() -> int = w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(h6(102, 51, 50, 95, 116, 111), 95), 105), 54), 52);
/// Return FNV-1a keyword hash for f32_from_bits.
fn kw_f32_from_bits() -> int = w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(h6(102, 51, 50, 95, 102, 114), 111), 109), 95), 98), 105), 116), 115);
/// Return FNV-1a keyword hash for v128_add_i32x4.
fn kw_v128_add_i32x4() -> int = w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(h6(118, 49, 50, 56, 95, 97), 100), 100), 95), 105), 51), 50), 120), 52);
/// Return FNV-1a keyword hash for v128_add_f32x4.
fn kw_v128_add_f32x4() -> int = w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(w28_tirc_fnv_step(h6(118, 49, 50, 56, 95, 97), 100), 100), 95), 102), 51), 50), 120), 52);

// === Character classification ===
/// Check whether a byte can start an identifier.
fn w28_tirc_is_id0(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;
/// Check whether a byte is valid inside an identifier.
fn w28_tirc_is_id(c:int) -> int = (w28_tirc_is_id0(c) != 0 || bslice_is_digit(c) != 0) ? 1 : 0;

// === Lexer helpers ===
/// Skip one comment byte without consuming newline, embedded NUL or EOF.
effect(mmap) fn w28_tirc_skip_line_s(pos:int, _i:int, m:int) -> int =
  let n = w28_tirc_st_g(m, 0) in
  (pos >= n || w28_tirc_ub(m, pos) == 10 || w28_tirc_ub(m, pos) == 0) ? pos : (pos + 1);

/// Advance one bounded long-comment chunk without recursive call depth.
effect(mmap) fn tir_skip_line_chunk_s(pos:int, _i:int, m:int) -> int =
  let n = w28_tirc_st_g(m, 0) in
  (pos >= n || w28_tirc_ub(m, pos) == 10 || w28_tirc_ub(m, pos) == 0) ? pos :
    iterate(w28_tirc_skip_line_s, 1024, pos, m);

/// Skip a complete bounded line comment from its first body byte.
effect(mmap) fn tir_skip_line_from(m:int, pos:int) -> int =
  let q = iterate(w28_tirc_skip_line_s, 64, pos, m) in
  let n = w28_tirc_st_g(m, 0) in
  (q >= n || w28_tirc_ub(m, q) == 10 || w28_tirc_ub(m, q) == 0) ? q :
    iterate(tir_skip_line_chunk_s, 256, q, m);

/// Check whether a source position begins whitespace or a line comment.
effect(mmap) fn tir_skip_start(m:int, pos:int) -> int =
  let n = w28_tirc_st_g(m, 0) in
  (pos >= n) ? 0 :
  (bslice_is_ws(w28_tirc_ub(m, pos)) != 0 ||
   (pos + 1 < n && w28_tirc_ub(m, pos) == 47 && w28_tirc_ub(m, pos + 1) == 47)) ? 1 : 0;

/// Advance past one whitespace byte or a complete line comment.
effect(mmap) fn w28_tirc_skip_ws_s(pos:int, _i:int, m:int) -> int =
  let n = w28_tirc_st_g(m, 0) in
  (pos >= n) ? pos :
  (bslice_is_ws(w28_tirc_ub(m, pos)) != 0) ? (pos + 1) :
  ((pos + 1 < n && w28_tirc_ub(m, pos) == 47 && w28_tirc_ub(m, pos + 1) == 47) ? tir_skip_line_from(m, pos + 2) : pos);

/// Advance one bounded long-trivia chunk without recursive call depth.
effect(mmap) fn tir_skip_ws_chunk_s(pos:int, _i:int, m:int) -> int =
  (tir_skip_start(m, pos) == 0) ? pos : iterate(w28_tirc_skip_ws_s, 4096, pos, m);

/// Canonical cursorless trivia scan, shared by parser and diagnostic lookahead.
effect(mmap) fn tir_skip_ws_from(m:int, pos:int) -> int =
  (tir_skip_start(m, pos) == 0) ? pos : (
    let q = iterate(w28_tirc_skip_ws_s, 16, pos, m) in
    (tir_skip_start(m, q) == 0) ? q : iterate(tir_skip_ws_chunk_s, 64, q, m)
  );

/// Skip whitespace and line comments in the source cursor.
effect(mmap) fn w28_tirc_skip_ws(m:int) -> int =
  w28_tirc_st_s(m, 56, tir_skip_ws_from(m, w28_tirc_st_g(m, 56)));

/// Return the next non-whitespace byte without consuming it.
effect(mmap) fn w28_tirc_peek_c(m:int) -> int =
  let _0 = w28_tirc_skip_ws(m) in let p = w28_tirc_st_g(m, 56) in
  let n = w28_tirc_st_g(m, 0) in
  (p < n) ? w28_tirc_ub(m, p) : 0;

/// Consume and verify an expected syntax delimiter byte.
effect(mmap) fn w28_tirc_expect_c(m:int, ch:int) -> int =
  let c = w28_tirc_peek_c(m) in
  (c == ch) ? (let _0 = w28_tirc_st_s(m, 56, w28_tirc_st_g(m, 56) + 1) in 1) : (let _0 = w28_tirc_st_s(m, 48, 23) in 0);

/// Accumulate one identifier character into the hash/token state.
effect(mmap) fn w28_tirc_read_id_s(st:int, _i:int, m:int) -> int =
  let pos = w28_tirc_st_g(m, 56) in let n = w28_tirc_st_g(m, 0) in
  (pos >= n || w28_tirc_is_id(w28_tirc_ub(m, pos)) == 0) ? st : (
    let c = w28_tirc_ub(m, pos) in let _0 = w28_tirc_st_s(m, 56, pos + 1) in
    let _1 = w28_tirc_st_s(m, 104, w28_tirc_fnv_step(w28_tirc_st_g(m, 104), c)) in
    st + 1 + ((_0 + _1) & 0)
  );

/// Read an identifier token and return its FNV-1a hash.
effect(mmap) fn w28_tirc_read_id(m:int) -> int =
  let _0 = w28_tirc_skip_ws(m) in let pos = w28_tirc_st_g(m, 56) in
  let n = w28_tirc_st_g(m, 0) in
  (pos >= n || w28_tirc_is_id0(w28_tirc_ub(m, pos)) == 0) ? 0 : (
    let _1 = w28_tirc_st_s(m, 104, fnv_init()) in let cnt = iterate(w28_tirc_read_id_s, 128, 0 + _1, m) in
    (cnt > 0) ? w28_tirc_st_g(m, 104) : 0
  );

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

/// Bound the type-only proof symbol table within 128 KiB of idle output arena.
fn tir_proof_sym_cap() -> int = 4096;
/// Bound the number of statements examined in each proof-only function body.
fn tir_proof_stmt_cap() -> int = 8192;
/// Bound virtual IR accounting without allocating or writing IR records.
fn tir_proof_ir_cap() -> int = 32768;

/// Locate the symbol table for backend parsing or type-only Surface proof.
effect(mmap) fn tir_parse_syms(m:int) -> int =
  // Proof-only parsing never needs backend bytes or stored IR records.
  // The 4096 * 32B symbol region occupies only the idle output arena.
  m + ((w28_tirc_st_g(m, 304) != 0) ? w28_tirc_o_out() : o_syms());

/// Scan one symbol table entry by name hash.
effect(mmap) fn find_sym_s(res:int, i:int, m:int) -> int =
  (res >= 0 || i >= w28_tirc_st_g(m, 24)) ? res :
  (w28_tirc_g64(tir_parse_syms(m) + i * 32, 0) == w28_tirc_st_g(m, 104)) ? i : res;

/// Locate the zero-initialized proof-only bucket table after the symbol region.
fn tir_proof_buckets(m:int) -> int =
  m + w28_tirc_o_out() + tir_proof_sym_cap() * 32;

/// Scan one bounded proof-only hash chain node; negative result is found index+1.
effect(mmap) fn tir_proof_chain_s(cur:int, _i:int, m:int) -> int =
  (cur <= 0) ? cur : (
    let row = tir_parse_syms(m) + (cur - 1) * 32 in
    (w28_tirc_g64(row, 0) == w28_tirc_st_g(m, 104)) ? (0 - cur) : w28_tirc_g64(row, 24)
  );

/// Look up symbols using a proof-only index with exact linear fallback.
effect(mmap) fn find_sym(m:int, h:int) -> int =
  let _0 = w28_tirc_st_s(m, 104, h) in
  (w28_tirc_st_g(m, 304) == 0) ?
    iterate(find_sym_s, w28_tirc_st_g(m, 24), (0 - 1) + _0, m) : (
    let head = w28_tirc_g64(tir_proof_buckets(m), (h & 8191) * 8) in
    let found = (head <= 0) ? 0 : (
      let row = tir_parse_syms(m) + (head - 1) * 32 in
      (w28_tirc_g64(row, 0) == h) ? (0 - head) :
        iterate(tir_proof_chain_s, 15, w28_tirc_g64(row, 24) + (_0 & 0), m)
    ) in
    (found < 0) ? (0 - found - 1) : (found == 0) ? (0 - 1) :
      iterate(find_sym_s, w28_tirc_st_g(m, 24), 0 - 1, m)
  );

/// Insert a new symbol entry into the symbol table.
effect(mmap) fn add_sym(m:int, h:int, ty:int, slot:int) -> int =
  let n = w28_tirc_st_g(m, 24) in
  let proof = w28_tirc_st_g(m, 304) in
  let cap = (proof != 0) ? tir_proof_sym_cap() : 255 in
  (n >= cap) ? (let _0 = w28_tirc_st_s(m, 48, 23) in 0 - 1) : (
    // Preserve the canonical first-definition lookup semantics, even for
    // repeated names/hashes. Only the first row for a hash is indexed.
    let saved = w28_tirc_st_g(m, 104) in
    let prev = (proof != 0) ? find_sym(m, h) : (0 - 1) in
    let restore = w28_tirc_st_s(m, 104, saved) in
    let bucket = tir_proof_buckets(m) + (h & 8191) * 8 in
    let link = (proof != 0 && prev < 0) ? w28_tirc_g64(bucket, 0) : 0 in
    let p = tir_parse_syms(m) + n * 32 in
    let _0 = w28_tirc_p64(p, 0, h) + w28_tirc_p64(p, 8, ty) + w28_tirc_p64(p, 16, slot) + w28_tirc_p64(p, 24, link) in
    let index = (proof != 0 && prev < 0) ? w28_tirc_p64(bucket, 0, n + 1) : 0 in
    let _1 = w28_tirc_st_s(m, 24, n + 1) in
    n + ((_0 + _1 + restore + index) & 0)
  );

/// Allocate the next local variable stack slot.
effect(mmap) fn alloc_slot(m:int) -> int =
  let s = w28_tirc_st_g(m, 40) in let _0 = w28_tirc_st_s(m, 40, s + 1) in
  s + _0;

/// Account for a typed instruction; only backend parsing materializes IR records.
effect(mmap) fn emit_ir(m:int, opty:int, da:int, bc:int, imm:int) -> int =
  let op = opty >> 32 in let ty = opty & 4294967295 in
  let dst = da >> 32 in let a = da & 4294967295 in
  let b = bc >> 32 in let c = bc & 4294967295 in
  let n = w28_tirc_st_g(m, 32) in
  (w28_tirc_st_g(m, 304) != 0) ? (
    // The parser never consumes emitted records. Type-only proof retains
    // slot/op accounting and every parser check, but writes no IR bytes.
    (n >= tir_proof_ir_cap()) ? (let err = w28_tirc_st_s(m, 48, 23) in 0 - 1) :
      n + (w28_tirc_st_s(m, 32, n + 1) & 0)
  ) :
  (n >= 4095) ? (let _0 = w28_tirc_st_s(m, 48, 23) in 0 - 1) : (
    let p = m + o_ir() + n * 32 in
    let _0 = w28_tirc_p32(p, 0, op) + w28_tirc_p32(p, 4, ty) + w28_tirc_p32(p, 8, dst) + w28_tirc_p32(p, 12, a) +
             w28_tirc_p32(p, 16, b) + w28_tirc_p32(p, 20, c) + w28_tirc_p64(p, 24, imm) in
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
        let fi = w28_tirc_st_g(m, 16) in let count = w28_tirc_g64(sp, 16) in
        let nc = w28_tirc_peek_c(m) in
        (fi >= 512 || count >= 64 || (nc != 44 && nc != 125)) ?
          (let e = w28_tirc_st_s(m, 48, 23) in 1) : (
          let cur_sz = w28_tirc_g64(sp, 24) in let align = (fty == ty_f32()) ? 4 : 8 in
          let fsz = (fty == ty_f32()) ? 4 : 8 in let off = ((cur_sz + align - 1) / align) * align in
          let fp = m + o_fields() + fi * 32 in
          let _2 = w28_tirc_p64(fp, 0, sidx) + w28_tirc_p64(fp, 8, fh) + w28_tirc_p64(fp, 16, fty) + w28_tirc_p64(fp, 24, off) in
          let _3 = w28_tirc_st_s(m, 16, fi + 1) + w28_tirc_p64(sp, 16, count + 1) + w28_tirc_p64(sp, 24, off + fsz) in
          let _4 = (nc == 44) ? w28_tirc_expect_c(m, 44) : 0 in
          0 + ((_2 + _3 + _4) & 0)
        )
      )
    )
  );

/// Parse a top-level struct declaration.
effect(mmap) fn w28_tirc_parse_struct(m:int) -> int =
  let sh = w28_tirc_read_id(m) in let _0 = w28_tirc_expect_c(m, 123) in
  let si = w28_tirc_st_g(m, 8) in
  (sh == 0 || w28_tirc_st_g(m, 48) != 0 || si >= 64) ?
    (let _e = w28_tirc_st_s(m, 48, 23) in 0) : (
    let sp = m + o_structs() + si * 32 in
    let _1 = w28_tirc_p64(sp, 0, sh) + w28_tirc_p64(sp, 8, w28_tirc_st_g(m, 16)) + w28_tirc_p64(sp, 16, 0) + w28_tirc_p64(sp, 24, 0) in
    let _2 = w28_tirc_st_s(m, 8, si + 1) in
    let done = iterate(parse_struct_fields_s, 65, 0 + ((_0 + _1 + _2) & 0), m) in
    (done == 0 && w28_tirc_st_g(m, 48) == 0) ? w28_tirc_st_s(m, 48, 23) : 0
  );

// === Operand / Expression Parser (returns slot; sets st+112 = type) ===
/// Record the first undefined local-symbol token while preserving legacy rc22.
effect(mmap) fn mark_undefined_symbol(m:int, pos:int, len:int) -> int =
  let prior = w28_tirc_st_g(m, 48) in
  let _d = (prior == 0 && w28_tirc_st_g(m, 288) == 0 && len > 0) ?
    (w28_tirc_st_s(m, 280, pos) + w28_tirc_st_s(m, 288, len)) : 0 in
  let _e = w28_tirc_st_s(m, 48, 22) in
  (_d + _e) & 0;

/// Parse an atomic expression operand into a temp slot.
effect(mmap) fn parse_atom(m:int) -> int =
  let c = w28_tirc_peek_c(m) in
  let pos = w28_tirc_st_g(m, 56) in
  (bslice_is_digit(c) != 0 || c == 45) ? (
    let ok = w28_tirc_read_int(m) in
    (ok == 0) ? (let _e = w28_tirc_st_s(m, 48, 23) in 0) : (
      let s = alloc_slot(m) in let _0 = emit_ir(m, ((op_const_i64()) << 32) | ((ty_i64()) & 4294967295), ((s) << 32) | ((0) & 4294967295), ((0) << 32) | ((0) & 4294967295), w28_tirc_st_g(m, 120)) in
      let _1 = w28_tirc_st_s(m, 112, ty_i64()) in
      s + ((_0 + _1) & 0)
    )
  ) : (
    let h = w28_tirc_read_id(m) in
    (h == 0) ? (let _e = w28_tirc_st_s(m, 48, 23) in 0) : (
      let idx = find_sym(m, h) in
      (idx < 0) ? (let _e = mark_undefined_symbol(m, pos, w28_tirc_st_g(m, 56) - pos) in 0 + (_e & 0)) : (
        let sp = tir_parse_syms(m) + idx * 32 in let _0 = w28_tirc_st_s(m, 112, w28_tirc_g64(sp, 8)) in
        w28_tirc_g64(sp, 16) + _0
      )
    )
  );

// Parse StructName.field -> returns field index (or -1 + sets err=22)
/// Parse a struct field access expression.
effect(mmap) fn parse_struct_field_ref(m:int) -> int =
  let sh = w28_tirc_read_id(m) in let _0 = w28_tirc_expect_c(m, 46) in
  let fh = w28_tirc_read_id(m) in
  (w28_tirc_st_g(m, 48) != 0 || sh == 0 || fh == 0) ? (let _e = w28_tirc_st_s(m, 48, 23) in 0 - 1) : (
    let si = find_struct(m, sh) in
    (si < 0) ? (let _e = w28_tirc_st_s(m, 48, 22) in 0 - 1) : (
      let fi = find_field(m, si, fh) in
      (fi < 0) ? (let _e = w28_tirc_st_s(m, 48, 22) in 0 - 1) : (fi + (_0 & 0))
    )
  );

// Helper for 1-arg intrinsic call: fn(a)
/// Parse a single-argument intrinsic call expression.
effect(mmap) fn parse_call1(m:int, op:int, exp_ty:int, ret_ty:int) -> int =
  let _0 = w28_tirc_expect_c(m, 40) in let a = parse_atom(m) in
  let ta = w28_tirc_st_g(m, 112) in let _1 = w28_tirc_expect_c(m, 41) in
  (w28_tirc_st_g(m, 48) != 0) ? 0 :
  (ta != exp_ty) ? (let _e = w28_tirc_st_s(m, 48, 21) in 0) : (
    let d = alloc_slot(m) in let _2 = emit_ir(m, ((op) << 32) | ((ret_ty) & 4294967295), ((d) << 32) | ((a) & 4294967295), ((0) << 32) | ((0) & 4294967295), 0) in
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
    let d = alloc_slot(m) in let _3 = emit_ir(m, ((op) << 32) | ((ret_ty) & 4294967295), ((d) << 32) | ((a) & 4294967295), ((b) << 32) | ((0) & 4294967295), 0) in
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
    let d = alloc_slot(m) in let _4 = emit_ir(m, ((op_slice_get_i64()) << 32) | ((ty_i64()) & 4294967295), ((d) << 32) | ((ps) & 4294967295), ((is) << 32) | ((0) & 4294967295), len) in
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
    let _6 = emit_ir(m, ((op_slice_set_i64()) << 32) | ((ty_void()) & 4294967295), ((0) << 32) | ((ps) & 4294967295), ((is) << 32) | ((vs) & 4294967295), len) in let _7 = w28_tirc_st_s(m, 136, 1) in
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
    let _6 = add_sym(m, vh, ty_i64(), ivar) in let _7 = emit_ir(m, ((op_assign()) << 32) | ((ty_i64()) & 4294967295), ((ivar) << 32) | ((init_s) & 4294967295), ((0) << 32) | ((0) & 4294967295), 0) in
    let _8 = emit_ir(m, ((op_assign()) << 32) | ((ty_i64()) & 4294967295), ((lim_s) << 32) | ((lim_in) & 4294967295), ((0) << 32) | ((0) & 4294967295), 0) in
    let _9 = emit_ir(m, ((op_lt()) << 32) | ((ty_i64()) & 4294967295), ((cond_s) << 32) | ((ivar) & 4294967295), ((lim_s) << 32) | ((0) & 4294967295), 0) in let _a = emit_ir(m, ((op_const_i64()) << 32) | ((ty_i64()) & 4294967295), ((cslot) << 32) | ((0) & 4294967295), ((0) << 32) | ((0) & 4294967295), 0) in
    let _b = emit_ir(m, ((op_while_begin()) << 32) | ((ty_void()) & 4294967295), ((0) << 32) | ((cond_s) & 4294967295), ((cslot) << 32) | ((0) & 4294967295), max_it) in let pbase = m + w28_tirc_o_st() + 10240 + sp * 40 in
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
  let _1 = emit_ir(m, ((op_const_i64()) << 32) | ((ty_i64()) & 4294967295), ((one) << 32) | ((0) & 4294967295), ((0) << 32) | ((0) & 4294967295), 1) in let _2 = emit_ir(m, ((op_add()) << 32) | ((ty_i64()) & 4294967295), ((nxt) << 32) | ((ivar) & 4294967295), ((one) << 32) | ((0) & 4294967295), 0) in
  let _3 = emit_ir(m, ((op_assign()) << 32) | ((ty_i64()) & 4294967295), ((ivar) << 32) | ((nxt) & 4294967295), ((0) << 32) | ((0) & 4294967295), 0) in let _4 = emit_ir(m, ((op_lt()) << 32) | ((ty_i64()) & 4294967295), ((cond_s) << 32) | ((ivar) & 4294967295), ((lim_s) << 32) | ((0) & 4294967295), 0) in
  let _5 = emit_ir(m, ((op_while_end()) << 32) | ((ty_void()) & 4294967295), ((0) << 32) | ((cslot) & 4294967295), ((0) << 32) | ((0) & 4294967295), 0) in let _6 = w28_tirc_st_s(m, 144, sp - 1) in
  0 + ((_1 + _2 + _3 + _4 + _5 + _6) & 0);

/// Decode the exact existing binary operator grammar for an atomic expression.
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

/// Advance over one existing identifier byte without changing the parser cursor.
effect(mmap) fn diag_lhs_id_end_s(p:int, _i:int, m:int) -> int =
  (p < w28_tirc_st_g(m, 0) && w28_tirc_is_id(w28_tirc_ub(m, p)) != 0) ? p + 1 : p;

/// Advance over one existing decimal digit without changing the parser cursor.
effect(mmap) fn diag_lhs_digit_end_s(p:int, _i:int, m:int) -> int =
  (p < w28_tirc_st_g(m, 0) && bslice_is_digit(w28_tirc_ub(m, p)) != 0) ? p + 1 : p;

/// Recognize the bounded lexical suffix of the existing atom-binop-atom grammar.
/// This is diagnostic lookahead only; it neither parses nor checks the right operand's type.
effect(mmap) fn diag_lhs_has_binary_tail(m:int, pos:int) -> int =
  let n = w28_tirc_st_g(m, 0) in
  let p = tir_skip_ws_from(m, pos) in
  let oc = (p < n) ? w28_tirc_ub(m, p) : 0 in
  let c2 = (p + 1 < n) ? w28_tirc_ub(m, p + 1) : 0 in
  let bop = tir_expr_binop(oc, c2) in
  (bop == 0) ? 0 : (
    let adv = (bop == op_shl() || bop == op_sar() || bop == op_eq() || bop == op_ne()) ? 2 : 1 in
    let r = tir_skip_ws_from(m, p + adv) in
    let c = (r < n) ? w28_tirc_ub(m, r) : 0 in
    let is_id = w28_tirc_is_id0(c) in
    let first = (c == 45) ? r + 1 : r in
    let last = (is_id != 0) ? iterate(diag_lhs_id_end_s, 128, r, m) :
      iterate(diag_lhs_digit_end_s, 32, first, m) in
    (last <= first) ? 0 : (
      let q = tir_skip_ws_from(m, last) in
      let close = (q < n) ? w28_tirc_ub(m, q) : 0 in
      (close == 59 || close == 41 || close == 44) ? 1 : 0
    )
  );

/// Attribute only the first proven undefined left operand, without modifying parse state or rc.
effect(mmap) fn mark_undefined_expr_lhs(m:int, prior:int) -> int =
  let pos = w28_tirc_st_g(m, 56) in
  let start = w28_tirc_st_g(m, 280) in let len = w28_tirc_st_g(m, 288) in
  (prior == 0 && w28_tirc_st_g(m, 48) == 22 && len > 0 && start + len == pos &&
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
        let d = alloc_slot(m) in let _2 = emit_ir(m, ((op_arena()) << 32) | ((ty_ptr()) & 4294967295), ((d) << 32) | ((0) & 4294967295), ((0) << 32) | ((0) & 4294967295), off) in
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
        let d = alloc_slot(m) in let _4 = emit_ir(m, ((op_select()) << 32) | ((ttb) & 4294967295), ((d) << 32) | ((ca) & 4294967295), ((tb_s) << 32) | ((fb_s) & 4294967295), 0) in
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
        let lop = (fty == ty_f32()) ? op_load_f32() : op_load_i64() in let _3 = emit_ir(m, ((lop) << 32) | ((fty) & 4294967295), ((d) << 32) | ((ps) & 4294967295), ((0) << 32) | ((0) & 4294967295), foff) in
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
        let d = alloc_slot(m) in let _3 = emit_ir(m, ((op_load_i32()) << 32) | ((ty_i64()) & 4294967295), ((d) << 32) | ((ps) & 4294967295), ((0) << 32) | ((0) & 4294967295), off) in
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
        let d = alloc_slot(m) in let _3 = emit_ir(m, ((op_load_f32()) << 32) | ((ty_f32()) & 4294967295), ((d) << 32) | ((ps) & 4294967295), ((0) << 32) | ((0) & 4294967295), off) in
        let _4 = w28_tirc_st_s(m, 112, ty_f32()) in
        d + ((_0 + _1 + _2 + _3 + _4) & 0)
      )
    ) :
    (let _e = w28_tirc_st_s(m, 48, 22) in 0)
  ) : (
    // Rewind and parse atom [binop atom]
    let prior = w28_tirc_st_g(m, 48) in
    let _r = w28_tirc_st_s(m, 56, save_p) in let lhs = parse_atom(m + _r) in
    let tl = w28_tirc_st_g(m, 112) in
    (w28_tirc_st_g(m, 48) != 0) ? mark_undefined_expr_lhs(m, prior) : (
      let oc = w28_tirc_peek_c(m) in let p = w28_tirc_st_g(m, 56) in
      let n = w28_tirc_st_g(m, 0) in let c2 = (p + 1 < n) ? w28_tirc_ub(m, p + 1) : 0 in
      let bop = tir_expr_binop(oc, c2) in
      (bop == 0) ? lhs : (
        let adv = (bop == op_shl() || bop == op_sar() || bop == op_eq() || bop == op_ne()) ? 2 : 1 in
        let _0 = w28_tirc_st_s(m, 56, p + adv) in let rhs = parse_atom(m + _0) in
        let tr = w28_tirc_st_g(m, 112) in
        (w28_tirc_st_g(m, 48) != 0) ? 0 :
        (tl != ty_i64() || tr != ty_i64()) ? (let _e = w28_tirc_st_s(m, 48, 21) in 0) : (
          let d = alloc_slot(m) in let _1 = emit_ir(m, ((bop) << 32) | ((ty_i64()) & 4294967295), ((d) << 32) | ((lhs) & 4294967295), ((rhs) << 32) | ((0) & 4294967295), 0) in
          let _2 = w28_tirc_st_s(m, 112, ty_i64()) in
          d + ((_1 + _2) & 0)
        )
      )
    )
  );

// === Statement Parser inside fn main() -> i64 { ... } ===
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
            let _1 = w28_tirc_expect_c(m, 123) in let _2 = emit_ir(m, ((op_else()) << 32) | ((ty_void()) & 4294967295), ((0) << 32) | ((0) & 4294967295), ((0) << 32) | ((0) & 4294967295), 0) in
            let _3 = w28_tirc_p64(pbase, 0, 2) + w28_tirc_p64(pbase, 8, 0) in
            (w28_tirc_st_g(m, 48) != 0) ? 1 : (0 + ((_0 + _1 + _2 + _3) & 0))
          ) : (
            let _1 = w28_tirc_st_s(m, 56, saved_pos) in let _2 = emit_ir(m, ((op_end_if()) << 32) | ((ty_void()) & 4294967295), ((0) << 32) | ((0) & 4294967295), ((0) << 32) | ((0) & 4294967295), 0) in
            let _3 = w28_tirc_st_s(m, 144, sp - 1) in
            0 + ((_0 + _1 + _2 + _3) & 0)
          )
        ) :
        (kind == 2) ? (
          let _1 = emit_ir(m, ((op_end_if()) << 32) | ((ty_void()) & 4294967295), ((0) << 32) | ((0) & 4294967295), ((0) << 32) | ((0) & 4294967295), 0) in let _2 = w28_tirc_st_s(m, 144, sp - 1) in
          0 + ((_0 + _1 + _2) & 0)
        ) : (kind == 3) ? (
          let _1 = emit_ir(m, ((op_while_end()) << 32) | ((ty_void()) & 4294967295), ((0) << 32) | ((cslot) & 4294967295), ((0) << 32) | ((0) & 4294967295), 0) in let _2 = w28_tirc_st_s(m, 144, sp - 1) in
          0 + ((_0 + _1 + _2) & 0)
        ) : (close_for(m, sp, pbase) + (_0 & 0))
      )
    ) : (
      let h = w28_tirc_read_id(m) in
      (h == 0) ? (let _e = w28_tirc_st_s(m, 48, 23) in 1) :
      (h == kw_let()) ? (
        let vh = w28_tirc_read_id(m) in let _0 = w28_tirc_expect_c(m, 58) in
        let vty = parse_type(m) in let _1 = w28_tirc_expect_c(m, 61) in
        let before_slot = w28_tirc_st_g(m, 40) in
        let s = parse_expr(m) in let ety = w28_tirc_st_g(m, 112) in
        let _2 = w28_tirc_expect_c(m, 59) in
        (w28_tirc_st_g(m, 48) != 0) ? 1 :
        (vty != ety) ? (let _e = w28_tirc_st_s(m, 48, 21) in 1) : (
          // An i64 let owns its value. A fresh expression slot can be adopted;
          // an existing identifier slot must be copied so later writes cannot
          // mutate either binding through the other.
          let d = (vty == ty_i64() && s < before_slot) ? (
            let slot = alloc_slot(m) in
            let cp = emit_ir(m, ((op_assign()) << 32) | ((ty_i64()) & 4294967295), ((slot) << 32) | ((s) & 4294967295), ((0) << 32) | ((0) & 4294967295), 0) in
            slot + (cp & 0)
          ) : s in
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
            let sop = (fty == ty_f32()) ? op_store_f32() : op_store_i64() in let _5 = emit_ir(m, ((sop) << 32) | ((ty_void()) & 4294967295), ((0) << 32) | ((ps) & 4294967295), ((vs) << 32) | ((0) & 4294967295), foff) in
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
          let _5 = emit_ir(m, ((op_store_i32()) << 32) | ((ty_void()) & 4294967295), ((0) << 32) | ((ps) & 4294967295), ((vs) << 32) | ((0) & 4294967295), off) in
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
          let _5 = emit_ir(m, ((op_store_f32()) << 32) | ((ty_void()) & 4294967295), ((0) << 32) | ((ps) & 4294967295), ((vs) << 32) | ((0) & 4294967295), off) in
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
          let _5 = emit_ir(m, ((vop) << 32) | ((ty_void()) & 4294967295), ((0) << 32) | ((pa) & 4294967295), ((pb) << 32) | ((pc) & 4294967295), 0) in
          0 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0)
        )
      ) :
      (h == kw_return()) ? (
        let s = parse_expr(m) in let rty = w28_tirc_st_g(m, 112) in
        let _0 = w28_tirc_expect_c(m, 59) in
        (w28_tirc_st_g(m, 48) != 0) ? 1 :
        (rty != ty_i64()) ? (let _e = w28_tirc_st_s(m, 48, 21) in 1) : (
          let _1 = emit_ir(m, ((op_ret()) << 32) | ((ty_i64()) & 4294967295), ((0) << 32) | ((s) & 4294967295), ((0) << 32) | ((0) & 4294967295), 0) in let _2 = w28_tirc_st_s(m, 64, 1) in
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
        let vs = parse_expr(m) in let tvs = w28_tirc_st_g(m, 112) in let _2 = w28_tirc_expect_c(m, 41) in
        let _3 = w28_tirc_expect_c(m, 59) in
        (w28_tirc_st_g(m, 48) != 0) ? 1 :
        (si < 0) ? (let _e = mark_undefined_symbol(m, dst_pos, dst_len) in 1 + (_e & 0)) : (
          let symp = tir_parse_syms(m) + si * 32 in let dst_ty = w28_tirc_g64(symp, 8) in
          let dst_slot = w28_tirc_g64(symp, 16) in
          (dst_ty != ty_i64() || tvs != ty_i64()) ? (let _e = w28_tirc_st_s(m, 48, 21) in 1) : (
            let _4 = emit_ir(m, ((op_assign()) << 32) | ((ty_i64()) & 4294967295), ((dst_slot) << 32) | ((vs) & 4294967295), ((0) << 32) | ((0) & 4294967295), 0) in let _5 = w28_tirc_st_s(m, 136, 1) in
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
          let _3 = w28_tirc_p64(pbase, 0, 1) + w28_tirc_p64(pbase, 8, 0) + w28_tirc_st_s(m, 144, sp + 1) in
          let _4 = emit_ir(m, ((op_if()) << 32) | ((ty_void()) & 4294967295), ((0) << 32) | ((cs) & 4294967295), ((0) << 32) | ((0) & 4294967295), 0) in let _5 = w28_tirc_st_s(m, 136, 1) in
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
          let cslot = alloc_slot(m) in let _4 = emit_ir(m, ((op_const_i64()) << 32) | ((ty_i64()) & 4294967295), ((cslot) << 32) | ((0) & 4294967295), ((0) << 32) | ((0) & 4294967295), 0) in
          let _5 = emit_ir(m, ((op_while_begin()) << 32) | ((ty_void()) & 4294967295), ((0) << 32) | ((cs) & 4294967295), ((cslot) << 32) | ((0) & 4294967295), lim) in let pbase = m + w28_tirc_o_st() + 10240 + sp * 40 in
          let _6 = w28_tirc_p64(pbase, 0, 3) + w28_tirc_p64(pbase, 8, cslot) + w28_tirc_st_s(m, 144, sp + 1) in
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
        // This backend has exactly one zero-argument root body. Preserve
        // legacy nonempty names, but never concatenate multiple bodies.
        (_fn == 0 || w28_tirc_st_g(m, 312) != 0) ? (let e = w28_tirc_st_s(m, 48, 23) in 1) : (
          let _0 = w28_tirc_expect_c(m, 40) + w28_tirc_expect_c(m, 41) + w28_tirc_expect_c(m, 45) + w28_tirc_expect_c(m, 62) in
          let rty = parse_type(m) in let _1 = w28_tirc_expect_c(m, 123) in
          (w28_tirc_st_g(m, 48) != 0) ? 1 :
          (rty != ty_i64()) ? (let _e = w28_tirc_st_s(m, 48, 21) in 1) : (
            let proof = w28_tirc_st_g(m, 304) in
            let cap = (proof != 0) ? tir_proof_stmt_cap() : 1024 in
            let _2 = iterate(w28_tirc_parse_stmt_s, cap, 0 + ((_fn + _0 + _1) & 0), m) in
            // Exhaustion of either scanner is not successful validation.
            (w28_tirc_st_g(m, 48) == 0 && w28_tirc_st_g(m, 312) != 1) ?
              (let e = w28_tirc_st_s(m, 48, 23) in 1) : 0 + (_2 & 0)
          )
        )
      ) :
      (let _e = w28_tirc_st_s(m, 48, 23) in 1)
    )
  );

/// Parse the canonical TIR source using one type checker and an explicit resource mode.
effect(mmap) fn tir_frontend_parse(m:int, slen:int, proof_only:int) -> int =
  (slen <= 0 || slen > 262144) ? 23 : (
    let _0 = w28_tirc_zero_mem(m + w28_tirc_o_st(), 256) in let _1 = w28_tirc_st_s(m, 0, slen) in
    let _d = w28_tirc_st_s(m, 280, 0) + w28_tirc_st_s(m, 288, 0) +
             w28_tirc_st_s(m, 296, 0) + w28_tirc_st_s(m, 304, proof_only) + w28_tirc_st_s(m, 312, 0) in
    let _ix = (proof_only != 0) ? w28_tirc_zero_mem(tir_proof_buckets(m), 65536) : 0 in
    let _2 = iterate(w28_tirc_parse_top_s, 128, (_0 + _1 + _d + _ix) & 0, m) in
    let err = w28_tirc_st_g(m, 48) in
    (err != 0) ? err : (
      let end = w28_tirc_peek_c(m) in
      let complete = (end == 0 && w28_tirc_st_g(m, 56) == slen &&
                       w28_tirc_st_g(m, 144) == 0 && w28_tirc_st_g(m, 312) == 1) ? 1 : 0 in
      (complete == 0 || w28_tirc_st_g(m, 64) == 0 ||
       (proof_only == 0 && w28_tirc_st_g(m, 40) > 256)) ? 23 : 0
    )
  );

/// Validate canonical TIR for backend consumption under its existing slot/symbol budget.
effect(mmap) fn tir_frontend_validate(m:int, slen:int) -> int =
  tir_frontend_parse(m, slen, 0);

/// Type-check raw Surface lowering without prematurely applying the backend slot budget.
effect(mmap) fn tir_frontend_prove_surface(m:int, slen:int) -> int =
  tir_frontend_parse(m, slen, 1);
