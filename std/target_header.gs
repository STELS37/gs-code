// Canonical GS Standard Library: std/target_header (ABI v1)
// Pure-GS multi-arch binary header emitter & fail-closed validator contract.
// Complements std/target_abi.gs (f771e5f15) for:
//   1 = x86_64-linux  (ELF64, magic=0x464c457f "\x7fELF", class=2, LE=1, ver=1, type=2 ET_EXEC, EM_X86_64=62,  ehsize=64, phent=56, shent=64, page=4096,  align=16, ptr=64, conv=1)
//   2 = aarch64-linux (ELF64, magic=0x464c457f "\x7fELF", class=2, LE=1, ver=1, type=2 ET_EXEC, EM_AARCH64=183, ehsize=64, phent=56, shent=64, page=4096,  align=16, ptr=64, conv=2)
//   3 = wasm32-wasi   (WASM,  magic=0x6d736100 "\0asm",   class=1, LE=1, ver=1, type=0 MODULE,  e_machine=0,    ehsize=8,  phent=0,  shent=0,  page=65536, align=8,  ptr=32, conv=3)
//
// Invariants: zero-libc (INTERP=0 DYN_SEC=0 NEEDED=0), 0 duplicate fn names across std/*.gs, max_arity<=6.
//
// Error codes (fail-closed):
//   0   = OK
//   101 = unknown target_id (expected 1..3)
//   102 = magic mismatch
//   103 = class mismatch
//   104 = endianness mismatch (1=little-endian)
//   105 = version mismatch (1)
//   106 = e_machine mismatch
//   107 = header size mismatch
//   108 = phentsize / shentsize mismatch
//   109 = zero-libc invariant violation (INTERP/DYN_SEC/NEEDED must all be 0)
//   110 = e_type mismatch (2=ET_EXEC for ELF, 0 for WASM)
//   111 = ABI round-trip mismatch vs std/target_abi.gs
//   201 = unknown op

/// [target header] std target header format id. Params: (target_id). Returns: int (negative/non-zero signals contract error).
fn std_target_header_format_id(target_id: int) -> int =
  (target_id == 1) ? 1 :
  (target_id == 2) ? 1 :
  (target_id == 3) ? 2 : 0;

// Little-endian u32 magic:
//   ELF:  0x7f 0x45 0x4c 0x46 -> 0x464c457f = 1179403647
//   WASM: 0x00 0x61 0x73 0x6d -> 0x6d736100 = 1836278016
/// [target header] std target header magic u32. Params: (target_id). Returns: int (negative/non-zero signals contract error).
fn std_target_header_magic_u32(target_id: int) -> int =
  (target_id == 1) ? 1179403647 :
  (target_id == 2) ? 1179403647 :
  (target_id == 3) ? 1836278016 : 0;

/// [target header] std target header ei class. Params: (target_id). Returns: int (negative/non-zero signals contract error).
fn std_target_header_ei_class(target_id: int) -> int =
  (target_id == 1) ? 2 :
  (target_id == 2) ? 2 :
  (target_id == 3) ? 1 : 0;

/// [target header] std target header e type. Params: (target_id). Returns: int (negative/non-zero signals contract error).
fn std_target_header_e_type(target_id: int) -> int =
  (target_id == 1) ? 2 :
  (target_id == 2) ? 2 :
  (target_id == 3) ? 0 : -1;

/// [target header] std target header size. Params: (target_id). Returns: int (negative/non-zero signals contract error).
fn std_target_header_size(target_id: int) -> int =
  (target_id == 1) ? 64 :
  (target_id == 2) ? 64 :
  (target_id == 3) ? 8 : 0;

/// [target header] std target header phentsize. Params: (target_id). Returns: int (negative/non-zero signals contract error).
fn std_target_header_phentsize(target_id: int) -> int =
  (target_id == 1) ? 56 :
  (target_id == 2) ? 56 :
  (target_id == 3) ? 0 : -1;

/// [target header] std target header shentsize. Params: (target_id). Returns: int (negative/non-zero signals contract error).
fn std_target_header_shentsize(target_id: int) -> int =
  (target_id == 1) ? 64 :
  (target_id == 2) ? 64 :
  (target_id == 3) ? 0 : -1;

