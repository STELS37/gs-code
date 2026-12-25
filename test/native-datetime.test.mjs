import test from "node:test";
import assert from "node:assert/strict";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {datetimeSource} from "../scripts/legacy-archive/build-native-datetime.mjs";
import {httpDates,httpNow,httpInvalid,httpRetryCases,httpYearBoundaryCases} from "./fixtures/native-http-date.mjs";

const program=compileNative(datetimeSource());
const {nativeFunctions:f}=await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(program)));
const bytes=s=>Array.from(Buffer.from(s,"utf8"),BigInt);
const workspace=(n=16)=>Array(n).fill(0n);
const parse=s=>f.dt_parse(workspace(),bytes(s));
const format=ms=>{
  const s=f.dt_format_utc(workspace(32),BigInt(ms));
  assert.equal(s[0],1n);
  return String.fromCharCode(...s.slice(8,32).map(Number));
};
const utc=(y,m,d,h=0,minute=0,second=0,ms=0)=>{
  const date=new Date(0);date.setUTCFullYear(y,m-1,d);date.setUTCHours(h,minute,second,ms);return date.getTime();
};

test("GS datetime scalar division and Gregorian primitives agree with independent arithmetic",()=>{
  for(const d of [1n,4n,7n,10n,100n,400n,1000n,1000000n,86400000n])
    for(const n of [0n,1n,d-1n,d,d+1n,d*4294967295n])
      assert.equal(f.dt_quot(n,d),n/d);
  for(const d of [4n,7n,400n,86400000n])for(const n of [-100000001n,-1n,0n,1n,100000001n]){
    const q=n/d-(n<0n&&n%d!==0n?1n:0n);
    assert.equal(f.dt_floor(n,d),q);assert.equal(f.dt_mod(n,d),n-d*q);
  }
  for(const y of [0,1,4,99,100,400,1600,1900,2000,2100,2400,9999]){
    const leap=y%4===0&&(y%100!==0||y%400===0);
    assert.equal(f.dt_leap_year(BigInt(y)),leap);
    for(let m=1;m<=12;m++){
      const days=new Date(utc(y,m+1,1)-86400000).getUTCDate();
      assert.equal(f.dt_month_days(BigInt(y),BigInt(m)),BigInt(days));
      assert.equal(f.dt_days(BigInt(y),BigInt(m),1n),BigInt(utc(y,m,1)/86400000));
    }
  }
});

test("GS bounded calendar arithmetic is exact over its entire year domain",()=>{
  for(let n=0;n<=10400;n++)assert.equal(f.dt_calendar_centuries(BigInt(n)),BigInt(n)/100n);
  for(const n of [-1n,10401n,429496729500n])
    assert.equal(f.dt_calendar_centuries(n),f.dt_quot(n,100n));
  for(let y=0;y<=9999;y++){
    const year=BigInt(y),start=BigInt(utc(y,1,1)/86400000);
    const leap=y%4===0&&(y%100!==0||y%400===0);
    assert.equal(f.dt_year_start(year),start);
    assert.equal(f.dt_leap_year(year),leap);
    assert.equal(f.dt_year(start),year);
    for(let m=1;m<=12;m++){
      const month=BigInt(m),first=BigInt(utc(y,m,1)/86400000);
      const last=BigInt(utc(y,m+1,1)/86400000)-1n;
      assert.equal(f.dt_days(year,month,1n),first);
      assert.equal(f.dt_month(year,first),month);
      assert.equal(f.dt_month(year,last),month);
      assert.equal(f.dt_day_of_month(year,month,last),last-first+1n);
    }
  }
});

