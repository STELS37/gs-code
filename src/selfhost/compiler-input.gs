/// The unified compiler borrows raw UTF-8 bytes and decodes them directly
/// into the source region consumed by the same GS lexer. No host string
/// runtime, per-byte expansion or intermediate process is required.
fn ci_header_words()->int ensures result==utf8_header();
/// Return working buffer word count required for n input units.
fn ci_work_words(n:int)->int ensures result==n+ci_header_words();
/// Return base word offset of packed region for n input units.
fn ci_packed_base(n:int)->int ensures result==frontend_link_total(n)+ci_header_words();
/// Return total allocated word count for n input units.
fn ci_total_words(n:int)->int ensures result==ci_packed_base(n)+n;
/// Decode raw compiler input slice into working buffer.
fn ci_decode(work:ints,input:ints,n:int)->ints
  ensures ints_len(result)==ints_len(work)
  = ints_len(work)<ci_header_words() ? utf8_fail(work,3) :
    n<0||n>4*ints_len(input) ? utf8_fail(work,2) :
    utf8_finish(iterate(utf8_packed_step,n,utf8_init(work),input));

/// The scalar machine code occupies one byte per signed word. Reuse the
/// now-dead expansion workspace for the canonical ELF image, without
/// another process, packed input copy or additional arena allocation.
fn ci_link_words()->int ensures result==elink_header_words()+65536+4096;
/// Copy one linked code word into compiler input state.
fn ci_link_copy(s:ints,i:int,code:ints,start:int)->ints
  ensures ints_len(result)==ints_len(s)
  = elink_byte(s,ints_get(code,start+i,-1));
/// Checks int type token span inside packed link environment.
fn ci_env_int_type(env:ints,t_off:int,u_off:int,a:int,b:int)->bool =
  let n_tok=ints_get(env,1,0),n_unt=ints_get(env,2,0) in
  let f5=8+7*a+5,f6=8+7*a+6 in
  let at=f5>=0&&f5<n_tok?ints_get(env,t_off+f5,-1):-1 in
  let end=f6>=0&&f6<n_tok?ints_get(env,t_off+f6,-1):-1 in
  b==a+1 && end==at+3 && at>=0 && at+2<n_unt &&
    ints_get(env,u_off+at,-1)==105 && ints_get(env,u_off+at+1,-1)==110 && ints_get(env,u_off+at+2,-1)==116;
/// Validate and link one module metadata field.
fn ci_link_field(ok:int,i:int,env:ints)->int =
  let n_mod=ints_get(env,0,0),n_tok=ints_get(env,1,0),nt=ints_get(env,3,0),id=ints_get(env,4,0) in
  let t_off=5+n_mod,u_off=t_off+n_tok in
  let at=pg_address(nt,id+1+i) in
  let kind=at>=0&&at<n_mod?ints_get(env,5+at,0):0 in
  let f4=at+4>=0&&at+4<n_mod?ints_get(env,5+at+4,0):0 in
  let f2=at+2>=0&&at+2<n_mod?ints_get(env,5+at+2,-1):-1 in
  let f3=at+3>=0&&at+3<n_mod?ints_get(env,5+at+3,-1):-1 in
  ok==0||f4!=id||kind==13 ? 0 :
  kind==11&&!ci_env_int_type(env,t_off,u_off,f2,f3) ? 0 : 1;
/// Link decoded compiler input using packed state environment ctx=[n_mod,n_tok,n_unt,n,isolate,...module,...tokens,...units].
fn ci_link(work:ints,code:ints,inventory:ints,ctx:ints)->ints
  ensures ints_len(result)==ints_len(work)
  = let n_mod=ints_get(ctx,0,0),n_tok=ints_get(ctx,1,0),n=ints_get(ctx,3,0),isolate=ints_get(ctx,4,0)!=0,
    mod_count=n_mod>3?ints_get(ctx,5+3,0):0,nt=n_tok>1?ints_get(ctx,5+n_mod+1,0):0,
    symbol=ints_get(inventory,4,0),at=sl_meta(symbol),id=ints_get(inventory,at,0),end=ints_get(inventory,at+1,0),
    arity=ints_get(inventory,at+6,-1),start=ints_get(code,8,-1),count=ints_get(code,9,0) in
    ints_len(work)<ci_link_words()||ints_get(code,0,0)!=1||ints_get(inventory,0,0)!=1||ints_get(inventory,7,-2)== -2||
    symbol<=1||symbol>n+1||id<1||end<id||end>mod_count||nt<0||nt>n||arity<0||arity>6||
    start<0||count<1||count>65536||start>ints_len(code)||count>ints_len(code)-start ? elink_fail(work) :
    iterate(ci_link_field,end-id,1,ints_set(ints_set(ctx,3,nt),4,id))!=1 ? elink_fail(work) :
    elink_finish(iterate(ci_link_copy,count,
      elink_emit(elink_prefix(elink_init_words(work),arity,0,count,isolate),arity,0,isolate),code,start),arity,0,count,isolate);
