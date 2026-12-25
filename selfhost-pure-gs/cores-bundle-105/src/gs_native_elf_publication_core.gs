fn publish_frame(i: int) -> int =
    (i == 0) ? 72 : (i == 1) ? 129 : (i == 2) ? 236 : (i == 3) ? 64 : (i == 4) ? 1
    : (i == 5) ? 1 : (i == 6) ? 0 : (i == 7) ? 72 : (i == 8) ? 137 : (i == 9) ? 230
    : (i == 10) ? 186 : (i == 11) ? 8 : (i == 12) ? 1 : (i == 13) ? 0 : (i == 14) ? 0 : -1;

fn publish_load_length(i: int) -> int =
    (i == 0) ? 76 : (i == 1) ? 139 : (i == 2) ? 36 : (i == 3) ? 36 : (i == 4) ? 77
    : (i == 5) ? 133 : (i == 6) ? 228 : (i == 7) ? 15 : (i == 8) ? 136 : (i == 9) ? -2 : -1;

fn publish_name_begin(i: int) -> int =
    (i == 0) ? 72 : (i == 1) ? 141 : (i == 2) ? 116 : (i == 3) ? 36 : (i == 4) ? 8
    : (i == 5) ? 128 : (i == 6) ? 62 : (i == 7) ? 0 : (i == 8) ? 15 : (i == 9) ? 132
    : (i == 10) ? -2 : (i == 11) ? 49 : (i == 12) ? 201 : -1;

fn publish_close(i: int) -> int =
    (i == 0) ? 76 : (i == 1) ? 137 : (i == 2) ? 239 : (i == 3) ? 184 : (i == 4) ? 3
    : (i == 5) ? 0 : (i == 6) ? 0 : (i == 7) ? 0 : (i == 8) ? 15 : (i == 9) ? 5 : -1;

fn publish_close_checked(i: int) -> int =
    (i == 0) ? 72 : (i == 1) ? 133 : (i == 2) ? 192 : (i == 3) ? 15 : (i == 4) ? 133 : (i == 5) ? -2 : -1;

fn publish_fsync_file(i: int) -> int =
    (i == 0) ? 76 : (i == 1) ? 137 : (i == 2) ? 239 : (i == 3) ? 184 : (i == 4) ? 74
    : (i == 5) ? 0 : (i == 6) ? 0 : (i == 7) ? 0 : (i == 8) ? 15 : (i == 9) ? 5
    : (i == 10) ? 72 : (i == 11) ? 131 : (i == 12) ? 248 : (i == 13) ? 252 : (i == 14) ? 15
    : (i == 15) ? 132 : (i == 16) ? -2 : (i == 17) ? 72 : (i == 18) ? 133 : (i == 19) ? 192
    : (i == 20) ? 15 : (i == 21) ? 133 : (i == 22) ? -2 : -1;

fn publish_fsync_dir(i: int) -> int =
    (i == 0) ? 191 : (i == 1) ? 3 : (i == 2) ? 0 : (i == 3) ? 0 : (i == 4) ? 0
    : (i == 5) ? 184 : (i == 6) ? 74 : (i == 7) ? 0 : (i == 8) ? 0 : (i == 9) ? 0
    : (i == 10) ? 15 : (i == 11) ? 5 : (i == 12) ? 72 : (i == 13) ? 131 : (i == 14) ? 248
    : (i == 15) ? 252 : (i == 16) ? 15 : (i == 17) ? 132 : (i == 18) ? -2 : (i == 19) ? 72
    : (i == 20) ? 133 : (i == 21) ? 192 : (i == 22) ? 15 : (i == 23) ? 133 : (i == 24) ? -2 : -1;

fn publish_plan(i: int) -> int =
    (i >= 0) ? ((i <= 16) ? i : -1) : -1;

fn publish_jump(i: int) -> int =
    (i == 0) ? 233 : (i == 1) ? -2 : -1;

fn publish_chunk_out(i: int) -> int =
    (i == 0) ? 72 : (i == 1) ? 141 : (i == 2) ? 180 : (i == 3) ? 36 : (i == 4) ? 64
    : (i == 5) ? 1 : (i == 6) ? 0 : (i == 7) ? 0 : (i == 8) ? 76 : (i == 9) ? 137
    : (i == 10) ? 242 : (i == 11) ? 76 : (i == 12) ? 137 : (i == 13) ? 239 : -1;

fn publish_chunk_done(i: int) -> int =
    (i == 0) ? 77 : (i == 1) ? 41 : (i == 2) ? 244 : (i == 3) ? 233 : (i == 4) ? -2 : -1;

fn publish_len(table: int) -> int =
    (table == 0) ? 15
    : (table == 1) ? 10
    : (table == 2) ? 13
    : (table == 3) ? 28
    : (table == 4) ? 25
    : (table == 5) ? 15
    : (table == 6) ? 29
    : (table == 7) ? 38
    : (table == 8) ? 65
    : (table == 9) ? 24
    : (table == 10) ? 54
    : (table == 11) ? 30
    : (table == 12) ? 14
    : (table == 13) ? 5
    : (table == 14) ? 23
    : (table == 15) ? 10
    : (table == 16) ? 6
    : (table == 17) ? 46
    : (table == 18) ? 29
    : (table == 19) ? 6
    : (table == 20) ? 25
    : (table == 21) ? 2
    : (table == 22) ? 17
    : (table == 23) ? 316
    : -1;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? publish_len(a1)
    : (mode == 1) ? publish_frame(a1)
    : (mode == 2) ? publish_load_length(a1)
    : (mode == 3) ? publish_name_begin(a1)
    : (mode == 4) ? publish_close(a1)
    : (mode == 5) ? publish_close_checked(a1)
    : (mode == 6) ? publish_fsync_file(a1)
    : (mode == 7) ? publish_fsync_dir(a1)
    : (mode == 8) ? publish_plan(a1)
    : (mode == 9) ? publish_jump(a1)
    : (mode == 10) ? publish_chunk_out(a1)
    : (mode == 11) ? publish_chunk_done(a1)
    : -1;
