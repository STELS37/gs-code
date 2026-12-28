import "std/unicode_text.gs"

/// Return the first broken Unicode-only assertion (0 = all checks pass).
effect(exit) fn main() -> int =
  sys_exit(
    (utf16_is_high_surrogate(55295) != 0 || utf16_is_high_surrogate(55296) != 1 ||
     utf16_is_high_surrogate(56319) != 1 || utf16_is_high_surrogate(56320) != 0) ? 1 :
    (utf16_is_low_surrogate(56319) != 0 || utf16_is_low_surrogate(56320) != 1 ||
     utf16_is_low_surrogate(57343) != 1 || utf16_is_low_surrogate(57344) != 0) ? 2 :
    (utf16_decode_pair(55296, 56320) != 65536 || utf16_decode_pair(56319, 57343) != 1114111) ? 3 :
    (utf16_encode_hi(128512) != 55357 || utf16_encode_lo(128512) != 56832 ||
     utf16_decode_pair(55357, 56832) != 128512) ? 4 :
    (utf16_decode_pair(56832, 55357) != (0 - 1) || utf16_decode_pair(55295, 56320) != (0 - 1) ||
     utf16_decode_pair(55296, 57344) != (0 - 1)) ? 5 : 0);
