// Source-owned lexical rules. The initial Russian Snowball suffix table
// is ported from the GreenChat profile; the source below is authoritative.
// One owned region, shared by whole-text and single-token processing.
// Header: active token length/base, input length, token start+1, output length.
// UTF-16 units begin at slot 5; all offsets and extents are exact integers.
/// Computes search header.
fn search_header()->int = 5;
/// Computes search word unit.
fn search_word_unit(s:ints,i:int)->int = i<0?-1:ints_get(s,arena_get(s,1)+i,-1);
/// Computes search ru unit.
fn search_ru_unit(word:ints,i:int)->int
  = let c=search_word_unit(word,i) in c==1105?1077:c;
/// Returns whether search ru vowel.
fn search_ru_vowel(c:int)->bool
  = c==1072 || c==1077 || c==1080 || c==1086 || c==1091 || c==1099 || c==1101 || c==1102 || c==1103;
// RV and R2 are independent linear automata. State zero means that
// the first vowel has not appeared. R2 stages 1..3 represent the
// alternating vowel/consonant runs; a completed state encodes i+4.
/// Computes search ru rv step.
fn search_ru_rv_step(s:int,i:int,word:ints)->int
  = s>0?s:(search_ru_vowel(search_ru_unit(word,i))?i+1:0);
/// Runs iteration for search ru rv.
fn search_ru_rv(word:ints)->int
  = let p=iterate(search_ru_rv_step,arena_get(word,0),0,word) in p==0?arena_get(word,0):p;
/// Computes search ru reg 2 step.
fn search_ru_r2_step(s:int,i:int,word:ints)->int
  = let vowel=search_ru_vowel(search_ru_unit(word,i)) in
    s==0?(vowel?1:0):s==1?(vowel?1:2):s==2?(vowel?3:2):s==3?(vowel?3:i+4):s;
/// Runs iteration for search ru reg 2.
fn search_ru_r2(word:ints)->int
  = let p=iterate(search_ru_r2_step,arena_get(word,0),0,word) in p>3?p-3:arena_get(word,0);

/// Computes search ru pg g1.
fn search_ru_pg_g1(word:ints,n:int,start:int)->int
  =
    (n-5>=start && search_ru_unit(word,n-5)==1074 && search_ru_unit(word,n-4)==1096 && search_ru_unit(word,n-3)==1080 && search_ru_unit(word,n-2)==1089 && search_ru_unit(word,n-1)==1100)?5:
    (n-3>=start && search_ru_unit(word,n-3)==1074 && search_ru_unit(word,n-2)==1096 && search_ru_unit(word,n-1)==1080)?3:
    (n-1>=start && search_ru_unit(word,n-1)==1074)?1:
    0;

/// Computes search ru pg g2.
fn search_ru_pg_g2(word:ints,n:int,start:int)->int
  =
    (n-6>=start && search_ru_unit(word,n-6)==1080 && search_ru_unit(word,n-5)==1074 && search_ru_unit(word,n-4)==1096 && search_ru_unit(word,n-3)==1080 && search_ru_unit(word,n-2)==1089 && search_ru_unit(word,n-1)==1100)?6:
    (n-6>=start && search_ru_unit(word,n-6)==1099 && search_ru_unit(word,n-5)==1074 && search_ru_unit(word,n-4)==1096 && search_ru_unit(word,n-3)==1080 && search_ru_unit(word,n-2)==1089 && search_ru_unit(word,n-1)==1100)?6:
    (n-4>=start && search_ru_unit(word,n-4)==1080 && search_ru_unit(word,n-3)==1074 && search_ru_unit(word,n-2)==1096 && search_ru_unit(word,n-1)==1080)?4:
    (n-4>=start && search_ru_unit(word,n-4)==1099 && search_ru_unit(word,n-3)==1074 && search_ru_unit(word,n-2)==1096 && search_ru_unit(word,n-1)==1080)?4:
    (n-2>=start && search_ru_unit(word,n-2)==1080 && search_ru_unit(word,n-1)==1074)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1099 && search_ru_unit(word,n-1)==1074)?2:
    0;

/// Computes search ru adjective.
fn search_ru_adjective(word:ints,n:int,start:int)->int
  =
    (n-3>=start && search_ru_unit(word,n-3)==1080 && search_ru_unit(word,n-2)==1084 && search_ru_unit(word,n-1)==1080)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1099 && search_ru_unit(word,n-2)==1084 && search_ru_unit(word,n-1)==1080)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1077 && search_ru_unit(word,n-2)==1075 && search_ru_unit(word,n-1)==1086)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1086 && search_ru_unit(word,n-2)==1075 && search_ru_unit(word,n-1)==1086)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1077 && search_ru_unit(word,n-2)==1084 && search_ru_unit(word,n-1)==1091)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1086 && search_ru_unit(word,n-2)==1084 && search_ru_unit(word,n-1)==1091)?3:
    (n-2>=start && search_ru_unit(word,n-2)==1077 && search_ru_unit(word,n-1)==1077)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1080 && search_ru_unit(word,n-1)==1077)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1099 && search_ru_unit(word,n-1)==1077)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1086 && search_ru_unit(word,n-1)==1077)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1077 && search_ru_unit(word,n-1)==1081)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1080 && search_ru_unit(word,n-1)==1081)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1099 && search_ru_unit(word,n-1)==1081)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1086 && search_ru_unit(word,n-1)==1081)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1077 && search_ru_unit(word,n-1)==1084)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1080 && search_ru_unit(word,n-1)==1084)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1099 && search_ru_unit(word,n-1)==1084)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1086 && search_ru_unit(word,n-1)==1084)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1080 && search_ru_unit(word,n-1)==1093)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1099 && search_ru_unit(word,n-1)==1093)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1091 && search_ru_unit(word,n-1)==1102)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1102 && search_ru_unit(word,n-1)==1102)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1072 && search_ru_unit(word,n-1)==1103)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1103 && search_ru_unit(word,n-1)==1103)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1086 && search_ru_unit(word,n-1)==1102)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1077 && search_ru_unit(word,n-1)==1102)?2:
    0;

