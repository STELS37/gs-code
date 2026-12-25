fn sl_parse_base(p0: int) -> int = (p0 * 69) + 3380;

fn sl_inventory_base(p0: int) -> int = (p0 * 89) + 3403;

fn sl_expansion_base(p0: int) -> int = (p0 * 126) + 3476;

fn sl_code_base(p0: int) -> int = (p0 * 143) + 2297331;

fn sl_code_words() -> int = 5439552;

fn sl_total(p0: int) -> int = (p0 * 143) + 7736883;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? sl_total(a1)
    : (mode == 1) ? sl_parse_base(a1)
    : (mode == 2) ? sl_inventory_base(a1)
    : (mode == 3) ? sl_expansion_base(a1)
    : (mode == 4) ? sl_code_base(a1)
    : (mode == 5) ? sl_code_words()
    : -1;
