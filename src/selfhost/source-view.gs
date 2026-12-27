// Exact unchanged source extents in the UTF-16 source coordinate ABI.
// Binary lifting consumes disjoint proven equal blocks. Both ends share
// one two-word state, so source text never enters a call-result cache key.
/// Advances the common prefix/suffix anchor offset when characters match.
fn source_view_anchor_advance(p:int,w:int,n:int,equal:bool)->int
  ensures result>=p
  ensures p<=n ? result<=n : result==p
  ensures result==((w>=0 && p+w<=n && equal)?p+w:p)
  = (w>=0 && p+w<=n && equal)?p+w:p;

/// Compares one position between texts a and b to update anchor bounds.
fn source_view_anchor_step(s:ints,i:int,a:text,b:text,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = let tail=i>=32,slot=tail?1:0,
      w=u32_shr(2147483648,tail?i-32:i),
      p=ints_get(s,slot,0),bound=tail?n-ints_get(s,0,0):n,
      al=text_len(a),bl=text_len(b) in
    p+w>bound?s:
    ints_set(s,slot,source_view_anchor_advance(p,w,bound,
      tail?text_slice(a,al-p-w,al-p)==text_slice(b,bl-p-w,bl-p):
        text_slice(a,p,p+w)==text_slice(b,p,p+w)));

/// Computes unchanged prefix and suffix bounds between texts a and b.
fn source_view_unchanged(a:text,b:text)->ints
  ensures ints_len(result)==2
  = iterate(source_view_anchor_step,64,ints(0,0),a,b,
      text_len(a)<=text_len(b)?text_len(a):text_len(b));

// Shared declaration-view transition policy. Token classes are unchanged,
// boundary, ordinary identifier and the canonical declaration introducer.
/// Maps a scope kind and stage index to the effective resolution stage.
fn source_view_scope_stage(stage:int,kind:int)->int
  ensures result==(kind==1?0:kind==0?stage:stage==0 && kind==3?1:2);

// Sparse edit tape. End coordinates remain in the original source.
// The text accumulator visits only substitutions, not unchanged tokens.
/// Appends one spliced source segment and replacement value to acc.
fn source_view_splice_step(acc:text,i:int,source:text,ranges:ints,values:seq(text))->text
  ensures result==text_concat(text_concat(acc,text_slice(source,
    ints_get(ranges,2*i-1,0),ints_get(ranges,2*i,0))),seq_get(values,i,""));
/// Applies replacement ranges and values to produce spliced source text.
fn source_view_splice(source:text,ranges:ints,values:seq(text))->text
  ensures result==text_concat(iterate(source_view_splice_step,seq_len(values),"",source,ranges,values),
    text_slice(source,ints_get(ranges,2*seq_len(values)-1,0),text_len(source)));

// Locate the last changed span beginning at or before the output offset.
// Binary lifting performs a bounded logarithmic search over sparse spans.
/// Advances the offset mapping state across one splice range.
fn source_view_offset_advance(p:int,w:int,count:int,admitted:bool)->int
  ensures result>=p
  ensures result==(w>=0 && p+w<count && admitted?p+w:p);
/// Folds one splice range into the offset mapping position.
fn source_view_offset_step(p:int,i:int,ranges:ints,count:int,offset:int)->int
  ensures result==let w=u32_shr(2147483648,i) in
    source_view_offset_advance(p,w,count,ints_get(ranges,4*(p+w)+2,0)<=offset);

/// Maps an offset inside a splice range to its corresponding source position.
fn source_view_offset_position(offset:int,input_start:int,input_end:int,output_end:int)->int
  ensures result==(offset<output_end?input_start:offset+input_end-output_end);

/// Clamps mapped offset value to [0, length].
fn source_view_offset_clamp(value:int,length:int)->int
  ensures result>=0
  ensures result==(value<0 || length<0?0:value>length?length:value);
/// Finalizes the mapped original source offset after walking ranges.
fn source_view_offset_finish(p:int,ranges:ints,offset:int,length:int)->int
  ensures result==source_view_offset_clamp(p<0?offset:source_view_offset_position(offset,
    ints_get(ranges,4*p,0),ints_get(ranges,4*p+1,0),ints_get(ranges,4*p+3,0)),length);
/// Walks splice ranges to translate an output offset back to input space.
fn source_view_offset_walk(p:int,i:int,ranges:ints,count:int,offset:int,length:int)->int
  ensures result==(i<32?source_view_offset_step(p,i,ranges,count,offset):
    source_view_offset_finish(p,ranges,offset,length));
/// Translates an offset in spliced text back to the original input offset.
fn source_view_original_offset(ranges:ints,count:int,offset:int,input_length:int)->int
  ensures result==iterate(source_view_offset_walk,33,-1,ranges,count,offset,input_length);

// Canonical multilingual vocabulary, one table owned by GS.
/// Returns the canonical list of built-in language vocabulary identifiers.
fn source_view_builtin_vocabulary()->seq(text)
  ensures result==seq(text,
    "ru","fn","функция",
    "ru","int","целое",
    "ru","bool","логическое",
    "ru","text","текст",
    "ru","true","истина",
    "ru","false","ложь",
    "ru","requires","требует",
    "ru","ensures","гарантирует",
    "ru","result","результат",
    "ru","let","пусть",
    "ru","in","в",
    "ru","record","запись",
    "ru","choice","выбор",
    "ru","seq","последовательность",
    "ru","ints","целые",
    "zh","fn","函数",
    "zh","int","整数",
    "zh","bool","布尔",
    "zh","text","文本",
    "zh","true","真",
    "zh","false","假",
    "zh","requires","要求",
    "zh","ensures","保证",
    "zh","result","结果",
    "zh","let","令",
    "zh","in","于",
    "zh","record","记录",
    "zh","choice","选择",
    "zh","seq","序列",
    "zh","ints","整数列",
    "zh-Hant","fn","函數",
    "zh-Hant","int","整數",
    "zh-Hant","bool","布林",
    "zh-Hant","text","文字",
    "zh-Hant","true","真",
    "zh-Hant","false","假",
    "zh-Hant","requires","要求",
    "zh-Hant","ensures","保證",
    "zh-Hant","result","結果",
    "zh-Hant","let","令",
    "zh-Hant","in","於",
    "zh-Hant","record","記錄",
    "zh-Hant","choice","選擇",
    "zh-Hant","seq","序列",
    "zh-Hant","ints","整數列",
    "ja","fn","関数",
    "ja","int","整数",
    "ja","bool","真偽",
    "ja","text","文字列",
    "ja","true","真",
    "ja","false","偽",
    "ja","requires","前提",
    "ja","ensures","保証",
    "ja","result","結果",
    "ja","let","束縛",
    "ja","in","内",
    "ja","record","記録",
    "ja","choice","選択",
    "ja","seq","列",
    "ja","ints","整数列",
    "ko","fn","함수",
    "ko","int","정수",
    "ko","bool","논리",
    "ko","text","문자열",
    "ko","true","참",
    "ko","false","거짓",
    "ko","requires","요구",
    "ko","ensures","보장",
    "ko","result","결과",
    "ko","let","정의",
    "ko","in","에서",
    "ko","record","레코드",
    "ko","choice","선택",
    "ko","seq","수열",
    "ko","ints","정수열",
    "ar","fn","دالة",
    "ar","int","صحيح",
    "ar","bool","منطقي",
    "ar","text","نص",
    "ar","true","صواب",
    "ar","false","خطأ",
    "ar","requires","يتطلب",
    "ar","ensures","يضمن",
    "ar","result","نتيجة",
    "ar","let","ليكن",
    "ar","in","في",
    "ar","record","سجل",
    "ar","choice","اختيار",
    "ar","seq","تسلسل",
    "ar","ints","أعداد",
    "hi","fn","फलन",
    "hi","int","पूर्णांक",
    "hi","bool","तार्किक",
    "hi","text","पाठ",
    "hi","true","सत्य",
    "hi","false","असत्य",
    "hi","requires","अपेक्षा",
    "hi","ensures","गारंटी",
    "hi","result","परिणाम",
    "hi","let","मानो",
    "hi","in","में",
    "hi","record","अभिलेख",
    "hi","choice","विकल्प",
    "hi","seq","अनुक्रम",
    "hi","ints","पूर्णांकसूची",
    "he","fn","פונקציה",
    "he","int","שלם",
    "he","bool","בוליאני",
    "he","text","טקסט",
    "he","true","אמת",
    "he","false","שקר",
    "he","requires","דורש",
    "he","ensures","מבטיח",
    "he","result","תוצאה",
    "he","let","יהי",
    "he","in","בתוך",
    "he","record","רשומה",
    "he","choice","בחירה",
    "he","seq","רצף",
    "he","ints","שלמים");

// First supported preference, or the first requested spelling.
/// Updates candidate preference score from one flag entry.
fn source_view_preference_step(p:int,i:int,flags:ints)->int
  ensures result==(p>=0?p:ints_get(flags,i,0)!=0?i:p);
/// Normalizes the final preference selection result.
fn source_view_preference_finish(p:int)->int
  ensures result==(p<0?0:p);
/// Selects the preferred view candidate index from feature flags.
fn source_view_preference(flags:ints)->int
  ensures result==source_view_preference_finish(iterate(source_view_preference_step,ints_len(flags),-1,flags));

// The global owner survives unless the local declaration overrides it.
/// Returns true if an overlay binding conflicts with an existing owner.
fn source_view_overlay_conflict(owner:bool,same:bool,shadowed:bool)->bool
  ensures result==(owner && !same && !shadowed);