/// Computes search ru part g1.
fn search_ru_part_g1(word:ints,n:int,start:int)->int
  =
    (n-2>=start && search_ru_unit(word,n-2)==1077 && search_ru_unit(word,n-1)==1084)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1085 && search_ru_unit(word,n-1)==1085)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1074 && search_ru_unit(word,n-1)==1096)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1102 && search_ru_unit(word,n-1)==1097)?2:
    (n-1>=start && search_ru_unit(word,n-1)==1097)?1:
    0;

/// Computes search ru part g2.
fn search_ru_part_g2(word:ints,n:int,start:int)->int
  =
    (n-3>=start && search_ru_unit(word,n-3)==1080 && search_ru_unit(word,n-2)==1074 && search_ru_unit(word,n-1)==1096)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1099 && search_ru_unit(word,n-2)==1074 && search_ru_unit(word,n-1)==1096)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1091 && search_ru_unit(word,n-2)==1102 && search_ru_unit(word,n-1)==1097)?3:
    0;

/// Computes search ru reflexive.
fn search_ru_reflexive(word:ints,n:int,start:int)->int
  =
    (n-2>=start && search_ru_unit(word,n-2)==1089 && search_ru_unit(word,n-1)==1103)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1089 && search_ru_unit(word,n-1)==1100)?2:
    0;

/// Computes search ru verb g1.
fn search_ru_verb_g1(word:ints,n:int,start:int)->int
  =
    (n-3>=start && search_ru_unit(word,n-3)==1077 && search_ru_unit(word,n-2)==1090 && search_ru_unit(word,n-1)==1077)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1081 && search_ru_unit(word,n-2)==1090 && search_ru_unit(word,n-1)==1077)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1077 && search_ru_unit(word,n-2)==1096 && search_ru_unit(word,n-1)==1100)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1085 && search_ru_unit(word,n-2)==1085 && search_ru_unit(word,n-1)==1086)?3:
    (n-2>=start && search_ru_unit(word,n-2)==1083 && search_ru_unit(word,n-1)==1072)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1085 && search_ru_unit(word,n-1)==1072)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1083 && search_ru_unit(word,n-1)==1080)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1077 && search_ru_unit(word,n-1)==1084)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1083 && search_ru_unit(word,n-1)==1086)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1085 && search_ru_unit(word,n-1)==1086)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1077 && search_ru_unit(word,n-1)==1090)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1102 && search_ru_unit(word,n-1)==1090)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1085 && search_ru_unit(word,n-1)==1099)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1090 && search_ru_unit(word,n-1)==1100)?2:
    (n-1>=start && search_ru_unit(word,n-1)==1081)?1:
    (n-1>=start && search_ru_unit(word,n-1)==1083)?1:
    (n-1>=start && search_ru_unit(word,n-1)==1085)?1:
    0;

/// Computes search ru verb g2.
fn search_ru_verb_g2(word:ints,n:int,start:int)->int
  =
    (n-4>=start && search_ru_unit(word,n-4)==1077 && search_ru_unit(word,n-3)==1081 && search_ru_unit(word,n-2)==1090 && search_ru_unit(word,n-1)==1077)?4:
    (n-4>=start && search_ru_unit(word,n-4)==1091 && search_ru_unit(word,n-3)==1081 && search_ru_unit(word,n-2)==1090 && search_ru_unit(word,n-1)==1077)?4:
    (n-3>=start && search_ru_unit(word,n-3)==1080 && search_ru_unit(word,n-2)==1083 && search_ru_unit(word,n-1)==1072)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1099 && search_ru_unit(word,n-2)==1083 && search_ru_unit(word,n-1)==1072)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1077 && search_ru_unit(word,n-2)==1085 && search_ru_unit(word,n-1)==1072)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1080 && search_ru_unit(word,n-2)==1090 && search_ru_unit(word,n-1)==1077)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1080 && search_ru_unit(word,n-2)==1083 && search_ru_unit(word,n-1)==1080)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1099 && search_ru_unit(word,n-2)==1083 && search_ru_unit(word,n-1)==1080)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1080 && search_ru_unit(word,n-2)==1083 && search_ru_unit(word,n-1)==1086)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1099 && search_ru_unit(word,n-2)==1083 && search_ru_unit(word,n-1)==1086)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1077 && search_ru_unit(word,n-2)==1085 && search_ru_unit(word,n-1)==1086)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1091 && search_ru_unit(word,n-2)==1077 && search_ru_unit(word,n-1)==1090)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1091 && search_ru_unit(word,n-2)==1102 && search_ru_unit(word,n-1)==1090)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1077 && search_ru_unit(word,n-2)==1085 && search_ru_unit(word,n-1)==1099)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1080 && search_ru_unit(word,n-2)==1090 && search_ru_unit(word,n-1)==1100)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1099 && search_ru_unit(word,n-2)==1090 && search_ru_unit(word,n-1)==1100)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1080 && search_ru_unit(word,n-2)==1096 && search_ru_unit(word,n-1)==1100)?3:
    (n-2>=start && search_ru_unit(word,n-2)==1077 && search_ru_unit(word,n-1)==1081)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1091 && search_ru_unit(word,n-1)==1081)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1080 && search_ru_unit(word,n-1)==1083)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1099 && search_ru_unit(word,n-1)==1083)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1080 && search_ru_unit(word,n-1)==1084)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1099 && search_ru_unit(word,n-1)==1084)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1077 && search_ru_unit(word,n-1)==1085)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1103 && search_ru_unit(word,n-1)==1090)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1080 && search_ru_unit(word,n-1)==1090)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1099 && search_ru_unit(word,n-1)==1090)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1091 && search_ru_unit(word,n-1)==1102)?2:
    (n-1>=start && search_ru_unit(word,n-1)==1102)?1:
    0;

