// Expression parser control. The host supplies lexical facts and owns
// token cursors, semantic values and the continuation stack. GS owns which
// production is selected, when operands are read and when a frame returns.
// Head classes: 0 ordinary, 1 group, 2 prefix, 3 decimal, 4 quoted,
// 5 explicit integer keyword, 6 boolean, 7 contextual lexical definition.
// Call facts: 0 not callable
// spelling, 1 iteration, 2 primitive, 3 simple identifier.
// Productions: 0 binding, 1 group, 2 prefix, 3 decimal, 4 quoted,
// 5 explicit integer, 6 boolean, 7 iteration, 8 primitive, 9 direct, 10 lexical definition.

/// Constructs parser atom descriptor for head token, parens, and callable flag.
fn parser_atom(head:int, paren:bool, callable:int) -> int
  ensures result >= 0 && result <= 10
  = head == 7 ? 10 : head >= 1 && head <= 4 ? head :
    head == 5 && paren ? 5 :
    head == 6 ? 6 :
    paren && callable >= 1 && callable <= 3 ? callable+6 : 0;

/// Returns true when binding power meets or exceeds minimum precedence.
fn parser_follow(minimum:int, binding:int) -> bool
  ensures result == (binding >= minimum)
  = binding >= minimum;

// A group has binding power zero and a read/require continuation.
// The operand is passed through without allocating a semantic node.
// [binding, closing code unit, read child, require delimiter].
/// Returns descriptor tuple for parenthesized grouping expression.
fn parser_group() -> ints
  ensures result == ints(0,41,1,2)
  = ints(0,41,1,2);

// Call plans: [restriction (0 none, 1 iteration, 2 direct),
// target (0 primitive, 1 current spelling, 2 read named target),
// open before target, initial list state, argument binding power,
// optional inline typed step and input-first inference flags].
/// Returns descriptor tuple for iterate(...) call expression.
fn parser_call_iteration() -> ints
  ensures result == ints(1,2,1,1,0,1,1)
  = ints(1,2,1,1,0,1,1);

/// Returns descriptor tuple for primitive built-in call expression.
fn parser_call_primitive() -> ints
  ensures result == ints(0,0,0,0,0)
  = ints(0,0,0,0,0);

/// Returns descriptor tuple for direct function call expression.
fn parser_call_direct() -> ints
  ensures result == ints(2,1,0,0,0)
  = ints(2,1,0,0,0);

// List state 0 permits an empty list. State 1 follows a named target
// or an already read operand. Lookahead 1 is close, 2 is separator.
// Actions: 0 finish, 1 read, 2 consume separator then read.
/// Updates parser argument list state with next token.
fn parser_argument(state:int, next:int) -> int
  ensures result >= 0 && result <= 2
  ensures (state == 0 && next == 1) || (state == 1 && next != 2) ? result == 0 : true
  = state == 0 ? (next == 1 ? 0 : 1) :
    state == 1 && next == 2 ? 2 : 0;

// Explicit continuations: a child result resumes its parent's current
// production; a finished production returns rather than scanning more.
/// Returns true when parser loop should continue scanning tokens.
fn parser_continue(finished:bool, following:bool) -> bool
  ensures result == (!finished && following)
  = !finished && following;
