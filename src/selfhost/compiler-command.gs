// Native command entry selection over the canonical declaration inventory.
// The command transport decodes argv[2] with the same strict UTF-8 kernel
// used for the original source. No host name lookup or second parser.
/// Helper routine cc_total_words for compiler command parsing and dispatch.
fn cc_total_words(n:int)->int ensures result==ci_total_words(n)+n+6;
/// Returns starting word offset for command name payload following index metadata.
fn cc_name_base(n:int)->int ensures result==ci_total_words(n);
/// Returns total word count required to encode a command name of length n.
fn cc_name_words(n:int)->int ensures result==n+6;
/// Compares a single unit at start+i against the encoded command name word.
fn cc_unit_equal(ok:int,i:int,units:ints,name:ints,start:int)->int =
  ok==1&&ints_get(units,start+i,-1)==ints_get(name,6+i,-2)?1:0;
/// Checks whether unit slice [start, end) matches the encoded command name.
fn cc_name_equal(units:ints,name:ints,start:int,end:int)->bool =
  let count=ints_get(name,2,-1) in
  start<0||end<start||end>ints_len(units)||count<1||count>ints_len(name)-6||end-start!=count?false:
  iterate(cc_unit_equal,count,1,units,name,start)==1;
/// Compares a single unit against packed [ulen, units..., name...] payload.
fn cc_unit_equal_packed(ok:int,i:int,un:ints,start:int)->int =
  let ulen=ints_get(un,0,0) in
  ok==1&&ints_get(un,1+start+i,-1)==ints_get(un,1+ulen+6+i,-2)?1:0;
/// Checks whether unit slice [start, end) matches encoded command name inside packed buffer.
fn cc_name_equal_packed(un:ints,start:int,end:int)->bool =
  let ulen=ints_get(un,0,0),nlen=ints_len(un)-1-ulen,count=ints_get(un,1+ulen+2,-1) in
  start<0||end<start||end>ulen||count<1||count>nlen-6||end-start!=count?false:
  iterate(cc_unit_equal_packed,count,1,un,start)==1;
/// Processes one token during compiler command selection and updates selection state.
fn cc_select_step(work:ints,i:int,module:ints,tokens:ints,un:ints)->ints
  ensures ints_len(result)==ints_len(work)
  = let at=pg_address(ints_get(tokens,1,0),i+1),token=ints_get(module,at+2,-1),
      seen=ints_get(work,2,0),matches=ints_get(work,3,0) in
    ints_get(module,at,0)!=10?work:
    let same=cc_name_equal_packed(un,pg_fact(tokens,token,5),pg_fact(tokens,token,6)) in
    ints_set(ints_set(ints_set(work,1,same?seen:ints_get(work,1,0)),2,seen+1),3,matches+(same?1:0));
/// Finalizes compiler command selection status code into work slot 0.
fn cc_select_finish(work:ints)->ints
  ensures ints_len(result)==ints_len(work)
  = ints_set(work,0,ints_get(work,3,0)==1?1:2);
/// Selects matching compiler command entry from module tokens and unit buffer.
fn cc_select(work:ints,module:ints,tokens:ints,units:ints,name:ints)->ints
  ensures ints_len(result)==ints_len(work)
  = let count=ints_get(module,3,0),n=ints_get(tokens,1,0) in
    ints_len(work)<4||ints_get(module,0,0)!=1||ints_get(tokens,0,0)!=1||ints_get(name,0,0)!=1||
      n<0||count<0||count>2*n?ints_set(work,0,2):
    let un=ints_concat(ints(ints_len(units)),ints_concat(units,name)) in
    cc_select_finish(iterate(cc_select_step,count,
      ints_set(ints_set(ints_set(ints_set(work,0,0),1,0),2,0),3,0),module,tokens,un));

// Stage 2.2: --diag=json CLI flag parser and unified JSON diagnostic schema contract.
/// Returns the ASCII byte of literal flag --diag=json at index i.
fn cc_diag_json_byte(i:int)->int =
  i==0 ? 45 : i==1 ? 45 : i==2 ? 100 : i==3 ? 105 : i==4 ? 97 :
  i==5 ? 103 : i==6 ? 61 : i==7 ? 106 : i==8 ? 115 : i==9 ? 111 : i==10 ? 110 : -1;
/// Checks one byte of unit slice against --diag=json during flag matching.
fn cc_diag_match_step(ok:int,i:int,units:ints,start:int)->int =
  ok==1 && ints_get(units,start+i,-1)==cc_diag_json_byte(i) ? 1 : 0;
/// Returns true when unit slice [start, end) equals --diag=json.
fn cc_is_diag_json(units:ints,start:int,end:int)->bool =
  start>=0 && end-start==11 && end<=ints_len(units) &&
  iterate(cc_diag_match_step,11,1,units,start)==1;
/// Normalizes diagnostic JSON flag into binary mode 1 or 0.
fn cc_diag_json_mode(diag_flag:int)->int = diag_flag==1 ? 1 : 0;
/// Returns the JSON diagnostic schema version number.
fn cc_diag_json_schema_ver()->int = 1;
/// Maps diagnostic severity index to ASCII code for info, warn, or error.
fn cc_diag_json_sev_code(sev:int)->int = sev==0 ? 105 : sev==1 ? 119 : 101;
