fn any_gt_u32(a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (a1 > 4294967295 || a2 > 4294967295 || a3 > 4294967295 || a4 > 4294967295 || a5 > 4294967295 || a6 > 4294967295 || a7 > 4294967295) ? 1 : 0;

fn manifest_header_check(magic: int, version: int, entry_count: int, str_table_len: int, max_entries: int, total_bytes: int) -> int =
    (magic != 1196643661) ? 101
    : ((version == 0 || version > 2) ? 102
    : ((max_entries == 0 || entry_count > max_entries) ? 103
    : ((entry_count > (4294967295 / 32)) ? 104
    : ((total_bytes < 24) ? 106
    : ((entry_count > ((total_bytes - 24) / 32)) ? 105
    : ((str_table_len > ((total_bytes - 24) - (entry_count * 32))) ? 107
    : 0))))));

fn receipt_chain_frame_check(prev_tag: int, seq: int, body_len: int, sig_len: int, total_bytes: int, max_frame: int) -> int =
    (max_frame == 0) ? 201
    : ((total_bytes > max_frame) ? 202
    : ((total_bytes < 16) ? 203
    : ((seq == 0) ? 204
    : ((prev_tag == 0 && seq > 1) ? 205
    : ((sig_len != 32 && sig_len != 64) ? 206
    : ((body_len > (total_bytes - 16)) ? 207
    : ((sig_len > ((total_bytes - 16) - body_len)) ? 208
    : 0)))))));

fn diag_stream_record_check(tag: int, flags: int, msg_len: int, line_no: int, remaining_bytes: int, max_msg: int) -> int =
    (tag == 0 || tag > 5) ? 301
    : ((flags > 15) ? 302
    : ((max_msg == 0 || msg_len > max_msg) ? 303
    : ((remaining_bytes < 12) ? 304
    : ((msg_len > (remaining_bytes - 12)) ? 305
    : ((line_no == 0) ? 306
    : 0)))));

fn kv_span_bounds_check(key_off: int, key_len: int, val_off: int, val_len: int, buf_len: int) -> int =
    (key_len == 0) ? 401
    : ((key_off > buf_len || key_len > (buf_len - key_off)) ? 402
    : ((val_off > buf_len || val_len > (buf_len - val_off)) ? 403
    : ((val_off < (key_off + key_len)) ? 404
    : 0)));

fn stream_trailer_check(declared_count: int, actual_count: int, declared_bytes: int, actual_bytes: int, checksum_nonzero: int) -> int =
    (declared_count != actual_count) ? 501
    : ((declared_bytes != actual_bytes) ? 502
    : ((checksum_nonzero == 0) ? 503
    : 0));

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (any_gt_u32(a1, a2, a3, a4, a5, a6, a7) != 0) ? 901
    : ((mode == 1) ? manifest_header_check(a1, a2, a3, a4, a5, a6)
    : ((mode == 2) ? receipt_chain_frame_check(a1, a2, a3, a4, a5, a6)
    : ((mode == 3) ? diag_stream_record_check(a1, a2, a3, a4, a5, a6)
    : ((mode == 4) ? kv_span_bounds_check(a1, a2, a3, a4, a5)
    : ((mode == 5) ? stream_trailer_check(a1, a2, a3, a4, a5)
    : 999)))));
