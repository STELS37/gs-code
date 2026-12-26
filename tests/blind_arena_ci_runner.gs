fn blind_arena_ci_runner(
    spec_tokens: int,
    stale_refs: int,
    tasks_ok: int,
    det_ok: int,
    empty_env_ok: int,
    fd_leaks: int
) -> int =
    (spec_tokens <= 0) ? 40 :
    (spec_tokens >= 2000) ? 41 :
    (stale_refs != 0) ? 42 :
    (tasks_ok != 3) ? 43 :
    (det_ok != 1) ? 44 :
    (empty_env_ok != 1) ? 45 :
    (fd_leaks != 0) ? 46 :
    0;
