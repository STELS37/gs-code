// Canonical GS Standard Library: std/target_layout (ABI v1)
// Pure-GS multi-arch binary layout emitter & fail-closed validator.
// Builds on std/target_abi.gs (f771e5f15) and std/target_header.gs (de1e2d34f6e5):
//   1 = x86_64-linux  (ELF64, page=4096,  ehsize=64, phent=56, shent=64, base_vaddr=0x400000)
//   2 = aarch64-linux (ELF64, page=4096,  ehsize=64, phent=56, shent=64, base_vaddr=0x400000)
//   3 = wasm32-wasi   (WASM,  page=65536, ehsize=8,  phent=0,  shent=0,  sections: 1,3,7,10)
//
// Invariants:
//   - Zero `%` and zero `/` integer operators (gs-code native-linux safe).
//   - Zero-libc pure-GS (INTERP=0 DYN_SEC=0 NEEDED=0).
//   - 0 duplicate fn names across std/*.gs, max_arity <= 6.
//
// Error codes (fail-closed):
//   0   = OK
//   101 = unknown target_id (expected 1..3)
//   102 = invalid segment/section size (negative or out of range)
//   103 = alignment violation (zero, non-power-of-two, or unsupported)
//   104 = p_memsz < p_filesz violation
//   105 = p_offset != p_vaddr (mod p_align) congruence violation
//   106 = invalid PT_LOAD p_flags (expected 1..7)
//   107 = format mismatch (ELF64 op on WASM target)
//   108 = offset/vaddr overflow or negative value (> 2147483647)
//   109 = invalid WASM section id (expected 1, 3, 7, 10)
//   110 = LEB128 value out of range (expected 0..268435455)
//   111 = ABI/header chain round-trip mismatch
//   112 = invalid ELF64 segment p_type (expected PT_LOAD=1)
//   113 = overlapping or non-monotonic segment offset
//   201 = unknown op

/// [target layout] std target layout is elf64. Params: (target_id). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_is_elf64(target_id: int) -> int =
  ((target_id == 1) || (target_id == 2)) ? 1 : 0;

/// [target layout] std target layout elf default vaddr. Params: (target_id). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_elf_default_vaddr(target_id: int) -> int =
  (std_target_layout_is_elf64(target_id) == 1) ? 4194304 : 0;

/// [target layout] std target layout header end. Params: (target_id, phnum). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_header_end(target_id: int, phnum: int) -> int =
  ((((target_id) >= 1) && ((target_id) <= 3) ? 1 : 0) == 0) ? -1 :
  (target_id == 3) ? ((phnum == 0) ? 8 : -1) :
  ((phnum < 0) || (phnum > 64)) ? -1 : (64 + phnum * 56);

/// [target layout] std target layout is pow2 align. Params: (align). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_is_pow2_align(align: int) -> int =
  ((align == 1) || (align == 2) || (align == 4) || (align == 8) ||
   (align == 16) || (align == 64) || (align == 4096) || (align == 65536)) ? 1 : 0;

// Subtraction-cascade x mod 65536 for 0 <= x <= 2147483647 (zero `%`/`/`).
/// [target layout] std target layout mod 65536. Params: (x). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_mod_65536(x: int) -> int =
  let r14 = (x >= 1073741824) ? (x - 1073741824) : x in
  let r13 = (r14 >= 536870912) ? (r14 - 536870912) : r14 in
  let r12 = (r13 >= 268435456) ? (r13 - 268435456) : r13 in
  let r11 = (r12 >= 134217728) ? (r12 - 134217728) : r12 in
  let r10 = (r11 >= 67108864) ? (r11 - 67108864) : r11 in
  let r9  = (r10 >= 33554432) ? (r10 - 33554432) : r10 in
  let r8  = (r9  >= 16777216) ? (r9  - 16777216) : r9  in
  let r7  = (r8  >= 8388608)  ? (r8  - 8388608)  : r8  in
  let r6  = (r7  >= 4194304)  ? (r7  - 4194304)  : r7  in
  let r5  = (r6  >= 2097152)  ? (r6  - 2097152)  : r6  in
  let r4  = (r5  >= 1048576)  ? (r5  - 1048576)  : r5  in
  let r3  = (r4  >= 524288)   ? (r4  - 524288)   : r4  in
  let r2  = (r3  >= 262144)   ? (r3  - 262144)   : r3  in
  let r1  = (r2  >= 131072)   ? (r2  - 131072)   : r2  in
  (r1 >= 65536) ? (r1 - 65536) : r1;

