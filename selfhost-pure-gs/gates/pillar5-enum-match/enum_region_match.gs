// Pillar 5 paired test: enum + exhaustive match (lowers to +0 B int ternary)
enum Region { RU = 0, EU = 1, US = 2 };
enum Transport { Direct = 0, Relay = 1, Quic = 2, Bypass = 3 };

fn enum_region_match(args:ints, out:ints, mode:int) -> ints =
    let r = ints_get(args, 0, 0) in
    let t = ints_get(args, 1, 0) in
    let cost = match (r) {
        Region::RU => match (t) {
            Transport::Direct => 10,
            Transport::Relay => 20,
            Transport::Quic => 15,
            Transport::Bypass => 5
        },
        Region::EU => 30,
        Region::US => 40
    } in
    let r0 = ints_set(out, 0, mode == 0 ? 1 : cost) in
    let r1 = ints_set(r0, 1, r == Region::RU ? 1 : 0) in
    ints_set(r1, 2, t == Transport::Quic ? 1 : 0);