/// [target header] std target header check zero libc. Params: (interp, dyn_sec, needed). Returns: int (negative/non-zero signals contract error).
fn std_target_header_check_zero_libc(interp: int, dyn_sec: int, needed: int) -> int =
  ((interp == 0) && (dyn_sec == 0) && (needed == 0)) ? 0 : 109;

/// [target header] std target header validate core. Params: (target_id, magic_u32, class_id, endian, ver, e_machine). Returns: int (negative/non-zero signals contract error).
fn std_target_header_validate_core(target_id: int, magic_u32: int, class_id: int, endian: int, ver: int, e_machine: int) -> int =
  ((((target_id) >= 1) && ((target_id) <= 3) ? 1 : 0) == 0) ? 101 :
  (magic_u32 != std_target_header_magic_u32(target_id)) ? 102 :
  (class_id != std_target_header_ei_class(target_id)) ? 103 :
  (endian != (((target_id) == 1) || ((target_id) == 2) || ((target_id) == 3) ? 1 : 0)) ? 104 :
  (ver != (((target_id) == 1) || ((target_id) == 2) || ((target_id) == 3) ? 1 : 0)) ? 105 :
  (e_machine != ((target_id) == 1 ? 62 : ((target_id) == 2 ? 183 : ((target_id) == 3 ? 0 : -1)))) ? 106 : 0;

/// [target header] std target header validate layout. Params: (target_id, e_type, ehsize, phent, shent). Returns: int (negative/non-zero signals contract error).
fn std_target_header_validate_layout(target_id: int, e_type: int, ehsize: int, phent: int, shent: int) -> int =
  ((((target_id) >= 1) && ((target_id) <= 3) ? 1 : 0) == 0) ? 101 :
  (e_type != std_target_header_e_type(target_id)) ? 110 :
  (ehsize != std_target_header_size(target_id)) ? 107 :
  (phent != std_target_header_phentsize(target_id)) ? 108 :
  (shent != std_target_header_shentsize(target_id)) ? 108 : 0;

// Packed full validation (<= 6 scalar args):
//   class_ver_end   = class_id * 100 + ver * 10 + endian
//   sizes_packed    = ehsize * 10000 + phent * 100 + shent
//   zerolibc_packed = interp * 100 + dyn_sec * 10 + needed (must equal 0)
/// [target header] std target header validate full. Params: (target_id, magic_u32, e_machine, class_ver_end, sizes_packed, zerolibc_packed). Returns: int (negative/non-zero signals contract error).
fn std_target_header_validate_full(target_id: int, magic_u32: int, e_machine: int, class_ver_end: int, sizes_packed: int, zerolibc_packed: int) -> int =
  let class_id = class_ver_end / 100 in
  let rem1 = class_ver_end % 100 in
  let ver = rem1 / 10 in
  let endian = rem1 % 10 in
  let ehsize = sizes_packed / 10000 in
  let rem2 = sizes_packed % 10000 in
  let phent = rem2 / 100 in
  let shent = rem2 % 100 in
  let core_rc = std_target_header_validate_core(target_id, magic_u32, class_id, endian, ver, e_machine) in
  (core_rc != 0) ? core_rc :
  (ehsize != std_target_header_size(target_id)) ? 107 :
  (phent != std_target_header_phentsize(target_id)) ? 108 :
  (shent != std_target_header_shentsize(target_id)) ? 108 :
  (zerolibc_packed != 0) ? 109 : 0;

// Canonical header field emitter for cross-checking & round-trip with std/target_abi.gs.
//   field_idx: 0=magic, 1=class, 2=endian, 3=version, 4=e_type, 5=e_machine,
//              6=ehsize, 7=phentsize, 8=shentsize, 9=page_size, 10=align, 11=ptr_bits, 12=conv
/// [target header] std target header emit field. Params: (target_id, field_idx). Returns: int (negative/non-zero signals contract error).
fn std_target_header_emit_field(target_id: int, field_idx: int) -> int =
  ((((target_id) >= 1) && ((target_id) <= 3) ? 1 : 0) == 0) ? -1 :
  (field_idx == 0) ? std_target_header_magic_u32(target_id) :
  (field_idx == 1) ? std_target_header_ei_class(target_id) :
  (field_idx == 2) ? (((target_id) == 1) || ((target_id) == 2) || ((target_id) == 3) ? 1 : 0) :
  (field_idx == 3) ? (((target_id) == 1) || ((target_id) == 2) || ((target_id) == 3) ? 1 : 0) :
  (field_idx == 4) ? std_target_header_e_type(target_id) :
  (field_idx == 5) ? ((target_id) == 1 ? 62 : ((target_id) == 2 ? 183 : ((target_id) == 3 ? 0 : -1))) :
  (field_idx == 6) ? std_target_header_size(target_id) :
  (field_idx == 7) ? std_target_header_phentsize(target_id) :
  (field_idx == 8) ? std_target_header_shentsize(target_id) :
  (field_idx == 9) ? ((target_id == 3) ? 65536 : 4096) :
  (field_idx == 10) ? ((target_id == 3) ? 8 : 16) :
  (field_idx == 11) ? ((target_id == 3) ? 32 : 64) :
  (field_idx == 12) ? target_id : -1;

