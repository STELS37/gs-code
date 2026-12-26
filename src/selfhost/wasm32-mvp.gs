// WebAssembly 1.0 MVP (wasm32) minimal module header & emitter scaffold.
// Pure design constants, section IDs, value types, and i32 arithmetic opcodes.

fn wasm_magic0() -> int ensures result == 0 = 0;      // 0x00
fn wasm_magic1() -> int ensures result == 97 = 97;    // 'a'
fn wasm_magic2() -> int ensures result == 115 = 115;  // 's'
fn wasm_magic3() -> int ensures result == 109 = 109;  // 'm'
fn wasm_version() -> int ensures result == 1 = 1;     // v1 (01 00 00 00)

// Section IDs
fn wasm_sec_type() -> int ensures result == 1 = 1;
fn wasm_sec_function() -> int ensures result == 3 = 3;
fn wasm_sec_export() -> int ensures result == 7 = 7;
fn wasm_sec_code() -> int ensures result == 10 = 10;

// Value & function types
fn wasm_type_i32() -> int ensures result == 127 = 127;  // 0x7F
fn wasm_type_i64() -> int ensures result == 126 = 126;  // 0x7E
fn wasm_type_func() -> int ensures result == 96 = 96;   // 0x60

// Core MVP opcodes
fn wasm_op_end() -> int ensures result == 11 = 11;        // 0x0B
fn wasm_op_local_get() -> int ensures result == 32 = 32;  // 0x20
fn wasm_op_i32_const() -> int ensures result == 65 = 65;  // 0x41
fn wasm_op_i32_add() -> int ensures result == 106 = 106;  // 0x6A
fn wasm_op_i32_sub() -> int ensures result == 107 = 107;  // 0x6B
fn wasm_op_i32_mul() -> int ensures result == 108 = 108;  // 0x6C

fn wasm_header_bytes() -> ints
  ensures result == ints(0, 97, 115, 109, 1, 0, 0, 0);
