fn graph_reference_width(count: int) -> int =
    (count <= 255) ? 1
    : (count <= 65535) ? 2
    : (count <= 4294967295) ? 4
    : 8;

fn graph_valid_reference(idx: int, count: int) -> int =
    (idx >= 0) ? ((idx < count) ? 1 : 0) : 0;

fn graph_row_size(off_cur: int, off_next: int, row_idx: int, row_len: int) -> int =
    (row_idx >= 0) ? (((row_idx + 1) < row_len) ? (off_next - off_cur) : 0) : 0;

fn graph_offset_step(prev_off: int, delta: int) -> int =
    prev_off + delta;

fn graph_child_check(off_cur: int, off_next: int, row_idx: int, row_len: int, slot: int) -> int =
    (row_idx >= 0)
    ? (((row_idx + 1) < row_len)
       ? ((slot >= 0) ? ((slot < (off_next - off_cur)) ? (off_cur + slot) : -1) : -1)
       : -1)
    : -1;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? graph_reference_width(a1)
    : (mode == 1) ? graph_valid_reference(a1, a2)
    : (mode == 2) ? graph_row_size(a1, a2, a3, a4)
    : (mode == 3) ? graph_offset_step(a1, a2)
    : (mode == 4) ? graph_child_check(a1, a2, a3, a4, a5)
    : 99;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