/// [target header] std target header check abi pair. Params: (target_id, ptr_bits, endian, conv, align_bytes, page_size). Returns: int (negative/non-zero signals contract error).
fn std_target_header_check_abi_pair(target_id: int, ptr_bits: int, endian: int, conv: int, align_bytes: int, page_size: int) -> int =
  ((((target_id) >= 1) && ((target_id) <= 3) ? 1 : 0) == 0) ? 101 :
  (ptr_bits != std_target_header_emit_field(target_id, 11)) ? 111 :
  (endian != std_target_header_emit_field(target_id, 2)) ? 111 :
  (conv != std_target_header_emit_field(target_id, 12)) ? 111 :
  (align_bytes != std_target_header_emit_field(target_id, 10)) ? 111 :
  (page_size != std_target_header_emit_field(target_id, 9)) ? 111 : 0;

// CLI / ABI v1 entrypoint (<=6 args):
//   op=0:  validate_core(target_id, magic_u32, class_id, endian, ver, e_machine)
//   op=1:  format_id(target_id)
//   op=2:  magic_u32(target_id)
//   op=3:  ei_class(target_id)
//   op=4:  endianness(target_id)
//   op=5:  version(target_id)
//   op=6:  e_type(target_id)
//   op=7:  e_machine(target_id)
//   op=8:  header_size(target_id)
//   op=9:  phentsize(target_id)
//   op=10: shentsize(target_id)
//   op=11: check_zero_libc(interp, dyn_sec, needed)
//   op=12: validate_layout(target_id, e_type, ehsize, phent, shent)
//   op=13: validate_full(target_id, magic_u32, e_machine, class_ver_end, sizes_packed, zerolibc_packed)
//   op=14: emit_field(target_id, field_idx)
//   op=15: check_abi_pair(target_id, ptr_bits, endian, conv, align_bytes, page_size)
/// [target header] main. Params: (op, a, b, c, d, e). Returns: int (negative/non-zero signals contract error).
effect(pure) fn main(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 0) ? std_target_header_validate_core(a, b, c, d, e, ((a) == 1 ? 62 : ((a) == 2 ? 183 : ((a) == 3 ? 0 : -1)))) :
  (op == 1) ? std_target_header_format_id(a) :
  (op == 2) ? std_target_header_magic_u32(a) :
  (op == 3) ? std_target_header_ei_class(a) :
  (op == 4) ? (((a) == 1) || ((a) == 2) || ((a) == 3) ? 1 : 0) :
  (op == 5) ? (((a) == 1) || ((a) == 2) || ((a) == 3) ? 1 : 0) :
  (op == 6) ? std_target_header_e_type(a) :
  (op == 7) ? ((a) == 1 ? 62 : ((a) == 2 ? 183 : ((a) == 3 ? 0 : -1))) :
  (op == 8) ? std_target_header_size(a) :
  (op == 9) ? std_target_header_phentsize(a) :
  (op == 10) ? std_target_header_shentsize(a) :
  (op == 11) ? std_target_header_check_zero_libc(a, b, c) :
  (op == 12) ? std_target_header_validate_layout(a, b, c, d, e) :
  (op == 13) ? std_target_header_validate_full(a, b, ((a) == 1 ? 62 : ((a) == 2 ? 183 : ((a) == 3 ? 0 : -1))), c, d, e) :
  (op == 14) ? std_target_header_emit_field(a, b) :
  (op == 15) ? std_target_header_check_abi_pair(a, b, c, d, e, std_target_header_emit_field(a, 9)) : 201;
