// Independent HTTP-date wire fixtures. Date is an oracle, never GS runtime.
export const httpNow=Date.UTC(2026,11,20,12,34,56,789);
const weekdays=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
export function httpDates(ms){
  const date=new Date(ms),imf=date.toUTCString();
  const day=imf.slice(5,7),month=imf.slice(8,11),year=imf.slice(12,16),time=imf.slice(17,25);
  return [imf,weekdays[date.getUTCDay()]+", "+day+"-"+month+"-"+year.slice(-2)+" "+time+" GMT",
    imf.slice(0,3)+" "+month+" "+String(Number(day)).padStart(2," ")+" "+time+" "+year];
}
export const httpInvalid=[
  "", "x", "Sun, 06 Nov 1994 08:49:37 UTC", "Sun, 06 nov 1994 08:49:37 GMT",
  "sun, 06 Nov 1994 08:49:37 GMT","Sun, 6 Nov 1994 08:49:37 GMT",
  "Sun, 06 Nov 1994 08:49:37 GMT ","Mon, 06 Nov 1994 08:49:37 GMT",
  "Sun, 31 Feb 1994 08:49:37 GMT","Sun, 06 Nov 1994 24:49:37 GMT",
  "Sun, 06 Nov 1994 08:60:37 GMT","Sun, 06 Nov 1994 08:49:60 GMT",
  "Sundax, 06-Nov-94 08:49:37 GMT","Sunday, 06-Nov-94 08:49:37 GMTx",
  "Sun Nov  6 08:49:37 1994x","Sun Nov 06 08:49:37 1994\n",
  "Sun Nov  x 08:49:37 1994","Sun, 06 Növ 1994 08:49:37 GMT",
  "Sun, 06 Nov 1994 08:49:37 G\u0000T",
  new Date(Date.UTC(1899,11,31)).toUTCString()
];
export const httpRetryCases=[
  ["0",httpNow,60000,1,0],["1",httpNow,60000,1,1000],
  ["00000042",httpNow,60000,1,42000],["99",httpNow,60000,1,60000],
  ["1",httpNow,1,1,1],["0",httpNow,0,1,0],["1",httpNow,0,1,0],
  ["2147483",httpNow,2147483647,1,2147483000],["2147484",httpNow,2147483647,1,2147483647],
  ["9".repeat(1000),httpNow,60000,1,60000],
  ["9".repeat(1000)+"x",httpNow,60000,2,0],
  ["1x",httpNow,0,2,0],["1.5",httpNow,60000,2,0],["0x10",httpNow,60000,2,0],
  ["+2",httpNow,60000,2,0],["",httpNow,60000,2,0],["2",httpNow,-1,3,0],
  ...httpDates(httpNow+5000).map(t=>[t,httpNow,60000,1,4211]),
  ...httpDates(httpNow-5000).map(t=>[t,httpNow,60000,1,0]),
  [httpDates(httpNow+100000)[0],httpNow,60000,1,60000],
  ["Sat, 31 Dec 2016 23:59:60 GMT",httpNow,60000,5,0]
];
export const httpYearBoundaryCases=[
  [httpDates(Date.UTC(2076,11,20,12,34,56))[1],httpNow,Date.UTC(2076,11,20,12,34,56)],
  [httpDates(Date.UTC(1976,11,20,12,34,57))[1],httpNow,Date.UTC(1976,11,20,12,34,57)],
  [httpDates(Date.UTC(1976,11,21))[1],httpNow,Date.UTC(1976,11,21)],
  [httpDates(Date.UTC(2077,0,1))[1],Date.UTC(2027,0,1),Date.UTC(2077,0,1)],
  [httpDates(Date.UTC(2099,0,1))[1],Date.UTC(2050,0,1),Date.UTC(2099,0,1)],
  [httpDates(Date.UTC(2000,0,1))[1],Date.UTC(2049,11,31),Date.UTC(2000,0,1)],
  [httpDates(Date.UTC(2100,0,1))[1],Date.UTC(2050,0,1),Date.UTC(2100,0,1)]
];