/// Computes search ru noun.
fn search_ru_noun(word:ints,n:int,start:int)->int
  =
    (n-4>=start && search_ru_unit(word,n-4)==1080 && search_ru_unit(word,n-3)==1103 && search_ru_unit(word,n-2)==1084 && search_ru_unit(word,n-1)==1080)?4:
    (n-3>=start && search_ru_unit(word,n-3)==1103 && search_ru_unit(word,n-2)==1084 && search_ru_unit(word,n-1)==1080)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1072 && search_ru_unit(word,n-2)==1084 && search_ru_unit(word,n-1)==1080)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1080 && search_ru_unit(word,n-2)==1077 && search_ru_unit(word,n-1)==1081)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1080 && search_ru_unit(word,n-2)==1103 && search_ru_unit(word,n-1)==1084)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1080 && search_ru_unit(word,n-2)==1077 && search_ru_unit(word,n-1)==1084)?3:
    (n-3>=start && search_ru_unit(word,n-3)==1080 && search_ru_unit(word,n-2)==1103 && search_ru_unit(word,n-1)==1093)?3:
    (n-2>=start && search_ru_unit(word,n-2)==1077 && search_ru_unit(word,n-1)==1074)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1086 && search_ru_unit(word,n-1)==1074)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1080 && search_ru_unit(word,n-1)==1077)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1100 && search_ru_unit(word,n-1)==1077)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1077 && search_ru_unit(word,n-1)==1080)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1080 && search_ru_unit(word,n-1)==1080)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1077 && search_ru_unit(word,n-1)==1081)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1086 && search_ru_unit(word,n-1)==1081)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1080 && search_ru_unit(word,n-1)==1081)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1103 && search_ru_unit(word,n-1)==1084)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1077 && search_ru_unit(word,n-1)==1084)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1072 && search_ru_unit(word,n-1)==1084)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1086 && search_ru_unit(word,n-1)==1084)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1072 && search_ru_unit(word,n-1)==1093)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1103 && search_ru_unit(word,n-1)==1093)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1080 && search_ru_unit(word,n-1)==1102)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1100 && search_ru_unit(word,n-1)==1102)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1080 && search_ru_unit(word,n-1)==1103)?2:
    (n-2>=start && search_ru_unit(word,n-2)==1100 && search_ru_unit(word,n-1)==1103)?2:
    (n-1>=start && search_ru_unit(word,n-1)==1072)?1:
    (n-1>=start && search_ru_unit(word,n-1)==1077)?1:
    (n-1>=start && search_ru_unit(word,n-1)==1080)?1:
    (n-1>=start && search_ru_unit(word,n-1)==1081)?1:
    (n-1>=start && search_ru_unit(word,n-1)==1086)?1:
    (n-1>=start && search_ru_unit(word,n-1)==1091)?1:
    (n-1>=start && search_ru_unit(word,n-1)==1099)?1:
    (n-1>=start && search_ru_unit(word,n-1)==1100)?1:
    (n-1>=start && search_ru_unit(word,n-1)==1102)?1:
    (n-1>=start && search_ru_unit(word,n-1)==1103)?1:
    0;

/// Computes search ru derivational.
fn search_ru_derivational(word:ints,n:int,start:int)->int
  =
    (n-4>=start && search_ru_unit(word,n-4)==1086 && search_ru_unit(word,n-3)==1089 && search_ru_unit(word,n-2)==1090 && search_ru_unit(word,n-1)==1100)?4:
    (n-3>=start && search_ru_unit(word,n-3)==1086 && search_ru_unit(word,n-2)==1089 && search_ru_unit(word,n-1)==1090)?3:
    0;

/// Computes search ru superlative.
fn search_ru_superlative(word:ints,n:int,start:int)->int
  =
    (n-4>=start && search_ru_unit(word,n-4)==1077 && search_ru_unit(word,n-3)==1081 && search_ru_unit(word,n-2)==1096 && search_ru_unit(word,n-1)==1077)?4:
    (n-3>=start && search_ru_unit(word,n-3)==1077 && search_ru_unit(word,n-2)==1081 && search_ru_unit(word,n-1)==1096)?3:
    0;

/// Computes search ru pg delete.
fn search_ru_pg_delete(word:ints,n:int,rv:int)->int
  = let a=search_ru_pg_g1(word,n,rv) in
    let b=search_ru_pg_g2(word,n,rv) in
    a>0 && a>=b ? (n-a-1>=rv && (search_ru_unit(word,n-a-1)==1072 || search_ru_unit(word,n-a-1)==1103) ? n-a : -1) :
    b>0 ? n-b : -1;

