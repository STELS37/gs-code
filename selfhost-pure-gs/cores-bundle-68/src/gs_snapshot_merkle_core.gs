fn max_block_count(unused:int) -> int = unused >= 0 ? 512 : 512;
fn required_collection_count(unused:int) -> int = unused >= 0 ? 6 : 6;
fn block_count_valid(cnt:int) -> int = cnt < 1 ? 0 : cnt > 512 ? 0 : 1;
fn checked_ref_valid(is_obj:int, hash_ok:int, cnt:int) -> int =
  is_obj == 0 ? 0 : hash_ok == 0 ? 0 : block_count_valid(cnt);
fn identity_header_valid(hdr_obj:int, schema_ok:int, has_snap_hash:int, cols_obj:int, id_p:int, id_ok:int) -> int =
  hdr_obj == 0 ? 0 :
  schema_ok == 0 ? 0 :
  has_snap_hash != 0 ? 0 :
  cols_obj == 0 ? 0 :
  id_p != 0 ? (id_ok != 0 ? 1 : 0) : 1;
fn required_mask_ok(mask:int) -> int = mask == 63 ? 1 : 0;
fn flow_header_valid(flow_p:int, flow_obj:int, flow_schema_ok:int, has_ports:int, has_edges:int, has_bounds:int) -> int =
  flow_p == 0 ? 1 :
  flow_obj == 0 ? 0 :
  flow_schema_ok == 0 ? 0 :
  has_ports == 0 ? 0 :
  has_edges == 0 ? 0 :
  has_bounds == 0 ? 0 : 1;
fn interfaces_header_valid(if_p:int, if_obj:int, if_schema_ok:int, has_facts:int) -> int =
  if_p == 0 ? 1 :
  if_obj == 0 ? 0 :
  if_schema_ok == 0 ? 0 :
  has_facts == 0 ? 0 : 1;
fn collection_slot_valid(inline_p:int, col_p:int, is_nested:int, parent_obj:int, refs_arr:int) -> int =
  inline_p != 0 ? 0 :
  col_p == 0 ? 1 :
  is_nested != 0 ? (parent_obj == 0 ? 0 : refs_arr != 0 ? 1 : 0) :
  refs_arr != 0 ? 1 : 0;
fn count_add_safe(cur:int, block_cnt:int) -> int =
  block_count_valid(block_cnt) == 0 ? 0 :
  cur > 4294967295 - block_cnt ? 0 : cur + block_cnt;
fn verify_block_ok(ref_ok:int, rec_arr:int, rec_len:int, ref_cnt:int, hash_eq:int) -> int =
  ref_ok == 0 ? 0 :
  rec_arr == 0 ? 0 :
  rec_len != ref_cnt ? 0 :
  hash_eq == 0 ? 0 : 1;
fn header_delete_mode(is_nested:int, parent_obj:int) -> int =
  is_nested == 0 ? 1 : parent_obj != 0 ? 2 : 0;
fn manifest_ready(hdr_ok:int, req_ok:int, flow_ok:int, if_ok:int, cols_ok:int) -> int =
  hdr_ok == 0 ? 0 :
  req_ok == 0 ? 0 :
  flow_ok == 0 ? 0 :
  if_ok == 0 ? 0 :
  cols_ok == 0 ? 1 : 1;
fn manifest_ready_strict(hdr_ok:int, req_ok:int, flow_ok:int, if_ok:int, cols_ok:int) -> int =
  hdr_ok == 0 ? 0 :
  req_ok == 0 ? 0 :
  flow_ok == 0 ? 0 :
  if_ok == 0 ? 0 :
  cols_ok == 0 ? 0 : 1;
fn q32_1(x:int, s:int, q:int) -> int = x >= s ? q + 1 : q;
fn q32_2(x:int, s:int, q:int) -> int =
  q32_1(x >= s * 2 ? x - s * 2 : x, s, x >= s * 2 ? q + 2 : q);
fn q32_4(x:int, s:int, q:int) -> int =
  q32_2(x >= s * 4 ? x - s * 4 : x, s, x >= s * 4 ? q + 4 : q);
fn q32_8(x:int, s:int, q:int) -> int =
  q32_4(x >= s * 8 ? x - s * 8 : x, s, x >= s * 8 ? q + 8 : q);
fn q32(x:int, s:int) -> int =
  q32_8(x >= s * 16 ? x - s * 16 : x, s, x >= s * 16 ? 16 : 0);
fn div512_s0(x:int, q:int) -> int = q + q32(x, 512);
fn div512_s1(x:int, q:int) -> int = div512_s0(x - q32(x, 16384) * 16384, q + q32(x, 16384) * 32);
fn div512_s2(x:int, q:int) -> int = div512_s1(x - q32(x, 524288) * 524288, q + q32(x, 524288) * 1024);
fn div512_s3(x:int, q:int) -> int = div512_s2(x - q32(x, 16777216) * 16777216, q + q32(x, 16777216) * 32768);
fn div512_s4(x:int, q:int) -> int = div512_s3(x - q32(x, 536870912) * 536870912, q + q32(x, 536870912) * 1048576);
fn block_chunks(rec_cnt:int) -> int = rec_cnt <= 0 ? 0 : div512_s4(rec_cnt + 511, 0);
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? max_block_count(a) :
  op == 1 ? required_collection_count(a) :
  op == 2 ? block_count_valid(a) :
  op == 3 ? checked_ref_valid(a, b, c) :
  op == 4 ? identity_header_valid(a, b, c, d, e, f) :
  op == 5 ? required_mask_ok(a) :
  op == 6 ? flow_header_valid(a, b, c, d, e, f) :
  op == 7 ? interfaces_header_valid(a, b, c, d) :
  op == 8 ? collection_slot_valid(a, b, c, d, e) :
  op == 9 ? count_add_safe(a, b) :
  op == 10 ? verify_block_ok(a, b, c, d, e) :
  op == 11 ? header_delete_mode(a, b) :
  op == 12 ? manifest_ready_strict(a, b, c, d, e) :
  op == 13 ? block_chunks(a) : 0;
