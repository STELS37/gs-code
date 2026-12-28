import "tools/gs-lsp/lsp_document_snapshot_cache.gs"

// Strict typed JSON-RPC notification projection; not a general JSON engine.
// Input is one complete bounded body (<=1MiB). Context 98304 bytes caller-owned.
// Slots: body ptr,len,cursor,error,method,doc mask,params mask,URI len,version,
// open token ptr,len,change count, temporary token ptr,len.
// URI decoded bytes +4096, 64 typed event rows +8192, decoder output +16384,
// strict shared token transport scratch +81920. Borrowed token spans remain
// valid only while caller retains body; full raw SHA is bound at parse and rechecked at apply.
// Parse status 0 success; 1 args,2 capacity,3 syntax/string,4 schema,5 integer,6 unsupported.
// Apply rejects changed borrowed body with context error7; typed ready token is single-use.
// No cache mutation occurs until a full typed parse succeeds.

/// Read one fixed parser-context slot.
fn lrp_get(c:int,i:int)->int = buf_u64(c,i*8);
/// Set one parser-context slot and return pointer for effect sequencing.
fn lrp_put(c:int,i:int,v:int)->int = c+(buf_set_u64(c,i*8,v)&0);
/// Preserve first parser error; return a failed value without partial publication.
fn lrp_bad(c:int,e:int)->int = 0+(lrp_put(c,3,lrp_get(c,3)==0 ? e : lrp_get(c,3))&0);
/// Identify only RFC JSON structural whitespace.
fn lrp_ws(x:int)->int = x==32 || x==9 || x==10 || x==13 ? 1 : 0;
/// Skip one bounded whitespace byte without scanning beyond body length.
fn lrp_ws_step(p:int,i:int,b:int,n:int)->int =
  p<n && lrp_ws(buf_byte(b,p)&255)!=0 ? p+1 : p;
/// Inspect next structural byte, with at most 4096 consecutive whitespace bytes.
fn lrp_peek(c:int)->int =
  let b=lrp_get(c,0),n=lrp_get(c,1),p=lrp_get(c,2) in
  p>=n ? -1 : lrp_ws(buf_byte(b,p)&255)==0 ? buf_byte(b,p)&255 :
  let steps=n-p<4096 ? n-p : 4096 in
  let q=iterate(lrp_ws_step,steps,p,b,n) in
  let z=lrp_put(c,2,q) in
  q>=n ? -1+(z&0) : lrp_ws(buf_byte(b,q)&255)!=0 ? -1+(lrp_bad(z,2)&0) : (buf_byte(b,q)&255)+(z&0);
/// Consume one exact structural delimiter.
fn lrp_take(c:int,want:int)->int =
  lrp_get(c,3)!=0 ? 0 :
  lrp_peek(c)!=want ? lrp_bad(c,3) : 1+(lrp_put(c,2,lrp_get(c,2)+1)&0);
/// Scan escaped quote boundaries only; the shared transport validates all content.
fn lrp_quote_step(s:int,i:int,b:int)->int =
  s%4>=2 ? s :
  let p=s/4,escape=s%2,x=buf_byte(b,p)&255 in
  escape!=0 ? (p+1)*4 : x==34 ? (p+1)*4+2 : x==92 ? (p+1)*4+1 : (p+1)*4;
/// Capture one exact complete JSON string-token span within its explicit bound.
fn lrp_string_span(c:int,cap:int)->int =
  lrp_get(c,3)!=0 || lrp_peek(c)!=34 ? lrp_bad(c,3) :
  let p=lrp_get(c,2),n=lrp_get(c,1),b=lrp_get(c,0) in
  let rem=n-p-1,steps=rem<cap-1 ? rem : cap-1 in
  let s=iterate(lrp_quote_step,steps,(p+1)*4,b) in
  s%4<2 ? lrp_bad(c,rem>=cap-1 ? 2 : 3) :
  let end=s/4 in
  let z=lrp_put(lrp_put(lrp_put(c,12,b+p),13,end-p),2,end) in 1+(z&0);
