// WebAssembly 1.0 MVP (wasm32) IR-to-Wasm32 backend design and opcode table.
// Covers deterministic LEB128 helpers, sections (type/function/memory/export/code),
// i32/i64 arithmetic & comparisons, locals, structured control flow, calls, and
// linear memory load/store. Zero derived .wasm binaries committed to Git.

// Header: \x00asm + version 1
fn wasm_magic0() -> int ensures result == 0 = 0;
fn wasm_magic1() -> int ensures result == 97 = 97;
fn wasm_magic2() -> int ensures result == 115 = 115;
fn wasm_magic3() -> int ensures result == 109 = 109;
fn wasm_version() -> int ensures result == 1 = 1;
fn wasm_header_bytes() -> ints
  ensures result == ints(0, 97, 115, 109, 1, 0, 0, 0);

// Section IDs
fn wasm_sec_type() -> int ensures result == 1 = 1;
fn wasm_sec_function() -> int ensures result == 3 = 3;
fn wasm_sec_memory() -> int ensures result == 5 = 5;
fn wasm_sec_export() -> int ensures result == 7 = 7;
fn wasm_sec_code() -> int ensures result == 10 = 10;

// Export kinds
fn wasm_export_func() -> int ensures result == 0 = 0;
fn wasm_export_mem() -> int ensures result == 2 = 2;

// Value & block types
fn wasm_type_i32() -> int ensures result == 127 = 127;   // 0x7F
fn wasm_type_i64() -> int ensures result == 126 = 126;   // 0x7E
fn wasm_type_void() -> int ensures result == 64 = 64;    // 0x40
fn wasm_type_func() -> int ensures result == 96 = 96;    // 0x60

// Structured control flow & calls
fn wasm_op_block() -> int ensures result == 2 = 2;       // 0x02
fn wasm_op_loop() -> int ensures result == 3 = 3;        // 0x03
fn wasm_op_if() -> int ensures result == 4 = 4;          // 0x04
fn wasm_op_else() -> int ensures result == 5 = 5;        // 0x05
fn wasm_op_end() -> int ensures result == 11 = 11;       // 0x0B
fn wasm_op_br() -> int ensures result == 12 = 12;        // 0x0C
fn wasm_op_br_if() -> int ensures result == 13 = 13;     // 0x0D
fn wasm_op_return() -> int ensures result == 15 = 15;    // 0x0F
fn wasm_op_call() -> int ensures result == 16 = 16;      // 0x10

// Locals & linear memory
fn wasm_op_local_get() -> int ensures result == 32 = 32; // 0x20
fn wasm_op_local_set() -> int ensures result == 33 = 33; // 0x21
fn wasm_op_local_tee() -> int ensures result == 34 = 34; // 0x22
fn wasm_op_i32_load() -> int ensures result == 40 = 40;  // 0x28
fn wasm_op_i32_store() -> int ensures result == 54 = 54; // 0x36

// Constants
fn wasm_op_i32_const() -> int ensures result == 65 = 65; // 0x41
fn wasm_op_i64_const() -> int ensures result == 66 = 66; // 0x42

// i32 comparisons
fn wasm_op_i32_eqz() -> int ensures result == 69 = 69;   // 0x45
fn wasm_op_i32_eq() -> int ensures result == 70 = 70;    // 0x46
fn wasm_op_i32_lt_s() -> int ensures result == 72 = 72;  // 0x48
fn wasm_op_i32_gt_s() -> int ensures result == 74 = 74;  // 0x4A
fn wasm_op_i32_le_s() -> int ensures result == 76 = 76;  // 0x4C
fn wasm_op_i32_ge_s() -> int ensures result == 78 = 78;  // 0x4E

// i32 arithmetic
fn wasm_op_i32_add() -> int ensures result == 106 = 106; // 0x6A
fn wasm_op_i32_sub() -> int ensures result == 107 = 107; // 0x6B
fn wasm_op_i32_mul() -> int ensures result == 108 = 108; // 0x6C
fn wasm_op_i32_div_s() -> int ensures result == 109 = 109; // 0x6D

// i64 arithmetic
fn wasm_op_i64_add() -> int ensures result == 124 = 124; // 0x7C
fn wasm_op_i64_sub() -> int ensures result == 125 = 125; // 0x7D
fn wasm_op_i64_mul() -> int ensures result == 126 = 126; // 0x7E
fn wasm_op_i64_div_s() -> int ensures result == 127 = 127; // 0x7F

// Single-byte vs two-byte ULEB128 byte length (for n in 0..16383)
fn wasm_uleb128_len(n:int) -> int
  requires n >= 0 && n <= 16383
  = n < 128 ? 1 : 2;
