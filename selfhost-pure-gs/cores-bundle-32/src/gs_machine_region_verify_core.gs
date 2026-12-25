// Pure-GS machine region verifier ABI, bounds, flag & certificate work-cap core
// Extracted from gs-code/src/native-machine-region-verify.mjs (13,423 B, 217 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: mrv_elem_bytes(kind)                  // 0=ints(i64)->8, 1=text(u16)->2, else 0
//   1: mrv_max_count(kind)                   // 0->536870911, 1->2147483647, else 0
//   2: mrv_abi_admit(allow_scalar, regions_len, scalars_len)
//   3: mrv_byte_stream_valid(byte_len)       // 0 < byte_len <= 65536
//   4: mrv_static_idx_valid(kind, idx)       // 0 <= idx < maxCount(kind)
//   5: mrv_runtime_read_valid(idx, count)    // 0 <= idx < count
//   6: mrv_flag_bool_code(code)              // 148->1(not), 149->2(id), else 0
//   7: mrv_flag_cmp_code(code)               // 148->1,149->2,156->3,157->4,158->5,159->6
//   8: mrv_eq_pair_valid(kind_a, kind_b, count_a, count_b, eq_flag)
//   9: mrv_cert_work_within(is_prover, work) // prover<=1000000, verifier<=200000
//  10: mrv_ptr_count_match(region_found, kind_match, count_match)
//  11: mrv_lane_count(scalars_len, regions_len)

fn mrv_elem_bytes(kind: int) -> int =
  (kind == 0) ? 8 : ((kind == 1) ? 2 : 0);

fn mrv_max_count(kind: int) -> int =
  (kind == 0) ? 536870911 : ((kind == 1) ? 2147483647 : 0);

fn mrv_lane_count(scalars_len: int, regions_len: int) -> int =
  scalars_len + regions_len * 2;

fn mrv_abi_admit(allow_scalar: int, regions_len: int, scalars_len: int) -> int =
  ((allow_scalar == 1 || regions_len > 0) && mrv_lane_count(scalars_len, regions_len) <= 6) ? 1 : 0;

fn mrv_byte_stream_valid(byte_len: int) -> int =
  (byte_len > 0 && byte_len <= 65536) ? 1 : 0;

fn mrv_static_idx_valid(kind: int, idx: int) -> int =
  (idx >= 0 && idx < mrv_max_count(kind)) ? 1 : 0;

fn mrv_runtime_read_valid(idx: int, count: int) -> int =
  (idx >= 0 && idx < count) ? 1 : 0;

fn mrv_flag_bool_code(code: int) -> int =
  (code == 148) ? 1 : ((code == 149) ? 2 : 0);

fn mrv_flag_cmp_code(code: int) -> int =
  (code == 148) ? 1 :
  ((code == 149) ? 2 :
  ((code == 156) ? 3 :
  ((code == 157) ? 4 :
  ((code == 158) ? 5 :
  ((code == 159) ? 6 : 0)))));

fn mrv_eq_pair_valid(kind_a: int, kind_b: int, count_a: int, count_b: int, eq_flag: int) -> int =
  (kind_a == kind_b && count_a == count_b && (count_a == 0 || eq_flag > 0)) ? 1 : 0;

fn mrv_cert_work_within(is_prover: int, work: int) -> int =
  (is_prover == 1) ? ((work <= 1000000) ? 1 : 0) : ((work <= 200000) ? 1 : 0);

fn mrv_ptr_count_match(region_found: int, kind_match: int, count_match: int) -> int =
  (region_found == 1 && kind_match == 1 && count_match == 1) ? 1 : 0;

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? mrv_elem_bytes(s1) :
  ((op == 1) ? mrv_max_count(s1) :
  ((op == 2) ? mrv_abi_admit(s1, s2, s3) :
  ((op == 3) ? mrv_byte_stream_valid(s1) :
  ((op == 4) ? mrv_static_idx_valid(s1, s2) :
  ((op == 5) ? mrv_runtime_read_valid(s1, s2) :
  ((op == 6) ? mrv_flag_bool_code(s1) :
  ((op == 7) ? mrv_flag_cmp_code(s1) :
  ((op == 8) ? mrv_eq_pair_valid(s1, s2, s3, s4, s5) :
  ((op == 9) ? mrv_cert_work_within(s1, s2) :
  ((op == 10) ? mrv_ptr_count_match(s1, s2, s3) :
  ((op == 11) ? mrv_lane_count(s1, s2) : -1)))))))))));