/// Decode and validate one typed string using the shared strict token transport.
effect(mmap) fn lrp_string(c:int,dst:int,cap:int,token_cap:int)->int =
  lrp_string_span(c,token_cap)!=1 ? -1 :
  let n=ldt_decode(dst,cap,lrp_get(c,12),lrp_get(c,13),c+81920) in
  n<0 ? -1+(lrp_bad(c,n== -3 ? 2 : 3)&0) : n;
/// Decode the exact field name to a typed schema identifier.
fn lrp_key_kind(b:int,n:int)->int =
  n==7 && (buf_u64(b,0)&72057594037927935)==27989659475735402 ? 1 :
  n==6 && (buf_u64(b,0)&281474976710655)==110429656606061 ? 2 :
  n==6 && (buf_u64(b,0)&281474976710655)==126913623515504 ? 3 :
  n==12 && buf_u64(b,0)==8458726864934430068 && (buf_u64(b,8)&4294967295)==1953391981 ? 4 :
  n==3 && (buf_u64(b,0)&16777215)==6910581 ? 5 :
  n==10 && buf_u64(b,0)==7306916077306274156 && (buf_u64(b,8)&65535)==25673 ? 6 :
  n==7 && (buf_u64(b,0)&72057594037927935)==31084746137298294 ? 7 :
  n==4 && (buf_u64(b,0)&4294967295)==1954047348 ? 8 :
  n==14 && buf_u64(b,0)==4860631279863754595 && (buf_u64(b,8)&281474976710655)==126879364178280 ? 9 :
  n==5 && (buf_u64(b,0)&1099511627775)==435526984050 ? 10 :
  n==5 && (buf_u64(b,0)&1099511627775)==500135195763 ? 11 :
  n==3 && (buf_u64(b,0)&16777215)==6581861 ? 12 :
  n==4 && (buf_u64(b,0)&4294967295)==1701734764 ? 13 :
  n==9 && buf_u64(b,0)==7310577365311121507 && (buf_u64(b,8)&255)==114 ? 14 :
  n==11 && buf_u64(b,0)==7954848315230544242 && (buf_u64(b,8)&16777215)==6845543 ? 15 :
  n==2 && (buf_u64(b,0)&65535)==25705 ? 16 : 0;
/// Decode the exact supported notification method; no request dispatch exists.
fn lrp_method_kind(b:int,n:int)->int =
  n==20 && buf_u64(b,0)==8458726864934430068 && buf_u64(b,8)==7235424431327044973 && (buf_u64(b,16)&4294967295)==1852141647 ? 1 :
  n==22 && buf_u64(b,0)==8458726864934430068 && buf_u64(b,8)==7235424431327044973 && (buf_u64(b,16)&281474976710655)==111494907914307 ? 2 :
  n==21 && buf_u64(b,0)==8458726864934430068 && buf_u64(b,8)==7235424431327044973 && (buf_u64(b,16)&1099511627775)==435728378947 ? 3 : 0;
/// Read one fully decoded key; reject unknown and escaped duplicate spellings equally.
effect(mmap) fn lrp_key(c:int)->int =
  let n=lrp_string(c,c+16384,128,770) in n<0 ? 0 :
  let k=lrp_key_kind(c+16384,n) in k==0 ? lrp_bad(c,4) : k;
/// Return the next key, -1 at a consumed close, or -2 on malformed separators.
effect(mmap) fn lrp_next_key(c:int,seen:int)->int =
  lrp_get(c,3)!=0 ? -2 :
  lrp_peek(c)==125 ? -1+(lrp_take(c,125)&0) :
  let a=seen==0 ? 1 : lrp_take(c,44) in
  a!=1 || lrp_peek(c)==125 ? -2+(lrp_bad(c,3)&0) :
  let key=lrp_key(c) in key<=0 || lrp_take(c,58)!=1 ? -2 : key;
/// Check whether a field identifier is already present in the exact object.
fn lrp_seen(mask:int,key:int)->int = (mask&(1<<key))!=0 ? 1 : 0;
/// Finish object state and reject insufficiently bounded or missing close.
fn lrp_finish(c:int,state:int)->int =
  lrp_get(c,3)!=0 ? 0 : state>=0 ? lrp_bad(c,2) : 0-state-1;
