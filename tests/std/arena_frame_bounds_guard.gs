fn is_valid_align(a: int) -> int =
    (a == 1 || a == 2 || a == 4 || a == 8 || a == 16 || a == 32 || a == 64 || a == 128 || a == 256 || a == 512 || a == 1024 || a == 2048 || a == 4096) ? 1 : 0;

fn arena_pad(cursor: int, align: int) -> int =
    ((cursor % align) == 0) ? 0 : (align - (cursor % align));

fn arena_alloc_check(cursor: int, req_len: int, align: int, cap: int) -> int =
    (is_valid_align(align) == 0) ? 101
    : ((cursor > cap) ? 102
    : ((req_len == 0) ? 103
    : ((arena_pad(cursor, align) > (cap - cursor)) ? 105
    : ((req_len > (cap - (cursor + arena_pad(cursor, align)))) ? 106
    : (cursor + arena_pad(cursor, align) + req_len)))));

fn frame_slice_check(total_len: int, hdr_len: int, payload_len: int, max_frame: int) -> int =
    (max_frame == 0) ? 201
    : ((total_len > max_frame) ? 202
    : ((hdr_len == 0) ? 205
    : ((hdr_len > total_len) ? 203
    : ((payload_len > (total_len - hdr_len)) ? 204
    : (hdr_len + payload_len)))));

fn batch_mul_cap_check(count: int, elem_size: int, cap: int) -> int =
    (elem_size == 0) ? 301
    : ((count > (4294967295 / elem_size)) ? 302
    : (((count * elem_size) > cap) ? 303
    : (count * elem_size)));

fn ring_used(head: int, tail: int, cap: int) -> int =
    (head >= tail) ? (head - tail) : ((cap - tail) + head);

fn ring_span_check(head: int, tail: int, cap: int, write_len: int) -> int =
    (cap == 0) ? 401
    : ((head >= cap) ? 402
    : ((tail >= cap) ? 403
    : ((write_len == 0) ? 404
    : ((write_len > ((cap - 1) - ring_used(head, tail, cap))) ? 405
    : ((write_len < (cap - head)) ? (head + write_len)
    : (write_len - (cap - head)))))));

fn cursor_advance_check(offset: int, delta: int, limit: int) -> int =
    (offset > limit) ? 501
    : ((delta > (limit - offset)) ? 502
    : (offset + delta));

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 1) ? arena_alloc_check(a1, a2, a3, a4)
    : ((mode == 2) ? frame_slice_check(a1, a2, a3, a4)
    : ((mode == 3) ? batch_mul_cap_check(a1, a2, a3)
    : ((mode == 4) ? ring_span_check(a1, a2, a3, a4)
    : ((mode == 5) ? cursor_advance_check(a1, a2, a3)
    : 999))));
