fn storage_disjoint(a: int, n: int, b: int, m: int) -> int =
    (n > 0) ? ((m > 0) ? (((a + n) <= b) ? 1 : (((b + m) <= a) ? 1 : 0)) : -1) : -1;

fn storage_fits(p0: int, p1: int, p2: int) -> int =
    (p0 >= 0) ? ((p1 >= 0) ? ((p1 <= (p2 - p0)) ? 1 : 0) : 0) : 0;

fn storage_align(p0: int, p1: int, p2: int) -> int =
    (p0 >= 0) ? ((p2 > 0) ? ((p1 >= 0) ? ((p1 < p2) ? ((p1 == 0) ? p0 : ((p0 + p2) - p1)) : -1) : -1) : -1) : -1;

fn storage_order(p0: int, p1: int, p2: int) -> int =
    (p0 == 1) ? ((p1 != 0) ? p1 : p2) : p2;

fn storage_choice(p0: int, p1: int, p2: int) -> int =
    (p0 == 1) ? 1 : (p1 == 1) ? 2 : (p2 == 1) ? 3 : 0;

fn storage_summary_slot(p0: int, p1: int, p2: int) -> int =
    (p0 == 1) ? ((p1 == 1) ? 0 : ((p2 == 1) ? 1 : 2)) : ((p2 == 1) ? 1 : 2);

fn storage_remaining(p0: int, p1: int) -> int =
    (p1 >= 0) ? ((p1 <= p0) ? (p0 - p1) : -1) : -1;

fn storage_single_rotation_law(a: int, b: int, c: int) -> int =
    (a >= b) ? (((a - b) <= 1) ? (((a + 1) - c) == 2 ? 1 : 0) : 0) : 0;

fn storage_coordinate_width(p0: int) -> int =
    (p0 >= 0) ? ((p0 <= 4294967295) ? 4 : 8) : -1;

fn storage_record_layout(p0: int, p1: int, idx: int) -> int =
    (idx == 0) ? 0
    : (idx == 1) ? (p0 * p1)
    : (idx == 2) ? (2 * p0 * p1)
    : (idx == 3) ? (3 * p0 * p1)
    : (idx == 4) ? (p0 * ((3 * p1) + 8))
    : (idx == 5) ? (p0 * ((3 * p1) + 9))
    : -1;

fn storage_link_index(node: int, side: int, records: int) -> int =
    (node < records) ? ((side <= 1) ? ((2 * node) + side) : -1) : -1;

fn storage_field_slack(records: int, idx: int, extent: int, base: int, step: int, off: int, bytes: int) -> int =
    (records >= 1) ? ((idx < records) ? ((step >= 1) ? ((bytes >= 1) ? (((base + step) <= extent) ? (((off + bytes) <= step) ? ((records * ((extent - base) - step)) + ((((records - idx) - 1) * step) + ((step - off) - bytes))) : -1) : -1) : -1) : -1) : -1) : -1;

fn storage_field_address(records: int, idx: int, base: int, step: int, off: int) -> int =
    (records >= 1) ? ((idx < records) ? ((step >= 1) ? (((records * base) + (idx * step)) + off) : -1) : -1) : -1;

fn storage_transfer(p0: int, p1: int) -> int =
    (p0 == (p1 + 1)) ? 1 : 0;

fn storage_owner_step(owners: int, acquire: int) -> int =
    (acquire == 1) ? (owners + 1) : ((owners > 0) ? (owners - 1) : -1);

fn storage_relocated_slack(base: int, span: int, rel: int, width: int, cap: int) -> int =
    (width > 0) ? (((rel + width) <= span) ? (((base + span) <= cap) ? (((cap - base) - span) + ((span - rel) - width)) : -1) : -1) : -1;

fn storage_branch_requirement(largest: int, second: int) -> int =
    (largest >= second) ? ((largest >= (second + 1)) ? largest : (second + 1)) : -1;

fn storage_transfer_edges(p0: int, p1: int, p2: int) -> int =
    (p0 == (p1 + 1)) ? ((p2 == 1) ? 1 : 0) : 0;

fn storage_pointwise_extent(count: int, length: int) -> int =
    (count <= 0) ? 0 : ((count <= length) ? count : length);

fn storage_pointwise_union(left: int, right: int, length: int) -> int =
    (left <= length) ? ((right <= length) ? ((left >= right) ? left : right) : -1) : -1;

fn storage_tile_count(length: int, start: int, pitch: int) -> int =
    (start <= length) ? ((pitch > 0) ? (((length - start) < pitch) ? (length - start) : pitch) : -1) : -1;

fn storage_tile_index(lane: int, pitch: int, idx: int) -> int =
    (pitch > 0) ? ((idx < pitch) ? ((lane * pitch) + idx) : -1) : -1;

fn storage_stream_slot(lanes: int, pitch: int, slots: int, idx: int) -> int =
    (pitch > 0) ? ((slots > 0) ? ((idx < slots) ? ((lanes * pitch) + idx) : -1) : -1) : -1;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? storage_disjoint(a1, a2, a3, a4)
    : (mode == 1) ? storage_fits(a1, a2, a3)
    : (mode == 2) ? storage_align(a1, a2, a3)
    : (mode == 3) ? storage_order(a1, a2, a3)
    : (mode == 4) ? storage_choice(a1, a2, a3)
    : (mode == 5) ? storage_summary_slot(a1, a2, a3)
    : (mode == 6) ? storage_remaining(a1, a2)
    : (mode == 7) ? storage_single_rotation_law(a1, a2, a3)
    : (mode == 8) ? storage_coordinate_width(a1)
    : (mode == 9) ? storage_record_layout(a1, a2, a3)
    : (mode == 10) ? storage_link_index(a1, a2, a3)
    : (mode == 11) ? storage_field_slack(a1, a2, a3, a4, a5, a6, a7)
    : (mode == 12) ? storage_field_address(a1, a2, a3, a4, a5)
    : (mode == 13) ? storage_transfer(a1, a2)
    : (mode == 14) ? storage_owner_step(a1, a2)
    : (mode == 15) ? storage_relocated_slack(a1, a2, a3, a4, a5)
    : (mode == 16) ? storage_branch_requirement(a1, a2)
    : (mode == 17) ? storage_transfer_edges(a1, a2, a3)
    : (mode == 18) ? storage_pointwise_extent(a1, a2)
    : (mode == 19) ? storage_pointwise_union(a1, a2, a3)
    : (mode == 20) ? storage_tile_count(a1, a2, a3)
    : (mode == 21) ? storage_tile_index(a1, a2, a3)
    : (mode == 22) ? storage_stream_slot(a1, a2, a3, a4)
    : -1;