/// Computes search ru part delete.
fn search_ru_part_delete(word:ints,n:int,rv:int)->int
  = let a=search_ru_part_g1(word,n,rv) in
    let b=search_ru_part_g2(word,n,rv) in
    a>0 && a>=b ? (n-a-1>=rv && (search_ru_unit(word,n-a-1)==1072 || search_ru_unit(word,n-a-1)==1103) ? n-a : -1) :
    b>0 ? n-b : -1;

/// Computes search ru verb delete.
fn search_ru_verb_delete(word:ints,n:int,rv:int)->int
  = let a=search_ru_verb_g1(word,n,rv) in
    let b=search_ru_verb_g2(word,n,rv) in
    a>0 && a>=b ? (n-a-1>=rv && (search_ru_unit(word,n-a-1)==1072 || search_ru_unit(word,n-a-1)==1103) ? n-a : -1) :
    b>0 ? n-b : -1;

/// Computes search ru step one.
fn search_ru_step_one(word:ints,n:int,rv:int)->int
  = let pg=search_ru_pg_delete(word,n,rv) in
    pg>=0?pg:
      let after_refl=n-search_ru_reflexive(word,n,rv) in
      let adj=search_ru_adjective(word,after_refl,rv) in
      adj>0?
        let p=after_refl-adj in
        let part=search_ru_part_delete(word,p,rv) in part>=0?part:p:
        let verb=search_ru_verb_delete(word,after_refl,rv) in
        verb>=0?verb:after_refl-search_ru_noun(word,after_refl,rv);
/// Computes search ru tidy.
fn search_ru_tidy(word:ints,n:int,rv:int)->int
  = let sup=search_ru_superlative(word,n,rv) in
    let p=n-sup in
    p-2>=rv && search_ru_unit(word,p-1)==1085 && search_ru_unit(word,p-2)==1085 ? p-1 :
    sup==0 && p-1>=rv && search_ru_unit(word,p-1)==1100 ? p-1 : p;
/// Computes search ru length.
fn search_ru_length(word:ints)->int
  = let n=arena_get(word,0) in
    let rv=search_ru_rv(word) in
    let r2=search_ru_r2(word) in
    let a=search_ru_step_one(word,n,rv) in
    let b=a-1>=rv && search_ru_unit(word,a-1)==1080?a-1:a in
    let c=b-search_ru_derivational(word,b,r2) in
    let d=search_ru_tidy(word,c,rv) in
    d>0?d:n;

// English Porter morphology. The state is [logical length, UTF-16 units...].
// Its physical region never grows: every replacement is a suffix reduction.
// The vowel/measure automaton simultaneously recognizes the five anchored
// predicates of the original Porter profile, including ambiguous 'y'.
// Categories: ordinary vowel, y, w/x, other consonant. A leading y is Y.
/// Computes search en char.
fn search_en_char(s:ints,i:int)->int
  = let c=search_word_unit(s,i) in i==0 && c==121?89:c;
/// Returns whether search en vowel.
fn search_en_vowel(c:int)->bool
  = c==97 || c==101 || c==105 || c==111 || c==117;
/// Computes search en class.
fn search_en_class(c:int)->int
  = search_en_vowel(c)?0:c==121?1:c==119 || c==120?2:3;
/// Computes search en transition 0.
fn search_en_transition_0(s:int)->int
  = (s==7)?12:
    (s==13)?13:
    (s==2 || s==3)?5:
    (s==0 || s==1 || s==5)?1:
    (s==6 || s==10 || s==12)?10:
    (s==14 || s==15 || s==16)?15:8;
/// Computes search en transition 1.
fn search_en_transition_1(s:int)->int
  = (s==0)?2:
    (s==2)?6:
    (s==3)?5:
    (s==6)?11:
    (s==7)?12:
    (s==1 || s==5)?4:
    (s==4 || s==9)?8:
    (s==10 || s==12)?14:
    (s==8 || s==13 || s==15)?13:15;
/// Computes search en transition 2.
fn search_en_transition_2(s:int)->int
  = (s==0 || s==3)?3:
    (s==2 || s==7)?7:
    (s==8 || s==13 || s==15)?13:
    (s==1 || s==4 || s==5 || s==6 || s==9)?4:14;
/// Computes search en transition 3.
fn search_en_transition_3(s:int)->int
  = (s==12)?16:
    (s==0 || s==3)?3:
    (s==2 || s==7)?7:
    (s==5 || s==6)?9:
    (s==1 || s==4 || s==9)?4:
    (s==8 || s==13 || s==15)?13:14;
/// Computes search en measure step.
fn search_en_measure_step(state:int,i:int,word:ints)->int
  = let c=search_en_class(search_en_char(word,i)) in
    c==0?search_en_transition_0(state):c==1?search_en_transition_1(state):c==2?search_en_transition_2(state):search_en_transition_3(state);
/// Runs iteration for search en measure.
fn search_en_measure(word:ints,n:int)->int
  = iterate(search_en_measure_step,n,0,word);
/// Returns whether search en has vowel.
fn search_en_has_vowel(state:int)->bool
  = state==1 || state==2 || state==4 || state==5 || state==6 || state==7 || state==8 || state==9 || state==10 || state==11 || state==12 || state==13 || state==14 || state==15 || state==16;
/// Returns whether search en m gt zero.
fn search_en_m_gt_zero(state:int)->bool
  = state==4 || state==6 || state==7 || state==8 || state==9 || state==10 || state==11 || state==12 || state==13 || state==14 || state==15 || state==16;
/// Returns whether search en m gt one.
fn search_en_m_gt_one(state:int)->bool
  = state==13 || state==14 || state==15 || state==16;
