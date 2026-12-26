// Pure-GS zero-libc port of src/mcp-stdio.mjs checked resident transport & geometry guards (W93).
// Mirrors lines 3321-3440. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (op, a0, a1, a2, a3, a4, a5, a6)

fn checked_image_file_guard(plat_ok:int, is_file:int, size_eq:int, hash_eq:int, dev_ino_eq:int, mtime_ctime_eq:int) -> int =
  plat_ok == 0 ? 101 :
  ((is_file == 0 || size_eq == 0) ? 102 :
  ((hash_eq == 0 || dev_ino_eq == 0 || mtime_ctime_eq == 0) ? 103 : 0));

fn resident_region_guard(width:int, count:int, has_rec_ext:int, rec_ext:int, is_file_reg:int, file_rec_ok:int, file_bytes_ok:int) -> int =
  (width != 1 && width != 2 && width != 4 && width != 8) ? 201 :
  ((has_rec_ext != 0 && count != rec_ext) ? 202 :
  (is_file_reg != 0 ? ((file_rec_ok == 0 || file_bytes_ok == 0) ? 203 : 1) : 0));

fn resident_frame_guard(data_len:int, header_len:int, total_bytes:int, capacity_bytes:int, wire_bytes:int, bool_oob:int) -> int =
  data_len < header_len ? 301 :
  ((total_bytes > capacity_bytes || wire_bytes != data_len) ? 302 :
  (bool_oob != 0 ? 303 : 0));

fn resident_output_extent(out_type:int, len_mode:int, first_bytes:int) -> int =
  out_type == 0 ? (len_mode == 0 ? first_bytes : first_bytes / 4) :
  (out_type == 1 ? first_bytes :
  (out_type == 2 ? 8 : 401));

fn open_resident_header_guard(schema_ok:int, has_resp_frame:int, has_resident:int, has_timeout:int, timeout_int:int, timeout_val:int) -> int =
  (schema_ok == 0 || has_resp_frame == 0 || has_resident == 0) ? 501 :
  ((has_timeout != 0 && (timeout_int == 0 || timeout_val < 1 || timeout_val > 2147483647)) ? 502 : 0);

fn borrowed_geometry_guard(is_dynamic:int, has_geom:int, offset_mod_4096:int, owned_pages:int, bytes:int, max_arena:int, safe_ok:int) -> int =
  is_dynamic == 0 ? (has_geom != 0 ? 601 : 0) :
  ((safe_ok == 0 || owned_pages + offset_mod_4096 + bytes > max_arena) ? 602 : 0);

fn borrowed_fd_guard(has_region:int, has_fd:int, fd_is_int:int, fd_is_file:int, dev_ino_eq:int, size_ge_end:int) -> int =
  has_region == 0 ? (has_fd != 0 ? 701 : 0) :
  ((has_fd == 0 || fd_is_int == 0) ? 701 :
  (fd_is_file == 0 ? 702 :
  (dev_ino_eq == 0 ? 703 :
  (size_ge_end == 0 ? 704 : 0))));

fn main(op:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int) -> int =
  op == 1 ? checked_image_file_guard(a0, a1, a2, a3, a4, a5) :
  (op == 2 ? resident_region_guard(a0, a1, a2, a3, a4, a5, a6) :
  (op == 3 ? resident_frame_guard(a0, a1, a2, a3, a4, a5) :
  (op == 4 ? resident_output_extent(a0, a1, a2) :
  (op == 5 ? open_resident_header_guard(a0, a1, a2, a3, a4, a5) :
  (op == 6 ? borrowed_geometry_guard(a0, a1, a2, a3, a4, a5, a6) :
  (op == 7 ? borrowed_fd_guard(a0, a1, a2, a3, a4, a5) : 999))))));
