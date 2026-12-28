// The canonical expression grammar. Each named function exports a rule:
// [opening UTF-16 unit, second unit or -1, precedence, operand binding].
// Ordered relations additionally carry a chain flag (1). Adjacent relations
// form a lazy conjunction with the intervening typed operand shared.
// For a conditional the second unit is its closing delimiter.
// The canonical IR operation is the suffix of the function name.
// Native consumers use *_field(index):int; -2 denotes an absent field.
// The legacy tuple functions below reconstruct the same canonical rule.

/// Native scalar view of the infix_or tuple; -2 means no such field.
fn infix_or_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(124,124,1,2),field,-2);

/// Returns descriptor tuple for binary logical OR operator (||) and precedence.
fn infix_or() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(infix_or_field(0), infix_or_field(1), infix_or_field(2), infix_or_field(3));

/// Native scalar view of the infix_and tuple; -2 means no such field.
fn infix_and_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(38,38,2,3),field,-2);

/// Returns descriptor tuple for binary logical AND operator (&&) and precedence.
fn infix_and() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(infix_and_field(0), infix_and_field(1), infix_and_field(2), infix_and_field(3));

/// Native scalar view of the infix_eq tuple; -2 means no such field.
fn infix_eq_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(61,61,3,4),field,-2);

/// Returns descriptor tuple for equality operator (==) and precedence.
fn infix_eq() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(infix_eq_field(0), infix_eq_field(1), infix_eq_field(2), infix_eq_field(3));

/// Native scalar view of the infix_ne tuple; -2 means no such field.
fn infix_ne_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(33,61,3,4),field,-2);

/// Returns descriptor tuple for inequality operator (!=) and precedence.
fn infix_ne() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(infix_ne_field(0), infix_ne_field(1), infix_ne_field(2), infix_ne_field(3));

/// Native scalar view of the infix_lt tuple; -2 means no such field.
fn infix_lt_field(field:int) -> int
  ensures field >= 0 && field < 5 ? result >= -1 : result == -2
  = ints_get(
    ints(60,-1,4,5,1),field,-2);

/// Returns descriptor tuple for less-than operator (<) and precedence.
fn infix_lt() -> ints
  ensures ints_len(result) == 5
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  ensures ints_get(result,4,0) == 1
  = ints(infix_lt_field(0), infix_lt_field(1), infix_lt_field(2), infix_lt_field(3), infix_lt_field(4));

/// Native scalar view of the infix_lte tuple; -2 means no such field.
fn infix_lte_field(field:int) -> int
  ensures field >= 0 && field < 5 ? result >= -1 : result == -2
  = ints_get(
    ints(60,61,4,5,1),field,-2);

/// Returns descriptor tuple for less-than-or-equal operator (<=) and precedence.
fn infix_lte() -> ints
  ensures ints_len(result) == 5
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  ensures ints_get(result,4,0) == 1
  = ints(infix_lte_field(0), infix_lte_field(1), infix_lte_field(2), infix_lte_field(3), infix_lte_field(4));

/// Native scalar view of the infix_gt tuple; -2 means no such field.
fn infix_gt_field(field:int) -> int
  ensures field >= 0 && field < 5 ? result >= -1 : result == -2
  = ints_get(
    ints(62,-1,4,5,1),field,-2);

/// Returns descriptor tuple for greater-than operator (>) and precedence.
fn infix_gt() -> ints
  ensures ints_len(result) == 5
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  ensures ints_get(result,4,0) == 1
  = ints(infix_gt_field(0), infix_gt_field(1), infix_gt_field(2), infix_gt_field(3), infix_gt_field(4));

/// Native scalar view of the infix_gte tuple; -2 means no such field.
fn infix_gte_field(field:int) -> int
  ensures field >= 0 && field < 5 ? result >= -1 : result == -2
  = ints_get(
    ints(62,61,4,5,1),field,-2);

