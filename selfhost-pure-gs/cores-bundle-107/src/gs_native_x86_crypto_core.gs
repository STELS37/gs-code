fn crypto_word_endian(i: int) -> int =
    (i == 0) ? 3 : (i == 1) ? 2 : (i == 2) ? 1 : (i == 3) ? 0
    : (i == 4) ? 7 : (i == 5) ? 6 : (i == 6) ? 5 : (i == 7) ? 4
    : (i == 8) ? 11 : (i == 9) ? 10 : (i == 10) ? 9 : (i == 11) ? 8
    : (i == 12) ? 15 : (i == 13) ? 14 : (i == 14) ? 13 : (i == 15) ? 12
    : -1;

fn crypto_gcm_nibble_mask(i: int) -> int =
    (i >= 0) ? ((i <= 15) ? 15 : -1) : -1;

fn crypto_gcm_reverse_nibbles(i: int) -> int =
    (i == 0) ? 0 : (i == 1) ? 8 : (i == 2) ? 4 : (i == 3) ? 12
    : (i == 4) ? 2 : (i == 5) ? 10 : (i == 6) ? 6 : (i == 7) ? 14
    : (i == 8) ? 1 : (i == 9) ? 9 : (i == 10) ? 5 : (i == 11) ? 13
    : (i == 12) ? 3 : (i == 13) ? 11 : (i == 14) ? 7 : (i == 15) ? 15
    : -1;

fn crypto_gcm_polynomial(i: int) -> int =
    (i == 0) ? 135 : (i >= 1) ? ((i <= 15) ? 0 : -1) : -1;

fn crypto_internal_return(i: int) -> int =
    (i == 0) ? 195 : -1;

fn gcm_tail_row_hit(row: int, col: int) -> int =
    (row == 0) ? 255
    : (row == 1) ? ((col == 3) ? 255 : 0)
    : (row == 2) ? ((col >= 2) ? ((col <= 3) ? 255 : 0) : 0)
    : (row == 3) ? ((col >= 1) ? ((col <= 3) ? 255 : 0) : 0)
    : (row == 4) ? ((col <= 3) ? 255 : 0)
    : (row == 5) ? ((col <= 3) ? 255 : ((col == 7) ? 255 : 0))
    : (row == 6) ? ((col <= 3) ? 255 : ((col >= 6) ? ((col <= 7) ? 255 : 0) : 0))
    : (row == 7) ? ((col <= 3) ? 255 : ((col >= 5) ? ((col <= 7) ? 255 : 0) : 0))
    : (row == 8) ? ((col <= 7) ? 255 : 0)
    : (row == 9) ? ((col <= 7) ? 255 : ((col == 11) ? 255 : 0))
    : (row == 10) ? ((col <= 7) ? 255 : ((col >= 10) ? ((col <= 11) ? 255 : 0) : 0))
    : (row == 11) ? ((col <= 7) ? 255 : ((col >= 9) ? ((col <= 11) ? 255 : 0) : 0))
    : (row == 12) ? ((col <= 11) ? 255 : 0)
    : (row == 13) ? ((col <= 11) ? 255 : ((col == 15) ? 255 : 0))
    : (row == 14) ? ((col <= 11) ? 255 : ((col >= 14) ? ((col <= 15) ? 255 : 0) : 0))
    : (row == 15) ? ((col <= 11) ? 255 : ((col >= 13) ? ((col <= 15) ? 255 : 0) : 0))
    : -1;

fn crypto_gcm_tail_mask(row: int, col: int) -> int =
    (row >= 0) ? ((row <= 15) ? ((col >= 0) ? ((col <= 15) ? gcm_tail_row_hit(row, col) : -1) : -1) : -1) : -1;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? crypto_word_endian(a1)
    : (mode == 1) ? crypto_gcm_nibble_mask(a1)
    : (mode == 2) ? crypto_gcm_reverse_nibbles(a1)
    : (mode == 3) ? crypto_gcm_polynomial(a1)
    : (mode == 4) ? crypto_internal_return(a1)
    : (mode == 5) ? crypto_gcm_tail_mask(a1, a2)
    : -1;