// Subtraction-cascade x mod 4096 via mod_65536 (zero `%`/`/`).
/// [target layout] std target layout mod 4096. Params: (x). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_mod_4096(x: int) -> int =
  let m = std_target_layout_mod_65536(x) in
  let r3 = (m  >= 32768) ? (m  - 32768) : m  in
  let r2 = (r3 >= 16384) ? (r3 - 16384) : r3 in
  let r1 = (r2 >= 8192)  ? (r2 - 8192)  : r2 in
  (r1 >= 4096) ? (r1 - 4096) : r1;

// Subtraction-cascade remainder for small power-of-2 divisors dividing 4096.
/// [target layout] std target layout mod small. Params: (x, u). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_mod_small(x: int, u: int) -> int =
  let m = std_target_layout_mod_4096(x) in
  let s1 = (m  >= u * 2048) ? (m  - u * 2048) : m  in
  let s2 = (s1 >= u * 1024) ? (s1 - u * 1024) : s1 in
  let s3 = (s2 >= u * 512)  ? (s2 - u * 512)  : s2 in
  let s4 = (s3 >= u * 256)  ? (s3 - u * 256)  : s3 in
  let s5 = (s4 >= u * 128)  ? (s4 - u * 128)  : s4 in
  let s6 = (s5 >= u * 64)   ? (s5 - u * 64)   : s5 in
  let s7 = (s6 >= u * 32)   ? (s6 - u * 32)   : s6 in
  let s8 = (s7 >= u * 16)   ? (s7 - u * 16)   : s7 in
  let s9 = (s8 >= u * 8)    ? (s8 - u * 8)    : s8 in
  let s10 = (s9 >= u * 4)   ? (s9 - u * 4)    : s9 in
  let s11 = (s10 >= u * 2)  ? (s10 - u * 2)   : s10 in
  (s11 >= u) ? (s11 - u) : s11;

/// [target layout] std target layout mod align. Params: (val, align). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_mod_align(val: int, align: int) -> int =
  (val < 0) ? -1 :
  (align == 1) ? 0 :
  (align == 65536) ? std_target_layout_mod_65536(val) :
  (align == 4096)  ? std_target_layout_mod_4096(val) :
  (std_target_layout_is_pow2_align(align) == 1) ? std_target_layout_mod_small(val, align) : -1;

/// [target layout] std target layout align up. Params: (val, align). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_align_up(val: int, align: int) -> int =
  (val < 0 || val > 2147483647) ? -1 :
  (std_target_layout_is_pow2_align(align) == 0) ? -1 :
  let rem = std_target_layout_mod_align(val, align) in
  let out = (rem == 0) ? val : (val + (align - rem)) in
  ((out < val) || (out > 2147483647)) ? -1 : out;