test("GS parser preserves RFC timestamp offsets, spelling and fractional precision",()=>{
  for(const text of ["1970-01-01T00:00:00Z","1969-12-31T23:59:59.999Z",
    "0000-01-01T00:00:00Z","9999-12-31T23:59:59.999Z","2000-02-29T12:34:56.123456789Z",
    "2026-12-16T10:00:00+08:00","2026-12-16t10:00:00z","1970-01-01T00:00:00+23:59",
    "1970-01-01T00:00:00-23:59","2026-12-16T10:00:00-00:00"]){
    const s=parse(text);assert.equal(s[0],1n,text);
    assert.equal(f.dt_unix_millis_floor(s),BigInt(Date.parse(text)),text);
    assert.deepEqual(s,runNativeProgram(program,"dt_parse",{s:workspace(),input:bytes(text)}));
  }
  assert.equal(parse("1970-01-01T00:00:00Z")[5],1n);
  assert.equal(parse("1970-01-01T00:00:00+00:00")[5],0n);
  assert.equal(parse("1970-01-01T00:00:00-00:00")[5],2n);
  for(const fraction of ["1","12","123","123456789","123456789001","000000000000000001","123000000000000000"]){
    const s=parse("1970-01-01T00:00:00."+fraction+"Z");
    assert.equal(s[3],BigInt(fraction.slice(0,9).padEnd(9,"0")));
    assert.equal(s[6],20n);assert.equal(s[7],BigInt(fraction.length));
    assert.equal(s[8],/[1-9]/.test(fraction.slice(9))?1n:0n);
    assert.equal(f.dt_millis_exact(s),!/[1-9]/.test(fraction.slice(3)));
  }
  assert.equal(f.dt_unix_millis_floor(parse("1969-12-31T23:59:59.999999999Z")),-1n);
});

test("GS parser rejects malformed or nonexistent dates without stale successful state",()=>{
  const invalid=["","1970-01-01","1970-01-01T00:00:00","1970-01-01 00:00:00Z",
    "1970/01/01T00:00:00Z","1970-01-01T00:00:00.Z","1970-01-01T00:00:00.1qZ",
    "1970-01-01T00:00:00Zabcde","1970-01-01T00:00:00Z ","1970-01-01T00:00:00+0800",
    "1970-01-01T00:00:00+24:00","1970-01-01T00:00:00+00:60","1970-01-01T00:00:00+aa:00",
    "1900-02-29T00:00:00Z","2100-02-29T00:00:00Z","2001-02-29T00:00:00Z",
    "2000-00-01T00:00:00Z","2000-13-01T00:00:00Z","2000-01-00T00:00:00Z",
    "2000-04-31T00:00:00Z","2000-01-01T24:00:00Z","2000-01-01T23:60:00Z",
    "2000-01-01T23:59:61Z","2000-01-01T12:00:60Z","1970-01-01T00:00:00\u0000Z",
    "\uFF11\uFF19\uFF17\uFF10-01-01T00:00:00Z"];
  for(const text of invalid){
    const initial=Array(20).fill(777n),input=bytes(text),copy=input.slice();
    const s=f.dt_parse(initial,input);
    assert.ok(s[0]===2n||s[0]===3n,text);
    assert.deepEqual(s.slice(1,16),Array(15).fill(0n),text);
    assert.deepEqual(s.slice(16),Array(4).fill(777n));
    assert.deepEqual(initial,Array(20).fill(777n));assert.deepEqual(input,copy);
  }
  for(let length=0;length<16;length++)assert.equal(f.dt_status(f.dt_parse(workspace(length),bytes("1970-01-01T00:00:00Z"))),4n);
});

test("GS leap labels require supplied UTC-day evidence and never become POSIX duplicates",()=>{
  for(const text of ["2016-12-31T23:59:60Z","2017-01-01T08:59:60+09:00","2016-12-31T15:59:60-08:00"]){
    const pending=parse(text);assert.equal(pending[0],5n);assert.equal(pending[2],86399n);assert.equal(pending[9],1n);
    assert.equal(f.dt_resolve_leap(pending,0n)[0],3n);
    const confirmed=f.dt_resolve_leap(pending,1n);assert.equal(confirmed[0],1n);
    assert.equal(f.dt_unix_millis_floor(confirmed),-9007199254740991n);
    assert.equal(f.dt_millis_exact(confirmed),false);
  }
  assert.equal(f.dt_resolve_leap(parse("2000-06-30T23:59:59Z"),-1n)[0],3n);
  assert.equal(f.dt_resolve_leap(parse("2000-06-30T23:59:58Z"),-1n)[0],1n);
  assert.equal(f.dt_resolve_leap(parse("2000-06-30T12:00:00Z"),2n)[0],3n);
});