/// Returns whether search en m compare equal one.
fn search_en_m_eq_one(state:int)->bool
  = state==4 || state==6 || state==7 || state==8 || state==9 || state==10 || state==11 || state==12 || state==14 || state==15 || state==16;
/// Returns whether search en cvc.
fn search_en_cvc(state:int)->bool
  = state==9 || state==16;

/// Updates state for search en append e.
fn search_en_append_e(s:ints,n:int)->ints
  = ints_set(ints_set(s,arena_get(s,1)+(n+1)-1,101),0,n+1);
/// Computes updated state for search en step1a.
fn search_en_step1a(s:ints)->ints
  = let n=arena_get(s,0) in
    let a=search_en_char(s,n-1) in let b=search_en_char(s,n-2) in
    let c=search_en_char(s,n-3) in
    n>=4 && a==115 && b==101 && (c==105 || (n>=5 && c==115 && search_en_char(s,n-4)==115))?
      arena_set0(s,n-2):
    n>=3 && a==115 && b!=115?arena_set0(s,n-1):s;
/// Computes updated state for search en after 1b.
fn search_en_after_1b(s:ints,n:int,state:int)->ints
  = let a=search_en_char(s,n-1) in let b=search_en_char(s,n-2) in
    (b==97 && a==116) || (b==98 && a==108) || (b==105 && a==122)?search_en_append_e(s,n):
    n>=2 && a==b && !search_en_vowel(a) && a!=121 && a!=108 && a!=115 && a!=122?arena_set0(s,n-1):
    search_en_cvc(state)?search_en_append_e(s,n):arena_set0(s,n);
/// Computes updated state for search en step1b.
fn search_en_step1b(s:ints)->ints
  = let n=arena_get(s,0) in
    let a=search_en_char(s,n-1) in let b=search_en_char(s,n-2) in let c=search_en_char(s,n-3) in
    n>=4 && a==100 && b==101 && c==101?
      (search_en_m_gt_zero(search_en_measure(s,n-3))?arena_set0(s,n-1):s):
    let k=n>=4 && a==103 && b==110 && c==105?3:n>=3 && a==100 && b==101?2:0 in
    k==0?s:
      let state=search_en_measure(s,n-k) in
      search_en_has_vowel(state)?search_en_after_1b(s,n-k,state):s;
/// Updates state for search en step1c.
fn search_en_step1c(s:ints)->ints
  = let n=arena_get(s,0) in
    n>=2 && search_en_char(s,n-1)==121 && search_en_has_vowel(search_en_measure(s,n-1))?ints_set(s,arena_get(s,1)+(n)-1,105):s;