/// Scan one contiguous ASCII decimal digit without overrun.
fn lrp_digits_step(p:int,i:int,b:int,n:int)->int =
  p<n && buf_byte(b,p)>=48 && buf_byte(b,p)<=57 ? p+1 : p;
/// Accumulate a bounded nonnegative decimal magnitude.
fn lrp_digit_value(a:int,i:int,b:int)->int = a*10+buf_byte(b,i)-48;
/// Parse exact JSON integer token in signed int32 or LSP uinteger domain.
fn lrp_integer(c:int,nonneg:int)->int =
  let x=lrp_peek(c),p=lrp_get(c,2),n=lrp_get(c,1),b=lrp_get(c,0) in
  let neg=x==45,q=p+(neg ? 1 : 0) in
  neg && nonneg!=0 || q>=n || buf_byte(b,q)<48 || buf_byte(b,q)>57 ? lrp_bad(c,5) :
  let rem=n-q,steps=rem<11 ? rem : 11 in let end=iterate(lrp_digits_step,steps,q,b,n) in
  end-q>10 || (end-q>1 && buf_byte(b,q)==48) ? lrp_bad(c,5) :
  let next=end<n ? buf_byte(b,end)&255 : 0 in
  end<n && lrp_ws(next)==0 && next!=44 && next!=125 && next!=93 ? lrp_bad(c,5) :
  let v=iterate(lrp_digit_value,end-q,0,b+q) in
  v>(neg ? 2147483648 : 2147483647) ? lrp_bad(c,5) :
  let z=lrp_put(c,2,end) in (neg ? 0-v : v)+(z&0);

/// Parse one position object field with duplicate-key protection.
effect(mmap) fn lrp_position_step(mask:int,i:int,c:int,out:int)->int =
  mask<0 || lrp_get(c,3)!=0 ? mask :
  let k=lrp_next_key(c,mask) in k== -1 ? 0-mask-1 :
  k<0 || (k!=13 && k!=14) || lrp_seen(mask,k)!=0 ? mask+(lrp_bad(c,4)&0) :
  let v=lrp_integer(c,1) in
  let z=buf_set_u64(out,k==13 ? 0 : 8,v) in (mask|(1<<k))+(z&0);
/// Require precisely line and character fields in a typed LSP position.
effect(mmap) fn lrp_position(c:int,out:int)->int =
  lrp_take(c,123)!=1 ? 0 :
  let m=lrp_finish(c,iterate(lrp_position_step,3,0,c,out)) in m==24576 && lrp_get(c,3)==0 ? 1 : lrp_bad(c,4);
/// Parse one range object field in arbitrary field order.
effect(mmap) fn lrp_range_step(mask:int,i:int,c:int,row:int)->int =
  mask<0 || lrp_get(c,3)!=0 ? mask :
  let k=lrp_next_key(c,mask) in k== -1 ? 0-mask-1 :
  k<0 || (k!=11 && k!=12) || lrp_seen(mask,k)!=0 ? mask+(lrp_bad(c,4)&0) :
  let ok=lrp_position(c,row+(k==11 ? 24 : 40)) in (mask|(1<<k))+(ok&0);
/// Require exact start and end positions; semantic range validity belongs to cache.
effect(mmap) fn lrp_range(c:int,row:int)->int =
  lrp_take(c,123)!=1 ? 0 :
  let m=lrp_finish(c,iterate(lrp_range_step,3,0,c,row)) in m==6144 && lrp_get(c,3)==0 ? 1 : lrp_bad(c,4);
/// Validate full text token and preserve immutable borrowed token span for cache.
effect(mmap) fn lrp_text(c:int,row:int)->int =
  let n=lrp_string(c,c+16384,65536,393218) in n<0 ? 0 :
  1+((buf_set_u64(row,8,lrp_get(c,12))+buf_set_u64(row,16,lrp_get(c,13)))&0);