test("GS calendar inversion, negative epochs and UTC formatting survive deterministic cross-century samples",()=>{
  let seed=0x6a09e667;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
  const values=[-62167219200000,-62167219200000+1,-1,0,1,253402300799999,utc(1900,3,1),utc(2000,2,29)];
  for(let i=0;i<1000;i++)values.push(utc(random()%10000,random()%12+1,random()%28+1,random()%24,random()%60,random()%60,random()%1000));
  for(const value of values){
    const text=new Date(value).toISOString();assert.equal(format(value),text);
    const s=parse(text);assert.equal(f.dt_unix_millis_floor(s),BigInt(value));
    const day=BigInt(Math.floor(value/86400000)),year=f.dt_year(day),month=f.dt_month(year,day);
    assert.equal(year,BigInt(new Date(value).getUTCFullYear()));assert.equal(month,BigInt(new Date(value).getUTCMonth()+1));
    assert.equal(f.dt_weekday(day),BigInt(new Date(value).getUTCDay()));
    assert.equal(f.dt_iso_weekday(day),BigInt(new Date(value).getUTCDay()||7));
  }
  for(const offset of [-1439,-720,-1,0,1,480,1439])for(const value of [-1,0,utc(2000,2,29,23,59,59,999)]){
    const local=f.dt_civil(workspace(),BigInt(value),BigInt(offset)),date=new Date(value+offset*60000);
    assert.equal(local[0],1n);assert.equal(f.dt_unix_millis_floor(local),BigInt(value));
    assert.deepEqual(local.slice(10).map(Number),[date.getUTCFullYear(),date.getUTCMonth()+1,date.getUTCDate(),date.getUTCHours(),date.getUTCMinutes(),date.getUTCSeconds()]);
  }
  for(const value of [-62167219200001,253402300800000])assert.equal(f.dt_format_utc(workspace(32),BigInt(value))[0],3n);
});

test("GS deadline decisions distinguish millisecond floors from the actual fractional instant",()=>{
  for(const [text,now,due] of [["1970-01-01T00:00:00Z",0n,1n],["1970-01-01T00:00:00.000000000001Z",0n,0n],
    ["1970-01-01T00:00:00.000000000001Z",1n,1n],["1969-12-31T23:59:59.9999Z",-1n,0n],
    ["1969-12-31T23:59:59.9999Z",0n,1n],["2016-12-31T23:59:60Z",9007199254740991n,0n],
    ["bad",9007199254740991n,0n]]){
    const result=f.deadline_evaluate(workspace(19),bytes(text),now);assert.equal(result[17],due,text);
  }
});

test("GS retry, monotonic leases and fixed-offset daily schedules share deterministic semantics",()=>{
  for(const initial of [0n,1n,7n,1000n,10n**40n])for(const cap of [0n,1n,17n,60000n,10n**45n])for(const attempt of [0n,1n,2n,10n,60n,100n]){
    const raw=initial*(2n**attempt),expected=raw>cap?cap:raw;
    assert.equal(f.dt_retry_delay(attempt,initial,cap),expected);
    assert.deepEqual(f.dt_retry_into([0n,0n,777n],attempt,initial,cap),[1n,expected,777n]);
  }
  assert.equal(f.dt_retry_delay(-1n,1n,10n),-1n);
  assert.deepEqual(f.dt_retry_into([9n,9n],0n,-1n,10n),[3n,0n]);
  for(const [now,acquired,ttl,expected] of [[99n,100n,1n,false],[100n,100n,0n,true],[109n,100n,10n,false],[110n,100n,10n,true],[110n,100n,-1n,false]])
    assert.equal(f.dt_lease_expired(now,acquired,ttl),expected);
  const now=BigInt(utc(2026,12,16,2,0,0));
  assert.equal(f.dt_next_daily(now,480n,10n,0n,0n),now+86400000n);
  assert.equal(f.dt_next_daily(now-1n,480n,10n,0n,0n),now);
  assert.equal(f.dt_next_daily(-1n,0n,0n,0n,0n),0n);
  assert.equal(f.dt_next_daily(0n,1440n,0n,0n,0n),-9007199254740991n);
});