// Exact integer division by 128 via subtraction cascade for 0 <= x <= 268435455.
/// [target layout] std target layout div 128. Params: (x). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_div_128(x: int) -> int =
  let q20 = (x >= 134217728) ? 1048576 : 0 in
  let r20 = (x >= 134217728) ? (x - 134217728) : x in
  let q19 = (r20 >= 67108864) ? 524288 : 0 in
  let r19 = (r20 >= 67108864) ? (r20 - 67108864) : r20 in
  let q18 = (r19 >= 33554432) ? 262144 : 0 in
  let r18 = (r19 >= 33554432) ? (r19 - 33554432) : r19 in
  let q17 = (r18 >= 16777216) ? 131072 : 0 in
  let r17 = (r18 >= 16777216) ? (r18 - 16777216) : r18 in
  let q16 = (r17 >= 8388608) ? 65536 : 0 in
  let r16 = (r17 >= 8388608) ? (r17 - 8388608) : r17 in
  let q15 = (r16 >= 4194304) ? 32768 : 0 in
  let r15 = (r16 >= 4194304) ? (r16 - 4194304) : r16 in
  let q14 = (r15 >= 2097152) ? 16384 : 0 in
  let r14 = (r15 >= 2097152) ? (r15 - 2097152) : r15 in
  let q13 = (r14 >= 1048576) ? 8192 : 0 in
  let r13 = (r14 >= 1048576) ? (r14 - 1048576) : r14 in
  let q12 = (r13 >= 524288) ? 4096 : 0 in
  let r12 = (r13 >= 524288) ? (r13 - 524288) : r13 in
  let q11 = (r12 >= 262144) ? 2048 : 0 in
  let r11 = (r12 >= 262144) ? (r12 - 262144) : r12 in
  let q10 = (r11 >= 131072) ? 1024 : 0 in
  let r10 = (r11 >= 131072) ? (r11 - 131072) : r11 in
  let q9  = (r10 >= 65536) ? 512 : 0 in
  let r9  = (r10 >= 65536) ? (r10 - 65536) : r10 in
  let q8  = (r9  >= 32768) ? 256 : 0 in
  let r8  = (r9  >= 32768) ? (r9  - 32768) : r9  in
  let q7  = (r8  >= 16384) ? 128 : 0 in
  let r7  = (r8  >= 16384) ? (r8  - 16384) : r8  in
  let q6  = (r7  >= 8192)  ? 64  : 0 in
  let r6  = (r7  >= 8192)  ? (r7  - 8192)  : r7  in
  let q5  = (r6  >= 4096)  ? 32  : 0 in
  let r5  = (r6  >= 4096)  ? (r6  - 4096)  : r6  in
  let q4  = (r5  >= 2048)  ? 16  : 0 in
  let r4  = (r5  >= 2048)  ? (r5  - 2048)  : r5  in
  let q3  = (r4  >= 1024)  ? 8   : 0 in
  let r3  = (r4  >= 1024)  ? (r4  - 1024)  : r4  in
  let q2  = (r3  >= 512)   ? 4   : 0 in
  let r2  = (r3  >= 512)   ? (r3  - 512)   : r3  in
  let q1  = (r2  >= 256)   ? 2   : 0 in
  let r1  = (r2  >= 256)   ? (r2  - 256)   : r2  in
  let q0  = (r1  >= 128)   ? 1   : 0 in
  q20 + q19 + q18 + q17 + q16 + q15 + q14 + q13 + q12 + q11 +
  q10 + q9 + q8 + q7 + q6 + q5 + q4 + q3 + q2 + q1 + q0;

/// [target layout] std target layout elf validate phdr. Params: (target_id, p_type, p_flags, p_offset, p_vaddr, p_align). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_elf_validate_phdr(target_id: int, p_type: int, p_flags: int, p_offset: int, p_vaddr: int, p_align: int) -> int =
  ((((target_id) >= 1) && ((target_id) <= 3) ? 1 : 0) == 0) ? 101 :
  (std_target_layout_is_elf64(target_id) == 0) ? 107 :
  (p_type != 1) ? 112 :
  ((p_flags < 1) || (p_flags > 7)) ? 106 :
  ((p_offset < 0) || (p_offset > 2147483647) || (p_vaddr < 0) || (p_vaddr > 2147483647)) ? 108 :
  (std_target_layout_is_pow2_align(p_align) == 0) ? 103 :
  (std_target_layout_mod_align(p_offset, p_align) != std_target_layout_mod_align(p_vaddr, p_align)) ? 105 : 0;

/// [target layout] std target layout elf validate sizes. Params: (p_filesz, p_memsz, p_offset, p_vaddr). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_elf_validate_sizes(p_filesz: int, p_memsz: int, p_offset: int, p_vaddr: int) -> int =
  ((p_filesz < 0) || (p_memsz < 0)) ? 102 :
  (p_memsz < p_filesz) ? 104 :
  ((p_offset < 0) || (p_vaddr < 0)) ? 108 :
  (((p_offset + p_filesz) > 2147483647) || ((p_vaddr + p_memsz) > 2147483647)) ? 108 : 0;