/// Returns descriptor tuple for greater-than-or-equal operator (>=) and precedence.
fn infix_gte() -> ints
  ensures ints_len(result) == 5
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  ensures ints_get(result,4,0) == 1
  = ints(infix_gte_field(0), infix_gte_field(1), infix_gte_field(2), infix_gte_field(3), infix_gte_field(4));

/// Native scalar view of the infix_add tuple; -2 means no such field.
fn infix_add_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(43,-1,5,6),field,-2);

/// Returns descriptor tuple for addition operator (+) and precedence.
fn infix_add() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(infix_add_field(0), infix_add_field(1), infix_add_field(2), infix_add_field(3));

/// Native scalar view of the infix_sub tuple; -2 means no such field.
fn infix_sub_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(45,-1,5,6),field,-2);

/// Returns descriptor tuple for subtraction operator (-) and precedence.
fn infix_sub() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(infix_sub_field(0), infix_sub_field(1), infix_sub_field(2), infix_sub_field(3));

/// Native scalar view of the infix_mul tuple; -2 means no such field.
fn infix_mul_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(42,-1,6,7),field,-2);

/// Returns descriptor tuple for multiplication operator (*) and precedence.
fn infix_mul() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(infix_mul_field(0), infix_mul_field(1), infix_mul_field(2), infix_mul_field(3));
/// Native scalar view of the infix_div tuple; -2 means no such field.
fn infix_div_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(47,-1,6,7),field,-2);

/// Returns descriptor tuple for division operator (/) and precedence.
fn infix_div() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(infix_div_field(0), infix_div_field(1), infix_div_field(2), infix_div_field(3));

/// Native scalar view of the infix_rem tuple; -2 means no such field.
fn infix_rem_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(37,-1,6,7),field,-2);

/// Returns descriptor tuple for remainder operator (%) and precedence.
fn infix_rem() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) >= 1 && ints_get(result,3,0) == ints_get(result,2,0)+1
  = ints(infix_rem_field(0), infix_rem_field(1), infix_rem_field(2), infix_rem_field(3));

/// Native scalar view of the prefix_not tuple; -2 means no such field.
fn prefix_not_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(33,-1,7,7),field,-2);

/// Returns descriptor tuple for unary logical NOT operator (!) and precedence.
fn prefix_not() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) == ints_get(result,3,0) && ints_get(result,2,0) >= 1
  = ints(prefix_not_field(0), prefix_not_field(1), prefix_not_field(2), prefix_not_field(3));

/// Native scalar view of the prefix_neg tuple; -2 means no such field.
fn prefix_neg_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(45,-1,7,7),field,-2);

/// Returns descriptor tuple for unary negation operator (-) and precedence.
fn prefix_neg() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,0) == ints_get(result,3,0) && ints_get(result,2,0) >= 1
  = ints(prefix_neg_field(0), prefix_neg_field(1), prefix_neg_field(2), prefix_neg_field(3));

/// Native scalar view of the conditional_if tuple; -2 means no such field.
fn conditional_if_field(field:int) -> int
  ensures field >= 0 && field < 4 ? result >= -1 : result == -2
  = ints_get(
    ints(63,58,0,0),field,-2);

/// Returns descriptor tuple for ternary conditional operator (?:) markers.
fn conditional_if() -> ints
  ensures ints_len(result) == 4
  ensures ints_get(result,2,-1) == 0 && ints_get(result,3,-1) == 0
  = ints(conditional_if_field(0), conditional_if_field(1), conditional_if_field(2), conditional_if_field(3));