/// Parse one change union field; deprecated rangeLength is typed metadata, not authority.
effect(mmap) fn lrp_event_step(mask:int,i:int,c:int,row:int)->int =
  mask<0 || lrp_get(c,3)!=0 ? mask :
  let k=lrp_next_key(c,mask) in k== -1 ? 0-mask-1 :
  k<0 || (k!=8 && k!=10 && k!=15) || lrp_seen(mask,k)!=0 ? mask+(lrp_bad(c,4)&0) :
  let z=k==8 ? lrp_text(c,row) : k==10 ? lrp_range(c,row) : buf_set_u64(row,56,lrp_integer(c,1)+1) in
  (mask|(1<<k))+(z&0);
/// Require one exact full-text or range-text content change.
effect(mmap) fn lrp_event(c:int,row:int)->int =
  let zero=buf_set_u64(row,56,0) in lrp_take(c+(zero&0),123)!=1 ? 0 :
  let m=lrp_finish(c,iterate(lrp_event_step,4,0,c,row)) in
  lrp_get(c,3)!=0 || (m!=256 && m!=1280 && m!=34048) ? lrp_bad(c,4) :
  1+(buf_set_u64(row,0,m==256 ? 0 : 1)&0);
/// Parse an ordered bounded array element; no trailing-comma acceptance.
effect(mmap) fn lrp_changes_step(count:int,i:int,c:int)->int =
  count<0 || lrp_get(c,3)!=0 ? count :
  lrp_peek(c)==93 ? 0-count-1+(lrp_take(c,93)&0) :
  count>=64 ? count+(lrp_bad(c,2)&0) :
  let sep=count==0 ? 1 : lrp_take(c,44) in
  sep!=1 || lrp_peek(c)==93 ? count+(lrp_bad(c,3)&0) :
  let ok=lrp_event(c,c+8192+count*64) in ok==1 ? count+1 : count;
/// Require one through 64 complete ordered contentChanges events.
effect(mmap) fn lrp_changes(c:int)->int =
  lrp_take(c,91)!=1 ? 0 :
  let count=lrp_finish(c,iterate(lrp_changes_step,65,0,c)) in
  count<=0 || count>64 || lrp_get(c,3)!=0 ? lrp_bad(c,4) : 1+(lrp_put(c,11,count)&0);

/// Parse one textDocument union field without assuming method key order.
effect(mmap) fn lrp_doc_step(mask:int,i:int,c:int)->int =
  mask<0 || lrp_get(c,3)!=0 ? mask :
  let k=lrp_next_key(c,mask) in k== -1 ? 0-mask-1 :
  k<0 || k<5 || k>8 || lrp_seen(mask,k)!=0 ? mask+(lrp_bad(c,4)&0) :
  let z=k==5 ? (let n=lrp_string(c,c+4096,1024,6146) in n<=0 || iterate(lsc_uri_byte_step,n,1,c+4096)!=1 ? lrp_bad(c,4) : lrp_put(c,7,n)) :
    k==6 ? (let n=lrp_string(c,c+16384,128,770) in n<=0 ? lrp_bad(c,4) : 1) :
    k==7 ? lrp_put(c,8,lrp_integer(c,0)) :
    (let n=lrp_string(c,c+16384,65536,393218) in n<0 ? 0 : lrp_put(lrp_put(c,9,lrp_get(c,12)),10,lrp_get(c,13))) in
  (mask|(1<<k))+(z&0);
/// Capture typed textDocument fields; final method-specific shape is checked later.
effect(mmap) fn lrp_doc(c:int)->int =
  lrp_take(c,123)!=1 ? 0 :
  let m=lrp_finish(c,iterate(lrp_doc_step,5,0,c)) in
  lrp_get(c,3)!=0 ? 0 : 1+(lrp_put(c,5,m)&0);
/// Parse one params union field; reject wrong, duplicate or extra fields.
effect(mmap) fn lrp_params_step(mask:int,i:int,c:int)->int =
  mask<0 || lrp_get(c,3)!=0 ? mask :
  let k=lrp_next_key(c,mask) in k== -1 ? 0-mask-1 :
  k<0 || (k!=4 && k!=9) || lrp_seen(mask,k)!=0 ? mask+(lrp_bad(c,4)&0) :
  let ok=k==4 ? lrp_doc(c) : lrp_changes(c) in (mask|(1<<k))+(ok&0);