/// [target layout] std target layout elf check no overlap. Params: (seg1_off, seg1_sz, seg2_off, seg2_sz). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_elf_check_no_overlap(seg1_off: int, seg1_sz: int, seg2_off: int, seg2_sz: int) -> int =
  ((seg1_off < 0) || (seg1_sz < 0) || (seg2_off < 0) || (seg2_sz < 0)) ? 102 :
  (seg2_off < (seg1_off + seg1_sz)) ? 113 : 0;

/// [target layout] std target layout elf seg vaddr. Params: (base_vaddr, p_offset). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_elf_seg_vaddr(base_vaddr: int, p_offset: int) -> int =
  ((base_vaddr < 0) || (p_offset < 0) || ((base_vaddr + p_offset) > 2147483647)) ? -1 :
  (base_vaddr + p_offset);

/// [target layout] std target layout elf total image size. Params: (header_end, text_sz, data_filesz, page_align). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_elf_total_image_size(header_end: int, text_sz: int, data_filesz: int, page_align: int) -> int =
  ((header_end < 0) || (text_sz < 0) || (data_filesz < 0)) ? -1 :
  (std_target_layout_is_pow2_align(page_align) == 0) ? -1 :
  let text_off = std_target_layout_align_up(header_end, page_align) in
  (text_off < 0) ? -1 :
  let data_off = std_target_layout_align_up(text_off + text_sz, page_align) in
  (data_off < 0) ? -1 :
  let total = data_off + data_filesz in
  (total > 2147483647) ? -1 : total;

// Unsigned LEB128 size and byte encoder (0..268435455, zero `%`/`/`).
/// [target layout] std target layout uleb128 size. Params: (val). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_uleb128_size(val: int) -> int =
  ((val < 0) || (val > 268435455)) ? -1 :
  (val < 128) ? 1 :
  (val < 16384) ? 2 :
  (val < 2097152) ? 3 : 4;

/// [target layout] std target layout uleb128 byte. Params: (val, byte_idx). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_uleb128_byte(val: int, byte_idx: int) -> int =
  ((val < 0) || (val > 268435455)) ? -1 :
  ((byte_idx < 0) || (byte_idx >= std_target_layout_uleb128_size(val))) ? -1 :
  let q0 = std_target_layout_div_128(val) in
  let b0 = val - q0 * 128 in
  (byte_idx == 0) ? ((q0 > 0) ? (b0 + 128) : b0) :
  let q1 = std_target_layout_div_128(q0) in
  let b1 = q0 - q1 * 128 in
  (byte_idx == 1) ? ((q1 > 0) ? (b1 + 128) : b1) :
  let q2 = std_target_layout_div_128(q1) in
  let b2 = q1 - q2 * 128 in
  (byte_idx == 2) ? ((q2 > 0) ? (b2 + 128) : b2) :
  let q3 = std_target_layout_div_128(q2) in
  let b3 = q2 - q3 * 128 in
  b3;

// WASM section table helpers: Type(1), Function(3), Export(7), Code(10).
/// [target layout] std target layout wasm section id valid. Params: (sec_id). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_wasm_section_id_valid(sec_id: int) -> int =
  ((sec_id == 1) || (sec_id == 3) || (sec_id == 7) || (sec_id == 10)) ? 1 : 0;

/// [target layout] std target layout wasm section total size. Params: (sec_id, payload_len). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_wasm_section_total_size(sec_id: int, payload_len: int) -> int =
  (std_target_layout_wasm_section_id_valid(sec_id) == 0) ? -1 :
  ((payload_len < 0) || (payload_len > 268435455)) ? -1 :
  (1 + std_target_layout_uleb128_size(payload_len) + payload_len);

/// [target layout] std target layout wasm module size. Params: (type_len, func_len, export_len, code_len). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_wasm_module_size(type_len: int, func_len: int, export_len: int, code_len: int) -> int =
  let s1 = std_target_layout_wasm_section_total_size(1, type_len) in
  let s3 = std_target_layout_wasm_section_total_size(3, func_len) in
  let s7 = std_target_layout_wasm_section_total_size(7, export_len) in
  let s10 = std_target_layout_wasm_section_total_size(10, code_len) in
  ((s1 < 0) || (s3 < 0) || (s7 < 0) || (s10 < 0)) ? -1 :
  (8 + s1 + s3 + s7 + s10);

