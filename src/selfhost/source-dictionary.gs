/// One reversible dictionary, with ordered explicit layers and authored
/// fallback rows. The host interns strings by exact equality only.
/// Arena: status, conflict row (on success, competing authored fallback
/// row); forward and reverse tables of a+1 words;
/// then n pairs of atom coordinates. Zero is unassigned; row IDs are 1-based.
fn source_dictionary_extent(a:int,n:int)->int
  ensures result==4+2*a+2*n;
/// Return dictionary key word at entry index i.
fn source_dictionary_key(s:ints,a:int,i:int)->int
  ensures result==ints_get(s,4+2*a+2*i,0);
/// Return dictionary label word at entry index i.
fn source_dictionary_label(s:ints,a:int,i:int)->int
  ensures result==ints_get(s,5+2*a+2*i,0);
/// Lookup label associated with dictionary key.
fn source_dictionary_forward(s:ints,a:int,key:int)->int
  ensures result==ints_get(s,2+key,0);
/// Lookup key associated with dictionary label.
fn source_dictionary_reverse(s:ints,a:int,label:int)->int
  ensures result==ints_get(s,3+a+label,0);
/// Apply explicit key-to-label dictionary mapping step.
fn source_dictionary_explicit(s:ints,i:int,a:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let key=source_dictionary_key(s,a,i) in
    key<1 || key>a?ints_set(ints_set(s,0,2),1,i+1):
    ints_set(s,2+key,i+1);
/// Apply inverse label-to-key dictionary mapping step.
fn source_dictionary_inverse(s:ints,i:int,a:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let key=source_dictionary_key(s,a,i),label=source_dictionary_label(s,a,i) in
    ints_get(s,0,2)!=0 || source_dictionary_forward(s,a,key)!=i+1?s:
    label<1 || label>a?ints_set(ints_set(s,0,2),1,i+1):
    source_dictionary_reverse(s,a,label)!=0?ints_set(ints_set(s,0,1),1,i+1):
    ints_set(s,3+a+label,i+1);
/// Resolve fallback dictionary entry at index i.
fn source_dictionary_fallback(s:ints,i:int,a:int,e:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let row=e+i,key=source_dictionary_key(s,a,row),label=source_dictionary_label(s,a,row) in
    ints_get(s,0,2)!=0?s:
    key<1 || key>a || label<1 || label>a?ints_set(ints_set(s,0,2),1,row+1):
    source_dictionary_forward(s,a,key)!=0?s:
    let owner=source_dictionary_reverse(s,a,label) in
    owner!=0?(owner>e?ints_set(s,1,row+1):s):
    ints_set(ints_set(s,2+key,row+1),3+a+label,row+1);
/// Resolve full source dictionary mappings across n entries.
fn source_dictionary_resolve(s:ints,a:int,e:int,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = a<0 || e<0 || n<e || source_dictionary_extent(a,n)>ints_len(s)?ints_set(s,0,2):
    let empty=iterate(arena_zero,4+2*a,s),
        forward=iterate(source_dictionary_explicit,e,empty,a),
        inverse=iterate(source_dictionary_inverse,e,forward,a) in
    iterate(source_dictionary_fallback,n-e,inverse,a,e);
