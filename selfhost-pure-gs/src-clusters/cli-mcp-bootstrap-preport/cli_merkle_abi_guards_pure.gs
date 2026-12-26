// Pure-GS zero-libc port of src/cli.mjs snapshot-merkle ext & native-elf ABI guards (W97).
// Mirrors lines 14305-14407. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (op, a0, a1, a2, a3, a4, a5, a6)

fn merkle_header_ext_guard(has_flow:int, flow_ok:int, flow_colls_ok:int, has_iface:int, iface_ok:int, iface_facts_ok:int) -> int =
  (has_flow != 0 && flow_ok == 0) ? 101 :
  ((has_flow != 0 && flow_colls_ok == 0) ? 102 :
  ((has_iface != 0 && (iface_ok == 0 || iface_facts_ok == 0)) ? 103 : 0));

fn merkle_coll_entry_guard(inline_present:int, has_coll:int, is_dotted:int, parent_is_obj:int, refs_is_array:int, count_safe:int) -> int =
  inline_present != 0 ? 201 :
  (has_coll == 0 ? 1 :
  ((is_dotted != 0 && parent_is_obj == 0) ? 202 :
  (refs_is_array == 0 ? 203 :
  (count_safe == 0 ? 204 : 0))));

fn verify_block_guard(ref_ok:int, is_array:int, len_eq_count:int, hash_eq:int) -> int =
  (ref_ok == 0 || is_array == 0 || len_eq_count == 0 || hash_eq == 0) ? 301 : 0;

fn is_region_type_code(type_tag:int) -> int =
  (type_tag == 2 || type_tag == 3) ? 1 : 0;

fn decode_stdout_int_guard(stdout_len:int) -> int =
  stdout_len == 8 ? 1 : 0;

fn main(op:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int) -> int =
  op == 1 ? merkle_header_ext_guard(a0, a1, a2, a3, a4, a5) :
  (op == 2 ? merkle_coll_entry_guard(a0, a1, a2, a3, a4, a5) :
  (op == 3 ? verify_block_guard(a0, a1, a2, a3) :
  (op == 4 ? is_region_type_code(a0) :
  (op == 5 ? decode_stdout_int_guard(a0) : 999))));
