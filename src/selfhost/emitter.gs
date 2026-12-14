// Executable source projection. The GS functions own the emitted syntax.
// Host operands are already rendered expressions and positional identifiers;
// these functions do not interpret source identifiers or execute target code.
// Contracts account for the exact number of emitted UTF-16 code units.

fn js_add(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+3
  = text_concat(text_concat(text_concat(text_concat("(",a),"+"),b),")");

fn js_sub(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+3
  = text_concat(text_concat(text_concat(text_concat("(",a),"-"),b),")");

fn js_mul(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+3
  = text_concat(text_concat(text_concat(text_concat("(",a),"*"),b),")");

fn js_eq(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+5
  = text_concat(text_concat(text_concat(text_concat("(",a),"==="),b),")");

fn js_ne(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+5
  = text_concat(text_concat(text_concat(text_concat("(",a),"!=="),b),")");

fn js_lt(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+3
  = text_concat(text_concat(text_concat(text_concat("(",a),"<"),b),")");

fn js_lte(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+4
  = text_concat(text_concat(text_concat(text_concat("(",a),"<="),b),")");

fn js_gt(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+3
  = text_concat(text_concat(text_concat(text_concat("(",a),">"),b),")");

fn js_gte(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+4
  = text_concat(text_concat(text_concat(text_concat("(",a),">="),b),")");

fn js_and(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+4
  = text_concat(text_concat(text_concat(text_concat("(",a),"&&"),b),")");

fn js_or(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+4
  = text_concat(text_concat(text_concat(text_concat("(",a),"||"),b),")");

fn py_add(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+5
  = text_concat(text_concat(text_concat(text_concat("(",a)," + "),b),")");

fn py_sub(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+5
  = text_concat(text_concat(text_concat(text_concat("(",a)," - "),b),")");

fn py_mul(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+5
  = text_concat(text_concat(text_concat(text_concat("(",a)," * "),b),")");

fn py_eq(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+6
  = text_concat(text_concat(text_concat(text_concat("(",a)," == "),b),")");

fn py_ne(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+6
  = text_concat(text_concat(text_concat(text_concat("(",a)," != "),b),")");

fn py_lt(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+5
  = text_concat(text_concat(text_concat(text_concat("(",a)," < "),b),")");

fn py_lte(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+6
  = text_concat(text_concat(text_concat(text_concat("(",a)," <= "),b),")");

fn py_gt(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+5
  = text_concat(text_concat(text_concat(text_concat("(",a)," > "),b),")");

fn py_gte(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+6
  = text_concat(text_concat(text_concat(text_concat("(",a)," >= "),b),")");

fn py_and(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+7
  = text_concat(text_concat(text_concat(text_concat("(",a)," and "),b),")");

fn py_or(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+6
  = text_concat(text_concat(text_concat(text_concat("(",a)," or "),b),")");

fn js_neg(a:text) -> text
  ensures text_len(result) == text_len(a)+3
  = text_concat(text_concat("(-",a),")");

fn js_not(a:text) -> text
  ensures text_len(result) == text_len(a)+3
  = text_concat(text_concat(text_concat("(","!"),a),")");

fn py_neg(a:text) -> text
  ensures text_len(result) == text_len(a)+3
  = text_concat(text_concat("(-",a),")");

fn py_not(a:text) -> text
  ensures text_len(result) == text_len(a)+6
  = text_concat(text_concat(text_concat("(","not "),a),")");

fn js_if(a:text,b:text,c:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+text_len(c)+4
  = text_concat(text_concat(text_concat(text_concat(text_concat(text_concat("(",a),"?"),b),":"),c),")");

fn py_if(a:text,b:text,c:text) -> text
  ensures text_len(result) == text_len(b)+text_len(a)+text_len(c)+12
  = text_concat(text_concat(text_concat(text_concat(text_concat(text_concat("(",b)," if "),a)," else "),c),")");

fn js_eq_ints(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+16
  = text_concat(text_concat(text_concat(text_concat("(nativeEqual(",a),","),b),"))");

fn js_ne_ints(a:text,b:text) -> text
  ensures text_len(result) == text_len(a)+text_len(b)+17
  = text_concat(text_concat(text_concat(text_concat("(!nativeEqual(",a),","),b),"))");

fn emit_call(name:text,args:text) -> text
  ensures text_len(result) == text_len(name)+text_len(args)+2
  = text_concat(text_concat(text_concat(name,"("),args),")");

fn js_slot(name:text,call:text) -> text
  ensures text_len(result) == text_len(name)+text_len(call)+5
  = text_concat(text_concat(text_concat(text_concat("(",name),"??="),call),")");

fn js_int(digits:text) -> text
  ensures text_len(result) == text_len(digits)+3
  = text_concat(text_concat("(",digits),"n)");

fn py_int(sign:text,digits:text) -> text
  ensures text_len(result) == text_len(sign)+text_len(digits)+2
  = text_concat(text_concat(sign,"0x"),digits);

fn js_step(name:text,args:text) -> text
  ensures text_len(result) == text_len(name)+text_len(args)+11
  = text_concat(text_concat(text_concat(text_concat("(...xs)=>",name),"("),args),")");
