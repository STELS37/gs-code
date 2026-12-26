// Pure-GS zero-libc pre-port core for src/native-record-buffer.mjs and src/native-proof.mjs
// pure layout, alignment, overlap, capacity, address-evidence, typed-coordinate,
// proof-admission, work-budget, and obligation-routing logic.
//
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: built-in selftest suite (0 = PASS, nonzero = failure code 1..21)
//   mode=1: rb_field_layout_ok(kind_bytes, base, stride, offset) -> 1 valid, 0 reject
//   mode=2: rb_slot_overlap_ok(a_off, a_bytes, b_off, b_bytes, stride) -> 1 non-overlapping & in-bounds, 0 reject
//   mode=3: rb_record_limit(record_bytes, requested) -> capacity (when requested==0) or requested, 0 reject
//   mode=4: rb_field_addr_evidence(max_records, extent, base, step, offset, bytes) -> 1 valid, 0 reject
//   mode=5: rb_typed_coord_ok(kind_id, max_tag, is_code_unit, is_span_role, coord_count, field_count) -> 1 valid, 0 reject
//   mode=6: np_proof_admission(has_calls, deps_verified, req_cnt, ens_cnt, is_graph, work_used, max_work) -> 1 admit, 2 exhausted, 0 reject
//   mode=7: np_interface_route(is_total, is_struct_true, has_iter, has_text, has_coll, ensures_ok, cache_hit) -> 0..5

fn is_valid_kind_bytes(k:int) -> int =
  (k == 1 || k == 2 || k == 4 || k == 8) ? 1 : 0;

// Cluster 1a: src/native-record-buffer.mjs checkedLayout() per-field invariant
fn rb_field_layout_ok(kind_bytes:int, base:int, stride:int, offset:int) -> int =
  (is_valid_kind_bytes(kind_bytes) == 0) ? 0 :
  ((base < 0 || base > 4294967295 || stride < 0 || stride > 4294967295 || offset < 0 || offset > 4294967295) ? 0 :
  ((stride < kind_bytes || offset + kind_bytes > stride) ? 0 :
  ((base % kind_bytes != 0 || stride % kind_bytes != 0 || offset % kind_bytes != 0) ? 0 : 1)));

// Cluster 1b: src/native-record-buffer.mjs checkedLayout() intra-group slot non-overlap
fn rb_slot_overlap_ok(a_off:int, a_bytes:int, b_off:int, b_bytes:int, stride:int) -> int =
  (is_valid_kind_bytes(a_bytes) == 0 || is_valid_kind_bytes(b_bytes) == 0 || stride <= 0 || stride > 4294967295) ? 0 :
  ((a_off < 0 || b_off < 0 || a_off + a_bytes > stride || b_off + b_bytes > stride) ? 0 :
  ((a_off < b_off + b_bytes && b_off < a_off + a_bytes) ? 0 : 1));

// Cluster 1c: src/native-record-buffer.mjs recordLimit()
fn rb_record_limit(record_bytes:int, requested:int) -> int =
  (record_bytes <= 0 || record_bytes > 4294967295 || requested < 0) ? 0 :
  (requested == 0 ?
    ((4294967296 / record_bytes) > 4294967295 ? 4294967295 : (4294967296 / record_bytes)) :
    ((requested <= ((4294967296 / record_bytes) > 4294967295 ? 4294967295 : (4294967296 / record_bytes))) ? requested : 0));

// Cluster 1d: src/native-record-buffer.mjs recordAddressEvidence()
fn rb_field_addr_evidence(max_records:int, extent:int, base:int, step:int, offset:int, bytes:int) -> int =
  (max_records < 1 || max_records > 4294967295 || extent <= 0 || extent > 4294967295) ? 0 :
  ((base < 0 || step < 0 || offset < 0 || is_valid_kind_bytes(bytes) == 0) ? 0 :
  (((max_records - 1) * step + base + offset + bytes) > 4294967296 ? 0 :
  (((max_records * extent) - ((max_records - 1) * step + base + offset + bytes)) < 0 ? 0 : 1)));

// Cluster 1e: src/native-record-buffer.mjs checkTypedCoordinates()
// kind_id: 0=u8 (0..255), 1=u16 (0..65535), 2=u32 (0..4294967295), 3=s32, 4=exact64, 5=safe64
fn kind_max_unsigned(kind_id:int) -> int =
  kind_id == 0 ? 255 :
  (kind_id == 1 ? 65535 :
  (kind_id == 2 ? 4294967295 :
  (kind_id == 3 ? 2147483647 :
  (kind_id == 4 ? 9007199254740991 :
  (kind_id == 5 ? 9007199254740991 : -1)))));

