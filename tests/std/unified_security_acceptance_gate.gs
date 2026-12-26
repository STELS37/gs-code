fn any_gt_u32(a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (a1 > 4294967295 || a2 > 4294967295 || a3 > 4294967295 || a4 > 4294967295 || a5 > 4294967295 || a6 > 4294967295 || a7 > 4294967295) ? 1 : 0;

fn gate_arena_frame(cursor: int, req_len: int, align_ok: int, cap: int, hdr_len: int, total_len: int) -> int =
    (align_ok == 0) ? 101
    : ((cursor > cap) ? 102
    : ((req_len == 0 || req_len > (cap - cursor)) ? 103
    : ((hdr_len == 0 || hdr_len > total_len) ? 104
    : 0)));

fn gate_parser_stream(magic_ok: int, ver: int, count: int, elem_size: int, total_bytes: int, max_bytes: int) -> int =
    (magic_ok == 0) ? 201
    : ((ver == 0 || ver > 2) ? 202
    : ((max_bytes == 0 || total_bytes > max_bytes) ? 203
    : ((elem_size == 0 || count > (4294967295 / elem_size)) ? 204
    : (((count * elem_size) > total_bytes) ? 205
    : 0))));

fn gate_ipc_syscall(err_code: int, retries: int, max_retries: int, transferred: int, declared: int, cloexec_ok: int) -> int =
    (cloexec_ok == 0) ? 301
    : ((err_code == 32 || err_code == 104 || err_code == 110) ? 302
    : (((err_code == 4 || err_code == 11) && retries >= max_retries) ? 303
    : ((err_code != 0 && err_code != 4 && err_code != 11) ? 304
    : ((declared == 0 || transferred > declared) ? 305
    : ((transferred < declared) ? 306
    : 0)))));

fn gate_cli_path(has_nul: int, has_dotdot: int, is_symlink: int, argc: int, max_argc: int, path_len: int, max_path: int) -> int =
    (has_nul != 0) ? 401
    : ((has_dotdot != 0) ? 402
    : ((is_symlink != 0) ? 403
    : ((max_argc == 0 || argc == 0 || argc > max_argc) ? 404
    : ((max_path == 0 || path_len == 0 || path_len > max_path) ? 405
    : 0))));

fn gate_cross_layer_combine(r1: int, r2: int, r3: int, r4: int) -> int =
    (r1 != 0) ? 501
    : ((r2 != 0) ? 502
    : ((r3 != 0) ? 503
    : ((r4 != 0) ? 504
    : 0)));

fn gate_ipc_path_envelope(magic: int, decl_len: int, recv_len: int, err_code: int, has_nul: int, has_dotdot: int, max_len: int) -> int =
    (magic != 1196640592) ? 601
    : ((max_len == 0 || decl_len == 0 || decl_len > max_len) ? 602
    : ((err_code == 32 || err_code == 104 || err_code == 110) ? 603
    : ((recv_len < decl_len) ? 604
    : ((recv_len > decl_len) ? 605
    : ((has_nul != 0) ? 606
    : ((has_dotdot != 0) ? 607
    : 0))))));

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (any_gt_u32(a1, a2, a3, a4, a5, a6, a7) != 0) ? 901
    : ((mode == 1) ? gate_arena_frame(a1, a2, a3, a4, a5, a6)
    : ((mode == 2) ? gate_parser_stream(a1, a2, a3, a4, a5, a6)
    : ((mode == 3) ? gate_ipc_syscall(a1, a2, a3, a4, a5, a6)
    : ((mode == 4) ? gate_cli_path(a1, a2, a3, a4, a5, a6, a7)
    : ((mode == 5) ? gate_cross_layer_combine(a1, a2, a3, a4)
    : ((mode == 6) ? gate_ipc_path_envelope(a1, a2, a3, a4, a5, a6, a7)
    : 999))))));
