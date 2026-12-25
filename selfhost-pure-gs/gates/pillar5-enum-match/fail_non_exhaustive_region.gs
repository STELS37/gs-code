// Negative test: missing Region::US without wildcard _ must fail with ERR_NON_EXHAUSTIVE_MATCH
enum Region { RU = 0, EU = 1, US = 2 };

fn bad_region(args:ints, out:ints, mode:int) -> ints =
    let r = ints_get(args, 0, 0) in
    let cost = match (r) {
        Region::RU => 10,
        Region::EU => 30
    } in
    ints_set(out, 0, mode == 0 ? 1 : cost);
