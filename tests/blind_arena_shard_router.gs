fn blind_arena_shard_router(
    bucket: int,
    shards: int,
    quorum_ok: int,
    primary_up: int,
    fallback_up: int,
    fence_ok: int
) -> int =
    (fence_ok != 1) ? 60 :
    (shards <= 0) ? 61 :
    (bucket < 0) ? 62 :
    (bucket >= shards) ? 63 :
    (quorum_ok != 1) ? 64 :
    (primary_up == 1) ? 1 :
    (fallback_up == 1) ? 2 :
    65;
