// Pure-GS machine-firmware verification, relocation & board-protocol core
// Extracted from gs-code/src/native-machine-firmware-verify.mjs (9,000 B, 146 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar

fn mfv_image_shape_ok(img_len: int, vector_bytes: int, img_even: int, inv_len: int, is_kernels_arr: int, is_bool_exit: int) -> int =
  (img_len <= vector_bytes) ? 0 :
    ((img_even != 1) ? 0 :
      ((inv_len < 1) ? 0 :
        ((is_kernels_arr != 1) ? 0 :
          ((is_bool_exit != 1) ? 0 : 1))));

fn mfv_result_bytes(inv_len: int, test_exit: int) -> int =
  (inv_len * 4) + ((test_exit == 1) ? 8 : 0);

fn mfv_result_overlap_ok(result_base: int, inv_len: int, test_exit: int, stack_top: int, stack_bytes: int) -> int =
  ((result_base + mfv_result_bytes(inv_len, test_exit)) <= (stack_top - stack_bytes)) ? 1 : 0;

fn mfv_reset_vector_ok(v0: int, v1: int, stack_top: int, vector_bytes: int) -> int =
  (v0 == stack_top) ? ((v1 == (vector_bytes + 1)) ? 1 : 0) : 0;

fn mfv_kernel_layout_ok(name_eq: int, offset: int, vector_bytes: int, off_even: int, bytes: int, bytes_even: int, img_len: int) -> int =
  (name_eq != 1) ? 0 :
    ((offset < vector_bytes) ? 0 :
      ((off_even != 1) ? 0 :
        ((bytes <= 0) ? 0 :
          ((bytes_even != 1) ? 0 :
            (((offset + bytes) <= img_len) ? 1 : 0)))));

fn mfv_peek_ok(pc: int, img_len: int) -> int =
  ((pc + 2) <= img_len) ? 1 : 0;

fn mfv_mov_imm16(imm4: int, i_bit: int, imm3: int, imm8: int) -> int =
  (imm4 * 4096) + (i_bit * 2048) + (imm3 * 256) + imm8;

fn mfv_u32_pair(lo16: int, hi16: int) -> int =
  lo16 + (hi16 * 65536);

fn mfv_bl_target(address: int, delta_raw: int, s_neg: int) -> int =
  (s_neg == 1) ? (address + 4 + delta_raw - 33554432) : (address + 4 + delta_raw);

fn mfv_bl_target_ok(target: int, vector_bytes: int, img_len: int) -> int =
  (target >= vector_bytes) ? ((target < img_len) ? 1 : 0) : 0;

fn mfv_access_addr_ok(base_addr: int, imm5: int, expected_addr: int) -> int =
  ((base_addr + (imm5 * 4)) == expected_addr) ? 1 : 0;

fn mfv_poll_back_ok(address: int, byte_val: int, neg_flag: int, start: int) -> int =
  ((address + 4 + (((neg_flag == 1) ? (byte_val - 256) : byte_val) * 2)) == start) ? 1 : 0;

fn mfv_result_delivery_kind(is_ldr: int) -> int =
  (is_ldr == 1) ? 1 : 2;

fn mfv_is_reserved_irq(slot: int) -> int =
  (slot == 7) ? 1 :
    ((slot == 8) ? 1 :
      ((slot == 9) ? 1 :
        ((slot == 10) ? 1 :
          ((slot == 13) ? 1 : 0))));

fn mfv_irq_slot_ok(slot: int, entry: int, fault_odd: int) -> int =
  (slot < 2) ? 0 :
    ((slot >= 48) ? 0 :
      ((mfv_is_reserved_irq(slot) == 1) ?
        ((entry == 0) ? 1 : 0) :
        ((entry == fault_odd) ? 1 : 0)));

fn mfv_kernel_seq_ok(k_offset: int, pc: int, k_stack: int, board_stack: int) -> int =
  (k_offset == pc) ? ((k_stack <= board_stack) ? 1 : 0) : 0;

fn mfv_image_complete_ok(pc: int, img_len: int) -> int =
  (pc == img_len) ? 1 : 0;

fn mfv_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? mfv_image_shape_ok(a, b, c, d, e, f) :
    ((op == 1) ? mfv_result_bytes(a, b) :
      ((op == 2) ? mfv_result_overlap_ok(a, b, c, d, e) :
        ((op == 3) ? mfv_reset_vector_ok(a, b, c, d) :
          ((op == 4) ? mfv_kernel_layout_ok(a, b, c, d, e, f, g) :
            ((op == 5) ? mfv_peek_ok(a, b) :
              ((op == 6) ? mfv_mov_imm16(a, b, c, d) :
                mfv_u32_pair(a, b)))))));

fn mfv_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 8) ? mfv_bl_target(a, b, c) :
    ((op == 9) ? mfv_bl_target_ok(a, b, c) :
      ((op == 10) ? mfv_access_addr_ok(a, b, c) :
        ((op == 11) ? mfv_poll_back_ok(a, b, c, d) :
          ((op == 12) ? mfv_result_delivery_kind(a) :
            ((op == 13) ? mfv_irq_slot_ok(a, b, c) :
              ((op == 14) ? mfv_kernel_seq_ok(a, b, c, d) :
                ((op == 15) ? mfv_image_complete_ok(a, b) : (0 - 1))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? mfv_dispatch_lo(op, a, b, c, d, e, f, g) : mfv_dispatch_hi(op, a, b, c, d, e, f, g);