// Operator descriptor ABI v2: the existing 16 rules retain their stable
// semantic IDs and v1 field APIs. Expanded precedence rank is v1 prec*10,
// leaving room for bitwise/shift operators without changing v1 descriptors.
// IDs 0..15: OR, AND, EQ, NE, LT, LTE, GT, GTE, ADD, SUB, MUL, DIV, REM,
//             NOT, NEG, IF; 16..20: bit OR, XOR, AND, SHL, SHR.
// Fields: 0 first UTF-16 unit, 1 second/-1, 2 rank, 3 right binding,
//         4 chain flag or absent, 5 operand/result bit width,
//         6 shift count mask, 7 right shift mode. -2 means absent.
// Profiles: 0 source-native compatibility (logical SHR); 1 TIR signed
// i64 (arithmetic SHR). These profiles record an existing divergence;
// they do not change the native >> meaning or assert Surface opt parity.
// Right shift mode: 1 zero-fill logical, 2 sign-fill arithmetic.
// Both shifts mask count to low 6 bits and operate on 64-bit words;
// SHL wraps, bitwise operators preserve bit patterns. Metadata is not
// evidence that every parser/lowering implements the descriptor yet.

/// Return the number of stable semantic operator identities in ABI v2.
fn syntax_operator_count_v2() -> int = 21;

/// Dispatch the existing v1 scalar field API without duplicating legacy tuples.
fn syntax_operator_legacy_field(rule:int,field:int) -> int =
  rule==0 ? infix_or_field(field) :
  rule==1 ? infix_and_field(field) :
  rule==2 ? infix_eq_field(field) :
  rule==3 ? infix_ne_field(field) :
  rule==4 ? infix_lt_field(field) :
  rule==5 ? infix_lte_field(field) :
  rule==6 ? infix_gt_field(field) :
  rule==7 ? infix_gte_field(field) :
  rule==8 ? infix_add_field(field) :
  rule==9 ? infix_sub_field(field) :
  rule==10 ? infix_mul_field(field) :
  rule==11 ? infix_div_field(field) :
  rule==12 ? infix_rem_field(field) :
  rule==13 ? prefix_not_field(field) :
  rule==14 ? prefix_neg_field(field) :
  rule==15 ? conditional_if_field(field) : -2;

/// Return the expanded precedence rank; bitwise ranks are anchored to live legacy families.
fn syntax_operator_rank_v2(rule:int) -> int =
  rule>=0 && rule<16 ? syntax_operator_legacy_field(rule,2)*10 :
  rule==16 ? infix_and_field(2)*10+2 :
  rule==17 ? infix_and_field(2)*10+3 :
  rule==18 ? infix_and_field(2)*10+5 :
  rule==19 || rule==20 ? infix_lt_field(2)*10+5 : -2;

/// Return a first or second token unit of the five new bitwise/shift rules.
fn syntax_operator_bit_token(rule:int,field:int) -> int =
  field==0 ? (rule==16 ? 124 : rule==17 ? 94 : rule==18 ? 38 :
    rule==19 ? 60 : rule==20 ? 62 : -2) :
  field==1 ? (rule>=16 && rule<=18 ? -1 :
    rule==19 ? 60 : rule==20 ? 62 : -2) : -2;

/// Query the canonical expanded operator metadata for an explicit compatibility profile.
fn syntax_operator_field_v2(rule:int,field:int,profile:int) -> int =
  rule<0 || rule>=syntax_operator_count_v2() || (profile!=0 && profile!=1) ? -2 :
  field<0 || field>7 ? -2 :
  field==0 || field==1 ? (rule<16 ? syntax_operator_legacy_field(rule,field) :
    syntax_operator_bit_token(rule,field)) :
  field==2 ? syntax_operator_rank_v2(rule) :
  field==3 ? (rule>=13 && rule<=15 ? syntax_operator_rank_v2(rule) :
    syntax_operator_rank_v2(rule)+1) :
  field==4 ? (rule<16 ? syntax_operator_legacy_field(rule,4) : -2) :
  field==5 ? (rule>=16 ? 64 : -2) :
  field==6 ? (rule==19 || rule==20 ? 63 : -2) :
  field==7 && rule==20 ? (profile==0 ? 1 : 2) : -2;

/// Normalize a signed shift count to the explicit 64-bit compatibility mask.
fn syntax_shift_count_v2(count:int) -> int = count & 63;
