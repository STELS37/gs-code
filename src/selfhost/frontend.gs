// Linked with lexical.gs and parser-graph.gs by the bootstrap registry.
// The complete token buffer is the only writable recurrence state.
// Header slot 5 retains the previous lexical mark; no trace is materialized.
fn frontend_token_step(s:ints,i:int,u:ints,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,3)!=0 ? s :
    let m=lexical_trace_mark(ints_get(s,5,0),ints_get(u,i,-1),ints_get(u,i+1,-1)) in
      ints_set(pg_token_apply(s,i,m,u,g),5,m);

fn frontend_tokens(work:ints,units:ints,grammar:ints) -> ints
  ensures ints_len(result)==ints_len(work)
  = ints_len(work)<8 || ints_len(grammar)!=3200 ?
    arena_set2(work,0,3,4,0) :
    iterate(frontend_token_step,ints_len(units)+1,
      ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(work,0,0),1,0),2,0),3,0),4,0),5,0),
      units,grammar);

// Derive arena geometry from the existing capacity laws. The linker
// normalizes these exact scalar expressions in the canonical integer
// algebra rather than fitting slopes to sample evaluations.
fn frontend_grammar_words() -> int ensures result==3200;

fn frontend_token_base(n:int) -> int
  ensures result==n+3200
  = n+frontend_grammar_words();

fn frontend_graph_base(n:int) -> int
  ensures result==8*n+3215
  = frontend_token_base(n)+pg_token_capacity(n);

fn frontend_total(n:int) -> int
  ensures result==28*n+3238
  = frontend_graph_base(n)+pg_workspace(n);

// Output is the live token prefix, graph header and live node records.
// The frames and unused node slots never cross the process boundary.
fn frontend_token_words(n:int) -> int
  ensures result==7*n+15
  = pg_token_capacity(n);

fn frontend_node_start(n:int) -> int
  ensures result==10*n+23
  = pg_address(n,1);

fn frontend_node_words(count:int) -> int
  ensures result==5*count;