/// Updates state for search en step2.
fn search_en_step2(s:ints)->ints
  = let n=arena_get(s,0) in
    (n>7 && search_en_char(s,n-7)==97 && search_en_char(s,n-6)==116 && search_en_char(s,n-5)==105 && search_en_char(s,n-4)==111 && search_en_char(s,n-3)==110 && search_en_char(s,n-2)==97 && search_en_char(s,n-1)==108)? (search_en_m_gt_zero(search_en_measure(s,n-7))?ints_set(ints_set(s,arena_get(s,1)+(n-7+3)-1,101),0,n-4):s):
    (n>7 && search_en_char(s,n-7)==105 && search_en_char(s,n-6)==122 && search_en_char(s,n-5)==97 && search_en_char(s,n-4)==116 && search_en_char(s,n-3)==105 && search_en_char(s,n-2)==111 && search_en_char(s,n-1)==110)? (search_en_m_gt_zero(search_en_measure(s,n-7))?ints_set(ints_set(s,arena_get(s,1)+(n-7+3)-1,101),0,n-4):s):
    (n>7 && search_en_char(s,n-7)==105 && search_en_char(s,n-6)==118 && search_en_char(s,n-5)==101 && search_en_char(s,n-4)==110 && search_en_char(s,n-3)==101 && search_en_char(s,n-2)==115 && search_en_char(s,n-1)==115)? (search_en_m_gt_zero(search_en_measure(s,n-7))?ints_set(s,0,n-4):s):
    (n>7 && search_en_char(s,n-7)==102 && search_en_char(s,n-6)==117 && search_en_char(s,n-5)==108 && search_en_char(s,n-4)==110 && search_en_char(s,n-3)==101 && search_en_char(s,n-2)==115 && search_en_char(s,n-1)==115)? (search_en_m_gt_zero(search_en_measure(s,n-7))?ints_set(s,0,n-4):s):
    (n>7 && search_en_char(s,n-7)==111 && search_en_char(s,n-6)==117 && search_en_char(s,n-5)==115 && search_en_char(s,n-4)==110 && search_en_char(s,n-3)==101 && search_en_char(s,n-2)==115 && search_en_char(s,n-1)==115)? (search_en_m_gt_zero(search_en_measure(s,n-7))?ints_set(s,0,n-4):s):
    (n>6 && search_en_char(s,n-6)==116 && search_en_char(s,n-5)==105 && search_en_char(s,n-4)==111 && search_en_char(s,n-3)==110 && search_en_char(s,n-2)==97 && search_en_char(s,n-1)==108)? (search_en_m_gt_zero(search_en_measure(s,n-6))?ints_set(s,0,n-2):s):
    (n>6 && search_en_char(s,n-6)==98 && search_en_char(s,n-5)==105 && search_en_char(s,n-4)==108 && search_en_char(s,n-3)==105 && search_en_char(s,n-2)==116 && search_en_char(s,n-1)==105)? (search_en_m_gt_zero(search_en_measure(s,n-6))?ints_set(ints_set(ints_set(s,arena_get(s,1)+(n-6+2)-1,108),arena_get(s,1)+(n-6+3)-1,101),0,n-3):s):
    (n>5 && search_en_char(s,n-5)==101 && search_en_char(s,n-4)==110 && search_en_char(s,n-3)==116 && search_en_char(s,n-2)==108 && search_en_char(s,n-1)==105)? (search_en_m_gt_zero(search_en_measure(s,n-5))?ints_set(s,0,n-2):s):
    (n>5 && search_en_char(s,n-5)==111 && search_en_char(s,n-4)==117 && search_en_char(s,n-3)==115 && search_en_char(s,n-2)==108 && search_en_char(s,n-1)==105)? (search_en_m_gt_zero(search_en_measure(s,n-5))?ints_set(s,0,n-2):s):
    (n>5 && search_en_char(s,n-5)==97 && search_en_char(s,n-4)==116 && search_en_char(s,n-3)==105 && search_en_char(s,n-2)==111 && search_en_char(s,n-1)==110)? (search_en_m_gt_zero(search_en_measure(s,n-5))?ints_set(ints_set(s,arena_get(s,1)+(n-5+3)-1,101),0,n-2):s):
    (n>5 && search_en_char(s,n-5)==97 && search_en_char(s,n-4)==108 && search_en_char(s,n-3)==105 && search_en_char(s,n-2)==115 && search_en_char(s,n-1)==109)? (search_en_m_gt_zero(search_en_measure(s,n-5))?ints_set(s,0,n-3):s):
    (n>5 && search_en_char(s,n-5)==97 && search_en_char(s,n-4)==108 && search_en_char(s,n-3)==105 && search_en_char(s,n-2)==116 && search_en_char(s,n-1)==105)? (search_en_m_gt_zero(search_en_measure(s,n-5))?ints_set(s,0,n-3):s):
    (n>5 && search_en_char(s,n-5)==105 && search_en_char(s,n-4)==118 && search_en_char(s,n-3)==105 && search_en_char(s,n-2)==116 && search_en_char(s,n-1)==105)? (search_en_m_gt_zero(search_en_measure(s,n-5))?ints_set(ints_set(s,arena_get(s,1)+(n-5+3)-1,101),0,n-2):s):
    (n>4 && search_en_char(s,n-4)==101 && search_en_char(s,n-3)==110 && search_en_char(s,n-2)==99 && search_en_char(s,n-1)==105)? (search_en_m_gt_zero(search_en_measure(s,n-4))?ints_set(ints_set(s,arena_get(s,1)+(n-4+4)-1,101),0,n-0):s):
    (n>4 && search_en_char(s,n-4)==97 && search_en_char(s,n-3)==110 && search_en_char(s,n-2)==99 && search_en_char(s,n-1)==105)? (search_en_m_gt_zero(search_en_measure(s,n-4))?ints_set(ints_set(s,arena_get(s,1)+(n-4+4)-1,101),0,n-0):s):
    (n>4 && search_en_char(s,n-4)==105 && search_en_char(s,n-3)==122 && search_en_char(s,n-2)==101 && search_en_char(s,n-1)==114)? (search_en_m_gt_zero(search_en_measure(s,n-4))?ints_set(s,0,n-1):s):
    (n>4 && search_en_char(s,n-4)==97 && search_en_char(s,n-3)==108 && search_en_char(s,n-2)==108 && search_en_char(s,n-1)==105)? (search_en_m_gt_zero(search_en_measure(s,n-4))?ints_set(s,0,n-2):s):
    (n>4 && search_en_char(s,n-4)==97 && search_en_char(s,n-3)==116 && search_en_char(s,n-2)==111 && search_en_char(s,n-1)==114)? (search_en_m_gt_zero(search_en_measure(s,n-4))?ints_set(ints_set(s,arena_get(s,1)+(n-4+3)-1,101),0,n-1):s):
    (n>4 && search_en_char(s,n-4)==108 && search_en_char(s,n-3)==111 && search_en_char(s,n-2)==103 && search_en_char(s,n-1)==105)? (search_en_m_gt_zero(search_en_measure(s,n-4))?ints_set(s,0,n-1):s):
    (n>3 && search_en_char(s,n-3)==98 && search_en_char(s,n-2)==108 && search_en_char(s,n-1)==105)? (search_en_m_gt_zero(search_en_measure(s,n-3))?ints_set(ints_set(s,arena_get(s,1)+(n-3+3)-1,101),0,n-0):s):
    (n>3 && search_en_char(s,n-3)==101 && search_en_char(s,n-2)==108 && search_en_char(s,n-1)==105)? (search_en_m_gt_zero(search_en_measure(s,n-3))?ints_set(s,0,n-2):s):
    s;