test("GS HTTP-date covers all wire forms, Gregorian dates and rolling RFC850 years",()=>{
  for(const year of [1900,1994,1999,2000,2026,2099,2100,2400,9999])for(let month=1;month<=12;month++)for(const day of [1,9,10,28]){
    const millis=utc(year,month,day,8,49,37,999);
    const texts=httpDates(millis),now=BigInt(millis);
    const formatted=f.dt_http_format(workspace(37),now);
    assert.equal(formatted[0],1n);assert.equal(formatted[2],29n);
    assert.equal(String.fromCharCode(...formatted.slice(8,37).map(Number)),texts[0]);
    for(const text of texts){
      const parsed=f.dt_http_parse(workspace(),bytes(text),now);
      assert.equal(parsed[0],1n,text);
      assert.equal(f.dt_unix_millis_floor(parsed),BigInt(millis-999),text);
    }
  }
  for(const [text,now,expected] of httpYearBoundaryCases){
    const parsed=f.dt_http_parse(workspace(),bytes(text),BigInt(now));
    assert.equal(parsed[0],1n,text);assert.equal(f.dt_unix_millis_floor(parsed),BigInt(expected),text);
  }
  for(const text of httpInvalid){
    const state=f.dt_http_parse(Array(18).fill(777n),bytes(text),BigInt(httpNow));
    assert.ok(state[0]===2n||state[0]===3n,text);
    assert.deepEqual(state.slice(1,16),Array(15).fill(0n),text);assert.deepEqual(state.slice(16),[777n,777n]);
  }
  const leap=f.dt_http_parse(workspace(),bytes("Sat, 31 Dec 2016 23:59:60 GMT"),BigInt(httpNow));
  assert.equal(leap[0],5n);assert.equal(leap[9],1n);
  assert.equal(f.dt_resolve_leap(leap,1n)[0],1n);
  assert.equal(f.dt_unix_millis_floor(f.dt_resolve_leap(leap,1n)),-9007199254740991n);
  for(let n=0;n<16;n++)assert.equal(f.dt_status(f.dt_http_parse(workspace(n),bytes(httpDates(httpNow)[0]),BigInt(httpNow))),4n);
  for(let n=0;n<37;n++)assert.equal(f.dt_status(f.dt_http_format(workspace(n),BigInt(httpNow))),4n);
  assert.equal(f.dt_http_format(workspace(37),BigInt(utc(1899,12,31)))[0],3n);
  assert.equal(f.dt_http_format(workspace(37),253402300800000n)[0],3n);
  const corrupt=bytes(httpDates(httpNow)[0]);corrupt[0]+=256n;corrupt[1]-=65536n;
  assert.equal(f.dt_http_parse(workspace(),corrupt,BigInt(httpNow))[0],2n);
});

test("GS Retry-After validates all digits even after saturation and shares calendar semantics",()=>{
  for(const [text,now,cap,status,delay] of httpRetryCases){
    const state=f.dt_http_retry_after(Array(19).fill(777n),bytes(text),BigInt(now),BigInt(cap));
    assert.equal(state[0],BigInt(status),text);assert.equal(state[16],BigInt(delay),text);
    assert.deepEqual(state.slice(17),[777n,777n]);
    if(status===2||status===3)assert.deepEqual(state.slice(1,16),Array(15).fill(0n),text);
  }
  for(let n=0;n<17;n++)assert.equal(f.dt_status(f.dt_http_retry_after(workspace(n),bytes("2"),0n,60000n)),4n);
  // Source integers are arbitrary precision; the physical target binds its cell width.
  const cap=10n**70n;
  assert.equal(f.dt_http_retry_after(workspace(17),bytes("9".repeat(100)),0n,cap)[16],cap);
});
