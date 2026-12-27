// Exact identifier interning in the original UTF-16 source. The trie
// stores one sparse sibling chain per prefix, using the lexer alphabet.
// A symbol is its terminal node identity; prefixes can share storage.
// Header: status, token count, allocated nodes, current node, source start,
// reserved, search node, error token. Then n+1 token-symbol slots and
// three words per trie node (first child, next sibling, code unit).
/// Computes the symbol index table word capacity for n tokens and units.
fn si_capacity(n:int,units:int) -> int
  ensures result==12+n+3*units;

/// Returns the base offset for symbol id inside a table of stride n.
fn si_address(n:int,id:int) -> int
  ensures result==9+n+3*(id-1);

/// Reads slot value for symbol id from symbol index table s.
fn si_get(s:ints,n:int,id:int,slot:int) -> int
  ensures result==ints_get(s,9+n+3*(id-1)+slot,0);


/// Advances the symbol index scanner state past delimiter character c.
fn si_seek(s:ints,index:int,n:int,c:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let node=ints_get(s,6,0) in
    node==0 || si_get(s,n,node,2)==c ? s :
    ints_set(s,6,si_get(s,n,node,1));

/// Finalizes the current symbol token entry in scanner state s.
fn si_finish(s:ints,n:int,c:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let found=ints_get(s,6,0),parent=ints_get(s,3,0),
      id=ints_get(s,2,0)+1,at=si_address(n,id),p=si_address(n,parent) in
    found>0 ? ints_set(s,3,found) :
    parent<1 || at+2>=ints_len(s) ? arena_set2(s,0,2,7,ints_get(s,5,0)) :
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
      at,0),at+1,si_get(s,n,parent,0)),at+2,c),p,id),2,id),3,id);

/// Processes one character unit u at index into symbol index state s.
fn si_char(s:ints,index:int,u:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let c=ints_get(u,ints_get(s,4,0)+index,-1),k=lexical_class(c),
      child=si_get(s,n,ints_get(s,3,0),0) in
    ints_get(s,0,2)!=0 ? s :
    k!=2 && k!=3 && c!=46 ? arena_set2(s,0,2,7,ints_get(s,5,0)) :
    si_finish(iterate(si_seek,64,ints_set(s,6,child),n,c),n,c);

/// Records the current token index i into symbol index state s.
fn si_remember(s:ints,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,8+i,ints_get(s,0,2)==0 ? ints_get(s,3,0) : 0);

/// Emits or updates a symbol token entry from tables t and u.
fn si_token(s:ints,i:int,t:ints,u:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let start=pg_fact(t,i,5),end=pg_fact(t,i,6) in
    ints_get(s,0,2)!=0 ? s :
    start<0 || end<start || end>ints_len(u) ? arena_set2(s,0,2,7,i) :
    end>start && lexical_class(ints_get(u,start,-1))==2 ?
      si_remember(iterate(si_char,end-start,ints_set(ints_set(ints_set(s,3,1),4,start),5,i),u,n),i) :
      ints_set(s,8+i,0);

/// Initializes symbol index state buffer s for capacity n.
fn si_init(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=si_address(n,1) in
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
      0,0),1,n),2,1),3,1),7,0),at,0),at+1,0),at+2,0);

/// Marks symbol index scanning state s as complete.
fn si_complete(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)==0 ? ints_set(s,0,1) : s;

/// Builds the indexed symbol table from work buffer, tokens, and units.
fn si_index(work:ints,tokens:ints,units:ints) -> ints
  ensures ints_len(result)==ints_len(work)
  = let n=ints_get(tokens,1,-1) in
    ints_get(tokens,0,0)!=1 || n<0 || ints_len(tokens)<pg_token_capacity(n) ||
      ints_len(work)<si_capacity(n,ints_len(units)) ? arena_set2(work,0,2,7,0) :
    si_complete(iterate(si_token,n+1,si_init(work,n),tokens,units,n));

// Direct symbol-to-declaration addressing after interning. Every
// function name is assigned exactly one declaration record; duplicates
// are reported at the second declaration's name token.
/// Processes one declaration entry into the symbol index table.
fn si_decl_step(s:ints,index:int,m:ints,symbols:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=index+1,at=pg_address(n,id),kind=ints_get(m,at,0),
      token=ints_get(m,at+2,-1),symbol=ints_get(symbols,8+token,0) in
    ints_get(s,0,2)!=0 || kind!=10 ? s :
    symbol<=1 || 8+symbol>=ints_len(s) || ints_get(s,8+symbol,0)!=0 ?
      arena_set2(s,0,2,7,token) :
    ints_set(ints_set(s,8+symbol,id),2,ints_get(s,2,0)+1);


/// Populates declaration records across module m and symbols.
fn si_declarations(work:ints,module:ints,symbols:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = let count=ints_get(module,3,-1),nodes=ints_get(symbols,2,0) in
    ints_get(module,0,0)!=1 || ints_get(symbols,0,0)!=1 ||
      n<0 || n!=ints_get(symbols,1,-1) || count<0 || count>2*n ||
      ints_len(module)<pg_workspace(n) || nodes<1 || ints_len(work)<9+nodes ?
      arena_set2(work,0,2,7,0) :
    si_complete(iterate(si_decl_step,count,iterate(arena_zero,ints_len(work),work),module,symbols,n));


// The integrated frontend reserves these upper bounds in its single
// arena. The actual symbol and declaration identities occupy prefixes.
/// Computes the hash lookup table capacity for the given units.
fn si_lookup_capacity(units:int) -> int
  ensures result==10+units;

/// Returns the base offset of the frontend symbol table for size n.
fn frontend_symbol_base(n:int) -> int
  ensures result==28*n+3238
  = frontend_total(n);

/// Returns the base offset of the frontend lookup table for size n.
fn frontend_lookup_base(n:int) -> int
  ensures result==32*n+3250
  = frontend_symbol_base(n)+si_capacity(n,n);

/// Returns the total word count allocated for a frontend module of size n.
fn frontend_module_total(n:int) -> int
  ensures result==33*n+3260
  = frontend_lookup_base(n)+si_lookup_capacity(n);

/// Returns the output word count emitted by symbol indexing for size n.
fn si_output_words(n:int) -> int
  ensures result==9+n;
