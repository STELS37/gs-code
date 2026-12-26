fn any_gt_u32(a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (a1 > 4294967295 || a2 > 4294967295 || a3 > 4294967295 || a4 > 4294967295 || a5 > 4294967295 || a6 > 4294967295 || a7 > 4294967295) ? 1 : 0;

fn syscall_allowlist_check(sys_nr: int, in_allowlist: int, is_exec_or_ptrace: int, is_net_denied: int, seccomp_armed: int) -> int =
    (seccomp_armed == 0) ? 101
    : ((is_exec_or_ptrace != 0) ? 102
    : ((is_net_denied != 0) ? 103
    : ((in_allowlist == 0) ? 104
    : 0)));

fn umask_hygiene_check(umask_val: int, require_077: int) -> int =
    (umask_val > 511) ? 201
    : ((require_077 != 0 && (umask_val % 64) != 63) ? 202
    : ((require_077 == 0 && (((umask_val / 2) % 2) == 0 || ((umask_val / 16) % 2) == 0)) ? 203
    : 0));

fn tempfile_atomic_check(has_o_excl: int, has_o_creat: int, has_o_nofollow: int, has_o_cloexec: int, entropy_bits: int, is_symlink_target: int, mode_octal: int) -> int =
    (is_symlink_target != 0) ? 301
    : ((has_o_creat == 0 || has_o_excl == 0) ? 302
    : ((has_o_nofollow == 0) ? 303
    : ((has_o_cloexec == 0) ? 304
    : ((entropy_bits < 64) ? 305
    : ((mode_octal != 384) ? 306
    : 0)))));

fn fd_cloexec_hygiene_check(fd_num: int, cloexec_set: int, inherited_leak_cnt: int, max_open_fds: int, open_fds: int) -> int =
    (max_open_fds == 0) ? 401
    : ((inherited_leak_cnt != 0) ? 402
    : ((fd_num >= 3 && cloexec_set == 0) ? 403
    : ((open_fds > max_open_fds) ? 404
    : 0)));

fn combined_sandbox_hygiene_gate(r1: int, r2: int, r3: int, r4: int) -> int =
    (r1 != 0) ? 501
    : ((r2 != 0) ? 502
    : ((r3 != 0) ? 503
    : ((r4 != 0) ? 504
    : 0)));

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (any_gt_u32(a1, a2, a3, a4, a5, a6, a7) != 0) ? 901
    : ((mode == 1) ? syscall_allowlist_check(a1, a2, a3, a4, a5)
    : ((mode == 2) ? umask_hygiene_check(a1, a2)
    : ((mode == 3) ? tempfile_atomic_check(a1, a2, a3, a4, a5, a6, a7)
    : ((mode == 4) ? fd_cloexec_hygiene_check(a1, a2, a3, a4, a5)
    : ((mode == 5) ? combined_sandbox_hygiene_gate(a1, a2, a3, a4)
    : 999)))));
