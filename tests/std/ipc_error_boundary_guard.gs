fn any_gt_u32(a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (a1 > 4294967295 || a2 > 4294967295 || a3 > 4294967295 || a4 > 4294967295 || a5 > 4294967295 || a6 > 4294967295 || a7 > 4294967295) ? 1 : 0;

fn syscall_retry_classify(err_code: int, retries_used: int, max_retries: int) -> int =
    (err_code == 0) ? 0
    : ((err_code == 32 || err_code == 104) ? 103
    : ((err_code == 110) ? 104
    : ((err_code != 4 && err_code != 11) ? 105
    : ((max_retries == 0) ? 101
    : ((retries_used < max_retries) ? 1
    : 102)))));

fn short_io_progress_check(requested: int, transferred: int, total_done: int, max_total: int, eof_flag: int) -> int =
    (requested == 0) ? 201
    : ((transferred > requested) ? 202
    : ((total_done > max_total || transferred > (max_total - total_done)) ? 203
    : ((transferred == 0 && eof_flag != 0) ? 204
    : ((transferred == 0) ? 205
    : ((transferred < requested) ? 2
    : 0)))));

fn ipc_frame_header_check(magic: int, hdr_ver: int, payload_len: int, max_payload: int, flags: int) -> int =
    (magic != 1196640592) ? 301
    : ((hdr_ver == 0 || hdr_ver > 2) ? 302
    : ((max_payload == 0) ? 303
    : ((payload_len == 0) ? 304
    : ((payload_len > max_payload) ? 305
    : ((flags > 7) ? 306
    : 0)))));

fn pipe_fd_guard(fd_val: int, is_nonblock: int, is_cloexec: int, max_fd: int) -> int =
    (max_fd == 0) ? 401
    : ((fd_val < 3) ? 402
    : ((fd_val >= max_fd) ? 403
    : ((is_cloexec == 0) ? 404
    : ((is_nonblock == 0) ? 405
    : 0))));

fn partial_frame_reassembly_check(declared_len: int, buffered_len: int, chunk_len: int, max_frame: int) -> int =
    (max_frame == 0) ? 501
    : ((declared_len == 0) ? 502
    : ((declared_len > max_frame) ? 503
    : ((buffered_len > declared_len) ? 504
    : ((chunk_len == 0) ? 505
    : ((chunk_len > (declared_len - buffered_len)) ? 506
    : (((buffered_len + chunk_len) < declared_len) ? 3
    : 0))))));

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (any_gt_u32(a1, a2, a3, a4, a5, a6, a7) != 0) ? 901
    : ((mode == 1) ? syscall_retry_classify(a1, a2, a3)
    : ((mode == 2) ? short_io_progress_check(a1, a2, a3, a4, a5)
    : ((mode == 3) ? ipc_frame_header_check(a1, a2, a3, a4, a5)
    : ((mode == 4) ? pipe_fd_guard(a1, a2, a3, a4)
    : ((mode == 5) ? partial_frame_reassembly_check(a1, a2, a3, a4)
    : 999)))));
