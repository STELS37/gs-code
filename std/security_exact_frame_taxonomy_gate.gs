fn any_gt_u32(a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (a1 > 4294967295 || a2 > 4294967295 || a3 > 4294967295 || a4 > 4294967295 || a5 > 4294967295 || a6 > 4294967295 || a7 > 4294967295) ? 1 : 0;

fn exact_frame_len_check(expected_len: int, actual_len: int, hdr_len: int, body_len: int, trailing_bytes: int, silent_trunc_flag: int) -> int =
    (silent_trunc_flag != 0) ? 101
    : ((expected_len == 0) ? 102
    : ((actual_len < expected_len) ? 103
    : ((actual_len > expected_len) ? 104
    : ((trailing_bytes != 0) ? 105
    : ((hdr_len == 0 || hdr_len > expected_len || body_len != (expected_len - hdr_len)) ? 106
    : 0)))));

fn code_to_class(code: int) -> int =
    (code == 0) ? 0
    : ((code >= 101 && code <= 199) ? 1
    : ((code >= 201 && code <= 299) ? 2
    : ((code >= 301 && code <= 399) ? 3
    : ((code >= 401 && code <= 499) ? 4
    : ((code >= 501 && code <= 599) ? 5
    : ((code >= 901 && code <= 999) ? 9
    : 99))))));

fn error_taxonomy_check(code: int, expected_class: int) -> int =
    (code_to_class(code) == 99) ? 201
    : ((code_to_class(code) != expected_class) ? 202
    : 0);

fn multiarch_endian_check(arch_id: int, word_bits: int, little_endian: int, align_bytes: int, pointer_size: int) -> int =
    (arch_id == 0 || arch_id > 3) ? 301
    : ((word_bits != 64) ? 302
    : ((little_endian != 1) ? 303
    : ((pointer_size != 8) ? 304
    : ((align_bytes != 8 && align_bytes != 16) ? 305
    : 0))));

fn ambiguity_reject_check(dup_keys: int, duplicate_hdrs: int, conflicting_lengths: int, unknown_ext_flags: int) -> int =
    (dup_keys != 0) ? 401
    : ((duplicate_hdrs != 0) ? 402
    : ((conflicting_lengths != 0) ? 403
    : ((unknown_ext_flags != 0) ? 404
    : 0)));

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (any_gt_u32(a1, a2, a3, a4, a5, a6, a7) != 0) ? 901
    : ((mode == 1) ? exact_frame_len_check(a1, a2, a3, a4, a5, a6)
    : ((mode == 2) ? error_taxonomy_check(a1, a2)
    : ((mode == 3) ? multiarch_endian_check(a1, a2, a3, a4, a5)
    : ((mode == 4) ? ambiguity_reject_check(a1, a2, a3, a4)
    : 999))));