/// Capture typed params fields before resolving the root method.
effect(mmap) fn lrp_params(c:int)->int =
  lrp_take(c,123)!=1 ? 0 :
  let m=lrp_finish(c,iterate(lrp_params_step,3,0,c)) in
  lrp_get(c,3)!=0 ? 0 : 1+(lrp_put(c,6,m)&0);
/// Parse one JSON-RPC envelope field; only notifications are supported.
effect(mmap) fn lrp_root_step(mask:int,i:int,c:int)->int =
  mask<0 || lrp_get(c,3)!=0 ? mask :
  let k=lrp_next_key(c,mask) in k== -1 ? 0-mask-1 :
  k<0 || k<1 || k>3 || lrp_seen(mask,k)!=0 ? mask+(lrp_bad(c,4)&0) :
  let z=k==1 ? (let n=lrp_string(c,c+16384,16,98) in
      n==3 && (buf_u64(c+16384,0)&16777215)==3157554 ? 1 : lrp_bad(c,6)) :
    k==2 ? (let n=lrp_string(c,c+16384,128,770) in let m=lrp_method_kind(c+16384,n) in
      m<=0 ? lrp_bad(c,6) : lrp_put(c,4,m)) :
    lrp_params(c) in (mask|(1<<k))+(z&0);
/// Reset parser context slots, not the immutable input or any live cache.
fn lrp_reset_step(acc:int,i:int,c:int)->int = acc+(lrp_put(c,i,0)&0);
/// Parse one exact complete typed document notification body fail closed.
effect(mmap) fn lrp_parse_body(c:int,body:int,n:int)->int =
  c<=0 ? 1 :
  let reset=iterate(lrp_reset_step,16,0,c) in
  body<=0 || n<=0 || n>1048576 ? 2+(lrp_bad(c+(reset&0),2)&0) :
  let q=lrp_put(lrp_put(c+(reset&0),0,body),1,n) in
  lrp_take(q,123)!=1 ? lrp_get(q,3) :
  let mask=lrp_finish(q,iterate(lrp_root_step,4,0,q)) in
  lrp_get(q,3)!=0 ? lrp_get(q,3) :
  let tail=lrp_peek(q) in
  lrp_get(q,3)!=0 ? lrp_get(q,3) :
  mask!=14 || tail!= -1 || lrp_get(q,2)!=n ? 4+(lrp_bad(q,4)&0) :
  let m=lrp_get(q,4),dm=lrp_get(q,5),pm=lrp_get(q,6) in
  (m==1 && dm==480 && pm==16) || (m==2 && dm==160 && pm==528 && lrp_get(q,11)>0) ||
    (m==3 && dm==32 && pm==16) ?
    (s256f_digest_buf(body,n,q+128)!=0 ? 1+(lrp_bad(q,1)&0) : 0+(lrp_put(q,14,1)&0)) :
    4+(lrp_bad(q,4)&0);
/// Apply only a previously successful complete typed event to exact in-memory cache.
effect(mmap) fn lrp_apply(c:int,cache:int,work:int)->int =
  c<=0 || lrp_get(c,14)!=1 || lrp_get(c,3)!=0 || lrp_get(c,2)!=lrp_get(c,1) ? 1 :
  let q=lrp_put(c,14,0) in
  s256f_digest_buf(lrp_get(q,0),lrp_get(q,1),q+160)!=0 || lsc_equal(q+128,q+160,32)!=1 ?
    1+(lrp_bad(q,7)&0) :
  let m=lrp_get(q,4),uri=q+4096,u=lrp_get(q,7),v=lrp_get(q,8) in
  m==1 ? lsc_open(cache,uri,u,v,lrp_get(c,9),lrp_get(c,10),work) :
  m==2 ? lsc_change(cache,uri,u,v,c+8192,lrp_get(c,11),work) :
  m==3 ? lsc_close(cache,uri,u) : 1;
