fn record_frame(i: int) -> int =
    (i == 0) ? 72 : (i == 1) ? 129 : (i == 2) ? 236 : (i == 3) ? -1 : -1;

fn record_header(i: int) -> int =
    (i == 0) ? 72 : (i == 1) ? 137 : (i == 2) ? 230 : (i == 3) ? 186 : (i == 4) ? -1 : -1;

fn record_init(i: int) -> int =
    (i == 0) ? 69 : (i == 1) ? 49 : (i == 2) ? 228 : (i == 3) ? 69 : (i == 4) ? 49
    : (i == 5) ? 246 : (i == 6) ? 185 : (i == 7) ? 255 : (i == 8) ? 255 : (i == 9) ? 255
    : (i == 10) ? 255 : -1;

fn record_load(i: int) -> int =
    (i == 0) ? 72 : (i == 1) ? 139 : (i == 2) ? 132 : (i == 3) ? 36 : (i == 4) ? -1 : -1;

fn record_store(i: int) -> int =
    (i == 0) ? 72 : (i == 1) ? 137 : (i == 2) ? 132 : (i == 3) ? 36 : (i == 4) ? -1 : -1;

fn record_region(i: int) -> int =
    (i == 0) ? 72 : (i == 1) ? 57 : (i == 2) ? 200 : (i == 3) ? 15 : (i == 4) ? 135
    : (i == 5) ? -2 : (i == 6) ? 72 : (i == 7) ? 137 : (i == 8) ? 132 : (i == 9) ? 36
    : (i == 10) ? -1 : (i == 11) ? 76 : (i == 12) ? 137 : (i == 13) ? 164 : (i == 14) ? 36
    : (i == 15) ? -1 : (i == 16) ? 72 : (i == 17) ? 193 : (i == 18) ? 224 : (i == 19) ? -3
    : (i == 20) ? 73 : (i == 21) ? 1 : (i == 22) ? 196 : (i == 23) ? 73 : (i == 24) ? 57
    : (i == 25) ? 204 : (i == 26) ? 15 : (i == 27) ? 135 : (i == 28) ? -2 : -1;

fn record_first(i: int) -> int =
    (i == 0) ? 77 : (i == 1) ? 137 : (i == 2) ? 230 : -1;

fn record_bool(i: int) -> int =
    (i == 0) ? 72 : (i == 1) ? 131 : (i == 2) ? 248 : (i == 3) ? 1 : (i == 4) ? 15
    : (i == 5) ? 135 : (i == 6) ? -2 : -1;

fn record_payload(p0: int, i: int) -> int =
    (i == 0) ? 76 : (i == 1) ? 137 : (i == 2) ? 238 : (i == 3) ? 76 : (i == 4) ? 137
    : (i == 5) ? ((p0 == 1) ? 242 : 226) : -1;

fn record_empty(i: int) -> int =
    (i == 0) ? 72 : (i == 1) ? 133 : (i == 2) ? 210 : (i == 3) ? 15 : (i == 4) ? 132 : (i == 5) ? -2 : -1;

fn record_len(table: int) -> int =
    (table == 0) ? 4 : (table == 1) ? 5 : (table == 2) ? 11 : (table == 3) ? 5
    : (table == 4) ? 5 : (table == 5) ? 29 : (table == 6) ? 3 : (table == 7) ? 7
    : (table == 8) ? 52 : (table == 9) ? 6 : (table == 10) ? 6 : -1;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? record_len(a1)
    : (mode == 1) ? record_frame(a1)
    : (mode == 2) ? record_header(a1)
    : (mode == 3) ? record_init(a1)
    : (mode == 4) ? record_load(a1)
    : (mode == 5) ? record_store(a1)
    : (mode == 6) ? record_region(a1)
    : (mode == 7) ? record_first(a1)
    : (mode == 8) ? record_bool(a1)
    : (mode == 9) ? record_payload(a1, a2)
    : (mode == 10) ? record_empty(a1)
    : -1;