/// Updates state for search en step3.
fn search_en_step3(s:ints)->ints
  = let n=arena_get(s,0) in
    (n>5 && search_en_char(s,n-5)==105 && search_en_char(s,n-4)==99 && search_en_char(s,n-3)==97 && search_en_char(s,n-2)==116 && search_en_char(s,n-1)==101)? (search_en_m_gt_zero(search_en_measure(s,n-5))?ints_set(s,0,n-3):s):
    (n>5 && search_en_char(s,n-5)==97 && search_en_char(s,n-4)==116 && search_en_char(s,n-3)==105 && search_en_char(s,n-2)==118 && search_en_char(s,n-1)==101)? (search_en_m_gt_zero(search_en_measure(s,n-5))?ints_set(s,0,n-5):s):
    (n>5 && search_en_char(s,n-5)==97 && search_en_char(s,n-4)==108 && search_en_char(s,n-3)==105 && search_en_char(s,n-2)==122 && search_en_char(s,n-1)==101)? (search_en_m_gt_zero(search_en_measure(s,n-5))?ints_set(s,0,n-3):s):
    (n>5 && search_en_char(s,n-5)==105 && search_en_char(s,n-4)==99 && search_en_char(s,n-3)==105 && search_en_char(s,n-2)==116 && search_en_char(s,n-1)==105)? (search_en_m_gt_zero(search_en_measure(s,n-5))?ints_set(s,0,n-3):s):
    (n>4 && search_en_char(s,n-4)==105 && search_en_char(s,n-3)==99 && search_en_char(s,n-2)==97 && search_en_char(s,n-1)==108)? (search_en_m_gt_zero(search_en_measure(s,n-4))?ints_set(s,0,n-2):s):
    (n>4 && search_en_char(s,n-4)==110 && search_en_char(s,n-3)==101 && search_en_char(s,n-2)==115 && search_en_char(s,n-1)==115)? (search_en_m_gt_zero(search_en_measure(s,n-4))?ints_set(s,0,n-4):s):
    (n>3 && search_en_char(s,n-3)==102 && search_en_char(s,n-2)==117 && search_en_char(s,n-1)==108)? (search_en_m_gt_zero(search_en_measure(s,n-3))?ints_set(s,0,n-3):s):
    s;
/// Updates state for search en step4.
fn search_en_step4(s:ints)->ints
  = let n=arena_get(s,0) in
    (n>5 && search_en_char(s,n-5)==101 && search_en_char(s,n-4)==109 && search_en_char(s,n-3)==101 && search_en_char(s,n-2)==110 && search_en_char(s,n-1)==116)? (search_en_m_gt_one(search_en_measure(s,n-5))?ints_set(s,0,n-5):s):
    (n>4 && search_en_char(s,n-4)==97 && search_en_char(s,n-3)==110 && search_en_char(s,n-2)==99 && search_en_char(s,n-1)==101)? (search_en_m_gt_one(search_en_measure(s,n-4))?ints_set(s,0,n-4):s):
    (n>4 && search_en_char(s,n-4)==101 && search_en_char(s,n-3)==110 && search_en_char(s,n-2)==99 && search_en_char(s,n-1)==101)? (search_en_m_gt_one(search_en_measure(s,n-4))?ints_set(s,0,n-4):s):
    (n>4 && search_en_char(s,n-4)==97 && search_en_char(s,n-3)==98 && search_en_char(s,n-2)==108 && search_en_char(s,n-1)==101)? (search_en_m_gt_one(search_en_measure(s,n-4))?ints_set(s,0,n-4):s):
    (n>4 && search_en_char(s,n-4)==105 && search_en_char(s,n-3)==98 && search_en_char(s,n-2)==108 && search_en_char(s,n-1)==101)? (search_en_m_gt_one(search_en_measure(s,n-4))?ints_set(s,0,n-4):s):
    (n>4 && search_en_char(s,n-4)==109 && search_en_char(s,n-3)==101 && search_en_char(s,n-2)==110 && search_en_char(s,n-1)==116)? (search_en_m_gt_one(search_en_measure(s,n-4))?ints_set(s,0,n-4):s):
    (n>3 && search_en_char(s,n-3)==97 && search_en_char(s,n-2)==110 && search_en_char(s,n-1)==116)? (search_en_m_gt_one(search_en_measure(s,n-3))?ints_set(s,0,n-3):s):
    (n>3 && search_en_char(s,n-3)==101 && search_en_char(s,n-2)==110 && search_en_char(s,n-1)==116)? (search_en_m_gt_one(search_en_measure(s,n-3))?ints_set(s,0,n-3):s):
    (n>3 && search_en_char(s,n-3)==105 && search_en_char(s,n-2)==115 && search_en_char(s,n-1)==109)? (search_en_m_gt_one(search_en_measure(s,n-3))?ints_set(s,0,n-3):s):
    (n>3 && search_en_char(s,n-3)==97 && search_en_char(s,n-2)==116 && search_en_char(s,n-1)==101)? (search_en_m_gt_one(search_en_measure(s,n-3))?ints_set(s,0,n-3):s):
    (n>3 && search_en_char(s,n-3)==105 && search_en_char(s,n-2)==116 && search_en_char(s,n-1)==105)? (search_en_m_gt_one(search_en_measure(s,n-3))?ints_set(s,0,n-3):s):
    (n>3 && search_en_char(s,n-3)==111 && search_en_char(s,n-2)==117 && search_en_char(s,n-1)==115)? (search_en_m_gt_one(search_en_measure(s,n-3))?ints_set(s,0,n-3):s):
    (n>3 && search_en_char(s,n-3)==105 && search_en_char(s,n-2)==118 && search_en_char(s,n-1)==101)? (search_en_m_gt_one(search_en_measure(s,n-3))?ints_set(s,0,n-3):s):
    (n>3 && search_en_char(s,n-3)==105 && search_en_char(s,n-2)==122 && search_en_char(s,n-1)==101)? (search_en_m_gt_one(search_en_measure(s,n-3))?ints_set(s,0,n-3):s):
    (n>2 && search_en_char(s,n-2)==97 && search_en_char(s,n-1)==108)? (search_en_m_gt_one(search_en_measure(s,n-2))?ints_set(s,0,n-2):s):
    (n>2 && search_en_char(s,n-2)==101 && search_en_char(s,n-1)==114)? (search_en_m_gt_one(search_en_measure(s,n-2))?ints_set(s,0,n-2):s):
    (n>2 && search_en_char(s,n-2)==105 && search_en_char(s,n-1)==99)? (search_en_m_gt_one(search_en_measure(s,n-2))?ints_set(s,0,n-2):s):
    (n>2 && search_en_char(s,n-2)==111 && search_en_char(s,n-1)==117)? (search_en_m_gt_one(search_en_measure(s,n-2))?ints_set(s,0,n-2):s):
    n>=5 && search_en_char(s,n-3)==105 && search_en_char(s,n-2)==111 && search_en_char(s,n-1)==110 &&
      (search_en_char(s,n-4)==115 || search_en_char(s,n-4)==116) && search_en_m_gt_one(search_en_measure(s,n-3))?arena_set0(s,n-3):
    s;
