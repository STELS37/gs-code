// Canonical GS Standard Library: std/target_abi (ABI v1)
// Pure-GS multi-arch target descriptor & fail-closed validation contract.
// Supported targets:
//   1 = x86_64-linux  (ptr=64, LE=1, conv=1 SYSV_SYSCALL_RAX,     align=16, hw_reg_args=6, e_machine=62,  page=4096)
//   2 = aarch64-linux (ptr=64, LE=1, conv=2 AAPCS64_SVC_X8,       align=16, hw_reg_args=8, e_machine=183, page=4096)
//   3 = wasm32-wasi   (ptr=32, LE=1, conv=3 WASI_PREVIEW1_IMPORT, align=8,  hw_reg_args=0, e_machine=0,   page=65536)
//
// Contract: 0 duplicate function names across std/*.gs, <=6 args per function, zero-libc pure-GS.
//
// Error codes (fail-closed):
//   0   = OK
//   101 = unknown target_id (expected 1..3)
//   102 = pointer width mismatch
//   103 = endianness mismatch (1=little-endian)
//   104 = syscall/host convention mismatch
//   105 = alignment violation (invalid, non-power-of-two, or exceeds target alignment)
//   106 = argument count violation (argc < 0 or argc > GS ABI v1 cap 6)
//   201 = unknown op

/// [target abi] std target abi is valid. Params: (target_id). Returns: int (negative/non-zero signals contract error).
fn std_target_abi_is_valid(target_id: int) -> int =
  ((target_id >= 1) && (target_id <= 3)) ? 1 : 0;

/// [target abi] std target abi pointer width. Params: (target_id). Returns: int (negative/non-zero signals contract error).
fn std_target_abi_pointer_width(target_id: int) -> int =
  (target_id == 1) ? 64 :
  (target_id == 2) ? 64 :
  (target_id == 3) ? 32 : 0;

/// [target abi] std target abi endianness. Params: (target_id). Returns: int (negative/non-zero signals contract error).
fn std_target_abi_endianness(target_id: int) -> int =
  (target_id == 1) ? 1 :
  (target_id == 2) ? 1 :
  (target_id == 3) ? 1 : 0;

/// [target abi] std target abi syscall conv. Params: (target_id). Returns: int (negative/non-zero signals contract error).
fn std_target_abi_syscall_conv(target_id: int) -> int =
  (target_id == 1) ? 1 :
  (target_id == 2) ? 2 :
  (target_id == 3) ? 3 : 0;

/// [target abi] std target abi alignment. Params: (target_id). Returns: int (negative/non-zero signals contract error).
fn std_target_abi_alignment(target_id: int) -> int =
  (target_id == 1) ? 16 :
  (target_id == 2) ? 16 :
  (target_id == 3) ? 8 : 0;

/// [target abi] std target abi max reg args. Params: (target_id). Returns: int (negative/non-zero signals contract error).
fn std_target_abi_max_reg_args(target_id: int) -> int =
  (target_id == 1) ? 6 :
  (target_id == 2) ? 8 :
  (target_id == 3) ? 0 : -1;

/// [target abi] std target abi elf machine. Params: (target_id). Returns: int (negative/non-zero signals contract error).
fn std_target_abi_elf_machine(target_id: int) -> int =
  (target_id == 1) ? 62 :
  (target_id == 2) ? 183 :
  (target_id == 3) ? 0 : -1;

/// [target abi] std target abi page size. Params: (target_id). Returns: int (negative/non-zero signals contract error).
fn std_target_abi_page_size(target_id: int) -> int =
  (target_id == 1) ? 4096 :
  (target_id == 2) ? 4096 :
  (target_id == 3) ? 65536 : 0;

/// [target abi] std target abi gs arg cap. Params: (target_id). Returns: int (negative/non-zero signals contract error).
fn std_target_abi_gs_arg_cap(target_id: int) -> int =
  (std_target_abi_is_valid(target_id) == 1) ? 6 : 0;

/// [target abi] std target abi is pow2 pos. Params: (v). Returns: int (negative/non-zero signals contract error).
fn std_target_abi_is_pow2_pos(v: int) -> int =
  ((v == 1) || (v == 2) || (v == 4) || (v == 8) || (v == 16)) ? 1 : 0;

/// [target abi] std target abi check align. Params: (target_id, align_bytes). Returns: int (negative/non-zero signals contract error).
fn std_target_abi_check_align(target_id: int, align_bytes: int) -> int =
  (std_target_abi_is_valid(target_id) == 0) ? 101 :
  (std_target_abi_is_pow2_pos(align_bytes) == 0) ? 105 :
  (align_bytes > std_target_abi_alignment(target_id)) ? 105 : 0;

/// [target abi] std target abi check args. Params: (target_id, argc). Returns: int (negative/non-zero signals contract error).
fn std_target_abi_check_args(target_id: int, argc: int) -> int =
  (std_target_abi_is_valid(target_id) == 0) ? 101 :
  ((argc < 0) || (argc > std_target_abi_gs_arg_cap(target_id))) ? 106 : 0;

// Full fail-closed ABI descriptor validation.
// align_and_argc packs align_bytes * 100 + argc so total scalar arguments stay <= 6.
/// [target abi] std target abi validate. Params: (target_id, ptr_bits, endian, conv, align_and_argc). Returns: int (negative/non-zero signals contract error).
fn std_target_abi_validate(target_id: int, ptr_bits: int, endian: int, conv: int, align_and_argc: int) -> int =
  let align_bytes = align_and_argc / 100 in
  let argc = align_and_argc % 100 in
  (std_target_abi_is_valid(target_id) == 0) ? 101 :
  (ptr_bits != std_target_abi_pointer_width(target_id)) ? 102 :
  (endian != std_target_abi_endianness(target_id)) ? 103 :
  (conv != std_target_abi_syscall_conv(target_id)) ? 104 :
  (std_target_abi_check_align(target_id, align_bytes) != 0) ? 105 :
  (std_target_abi_check_args(target_id, argc) != 0) ? 106 : 0;

// CLI / ABI v1 entrypoint (<=6 args):
//   op=0:  validate(target_id, ptr_bits, endian, conv, align*100 + argc)
//   op=1:  pointer_width(target_id)
//   op=2:  endianness(target_id)
//   op=3:  syscall_conv(target_id)
//   op=4:  alignment(target_id)
//   op=5:  max_reg_args(target_id)
//   op=6:  elf_machine(target_id)
//   op=7:  page_size(target_id)
//   op=8:  gs_arg_cap(target_id)
//   op=9:  check_align(target_id, align_bytes)
//   op=10: check_args(target_id, argc)
/// [target abi] main. Params: (op, a, b, c, d, e). Returns: int (negative/non-zero signals contract error).
effect(pure) fn main(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 0) ? std_target_abi_validate(a, b, c, d, e) :
  (op == 1) ? std_target_abi_pointer_width(a) :
  (op == 2) ? std_target_abi_endianness(a) :
  (op == 3) ? std_target_abi_syscall_conv(a) :
  (op == 4) ? std_target_abi_alignment(a) :
  (op == 5) ? std_target_abi_max_reg_args(a) :
  (op == 6) ? std_target_abi_elf_machine(a) :
  (op == 7) ? std_target_abi_page_size(a) :
  (op == 8) ? std_target_abi_gs_arg_cap(a) :
  (op == 9) ? std_target_abi_check_align(a, b) :
  (op == 10) ? std_target_abi_check_args(a, b) : 201;
