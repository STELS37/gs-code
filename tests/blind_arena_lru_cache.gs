fn blind_arena_lru_cache(
    entries: int,
    capacity: int,
    hit: int,
    pinned: int,
    ttl_ok: int,
    epoch_ok: int
) -> int =
    (epoch_ok != 1) ? 50 :
    (capacity <= 0) ? 51 :
    (entries < 0) ? 52 :
    (entries > capacity) ? 53 :
    (hit == 1) ? ((ttl_ok == 1) ? 1 : 2) :
    (entries < capacity) ? 3 :
    (pinned == 1) ? 4 :
    5;
