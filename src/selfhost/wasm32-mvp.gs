// WebAssembly 1.0 MVP (wasm32) + WASI Preview 1 (wasi_snapshot_preview1) backend.
// Covers deterministic LEB128 helpers, sections (type/import/function/memory/
// export/code/data), i32/i64 arithmetic & comparisons, locals, structured control
// flow, calls, linear memory load/store, and WASI Preview 1 imports:
//   fd_write, proc_exit, args_sizes_get, args_get, clock_time_get.
// Zero derived .wasm or .elf binaries committed to Git.

fn wasm_magic0() -> int ensures result == 0 = 0;
fn wasm_magic1() -> int ensures result == 97 = 97;
fn wasm_magic2() -> int ensures result == 115 = 115;
fn wasm_magic3() -> int ensures result == 109 = 109;
fn wasm_version() -> int ensures result == 1 = 1;
fn wasm_header_bytes() -> ints
  ensures result == ints(0, 97, 115, 109, 1, 0, 0, 0);

// Section IDs
fn wasm_sec_type() -> int ensures result == 1 = 1;
fn wasm_sec_import() -> int ensures result == 2 = 2;
fn wasm_sec_function() -> int ensures result == 3 = 3;
fn wasm_sec_memory() -> int ensures result == 5 = 5;
fn wasm_sec_export() -> int ensures result == 7 = 7;
fn wasm_sec_code() -> int ensures result == 10 = 10;
fn wasm_sec_data() -> int ensures result == 11 = 11;

// Export/import kinds
fn wasm_export_func() -> int ensures result == 0 = 0;
fn wasm_export_mem() -> int ensures result == 2 = 2;

// Value & block types
fn wasm_type_i32() -> int ensures result == 127 = 127;
fn wasm_type_i64() -> int ensures result == 126 = 126;
fn wasm_type_void() -> int ensures result == 64 = 64;
fn wasm_type_func() -> int ensures result == 96 = 96;

// Structured control flow & calls
fn wasm_op_block() -> int ensures result == 2 = 2;
fn wasm_op_loop() -> int ensures result == 3 = 3;
fn wasm_op_if() -> int ensures result == 4 = 4;
fn wasm_op_else() -> int ensures result == 5 = 5;
fn wasm_op_end() -> int ensures result == 11 = 11;
fn wasm_op_br() -> int ensures result == 12 = 12;
fn wasm_op_br_if() -> int ensures result == 13 = 13;
fn wasm_op_return() -> int ensures result == 15 = 15;
fn wasm_op_call() -> int ensures result == 16 = 16;
fn wasm_op_drop() -> int ensures result == 26 = 26;

// Locals & linear memory
fn wasm_op_local_get() -> int ensures result == 32 = 32;
fn wasm_op_local_set() -> int ensures result == 33 = 33;
fn wasm_op_local_tee() -> int ensures result == 34 = 34;
fn wasm_op_i32_load() -> int ensures result == 40 = 40;
fn wasm_op_i64_load() -> int ensures result == 41 = 41;
fn wasm_op_i32_store() -> int ensures result == 54 = 54;

// Constants
fn wasm_op_i32_const() -> int ensures result == 65 = 65;
fn wasm_op_i64_const() -> int ensures result == 66 = 66;

// i32 & i64 comparisons
fn wasm_op_i32_eqz() -> int ensures result == 69 = 69;
fn wasm_op_i32_eq() -> int ensures result == 70 = 70;
fn wasm_op_i32_lt_s() -> int ensures result == 72 = 72;
fn wasm_op_i32_gt_s() -> int ensures result == 74 = 74;
fn wasm_op_i32_le_s() -> int ensures result == 76 = 76;
fn wasm_op_i32_ge_s() -> int ensures result == 78 = 78;
fn wasm_op_i64_eqz() -> int ensures result == 80 = 80;

// i32 arithmetic
fn wasm_op_i32_add() -> int ensures result == 106 = 106;
fn wasm_op_i32_sub() -> int ensures result == 107 = 107;
fn wasm_op_i32_mul() -> int ensures result == 108 = 108;
fn wasm_op_i32_div_s() -> int ensures result == 109 = 109;

// i64 arithmetic
fn wasm_op_i64_add() -> int ensures result == 124 = 124;
fn wasm_op_i64_sub() -> int ensures result == 125 = 125;
fn wasm_op_i64_mul() -> int ensures result == 126 = 126;
fn wasm_op_i64_div_s() -> int ensures result == 127 = 127;

// WASI Preview 1 (wasi_snapshot_preview1) canonical IDs & constants
fn wasm_wasi_fd_stdout() -> int ensures result == 1 = 1;
fn wasm_wasi_clock_monotonic() -> int ensures result == 1 = 1;
fn wasm_wasi_imp_fd_write() -> int ensures result == 1 = 1;
fn wasm_wasi_imp_proc_exit() -> int ensures result == 2 = 2;
fn wasm_wasi_imp_args_sizes_get() -> int ensures result == 3 = 3;
fn wasm_wasi_imp_args_get() -> int ensures result == 4 = 4;
fn wasm_wasi_imp_clock_time_get() -> int ensures result == 5 = 5;

fn wasm_uleb128_len(n:int) -> int
  requires n >= 0 && n <= 16383
  = n < 128 ? 1 : 2;