/// Computes updated state for search en step5a.
fn search_en_step5a(s:ints)->ints
  = let n=arena_get(s,0) in
    n>=2 && search_en_char(s,n-1)==101?
      let state=search_en_measure(s,n-1) in
      search_en_m_gt_one(state) || (search_en_m_eq_one(state) && !search_en_cvc(state))?arena_set0(s,n-1):s:s;
/// Computes updated state for search en step5b.
fn search_en_step5b(s:ints)->ints
  = let n=arena_get(s,0) in
    n>=2 && search_en_char(s,n-1)==108 && search_en_char(s,n-2)==108 &&
      search_en_m_gt_one(search_en_measure(s,n))?arena_set0(s,n-1):s;
/// Computes updated state for search en stem.
fn search_en_stem(s:ints)->ints
  = let n=arena_get(s,0) in
    n<3?s:
    search_en_step5b(search_en_step5a(search_en_step4(search_en_step3(search_en_step2(
      search_en_step1c(search_en_step1b(search_en_step1a(s))))))));

/// Computes search word class char.
fn search_word_class_char(state:int,c:int)->int
  = state==2 || (c>=1072 && c<=1103) || c==1105?2:
    state==1 && c>=97 && c<=122?1:0;
/// Computes search word class step.
fn search_word_class_step(state:int,i:int,s:ints)->int
  = search_word_class_char(state,search_word_unit(s,i));
/// Runs iteration for search word class.
fn search_word_class(s:ints)->int
  = iterate(search_word_class_step,arena_get(s,0),1,s);
/// Updates state for search ru fold unit.
fn search_ru_fold_unit(s:ints,i:int)->ints
  = search_word_unit(s,i)==1105?ints_set(s,arena_get(s,1)+(i+1)-1,1077):s;
/// Updates state for search ru stem.
fn search_ru_stem(s:ints)->ints
  = let n=search_ru_length(s) in
    iterate(search_ru_fold_unit,n,ints_set(s,0,n));
/// Computes updated state for search stem kind.
fn search_stem_kind(s:ints,kind:int)->ints
  = kind==2?search_ru_stem(s):kind==1?search_en_stem(s):s;
/// Computes updated state for search stem.
fn search_stem(s:ints)->ints
  = let n=arena_get(s,0) in
    let base=arena_get(s,1) in
    n<=0 || base<search_header() || base+n>ints_len(s)?s:
    search_stem_kind(s,search_word_class(s));

// The existing ASCII/Russian stem profile splits a normalized UTF-16
// stream on all other code units. Host case normalization remains a
// separate Unicode adapter. Every stem is at most as long as its token.
/// Returns whether search token unit.
fn search_token_unit(c:int)->bool
  = (c>=97 && c<=122) || (c>=1072 && c<=1103) || c==1105 || (c>=48 && c<=57);
/// Updates state for search text copy step.
fn search_text_copy_step(s:ints,i:int,src:int,dst:int)->ints
  = ints_set(s,dst+i,ints_get(s,src+i,0));
/// Updates state for search text finalize.
fn search_text_finish(s:ints,n:int,src:int,dst:int)->ints
  = ints_set(ints_set(src==dst?s:iterate(search_text_copy_step,n,s,src,dst),4,dst-search_header()+n),3,0);
/// Computes updated state for search text emit.
fn search_text_emit(s:ints)->ints
  = let n=arena_get(s,0) in
    let src=arena_get(s,1) in
    let out=arena_get(s,4) in
    let dst=search_header()+out+(out>0?1:0) in
    search_text_finish(out>0?ints_set(s,search_header()+out,32):s,n,src,dst);
// During token scanning slot 0 holds the classification; at a delimiter
// it becomes the active token length. No second language-selection pass.
/// Computes updated state for search text step.
fn search_text_step(s:ints,i:int)->ints
  = let start=arena_get(s,3) in
    let c=ints_get(s,search_header()+i,-1) in
    let kind=arena_get(s,0) in
    i<arena_get(s,2) && search_token_unit(c)?
      (start==0?ints_set(ints_set(s,0,search_word_class_char(1,c)),3,i+1):
        let next=search_word_class_char(kind,c) in next==kind?s:ints_set(s,0,next)):
      start==0?s:
        search_text_emit(search_stem_kind(ints_set(ints_set(s,0,i-start+1),1,search_header()+start-1),kind));
/// Computes updated state for search stem text.
fn search_stem_text(s:ints)->ints
  = let n=arena_get(s,2) in
    ints_len(s)<search_header() || n>ints_len(s)-search_header()?s:
      iterate(search_text_step,n+1,ints_set(ints_set(s,3,0),4,0));
