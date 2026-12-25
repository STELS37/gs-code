// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-physical.mjs (19,574 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: check_schema_id(schema_id) -> 1 if 0(v1)/1(v2)/2(v3) else 0
//   mode 1: check_placement(allocated, placement_id) -> 1 if allocated and placement <= 1 else 0
//   mode 2: check_index_limit(limit) -> 1 if 1 <= limit <= 4294967295 else 0
//   mode 3: check_cell_mode(mode_id) -> 1 if 0(exclusive) or 1(observable) else 0
//   mode 4: check_ranges_overlap(a_addr, a_bytes, b_addr, b_bytes) -> 1 if overlapping else 0
//   mode 5: check_device_cell(is_device, has_reg, is_observable, count) -> 1=valid, 0=invalid
//   mode 6: check_arena_ram(is_ram, is_exec) -> 1 if nonexecutable RAM else 0
//   mode 7: check_alias_mode_compat(prev_mode, cur_mode) -> 1 if equal else 0
//   mode 8: check_region_contains(addr, bytes, base, end) -> 1 if base <= addr and addr+bytes <= end else 0
//   mode 9: check_word32_range(val) -> 1 if val <= 4294967295 else 0

fn check_schema_id(schema_id: int) -> int =
  (schema_id <= 2) ? 1 : 0;

fn check_placement(allocated: int, placement_id: int) -> int =
  (allocated == 0) ? 0 :
  (placement_id <= 1) ? 1 : 0;

fn check_index_limit(limit: int) -> int =
  (limit >= 1) ? ((limit <= 4294967295) ? 1 : 0) : 0;

fn check_cell_mode(mode_id: int) -> int =
  (mode_id <= 1) ? 1 : 0;

fn check_ranges_overlap(a_addr: int, a_bytes: int, b_addr: int, b_bytes: int) -> int =
  (a_addr < (b_addr + b_bytes)) ? ((b_addr < (a_addr + a_bytes)) ? 1 : 0) : 0;

fn check_device_cell(is_device: int, has_reg: int, is_observable: int, count: int) -> int =
  (is_device == 0) ? 1 :
  (has_reg == 0) ? 0 :
  (is_observable == 0) ? 0 :
  (count == 1) ? 1 : 0;

fn check_arena_ram(is_ram: int, is_exec: int) -> int =
  (is_ram == 0) ? 0 :
  (is_exec != 0) ? 0 : 1;

fn check_alias_mode_compat(prev_mode: int, cur_mode: int) -> int =
  (prev_mode == cur_mode) ? 1 : 0;

fn check_region_contains(addr: int, bytes: int, base: int, end_addr: int) -> int =
  (addr >= base) ? (((addr + bytes) <= end_addr) ? 1 : 0) : 0;

fn check_word32_range(val: int) -> int =
  (val <= 4294967295) ? 1 : 0;

fn main(mode: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (mode == 0) ? check_schema_id(s1) :
  (mode == 1) ? check_placement(s1, s2) :
  (mode == 2) ? check_index_limit(s1) :
  (mode == 3) ? check_cell_mode(s1) :
  (mode == 4) ? check_ranges_overlap(s1, s2, s3, s4) :
  (mode == 5) ? check_device_cell(s1, s2, s3, s4) :
  (mode == 6) ? check_arena_ram(s1, s2) :
  (mode == 7) ? check_alias_mode_compat(s1, s2) :
  (mode == 8) ? check_region_contains(s1, s2, s3, s4) :
  (mode == 9) ? check_word32_range(s1) : (0 - 1);