fn kind_is_unsigned(kind_id:int) -> int =
  (kind_id == 0 || kind_id == 1 || kind_id == 2 || kind_id == 4) ? 1 : 0;

fn rb_typed_coord_ok(kind_id:int, max_tag:int, is_code_unit:int, is_span_role:int, coord_count:int, field_count:int) -> int =
  (kind_id < 0 || kind_id > 5 || coord_count <= 0 || field_count <= 0 || coord_count != field_count) ? 0 :
  ((is_span_role != 0 && kind_id != 2) ? 0 :
  ((max_tag > 0 && (kind_is_unsigned(kind_id) == 0 || max_tag > kind_max_unsigned(kind_id))) ? 0 :
  ((is_code_unit != 0 && kind_max_unsigned(kind_id) < 0) ? 0 : 1)));

// Cluster 2a: src/native-proof.mjs proof-plan admission & work-budget guard
fn np_proof_admission(has_calls:int, deps_verified:int, req_cnt:int, ens_cnt:int, is_graph:int, work_used:int, max_work:int) -> int =
  (req_cnt < 0 || ens_cnt < 0 || work_used < 0 || max_work <= 0 || (is_graph != 0 && is_graph != 1)) ? 0 :
  ((has_calls != 0 && deps_verified == 0) ? 0 :
  ((work_used > max_work) ? 2 : 1));

// Cluster 2b: src/native-proof.mjs interface obligation routing tier
// Returns: 0=reject/invalid, 1=cache_hit, 2=structural_true, 3=total_poly, 4=norm_text_or_coll, 5=full_iter_solver
fn np_interface_route(is_total:int, is_struct_true:int, has_iter:int, has_text:int, has_coll:int, ensures_ok:int, cache_hit:int) -> int =
  (ensures_ok == 0) ? 0 :
  ((cache_hit != 0) ? 1 :
  ((is_struct_true != 0) ? 2 :
  ((has_iter != 0) ? 5 :
  ((has_text != 0 || has_coll != 0) ? 4 :
  ((is_total != 0) ? 3 : 5)))));

fn npr_selftest() -> int =
  rb_field_layout_ok(4, 0, 16, 4) != 1 ? 1 :
  (rb_field_layout_ok(4, 0, 16, 2) != 0 ? 2 :
  (rb_field_layout_ok(3, 0, 16, 0) != 0 ? 3 :
  (rb_field_layout_ok(8, 0, 8, 8) != 0 ? 4 :
  (rb_slot_overlap_ok(0, 4, 4, 4, 16) != 1 ? 5 :
  (rb_slot_overlap_ok(0, 4, 2, 4, 16) != 0 ? 6 :
  (rb_slot_overlap_ok(12, 8, 0, 4, 16) != 0 ? 7 :
  (rb_record_limit(16, 0) != 268435456 ? 8 :
  (rb_record_limit(16, 1024) != 1024 ? 9 :
  (rb_record_limit(16, 268435457) != 0 ? 10 :
  (rb_record_limit(1, 0) != 4294967295 ? 11 :
  (rb_field_addr_evidence(100, 16, 0, 16, 8, 8) != 1 ? 12 :
  (rb_field_addr_evidence(100, 16, 0, 16, 12, 8) != 0 ? 13 :
  (rb_typed_coord_ok(0, 200, 0, 0, 4, 4) != 1 ? 14 :
  (rb_typed_coord_ok(0, 300, 0, 0, 4, 4) != 0 ? 15 :
  (rb_typed_coord_ok(2, 0, 0, 1, 4, 4) != 1 ? 16 :
  (rb_typed_coord_ok(1, 0, 0, 1, 4, 4) != 0 ? 17 :
  (np_proof_admission(1, 1, 2, 1, 1, 500, 12000) != 1 ? 18 :
  (np_proof_admission(1, 0, 2, 1, 1, 500, 12000) != 0 ? 19 :
  (np_proof_admission(0, 0, 1, 1, 0, 12001, 12000) != 2 ? 20 :
  (np_interface_route(1, 0, 0, 0, 0, 1, 0) != 3 ? 21 : 0))))))))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? npr_selftest() :
  (mode == 1 ? rb_field_layout_ok(a, b, c, d) :
  (mode == 2 ? rb_slot_overlap_ok(a, b, c, d, e) :
  (mode == 3 ? rb_record_limit(a, b) :
  (mode == 4 ? rb_field_addr_evidence(a, b, c, d, e, f) :
  (mode == 5 ? rb_typed_coord_ok(a, b, c, d, e, f) :
  (mode == 6 ? np_proof_admission(a, b, c, d, e, f, g) :
  (mode == 7 ? np_interface_route(a, b, c, d, e, f, g) : 99)))))));