// Full chain round-trip validator: target_abi.gs -> target_header.gs -> target_layout.gs.
/// [target layout] std target layout check chain. Params: (target_id, abi_page, hdr_ehsize, hdr_phent, hdr_shent). Returns: int (negative/non-zero signals contract error).
fn std_target_layout_check_chain(target_id: int, abi_page: int, hdr_ehsize: int, hdr_phent: int, hdr_shent: int) -> int =
  ((((target_id) >= 1) && ((target_id) <= 3) ? 1 : 0) == 0) ? 101 :
  (abi_page != ((target_id) == 1 ? 4096 : ((target_id) == 2 ? 4096 : ((target_id) == 3 ? 65536 : 0)))) ? 111 :
  (std_target_layout_is_elf64(target_id) == 1) ?
    (((hdr_ehsize == 64) && (hdr_phent == 56) && (hdr_shent == 64)) ? 0 : 111) :
    (((hdr_ehsize == 8) && (hdr_phent == 0) && (hdr_shent == 0)) ? 0 : 111);

// CLI / ABI v1 entrypoint (<=6 args):
//   op=0:  check_chain(target_id, abi_page, hdr_ehsize, hdr_phent, hdr_shent)
//   op=1:  page_size(target_id)
//   op=2:  header_end(target_id, phnum)
//   op=3:  align_up(val, align)
//   op=4:  elf_default_vaddr(target_id)
//   op=5:  elf_validate_phdr(target_id, p_type, p_flags, p_offset, p_vaddr, page_size(target_id))
//   op=6:  elf_validate_phdr(target_id, 1, p_flags, p_offset, p_vaddr, p_align)
//   op=7:  elf_validate_sizes(p_filesz, p_memsz, p_offset, p_vaddr)
//   op=8:  elf_check_no_overlap(seg1_off, seg1_sz, seg2_off, seg2_sz)
//   op=9:  elf_total_image_size(header_end, text_sz, data_filesz, page_align)
//   op=10: uleb128_size(val)
//   op=11: uleb128_byte(val, byte_idx)
//   op=12: wasm_section_total_size(sec_id, payload_len)
//   op=13: wasm_module_size(type_len, func_len, export_len, code_len)
//   op=14: elf_seg_vaddr(base_vaddr, p_offset)
//   op=15: is_pow2_align(align)
//   op=16: mod_align(val, align)
/// [target layout] main. Params: (op, a, b, c, d, e). Returns: int (negative/non-zero signals contract error).
effect(pure) fn main(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 0)  ? std_target_layout_check_chain(a, b, c, d, e) :
  (op == 1)  ? ((a) == 1 ? 4096 : ((a) == 2 ? 4096 : ((a) == 3 ? 65536 : 0))) :
  (op == 2)  ? std_target_layout_header_end(a, b) :
  (op == 3)  ? std_target_layout_align_up(a, b) :
  (op == 4)  ? std_target_layout_elf_default_vaddr(a) :
  (op == 5)  ? std_target_layout_elf_validate_phdr(a, b, c, d, e, ((a) == 1 ? 4096 : ((a) == 2 ? 4096 : ((a) == 3 ? 65536 : 0)))) :
  (op == 6)  ? std_target_layout_elf_validate_phdr(a, 1, b, c, d, e) :
  (op == 7)  ? std_target_layout_elf_validate_sizes(a, b, c, d) :
  (op == 8)  ? std_target_layout_elf_check_no_overlap(a, b, c, d) :
  (op == 9)  ? std_target_layout_elf_total_image_size(a, b, c, d) :
  (op == 10) ? std_target_layout_uleb128_size(a) :
  (op == 11) ? std_target_layout_uleb128_byte(a, b) :
  (op == 12) ? std_target_layout_wasm_section_total_size(a, b) :
  (op == 13) ? std_target_layout_wasm_module_size(a, b, c, d) :
  (op == 14) ? std_target_layout_elf_seg_vaddr(a, b) :
  (op == 15) ? std_target_layout_is_pow2_align(a) :
  (op == 16) ? std_target_layout_mod_align(a, b) : 201;
