fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn is_zero_reserved_vec(idx: int) -> int =
  (idx == 7 || idx == 8 || idx == 9 || idx == 10 || idx == 13) ? 1 : 0;

fn fw_vector_entry_ok(idx: int, is_zero: int, fault_or_1: int) -> int =
  (idx < 0 || idx > 255 || is_bool(is_zero) == 0 || is_bool(fault_or_1) == 0) ? 0 :
  (is_zero_reserved_vec(idx) == 1) ? ((is_zero == 1) ? 1 : 0) :
  (fault_or_1 == 1) ? 1 : 0;

fn fw_layout_checks_ok(k_eq_pc: int, ev_stack: int, board_stack: int, pc_eq_len: int) -> int =
  (is_bool(k_eq_pc) == 0 || ev_stack < 0 || board_stack < 0 || is_bool(pc_eq_len) == 0) ? 0 :
  (k_eq_pc == 1 && ev_stack <= board_stack && pc_eq_len == 1) ? 1 : 0;

fn mem_address_bits_ok(bits: int) -> int =
  (bits >= 1 && bits <= 53) ? 1 : 0;

fn mem_region_ok(size: int, base: int, limit: int, kind: int, non_overlap: int) -> int =
  (size <= 0 || base < 0 || limit < base || kind < 1 || kind > 3 || is_bool(non_overlap) == 0) ? 0 :
  (size <= (limit - base) && non_overlap == 1) ? 1 : 0;

fn is_reg_width(bytes: int) -> int =
  (bytes == 1 || bytes == 2 || bytes == 4 || bytes == 8) ? 1 : 0;

fn mem_register_ok(bytes: int, addr: int, is_volatile: int, in_device: int) -> int =
  (is_reg_width(bytes) == 0 || addr < 0 || is_bool(is_volatile) == 0 || is_bool(in_device) == 0) ? 0 :
  ((addr % bytes) == 0 && is_volatile == 1 && in_device == 1) ? 1 : 0;

fn mem_range_ok(addr: int, bytes: int, align: int, limit: int) -> int =
  (addr < 0 || bytes <= 0 || align <= 0 || limit < addr) ? 0 :
  ((addr % align) == 0 && bytes <= (limit - addr)) ? 1 : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 26202) ? (
    (op == 0) ? fw_vector_entry_ok(a1, a2, a3) :
    (op == 1) ? fw_layout_checks_ok(a1, a2, a3, a4) :
    (op == 2) ? mem_address_bits_ok(a1) :
    (op == 3) ? mem_region_ok(a1, a2, a3, a4, a5) :
    (op == 4) ? mem_register_ok(a1, a2, a3, a4) :
    (op == 5) ? mem_range_ok(a1, a2, a3, a4) : 0
  ) : 0;
