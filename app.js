"use strict";
/* ЭАХС — Аюулгүй ажиллагаа, эрүүл ахуйн хяналтын систем
 * Өгөгдөл: Firebase RTDB "eahs/v2/<цуглуулга>/<id>" (бичлэг тус бүрээр update хийнэ),
 * офлайн үед localStorage дээр хадгалж, "pending" дараалалд үлдээгээд холбогдмогц илгээнэ.
 */
/* ---------- Алдаа барих (v13: «Алдаа мэдээлэх»-д хавсаргана) — хамгийн эхэнд, ачаалах үеийн алдааг ч барина ---------- */
const APP_VER = "v38 · 2026-11-27";
const BUG_ERRS = [];   // сүүлийн 10 JS алдаа (ring buffer)
const bugScrub = s => String(s==null?"":s)
  .replace(/\b(pass(?:word)?|pwd|pin|token|secret|api[_-]?key|key|auth|sig|signature|code|access_token|id_token)=([^&\s"'<>]+)/gi, "$1=[redacted]")
  .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[redacted]")
  .replace(/eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{4,}/g, "[jwt]")
  .replace(/Bearer\s+[\w.~+/=-]+/gi, "Bearer [redacted]")
  .replace(/data:[a-z]+\/[\w.+-]+;base64,[A-Za-z0-9+/=]{16,}/gi, "data:…");
function bugCapture(type, message, source, line, col, stack){
  try{
    const cut = (v,n)=>{ v = bugScrub(v); return v.length>n ? v.slice(0,n)+"…" : v; };
    let vw = ""; try{ vw = viewName(); }catch(_){}
    BUG_ERRS.push({type, message:cut(message,500), source:cut(source,300), line:+line||null, col:+col||null, stack:cut(stack,1500), ts:new Date().toISOString(), view:vw});
    if(BUG_ERRS.length>10) BUG_ERRS.splice(0, BUG_ERRS.length-10);
  }catch(_){}
}
window.addEventListener("error", e=>{
  const t = e.target;
  if(t && t!==window && t.tagName){ bugCapture("resource", "Ачаалж чадсангүй: <"+t.tagName.toLowerCase()+">", t.src||t.href||"", 0, 0, ""); return; }
  bugCapture("error", e.message || (e.error && e.error.message) || "Error", e.filename||"", e.lineno, e.colno, e.error && e.error.stack || "");
}, true);
window.addEventListener("unhandledrejection", e=>{
  const r = e.reason;
  bugCapture("rejection", r && (r.message || r.code) ? String(r.code ? r.code+": " : "")+(r.message||"") : String(r), "", 0, 0, r && r.stack || "");
});
/* Алба: зөвхөн 2. Хуучин өгөгдлийг ХӨНДӨХГҮЙ — зөвхөн харуулах/харьцуулахдаа хөрвүүлнэ:
   «Оффис» агуулсан → «Оффис», бусад бүх нэр (Оюут баар, Манлай баар, Эрчим баар…) → «Бар», хоосон → "" */
const ALBA = ["Оффис", "Бар"];
/* Хуучин нэрээр хадгалсан бол жижиг тайлбар: «Бар (Оюут баар)» */
const albaHint = a => (a && String(a).trim() !== albaN(a)) ? ` <small class="muted ahint">(${esc(String(a).trim())})</small>` : "";
const albaN = a => { const s = String(a==null?"":a).trim(); if(!s) return ""; return /оффис/i.test(s) ? "Оффис" : "Бар"; };
const U1 = [
  "Би хийх гэж буй ажлаа сайн мэднэ",
  "Надад энэ ажлыг хийх ур чадвар болон зөвшөөрөл бий",
  "Бүрэн бүтэн бөгөөд зориулалтын багаж надад бий",
  "Техник ажиллуулахын өмнөх үзлэгийг гүйцэтгэсэн",
  "Энэ ажилд зориулсан Стандарт Ажиллагааны Журам бий юу?",
  "Миний хийж буй ажил бусдад нөлөөлөх үү?"
];
const U2 = [
  "Би ажил хийх бүрэн чадвартай (сайн амарсан, согтууруулах ундаа, эм, мансууруулах бодисын нөлөөнд автаагүй)",
  "Хашлага, тэмдэглэгээг зөв байршуулж тавьсан",
  "Зам, шалны тавцан шаардлага хангахуйц байна",
  "Миний ажлын талбарт агааржуулалт хангалттай байна"
];
const U3 = [
  "Энергийн эх үүсвэрүүдийг салгаж",
  "1.5 мээс өндөрт ажиллах",
  "Өндөр химийн ажилд оролцох",
  "Хазгаарлагдмал орчинд нэвтрэх",
  "Өргөгдсөн ачааны доор болон тулгуур муутай талбарт ажиллах",
  "Хөдөлгөөнт техникийн дунд эсвэл ойролцоо ажиллах",
  "Биед эвгүй байрлалд эсвэл ихээр түлхэх, татах, өргөх",
  "Удаан хугацааны турш давтсан хөдөлгөөн хийх"
];
/* Ажилтны эрүүл мэнд, хувийн ариун цэврийн хяналт — үзүүлэлтүүд */
const HYG_TITLE = "Ажилтны эрүүл мэнд, хувийн ариун цэврийн хяналт";
const HYG_CRIT = [
  "ХӨ-ний шинж тэмдэг илрээгүй",
  "Гарт ил шархгүй",
  "Хумсаа авсан, будаггүй",
  "Гоёл чимэглэл зүүгээгүй",
  "Үсээ цэгцтэй зассан, боосон",
  "Ажлын хувцас өмссөн, цэвэр эсэх",
  "Амны хаалт зүүж, бээлий өмссөн"
];
const HYG_NOTES = [
  "Уртын ээлжийн эхний өдрөөс эхлэн 2 өдөрт 1 удаа бүртгэх",
  "Гарын ариун цэвэр сахих",
  "Шаардлага хангаагүй ажилтан ажиллахгүй.",
  "Шаардлага хангасан бол √, хангаагүй бол X тэмдэглэнэ."
];
const HYG_MIN_ROWS = 18;

const firebaseConfig = {
  apiKey:"AIzaSyCj0zqo31QoCw2ggpOl2Aewu8u95azL6jQ",
  authDomain:"borluulalt-f9d70.firebaseapp.com",
  databaseURL:"https://borluulalt-f9d70-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId:"borluulalt-f9d70"
};
/* Тест (Firebase emulator) — production-д window.EAHS_EMU байхгүй */
const EMU = (typeof window!=="undefined" && window.EAHS_EMU) || null;
const EMU_NO_SW = !!(typeof window!=="undefined" && window.EAHS_NO_SW);
const FB_CONFIG = EMU ? {...firebaseConfig, ...(EMU.config||{})} : firebaseConfig;
const ROOT = "eahs/v2";
const COLS = ["users","settings","uhaan","fatigue","hazards","infect","roster","hygcheck","notifs","svcheck","renew","advice","adviceIdx","adviceTo","adviceAck","wbfiles","labcerts","sleep","water","vehicles","best","bestseen","fatint"];
/* Нэвтрэлт: Firebase Auth (имэйл/нууц үг) — SAP → «<sap>@eahs.local» (нууц үг шинэчилбэл «<sap>+N@eahs.local») */
const AUTH_DOMAIN = "eahs.local";
const authSapOk = sap => /^[A-Za-z0-9_-]{2,40}$/.test(String(sap||""));
const authEmail = (sap, gen) => String(sap).toLowerCase() + (gen ? "+"+gen : "") + "@" + AUTH_DOMAIN;
const sapFromEmail = em => String(em||"").split("@")[0].split("+")[0];
/* Хуучин 4 оронтой PIN-г Firebase-ийн «≥6 тэмдэгт» шаардлагад нийцүүлэх (шинэ нууц үг ≥6 тул давхцахгүй) */
const fbPw = pw => String(pw).length>=6 ? String(pw) : "eahs#"+String(pw);
const LS = "eahs2_";

/* ---------- жижиг хэрэгслүүд ---------- */
const $ = sel => document.querySelector(sel);
const $$ = sel => [...document.querySelectorAll(sel)];
function esc(v){
  return String(v==null?"":v).replace(/[&<>"'`]/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;","`":"&#96;"}[c]));
}
function clone(v){ return v==null?v:JSON.parse(JSON.stringify(v)); }
function uid(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,7); }
/* SAP нэвтрэх түлхүүр: NFKC (бүтэн өргөнтэй тоо), хоосон зай хасна, жижиг үсэг */
function sapKey(s){ return keyOf(String(s==null?"":s).normalize("NFKC").replace(/\s+/g,"")).toLowerCase(); }
function keyOf(s){ return String(s==null?"":s).trim().replace(/[.#$\[\]\/]/g,"_"); }
function validKey(s){ return !!s && !/[.#$\[\]\/]/.test(s); }
const pad = n => String(n).padStart(2,"0");
function ymd(d){ return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()); }
function today(){ return ymd(new Date()); }            // орон нутгийн цаг (UTC биш)
function addDays(n, base){ const d = base? new Date(base+"T00:00:00") : new Date(); d.setDate(d.getDate()+n); return ymd(d); }
function daysBetween(a,b){ return Math.round((new Date(b+"T00:00:00")-new Date(a+"T00:00:00"))/86400000); }
function nowStr(){ return new Date().toLocaleString("mn-MN"); }
function arr(v){ return Array.isArray(v)? v.filter(x=>x!=null) : Object.values(v||{}); }
function lsGet(k,d){ try{ const v=JSON.parse(localStorage.getItem(k)); return v==null?d:v; }catch{ return d; } }
let _quotaWarned=false;
function lsSet(k,v){
  try{ localStorage.setItem(k, JSON.stringify(v)); return true; }
  catch(e){
    console.warn("localStorage", k, e);
    if(!_quotaWarned){ _quotaWarned=true; toast("Төхөөрөмжийн санах ой дүүрсэн — үүлэнд холбогдсон байхад хадгална"); }
    return false;
  }
}
function toast(msg, html){
  let t=document.getElementById("toast");
  if(!t){ t=document.createElement("div"); t.id="toast"; t.setAttribute("role","status"); document.body.appendChild(t); }
  if(html) t.innerHTML = String(msg).replace(/^(<svg[\s\S]*?<\/svg>)?([\s\S]*)$/, (m,svg,txt)=>(svg||"")+esc(txt)); else t.textContent=msg;
  t.className="toast show";
  clearTimeout(window._tt); window._tt=setTimeout(()=>t.className="toast",2600);
}
/* ---------- Дүрс тэмдэг (inline SVG, 24×24 stroke) ---------- */
const ICONS = {
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a7 7 0 0 1 16 0v1"/>',
  alert:'<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  clipboard:'<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
  shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 8v6M9 11h6"/>',
  moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  battery:'<rect x="2" y="7" width="16" height="10" rx="2"/><path d="M22 11v2M6 11v2"/>',
  file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  virus:'<circle cx="12" cy="12" r="4.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  drop:'<path d="M12 2.7s6 6.3 6 11.3a6 6 0 0 1-12 0c0-5 6-11.3 6-11.3z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>',
  printer:'<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
  camera:'<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
  logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  chev:'<path d="m9 18 6-6-6-6"/>',
  back:'<path d="m15 18-6-6 6-6"/>',
  grid:'<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  calendar:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  book:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  sheet:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>',
  sliders:'<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  lock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  send:'<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  check:'<path d="M20 6 9 17l-5-5"/>',
  checks:'<path d="m3 7 2 2 4-4M3 17l2 2 4-4M13 6h8M13 12h8M13 18h8"/>',
  inbox:'<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
  download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash:'<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  key:'<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M17 6l3 3M14.5 8.5l2 2"/>',
  map:'<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
  bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  chart:'<path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="6" rx="1"/><rect x="12" y="8" width="3" height="10" rx="1"/><rect x="17" y="4" width="3" height="14" rx="1"/>',
  qr:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>',
  filter:'<path d="M22 3H2l8 9.5V19l4 2v-8.5z"/>',
  history:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>',
  userCheck:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m16 11 2 2 4-4"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  chat:'<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 10.5h7M8.5 13.5h4.5"/>',
  clip:'<path d="m21 11.5-8.6 8.6a5 5 0 0 1-7.1-7.1l8.6-8.6a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9"/>',
  bug:'<path d="m8 2 1.9 1.9M16 2l-1.9 1.9"/><path d="M9 7.1V6a3 3 0 0 1 6 0v1.1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6z"/><path d="M12 20v-9M6 13H2M22 13h-4M6.5 9 3 7M17.5 9 21 7M6.5 17 3 19M17.5 17 21 19"/>',
  upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/>',
  eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  flask:'<path d="M9 3h6M10 3v6.5L4.5 19a2 2 0 0 0 1.7 3h12a2 2 0 0 0 1.7-3L14 9.5V3"/><path d="M8.5 14h7"/>',
  truck:'<path d="M1 7h13v10H1z"/><path d="M14 10h4l3 3v4h-7V10z"/><circle cx="5.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  star:'<path d="M12 2.5 14.9 9l7.1.6-5.4 4.6 1.6 7-6.2-3.6L6 21.2l1.6-7L2 9.6 9.1 9z"/>'
};
const ic = (n, cls="") => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[n]||""}</svg>`;
const initials = name => String(name||"?").replace(/^[^\s.]+\.\s*/,"").trim().slice(0,1).toUpperCase() || "?";
/* Хоосон төлөв */
const emptyState = (title, sub="", icon="inbox") => `<div class="empty"><span class="eico">${ic(icon,"lg")}</span><b>${esc(title)}</b>${sub?`<span>${esc(sub)}</span>`:""}</div>`;
/* Апп-ын толгой: лого + гарчиг (+ буцах товч) */
const appbar = (title, sub="", back=false) => `<header class="fhead">${back?`<button class="hback" type="button" data-hback aria-label="Буцах">${ic("back")}</button>`:""}<img class="hlogo" src="/logo.png" alt="Ерөө говь ХХК"/><div class="ht"><h2>${title}</h2>${sub?`<span>${sub}</span>`:""}</div></header>`;
/* Самбарын хуудасны гарчиг */
const phead = (title, sub="", right="") => `<div class="phead"><div><h2 class="ptitle">${title}</h2>${sub?`<p class="muted">${sub}</p>`:""}</div>${right}</div>`;

async function hashPin(sap, pin){
  const data = new TextEncoder().encode("eahs|"+String(sap).trim()+"|"+String(pin).trim());
  const buf = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");
}

/* ---------- өгөгдлийн сан (локал + үүл) ---------- */
const DB = {};
COLS.forEach(c=> DB[c] = lsGet(LS+c, {}) || {});
let PHOTOS = lsGet(LS+"photos", {}) || {};
let FILES = lsGet(LS+"wbdata", {}) || {};   // цагаан дэвтрийн файлын агуулга (base64) — жагсаалтаас тусдаа, хэрэгтэй үед татна
let LABFILES = lsGet(LS+"labdata", {}) || {}; // бүтээгдэхүүний шинжилгээний бичгийн файл
let ADVIMG = lsGet(LS+"advimg", {}) || {};    // зөвлөмжийн зураг: {"<adviceId>/<imgId>": dataURL} — хэрэгтэй үед татна
let PENDING = lsGet(LS+"pending", []) || [];
let REJECTED = lsGet(LS+"rejected", []) || [];
let _fb = null, _auth = null, CLOUD_AUTH = false, _cloudState = "off", _flushing = false;
/* Одоо Firebase-д нэвтэрсэн хэрэглэгч (нэргүй бол sap=null) */
const AUTH = {uid:null, sap:null, role:null};

function setPath(obj, path, v){
  const ks = path.split("/"); let o = obj;
  for(let i=0;i<ks.length-1;i++){
    if(o[ks[i]]==null || typeof o[ks[i]]!=="object") o[ks[i]] = {};
    o = o[ks[i]];
  }
  const last = ks[ks.length-1];
  if(v==null) delete o[last]; else o[last] = clone(v);
}
function applyLocal(p, v){
  const [col, ...rest] = p.split("/");
  if(col==="photos"){
    if(rest.length) { if(v==null) delete PHOTOS[rest[0]]; else PHOTOS[rest[0]] = clone(v); }
    return;
  }
  if(col==="wbdata"){
    if(rest.length) { if(v==null) delete FILES[rest[0]]; else FILES[rest[0]] = v; }
    return;
  }
  if(col==="labdata"){
    if(rest.length) { if(v==null) delete LABFILES[rest[0]]; else LABFILES[rest[0]] = v; }
    return;
  }
  if(col==="advimg"){   // advimg/{adviceId}[/{imgId}]
    if(rest.length===1 && v==null){ Object.keys(ADVIMG).forEach(k=>{ if(k.startsWith(rest[0]+"/")) delete ADVIMG[k]; }); }
    else if(rest.length>=2){ const k = rest[0]+"/"+rest[1]; if(v==null) delete ADVIMG[k]; else ADVIMG[k] = v; }
    return;
  }
  if(!DB[col]) DB[col] = {};
  if(!rest.length) DB[col] = clone(v)||{};
  else setPath(DB[col], rest.join("/"), v);
}
function persist(cols){
  cols.forEach(c=>{ if(c==="photos") lsSet(LS+"photos", PHOTOS); else if(c==="wbdata"){ if(!_fb) lsSet(LS+"wbdata", FILES); } else if(c==="labdata"){ if(!_fb) lsSet(LS+"labdata", LABFILES); } else if(c==="advimg"){ if(!_fb) lsSet(LS+"advimg", ADVIMG); } else if(DB[c]) lsSet(LS+c, DB[c]); });
}
function persistPending(){
  if(!lsSet(LS+"pending", PENDING)){
    // зураггүйгээр ч гэсэн хадгалж үзнэ
    lsSet(LS+"pending", PENDING.filter(e=>!e.p.startsWith("photos/") && !e.p.startsWith("wbdata/") && !e.p.startsWith("labdata/") && !e.p.startsWith("advimg/")));
  }
}
/* updates: { "users/123": {...}, "hygcheck/id/rows/r1": {...}, "roster/x": null } */
function write(updates){
  const touched = new Set();
  Object.entries(updates).forEach(([p,v])=>{
    v = v===undefined? null : v;
    applyLocal(p, v); touched.add(p.split("/")[0]);
    PENDING.push({p, v: clone(v), who: session ? session.sap : "anon"});
  });
  persist([...touched]);
  persistPending();
  flush();
  scheduleRender();
}
/* Firebase multi-path update нь эцэг/хүү зам зэрэг байхыг зөвшөөрдөггүй тул нэгтгэнэ */
function coalesce(batch){
  const upd = {};
  for(const {p, v} of batch){
    Object.keys(upd).forEach(k=>{ if(k.startsWith(p+"/")) delete upd[k]; });
    const anc = Object.keys(upd).find(k=>p.startsWith(k+"/"));
    if(anc){
      let base = upd[anc];
      base = (base==null || typeof base!=="object") ? {} : clone(base);
      setPath(base, p.slice(anc.length+1), v);
      upd[anc] = base;
    } else upd[p] = v==null? null : v;
  }
  return upd;
}
/* Бичлэг бүр хэн бичсэнийг (who) хадгална — тухайн хэрэглэгч нэвтэрсэн үед л илгээнэ.
   "anon" (нэвтрээгүй үеийн аюулын мэдээлэл) болон хуучин (who-гүй) бичлэгийг ямар ч эрхээр илгээж үзнэ. */
const flushable = e => !CLOUD_AUTH || !e.who || e.who==="anon" || (AUTH.sap && e.who===AUTH.sap);
const isDenied = e => /permission/i.test(String((e && (e.code||e.message))||""));
function dropEntries(done){ const d=new Set(done); PENDING = PENDING.filter(e=>!d.has(e)); persistPending(); }
async function flush(){
  if(!_fb || _flushing || !PENDING.length) return;
  if(!PENDING.some(flushable)) return;
  _flushing = true;
  try{
    if(CLOUD_AUTH && !_auth.currentUser){
      // нэвтрээгүй: зөвхөн нэргүй бичлэг (аюулын мэдээлэл + зураг + мэдэгдэл) илгээх эрхтэй
      try{ await _auth.signInAnonymously(); }catch(e){ console.warn("anon auth", e && e.code); setCloud("err"); return; }
    }
    const batch = PENDING.filter(flushable);
    if(!batch.length) return;
    if(batch.some(e=>e.v!=null && /^notifs\/[^/]+$/.test(e.p))) setTimeout(pushPing, 800);   // v25: шинэ мэдэгдэл → хаалттай утсанд push
    setCloud("wait","Хадгалж байна…");
    try{
      await _fb.ref(ROOT).update(coalesce(batch));
      dropEntries(batch);
      setCloud("ok","Үүлэнд хадгаллаа");
    }catch(e){
      if(!isDenied(e)){ console.warn("fb update", e); setCloud("err","Үүлэнд хадгалж чадсангүй — энэ төхөөрөмжид үлдсэн"); return; }
      // Эрхгүй бичлэгийг ялгаж, бусдыг нь илгээнэ
      const done = []; let rej = 0;
      for(const en of batch){
        try{ await _fb.ref(ROOT).update(coalesce([en])); done.push(en); }
        catch(x){ if(isDenied(x)){ REJECTED.push({...en, at:Date.now()}); done.push(en); rej++; } else { console.warn("fb update", x); break; } }
      }
      dropEntries(done); lsSet(LS+"rejected", REJECTED.slice(-200));
      if(rej){ console.warn("rejected writes", rej); toast(rej+" өөрчлөлт эрхгүй тул үүлэнд хадгалагдсангүй"); }
      setCloud(PENDING.some(flushable)?"err":"ok");
    }
  } finally {
    _flushing = false;
    if(PENDING.some(flushable) && _cloudState!=="err") setTimeout(flush, 400);
  }
}
function overlayPending(col){
  PENDING.forEach(e=>{ if(e.p===col || e.p.startsWith(col+"/")) applyLocal(e.p, e.v); });
}
/* Хуучин (v1) бүтэц: eahs/<eahs_users|...> массив → v2 бичлэгүүд */
async function legacyToV2(old){
  const upd = {};
  for(const u of arr(old.eahs_users)){
    if(!u || !u.sap) continue;
    const k = keyOf(u.sap); const rec = {...u, sap:String(u.sap)};
    if(rec.pin!=null && rec.pin!==""){ rec.pinHash = await hashPin(rec.sap, rec.pin); }
    delete rec.pin;
    upd["users/"+k] = rec;
  }
  if(old.eahs_settings && typeof old.eahs_settings==="object") upd["settings/main"] = old.eahs_settings;
  ["uhaan","fatigue","infect"].forEach(c=>{
    arr(old["eahs_"+c]).forEach((x,i)=>{ if(!x) return; const id = keyOf(x.id || (c+"_"+i)); upd[c+"/"+id] = {...x, id}; });
  });
  arr(old.eahs_hazards).forEach((x,i)=>{
    if(!x) return; const id = keyOf(x.id || ("hz_"+i));
    const photos = arr(x.photos); const rec = {...x, id, photoCount: photos.length}; delete rec.photos;
    upd["hazards/"+id] = rec;
    if(photos.length) upd["photos/"+id] = photos;
  });
  arr(old.eahs_roster).forEach(x=>{
    if(!x || !x.sap) return; const id = keyOf(x.id || (x.sap+"_"+(x.arrive||"")));
    upd["roster/"+id] = {...x, id};
  });
  return upd;
}
function hasLegacyLocal(){ return localStorage.getItem("eahs_users")!=null; }
async function migrateLegacyLocal(){
  if(Object.keys(DB.users).length || !hasLegacyLocal()) return;
  const old = {};
  ["users","settings","uhaan","fatigue","hazards","infect","roster"].forEach(c=> old["eahs_"+c] = lsGet("eahs_"+c, null));
  const upd = await legacyToV2(old);
  Object.entries(upd).forEach(([p,v])=>applyLocal(p,v));   // зөвхөн локал (үүл ирэхэд үүл давамгайлна)
  persist([...COLS, "photos"]);
}
async function migrateLegacyCloud(){
  if(!_fb) return false;
  const meta = (await _fb.ref(ROOT+"/_meta").once("value")).val();
  if(meta && meta.migratedAt) return false;
  const old = {};
  for(const k of ["eahs_users","eahs_settings","eahs_uhaan","eahs_fatigue","eahs_hazards","eahs_infect","eahs_roster"]){
    old[k] = (await _fb.ref("eahs/"+k).once("value")).val();
  }
  const upd = await legacyToV2(old);
  upd["_meta"] = {migratedAt: Date.now(), from: "eahs/eahs_* (v1 массив, устгаагүй)"};
  await _fb.ref(ROOT).update(upd);
  return true;
}
async function seedIfEmpty(localOnly){
  if(Object.keys(DB.users).length) return;
  const admin = {sap:"admin", name:"Аюулгүй ажиллагаа, эрүүл ахуйч", role:"hygiene", alba:"Оффис", gender:"Эм", job:"Аюулгүй ажиллагаа, эрүүл ахуйч",
                 pinHash: await hashPin("admin","1234"), mustChange:true};
  const set = {fatigueDays:7, blockExpired:false};
  if(localOnly){ applyLocal("users/admin", admin); applyLocal("settings/main", set); persist(["users","settings"]); }
  else write({"users/admin": admin, "settings/main": set});
}
async function migratePins(){
  if(CLOUD_AUTH && AUTH.role!=="hygiene") return;
  const upd = {};
  for(const [k,u] of Object.entries(DB.users)){
    if(u && u.pin!=null){ upd["users/"+k+"/pinHash"] = await hashPin(u.sap||k, u.pin); upd["users/"+k+"/pin"] = null; }
  }
  if(Object.keys(upd).length) write(upd);
}

function setCloud(state, msg){
  _cloudState = state;
  let el = document.getElementById("cloudbar");
  if(!el){ el=document.createElement("div"); el.id="cloudbar"; el.setAttribute("role","status"); document.body.appendChild(el); }
  el.className = "cloudbar "+state;
  el.title = msg || "";
  el.textContent = msg || ({ok:"Үүлэнд холбогдсон", wait:"Холбож байна…", err:"Зөвхөн энэ төхөөрөмжид", off:"Холбогдоогүй"}[state]||"");
  clearTimeout(window._cbT);
  if(state!=="wait") window._cbT = setTimeout(()=>el.classList.add("mini"), state==="ok"?2500:6000);
}

/* ---------- Үүлний синк (үүрэг тус бүрийн уншиж болох замуудаар) ---------- */
let SUBS = [];
const SYNCED = new Set();   // үүлнээс анх ачаалагдсан цуглуулгууд
function stopSync(){ SUBS.forEach(f=>{ try{ f(); }catch(e){} }); SUBS = []; SYNCED.clear(); Object.values(ADV_SUBS).forEach(f=>{ try{ f(); }catch(e){} }); ADV_SUBS = {}; }
const OWN_COLS = ["uhaan","fatigue","infect","sleep","water"];
function syncPlan(role){
  if(role==="hygiene") return [...COLS, "bugreports"];
  if(role==="manager") return COLS;
  if(role==="supervisor") return ["users","settings","uhaan","fatigue","hazards","roster","hygcheck","notifs","svcheck","renew","wbfiles","labcerts","water","best","fatint"];
  return ["users","settings","roster","hygcheck",...OWN_COLS,"adviceIdx","adviceTo","adviceAck","best","bestseen"];
}
function startSync(role, sap){
  stopSync();
  if(!_fb) return Promise.resolve();
  const k = keyOf(sap);
  let ready; const usersReady = new Promise(r=>ready=r);
  syncPlan(role).forEach(c=>{
    let q = _fb.ref(ROOT+"/"+c), map = v=>v||{};
    if(role==="worker" && c==="users"){ q = _fb.ref(ROOT+"/users/"+k); map = v=> v? {[k]:v} : {}; }
    else if(role==="worker" && OWN_COLS.includes(c)) q = q.orderByChild("sap").equalTo(k);
    else if(role!=="hygiene" && role!=="manager" && c==="water") q = q.orderByChild("sap").equalTo(k);
    else if(role==="worker" && (c==="adviceTo" || c==="adviceAck" || c==="bestseen")){ q = _fb.ref(ROOT+"/"+c+"/"+k); map = v=> ({[k]: v||{}}); }
    const cb = snap=>{ SYNCED.add(c); DB[c] = map(snap.val()); overlayPending(c); persist([c]); if(c==="notifs") onNotifs(); if(c==="users") ready();
      if(role==="worker" && (c==="adviceIdx" || c==="adviceTo" || c==="users")) syncWorkerAdvice(k);
      scheduleRender(); };
    q.on("value", cb, e=>{ console.warn("sync "+c, e && (e.code||e.message)); if(c==="users") ready(); });
    SUBS.push(()=>q.off("value", cb));
  });
  return usersReady;
}
/* Ажилтан: зөвлөмжийн жагсаалтыг бүхэлд нь уншиж чадахгүй (дүрэм) — индекс + өөрийн хайрцгаас өөрт хамаарахыг
   тодорхойлж, зөвлөмж бүрийг тусад нь сонсоно. */
let ADV_SUBS = {};
function syncWorkerAdvice(k){
  const u = DB.users[k]; if(!u || !_fb) return;
  const mine = (DB.adviceTo||{})[k] || {};
  const want = new Set(Object.entries(DB.adviceIdx||{}).filter(([id,x])=> x && (x.t==="all" || (x.t==="alba" && x.a===albaN(u.alba)) || mine[id])).map(([id])=>id));
  Object.keys(ADV_SUBS).forEach(id=>{ if(!want.has(id)){ ADV_SUBS[id](); delete ADV_SUBS[id]; if(DB.advice) delete DB.advice[id]; } });
  want.forEach(id=>{
    if(ADV_SUBS[id]) return;
    const r = _fb.ref(ROOT+"/advice/"+id);
    const cb = snap=>{ const v = snap.val(); if(!DB.advice) DB.advice = {}; if(v) DB.advice[id] = v; else delete DB.advice[id]; persist(["advice"]); scheduleRender(); };
    r.on("value", cb, e=>console.warn("advice "+id, e && (e.code||e.message)));
    ADV_SUBS[id] = ()=>r.off("value", cb);
  });
}
/* Өөр хэрэглэгч нэвтэрвэл өмнөх хэрэглэгчийн кэшийг цэвэрлэнэ (хүлээгдэж буй бичлэг үлдэнэ) */
function claimCache(sap){
  const owner = lsGet(LS+"owner", null);
  if(owner && owner!==sap){ COLS.forEach(c=>{ DB[c] = {}; }); PHOTOS = {}; FILES = {}; LABFILES = {}; ADVIMG = {}; persist([...COLS, "photos"]); lsSet(LS+"wbdata", {}); lsSet(LS+"labdata", {}); lsSet(LS+"advimg", {}); }
  lsSet(LS+"owner", sap);
}
let _loggingIn = false;
async function afterLogin(sap, role, uid){
  AUTH.uid = uid; AUTH.sap = sap; AUTH.role = role;
  claimCache(sap);
  setSession({sap, role});
  const ready = startSync(role, sap);
  flush();
  await Promise.race([ready, new Promise(r=>setTimeout(r, 5000))]);
  if(role==="hygiene") migratePins().catch(e=>console.warn("pins", e && e.code));
  _wLoginShown = false; setTimeout(waterTick, 2500);
  setTimeout(()=>pushSync(false), 1500);
}
async function onAuth(user){
  if(_loggingIn) return;
  if(user && !user.isAnonymous){
    if(AUTH.uid===user.uid) return;
    const em = sapFromEmail(user.email);              // email нь жижиг үсэгтэй
    const sap = session ? sapKey(session.sap) : "";
    if(session && sap.toLowerCase()===em){
      await afterLogin(sap, session.role, user.uid);   // офлайнд ч ажиллана (кэшилсэн үүрэг)
      try{
        const r = (await _fb.ref(ROOT+"/roles/"+user.uid).once("value")).val();
        if(!r || sapKey(r.sap)!==sap){ toast("Эрх олдсонгүй — дахин нэвтэрнэ үү"); landing(); return; }
        if(r.role!==session.role){ await afterLogin(sap, r.role, user.uid); homeFor(me()); }
      }catch(e){ console.warn("roles", e && e.code); }
    } else { await _auth.signOut(); }
  } else {
    if(AUTH.uid) stopSync();
    AUTH.uid = AUTH.sap = AUTH.role = null;
    if(session && CLOUD_AUTH && !session.local){ setSession(null); landing(); }
  }
}
async function initCloud(){
  await migrateLegacyLocal();
  setCloud("wait","Холбож байна…");
  if(typeof firebase==="undefined"){ await seedIfEmpty(true); await migratePins(); setCloud("err"); return; }
  try{
    if(!firebase.apps.length) firebase.initializeApp(FB_CONFIG);
    _fb = firebase.database();
    if(EMU) _fb.useEmulator(EMU.dbHost, EMU.dbPort);
    if(firebase.auth){
      _auth = firebase.auth(); CLOUD_AUTH = true;
      if(EMU) _auth.useEmulator(EMU.authUrl);
      await new Promise(res=>{ const off = _auth.onAuthStateChanged(()=>{ off(); res(); }); });
      if(!_auth.currentUser){ try{ await _auth.signInAnonymously(); }catch(e){ console.warn("anon auth", e && e.code); } }
    }
    // v1 → v2 (хуучин өгөгдөл) — шинэ дүрэмд уншиж чадахгүй бол алгасна
    try{ await migrateLegacyCloud(); }catch(e){ if(!isDenied(e)) console.warn("legacy migration skipped", e && (e.code||e.message)); }  // хатуу дүрэмд нэргүй уншиж чадахгүй — хэвийн
    ["users","settings","uhaan","fatigue","hazards","infect","roster"].forEach(c=>localStorage.removeItem("eahs_"+c));
    if(_auth){ await new Promise(res=>{ let first=true; _auth.onAuthStateChanged(async u=>{ try{ await onAuth(u); }catch(e){ console.warn("auth state", e); } if(first){ first=false; res(); } }); }); }
    else { COLS.forEach(c=>{ _fb.ref(ROOT+"/"+c).on("value", sn=>{ DB[c]=sn.val()||{}; overlayPending(c); persist([c]); scheduleRender(); }); }); }
    _fb.ref(".info/connected").on("value", sn=>{
      if(sn.val()===true){ setCloud("ok"); flush(); }
      else if(_cloudState==="ok") setCloud("wait","Холболт тасарсан — дахин холбогдож байна…");
    });
    setCloud("ok");
    flush();
    setInterval(()=>{ if(PENDING.length) flush(); }, 30000);
  }catch(e){
    console.warn("cloud", e);
    await seedIfEmpty(true); await migratePins();
    setCloud("err");
  }
}

/* ---------- Нэвтрэх (үүл) ---------- */
const BAD_LOGIN = "SAP эсвэл нууц үг буруу байна";
const isNetErr = e => /network|unavailable|offline/i.test(String(e && (e.code||e.message)));
async function readOrNull(path){ try{ return {ok:true, v:(await _fb.ref(path).once("value")).val()}; }catch(e){ return {ok:false, v:null}; } }
async function rememberOffline(sap, role, pw){
  const lv = lsGet(LS+"lv", {}) || {}; lv[sap] = {role, h: await hashPin("lv:"+sap, pw)}; lsSet(LS+"lv", lv);
}
async function cloudLogin(role, sapIn, pw){
  const k = sapKey(sapIn);
  if(!authSapOk(k)) return {err:"Энэ SAP-аар нэвтрэх боломжгүй (зөвхөн латин үсэг, тоо). Аюулгүй ажиллагаа, эрүүл ахуйчид хандана уу"};
  _loggingIn = true;
  try{
    const ag = await readOrNull(ROOT+"/authgen/"+k);
    if(!ag.ok) return {err:"Сервертэй холбогдож чадсангүй. Интернэтээ шалгаад дахин оролдоно уу"};
    const gen = ag.v;
    const email = authEmail(k, gen);
    let migrated = false;
    try{ await _auth.signInWithEmailAndPassword(email, fbPw(pw)); }
    catch(e){
      if(isNetErr(e)) throw e;
      if(e.code==="auth/too-many-requests") return {err:"Олон удаа буруу оролдлоо. Түр хүлээгээд дахин оролдоно уу"};
      if(e.code==="auth/operation-not-allowed") return {err:"Firebase-д Email/Password нэвтрэлт идэвхжээгүй байна"};
      const m = await migrateAccount(role, k, String(sapIn).trim(), pw, email);
      if(m.err) return m;
      migrated = true;
    }
    const uid = _auth.currentUser.uid;
    let rr = await readOrNull(ROOT+"/roles/"+uid);
    for(let i=0;i<3 && (!rr.ok || !rr.v);i++){ await new Promise(r=>setTimeout(r,400*(i+1))); rr = await readOrNull(ROOT+"/roles/"+uid); }   // шинэ токен RTDB-д хүрэх хүртэл
    if(!rr.ok){ await _auth.signOut(); return {err:"Эрхийн мэдээлэл уншиж чадсангүй (сүлжээ). Дахин оролдоно уу"}; }
    const r = rr.v;
    if(!r || sapKey(r.sap)!==k){ console.warn("roles mismatch", uid, r && r.sap, k); await _auth.signOut(); return {err:"Эрх олдсонгүй — аюулгүй ажиллагаа, эрүүл ахуйчид хандана уу"}; }
    if(r.role!==role){ await _auth.signOut(); return {err:`Энэ SAP «${roleName(r.role)}» эрхтэй. Тухайн цэсээр нэвтэрнэ үү`}; }
    await rememberOffline(k, r.role, pw);
    await afterLogin(k, r.role, uid);
    return {sap:k, role:r.role, migrated};
  } finally { _loggingIn = false; }
}
/* Хуучин (PIN-ийн hash-тай) хэрэглэгчийг анх нэвтрэхэд нь Firebase Auth руу шилжүүлнэ.
   Дүрэм: roles/{uid}.proof === users/{sap}/pinHash байж л үүрэг авна (PIN мэдэхгүй бол болохгүй). */
async function migrateAccount(role, k, sapRaw, pw, email){
  let cred;
  try{ cred = await _auth.createUserWithEmailAndPassword(email, fbPw(pw)); }
  catch(e){
    if(e.code==="auth/email-already-in-use") return {err:BAD_LOGIN};
    if(e.code==="auth/operation-not-allowed") return {err:"Firebase-д Email/Password нэвтрэлт идэвхжээгүй байна"};
    throw e;
  }
  try{
    const u = await readOrNull(ROOT+"/users/"+k);       // шилжилтийн дүрэмд уншиж болно → урьдчилж шалгана
    const cands = [...new Set([u.v && u.v.sap, sapRaw, String(sapRaw).trim(), k].filter(x=>x!=null).map(String))];
    let proof = await hashPin(cands[0], pw);
    if(u.ok && u.v) for(const c of cands){ const h = await hashPin(c, pw); if(h===u.v.pinHash){ proof = h; break; } }
    if(u.ok && (!u.v || u.v.pinHash!==proof || u.v.role!==role)) throw new Error("bad pin");
    await _fb.ref(ROOT).update({["roles/"+cred.user.uid]: {sap:k, role, proof, at:Date.now()}});
    await _fb.ref(ROOT).update({["users/"+k+"/uid"]: cred.user.uid, ["users/"+k+"/pinHash"]: null, ...(String(pw).length<6?{["users/"+k+"/mustChange"]: true}:{})});
    return {};
  }catch(e){
    try{ await cred.user.delete(); }catch(x){ console.warn("cleanup", x && x.code); }
    return {err:BAD_LOGIN};
  }
}
/* Аюулгүй ажиллагаа, эрүүл ахуйч шинэ хэрэглэгчийн Auth бүртгэл үүсгэнэ — 2 дахь Firebase app ашиглана (өөрөө нэвтэрсэн хэвээр) */
async function createAuthAccount(k, pw){
  let app2 = firebase.apps.find(a=>a.name==="eahs-admin");
  if(!app2){ app2 = firebase.initializeApp(FB_CONFIG, "eahs-admin"); if(EMU) app2.auth().useEmulator(EMU.authUrl); }
  const a2 = app2.auth();
  try{ await a2.setPersistence(firebase.auth.Auth.Persistence.NONE); }catch(e){}
  let gen = (await readOrNull(ROOT+"/authgen/"+k)).v || null;
  for(let i=0;i<6;i++){
    try{
      const c = await a2.createUserWithEmailAndPassword(authEmail(k, gen), pw);
      const uid = c.user.uid; await a2.signOut();
      return {uid, gen};
    }catch(e){
      if(e.code!=="auth/email-already-in-use") throw e;
      gen = String((+gen||0)+1);           // хуучин бүртгэл байгаа (нууц үг шинэчлэх) → дараагийн хувилбар
    }
  }
  throw new Error("Auth бүртгэл үүсгэж чадсангүй");
}
async function getPhotos(id){
  if(PHOTOS[id]) return arr(PHOTOS[id]);
  if(!_fb) return [];
  try{
    const v = (await _fb.ref(ROOT+"/photos/"+id).once("value")).val();
    if(v){ PHOTOS[id] = arr(v); lsSet(LS+"photos", PHOTOS); }
    return arr(v);
  }catch(e){ console.warn(e); return []; }
}

/* ---------- харагдац / дахин зурах ---------- */
let VIEW = {fn:null, live:false};
function view(fn, live){ VIEW = {fn, live:!!live}; }
/* Одоогийн дэлгэцийн нэр (функцийн нэр; нэр/өгөгдөл агуулахгүй) */
function viewName(){ const f = VIEW.fn; if(!f) return ""; return f.name || (String(f).match(/([A-Za-z_$][\w$]*)\(/)||[])[1] || "?"; }
let _rt=null;
function scheduleRender(){
  clearTimeout(_rt);
  _rt = setTimeout(()=>{
    if(!VIEW.live || !VIEW.fn) return;
    const a = document.activeElement;
    if(a && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return;   // бичиж байхад бүү дахин зур
    const y = window.scrollY; VIEW.fn(); window.scrollTo(0,y);
  }, 120);
}
function mount(html){
  const app = $("#app"); window.onresize = null;
  app.onclick = null; app.onchange = null; app.onsubmit = null; app.oninput = null;
  app.innerHTML = html;
  placeBugBtn();
  return app;
}

/* ---------- жагсаалт туслахууд ---------- */
const list = col => Object.values(DB[col]||{}).filter(Boolean);
const byNew = (a,b)=> String(b.date||"").localeCompare(String(a.date||"")) || String(b.id||"").localeCompare(String(a.id||""));
const users = ()=> list("users");
const workers = ()=> users().filter(u=>u.role==="worker");
const settings = ()=> ({fatigueDays:7, blockExpired:false, ...(DB.settings.main||{})});
function roleName(r){ return {worker:"Ажилтан", supervisor:"Ахлах", hygiene:"Аюулгүй ажиллагаа, эрүүл ахуйч", manager:"Менежер"}[r]||""; }

/* Сесс: зөвхөн SAP + үүрэг (нууц үг хадгалахгүй) */
let session = null;
(function loadSession(){
  const s = lsGet("eahs_session", null);
  if(s && s.sap && s.role) session = {sap:String(s.sap), role:s.role, ...(s.local?{local:true}:{})};
  lsSet("eahs_session", session);   // хуучин (pin агуулсан) сессийг цэвэрлэнэ
})();
function me(){ return session ? DB.users[keyOf(session.sap)] || null : null; }
function setSession(u){ session = u? {sap:u.sap, role:u.role, ...(u.local?{local:true}:{})} : null; lsSet("eahs_session", session); }

/* ======================= НҮҮР / НЭВТРЭХ ======================= */
function signOutCloud(){
  if(CLOUD_AUTH && _auth && _auth.currentUser && !_auth.currentUser.isAnonymous){
    const pr = pushForget();                    // v22: энэ төхөөрөмжийн push захиалгыг устгана (дараагийн хэрэглэгчид бусдын сануулга ирэхгүй)
    stopSync(); AUTH.uid = AUTH.sap = AUTH.role = null;
    pr.finally(()=>_auth.signOut().catch(e=>console.warn("signout", e && e.code)));
  }
}
/* v23: Андроид апп (TWA) татах — зөвхөн Андроид хөтөч дээр, апп дотроо биш */
const APK_URL = "/eahs.apk";
function inAndroidApp(){
  try{
    if((document.referrer||"").startsWith("android-app://")) sessionStorage.setItem("eahs_twa","1");
    if(sessionStorage.getItem("eahs_twa")==="1") return true;
  }catch(_){}
  return !!((window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone);
}
function apkOffer(){
  if(!/Android/i.test(navigator.userAgent||"") || inAndroidApp()) return "";
  return `<div class="apk-offer" id="apkOffer">
      <a class="btn apk-btn" href="${APK_URL}" download="EAHS.apk" type="application/vnd.android.package-archive">${ic("download")} Андроид апп татах</a>
      <small>Татсны дараа файлыг нээж «Суулгах» дарна. Шаардвал «Энэ эх сурвалжаас суулгахыг зөвшөөрөх»-ийг асаана.</small>
    </div>`;
}
function landing(){
  closeModal("advlb"); closeModal("advmodal"); closeModal("bestmodal"); closeModal("wbbox"); closeModal("labbox"); closeModal("bugmodal"); ADV_DISMISSED = false; BEST_POP_DISMISSED = false; UF = {mode:"day", day:"", from:"", to:"", kind:"", alba:""}; ADV_DRAFT = {key:null, add:[], del:{}}; BUG_DRAFT = {text:"", img:null};
  setSession(null); signOutCloud(); view(landing, false);
  const app = mount(`
    <div class="land">
      <div>
        <div class="land-in">
          <div class="brand">
            <img class="logo" src="/logo.png" alt="Ерөө говь ХХК" width="148" height="117"/>
            <span class="kicker">${ic("shield","sm")} Ерөө говь ХХК</span>
            <h1><span>Аюулгүй ажиллагаа,<br>эрүүл ахуйн хяналт</span></h1>
            <p>Ажилтны эрүүл мэнд, ариун цэвэр, ядаргаа, аюулын мэдээллийг нэг дор — утас, компьютер дээр.</p>
            <div class="sites" aria-label="Талбарууд">${ALBA.map(a=>`<span>${esc(a)}</span>`).join("")}</div>
          </div>
          <nav class="menu" aria-label="Нэвтрэх сонголт">
            <div class="menu-h">Нэвтрэх</div>
            <button class="menu-btn" data-g="worker"><span class="mi">${ic("user")}</span><span><b>Ажилтан</b><small>УХААН, ядаргаа, халдварын асуумж</small></span>${ic("chev","chev")}</button>
            <button class="menu-btn" data-g="supervisor"><span class="mi">${ic("clipboard")}</span><span><b>Ахлах</b><small>УХААН батлах, ариун цэврийн хяналт</small></span>${ic("chev","chev")}</button>
            <button class="menu-btn" data-g="hygiene"><span class="mi">${ic("shield")}</span><span><b>Аюулгүй ажиллагаа, эрүүл ахуйч</b><small>Хяналтын самбар, тайлан, Excel</small></span>${ic("chev","chev")}</button>
            <button class="menu-btn" data-g="manager"><span class="mi">${ic("chart")}</span><span><b>Менежер</b><small>Бүх нэгжийн тойм · зөвхөн харах · ядаргаа бөглөх</small></span>${ic("chev","chev")}</button>
            <hr/>
            <button class="menu-btn alt" data-g="hazard"><span class="mi">${ic("alert")}</span><span><b>Аюулыг мэдээлэх</b><small>Нэвтрэхгүйгээр шууд илгээнэ</small></span>${ic("chev","chev")}</button>
            ${apkOffer()}
          </nav>
        </div>
        <div class="foot-sites">© Ерөө говь ХХК · Аюулгүй ажиллагаа, эрүүл ахуйн хяналтын систем</div>
      </div>
    </div>`);
  app.onclick = e=>{
    const g = e.target.closest("[data-g]")?.dataset.g;
    if(g==="hazard") hazardForm();
    else if(g) loginForm(g);
  };
}
function homeFor(u){
  if(!u) return landing();
  if(u.role==="worker") workerHome();
  else if(u.role==="supervisor") supervisorHome();
  else if(u.role==="manager") managerHome();
  else hygieneHome();
}
function loginForm(role){
  view(()=>loginForm(role), false);
  const app = mount(`
    ${appbar("ЭАХС", esc(roleName(role))+" нэвтрэх", true)}
    <div class="loginbox">
      <form class="card" id="lf" autocomplete="on">
        <div class="lhead"><span class="mi">${ic(role==="worker"?"user":role==="supervisor"?"clipboard":role==="manager"?"chart":"shield","lg")}</span><div><h3>${esc(roleName(role))} нэвтрэх</h3><p>SAP дугаар болон нууц үгээ оруулна уу</p></div></div>
        <label class="f" for="sap">SAP / нэвтрэх нэр</label><input id="sap" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required/>
        <label class="f" for="pin">Нууц үг</label><input id="pin" name="password" type="password" autocomplete="current-password" required/>
        <div id="lerr" class="errtxt" role="alert"></div>
        <button class="btn" type="submit">${ic("key")} Нэвтрэх</button>
        <div class="gap"></div>
        <button class="btn ghost" type="button" id="back">Буцах</button>
      </form>
    </div>`);
  $("#sap").focus();
  $("#back").onclick = landing;
  $("[data-hback]").onclick = landing;
  app.onsubmit = async e=>{
    e.preventDefault();
    const sap = sapKey($("#sap").value), pin = $("#pin").value.trim();
    const btn = $("#lf button[type=submit]"); const err = m=>{ $("#lerr").textContent = m; };
    if(!sap || !pin) return err("SAP болон нууц үгээ оруулна уу");
    if(CLOUD_AUTH){
      btn.disabled = true; err("");
      try{
        const r = await cloudLogin(role, sap, pin);
        if(r.err) return err(r.err);
        const u = me();
        if(r.migrated) toast("Таны бүртгэл шинэ нэвтрэлт рүү шилжлээ");
        if(u && u.mustChange) setTimeout(()=>toast(u.role==="worker"?"Нүүр хуудаснаас «Нууц үг солих» дарж солино уу (дор хаяж 6)":"Нууц үгээ Тохиргоо хэсэгт сольно уу (дор хаяж 6 тэмдэгт)"), r.migrated?2700:0);
        return homeFor(u || {role:r.role});
      }catch(ex){
        if(!isNetErr(ex)){ console.warn("login", ex); return err("Нэвтрэхэд алдаа гарлаа ("+(ex.code||"алдаа")+")"); }
        // интернэтгүй: энэ төхөөрөмж дээр өмнө нэвтэрч байсан бол офлайнаар
        const lv = (lsGet(LS+"lv", {})||{})[keyOf(sap)];
        if(lv && lv.role===role && lv.h===await hashPin("lv:"+keyOf(sap), pin)){ setSession({sap:keyOf(sap), role, local:true}); toast("Офлайн горим — холбогдмогц дахин нэвтэрнэ үү"); return homeFor(me()||{role}); }
        return err("Интернэт холболтгүй байна. Энэ төхөөрөмж дээр өмнө нэвтэрч байгаагүй тул офлайнаар нэвтрэх боломжгүй");
      } finally { const b=$("#lf button[type=submit]"); if(b) b.disabled=false; }
    }
    // Firebase ачаалагдаагүй (бүрэн офлайн) — локал горим
    const u = DB.users[keyOf(sap)] || Object.values(DB.users||{}).find(x=>x && sapKey(x.sap)===sap);
    let ok = false;
    if(u && u.role===role){
      if(u.pinHash) ok = (await hashPin(u.sap, pin)) === u.pinHash;
      else if(u.pin!=null) ok = String(u.pin)===pin;   // хуучин бичлэг (migratePins хөрвүүлнэ)
    }
    if(!ok){
      const lv = (lsGet(LS+"lv", {})||{})[keyOf(sap)];
      if(lv && lv.role===role && u && lv.h===await hashPin("lv:"+keyOf(sap), pin)){ setSession({sap:u.sap, role, local:true}); return homeFor(u); }
      return err(BAD_LOGIN);
    }
    if(u.pin!=null) write({["users/"+keyOf(u.sap)+"/pinHash"]: await hashPin(u.sap,pin), ["users/"+keyOf(u.sap)+"/pin"]: null});
    setSession(u);
    if(u.mustChange) toast("Анхны нууц үгээ Тохиргоо хэсэгт сольно уу");
    homeFor(u);
  };
}

/* ======================= АЖИЛТАН ======================= */
/* ---------- Цагаан дэвтэр: төлөв (жилийн үзлэгийг ХН хариуцдаг болсон тул сайтаас хассан; хуучин өгөгдөл хэвээр) ---------- */
const HB = {book:{l:"Цагаан дэвтэр", exp:"bookExp", iss:"bookIss", ic:"book"}, exam:{l:"Жилийн шинжилгээ", exp:"exam", iss:"examIss", ic:"clipboard"}};
const HB_KINDS = ["book"];
const H_SOON = 30;   // ≤30 хоног → «Дуусах дөхсөн»
const H_ST = {ok:["Хүчинтэй","b-ok"], soon:["Дуусах дөхсөн","b-wait"], exp:["Дууссан","b-bad"], none:["Бүртгэлгүй","b-new"]};
/* v30: цагаан дэвтрийн тайлбар (урт чөлөө гэх мэт) — анхааруулга/мэдэгдлээс хасна */
const WB_NOTE_PRE = ["Урт хугацааны чөлөөтэй","Жирэмсний амралттай","Өвчтэй"];
function wbNoteTxt(w){ const n = w && w.wbNote; if(!n) return ""; if(typeof n==="string") return String(n).trim();
  const code = String(n.code||"").trim(), text = String(n.text||"").trim();
  if(code==="Бусад" || !code) return text; return text && text!==code ? code+" · "+text : code; }
const hasWbNote = w => !!wbNoteTxt(w);
function wbNoteBadge(w){ const t = wbNoteTxt(w); return t ? `<span class="badge b-new" title="${esc(t)}">${esc(t.length>28?t.slice(0,28)+"…":t)}</span>` : ""; }
function hState(d){ if(!d) return "none"; const left = daysBetween(today(), d); return left<0 ? "exp" : left<=H_SOON ? "soon" : "ok"; }
function hLeftTxt(d){ if(!d) return ""; const n = daysBetween(today(), d); return n<0 ? `${-n} хоног хэтэрсэн` : n===0 ? "Өнөөдөр дуусна" : `${n} хоног үлдсэн`; }
function expBadge(d, w){ if(w && hasWbNote(w)) return wbNoteBadge(w); const st = hState(d); return st==="none" ? "" : `<span class="badge ${H_ST[st][1]}">${H_ST[st][0]}</span>`; }
const hBadge = (d, w) => { if(w && hasWbNote(w)) return wbNoteBadge(w); const st = hState(d); return `<span class="badge ${H_ST[st][1]}">${H_ST[st][0]}</span>`; };
function addMonths(base, m){ const d = new Date(base+"T00:00:00"); const day = d.getDate(); d.setMonth(d.getMonth()+m); if(d.getDate()!==day) d.setDate(0); return ymd(d); }
/* Цагаан дэвтэр шаардлагатай хүмүүс: ажилтан + ахлах */
const hbPeople = ()=> users().filter(w=>w.role==="worker" || w.role==="supervisor");
function healthAlerts(alba){
  const out = [];
  hbPeople().filter(w=>!alba || albaN(w.alba)===albaN(alba)).forEach(w=>{
    if(hasWbNote(w)) return;   // урт чөлөө гэх мэт — хугацаа дууссан гэж анхааруулахгүй
    HB_KINDS.forEach(kind=>{
      const d = w[HB[kind].exp]; const st = hState(d);
      if(st==="soon" || st==="exp") out.push({w, kind, exp:d, st, left:daysBetween(today(), d)});
    });
  });
  return out.sort((a,b)=>a.left-b.left || a.w.name.localeCompare(b.w.name));
}
const wpLink = (w, txt) => `<button type="button" class="lnk" data-wp="${esc(w.sap)}">${esc(txt==null?w.name:txt)}</button>`;
function healthCard(alba){
  const al = healthAlerts(alba); const ex = al.filter(a=>a.st==="exp").length, so = al.length-ex;
  return `<div class="card" id="hbcard"><div class="ctitle">${ic("book")}<h3>Цагаан дэвтэр — анхаарах</h3>
      <span class="row-gap hbsum"><span class="badge b-bad">Дууссан: ${ex}</span><span class="badge b-wait">Дуусах дөхсөн: ${so}</span></span></div>
    ${al.length ? tbl(["Ажилтан","Алба","Баримт","Дуусах","Үлдсэн","Төлөв"], al.map(a=>`<tr class="click" data-wp="${esc(a.w.sap)}"><td>${wpLink(a.w)}<div class="muted sm">SAP ${esc(a.w.sap)}</div></td><td>${esc(albaN(a.w.alba))}</td><td>${esc(HB[a.kind].l)}</td><td class="nowrap">${esc(a.exp)}</td><td class="nowrap">${esc(hLeftTxt(a.exp))}</td><td>${hBadge(a.exp)}</td></tr>`))
      : `<p class="muted">${ic("check","sm")} Бүх ажилтны цагаан дэвтэр хүчинтэй (${H_SOON}-аас дээш хоног).</p>`}
  </div>`;
}
/* Дуусах дөхсөн / дууссан → мэдэгдэл (аюулгүй ажиллагаа, эрүүл ахуйч + тухайн албаны ахлах). id тогтмол тул давхардахгүй. */
let _hbGenKey = "";
function ensureHealthNotifs(u){
  if(!u || (u.role!=="hygiene" && u.role!=="supervisor")) return;
  if(_fb && !(SYNCED.has("notifs") && SYNCED.has("users"))) return;   // үүлнээс бүрэн ачаалагдаагүй бол хүлээнэ
  const ts = Date.now(), upd = {};
  healthAlerts(u.role==="supervisor" ? u.alba : null).forEach(a=>{
    const id = keyOf(`hb_${a.w.sap}_${a.kind}_${a.exp}_${a.st}`);
    if((DB.notifs||{})[id]) return;
    upd["notifs/"+id] = {id, type:"health", level: a.st==="exp" ? "hexp" : "hsoon", ts,
      title: `${HB[a.kind].l} ${a.st==="exp" ? "дууссан" : "дуусах дөхсөн"}: ${a.w.name}`.slice(0,200),
      body: `SAP ${a.w.sap} · ${albaN(a.w.alba)} · дуусах: ${a.exp} (${hLeftTxt(a.exp)})`.slice(0,300),
      alba: albaN(a.w.alba), ref: a.w.sap, kind: a.kind, by: "Систем", bySap: u.sap};
  });
  const key = Object.keys(upd).sort().join(",");
  if(!key || key===_hbGenKey) return;
  _hbGenKey = key;
  write(upd);
}

/* ---------- Бүтээгдэхүүний шинжилгээний бичиг: төлөв / мэдэгдэл ---------- */
let LABF = "";   // шүүлтүүр: "" | exp | soon | ok | file
let LABQ = "";
const labList = ()=> list("labcerts").filter(c=>c && c.id);
function labAlerts(){
  return labList().map(c=>{ const st=hState(c.exp); return {c, st, left: c.exp?daysBetween(today(), c.exp):9999}; })
    .filter(a=>a.st==="soon" || a.st==="exp").sort((a,b)=>a.left-b.left || String(a.c.name||"").localeCompare(String(b.c.name||"")));
}
function labAlertCard(ro){
  const al = labAlerts(); const ex = al.filter(a=>a.st==="exp").length, so = al.length-ex;
  return `<div class="card" id="labcard"><div class="ctitle">${ic("flask")}<h3>Бүтээгдэхүүний шинжилгээ — анхаарах</h3>
      <span class="row-gap hbsum"><span class="badge b-bad">Дууссан: ${ex}</span><span class="badge b-wait">Дуусах дөхсөн: ${so}</span>
      ${ro?"":`<button type="button" class="btn ghost sm" data-nav="шинжилгээ" style="margin-left:auto">Бүгд ${ic("chev","sm")}</button>`}</span></div>
    ${al.length ? tbl(["Бүтээгдэхүүн","Бичгийн №","Дуусах","Үлдсэн","Төлөв"], al.map(a=>`<tr class="click" data-labo="${esc(a.c.id)}"><td><b>${esc(a.c.name||"")}</b></td><td>${esc(a.c.certNo||"—")}</td><td class="nowrap">${esc(a.c.exp||"—")}</td><td class="nowrap">${esc(hLeftTxt(a.c.exp))}</td><td>${hBadge(a.c.exp)}</td></tr>`))
      : `<p class="muted">${ic("check","sm")} Шинжилгээний бичгүүдийн хугацаа хүчинтэй (${H_SOON}-аас дээш хоног) эсвэл бүртгэл алга.</p>`}
  </div>`;
}
let _labGenKey = "";
function ensureLabNotifs(u){
  if(!u || u.role!=="hygiene") return;
  if(_fb && !(SYNCED.has("notifs") && SYNCED.has("labcerts"))) return;
  const ts = Date.now(), upd = {};
  labAlerts().forEach(a=>{
    const id = keyOf(`lab_${a.c.id}_${a.c.exp}_${a.st}`);
    if((DB.notifs||{})[id]) return;
    upd["notifs/"+id] = {id, type:"lab", level: a.st==="exp" ? "lexp" : "lsoon", ts,
      title: `Шинжилгээ ${a.st==="exp" ? "дууссан" : "дуусах дөхсөн"}: ${a.c.name||""}`.slice(0,200),
      body: `Бичиг № ${a.c.certNo||"—"} · дуусах: ${a.c.exp} (${hLeftTxt(a.c.exp)})`.slice(0,300),
      ref: a.c.id, by: "Систем", bySap: u.sap};
  });
  const key = Object.keys(upd).sort().join(",");
  if(!key || key===_labGenKey) return;
  _labGenKey = key;
  write(upd);
}

function workerHome(){
  const u = me(); if(!u) return landing();
  view(workerHome, true);
  const set = settings();
  const uhaan = list("uhaan").filter(x=>x.sap===u.sap && x.date===today());
  const lastF = list("fatigue").filter(x=>x.sap===u.sap).sort(byNew)[0];
  const needF = !lastF || daysBetween(lastF.date, today()) >= (set.fatigueDays||7);
  const roster = list("roster").find(x=>x.sap===u.sap && x.arrive===today());
  const infect = list("infect").filter(x=>x.sap===u.sap && x.date===today()).sort(byNew)[0];
  let fatTxt = needF ? "Бөглөх хугацаа болсон" : (lastF ? `Сүүлийн: ${lastF.date} · ${fatLvTxt(lastF.level)}` : "Дараагийн бөглөлт хүлээгдэж байна");
  // v15: ээлжийн хуваарь шаардахгүй — асуумжийг хүссэн үедээ бөглөнө
  let infTxt = roster ? "Өнөөдөр талбарт ирэх хуваарьтай — бөглөнө үү" : "Шинж тэмдэг илэрвэл хүссэн үедээ бөглөнө";
  if(infect && (!infect.verdict || infect.verdict==="huleegdej")) infTxt = "Бөглөсөн · аюулгүй ажиллагаа, эрүүл ахуйч шийдээгүй";
  if(infect && infect.verdict==="orjbolno") infTxt = "Шийдвэр: орж болно";
  if(infect && infect.verdict==="ersdel") infTxt = "Шийдвэр: ажилд оруулахгүй";
  // Ариун цэврийн хяналт — өнөөдрийн хуудсанд байгаа эсэх
  const hs = list("hygcheck").filter(h=>h.date===today()).map(h=>({h, rk:Object.keys(h.rows||{}).find(k=>h.rows[k]?.sap===u.sap)})).find(x=>x.rk);
  let hygHtml = "";
  if(hs){
    const r = hs.h.rows[hs.rk]; const st = rowStatus(r);
    hygHtml = `<div class="card"><div class="ctitle">${ic("drop")}<h3>Ариун цэврийн хяналт</h3><span class="muted">${esc(hs.h.date)}</span></div>
      <p>${st==="fail"?'<span class="badge b-bad">Шаардлага хангаагүй — ажиллахгүй</span>':st==="ok"?'<span class="badge b-ok">Шаардлага хангасан</span>':'<span class="badge b-wait">Бүрэн шалгаагүй</span>'}</p>
      <div class="critmini">${HYG_CRIT.map((c,i)=>`<span class="${cellVal(r,i)==="no"?"bad":cellVal(r,i)==="ok"?"good":""}">${cellSym(cellVal(r,i))||"·"} ${esc(c)}</span>`).join("")}</div>
      ${r.sign?`<p class="muted">Танилцсан: ${esc(r.signAt||"")}</p>`:`<button class="btn" id="hsign" data-id="${esc(hs.h.id)}" data-rk="${esc(hs.rk)}">Танилцсан (гарын үсэг)</button>`}
    </div>`;
  }
  const infTodo = !!roster && !infect;
  const lastS = list("sleep").filter(x=>x.sap===u.sap).sort(byNew)[0];
  const advMine = myAdvice(u), advNew = advMine.filter(a=>!advAck(a.id, u.sap)).length;
  const task = (id, icon, title, sub, state, stTxt) => `<button class="home-btn ${state}" id="${id}"><span class="mi">${ic(icon)}</span><span><b>${title}</b><span class="muted">${esc(sub)}</span></span><span class="st">${stTxt}</span></button>`;
  const app = mount(`
    ${appbar("ЭАХС", esc(albaN(u.alba)))}
    <main class="page">
    <div class="card row-between"><div class="hello"><span class="avatar" aria-hidden="true">${esc(initials(u.name))}</span><div><b>${esc(u.name)}</b>${bestBadgeHtml(u)}<div class="muted">SAP ${esc(u.sap)} · ${esc(albaN(u.alba))}</div></div></div>
      <button class="btn ghost sm" id="out">${ic("logout","sm")} Гарах</button></div>
    <div class="sec-t">Өнөөдрийн ажил · ${today()}</div>
    <div class="tasks">
    ${task("uhaan","checks","УХААН", uhaan.length?"Өнөөдөр бөглөсөн":"Өнөөдөр бөглөөгүй — ажил эхлэхийн өмнө", uhaan.length?"done":"todo", uhaan.length?"Бөглөсөн":"Бөглөх")}
    ${task("fat","battery","Ядаргаа"+(lastF&&fatFace(lastF.level)?" "+fatFace(lastF.level,22):""), fatTxt, needF?"todo":"done", needF?"Бөглөх":"Хийгдсэн")}
    ${task("inf","virus","Халдварын асуумж", infTxt, infTodo?"todo":infect?"done":"idle", infect?"Дахин бөглөх":"Бөглөх")}
    ${task("slp","moon","Нойрны чанарын судалгаа", lastS?`Сүүлийн: ${lastS.date}${lastS.hours!=null?" · "+lastS.hours+" цаг":""}`:"Хүссэн үедээ бөглөнө", lastS&&lastS.date===today()?"done":"idle", lastS&&lastS.date===today()?"Дахин бөглөх":"Бөглөх")}
    </div>
    ${waterCard(u)}
    ${bestCardHtml(3)}
    ${hygHtml}
    <div class="card"><div class="ctitle">${ic("file")}<h3>Миний баримт</h3></div>
      ${hasWbNote(u)?`<div class="infobox">${ic("chat","sm")} Тэмдэглэл: <b>${esc(wbNoteTxt(u))}</b> — хугацаа дууссан гэж анхааруулахгүй.</div>`
        : (HB_KINDS.some(k=>["soon","exp"].includes(hState(u[HB[k].exp])))?`<div class="warnbox">${ic("alert","sm")} Цагаан дэвтрийн хугацаа ${HB_KINDS.some(k=>hState(u[HB[k].exp])==="exp")?"дууссан":"дуусах дөхсөн"} байна — аюулгүй ажиллагаа, эрүүл ахуйчид хандаж сунгуулна уу.</div>`:"")}
      <div class="docs">
        ${HB_KINDS.map(kind=>{ const H=HB[kind], d=u[H.exp]||"", st=hasWbNote(u)?"ok":hState(d);
          return `<div class="doc hst-${st}" data-doc="${kind}"><span>${esc(H.l)}${d?" · дуусах":""}</span><b>${d?esc(d):"Огноо оруулаагүй"}</b>${hBadge(d,u)}
            <small class="muted">${hasWbNote(u)?esc(wbNoteTxt(u)):(d?esc(hLeftTxt(d)):"Аюулгүй ажиллагаа, эрүүл ахуйчид хандана уу")}${u[H.iss]?" · Олгосон: "+esc(u[H.iss]):""}</small></div>`; }).join("")}
      </div>
    </div>
    <div class="card advhome" id="advhome"><div class="ctitle">${ic("chat")}<h3>Аюулгүй ажиллагаа, эрүүл ахуйчийн зөвлөмж</h3>${advNew?`<span class="badge b-wait">Шинэ: ${advNew}</span>`:""}</div>
      ${advMine.slice(0,2).map(a=>`<button type="button" class="advmini" data-wadvopen="${esc(a.id)}">${advPrio(a.prio)}<span><b>${esc(a.title||"")}</b><small class="muted">${esc(a.date||"")}${advImgList(a).length?` · ${advImgList(a).length} зураг`:""}${advAck(a.id,u.sap)?" · танилцсан":" · танилцаагүй"}</small></span>${ic("chev","sm")}</button>`).join("") || `<p class="muted">Одоогоор зөвлөмж алга.</p>`}
      ${advMine.length?`<button class="btn ghost sm" id="advall">${ic("chat","sm")} Бүх зөвлөмж (${advMine.length})</button>`:""}
    </div>
    ${u.mustChange?`<div class="warnbox">${ic("key","sm")} Анхны нууц үгээ солино уу (дор хаяж 6 тэмдэгт).</div>`:""}
    <div class="row-gap"><button class="btn ghost" id="haz">${ic("alert")} Аюул мэдэгдэх</button><button class="btn ghost" id="wpw">${ic("key")} Нууц үг солих</button></div></main>`);
  $("#out").onclick = landing;
  $("#uhaan").onclick = uhaanForm;
  $("#fat").onclick = ()=> needF ? fatigueForm() : (lastF && fatLvIdx(lastF.level)>=0 ? fatigueResult(lastF) : toast("Одоо бөглөх шаардлагагүй"));
  $("#inf").onclick = ()=> infectForm();
  $("#slp").onclick = ()=> sleepForm();
  $("#haz").onclick = ()=>hazardForm();
  $("#wpw").onclick = workerPwPage;
  $$("[data-nav=шилдэг]").forEach(b=> b.onclick = ()=>{ bestPage(); window.scrollTo(0,0); });
  loadBestImgs();
  if($("#advall")) $("#advall").onclick = ()=>{ workerAdvicePage(); window.scrollTo(0,0); };
  $$("[data-wadvopen]").forEach(b=> b.onclick = ()=>{ workerAdvicePage(); const el = document.querySelector(`[data-wadv="${CSS.escape(b.dataset.wadvopen)}"]`); if(el) el.scrollIntoView({block:"start"}); });
  maybeAdvicePopup(u);
  maybeBestPopup(u);
  const hb = $("#hsign");
  if(hb) hb.onclick = ()=>{
    write({[`hygcheck/${hb.dataset.id}/rows/${hb.dataset.rk}/sign`]: true, [`hygcheck/${hb.dataset.id}/rows/${hb.dataset.rk}/signAt`]: nowStr()});
    toast("Гарын үсэг бүртгэгдлээ");
  };
}

function triRow(id, text){
  return `<div class="item"><p>${esc(text)}</p>
    <div class="tri" data-id="${id}" role="group">
      <button type="button" data-v="ok" aria-label="Тийм">✓</button>
      <button type="button" data-v="na" aria-label="Хамаарахгүй">—</button>
      <button type="button" data-v="no" aria-label="Үгүй">✕</button>
    </div></div>`;
}
function bindTri(root){
  root.querySelectorAll(".tri").forEach(g=>{
    g.onclick = e=>{
      const b = e.target.closest("button"); if(!b) return;
      g.querySelectorAll("button").forEach(x=>x.className="");
      b.className = b.dataset.v==="ok"?"on-ok":b.dataset.v==="na"?"on-na":"on-no";
      g.dataset.val = b.dataset.v;
    };
  });
}
function collectTri(prefix, n){
  const o={};
  for(let i=0;i<n;i++){ const g = document.querySelector(`.tri[data-id="${prefix}${i}"]`); o[prefix+i] = g?.dataset.val || ""; }
  return o;
}

/* v19: Байршил — УХААН, ядаргааны асуумж (хяналтын хуудасны SV_TPL oyut/manlai-тай ижил 2 газар) */
const LOCS = ["Манлай бар","Оюут бар"];
const locTxt = x => (x && LOCS.includes(x.loc)) ? x.loc : (x && x.loc) || "—";
function uhaanForm(){
  const u = me(); if(!u || (u.role!=="worker" && u.role!=="supervisor")) return u? homeFor(u) : landing();
  const isSup = u.role==="supervisor";
  view(uhaanForm, false);
  const app = mount(`
    ${appbar("УХААН", esc(u.name), true)}
    <div class="paper"><div class="formcard">
      <h3>Ямагт ажил эхлэхийн өмнө УХААН-ы тохирлыг шалгадаг байх</h3>
      <p class="muted">${esc(u.name)} · ${esc(u.sap)} · ${today()} · ${esc(albaN(u.alba))}${isSup?" · Ахлах":""}</p>
      <label class="f" for="loc">Байршил <span class="req">*</span></label>
      <select id="loc" aria-required="true"><option value="">— Сонгоно уу —</option>${LOCS.map(l=>`<option>${esc(l)}</option>`).join("")}</select>
      <label class="f" for="job">Миний ажил</label><input id="job" value="${esc(u.job||"")}"/>
      <h4>Урьдаар ажлаа нарийн тооц</h4>
      ${U1.map((t,i)=>triRow("a"+i,t)).join("")}
      <p class="muted">Хэрэв БАЙГАА бол журмыг уншиж ойлгосон байх. Хэрэв ТИЙМ бол ойр ажилтнуудад анхааруулах.</p>
      <h4>Хор хөнөөл, аюул бүрийг тодорхойл</h4>
      ${U2.map((t,i)=>triRow("b"+i,t)).join("")}
      <p class="warnbox">${ic("alert","sm")}<span>Агааржуулалт ✕ бол ажлаа зогсоож хяналтанд авна.</span></p>
      <h4>Миний хийх ажил надаас дараахыг шаардана</h4>
      ${U3.map((t,i)=>triRow("c"+i,t)).join("")}
      <p class="warnbox">${ic("alert","sm")}<span>Аль нэг ✓ (шаардана) бол ажлаа зогсоож хяналтанд авна.</span></p>
      <label class="f" for="risk">Аюулыг удирдаагүйгээс юу тохиолдож болох вэ?</label><textarea id="risk" maxlength="1000"></textarea>
      <label class="f" for="ctrl">Ямар хяналтуудыг хэрэгжүүлж болох вэ?</label><textarea id="ctrl" maxlength="1000"></textarea>
      <p class="note">Нэн тэргүүнд аюулгүй бай. Хянах боломжгүй бол ажлаа зогсоож ${isSup?"холбогдох удирдлагад":"ахлагчид"} мэдэгд.</p>
      <div class="actions">
      <button class="btn" id="send">${ic("send")} Илгээх</button>
      <button class="btn ghost" id="back">Буцах</button></div>
    </div></div>`);
  bindTri(app);
  const back = isSup ? supervisorHome : workerHome;
  $("#back").onclick = back; $("[data-hback]").onclick = back;
  $("#send").onclick = ()=>{
    const loc=$("#loc").value;
    if(!LOCS.includes(loc)){ toast("Байршлаа сонгоно уу"); $("#loc").focus(); $("#loc").scrollIntoView({block:"center"}); return; }
    const a=collectTri("a",U1.length), b=collectTri("b",U2.length), c=collectTri("c",U3.length);
    if(Object.values({...a,...b,...c}).some(v=>!v)){ toast("Бүх мөрийг ✓ / — / ✕-ээр тэмдэглэнэ үү"); return; }
    const stop = b.b3==="no" || Object.values(c).some(v=>v==="ok");
    const id = uid();
    const upd = {["uhaan/"+id]: {id, sap:u.sap, name:u.name, alba:albaN(u.alba), loc, job:$("#job").value, date:today(), time:nowStr(), a,b,c,
      risk:$("#risk").value, ctrl:$("#ctrl").value, stop,
      // v33: ахлах өөрийн УХААН — батлах шаардлагагүй, шууд дууссан; мэдэгдэлгүй
      status: stop?"zogsooson":(isSup?"batlagdsan":"huleegdej"),
      supervisor: isSup ? (u.name+" "+nowStr()) : null,
      byRole:u.role}};
    write(upd);
    if(isSup) alert(stop?"Ажлаа зогсоо. УХААН бүртгэгдлээ.":"УХААН бүртгэгдлээ.");
    else alert(stop?"Ажлаа зогсоо. Ахлах болон аюулгүй ажиллагаа, эрүүл ахуйчид мэдэгдлээ.":"Илгээгдлээ. Ахлах болон аюулгүй ажиллагаа, эрүүл ахуйч харна.");
    back();
  };
}

function qblock(id,title,sub,opts){
  return `<div class="qcard" id="${id}"><h3>${esc(title)}</h3><p class="muted">${esc(sub)}</p>
    <div class="opts" role="radiogroup">${opts.map(o=>`<button type="button" class="opt" role="radio">${esc(o)}</button>`).join("")}</div></div>`;
}
function bindOpts(app){
  app.onclick = e=>{
    const o=e.target.closest(".opt");
    if(o){ o.parentElement.querySelectorAll(".opt").forEach(x=>{x.classList.remove("on"); x.setAttribute("aria-checked","false");}); o.classList.add("on"); o.setAttribute("aria-checked","true"); }
  };
}
const optVal = id => document.querySelector("#"+id+" .opt.on")?.textContent.trim();

const FAT_DEFAULT = [
  {id:"q5", title:"Сүүлийн 24 цагийн унтах хугацаа (ойролцоогоор)", sub:"Сүүлийн 24 цагт нийт хэдэн цаг унтсан бэ?", opts:[{t:"7 ба түүнээс их",s:0},{t:"6-7 цаг",s:1},{t:"6 цагаас бага",s:2}]},
  {id:"q6", title:"Сүүлийн 48 цагийн унтах хугацаа (ойролцоогоор)", sub:"Сүүлийн 48 цагт нийт хэдэн цаг унтсан бэ?", opts:[{t:"14 цагаас их",s:0},{t:"12-14",s:1},{t:"12 цагаас бага",s:2}]},
  {id:"q7", title:"Ээлж дуусах үед сэрүүн байсан цаг (ойролцоогоор)", sub:"Ээлж эхэлснээс хойш ээлж дуустал хэдэн цаг сэрүүн байсан бэ?", opts:[{t:"14 цагаас бага",s:0},{t:"14-16",s:1},{t:"16 цагаас илүү",s:2}]},
  {id:"q8", title:"Сүүлийн 24 цагийн архины хэрэглээ (стандарт нэгж)", sub:"Сүүлийн 24 цагт хэдэн стандарт нэгж архи хэрэглэсэн бэ?", opts:[{t:"хэрэглээгүй",s:0},{t:"1-3",s:1},{t:"4-6",s:2}]},
  {id:"q10", title:"Эмийн хэрэглээ (сүүлийн 24 цаг)", sub:"Сүүлийн 24 цагт ямар нэг эм, нойрны эм, тайвшруулах эм хэрэглэсэн үү?", opts:[{t:"Үгүй",s:0},{t:"Тийм",s:2}]},
  {id:"q11", title:"Анхаарал төвлөрөл / Сэтгэцийн хурц байдал", sub:"Анхаарал төвлөрлийг ямар түвшинд үнэлэх вэ?", opts:[{t:"Маш сайн / Хурц",s:0},{t:"Дунд зэрэг / Хангалттай",s:1},{t:"Муу / Бүдэг",s:2}]}
];
const INF_DEFAULT = [
  {id:"f1", title:"Та сүүлийн 72 цагийн хугацаанд ил задгай хадгалсан, үнэр амт өөрчлөгдсөн, хордлого үүсгэж болзошгүй хоол хүнс хэрэглэсэн үү?", sub:"", opts:[{t:"Тийм",s:1},{t:"Үгүй",s:0}]},
  {id:"f2", title:"Таньд дотор муухайрах, гэдэс базлах, гүйлгэх шинж тэмдэг илэрч байна уу?", sub:"", opts:[{t:"Тийм",s:1},{t:"Үгүй",s:0},{t:"Илэрсэн, одоо эдгэсэн",s:0}]},
  {id:"f3", title:"Та амралтын хугацаанд дээрх шинж тэмдэг илэрсэн хүнтэй хавьтал болсон уу?", sub:"", opts:[{t:"Тийм",s:1},{t:"Үгүй",s:0},{t:"Мэдэхгүй",s:0}]},
  {id:"f4", title:"Танд бэртэл гэмтэл авсан зэрэг эрүүл мэндийн асуудал байна уу? (Тийм бол ахлах ажилтандаа мэдэгдэнэ үү)", sub:"", opts:[{t:"Тийм",s:1},{t:"Үгүй",s:0}]},
  {id:"f5", title:"Нойр, амралт хангалттай авч ажилдаа бэлэн байх нөхцөлийг хангаж чадаж байна уу?", sub:"", opts:[{t:"Тийм",s:0},{t:"Үгүй",s:1}]}
];
/* v30: эрүүл ахуйчид зөвхөн эрсдэлтэй хариулт («Тийм» эсвэл оноотой) байвал мэдэгдэнэ; бүх «Үгүй» хадгалагдана, мэдэгдэлгүй */
function infectNeedsReview(ans, qs){
  const A = arr(ans);
  if(!A.length) return false;
  const Q = arr(qs);
  const scored = Q.some(q => arr(q.opts).some(o => +o.s > 0));
  if(scored){
    return A.some(a => {
      const q = Q.find(q => q.title === (a && a.q));
      if(!q) return String(a && a.a || "").trim() === "Тийм";
      const o = arr(q.opts).find(o => o.t === (a && a.a));
      return o ? +o.s > 0 : String(a && a.a || "").trim() === "Тийм";
    });
  }
  return A.some(a => String(a && a.a || "").trim() === "Тийм");
}
function surveyDefaults(kind){ return (kind==="fatigue"?FAT_DEFAULT:INF_DEFAULT).map(q=>({...q, opts:q.opts.map(o=>({...o}))})); }
function surveyUnpack(raw, kind){
  const items = arr(raw).filter(q=>q && (q.title||q.t));
  if(!items.length) return surveyDefaults(kind);
  return items.sort((a,b)=>(a.ord||0)-(b.ord||0)).map(q=>{
    const opts = arr(q.opts).filter(o=>o && (o.t||o.text)).sort((a,b)=>(a.ord||0)-(b.ord||0))
      .map(o=>({t:String(o.t||o.text).slice(0,160), s:Number(o.s)||0}));
    return {id:String(q.id||uid()).slice(0,40), title:String(q.title||q.t).slice(0,500), sub:String(q.sub||"").slice(0,300), opts: opts.length?opts:[{t:"Тийм",s:0},{t:"Үгүй",s:0}]};
  });
}
function surveyQs(kind){ return surveyUnpack(DB.settings && DB.settings.surveys && DB.settings.surveys[kind], kind); }
function surveyPack(qs){
  const o = {};
  qs.forEach((q,i)=>{
    const opts = {};
    q.opts.forEach((op,j)=>{ opts["o"+j] = {t:String(op.t||"").slice(0,160), s:Number(op.s)||0, ord:j}; });
    o[q.id] = {id:q.id, title:String(q.title||"").slice(0,500), sub:String(q.sub||"").slice(0,300), ord:i, opts};
  });
  return o;
}
function fatigueLevel(qs, picked){
  const byId = {};
  let score = 0;
  qs.forEach(q=>{
    const op = q.opts.find(o=>o.t===picked[q.id]);
    const sc = op ? Number(op.s)||0 : 0;
    byId[q.id] = sc; score += sc;
  });
  const max = qs.reduce((n,q)=>n+Math.max(0, ...q.opts.map(o=>Number(o.s)||0)), 0);
  let level = score<=3?"Бага":score<=7?"Дунд":"Өндөр";
  if((byId.q10||0)>=2 || (byId.q11||0)>=2) level = level==="Бага"?"Дунд":level;
  if((byId.q8||0)>=2 && (byId.q5||0)>=2) level = "Өндөр";
  return {score, max, level};
}
/* v19: Алжаал ядаргааны эрсдэлийн үнэлгээ — асуулт бүр Бага / Дунд / Их эрсдэл (хүснэгтийн дагуу) */
const FAT_RK = ["Бага","Дунд","Их"];                 // асуулт бүрийн эрсдэл
const FAT_LV = ["Бага","Дунд","Өндөр"];              // хадгалах түвшин (хуучин код, график "Өндөр"-ийг тоолдог)
const fatLvTxt = l => l==="Өндөр"||l==="Их" ? "Их" : (l||"—");
const fatHrs = v => (Math.round(v*10)/10)+" цаг";
const FAT2 = [
  {id:"q5", title:"Сүүлийн 24 цагт хэдэн цаг унтсан бэ?", sub:"Нийт унтсан цагаа оруулна уу", num:1, unit:"цаг", max:24, step:0.5,
    rows:()=>["7 цаг ба түүнээс их","6-7 цаг","6 цагаас бага"], risk:v=> v>=7?0 : v>=6?1 : 2, fmt:fatHrs},
  {id:"q6", title:"Сүүлийн 48 цагт хэдэн цаг унтсан бэ?", sub:"Нийт унтсан цагаа оруулна уу", num:1, unit:"цаг", max:48, step:0.5,
    rows:()=>["14 цагаас их","12-14 цаг","12 цагаас бага"], risk:v=> v>14?0 : v>=12?1 : 2, fmt:fatHrs},
  {id:"q7", title:"Ээлж дуусах үед хэдэн цаг сэрүүн байх вэ?", sub:"Сэрснээс хойш ээлж дуустал хэдэн цаг болохыг оруулна уу", num:1, unit:"цаг", max:72, step:0.5,
    rows:()=>["14 цагаас бага","14-16 цаг","16 цагаас илүү"], risk:v=> v<14?0 : v<=16?1 : 2, fmt:fatHrs},
  {id:"q8", title:"Сүүлийн 12 цагт хэр их согтууруулах ундаа хэрэглэсэн бэ?", sub:"Пиво – лаазаар, вино – 100 гр-аар гм. Хэрэглээгүй бол 0.", num:1, unit:"нэгж", max:60, step:1, gender:1,
    rows:g=> g==="Эм" ? ["0-2","3-4","4-өөс их"] : ["0-3","4-6","6-аас их"],
    risk:(v,g)=> g==="Эм" ? (v<=2?0 : v<=4?1 : 2) : (v<=3?0 : v<=6?1 : 2), fmt:v=>(Math.round(v*10)/10)+" нэгж"},
  {id:"q10", title:"Ажилд хийхэд нөлөөлж болзошгүй аливаа эм тариа болон бусад нэмэлт бүтээгдэхүүн хэрэглэж байгаа юу?", opts:[["Үгүй",0],["Тийм",2]]},
  {id:"q12", title:"Эхний шөнийн ээлжийн өмнө өдөр нь унтаж амарсан уу?", opts:[["Тийм",0],["Үгүй",2],["Шөнийн ээлж биш",0]]},
  {id:"q11", title:"Та хийж байгаа ажилдаа анхаарлаа сайн төвлөрүүлж чадаж байна уу?", opts:[["Тийм, чадаж байна",0],["Тийм, гэхдээ тийм ч сайн биш",1],["Нойрмог, эвшээсэн, анхаарал төвлөрүүлэхэд хүндрэлтэй",2]]}
];
const FAT_ACT = {
  "Бага": "Та өөрийгөө үргэлжлүүлэн хянана уу.",
  "Дунд": "Танд алжаал ядаргааны эхний шинж тэмдгүүд илэрч байна. Доорх хяналтын арга хэмжээг авч хэрэгжүүлнэ үү. Хэрэв нойр хүрч, байн байн эвшээж, анхаарлаа төвлөрүүлэхэд хүндрэлтэй байгаа бол ажлаа зогсоож удирдлагатайгаа зөвлөлдөнө үү",
  "Өндөр": "Танд алжаал ядаргааны шинж тэмдэг байна. Удирдах ажилтандаа мэдэгдэж энэхүү үнэлгээгээ үзүүлж зөвлөлдөнө үү"
};
const FAT_CTRL = [
  {rk:1, head:"Алжаал ядаргааны эхний шинж тэмдгүүд", lvl:"Дунд эрсдэл",
    sign:"Сэргэг гэхдээ тийм ч сайн биш. Эрч хүч бага, анхаарал сул. Нүд чилсэн, зовхи хүндэрсэн, анхаарал төвлөрүүлэхэд хүнд, эвшээсэн.",
    act:"Богино завсарлага авах, биеийн чилээгээ гаргах (дасгал хөдөлгөөн), ажил үүргийг өөрчлөх, нүүрээ угаах гм."},
  {rk:2, head:"Алжаал ядаргааны шинж тэмдгүүд", lvl:"Их эрсдэл",
    sign:"Дайвалзах мэдрэмж төрөх, сэргэг байхад хүндрэлтэй, зовхи хүндрэх, гөлрөх, толгой дохилзох, бодлогширох.",
    act:"Ажлаа зогсоож удирдах ажилтандаа мэдэгдэж зөвлөлдөнө үү."}
];
const fatNum = s => { const v = parseFloat(String(s==null?"":s).replace(",", ".").trim()); return isFinite(v) ? v : NaN; };
/* Нэг асуултын эрсдэл (0/1/2) — хариулт байхгүй бол null */
function fatRisk(q, val, g){
  if(q.num){ const v=fatNum(val); return isNaN(v)||v<0||v>q.max ? null : q.risk(v, g); }
  const o = q.opts.find(o=>o[0]===val); return o ? o[1] : null;
}
/* Нийт: аль нэг нь Их → Өндөр (Их); аль нэг нь Дунд → Дунд; бүгд бага → Бага */
function fatigueAssess(vals, g){
  const risk = {}; let worst = 0, score = 0;
  FAT2.forEach(q=>{ const r = fatRisk(q, vals[q.id], g); risk[q.id] = r; if(r!=null){ worst = Math.max(worst, r); score += r; } });
  const level = FAT_LV[worst];
  return {risk, worst, score, max: FAT2.length*2, level, act: FAT_ACT[level]};
}
/* Түвшний царай (улаан гунигтай / шар энгийн / ногоон инээмсэглэл) — inline SVG */
const FAT_FACE = [["#22DD22","M30 62 Q50 80 70 62"],["#FFEB00","M30 66 L70 66"],["#E8202A","M30 74 Q50 54 70 74"]];
const fatLvIdx = l => l==="Өндөр"||l==="Их" ? 2 : l==="Дунд" ? 1 : l==="Бага" ? 0 : -1;
function fatFace(level, size){
  const i = fatLvIdx(level); if(i<0) return "";
  const [c, m] = FAT_FACE[i], z = size||28;
  return `<svg class="fface" width="${z}" height="${z}" viewBox="0 0 100 100" role="img" aria-label="${esc(fatLvTxt(level))} эрсдэл" data-face="${i}"><circle cx="50" cy="50" r="48" fill="${c}"/><circle cx="35" cy="38" r="7" fill="#111"/><circle cx="65" cy="38" r="7" fill="#111"/><path d="${m}" fill="none" stroke="#111" stroke-width="7" stroke-linecap="round"/></svg>`;
}
const rkChip = (r, txt) => r==null ? `<span class="rk rkn">${esc(txt||"—")}</span>` : `<span class="rk rk${r}">${esc(txt||FAT_RK[r]+" эрсдэл")}</span>`;
function fatCtrlHtml(worst, only){
  const cs = only ? FAT_CTRL.filter(c=>c.rk<=worst) : FAT_CTRL; if(!cs.length) return "";
  return `<div class="fctrl"><div class="fctrl-h">Хяналтын арга хэмжээ</div>
    ${cs.map(c=>`<div class="fctrl-b rk${c.rk}b ${worst===c.rk?"cur":""}"><div class="fctrl-t"><b>${esc(c.head)}</b><span>${esc(c.lvl)}</span></div>
      <p><b>Шинж тэмдгүүд:</b> ${esc(c.sign)}</p><p><b>Авах арга хэмжээ:</b> ${esc(c.act)}</p></div>`).join("")}</div>`;
}
/* Үр дүнгийн хэсэг (ажилтан илгээсний дараа + аюулгүй ажиллагаа, эрүүл ахуйчийн дэлгэрэнгүй) */
function fatResultHtml(x){
  const w = FAT_LV.indexOf(x.level); const wi = w<0 ? (x.level==="Их"?2:0) : w;
  const rows = arr(x.ans).filter(a=>a&&a.q);
  return `<div class="fres fl${wi}" id="fres" data-lv="${esc(x.level)}">${fatFace(FAT_LV[wi], 132)}
      <div class="fres-l">${esc(FAT_RK[wi])} эрсдэл</div>
      <p class="fres-h">Авах арга хэмжээ</p><p class="fres-a">${esc(x.act||FAT_ACT[FAT_LV[wi]])}</p></div>
    <h4>Асуулт, хариулт</h4>
    <div class="fqal">${rows.map((a,i)=>{ const r = FAT_RK.indexOf(a.r);
      return `<div class="item inl fqa fqr ${r<0?"":"rk"+r+"l"}"><p>${i+1}. ${esc(a.q)}</p><span class="fqv"><b>${esc(a.a==null?"—":a.a)}</b>${r<0?"":rkChip(r, FAT_RK[r])}</span></div>`; }).join("")}</div>
    ${fatCtrlHtml(wi, true)}`;
}
/* v20: Ажилтны асуумж хуучин хэлбэрээрээ (сонголтот асуулт, оноо: 0–3 Бага, 4–7 Дунд, 8+ Өндөр) + дууссаны дараа 3 өнгийн стикер, анхааруулга */
const FAT_MSG = {
  "Бага": {t:"Ядаргаа бага", m:"Сайн байна, аюулгүй ажиллаарай."},
  "Дунд": {t:"Анхаар! Дунд зэргийн ядаргаа", m:"Завсарлага авч, ус ууж, хянагчдаа мэдэгдээрэй."},
  "Өндөр": {t:"Аюултай! Ядаргаа өндөр", m:"Ажлаа зогсоож, хянагч / аюулгүй ажиллагаа, эрүүл ахуйчид нэн даруй мэдэгдэнэ үү."}
};
/* v27/v30: ажилтан, ахлах, эрүүл ахуйч, менежер бүгд ядаргаа бөглөнө */
const fatBack = u => (!u || u.role==="worker") ? workerHome : fatigueListPage;
function fatigueForm(){
  const u = me(); if(!u || !["worker","supervisor","hygiene","manager"].includes(u.role)) return u? homeFor(u) : landing();
  const qs = surveyQs("fatigue");
  view(fatigueForm, false);
  const g = u.gender==="Эм" ? "ЭМ" : "ЭР";
  const app = mount(`
    ${appbar("Алжаал ядаргааны үнэлгээ", "Олон нийтийн эрүүл мэндийн үнэлгээний хэрэгсэл", true)}
    <main class="fwrap" id="fatform">
      <div class="lockgrid">
        <div class="cell"><span>${ic("lock")}SAP</span><b>${esc(u.sap)}</b></div>
        <div class="cell"><span>${ic("lock")}Нэр</span><b>${esc(u.name)}</b></div>
        <div class="cell"><span>${ic("lock")}Огноо</span><b>${today()}</b></div>
        <div class="cell"><span>${ic("lock")}Тасаг / Нэгж</span><b>${esc(albaN(u.alba))}</b></div>
      </div>
      <div class="qcard" id="qloc"><h3>Байршил <span class="req">*</span></h3>
        <div class="opts two" role="radiogroup">${LOCS.map(l=>`<button type="button" class="opt" role="radio">${esc(l)}</button>`).join("")}</div></div>
      ${qs.map((q,i)=>qblock(q.id, `${i+1}. ${q.title}${q.id==="q8"?" — "+g:""}`, q.sub||"", q.opts.map(o=>o.t))).join("")}
      <div id="fterr" class="errtxt" role="alert"></div>
      <div class="actions"><button class="btn" id="calc">Илгээх ${ic("chev")}</button>
      <button class="btn ghost" id="back">Буцах</button></div>
    </main>`);
  bindOpts(app);
  const back = fatBack(u);
  $("#back").onclick = back; $("[data-hback]").onclick = back;
  $("#calc").onclick = ()=>{
    const loc = optVal("qloc")||"", miss = [];
    if(!LOCS.includes(loc)) miss.push("байршил");
    qs.forEach((q,i)=>{ if(!optVal(q.id)) miss.push(String(i+1)); });
    if(miss.length){ $("#fterr").textContent = "Бөглөнө үү: "+miss.join(", "); toast("Бүх асуултыг сонгоно уу"); return; }
    const picked = {}; qs.forEach(q=>picked[q.id]=optVal(q.id));
    const {score, max, level} = fatigueLevel(qs, picked);
    const id = uid();
    const rec = {id, sap:u.sap, name:u.name, role:u.role, alba:albaN(u.alba), loc, gender:u.gender||"", date:today(), time:nowStr(), ts:Date.now(), score, level, max};
    qs.forEach(q=>{ rec[q.id] = picked[q.id]; });
    rec.ans = qs.map(q=>({q:q.title, a:picked[q.id]}));
    write({["fatigue/"+id]: rec});
    fatigueResult(rec);
  };
}
/* Ажилтанд харуулах стикер + анхааруулга (оноо харуулахгүй) */
function fatStickerHtml(level){
  const i = Math.max(0, fatLvIdx(level)), L = FAT_LV[i], M = FAT_MSG[L];
  return `<div class="fres fsticker fl${i}" id="fres" data-lv="${esc(L)}">${fatFace(L, 150)}
      <div class="fres-l">${esc(M.t)}</div>
      ${i ? `<div class="fwarn fw${i}" role="alert"><span class="fwarn-i" aria-hidden="true">⚠</span><span>${esc(M.m)}</span></div>` : `<p class="fres-a fok">${esc(M.m)}</p>`}
    </div>`;
}
function fatigueResult(rec){
  view(()=>fatigueResult(rec), false);
  mount(`${appbar("Ядаргааны үнэлгээний дүн", esc(rec.date), true)}
    <main class="fwrap" id="fatres">
      ${fatStickerHtml(rec.level)}
      ${rec.v===2 && rec.act ? `<p class="muted">${esc(rec.act)}</p>` : ""}
      <div class="actions"><button class="btn" id="fdone">Болсон</button></div>
    </main>`);
  const back = fatBack(me()); $("#fdone").onclick = back; $("[data-hback]").onclick = back;
  window.scrollTo(0,0);
}
function infectForm(){
  const u = me(); if(!u || u.role!=="worker") return u? homeFor(u) : landing();
  const qs = surveyQs("infect");
  view(infectForm, false);
  const app = mount(`
    ${appbar("Гэдэсний халдварт өвчнийг тандах", esc(u.name), true)}
    <main class="fwrap">
      <p class="muted">ГХӨ-г эрт илрүүлэх, халдвар дамжихаас сэргийлэх зорилготой.</p>
      <div class="lockgrid two">
        <div class="cell">Овог нэр<b>${esc(u.name)}</b></div>
        <div class="cell">SAP / алба<b>${esc(u.sap)} · ${esc(albaN(u.alba))}</b></div>
      </div>
      <label class="f" for="arrive">Ээлжинд ирэх огноо (заавал биш)</label>
      <input type="date" id="arrive" value=""/>
      ${qs.map(q=>`<div class="qcard" id="${q.id}"><h3>${esc(q.title)}</h3>${q.sub?`<p class="muted">${esc(q.sub)}</p>`:""}
        <div class="opts ${q.opts.length===3?"":"two"}" role="radiogroup">${q.opts.map(o=>`<button type="button" class="opt" role="radio">${esc(o.t)}</button>`).join("")}</div></div>`).join("")}
      <div class="actions"><button class="btn" id="send">${ic("send")} Илгээх</button>
      <button class="btn ghost" id="back">Буцах</button></div>
    </main>`);
  bindOpts(app);
  $("#back").onclick = workerHome; $("[data-hback]").onclick = workerHome;
  $("#send").onclick = ()=>{
    if(qs.some(q=>!optVal(q.id))){ toast("Бүх асуултыг хариулна уу"); return; }
    const id = uid();
    const ans = qs.map(q=>({q:q.title, a:optVal(q.id)}));
    const flag = infectNeedsReview(ans, qs);
    const upd = {["infect/"+id]: {id, sap:u.sap, name:u.name, alba:albaN(u.alba), date:today(), ts:Date.now(), ...($("#arrive").value?{arrive:$("#arrive").value}:{}),
      ans, verdict: flag ? "huleegdej" : "orjbolno", ...(flag?{flag:true}:{})}};
    if(flag){
      const yes = ans.filter(a=>a.a==="Тийм").map(a=>a.q).slice(0,2);
      upd["notifs/inf_"+id] = {id:"inf_"+id, type:"infect", level:"infect", ts:Date.now(),
        title: "Халдварын асуумж — Тийм хариулт", body: (u.name+" · "+(yes[0]||"шалгах")).slice(0,160),
        alba: albaN(u.alba), ref:id, by:u.name, bySap:u.sap};
    }
    write(upd);
    toast(flag ? "Илгээгдлээ. Үр дүнг аюулгүй ажиллагаа, эрүүл ахуйч гаргана." : "Илгээгдлээ.");
    workerHome();
  };
}
/* v19: Нойрны чанарын судалгаа — ажилтан хүссэн үедээ бөглөнө; аюулгүй ажиллагаа, эрүүл ахуйч бүгдийг харна */
const SLEEP_Q = {bed:"Та өнгөрсөн шөнө хэдэн цагт унтаж амарсан бэ?", wake:"Та өглөө хэдэн цагт сэрсэн бэ?", hours:"Та хэдэн цаг унтаж амарсан бэ?",
  bf:"Та өглөөний цайнд орсон уу?", food:"Хэрэв орсон бол юу иддэг вэ?", reason:"Хэрэв ороогүй бол яагаад ороогүй вэ?"};
const SLEEP_REASONS = ["Нойроо дийлдэггүй","Тойруу замаар хол явдаг","Угаасаа ордоггүй"];
/* v26: Нойрны судалгаанд ажлын байр (заавал) — хуучин бичлэгт «—» */
const SLEEP_LOCS = ["Оюут бар","Манлай бар","Оффис"];
const sleepLoc = x => (x && SLEEP_LOCS.includes(x.loc)) ? x.loc : "—";
function sleepHours(bed, wake){
  const m = t=>{ const r=/^(\d{1,2}):(\d{2})$/.exec(t||""); return r? (+r[1])*60 + (+r[2]) : null; };
  const a=m(bed), b=m(wake); if(a==null || b==null) return null;
  return Math.round(((b - a + 1440) % 1440) / 6) / 10;   // шөнө дундыг давна; 0.1 цагийн нарийвчлал
}
function sleepForm(){
  const u = me(); if(!u || u.role!=="worker") return u? homeFor(u) : landing();
  view(sleepForm, false);
  const app = mount(`
    ${appbar("Нойрны чанарын судалгаа", esc(u.name), true)}
    <main class="fwrap" id="sleepf">
      <div class="lockgrid two">
        <div class="cell">Овог нэр<b>${esc(u.name)}</b></div>
        <div class="cell">SAP / алба<b>${esc(u.sap)} · ${esc(albaN(u.alba))}</b></div>
      </div>
      <div class="qcard" id="s-loc"><h3>Ажлын байр <span class="req">*</span></h3>
        <div class="opts one" role="radiogroup">${SLEEP_LOCS.map(o=>`<button type="button" class="opt" role="radio">${esc(o)}</button>`).join("")}</div></div>
      <div class="qcard"><h3>1. ${esc(SLEEP_Q.bed)}</h3><input type="time" id="s-bed" aria-label="Унтсан цаг"/></div>
      <div class="qcard"><h3>2. ${esc(SLEEP_Q.wake)}</h3><input type="time" id="s-wake" aria-label="Сэрсэн цаг"/></div>
      <div class="qcard"><h3>3. ${esc(SLEEP_Q.hours)}</h3><p class="muted">1, 2-р асуултаас автоматаар бодогдоно, засаж болно.</p>
        <input type="number" id="s-hours" min="0" max="24" step="0.1" inputmode="decimal" placeholder="Цаг" aria-label="Унтсан хугацаа (цаг)"/></div>
      <div class="qcard" id="s-bf"><h3>4. ${esc(SLEEP_Q.bf)}</h3>
        <div class="opts two" role="radiogroup"><button type="button" class="opt" role="radio">Тийм</button><button type="button" class="opt" role="radio">Үгүй</button></div></div>
      <div class="qcard" id="s-foodq" hidden><h3>5. ${esc(SLEEP_Q.food)}</h3><input type="text" id="s-food" maxlength="200" placeholder="Жишээ: талх, сүүтэй цай"/></div>
      <div class="qcard" id="s-reason" hidden><h3>6. ${esc(SLEEP_Q.reason)}</h3>
        <div class="opts one" role="radiogroup">${SLEEP_REASONS.map(o=>`<button type="button" class="opt" role="radio">${esc(o)}</button>`).join("")}</div></div>
      <div class="actions"><button class="btn" id="send">${ic("send")} Илгээх</button>
      <button class="btn ghost" id="back">Буцах</button></div>
    </main>`);
  bindOpts(app);
  const optClick = app.onclick;
  const sync = ()=>{ const bf = optVal("s-bf"); $("#s-foodq").hidden = bf!=="Тийм"; $("#s-reason").hidden = bf!=="Үгүй"; };
  app.onclick = e=>{ optClick(e); sync(); };
  const hrs = $("#s-hours");
  hrs.oninput = ()=>{ hrs.dataset.touched = hrs.value ? "1" : ""; };
  const auto = ()=>{ if(hrs.dataset.touched) return; const h = sleepHours($("#s-bed").value, $("#s-wake").value); if(h!=null) hrs.value = h; };
  $("#s-bed").onchange = auto; $("#s-wake").onchange = auto; $("#s-bed").oninput = auto; $("#s-wake").oninput = auto;
  $("#back").onclick = workerHome; $("[data-hback]").onclick = workerHome;
  $("#send").onclick = ()=>{
    const bed=$("#s-bed").value, wake=$("#s-wake").value, h=parseFloat(hrs.value), bf=optVal("s-bf"), loc=optVal("s-loc")||"";
    if(!SLEEP_LOCS.includes(loc)){ toast("Ажлын байраа сонгоно уу"); $("#s-loc").scrollIntoView({block:"center"}); return; }
    if(!bed || !wake){ toast("Унтсан, сэрсэн цагаа оруулна уу"); return; }
    if(!(h>=0 && h<=24)){ toast("Унтсан хугацааг (0-24 цаг) оруулна уу"); return; }
    if(!bf){ toast("4-р асуултад хариулна уу"); return; }
    const food = $("#s-food").value.trim(), reason = optVal("s-reason");
    if(bf==="Тийм" && !food){ toast("Юу иддэгээ бичнэ үү"); return; }
    if(bf==="Үгүй" && !reason){ toast("Ороогүй шалтгаанаа сонгоно уу"); return; }
    const id = uid(), hours = Math.round(h*10)/10;
    const rec = {id, sap:u.sap, name:u.name, alba:albaN(u.alba), loc, date:today(), ts:Date.now(), bed, wake, hours, bf,
      ...(bf==="Тийм"?{food}:{reason}),
      ans:[{q:"Ажлын байр",a:loc},{q:SLEEP_Q.bed,a:bed},{q:SLEEP_Q.wake,a:wake},{q:SLEEP_Q.hours,a:hours+" цаг"},{q:SLEEP_Q.bf,a:bf},
        bf==="Тийм"?{q:SLEEP_Q.food,a:food}:{q:SLEEP_Q.reason,a:reason}]};
    write({["sleep/"+id]: rec});
    toast("Илгээгдлээ. Баярлалаа.");
    workerHome();
  };
}
let SLF = {who:"", from:"", to:"", bf:"", loc:""};
function sleepListPage(){
  if(!requireRole("hygiene","manager")) return;
  view(sleepListPage, true);
  const all=list("sleep").sort((a,b)=>byNew(a,b) || (b.ts||0)-(a.ts||0));
  const people=[...new Map(all.map(x=>[x.sap, x.name||x.sap])).entries()].sort((a,b)=>String(a[1]).localeCompare(String(b[1])));
  const f=all.filter(x=>(!SLF.who||x.sap===SLF.who) && (!SLF.from||(x.date||"")>=SLF.from) && (!SLF.to||(x.date||"")<=SLF.to) && (!SLF.bf||x.bf===SLF.bf) && (!SLF.loc||sleepLoc(x)===SLF.loc));
  const dept=x=>{ const w=(DB.users||{})[keyOf(x.sap)]; return albaN(x.alba||(w&&w.alba)); };
  const avg = f.filter(x=>typeof x.hours==="number"); const avgH = avg.length ? Math.round(avg.reduce((s,x)=>s+x.hours,0)/avg.length*10)/10 : null;
  const app = mount(shell("нойр", `${phead("Нойрны чанарын судалгаа", "Хэн, хэзээ, юу гэж бөглөснийг харна.")}
    <div class="card filters noprint" id="slfilt"><div class="frow">
      <select id="slwho" aria-label="Ажилтан"><option value="">Бүх ажилтан</option>${people.map(([s,n])=>`<option value="${esc(s)}" ${SLF.who===s?"selected":""}>${esc(n)} (${esc(s)})</option>`).join("")}</select>
      <select id="slbf" aria-label="Өглөөний цай"><option value="">Өглөөний цай: бүгд</option>${["Тийм","Үгүй"].map(l=>`<option ${SLF.bf===l?"selected":""}>${l}</option>`).join("")}</select>
      <select id="slloc" aria-label="Ажлын байр"><option value="">Ажлын байр: бүгд</option>${[...SLEEP_LOCS,"—"].map(l=>`<option value="${esc(l)}" ${SLF.loc===l?"selected":""}>${l==="—"?"Тодорхойгүй (хуучин)":esc(l)}</option>`).join("")}</select>
      <label class="fdate">Эхлэх <input type="date" id="slfrom" value="${esc(SLF.from)}"/></label>
      <label class="fdate">Дуусах <input type="date" id="slto" value="${esc(SLF.to)}"/></label>
      <button class="btn ghost sm" id="slclr">Цэвэрлэх</button></div>
      <p class="muted" id="slcnt">${f.length} / ${all.length} бүртгэл${avgH!=null?` · Дундаж нойр: ${avgH} цаг`:""}</p></div>
    <div class="card sltw">
    ${tbl(["Ажилтан / огноо","Ажлын байр","Нойр","Өглөөний цай"], f.map(x=>`<tr><td><b>${esc(x.name||"")}</b><br><small class="muted">${esc(x.sap)} · ${esc(dept(x))}<br>${esc(x.date)}</small></td><td class="slloc">${esc(sleepLoc(x))}</td><td>${esc(x.bed||"?")}–${esc(x.wake||"?")}<br>${x.hours!=null?`<b class="${x.hours<6?"bad":""}">${esc(x.hours)} цаг</b>`:"—"}</td><td>${x.bf==="Тийм"?'<span class="badge b-ok">Тийм</span>':x.bf==="Үгүй"?'<span class="badge b-wait">Үгүй</span>':"—"}<br><small>${esc(x.bf==="Тийм"?(x.food||""):(x.reason||""))}</small></td></tr>`), all.length?"Шүүлтэд тохирох бүртгэл алга":"Нойрны судалгаа бөглөөгүй байна")}</div>`));
  bindNav(app);
  const upd=()=>{ SLF={who:$("#slwho").value, bf:$("#slbf").value, loc:$("#slloc").value, from:$("#slfrom").value, to:$("#slto").value}; sleepListPage(); };
  ["#slwho","#slbf","#slloc","#slfrom","#slto"].forEach(k=>$(k).onchange=upd);
  $("#slclr").onclick=()=>{ SLF={who:"",from:"",to:"",bf:"",loc:""}; sleepListPage(); };
}
let surveyDraft = null;
function surveyEditPage(kind){
  const hyg = requireRole("hygiene"); if(!hyg) return;
  if(!surveyDraft || surveyDraft.kind!==kind) surveyDraft = {kind, qs: surveyQs(kind)};
  const back = kind==="infect" ? infectListPage : fatigueListPage;
  view(()=>surveyEditPage(kind), false);
  const scored = kind==="fatigue";
  const qs = surveyDraft.qs;
  const app = mount(`
    ${appbar(kind==="fatigue"?"Ядаргааны асуулт":"Халдварын асуулт", "Аюулгүй ажиллагаа, эрүүл ахуйч засаж янзална. Ажилтан шинэ асуумж дээр үүнийг бөглөнө.", true)}
    <main class="fwrap">
      <p class="muted">${scored?"Сонголт бүрийн оноо нийлж түвшин гарна. Эхний сонголт бага оноотой байх нь тохиромжтой.":"Асуулт, сонголтын текст. Үр дүнг (орж болно / оруулахгүй) жагсаалтаас гаргана."}</p>
      ${qs.map((q,i)=>`<div class="card" data-qi="${i}">
        <div class="row-between"><b>Асуулт ${i+1}</b><span>
          <button type="button" class="btn ghost sm" data-up="${i}" ${i?"":"disabled"}>↑</button>
          <button type="button" class="btn ghost sm" data-down="${i}" ${i<qs.length-1?"":"disabled"}>↓</button>
          <button type="button" class="btn ghost sm" data-delq="${i}">Устгах</button>
        </span></div>
        <label class="f">Асуулт</label><textarea data-title="${i}" rows="2">${esc(q.title)}</textarea>
        <label class="f">Тайлбар (заавал биш)</label><input data-sub="${i}" value="${esc(q.sub||"")}"/>
        <label class="f">Сонголт</label>
        ${q.opts.map((o,j)=>`<div class="g2" style="margin-bottom:8px">
          <input data-opt="${i}" data-j="${j}" value="${esc(o.t)}" placeholder="Сонголт"/>
          ${scored?`<input type="number" min="0" max="20" data-sc="${i}" data-j="${j}" value="${Number(o.s)||0}" aria-label="Оноо"/>`:""}
        </div>`).join("")}
        <button type="button" class="btn ghost sm" data-addo="${i}">${ic("plus","sm")} Сонголт нэмэх</button>
      </div>`).join("")}
      <div class="actions">
        <button class="btn" id="ssave">${ic("plus")} Хадгалах</button>
        <button class="btn ghost" id="sadd">Асуулт нэмэх</button>
        <button class="btn ghost" id="sreset">Анхны асуулт</button>
        <button class="btn ghost" id="sback">Буцах</button>
      </div>
    </main>`);
  const pull = ()=>{
    qs.forEach((q,i)=>{
      const t = document.querySelector(`[data-title="${i}"]`);
      const sub = document.querySelector(`[data-sub="${i}"]`);
      if(t) q.title = t.value.trim();
      if(sub) q.sub = sub.value.trim();
      q.opts.forEach((o,j)=>{
        const inp = document.querySelector(`[data-opt="${i}"][data-j="${j}"]`);
        const sc = document.querySelector(`[data-sc="${i}"][data-j="${j}"]`);
        if(inp) o.t = inp.value.trim();
        if(sc) o.s = Math.max(0, Math.min(20, +sc.value||0));
      });
    });
  };
  app.onclick = e=>{
    const up = e.target.closest("[data-up]");
    const dn = e.target.closest("[data-down]");
    const del = e.target.closest("[data-delq]");
    const addo = e.target.closest("[data-addo]");
    if(!(up||dn||del||addo)) return;
    pull();
    if(up){ const i=+up.dataset.up; if(i>0){ const [q]=qs.splice(i,1); qs.splice(i-1,0,q); } }
    if(dn){ const i=+dn.dataset.down; if(i<qs.length-1){ const [q]=qs.splice(i,1); qs.splice(i+1,0,q); } }
    if(del){ if(qs.length<=1){ toast("Дор хаяж 1 асуулт үлдэнэ"); return; } qs.splice(+del.dataset.delq,1); }
    if(addo){ const q=qs[+addo.dataset.addo]; if(q.opts.length>=8){ toast("Сонголт 8-аас ихгүй"); return; } q.opts.push({t:"", s:q.opts.length}); }
    surveyEditPage(kind);
  };
  $("#sback").onclick = ()=>{ surveyDraft=null; back(); };
  $("[data-hback]").onclick = ()=>{ surveyDraft=null; back(); };
  $("#sadd").onclick = ()=>{ pull(); if(qs.length>=20){ toast("Асуулт 20-оос ихгүй"); return; } qs.push({id:"q"+uid().slice(0,6), title:"", sub:"", opts:[{t:"Тийм",s:0},{t:"Үгүй",s:1}]}); surveyEditPage(kind); };
  $("#sreset").onclick = ()=>{ if(!confirm("Анхны асуулт руу буцаах уу? Хадгалаагүй засвар устана.")) return; surveyDraft={kind, qs:surveyDefaults(kind)}; surveyEditPage(kind); };
  $("#ssave").onclick = ()=>{
    pull();
    if(qs.some(q=>!q.title || q.opts.filter(o=>o.t).length<2)){ toast("Асуулт бүр тексттэй, дор хаяж 2 сонголттой байна"); return; }
    qs.forEach(q=>{ q.opts = q.opts.filter(o=>o.t); });
    write({["settings/surveys/"+kind]: surveyPack(qs)});
    surveyDraft = null;
    toast("Асуулт хадгаллаа");
    back();
  };
}

let hazardPics = [];
/* OT-03-FRM-0001-D «Record an observed hazard checklist v2.0» — бүтэц */
const HZ_FORM_CODE = "OT-03-FRM-0001-D-Record an observed hazard checklist_v2.0";
const HZ_TYPES = [["Эрүүл мэнд","Health"],["Аюулгүй ажиллагаа","Safety"],["Байгаль орчин","Environment"],["Аюулгүй байдал","Security"]];
/* Цаасан хуудсын 4 баганат сүлжээ (null = цаасан дээрх шошгогүй хоосон нүд) */
const HZ_GRID = [
  [["Бодисууд","Substances"],["Байгаль орчин Эко систем","Natural environment / Ecosystem"],["Хувийн/Зан чанарын","Personal / Behavioral"],["Дулаан/Гал/Тэсэлгээ","Thermal/ Fire/ Explosion"]],
  [["Биологийн","Biological"],["Эргономик","Ergonomics"],["Даралт","Pressure"],["Гадны аюулууд","External Threats"]],
  [["Цаг уур/Байгалийн үзэгдлүүд","Climatic / Natural Events"],null,null,["Бохир/Хаягдал","Waste"]],
  [["Машин/Тээврийн хэрэгсэл","Vehicles / transportation"],["Гэрэл","Lighting"],["Дуу чимээ/Доргион, чичиргээ","Sound / Vibration"],["Ажлын орчин","Work Environment"]],
  [["Цахилгаан / Соронзон орон","Electric / Magnetic"],["Механик","Mechanical"],["Нийгэм / Соёлын","Social / Cultural"],null]
];
const HZ_CLS = HZ_GRID.flat().filter(Boolean);
const HZ_RISK = [["Бага","Low"],["Дунд зэрэг","Moderate"],["Их","High"],["Маш их","Critical"]];
/* Хуучин (v1 маягт) утгуудыг шинэ шошго руу */
const HZ_CLS_OLD = {"Бодис":"Бодисууд","Цаг агаарын":"Цаг уур/Байгалийн үзэгдлүүд","Тээврийн хэрэгсэл":"Машин/Тээврийн хэрэгсэл","Цахилгаан":"Цахилгаан / Соронзон орон",
  "Байгалийн орчин":"Байгаль орчин Эко систем","Байгаль орчин / эко систем":"Байгаль орчин Эко систем","Гэрэлтүүлэг":"Гэрэл","Хувь хүний":"Хувийн/Зан чанарын","Дуу чимээ":"Дуу чимээ/Доргион, чичиргээ",
  "Дулаан":"Дулаан/Гал/Тэсэлгээ","Гадаа аюул":"Гадны аюулууд","Хог хаягдал":"Бохир/Хаягдал"};
function normHazard(x){
  x = x || {};
  let types = arr(x.types);
  if(x.form!=="OT-03-v2"){   // хуучин маягт: "Аюулгүй байдал"=Safety, "Хамгаалалт"=Security байсан
    types = types.map(t=> t==="Аюулгүй байдал" ? "Аюулгүй ажиллагаа" : t==="Хамгаалалт" ? "Аюулгүй байдал" : t);
  }
  const cls = arr(x.cls).map(c=> HZ_CLS_OLD[c] || c);
  const status = hzSt(x.status);
  return {...x, types, cls, status, alba: x.alba ? albaN(x.alba) : albaOf(x.area)};
}
const hzMark = on => on ? "☒" : "☐";
/* Аюулын хяналт: төлөв, хариуцагч, хугацаа, түүх */
/* v27: зөвхөн 2 төлөв. Хуучин хаагдсан төлөв (Хаасан/Шийдсэн/Шийдвэрлэсэн) → «Аюулыг бүрэн хаасан»,
   бусад бүгд (Шинэ, Хийгдэж буй, Шалгаж байна…) → «…хүлээгдэж байгаа». Шинэ бүртгэл дүрмийн дагуу "Шинэ"-ээр үүснэ. */
const HZ_PEND = "Хяналтын арга хэмжээ авсан (хүлээгдэж байгаа)", HZ_DONE = "Аюулыг бүрэн хаасан";
const HZ_ST = [HZ_PEND, HZ_DONE];
const HZ_ST_CLOSED = new Set([HZ_DONE,"Хаасан","Шийдсэн","Шийдвэрлэсэн"]);
const hzSt = s => HZ_ST_CLOSED.has(s) ? HZ_DONE : HZ_PEND;
const HZ_OPEN = s => hzSt(s)!==HZ_DONE;
const isPastHz = x => !!(x && (x.via==="past" || x.past===true || x.form==="past-v34"));
const HZ_HIGH = r => r==="Их" || r==="Маш их";
/* Газрын нэрнээс алба: «оффис» → Оффис, «баар»/«бар» гэсэн үг → Бар, бусад → "" (бүх ахлахад харагдана) */
const albaOf = area => { const s = String(area||""); return /оффис/i.test(s) ? "Оффис" : /баар|(^|[\s,.;:\/()-])бар($|[\s,.;:\/()-])/i.test(s) ? "Бар" : ""; };
const hzOverdue = x => !!(x.due && x.due < today() && HZ_OPEN(x.status));
function hazardForm(opts){
  opts = opts || {};
  const pastMode = !!(opts.past || opts.mode==="past");
  const editId = pastMode && opts.id ? opts.id : null;
  if(pastMode){
    const hu = requireRole("hygiene"); if(!hu) return;
  }
  const rawEdit = editId ? DB.hazards[editId] : null;
  if(editId && !rawEdit){ toast("Олдсонгүй"); return hazardListPage(); }
  const xEdit = rawEdit ? normHazard(rawEdit) : null;
  if(xEdit && !isPastHz(xEdit)){ toast("Зөвхөн өмнөх бүртгэлийг засна"); return hazardListPage(); }

  hazardPics = [];
  const preArea = (!pastMode && typeof opts.area==="string") ? opts.area.slice(0,120) : null;
  view(()=>hazardForm(opts), false);
  const u = me();
  const back = ()=> pastMode ? hazardListPage() : (u? homeFor(u) : landing());
  const people = pastMode ? users().filter(w=>w.role==="worker"||w.role==="supervisor").sort((a,b)=>a.name.localeCompare(b.name)) : [];
  const areaVal = xEdit ? (xEdit.area||"") : (preArea!=null&&preArea!==""?preArea:(pastMode?"":(albaN(u?.alba)||"")));
  const dateVal = xEdit ? (xEdit.date||today()) : today();
  const repVal = xEdit ? (xEdit.reporter||"") : (pastMode?"":(u?.name||""));
  const revVal = xEdit ? (xEdit.reviewer||"") : (pastMode?(u?.name||""):"");
  const accVal = xEdit ? (xEdit.acc||"") : "";
  const detVal = xEdit ? (xEdit.det||"") : "";
  const actVal = xEdit ? (xEdit.act||"") : "";
  const bySapVal = xEdit ? (xEdit.bySap||"") : "";
  const lbl = (mn,en,forId)=>`<label class="otl" ${forId?`for="${forId}"`:""}><b>${esc(mn)}</b>${en?`<i>${esc(en)}</i>`:""}</label>`;
  const chk = (name,[mn,en],type="checkbox",on=false)=>`<label class="otc"><input type="${type}" name="${name}" value="${esc(mn)}" ${on?"checked":""}/><span><b>${esc(mn)}</b><i>${esc(en)}</i></span></label>`;
  const app = mount(`
    <div class="otpage">
      <div class="otband"><div><h1>АЮУЛЫГ МЭДЭЭЛЭХ ХУУДАС</h1><h2>RECORD AN OBSERVED HAZARD</h2></div><img src="/logo.png" alt="Ерөө говь ХХК"/></div>
      ${pastMode?`<div class="pastbanner noprint"><span class="tagp past">Өмнөх бүртгэл</span>
        <span>Сайтгүй үеийн аюул — огноо болон мэдээлэгч ажилтныг сонгоно. Маягт нь энгийн аюулын мэдээлэлтэй ижил.</span></div>`:""}
      <form id="hzf" novalidate>
      ${pastMode?`<div class="otbar big"><b>ӨМНӨХ БҮРТГЭЛ</b><span>PAST ENTRY</span></div>
      <div class="otgrid">
        <div class="otrow">${lbl("Аюулыг олж ажигласан огноо:","Date observed","hdate")}
          <div class="otv"><input type="date" id="hdate" value="${esc(dateVal)}" max="${today()}" required/></div></div>
        <div class="otrow">${lbl("Аюулыг мэдээлсэн ажилтан (SAP):","Reporting employee","hsap")}
          <div class="otv"><select id="hsap" required><option value="">— Сонгоно уу —</option>
            ${people.map(w=>`<option value="${esc(w.sap)}" ${bySapVal===w.sap?"selected":""}>${esc(w.name)} (${esc(w.sap)}) · ${esc(albaN(w.alba)||"—")}</option>`).join("")}
          </select></div></div>
      </div>`:""}
      <div class="otbar big"><b>ЕРӨНХИЙ МЭДЭЭЛЭЛ</b><span>HAZARD HEADER</span></div>
      <div class="otgrid">
        <div class="otrow full">${lbl("Аюулыг харсан газар, харъяа хэлтэс:","What work area was the hazard observed in?","area")}
          <div class="otv"><input id="area" list="albaList" maxlength="120" required value="${esc(areaVal)}" placeholder="Жишээ: Бар, гал тогоо"/>
          ${preArea?`<small class="qrnote">${ic("qr","sm")} QR кодоор нээсэн — газар бөглөгдсөн</small>`:""}
          <datalist id="albaList">${ALBA.map(a=>`<option value="${esc(a)}">`).join("")}</datalist></div></div>
        ${pastMode?"":`<div class="otrow">${lbl("Аюулыг олж ажигласан огноо:","","hdate")}<div class="otv"><input type="date" id="hdate" value="${esc(dateVal)}" max="${today()}" required/></div></div>`}
        <div class="otrow">${lbl("Аюулыг хянаж бууруулах ажлыг хариуцах хэлтэс:","What part of the organisation is accountable for the hazard?","acc")}<div class="otv"><input id="acc" maxlength="120" value="${esc(accVal)}"/></div></div>
        <div class="otrow">${lbl("Аюулыг мэдээлсэн хүн:","Hazard Reporter:","rep")}<div class="otv"><input id="rep" maxlength="120" value="${esc(repVal)}" placeholder="Нэр, албан тушаал" ${pastMode?"readonly":""}/></div></div>
        <div class="otrow">${lbl("Аюулыг хянаж , судласан хүн (ахлах ажилтан):","Hazard Reviewer:","rev")}<div class="otv"><input id="rev" maxlength="120" value="${esc(revVal)}" placeholder="Нэр, албан тушаал"/></div></div>
      </div>
      <div class="otbar"><b>АЮУЛЫН ТАЙЛБАР</b><span>HAZARD DESCRIPTION</span></div>
      <div class="otgrid">
        <div class="otrow full">${lbl("Аюулын төрөл","What type of hazard did you observe?")}
          <div class="otv otchecks c3" id="types">${[HZ_TYPES[0],HZ_TYPES[1],HZ_TYPES[2],null,HZ_TYPES[3],null].map(t=>t?chk("type",t,"checkbox", !!(xEdit&&(xEdit.types||[]).includes(t[0]))):'<div class="otc-empty"></div>').join("")}</div></div>
        <div class="otrow full">${lbl("Тухайн аюулыг аль ангилалд хамааруулах вэ?","What hazard type would you classify the hazard as?")}
          <div class="otv otchecks c4" id="cls">${HZ_GRID.flat().map(t=>t?chk("cls",t,"checkbox", !!(xEdit&&(xEdit.cls||[]).includes(t[0]))):'<div class="otc-empty"></div>').join("")}</div></div>
        <div class="otrow full">${lbl("Эрсдлийн түвшинг өөрийн сэтгэгдлээр илэрхийлнэ үү?","What is your impression of the risk?")}
          <div class="otv otchecks c4 risk" id="riskg">${HZ_RISK.map(t=>chk("risk",t,"radio", !!(xEdit&&xEdit.risk===t[0]))).join("")}</div></div>
        <div class="otrow full">${lbl("Харсан аюулаа дэлгэрэнгүй дүрсэлж бичнэ үү?","Record details of the hazard","det")}
          <div class="otv"><textarea id="det" maxlength="1000" rows="5" required placeholder="Аюулын байршил, нөхцөл, юу ажиглагдсаныг дэлгэрэнгүй бичнэ үү...">${esc(detVal)}</textarea></div></div>
        <div class="otrow full">${lbl("Авсан шуурхай арга хэмжээ","Were any immediate actions taken?","act")}
          <div class="otv"><textarea id="act" maxlength="1000" rows="4" placeholder="Аюулыг бууруулах эсвэл арилгахын тулд шууд юу хийсэн бэ?...">${esc(actVal)}</textarea></div></div>
      </div>
      <div class="otbar"><b>НЭМЭЛТ: ЗУРАГ</b><span>PHOTOS (2–8)</span></div>
      <label class="drop">${ic("camera")}<span>Зураг оруулах — багадаа 2, дээд тал нь 8 зураг (JPG/PNG)</span>
        <input type="file" id="pics" accept="image/*" multiple/></label>
      <div class="thumbs" id="thumbs"></div>
      <div id="hzerr" class="errtxt" role="alert"></div>
      <button class="btn" type="submit" id="send">${ic(pastMode?"check":"send")} ${pastMode?(editId?"Хадгалах":"Хадгалаад дараагийнх / Save & next"):"Илгээх / Submit"}</button>
      <p class="muted center">${pastMode?`Өмнөх бүртгэл · шилдэг самбарт огноогоор тоологдоно.${editId?"":" Хадгалсны дараа маягт цэвэрлэгдэнэ."}`:`${ic("lock","sm")} Таны мэдээлэл нууцлагдана.`}</p>
      <button class="btn ghost" type="button" id="back">${pastMode?"Жагсаалт руу":"Буцах"}</button>
      </form>
      <div class="otfoot"><b>Ерөө говь ХХК</b><span>PRINTED COPIES ARE UNCONTROLLED<br>${esc(HZ_FORM_CODE)}</span><span></span></div>
    </div>`);
  const drawThumbs = ()=> $("#thumbs").innerHTML = hazardPics.map((s,i)=>`<div class="th"><img src="${s}" alt=""><button type="button" data-rm="${i}" aria-label="Устгах">×</button></div>`).join("");
  $("#thumbs").onclick = e=>{ const b=e.target.closest("[data-rm]"); if(b){ hazardPics.splice(+b.dataset.rm,1); drawThumbs(); } };
  $("#pics").onchange = async e=>{
    for(const f of [...e.target.files]){
      if(hazardPics.length>=8){ toast("Дээд тал нь 8 зураг"); break; }
      if(!/^image\//.test(f.type)) continue;
      try{ hazardPics.push(await fileToData(f)); }catch(err){ console.warn(err); toast("Зураг уншиж чадсангүй"); }
    }
    e.target.value=""; drawThumbs();
  };
  // load existing photos when editing past
  if(editId){
    (async()=>{
      try{
        const ps = await getPhotos(editId);
        if(ps && ps.length){ hazardPics = ps.slice(0,8); drawThumbs(); }
      }catch(err){ console.warn(err); }
    })();
  }
  if(pastMode && $("#hsap")){
    $("#hsap").onchange = ()=>{
      const w=DB.users[keyOf($("#hsap").value)];
      if($("#rep")) $("#rep").value = w ? w.name : "";
    };
  }
  $("#back").onclick = back;
  app.onchange = app.oninput = ()=>{ const er=$("#hzerr"); if(er && er.textContent) er.textContent=""; };
  app.onsubmit = e=>{
    e.preventDefault();
    const vals = n => $$(`#hzf input[name="${n}"]:checked`).map(x=>x.value);
    const errs = [];
    if(pastMode){
      if(!$("#hdate").value) errs.push("Огноо");
      if($("#hdate").value && $("#hdate").value>today()) errs.push("Ирээдүйн огноо биш");
      if(!$("#hsap").value) errs.push("Мэдээлэгч ажилтан");
    }
    if(!$("#area").value.trim()) errs.push("Аюулыг харсан газар");
    if(!vals("type").length) errs.push("Аюулын төрөл");
    if(!vals("cls").length) errs.push("Аюулын ангилал");
    if(!vals("risk").length) errs.push("Эрсдлийн түвшин");
    if(!$("#det").value.trim()) errs.push("Аюулын дэлгэрэнгүй");
    if(hazardPics.length<2) errs.push("Багадаа 2 зураг");
    if(errs.length){ $("#hzerr").textContent = "Бөглөнө үү: "+errs.join(", "); $("#hzerr").scrollIntoView({block:"center"}); return; }
    const area=$("#area").value.trim(), risk=vals("risk")[0];
    const id = editId || uid();
    const prev = editId ? (DB.hazards[id]||{}) : {};
    let bySap = "", reporter = $("#rep").value.trim();
    if(pastMode){
      const w=DB.users[keyOf($("#hsap").value)]; if(!w){ toast("Ажилтан олдсонгүй"); return; }
      bySap = w.sap; reporter = w.name;
    }
    const rec = {
      ...prev,
      id, form:"OT-03-v2", area, alba:albaOf(area) || (pastMode && bySap ? albaN((DB.users[keyOf(bySap)]||{}).alba) : "") || prev.alba || "",
      date:$("#hdate").value||today(), acc:$("#acc").value.trim(), reporter, reviewer:$("#rev").value.trim(),
      types:vals("type"), cls:vals("cls"), risk, det:$("#det").value, act:$("#act").value,
      photoCount: hazardPics.length,
      created: prev.created || nowStr(),
      ts: prev.ts || Date.now()
    };
    if(pastMode){
      rec.via = "past"; rec.past = true;
      rec.bySap = bySap;
      rec.enteredBy = prev.enteredBy || (u?.name||"");
      rec.enteredBySap = prev.enteredBySap || (u?.sap||"");
      rec.enteredAt = prev.enteredAt || nowStr();
      if(editId){ rec.updatedAt = nowStr(); rec.updatedBy = u?.name||""; rec.status = prev.status ? hzSt(prev.status) : HZ_DONE; }
      else { rec.status = HZ_DONE; rec.closedAt = rec.date; }
    } else {
      rec.status = "Шинэ";
      if(preArea) rec.via = "qr";
    }
    const upd = { ["hazards/"+id]: rec, ["photos/"+id]: hazardPics.slice(0,8) };
    // past: no high-risk push notifs (historical)
    if(!pastMode && HZ_HIGH(risk)) upd["notifs/hz_"+id] = {id:"hz_"+id, type:"hazard", level: risk==="Маш их"?"critical":"high", ts:Date.now(),
      title: (risk==="Маш их"?"Маш их":"Их")+" эрсдэлтэй аюул: "+area.slice(0,80), body: $("#det").value.slice(0,160), alba: albaOf(area), ref:id,
      by: (u?.name || reporter || "Нэргүй").slice(0,80), bySap: u?.sap || ""};
    write(upd);
    if(pastMode){
      toast(editId ? "Заслаа" : "Хадгаллаа · дараагийн бүртгэл");
      if(editId) return hazardListPage();
      // consecutive: clear form, keep past mode
      hazardPics = []; drawThumbs();
      $("#area").value=""; $("#acc").value=""; $("#det").value=""; $("#act").value="";
      $("#rep").value=""; if($("#hsap")) $("#hsap").value="";
      $$('#hzf input[name="type"], #hzf input[name="cls"], #hzf input[name="risk"]').forEach(el=>el.checked=false);
      $("#hzerr").textContent="";
      $("#hdate").focus();
      return;
    }
    alert("Мэдэгдэл хүлээн авлаа.");
    back();
  };
}
/* Цаасан маягттай ижил хэвлэх хуудас (A4 босоо, 2 хуудас) */
async function hazardPrint(id){
  if(!requireRole("hygiene","supervisor","manager")) return;
  const raw = DB.hazards[id]; if(!raw){ toast("Олдсонгүй"); return; }
  const x = normHazard(raw);
  view(()=>hazardPrint(id), false);
  const has = (list,v)=>list.includes(v);
  const L = (mn,en)=>`<td class="pl"><b>${esc(mn)}</b>${en?`<i>${esc(en)}</i>`:""}</td>`;
  const opt = (on,[mn,en])=>`<div class="po"><span class="bx">${hzMark(on)}</span><div><b>${esc(mn)}</b><i>${esc(en)}</i></div></div>`;
  const band = `<div class="pband"><div><h1>АЮУЛЫГ МЭДЭЭЛЭХ ХУУДАС</h1><h2>RECORD AN OBSERVED HAZARD</h2></div><img src="/logo.png" alt="Ерөө говь ХХК"/></div>`;
  const foot = n=>`<div class="pfoot"><b>Ерөө говь ХХК</b><span>PRINTED COPIES ARE UNCONTROLLED<br>${esc(HZ_FORM_CODE)}</span><span>Page ${n} of 2</span></div>`;
  const app = mount(`
    <div class="printbar noprint"><button class="btn sm" id="pdl">${ic("download","sm")} PDF татах</button><button class="btn ghost sm" id="pp">${ic("printer","sm")} Хэвлэх (A4)</button><button class="btn ghost sm" id="pb">${ic("back","sm")} Аюулын жагсаалт</button></div>
    <div class="sheet-wrap"><div class="hzsheet">
      <section class="ppage">${band}
        <table class="pt"><colgroup><col style="width:24%"/><col style="width:26%"/><col style="width:24%"/><col style="width:26%"/></colgroup>
          <tr class="pbar big"><td colspan="4"><b>ЕРӨНХИЙ МЭДЭЭЛЭЛ</b><span>HAZARD HEADER</span></td></tr>
          <tr>${L("Аюулыг харсан газар, харъяа хэлтэс:","What work area was the hazard observed in?")}<td colspan="3" class="pv">${esc(x.area||"")}</td></tr>
          <tr>${L("Аюулыг олж ажигласан огноо:","")}<td class="pv">${esc(x.date||"")}</td>${L("Аюулыг хянаж бууруулах ажлыг хариуцах хэлтэс:","What part of the organisation is accountable for the hazard?")}<td class="pv">${esc(x.acc||"")}</td></tr>
          <tr>${L("Аюулыг мэдээлсэн хүн:","Hazard Reporter:")}<td class="pv">${esc(x.reporter||"")}</td>${L("Аюулыг хянаж , судласан хүн (ахлах ажилтан):","Hazard Reviewer:")}<td class="pv">${esc(x.reviewer||"")}</td></tr>
          <tr class="pbar"><td colspan="4"><b>АЮУЛЫН ТАЙЛБАР</b><span>HAZARD DESCRIPTION</span></td></tr>
          <tr>${L("Аюулын төрөл","What type of hazard did you observe?")}<td colspan="3" class="pv"><div class="pg g3">
            ${opt(has(x.types,HZ_TYPES[0][0]),HZ_TYPES[0])}${opt(has(x.types,HZ_TYPES[1][0]),HZ_TYPES[1])}${opt(has(x.types,HZ_TYPES[2][0]),HZ_TYPES[2])}<div></div>${opt(has(x.types,HZ_TYPES[3][0]),HZ_TYPES[3])}<div></div></div></td></tr>
          <tr>${L("Тухайн аюулыг аль ангилалд хамааруулах вэ?","What hazard type would you classify the hazard as?")}<td colspan="3" class="pv"><div class="pg g4">
            ${HZ_GRID.flat().map(c=> c? opt(has(x.cls,c[0]),c) : `<div class="po"><span class="bx">☐</span><div></div></div>`).join("")}</div></td></tr>
          <tr>${L("Эрсдлийн түвшинг өөрийн сэтгэгдлээр илэрхийлнэ үү?","What is your impression of the risk?")}<td colspan="3" class="pv"><div class="pg g4 risk">
            ${HZ_RISK.map(r=>`<div class="po"><span class="bx">${hzMark(x.risk===r[0])}</span><div>${esc(r[0])} / <i class="in">${esc(r[1])}</i></div></div>`).join("")}</div></td></tr>
          <tr class="tall">${L("Харсан аюулаа дэлгэрэнгүй дүрсэлж бичнэ үү?","Record details of the hazard")}<td colspan="3" class="pv hzdcell"><div class="hzdbox"><div class="txt" id="hzdtx">${esc(x.det||"")}</div><div class="hzdph" id="hzdph"></div></div></td></tr>
        </table>${foot(1)}
      </section>
      <section class="ppage">${band}
        <table class="pt"><colgroup><col style="width:24%"/><col/></colgroup>
          <tr class="tall2">${L("Авсан шуурхай арга хэмжээ","Were any immediate actions taken?")}<td class="pv txt">${esc(x.act||"")}</td></tr>
        </table>
        <div class="pphotos" id="pph"></div>
        ${foot(2)}
      </section>
    </div></div>`);
  const fit = ()=>{ const sh=$(".hzsheet"); if(!sh) return; const z=Math.min(1,(window.innerWidth-24)/794); sh.style.zoom = z<1? z.toFixed(3) : ""; };
  fit(); window.onresize = fit;
  $("#pp").onclick = ()=>window.print();
  $("#pb").onclick = hazardListPage;
  $("#pdl").onclick = ()=>hazardPdf(x);
  const ps = await getPhotos(id);
  hzPlacePhotos(ps);
}
/* Зургийг «дэлгэрэнгүй» нүдэнд тайлбарын доор багтааж байрлуулна (нүдний өндөр хэвээр); багтахгүй үлдсэнийг 2-р хуудасны хавсралтад */
function hzPlacePhotos(ps){
  const box=$(".hzdbox"), tx=$("#hzdtx"), cell=$("#hzdph"), el=$("#pph");
  if(!box || !cell) return;
  const GAP=4, MINH=50, MAXH=170;
  const W=box.clientWidth, avail=box.clientHeight-tx.offsetHeight-(tx.textContent.trim()?6:0);
  const fit = k=>{ let best=0, bc=1; for(let c=1;c<=k;c++){ const r=Math.ceil(k/c); const h=Math.min(MAXH,(avail-GAP*(r-1))/r,((W-GAP*(c-1))/c)*3/4); if(h>best){ best=h; bc=c; } } return {h:Math.floor(best), c:bc}; };
  let k=ps.length, f=fit(k);
  while(k>0 && f.h<MINH){ k--; f=k?fit(k):f; }
  const inCell=ps.slice(0,k), rest=ps.slice(k);
  cell.style.marginTop = (k && tx.textContent.trim()) ? "6px" : "";
  cell.innerHTML = inCell.map(p=>`<img src="${esc(p)}" alt="" style="width:${Math.floor(f.h*4/3)}px;height:${f.h}px"/>`).join("");
  if(el) el.innerHTML = rest.length ? `<div class="pphead">Хавсралт: нэмэлт зураг (${rest.length})</div><div class="ppgrid">${rest.slice(0,8).map(p=>`<img src="${esc(p)}" alt=""/>`).join("")}</div>` : "";
}
/* Хэвлэх хуудсыг (2 × A4) яг харагдаж буйгаар нь PDF файл болгон татах */
const loadJs = src => new Promise((ok,no)=>{ if(document.querySelector(`script[src="${src}"]`)) return ok(); const s=document.createElement("script"); s.src=src; s.onload=ok; s.onerror=()=>no(new Error("load "+src)); document.head.appendChild(s); });
async function hazardPdf(x){
  const b=$("#pdl"); if(b){ b.disabled=true; b.textContent="PDF бэлдэж байна…"; }
  const sh=$(".hzsheet"), z=sh?sh.style.zoom:"";
  try{
    await loadJs("https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js");
    await loadJs("https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js");
    if(sh) sh.style.zoom="";
    await Promise.all($$(".hzsheet img").map(i=>i.complete?0:new Promise(r=>{ i.onload=i.onerror=r; })));
    const pdf = new window.jspdf.jsPDF({unit:"mm", format:"a4", orientation:"portrait", compress:true});
    const pages = $$(".hzsheet .ppage");
    for(let i=0;i<pages.length;i++){
      const c = await window.html2canvas(pages[i], {scale:2, backgroundColor:"#fff", useCORS:true, logging:false, windowWidth:900});
      if(i) pdf.addPage();
      pdf.addImage(c.toDataURL("image/jpeg",0.92), "JPEG", 0, 0, 210, 297);
    }
    pdf.save(`Aiuul_${String(x.date||today())}_${String(x.id||"").slice(-6)}.pdf`);
  }catch(err){ console.warn(err); toast("PDF үүсгэж чадсангүй — «Хэвлэх» → «Save as PDF» ашиглана уу"); }
  finally{ if(sh) sh.style.zoom=z; const bb=$("#pdl"); if(bb){ bb.disabled=false; bb.innerHTML=`${ic("download","sm")} PDF татах`; } }
}
function fileToData(f){
  return new Promise((res,rej)=>{
    const r=new FileReader();
    r.onerror=rej;
    r.onload=()=>{
      const img=new Image();
      img.onerror=rej;
      img.onload=()=>{
        const c=document.createElement("canvas");
        const w=Math.min(800,img.width), h=Math.round(img.height*(w/img.width));
        c.width=w; c.height=h;
        c.getContext("2d").drawImage(img,0,0,w,h);
        res(c.toDataURL("image/jpeg",0.6));
      };
      img.src=r.result;
    };
    r.readAsDataURL(f);
  });
}

/* ======================= САМБАРЫН БҮРХҮҮЛ ======================= */
const NAV = {
  hygiene: [["тойм","Тойм"],["ухаан","УХААН"],["мэдэгдэл","Мэдэгдэл"],["зөвлөмж","Зөвлөмж"],["шинжилгээ","Шинжилгээ"],["тээвэр","Тээвэр"],["ариун","Ариун цэвэр"],["хяналт","Ахлахын хяналт"],["ядаргаа","Ядаргаа"],["нойр","Нойр"],["ус","Ус"],["аюул","Аюул"],["халдвар","Халдвар"],["хуваарь","Хуваарь"],["дэвтэр","Цагаан дэвтэр"],["ажилтан","Ажилтнууд"],["шилдэг","Шилдэг"],["тайлан","Тайлан, график"],["qr","QR код"],["excel","Excel"],["баг","Алдаа, санал"],["тохиргоо","Тохиргоо"]],
  manager: [["тойм","Тойм"],["ухаан","УХААН"],["мэдэгдэл","Мэдэгдэл"],["зөвлөмж","Зөвлөмж"],["шинжилгээ","Шинжилгээ"],["тээвэр","Тээвэр"],["ариун","Ариун цэвэр"],["хяналт","Ахлахын хяналт"],["ядаргаа","Ядаргаа"],["нойр","Нойр"],["ус","Ус"],["аюул","Аюул"],["халдвар","Халдвар"],["хуваарь","Хуваарь"],["дэвтэр","Цагаан дэвтэр"],["ажилтан","Ажилтнууд"],["шилдэг","Шилдэг"],["тайлан","Тайлан, график"],["qr","QR код"],["excel","Excel"],["тохиргоо","Тохиргоо"]],
  supervisor: [["тойм","УХААН шалгах"],["ухаан","УХААН бөглөх"],["мэдэгдэл","Мэдэгдэл"],["шинжилгээ","Шинжилгээ"],["ариун","Ариун цэвэр"],["хяналт","Хяналтын хуудас"],["ядаргаа","Ядаргаа"],["аюул","Аюул"],["ажилтан","Ажилтнууд"],["шилдэг","Шилдэг"],["тохиргоо","Тохиргоо"]]
};
const NAV_IC = {"тойм":"grid","ухаан":"checks","мэдэгдэл":"bell","зөвлөмж":"chat","шинжилгээ":"flask","тээвэр":"truck","ариун":"drop","хяналт":"clipboard","ядаргаа":"battery","нойр":"moon","ус":"drop","аюул":"alert","халдвар":"virus","хуваарь":"calendar","дэвтэр":"book","ажилтан":"users","шилдэг":"star","тайлан":"chart","qr":"qr","excel":"sheet","баг":"chat","тохиргоо":"sliders"};
function shellRole(u){ return u?.role==="supervisor"?"supervisor":u?.role==="manager"?"manager":"hygiene"; }
function shell(active, inner){
  const u = me(); const role = shellRole(u);
  const title = role==="supervisor" ? `Ахлах · ${esc(albaN(u?.alba))}` : role==="manager" ? "Менежерийн самбар" : "Аюулгүй ажиллагаа, эрүүл ахуйчийн самбар";
  return `<div class="dash">
    <aside class="side">
      <div class="sbrand"><span class="slogo"><img src="/logo.png" alt="Ерөө говь ХХК"/></span><h1>${title}<small>ЭАХС</small></h1></div>
      <nav class="navs" aria-label="Цэс">
      ${NAV[role].map(([k,l])=>{ const n = k==="мэдэгдэл" ? unreadCount() : k==="аюул" && role!=="supervisor" ? list("hazards").map(normHazard).filter(hzOverdue).length : k==="ядаргаа" && role==="supervisor" ? fatIntPending(u).length : k==="хяналт" ? svOpenFixCount(u) : k==="баг" ? bugNewCount() : 0;
        return `<button class="navb ${active===k?"on":""}" data-nav="${k}" ${active===k?'aria-current="page"':""}>${ic(NAV_IC[k])}<span>${esc(l)}</span>${n?`<em class="nbadge ${k==="аюул"||k==="ядаргаа"||k==="хяналт"?"od":""}" aria-label="${n}">${n>99?"99+":n}</em>`:""}</button>`; }).join("")}
      <button class="navb out" data-nav="гарах">${ic("logout")}<span>Гарах</span></button>
      </nav>
      <div class="suser"><span class="avatar" aria-hidden="true">${esc(initials(u?.name))}</span><div><b>${esc(u?.name||"")}</b><span>${esc(roleName(u?.role))}${u?.alba?" · "+esc(albaN(u.alba)):""}</span></div></div>
    </aside>
    <main class="main">${inner}</main>
  </div>`;
}
function bindNav(app, extra){
  app.onclick = e=>{
    const nav=e.target.closest("[data-nav]")?.dataset.nav;
    if(nav){
      const r = me()?.role;
      const home = r==="supervisor"?supervisorHome:r==="manager"?managerHome:hygieneHome;
      ({"тойм": home, "ухаан":(r==="hygiene"||r==="manager")?uhaanListPage:uhaanForm, "баг":bugListPage, "ариун":hygListPage, "ядаргаа":fatigueListPage, "нойр":sleepListPage, "ус":waterReportPage, "аюул":hazardListPage, "халдвар":infectListPage,
        "хуваарь":rosterPage, "дэвтэр":bookPage, "ажилтан":usersPage, "excel":reportPage, "тохиргоо":settingsPage, "гарах":landing,
        "мэдэгдэл":notifPage, "зөвлөмж":()=>{ ADV_DRAFT = {key:null, add:[], del:{}}; advicePage(); }, "шинжилгээ":()=>labPage(), "тээвэр":vehicleListPage, "тайлан":reportsPage, "qr":qrPage, "хяналт":svListPage, "шилдэг":bestPage}[nav]||(()=>{}))();
      window.scrollTo(0,0);
      return;
    }
    const wp=e.target.closest("[data-wp]");
    if(wp){ const inner=e.target.closest("button,a,input,select,textarea,label");
      if(!inner || inner===wp || inner.matches("[data-wp]")){ openProfile(wp.dataset.wp); return; } }
    const tr=e.target.closest("[data-u]");
    if(tr){ viewUhaan(tr.dataset.u); return; }
    if(extra) extra(e);
  };
}
const tbl = (head, rows, empty="Одоогоор бүртгэл алга") =>
  `<div class="tw"><table><thead><tr>${head.map(h=>`<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.join("")||`<tr><td colspan="${head.length}" class="empty-td">${emptyState(empty, "Шинэ бүртгэл орж ирэхэд энд харагдана")}</td></tr>`}</tbody></table></div>`;
function requireRole(...roles){ const u=me(); if(!u || !roles.includes(u.role)){ landing(); return null; } return u; }

/* ======================= АХЛАХ ======================= */
function stU(x){
  if(x.stop) return `<span class="badge b-bad">Зогсоосон</span>`;
  if(x.status==="batlagdsan") return `<span class="badge b-ok">Батлагдсан</span>`;
  if(x.status==="butsaasan") return `<span class="badge b-wait">Буцаасан</span>`;
  return `<span class="badge b-wait">Хүлээгдэж</span>`;
}
function supervisorHome(){
  const u = requireRole("supervisor"); if(!u) return;
  view(supervisorHome, true);
  const lAll = list("uhaan").filter(x=>albaN(x.alba)===albaN(u.alba)).sort(byNew);
  const l = uhaanApplyFilter(lAll);
  const aw = hbPeople().filter(w=>w.sap!==u.sap && albaN(w.alba)===albaN(u.alba)).sort((a,b)=>a.name.localeCompare(b.name));
  const app = mount(shell("тойм", `
    ${phead("УХААН шалгах", `${esc(albaN(u.alba))} · Өнөөдөр: ${today()}`)}
    ${bestCardHtml(3)}
    ${waterCard(u)}
    ${hygDueCard(u.alba)}
    <div class="card"><div class="ctitle">${ic("checks")}<h3>УХААН — ${esc(albaN(u.alba))}</h3><span class="muted">${l.length} / ${lAll.length}</span></div>${uhaanFilterHtml()}${tbl(["Огноо","Нэр","Байршил","Ажил","Төлөв",""], l.map(x=>`<tr data-u="${esc(x.id)}" class="click"><td>${esc(x.date)}</td><td>${esc(x.name)}</td><td class="nowrap">${esc(locTxt(x))}</td><td>${esc(x.job||"")}</td><td>${stU(x)}</td><td class="nowrap"><button class="btn sm" data-u="${esc(x.id)}">Нээх</button> <button class="btn sm warn" data-udel="${esc(x.id)}" aria-label="Устгах" title="Устгах">${ic("trash","sm")}</button></td></tr>`), lAll.length?"Сонгосон хугацаанд УХААН бүртгэл алга":"УХААН бүртгэл алга")}</div>
    ${healthCard(u.alba)}
    ${labAlertCard(true)}
    <div class="card" id="svstaff"><div class="ctitle">${ic("users")}<h3>Албаны ажилтнууд (${aw.length})</h3></div>
      ${tbl(["Ажилтан","SAP","Албан тушаал","Цагаан дэвтэр"], aw.map(w=>`<tr class="click" data-wp="${esc(w.sap)}"><td>${wpLink(w)}</td><td>${esc(w.sap)}</td><td>${esc(w.job||"")}</td><td>${esc(w.bookExp||"—")} ${expBadge(w.bookExp,w)}</td></tr>`), "Албанд ажилтан бүртгэгдээгүй")}</div>`));
  app.addEventListener("click", e=>{ const d=e.target.closest("[data-udel]"); if(d){ e.preventDefault(); e.stopImmediatePropagation(); if(delUhaan(d.dataset.udel)) supervisorHome(); } }, true);
  bindUhaanFilter(app, supervisorHome);
  bindNav(app, e=>{ const b=e.target.closest("[data-open-hyg]"); if(b) hygEdit(today(), u.alba);
    const lo=e.target.closest("[data-labo]"); if(lo){ labPage(null, lo.dataset.labo); window.scrollTo(0,0); } });
  ensureHealthNotifs(u);
  loadBestImgs();
}
function canDelUhaan(u,x){ return !!(u && x && (u.role==="hygiene" || (u.role==="supervisor" && albaN(x.alba)===albaN(u.alba)))); }
function delUhaan(id){
  const u=me(), x=(DB.uhaan||{})[id];
  if(!canDelUhaan(u,x)) return false;
  if(!confirm(`${x.name||x.sap||""} — ${x.date||""} өдрийн УХААН хуудсыг устгах уу? Энэ үйлдлийг буцаах боломжгүй.`)) return false;
  write({["uhaan/"+id]: null}); toast("УХААН хуудас устлаа"); return true;
}
/* v38: УХААН жагсаалтын огнооны шүүлт — нэг өдөр (анхдагч: өнөөдөр) / хугацаа / бүгд */
let UF = {mode:"day", day:"", from:"", to:"", kind:"", alba:""};
function ufDay(){ return UF.day || today(); }
function uhaanApplyFilter(arr){
  return arr.filter(x=>{
    const d = x.date||"";
    if(UF.mode==="day" && d!==ufDay()) return false;
    if(UF.mode==="range" && ((UF.from && d<UF.from) || (UF.to && d>UF.to))) return false;
    return true;
  });
}
function uhaanFilterHtml(extra){
  const m = UF.mode;
  return `<div class="ufilt noprint" id="ufilt">
    <div class="seg" role="group" aria-label="Огнооны шүүлт">
      <button type="button" class="${m==="day"?"on":""}" data-ufm="day">Өдрөөр</button>
      <button type="button" class="${m==="range"?"on":""}" data-ufm="range">Хугацаагаар</button>
      <button type="button" class="${m==="all"?"on":""}" data-ufm="all">Бүгд</button></div>
    ${m==="day"?`<div class="frow"><button type="button" class="btn ghost sm" id="ufprev" aria-label="Өмнөх өдөр">‹</button>
      <label class="fdate">Өдөр <input type="date" id="ufday" value="${esc(ufDay())}"/></label>
      <button type="button" class="btn ghost sm" id="ufnext" aria-label="Дараагийн өдөр">›</button>
      <button type="button" class="btn ghost sm" id="uftoday">Өнөөдөр</button></div>`:""}
    ${m==="range"?`<div class="frow"><label class="fdate">Эхлэх <input type="date" id="uffrom" value="${esc(UF.from)}"/></label>
      <label class="fdate">Дуусах <input type="date" id="ufto" value="${esc(UF.to)}"/></label>
      <button type="button" class="btn ghost sm" id="ufclr">Цэвэрлэх</button></div>`:""}
    ${extra||""}</div>`;
}
function bindUhaanFilter(app, rerender){
  const go = ()=>{ rerender(); };
  app.querySelectorAll("[data-ufm]").forEach(b=> b.onclick = ()=>{ UF.mode=b.dataset.ufm; if(UF.mode==="day" && !UF.day) UF.day=today(); go(); });
  const d=$("#ufday"); if(d) d.onchange = ()=>{ UF.day = d.value || today(); go(); };
  const sh = n=>()=>{ UF.day = addDays(n, ufDay()); go(); };
  if($("#ufprev")) $("#ufprev").onclick = sh(-1);
  if($("#ufnext")) $("#ufnext").onclick = sh(1);
  if($("#uftoday")) $("#uftoday").onclick = ()=>{ UF.day = today(); go(); };
  if($("#uffrom")) $("#uffrom").onchange = ()=>{ UF.from = $("#uffrom").value; go(); };
  if($("#ufto")) $("#ufto").onchange = ()=>{ UF.to = $("#ufto").value; go(); };
  if($("#ufclr")) $("#ufclr").onclick = ()=>{ UF.from = UF.to = ""; go(); };
  if($("#ufkind")) $("#ufkind").onchange = ()=>{ UF.kind = $("#ufkind").value; go(); };
  if($("#ufalba")) $("#ufalba").onchange = ()=>{ UF.alba = $("#ufalba").value; go(); };
}
/* v38: эрүүл ахуйч + менежер — бүх албаны (ажилтан + ахлах) УХААН хуудас, харах (дэлгэрэнгүй), эрүүл ахуйч устгана */
function uhaanListPage(){
  const u = requireRole("hygiene","manager"); if(!u) return;
  view(uhaanListPage, true);
  const all = list("uhaan").sort(byNew);
  const f = uhaanApplyFilter(all).filter(x=> (!UF.kind || (UF.kind==="sup"?uhaanIsSupervisor(x):!uhaanIsSupervisor(x))) && (!UF.alba || albaN(x.alba)===UF.alba));
  const dayAll = UF.mode==="day" ? all.filter(x=>x.date===ufDay()) : f;
  const stop = f.filter(x=>x.stop).length, pend = f.filter(x=>x.status==="huleegdej").length;
  const extra = `<div class="frow"><select id="ufkind" aria-label="Төрөл"><option value="">Ажилтан + ахлах</option><option value="w" ${UF.kind==="w"?"selected":""}>Зөвхөн ажилтан</option><option value="sup" ${UF.kind==="sup"?"selected":""}>Зөвхөн ахлах</option></select>
    <select id="ufalba" aria-label="Алба"><option value="">Бүх алба</option>${["Бар","Оффис"].map(a=>`<option value="${a}" ${UF.alba===a?"selected":""}>${a}</option>`).join("")}</select></div>`;
  const app = mount(shell("ухаан", `${phead("УХААН хуудас", UF.mode==="day"?`Өдөр: ${esc(ufDay())}${ufDay()===today()?" (өнөөдөр)":""}`:UF.mode==="range"?"Сонгосон хугацаа":"Бүх огноо")}
    <div class="card">${uhaanFilterHtml(extra)}
      <p class="muted" id="ufcnt">${f.length} бүртгэл${UF.mode==="day"?` · өдрийн нийт ${dayAll.length}`:""} · ${all.length} нийт${pend?` · хүлээгдэж байгаа ${pend}`:""}${stop?` · <b class="bad">зогсоох нөхцөлтэй ${stop}</b>`:""}</p></div>
    <div class="card">${tbl(["Огноо","Нэр","SAP","Төрөл","Алба","Байршил","Ажил","Төлөв",""], f.map(x=>`<tr data-u="${esc(x.id)}" class="click"><td>${esc(x.date)}<small class="muted"> ${esc(String(x.time||"").replace(x.date||"","").replace(/^[\s,]+/,"").slice(0,22))}</small></td><td>${esc(x.name)}</td><td>${esc(x.sap)}</td><td>${uhaanIsSupervisor(x)?'<span class="badge b-wait">Ахлах</span>':'<span class="badge b-new">Ажилтан</span>'}</td><td>${esc(albaN(x.alba))}</td><td class="nowrap">${esc(locTxt(x))}</td><td>${esc(x.job||"")}</td><td>${stU(x)}</td><td class="nowrap"><button class="btn sm" data-u="${esc(x.id)}">Нээх</button>${canDelUhaan(u,x)?` <button class="btn sm warn" data-udel="${esc(x.id)}" aria-label="Устгах" title="Устгах">${ic("trash","sm")}</button>`:""}</td></tr>`), all.length?"Сонгосон шүүлтэд УХААН бүртгэл алга":"УХААН бүртгэл алга")}</div>`));
  app.addEventListener("click", e=>{ const d=e.target.closest("[data-udel]"); if(d){ e.preventDefault(); e.stopImmediatePropagation(); if(delUhaan(d.dataset.udel)) uhaanListPage(); } }, true);
  bindNav(app);
  bindUhaanFilter(app, uhaanListPage);
}
function uhaanIsSupervisor(x){
  if(!x) return false;
  if(x.byRole==="supervisor") return true;
  const w = DB.users && DB.users[keyOf(x.sap)];
  return !!(w && w.role==="supervisor");
}
function canApproveUhaan(u,x){
  if(!u || !x || x.status!=="huleegdej") return false;
  if(x.sap && u.sap && String(x.sap)===String(u.sap)) return false; // өөрийнхөө УХААН-ыг батлахгүй
  // v33: ахлахын УХААН шууд дуусна — эрүүл ахуйч батлахгүй; зөвхөн ажилтныг ахлах батална
  if(u.role==="supervisor" && !uhaanIsSupervisor(x) && albaN(x.alba)===albaN(u.alba)) return true;
  return false;
}
let UH_RET = "";
function viewUhaan(id){
  const x=DB.uhaan[id]; if(!x) return;
  if(VIEW.fn===uhaanListPage) UH_RET="list"; else if(VIEW.fn===hygieneHome||VIEW.fn===managerHome||VIEW.fn===supervisorHome) UH_RET="home";
  const u = me(); const who = u?.role;
  view(()=>viewUhaan(id), false);
  const sym = v => v==="ok"?"✓":v==="na"?"—":v==="no"?"✕":"?";
  const show=(a,pref,src)=>a.map((t,i)=>`<div class="item inl"><p>${esc(t)}</p><b>${sym((src||{})[pref+i])}</b></div>`).join("");
  const canApp = canApproveUhaan(u,x);
  const revLabel = uhaanIsSupervisor(x) ? "Бүртгэсэн" : "Ахлах";
  const app = mount(`${appbar("УХААН · "+esc(x.name), esc(x.date), true)}<div class="paper"><div class="formcard">
    <p class="muted">${esc(x.date)} ${esc(x.time||"")} · ${esc(albaN(x.alba))} · ${esc(x.job||"")}${uhaanIsSupervisor(x)?' · <span class="badge b-wait">Ахлах</span>':""}</p>
    <p id="uloc"><b>Байршил:</b> ${esc(locTxt(x))}</p>
    ${x.stop?`<div class="warnbox bad">${ic("alert","sm")}<span>Зогсоох нөхцөл илэрсэн</span></div>`:""}
    <h4>Урьдаар тооц</h4>${show(U1,"a",x.a)}
    <h4>Хор хөнөөл</h4>${show(U2,"b",x.b)}
    <h4>Ажлын шаардлага</h4>${show(U3,"c",x.c)}
    <p><b>Эрсдэл:</b> ${esc(x.risk||"—")}</p>
    <p><b>Хяналт:</b> ${esc(x.ctrl||"—")}</p>
    <p>${esc(revLabel)}: ${esc(x.supervisor||"хүлээгдэж")} ${x.note?"· "+esc(x.note):""}</p>
    <div class="actions">${canApp?`<button class="btn" id="ok">${ic("check")} Батална</button><button class="btn warn" id="no">Буцаа</button>`:""}
    ${canDelUhaan(u,x)?`<button class="btn warn" id="udel">${ic("trash")} Устгах</button>`:""}
    <button class="btn ghost" id="back">Буцах</button></div>
  </div></div>`);
  const back = ()=> who==="supervisor"?supervisorHome():UH_RET==="list"?uhaanListPage():who==="manager"?managerHome():hygieneHome();
  const ud=$("#udel"); if(ud) ud.onclick=()=>{ if(delUhaan(id)) back(); };
  $("#back").onclick=back; $("[data-hback]").onclick=back;
  const ok=$("#ok"), no=$("#no");
  if(ok) ok.onclick=()=>{ write({["uhaan/"+id+"/status"]:"batlagdsan", ["uhaan/"+id+"/supervisor"]:u.name+" "+nowStr()}); back(); };
  if(no) no.onclick=()=>{ const n=prompt("Шалтгаан")||""; write({["uhaan/"+id+"/status"]:"butsaasan", ["uhaan/"+id+"/supervisor"]:u.name+" "+nowStr(), ["uhaan/"+id+"/note"]:n}); back(); };
}

/* ======================= АЮУЛГҮЙ АЖИЛЛАГАА, ЭРҮҮЛ АХУЙЧ ======================= */
function stH(s){
  return hzSt(s)===HZ_DONE ? `<span class="badge b-ok" title="${HZ_DONE}">Бүрэн хаасан</span>`
    : `<span class="badge b-wait" title="${HZ_PEND}">Хүлээгдэж байгаа</span>`;
}
function managerHome(){ return hygieneHome(true); }
function hygieneHome(asMgr){
  const me_ = asMgr ? requireRole("manager") : requireRole("hygiene","manager");
  if(!me_) return;
  if(me_.role==="manager") view(managerHome, true); else view(hygieneHome, true);
  const canAdmin = me_.role==="hygiene";
  const u=list("uhaan").sort(byNew), f=list("fatigue").sort(byNew), h=list("hazards").sort(byNew), inf=list("infect");
  const ws=workers();
  const hi=f.filter(x=>x.level==="Өндөр" && x.date===today()).length;
  const neu=h.filter(x=>x.status==="Шинэ").length;
  const hzN=h.map(normHazard), odz=hzN.filter(hzOverdue).length, hzOpen=hzN.filter(x=>HZ_OPEN(x.status)).length;
  const hal=healthAlerts(null), hExp=new Set(hal.filter(a=>a.st==="exp").map(a=>a.w.sap)).size, hSoon=new Set(hal.filter(a=>a.st==="soon").map(a=>a.w.sap)).size;
  const infPend=inf.filter(x=>(!x.verdict||x.verdict==="huleegdej")).length;
  const infBlock=inf.filter(x=>x.verdict==="ersdel" && x.date===today()).length;
  const due = hygDue(today());
  const labs = labAlerts(); const labExp = labs.filter(a=>a.st==="exp").length, labSoon = labs.filter(a=>a.st==="soon").length;
  const uT=u.filter(x=>x.date===today()), uPend=uT.filter(x=>x.status==="huleegdej").length;
  const fHiAll=f.filter(x=>x.level==="Өндөр" && x.date>=addDays(-6)).length;
  const todo=[];
  hal.slice(0,4).forEach(a=>todo.push(`<div class="todo click" data-wp="${esc(a.w.sap)}"><span class="badge ${a.st==="exp"?"b-bad":"b-wait"}">${a.st==="exp"?"Дууссан":"Дөхсөн"}</span><div><b>${esc(a.w.name)}</b><div class="muted">${esc(HB[a.kind].l)} · ${esc(a.exp)} (${esc(hLeftTxt(a.exp))})</div></div></div>`));
  hzN.filter(hzOverdue).slice(0,3).forEach(x=>todo.push(`<div class="todo click" data-hzd="${esc(x.id)}"><span class="badge b-bad">Аюул</span><div><b>${esc(x.det||x.types?.[0]||"Аюул")}</b><div class="muted">Хугацаа хэтэрсэн · ${esc(x.area||"")}</div></div></div>`));
  labs.slice(0,2).forEach(a=>todo.push(`<div class="todo click" data-labo="${esc(a.c.id)}"><span class="badge ${a.st==="exp"?"b-bad":"b-wait"}">Шинжилгээ</span><div><b>${esc(a.c.name||"")}</b><div class="muted">Дуусах: ${esc(a.c.exp||"—")} (${esc(hLeftTxt(a.c.exp))})</div></div></div>`));
  if(due.total>due.done) todo.push(`<div class="todo click" data-nav="ариун"><span class="badge b-wait">Ариун цэвэр</span><div><b>Өнөөдөр ${due.total-due.done} хүн бүртгэгдээгүй</b><div class="muted">${due.done}/${due.total} бүртгэсэн</div></div></div>`);
  if(infPend) todo.push(`<div class="todo click" data-nav="халдвар"><span class="badge b-wait">Халдвар</span><div><b>${infPend} асуумж шийдээгүй</b><div class="muted">өнөөдөр оруулахгүй: ${infBlock}</div></div></div>`);
  const det=(id,icn,t,n,body)=>`<details class="card ovd" id="${id}"><summary>${ic(icn)}<b>${t}</b>${n!=null?`<span class="badge b-new">${n}</span>`:""}<span class="muted ovmore">Дэлгэрэнгүй</span></summary><div class="ovbody">${body}</div></details>`;
  const app = mount(shell("тойм", `
        ${phead(me_.role==="manager"?"Менежерийн тойм":"Хяналтын самбар", `${ic("calendar","sm")} Өнөөдөр: ${today()}`)}
        ${bestCardHtml(4)}
        <div class="row-gap noprint"><button class="btn" data-nav="ядаргаа" id="homefat">${ic("battery")} Ядаргааны асуулга бөглөх</button></div>
        ${waterCard(me_)}
        <div class="kpis ovk">
          <div class="kpi k-blu click" data-ovopen="ov-uhaan" id="kpi-uhaan"><i>${ic("checks")}</i><div>УХААН өнөөдөр<b>${uT.length}</b><span class="muted">хүлээгдэж буй: ${uPend}</span></div></div>
          <div class="kpi k-red ${hExp?"hot":""} click" data-hbjump id="kpi-hbexp"><i>${ic("book")}</i><div>Цагаан дэвтэр дууссан<b>${hExp}</b><span class="muted">дөхсөн (≤${H_SOON} хоног): ${hSoon}</span></div></div>
          <div class="kpi k-org ${odz?"hot":""} click" data-nav="аюул" data-hzod id="kpi-hz"><i>${ic("alert")}</i><div>Нээлттэй аюул<b>${hzOpen}</b><span class="muted">хэтэрсэн: ${odz} · шинэ: ${neu}</span></div></div>
          <div class="kpi k-red ${hi?"hot":""} click" data-nav="ядаргаа" id="kpi-fat"><i>${ic("battery")}</i><div>Их эрсдэлтэй ядаргаа<b>${hi}</b><span class="muted">өнөөдөр · 7 хоногт: ${fHiAll}</span></div></div>
          <div class="kpi k-grn click" data-nav="ариун"><i>${ic("drop")}</i><div>Ариун цэвэр өнөөдөр<b>${due.done}/${due.total}</b><span class="muted">бүртгэсэн / бүртгэх</span></div></div>
          <div class="kpi k-vio ${labExp?"hot":""} click" data-nav="шинжилгээ" id="kpi-lab"><i>${ic("flask")}</i><div>Бүтээгдэхүүний шинжилгээ<b>${labExp+labSoon}</b><span class="muted">дууссан: ${labExp} · дөхсөн: ${labSoon}</span></div></div>
        </div>
        <div class="card" id="todo-list"><div class="ctitle">${ic("bell")}<h3>Анхаарах зүйлс</h3><span class="muted">${todo.length}</span></div>
          ${todo.length ? todo.slice(0,8).join("") : `<p class="muted">${ic("check","sm")} Өнөөдөр анхаарах зүйл алга.</p>`}
        </div>
        ${det("ov-hyg","drop","Ариун цэврийн хяналт — алба тус бүр", null, hygDueCard(null))}
        ${det("ov-hb","book","Цагаан дэвтэр — бүх анхааруулга", hal.length, healthCard(null))}
        ${det("ov-lab","flask","Бүтээгдэхүүний шинжилгээ — анхааруулга", labs.length, labAlertCard())}
        ${det("ov-hz","alert","Сүүлийн аюулын мэдээлэл", Math.min(6,hzN.length), `<div class="row-gap" style="justify-content:flex-end"><button class="btn ghost sm" data-nav="аюул">Бүгд ${ic("chev","sm")}</button></div>`+(hzN.slice(0,6).map(x=>`<div class="hzrow click" data-hzd="${esc(x.id)}"><div><b>${esc(x.det||x.types?.[0]||"Аюул")}</b><div class="muted">${esc(x.date)} · ${esc(x.area)}</div></div>${stH(x.status)}</div>`).join("")||emptyState("Аюулын мэдээлэл алга","Ажилтнууд мэдээлэхэд энд харагдана","alert")))}
        ${det("ov-workers","users","Ажилтнуудын тойм", ws.length, tbl(["Ажилтан","SAP","Тасаг","Ядаргаа","Цагаан дэвтэр"], ws.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(w=>{
            const last=f.find(x=>x.sap===w.sap);
            return `<tr class="click" data-wp="${esc(w.sap)}"><td>${wpLink(w)}</td><td>${esc(w.sap)}</td><td>${esc(albaN(w.alba))}${albaHint(w.alba)}</td><td>${last?fatFace(last.level,20)+" "+esc(fatLvTxt(last.level)):"—"}</td><td class="nowrap">${esc(w.bookExp||"—")} ${expBadge(w.bookExp,w)}</td></tr>`;
          })))}
        ${det("ov-uhaan","checks","УХААН — сүүлийн бүртгэл", Math.min(12,u.length), tbl(["Огноо","Нэр","Алба","Байршил","Төлөв"], u.slice(0,12).map(x=>`<tr data-u="${esc(x.id)}" class="click"><td>${esc(x.date)}</td><td>${esc(x.name)}</td><td>${esc(albaN(x.alba))}${albaHint(x.alba)}</td><td class="nowrap">${esc(locTxt(x))}</td><td>${stU(x)}</td></tr>`)))}`));
  app.addEventListener("click", e=>{ const k=e.target.closest("[data-ovopen]"); if(k){ const d=$("#"+k.dataset.ovopen); if(d){ d.open=true; d.scrollIntoView({behavior:"smooth", block:"start"}); } } }, true);
  app.addEventListener("click", e=>{ if(e.target.closest("[data-hzod]")){ HZF={...HZF, st:"od"}; } }, true);
  bindNav(app, e=>{ const b=e.target.closest("[data-open-hyg]"); if(b){ if(me_.role!=="hygiene"){ toast("Зөвхөн эрүүл ахуйч засна"); return; } hygEdit(today(), b.dataset.openHyg); }
    if(e.target.closest("[data-hbjump]")){ const dd=$("#hbcard")?.closest("details"); if(dd) dd.open=true; $("#hbcard")?.scrollIntoView({behavior:"smooth", block:"start"}); return; }
    const lo=e.target.closest("[data-labo]"); if(lo){ labPage(null, lo.dataset.labo); window.scrollTo(0,0); return; }
    const z=e.target.closest("[data-hzd]"); if(z){ hazardDetail(z.dataset.hzd); window.scrollTo(0,0); } });
  if($("#homefat")) $("#homefat").onclick = ()=>{ fatigueForm(); window.scrollTo(0,0); };
  loadBestImgs();
  ensureHealthNotifs(me_);
  ensureLabNotifs(me_);
}

/* ======================= АЖИЛТНЫ ХУВИЙН ХУУДАС ======================= */
/* Аюулгүй ажиллагаа, эрүүл ахуйч: бүх ажилтан, сунгалт бүртгэнэ. Ахлах: зөвхөн өөрийн албаных, зөвхөн харна. */
let WP = {sap:null, open:null, from:null};
function openProfile(sap){
  if(!VIEW.fn || !VIEW.fn._wp) WP.from = VIEW.fn;
  workerProfile(sap); window.scrollTo(0,0);
}
function hbHistory(w, kind){
  const H = HB[kind];
  const hist = list("renew").filter(r=>r.sap===w.sap && r.kind===kind).sort((a,b)=>(b.ts||0)-(a.ts||0));
  // Хуучин өгөгдлийг (users.bookExp / exam) харуулахдаа анхны бүртгэл болгон шилжүүлнэ
  const oldest = hist[hist.length-1];
  const base = oldest ? (oldest.prevExp ? {legacy:true, exp:oldest.prevExp, iss:oldest.prevIss||""} : null)
                      : (w[H.exp] ? {legacy:true, exp:w[H.exp], iss:w[H.iss]||""} : null);
  return base ? [...hist, base] : hist;
}
function hbCardHtml(w, kind, canEdit, open){
  const H = HB[kind], exp = w[H.exp]||"", iss = w[H.iss]||"", st = hasWbNote(w) ? "ok" : hState(exp);
  const total = iss && exp ? Math.max(1, daysBetween(iss, exp)) : 365;
  const left = exp ? daysBetween(today(), exp) : 0;
  const pct = exp ? Math.max(0, Math.min(100, Math.round(100*left/total))) : 0;
  const hist = hbHistory(w, kind);
  const form = open ? `<form class="hbform" data-hbform="${kind}">
      <div class="ctitle">${ic("history","sm")}<b>${esc(H.l)} сунгах</b></div>
      <div class="g3">
        <div><label class="f" for="rn-iss-${kind}">${kind==="exam"?"Шинжилгээ өгсөн огноо":"Олгосон / сунгасан огноо"}</label><input type="date" id="rn-iss-${kind}" value="${today()}" max="${addDays(1)}" required/></div>
        <div><label class="f" for="rn-val-${kind}">Хүчинтэй хугацаа</label><select id="rn-val-${kind}"><option value="6">6 сар</option><option value="12" selected>1 жил</option><option value="24">2 жил</option><option value="0">Огноо сонгох</option></select></div>
        <div><label class="f" for="rn-exp-${kind}">Шинэ дуусах огноо</label><input type="date" id="rn-exp-${kind}" value="${addMonths(today(),12)}" required/></div>
      </div>
      <label class="f" for="rn-note-${kind}">Тэмдэглэл (заавал биш)</label><input id="rn-note-${kind}" maxlength="300" placeholder="Жишээ: эмнэлэг, дэвтрийн дугаар…"/>
      <label class="f" for="rn-ph-${kind}">Зураг хавсаргах (заавал биш)</label><input type="file" id="rn-ph-${kind}" accept="image/*"/>
      <div class="gap"></div>
      <div class="row-gap"><button class="btn" type="submit">${ic("check","sm")} Хадгалах</button><button class="btn ghost" type="button" data-rncancel>Болих</button></div>
    </form>` : "";
  return `<section class="card hbc hst-${st}" data-hb="${kind}">
    <div class="ctitle">${ic(H.ic)}<h3>${esc(H.l)}</h3>${hBadge(exp,w)}
      ${canEdit && !open ? `<button class="btn sm" data-renew="${kind}" style="margin-left:auto">${ic("history","sm")} Сунгах</button>` : ""}</div>
    <div class="hbdates">
      <div><span>Олгосон</span><b>${esc(iss||"—")}</b></div>
      <div><span>Дуусах</span><b>${esc(exp||"—")}</b></div>
      <div><span>Үлдсэн</span><b>${exp?esc(hLeftTxt(exp)):"—"}</b></div>
    </div>
    ${exp?`<div class="hbbar" role="img" aria-label="${pct}% үлдсэн"><i style="width:${pct}%"></i></div>`:""}
    ${form}
    <h4 class="rsub">Сунгалтын түүх</h4>
    ${hist.length ? `<ol class="hbhist">${hist.map(r=>`<li class="${r.legacy?"legacy":""}">
        <div><b>${r.iss?esc(r.iss)+" → ":""}${esc(r.exp)}</b>${r.legacy?` <span class="badge b-new">Анхны бүртгэл</span>`:""}
          <div class="muted">${r.legacy?"Хуучин бүртгэлээс (Ажилтнууд / Excel)":`${esc(r.by||"")} · ${esc(r.at||"")}`}</div>
          ${r.note?`<div class="hbnote">${esc(r.note)}</div>`:""}</div>
        ${r.photo?`<div class="thumbs" data-rnph="${esc(r.id)}"><span class="muted">Зураг…</span></div>`:""}
      </li>`).join("")}</ol>` : `<p class="muted">Бүртгэл алга${canEdit?" — «Сунгах» дарж анхны огноог оруулна уу":""}.</p>`}
  </section>`;
}
function workerProfile(sap){
  const u = requireRole("hygiene","supervisor","manager"); if(!u) return;
  const sup = u.role==="supervisor";
  const home = ()=> u.role==="manager" ? managerHome() : sup ? supervisorHome() : hygieneHome();
  const w = DB.users[keyOf(sap)];
  if(!w){ toast("Ажилтан олдсонгүй"); return home(); }
  if(sup && albaN(w.alba)!==albaN(u.alba)){ toast("Зөвхөн өөрийн албаны ажилтны мэдээллийг харна"); return home(); }
  if(WP.sap!==w.sap){ WP.sap = w.sap; WP.open = null; }
  if(sup) WP.open = null;
  const fn = ()=>workerProfile(sap); fn._wp = true;
  view(fn, !WP.open);                 // сунгах маягт нээлттэй үед дахин зурахгүй
  const canEdit = u.role==="hygiene";
  const uh = list("uhaan").filter(x=>x.sap===w.sap).sort(byNew).slice(0,8);
  const fa = list("fatigue").filter(x=>x.sap===w.sap).sort(byNew).slice(0,8);
  const inf = sup ? [] : list("infect").filter(x=>x.sap===w.sap).sort(byNew).slice(0,8);
  const hy = list("hygcheck").flatMap(h=>Object.entries(h.rows||{}).filter(([,r])=>r && r.sap===w.sap).map(([rk,r])=>({h, rk, r})))
    .sort((a,b)=>String(b.h.date).localeCompare(String(a.h.date))).slice(0,10);
  const hz = list("hazards").map(normHazard).filter(x=>x.bySap===w.sap || (!x.bySap && x.reporter && x.reporter===w.name) || x.assignee===w.sap).sort(byNew).slice(0,10);
  const ro = list("roster").filter(x=>x.sap===w.sap).sort((a,b)=>String(b.arrive).localeCompare(String(a.arrive))).slice(0,10);
  const roSt = x => x.arrive>today() ? `<span class="badge b-new">Ирэх</span>` : (!x.leave || x.leave>=today()) ? `<span class="badge b-ok">Талбарт</span>` : `<span class="badge b-closed">Гарсан</span>`;
  const fLvl = l => l==="Өндөр"?'<span class="badge b-bad">Их</span>':l==="Дунд"?'<span class="badge b-wait">Дунд</span>':l==="Бага"?'<span class="badge b-ok">Бага</span>':esc(l||"");
  const vBadge = v => v==="orjbolno"?`<span class="badge b-ok">${VERDICT.orjbolno}</span>`:v==="ersdel"?`<span class="badge b-bad">${VERDICT.ersdel}</span>`:`<span class="badge b-wait">${VERDICT.huleegdej}</span>`;
  const hyBadge = st => st==="fail"?'<span class="badge b-bad">Ажиллахгүй</span>':st==="ok"?'<span class="badge b-ok">Хангасан</span>':'<span class="badge b-wait">Бүрэн бус</span>';
  const back = `<button class="btn ghost sm" id="wpback">${ic("back","sm")} Буцах</button>`;
  const sec = (icn, t, body, n) => `<section class="card"><div class="ctitle">${ic(icn)}<h3>${t}</h3>${n!=null?`<span class="muted">${n}</span>`:""}</div>${body}</section>`;
  const app = mount(shell(sup ? "тойм" : "ажилтан", `
    ${phead(esc(w.name), `Ажилтны хувийн хуудас · ${esc(albaN(w.alba)||"—")}`, back)}
    <section class="card wphead">
      <span class="avatar lg" aria-hidden="true">${esc(initials(w.name))}</span>
      <div class="wpmain"><h3>${esc(w.name)}</h3><div class="muted">${esc(roleName(w.role))}${w.job?" · "+esc(w.job):""}</div>
        <div class="row-gap wrap">${hasWbNote(w)?wbNoteBadge(w):HB_KINDS.map(k=>{ const st=hState(w[HB[k].exp]); return `<span class="badge ${H_ST[st][1]}">Дэвтэр: ${H_ST[st][0]}</span>`; }).join("")}
          ${sup?'<span class="badge b-closed">Зөвхөн харах</span>':""}</div></div>
      <dl class="wpinfo">
        <div><dt>SAP</dt><dd>${esc(w.sap)}</dd></div>
        <div><dt>Албан тушаал</dt><dd>${esc(w.job||"—")}</dd></div>
        <div><dt>Алба</dt><dd>${esc(albaN(w.alba)||"—")}${w.alba && w.alba!==albaN(w.alba)?` <span class="muted">(${esc(w.alba)})</span>`:""}</dd></div>
        <div><dt>Утас</dt><dd>${w.phone?`<a href="tel:${esc(String(w.phone).replace(/[^\d+]/g,""))}">${esc(w.phone)}</a>`:"—"}</dd></div>
        ${w.gender?`<div><dt>Хүйс</dt><dd>${esc(w.gender)}</dd></div>`:""}
      </dl>
    </section>
    ${(()=>{ const n=w.wbNote||{}, code=(typeof n==="object"?n.code:"")||"", text=(typeof n==="object"?n.text:n)||"", pre=WB_NOTE_PRE.includes(code)?code:(code||text?"Бусад":"");
      return `<section class="card" id="wbnote">
      <div class="ctitle">${ic("edit")}<h3>Цагаан дэвтрийн тайлбар</h3>${hasWbNote(w)?wbNoteBadge(w):`<span class="muted">заавал биш</span>`}</div>
      <p class="muted">Урт чөлөө, жирэмсний амралт, өвчтэй гэх мэт — тэмдэглэлтэй бол хугацаа дууссан гэж анхааруулахгүй.</p>
      ${canEdit?`<div class="g2">
        <div><label class="f" for="wbncode">Төлөв</label>
          <select id="wbncode"><option value="">— Сонгох / арилгах —</option>${WB_NOTE_PRE.map(p=>`<option value="${esc(p)}" ${pre===p?"selected":""}>${esc(p)}</option>`).join("")}<option value="Бусад" ${pre==="Бусад"?"selected":""}>Бусад (чөлөөт текст)</option></select></div>
        <div><label class="f" for="wbntext">Нэмэлт тайлбар</label><input id="wbntext" maxlength="200" value="${esc(text)}" placeholder="Жишээ: 2026-03 хүртэл…"/></div>
      </div>
      <div class="gap"></div>
      <button type="button" class="btn sm" id="wbnsave">${ic("check","sm")} Тайлбар хадгалах</button>`
      : (hasWbNote(w)?`<p><b>${esc(wbNoteTxt(w))}</b></p>`:`<p class="muted">Тайлбар бүртгээгүй.</p>`)}
    </section>`; })()}
    <div class="hbgrid">${HB_KINDS.map(k=>hbCardHtml(w, k, canEdit, canEdit && WP.open===k)).join("")}</div>
    ${sup?`<p class="muted">${ic("lock","sm")} Цагаан дэвтрийн сунгалт, файлыг аюулгүй ажиллагаа, эрүүл ахуйч бүртгэнэ.</p>`:""}
    ${wbCardHtml(w, canEdit)}
    <div class="wpgrid">
      ${sec("checks","Сүүлийн УХААН", tbl(["Огноо","Байршил","Ажил","Төлөв"], uh.map(x=>`<tr class="click" data-u="${esc(x.id)}"><td>${esc(x.date)}</td><td class="nowrap">${esc(locTxt(x))}</td><td>${esc(x.job||"")}</td><td>${stU(x)}</td></tr>`), "УХААН бүртгэл алга"))}
      ${sec("battery","Ядаргаа", tbl(["Огноо","Дүн","Түвшин"], fa.map(x=>`<tr><td>${esc(x.date)}</td><td>${fatFace(x.level,24)||esc(x.score)}</td><td>${fLvl(x.level)}</td></tr>`), "Ядаргааны үнэлгээ алга"))}
      ${sup?"":sec("virus","Халдварын асуумж", tbl(["Огноо","Дүгнэлт"], inf.map(x=>`<tr><td>${esc(x.date)}</td><td>${vBadge(x.verdict)}</td></tr>`), "Халдварын асуумж алга"))}
      ${sec("calendar","Талбарын хуваарь", tbl(["Ирэх","Гарах","Төлөв"], ro.map(x=>`<tr><td>${esc(x.arrive)}</td><td>${esc(x.leave||"—")}</td><td>${roSt(x)}</td></tr>`), "Хуваарь алга"))}
    </div>
    ${sec("drop","Ариун цэврийн хяналт", tbl(["Огноо","Алба","Дүгнэлт","Хангаагүй / залруулга","Танилцсан"], hy.map(({h,r})=>`<tr class="click" data-wphyg="${esc(h.id)}"><td>${esc(h.date)}</td><td>${esc(albaN(h.alba))}${albaHint(h.alba)}</td><td>${hyBadge(rowStatus(r))}</td><td>${HYG_CRIT.map((c,i)=>cellVal(r,i)==="no"?`<div><b>${esc(c)}</b>${hyFixLine(r,i)}</div>`:"").join("")||"—"}${hyFixStatusBadge(r)}</td><td>${r.sign?esc(r.signAt||"✓"):"—"}</td></tr>`), "Ариун цэврийн бүртгэл алга"))}
    ${sec("alert","Аюулын мэдээлэл", tbl(["Огноо","Газар","Аюул","Холбоо","Төлөв"], hz.map(x=>`<tr class="click" data-hzd="${esc(x.id)}"><td>${esc(x.date)}</td><td>${esc(x.area||"")}</td><td>${esc((x.det||x.types?.[0]||"Аюул").slice(0,80))}</td><td>${x.assignee===w.sap?"Хариуцагч":"Мэдээлсэн"}</td><td>${stH(x.status)}</td></tr>`), "Аюулын мэдээлэл алга"))}
  `));
  $("#wpback").onclick = ()=>{ const f = WP.from; WP.open = null; (f && !f._wp ? f : home)(); window.scrollTo(0,0); };
  // хавсралт зураг
  $$("[data-rnph]").forEach(async el=>{
    const ps = await getPhotos("rn_"+el.dataset.rnph);
    if(!el.isConnected) return;
    if(!ps.length){ el.innerHTML = `<span class="muted">Зураг ачаалагдсангүй</span>`; return; }
    el.innerHTML = "";
    ps.forEach((p,i)=>{
      const b = document.createElement("button"); b.type="button"; b.className="rnph"; b.setAttribute("aria-label","Хавсралт зураг харах");
      try{
        const url = URL.createObjectURL(dataUrlToBlob(p));
        const img = document.createElement("img"); img.alt="Хавсралт зураг"; img.src=url;
        img.onload = ()=>setTimeout(()=>URL.revokeObjectURL(url), 30000);
        b.appendChild(img);
        b.onclick = ()=> openDataViewer({boxId:"rnbox", title:"Хавсралт зураг", sub:"Цагаан дэвтэр · сунгалт", data:p, type:"image/jpeg", name:`renew-${el.dataset.rnph}-${i+1}.jpg`, icon:"camera"});
      }catch(err){
        b.textContent = "Зураг алдаатай";
      }
      el.appendChild(b);
    });
  });
  wbBind(w, u, canEdit, ()=>workerProfile(sap));
  const wbs = $("#wbnsave");
  if(wbs && canEdit) wbs.onclick = ()=>{
    const code = ($("#wbncode")?.value||"").trim();
    const text = ($("#wbntext")?.value||"").trim();
    let val = null;
    if(code==="Бусад"){ if(!text){ toast("Бусад сонгосон бол тайлбар бичнэ үү"); return; } val = {code:"Бусад", text}; }
    else if(code) val = {code, text};
    else if(text) val = {code:"Бусад", text};
    write({["users/"+keyOf(w.sap)+"/wbNote"]: val});
    toast(val?"Тайлбар хадгаллаа":"Тайлбар арилгалаа");
    workerProfile(sap);
  };
  bindNav(app, e=>{
    if(e.target.closest("[data-wbview],[data-wbdl],[data-wbdel]")){ wbAction(e, canEdit, ()=>workerProfile(sap)); return; }
    const r = e.target.closest("[data-renew]"); if(r && canEdit){ WP.open = r.dataset.renew; workerProfile(sap); const f=$(`[data-hbform="${WP.open}"]`); if(f){ f.scrollIntoView({block:"center"}); $("#rn-iss-"+WP.open).focus(); } return; }
    if(e.target.closest("[data-rncancel]")){ WP.open = null; workerProfile(sap); return; }
    const hyr = e.target.closest("[data-wphyg]"); if(hyr){ const h = DB.hygcheck[hyr.dataset.wphyg]; if(h){ hygEdit(h.date, h.alba, h.id); window.scrollTo(0,0); } return; }
    const z = e.target.closest("[data-hzd]"); if(z){ hazardDetail(z.dataset.hzd); window.scrollTo(0,0); }
  });
  if(!canEdit) return;
  app.onchange = e=>{
    const f = e.target.closest("[data-hbform]"); if(!f) return; const k = f.dataset.hbform;
    const iss = $("#rn-iss-"+k), val = $("#rn-val-"+k), exp = $("#rn-exp-"+k);
    if((e.target===iss || e.target===val) && +val.value && iss.value) exp.value = addMonths(iss.value, +val.value);
    if(e.target===exp && (!iss.value || exp.value!==addMonths(iss.value, +val.value))) val.value = "0";
  };
  app.onsubmit = e=>{ const f = e.target.closest("[data-hbform]"); if(!f) return; e.preventDefault(); saveRenew(w, f.dataset.hbform, u, f); };
}
async function saveRenew(w, kind, u, form){
  const H = HB[kind];
  const iss = $("#rn-iss-"+kind).value, exp = $("#rn-exp-"+kind).value, note = $("#rn-note-"+kind).value.trim().slice(0,300), file = $("#rn-ph-"+kind).files[0];
  if(!exp){ toast("Дуусах огноо оруулна уу"); return; }
  if(iss && exp<=iss){ toast("Дуусах огноо олгосон огнооноос хойш байх ёстой"); return; }
  const btn = form.querySelector("button[type=submit]"); btn.disabled = true;
  let photo = null;
  if(file){ try{ photo = await fileToData(file); }catch(err){ console.warn("renew photo", err); toast("Зураг уншиж чадсангүй"); btn.disabled = false; return; } }
  const k = keyOf(w.sap), ts = Date.now(), id = keyOf(`${w.sap}_${kind}_${ts.toString(36)}`);
  const rec = {id, sap:w.sap, name:w.name, alba:albaN(w.alba), kind, exp, date:today(), prevExp:w[H.exp]||"", prevIss:w[H.iss]||"", by:u.name, bySap:u.sap, ts, at:nowStr()};
  if(iss) rec.iss = iss; if(note) rec.note = note; if(photo) rec.photo = 1;
  const upd = {["renew/"+id]: rec, [`users/${k}/${H.exp}`]: exp, [`users/${k}/${H.iss}`]: iss || null};
  if(photo) upd["photos/rn_"+id] = [photo];
  const pre = keyOf(`hb_${w.sap}_${kind}_`);       // хуучин сануулгууд хүчингүй
  Object.keys(DB.notifs||{}).filter(i=>i.startsWith(pre)).forEach(i=>{ upd["notifs/"+i] = null; });
  write(upd);
  WP.open = null;
  toast(`${H.l} сунгагдлаа — ${exp} хүртэл`);
  workerProfile(w.sap);
}

let FTF = {who:"", from:"", to:"", lvl:"", loc:""};
const fLvlB = l => l==="Өндөр"?'<span class="badge b-bad">Их</span>':l==="Дунд"?'<span class="badge b-wait">Дунд</span>':l==="Бага"?'<span class="badge b-ok">Бага</span>':esc(l||"—");
function fatigueAnswers(x){
  if(Array.isArray(x.ans) && x.ans.length) return x.ans.filter(a=>a&&a.q).map(a=>({q:a.q, a:a.a}));
  if(x.ans && typeof x.ans==="object"){ const v=Object.values(x.ans).filter(a=>a&&a.q); if(v.length) return v; }
  return surveyQs("fatigue").filter(q=>x[q.id]!=null).map(q=>({q:q.title, a:x[q.id]}));
}
/* v2 бичлэгт асуулт бүрийн эрсдэлийг өнгөт дөрвөлжингөөр; хуучин бичлэгт оноо/дээд оноо */
function fatDots(x){
  if(x.v!==2 || !x.risk) return fatFace(x.level, 26) || (esc(x.score)+(x.max?"/"+esc(x.max):""));
  return fatFace(x.level, 26)+` <span class="rkdots" title="${esc(FAT2.map((q,i)=>(i+1)+": "+(x.risk[q.id]||"—")).join(", "))}">${FAT2.map(q=>{ const r=FAT_RK.indexOf(x.risk[q.id]); return `<i class="${r<0?"rkn":"rk"+r}"></i>`; }).join("")}</span>`;
}
function fatCritHtml(){
  const rows = [["Бага","0–3 оноо"],["Дунд","4–7 оноо, эсвэл эм / анхаарал төвлөрөл 2 оноотой"],["Өндөр","8 ба түүнээс дээш оноо, эсвэл архи 2 + 24 цагийн нойр 2 оноотой"]];
  return `<table class="fcrit"><tr><th></th><th>Түвшин</th><th>Шалгуур</th><th>Ажилтанд харуулах</th></tr>${rows.map(([l,t],i)=>`<tr><td>${fatFace(l,26)}</td><td class="rk${i}">${esc(fatLvTxt(l))}</td><td>${esc(t)}</td><td>${esc(FAT_MSG[l].t+". "+FAT_MSG[l].m)}</td></tr>`).join("")}</table>
    <p class="muted">2026-10-21-ний 7 асуулттай хувилбараар бөглөсөн бичлэгүүд асуулт бүрийн эрсдэлээрээ (өнгөт цэг) харагдана.</p>`;
}
/* v26: ахлах өөрийн албаны (Бар / Оффис) ажилтнуудын ядаргааг зөвхөн харна (асуулт засах, устгах эрхгүй) */
function fatigueMine(u){
  const all = list("fatigue");
  if(u.role!=="supervisor" || !albaN(u.alba)) return all;
  return all.filter(x=>{ if(x.sap===u.sap) return true; const w=(DB.users||{})[keyOf(x.sap)]; return albaN(x.alba||(w&&w.alba))===albaN(u.alba); });
}
function fatigueListPage(){
  const me_ = requireRole("hygiene","supervisor","manager"); if(!me_) return;
  const sup = me_.role==="supervisor";
  const hyg = me_.role==="hygiene";
  view(fatigueListPage, true);
  const all=fatigueMine(me_).sort(byNew);
  const people=[...new Map(all.map(x=>[x.sap, x.name||x.sap])).entries()].sort((a,b)=>String(a[1]).localeCompare(String(b[1])));
  const f=all.filter(x=>(!FTF.who||x.sap===FTF.who) && (!FTF.from||(x.date||"")>=FTF.from) && (!FTF.to||(x.date||"")<=FTF.to) && (!FTF.lvl||x.level===FTF.lvl) && (!FTF.loc||(FTF.loc==="—"?!LOCS.includes(x.loc):x.loc===FTF.loc)));
  const dept=x=>{ const w=(DB.users||{})[keyOf(x.sap)]; return albaN(x.alba||(w&&w.alba)); };
  const roleOf=x=>{ const w=(DB.users||{})[keyOf(x.sap)]; return roleName(x.role||(w&&w.role)||"")||"—"; };
  const pend = fatIntPending(me_);
  const doneI = fatIntDone(me_);
  const fiCell = x=>{
    const done = fatIntByFatId(x.id);
    if(x.level!=="Өндөр" && x.level!=="Их") return '<span class="muted">—</span>';
    if(done) return `<button class="btn sm" data-fiview="${esc(done.id)}"><span class="badge b-ok">Хийсэн</span></button>`;
    if(sup) return `<button class="btn warn sm" data-fi="${esc(x.id)}"><span class="badge b-bad">Хийгдээгүй</span> Ярилцлага</button>`;
    return `<span class="badge b-bad">Хийгдээгүй</span>`;
  };
  const app = mount(shell("ядаргаа", `${phead("Ядаргааны үнэлгээ", (sup?`${esc(albaN(me_.alba)||"Бүх алба")} · `:"")+ "Хэн, хэзээ, юу гэж бөглөснийг харна.")}
    <div class="row-gap noprint"><button class="btn" id="ffill">${ic("clip")} Асуулга бөглөх</button>${hyg?`<button class="btn ghost" id="fedit">${ic("sliders")} Асуулт засах</button>`:""}${fatIntBadgeHtml(me_)}</div>
    ${pend.length?`<div class="card warnbox noprint" id="fipend"><div class="ctitle">${ic("alert")}<h3>Өндөр ядаргаа — ярилцлага (${pend.length})</h3></div>
      ${tbl(["Огноо","Нэр","SAP","Түвшин",""], pend.map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.name||"")}</td><td>${esc(x.sap)}</td><td>${fLvlB(x.level)}</td><td>${sup?`<button class="btn warn sm" data-fi="${esc(x.id)}">Ярилцлага бөглөх</button>`:`<span class="badge b-bad">Хийгдээгүй</span>`}</td></tr>`))}</div>`:""}
    ${(!sup && doneI.length)?`<div class="card noprint"><div class="ctitle">${ic("clipboard")}<h3>Хийгдсэн ярилцлагууд (${doneI.length})</h3></div>
      ${tbl(["Огноо","Ажилтан","Алба","Эрсдэл","Түвшин",""], doneI.slice(0,30).map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.name)}</td><td>${esc(albaN(x.alba))}</td><td>${esc(x.risk||"—")}</td><td>${esc(x.level||"—")}</td><td><button class="btn sm" data-fiview="${esc(x.id)}">Харах / хэвлэх</button></td></tr>`))}</div>`:""}
    <div class="card filters noprint" id="ftfilt"><div class="frow">
      <select id="ftwho" aria-label="Ажилтан"><option value="">Бүх ажилтан</option>${people.map(([s,n])=>`<option value="${esc(s)}" ${FTF.who===s?"selected":""}>${esc(n)} (${esc(s)})</option>`).join("")}</select>
      <select id="ftlvl" aria-label="Түвшин"><option value="">Бүх түвшин</option>${["Бага","Дунд","Өндөр"].map(l=>`<option value="${l}" ${FTF.lvl===l?"selected":""}>${fatLvTxt(l)}</option>`).join("")}</select>
      <select id="ftloc" aria-label="Байршил"><option value="">Бүх байршил</option>${[...LOCS,"—"].map(l=>`<option value="${esc(l)}" ${FTF.loc===l?"selected":""}>${l==="—"?"Байршилгүй (хуучин)":esc(l)}</option>`).join("")}</select>
      <label class="fdate">Эхлэх <input type="date" id="ftfrom" value="${esc(FTF.from)}"/></label>
      <label class="fdate">Дуусах <input type="date" id="ftto" value="${esc(FTF.to)}"/></label>
      <button class="btn ghost sm" id="ftclr">Цэвэрлэх</button></div>
      <p class="muted" id="ftcnt">${f.length} / ${all.length} бүртгэл</p></div>
    <div class="card">
    ${tbl(["Огноо","Нэр","Үүрэг","SAP","Тасаг","Байршил","Дүн / хариулт","Түвшин","Ярилцлага",""], f.map(x=>`<tr class="click" data-fv="${esc(x.id)}"><td>${esc(x.date)}</td><td>${esc(x.name||"")}</td><td>${esc(roleOf(x))}</td><td>${esc(x.sap)}</td><td>${esc(dept(x))}</td><td class="nowrap">${esc(locTxt(x))}</td><td>${fatDots(x)}</td><td>${fLvlB(x.level)}</td><td>${fiCell(x)}</td><td><button class="btn sm" data-fv="${esc(x.id)}">Харах</button></td></tr>`), all.length?"Шүүлтэд тохирох бүртгэл алга":"Ядаргааны үнэлгээ алга")}</div>
    <details class="card noprint" id="fcrit"><summary><b>Үнэлгээний шалгуур</b> <span class="muted">— нийт оноогоор</span></summary>${fatCritHtml()}</details>`));
  app.addEventListener("click", e=>{
    const fi=e.target.closest("[data-fi]"); if(fi){ e.preventDefault(); e.stopImmediatePropagation(); fatIntForm(fi.dataset.fi); window.scrollTo(0,0); return; }
    const fv2=e.target.closest("[data-fiview]"); if(fv2){ e.preventDefault(); e.stopImmediatePropagation(); const r=(DB.fatint||{})[fv2.dataset.fiview]; if(r) fatIntForm(r.fatId, r.id); window.scrollTo(0,0); return; }
    const r=e.target.closest("[data-fv]"); if(r){ e.preventDefault(); e.stopImmediatePropagation(); fatigueView(r.dataset.fv); window.scrollTo(0,0); }
  }, true);
  bindNav(app);
  const upd=()=>{ FTF={who:$("#ftwho").value, lvl:$("#ftlvl").value, loc:$("#ftloc").value, from:$("#ftfrom").value, to:$("#ftto").value}; fatigueListPage(); };
  ["#ftwho","#ftlvl","#ftloc","#ftfrom","#ftto"].forEach(k=>$(k).onchange=upd);
  $("#ftclr").onclick=()=>{ FTF={who:"",from:"",to:"",lvl:"",loc:""}; fatigueListPage(); };
  if($("#ffill")) $("#ffill").onclick = ()=>{ fatigueForm(); window.scrollTo(0,0); };
  if($("#fedit")) $("#fedit").onclick = ()=>{ surveyDraft=null; surveyEditPage("fatigue"); };
}
function fatigueView(id){
  const me_ = requireRole("hygiene","supervisor","manager"); if(!me_) return;
  const x=(DB.fatigue||{})[id]; if(!x || !fatigueMine(me_).includes(x)) return fatigueListPage();
  view(()=>fatigueView(id), false);
  const w=(DB.users||{})[keyOf(x.sap)]||{};
  const ans=fatigueAnswers(x);
  mount(`${appbar("Ядаргаа · "+esc(x.name||x.sap), esc(x.date), true)}<div class="paper"><div class="formcard" id="fview">
    <div class="lockgrid">
      <div class="cell"><span>Нэр</span><b>${esc(x.name||w.name||"")}</b></div>
      <div class="cell"><span>SAP</span><b>${esc(x.sap)}</b></div>
      <div class="cell"><span>Тасаг / Нэгж</span><b>${esc(albaN(x.alba||w.alba))}</b></div>
      <div class="cell"><span>Огноо</span><b>${esc(x.date)}</b></div>
      <div class="cell" id="floc"><span>Байршил</span><b>${esc(locTxt(x))}</b></div>
    </div>
    ${x.v===2 ? `<p class="muted">Хүйс: ${esc(x.gender||"—")}${x.time?" · "+esc(x.time):""}</p>${fatResultHtml(x)}` : `
    <p class="fvlv">${fatFace(x.level,40)} <b>Оноо:</b> ${esc(x.score)}${x.max?"/"+esc(x.max):""} · <b>Түвшин:</b> ${fLvlB(x.level)}${x.time?' <span class="muted">· '+esc(x.time)+'</span>':""}</p>
    <h4>Асуулт, хариулт</h4>
    ${ans.length?ans.map((a,i)=>`<div class="item inl fqa"><p>${i+1}. ${esc(a.q)}</p><b>${esc(a.a==null?"—":a.a)}</b></div>`).join(""):'<p class="muted">Хариултын дэлгэрэнгүй хадгалагдаагүй байна.</p>'}`}
    <div class="actions"><button class="btn ghost" id="back">Буцах</button></div>
  </div></div>`);
  $("#back").onclick=fatigueListPage; $("[data-hback]").onclick=fatigueListPage;
}
/* ---------- Аюулын хяналт: жагсаалт + шүүлтүүр ---------- */
let HZF = {st:"all", risk:"", alba:"", who:"", q:"", from:"", to:""};
function hzVisible(u){
  const all = list("hazards").map(normHazard);
  if(u.role==="supervisor") return all.filter(x=>albaN(x.alba)===albaN(u.alba) || x.assignee===u.sap || !x.alba);
  return all;
}
function hzLogEntry(id, u, kind, text){
  const lid = uid();
  return ["hazards/"+id+"/log/"+lid, {ts:Date.now(), at:nowStr(), by:u.name||"", bySap:u.sap||"", kind, text:String(text).slice(0,600)}];
}
function hzStatusUpd(x, st, u){
  const upd = {["hazards/"+x.id+"/status"]: st};
  if(!HZ_OPEN(st) && HZ_OPEN(x.status)) upd["hazards/"+x.id+"/closedAt"] = today();
  if(HZ_OPEN(st)) upd["hazards/"+x.id+"/closedAt"] = null;
  const [p,v] = hzLogEntry(x.id, u, "status", `Төлөв: ${hzSt(x.status)} → ${st}`); upd[p]=v;
  return upd;
}
const staffList = ()=> users().filter(w=>w.role!=="worker").sort((a,b)=>a.name.localeCompare(b.name)).concat(workers().sort((a,b)=>a.name.localeCompare(b.name)));
function dueTxt(x){
  if(!x.due) return "";
  const d = daysBetween(today(), x.due);
  if(hzOverdue(x)) return `<span class="badge b-bad">${ic("clock","sm")} ${-d} хоног хэтэрсэн</span>`;
  if(HZ_OPEN(x.status) && d<=2) return `<span class="badge b-wait">${d===0?"Өнөөдөр дуусна":d+" хоног үлдсэн"}</span>`;
  return "";
}

/* ---------- v35: өмнөх бүртгэл = hazardForm past mode (бүтэн OT-03 + зураг) ---------- */
function hazardPastForm(opts){
  const o = Object.assign({}, opts||{}, {past:true});
  return hazardForm(o);
}

function hazardListPage(){
  const u = requireRole("hygiene","supervisor","manager"); if(!u) return;
  view(hazardListPage, true);
  const all = hzVisible(u).sort((a,b)=> (b.ts||0)-(a.ts||0) || byNew(a,b));
  const hyg = u.role==="hygiene";
  const cnt = {all:all.length, open:all.filter(x=>HZ_OPEN(x.status)).length, od:all.filter(hzOverdue).length};
  HZ_ST.forEach(s=>cnt[s]=all.filter(x=>x.status===s).length);
  const chip = (k,l)=>`<button type="button" class="fchip ${HZF.st===k?"on":""} ${k==="od"?"od":""}" data-fst="${esc(k)}" aria-pressed="${HZF.st===k}">${esc(l)} <b>${cnt[k]||0}</b></button>`;
  const assignees = [...new Map(all.filter(x=>x.assignee).map(x=>[x.assignee, x.assigneeName||x.assignee])).entries()];
  const app = mount(shell("аюул", `${phead("Аюулын мэдээлэл, хяналт", "OT-03-FRM-0001-D маягтаар ирсэн бүртгэл · хариуцагч, хугацаа, залруулах арга хэмжээ")}
    ${hyg?`<div class="actions noprint" style="margin-bottom:10px"><button type="button" class="btn" id="hzpastadd">${ic("calendar")} Өмнөх бүртгэл нэмэх</button></div>`:""}
    <div class="card filters noprint">
      <div class="fchips" role="group" aria-label="Төлөв">${chip("all","Бүгд")}${HZ_ST.map(s=>chip(s,s)).join("")}${chip("od","Хугацаа хэтэрсэн")}</div>
      <div class="frow">
        <label class="fsearch">${ic("search","sm")}<input id="fq" type="search" placeholder="Хайх: газар, тайлбар, мэдээлэгч…" value="${esc(HZF.q)}" aria-label="Хайх"/></label>
        <select id="frisk" aria-label="Эрсдэл"><option value="">Бүх эрсдэл</option>${HZ_RISK.map(r=>`<option ${HZF.risk===r[0]?"selected":""}>${esc(r[0])}</option>`).join("")}</select>
        ${hyg?`<select id="falba" aria-label="Алба"><option value="">Бүх алба</option>${ALBA.map(a=>`<option ${HZF.alba===a?"selected":""}>${esc(a)}</option>`).join("")}</select>`:""}
        <select id="fwho" aria-label="Хариуцагч"><option value="">Бүх хариуцагч</option><option value="-" ${HZF.who==="-"?"selected":""}>Хариуцагчгүй</option>${assignees.map(([k,n])=>`<option value="${esc(k)}" ${HZF.who===k?"selected":""}>${esc(n)}</option>`).join("")}</select>
        <input type="date" id="ffrom" value="${esc(HZF.from)}" aria-label="Эхлэх огноо"/><input type="date" id="fto" value="${esc(HZF.to)}" aria-label="Дуусах огноо"/>
        <button type="button" class="btn ghost sm" id="freset">${ic("filter","sm")} Цэвэрлэх</button>
      </div>
    </div>
    <div id="hzl"></div>`));
  const draw = ()=>{
    const q = HZF.q.trim().toLowerCase();
    const h = all.filter(x=>
      (HZF.st==="all" || (HZF.st==="open" ? HZ_OPEN(x.status) : HZF.st==="od" ? hzOverdue(x) : x.status===HZF.st)) &&
      (!HZF.risk || x.risk===HZF.risk) && (!HZF.alba || albaN(x.alba)===HZF.alba) &&
      (!HZF.who || (HZF.who==="-" ? !x.assignee : x.assignee===HZF.who)) &&
      (!HZF.from || x.date>=HZF.from) && (!HZF.to || x.date<=HZF.to) &&
      (!q || [x.area,x.det,x.act,x.reporter,x.reviewer,x.acc,x.assigneeName,x.corr].join(" ").toLowerCase().includes(q)));
    $("#hzl").innerHTML = `<p class="muted">${h.length} / ${all.length} бүртгэл</p>` + (h.map(x=>`<div class="card hzcard ${hzOverdue(x)?"overdue":""}">
      <div class="row-between"><b>${ic("map","sm")} ${esc(x.date)} · ${esc(x.area)}</b><span class="row-gap">${dueTxt(x)}${stH(x.status)}</span></div>
      <div class="hzmeta">${x.risk?`<span class="tagp risk ${HZ_HIGH(x.risk)?"hi":""}">Эрсдэл: ${esc(x.risk)}</span>`:""}<span class="tagp">${esc((x.types||[]).join(", "))} ${x.cls?.length?"· "+esc(x.cls.join(", ")):""}</span>${x.via==="qr"?`<span class="tagp">${ic("qr","sm")} QR</span>`:""}${isPastHz(x)?`<span class="tagp past">Өмнөх бүртгэл</span>`:""}</div>
      <p class="det">${esc(x.det||"")}</p>
      ${x.act?`<p class="muted"><b>Авсан арга хэмжээ:</b> ${esc(x.act)}</p>`:""}
      ${x.corr?`<p class="muted"><b>Залруулах арга хэмжээ:</b> ${esc(x.corr)}</p>`:""}
      <div class="people"><span>Мэдээлэгч: <b>${esc(x.reporter||"—")}</b></span><span>Хянасан: <b>${esc(x.reviewer||"—")}</b></span><span>Хариуцах: <b>${esc(x.acc||"—")}</b></span>
        <span>${ic("userCheck","sm")} Хариуцагч: <b>${esc(x.assigneeName||"—")}</b></span><span>${ic("calendar","sm")} Хугацаа: <b>${esc(x.due||"—")}</b></span></div>
      <div class="thumbs" data-ph="${esc(x.id)}">${x.photoCount?`<span class="muted">Зураг ачаалж байна… (${esc(x.photoCount)})</span>`:""}</div>
      <div class="row-gap">
        ${hyg || !isPastHz(x)?`<select data-st="${esc(x.id)}" aria-label="Төлөв">${HZ_ST.map(s=>`<option ${s===hzSt(x.status)?"selected":""}>${s}</option>`).join("")}</select>`:""}
        <button class="btn sm" data-hzd="${esc(x.id)}">${ic("history","sm")} Хянах / түүх${x.log?` (${Object.keys(x.log).length})`:""}</button>
        ${hyg && isPastHz(x)?`<button class="btn ghost sm" data-hzpedit="${esc(x.id)}">${ic("edit","sm")} Засах</button>`:""}
        <button class="btn ghost sm" data-prhz="${esc(x.id)}">${ic("download","sm")} Хэвлэх / PDF</button>
        ${hyg?`<button class="btn warn sm" data-delhz="${esc(x.id)}">${ic("trash","sm")} Устгах</button>`:""}
      </div>
    </div>`).join("") || `<div class="card">${emptyState(all.length?"Шүүлтүүрт тохирох бүртгэл алга":"Аюулын мэдээлэл алга", all.length?"Шүүлтүүрээ өөрчилж үзнэ үү":"Ажилтнууд «Аюулыг мэдээлэх» маягтаар илгээнэ","alert")}</div>`);
    $$("[data-ph]").forEach(async el=>{
      const ps = await getPhotos(el.dataset.ph);
      el.innerHTML = ps.slice(0,8).map(p=>`<img src="${esc(p)}" alt="Аюулын зураг" loading="lazy">`).join("") || "";
    });
  };
  draw();
  bindNav(app, e=>{
    if(e.target.closest("#hzpastadd") && hyg){ hazardForm({past:true}); return; }
    const f=e.target.closest("[data-fst]"); if(f){ HZF.st=f.dataset.fst; $$("[data-fst]").forEach(b=>{ b.classList.toggle("on", b===f); b.setAttribute("aria-pressed", b===f); }); draw(); return; }
    if(e.target.closest("#freset")){ HZF={st:"all", risk:"", alba:"", who:"", q:"", from:"", to:""}; hazardListPage(); return; }
    const dt=e.target.closest("[data-hzd]"); if(dt){ hazardDetail(dt.dataset.hzd); window.scrollTo(0,0); return; }
    const pe=e.target.closest("[data-hzpedit]"); if(pe && hyg){ hazardForm({past:true, id:pe.dataset.hzpedit}); return; }
    const pr=e.target.closest("[data-prhz]"); if(pr){ hazardPrint(pr.dataset.prhz); return; }
    const d=e.target.closest("[data-delhz]");
    if(d && confirm("Энэ аюулын бүртгэлийг устгах уу?")){ write({["hazards/"+d.dataset.delhz]:null, ["photos/"+d.dataset.delhz]:null}); toast("Устгалаа"); }
  });
  app.oninput = e=>{ if(e.target.id==="fq"){ HZF.q=e.target.value; draw(); } };
  app.onchange = e=>{
    const s=e.target.closest("[data-st]");
    if(s){ const x=normHazard(DB.hazards[s.dataset.st]); if(x && x.status!==s.value) write(hzStatusUpd(x, s.value, u)); return; }
    const m={frisk:"risk", falba:"alba", fwho:"who", ffrom:"from", fto:"to"}[e.target.id];
    if(m){ HZF[m]=e.target.value; draw(); }
  };
}
/* ---------- Аюулын дэлгэрэнгүй: хариуцагч, хугацаа, залруулах арга хэмжээ, түүх ---------- */
async function hazardDetail(id){
  const u = requireRole("hygiene","supervisor","manager"); if(!u) return;
  const raw = DB.hazards[id]; if(!raw){ toast("Олдсонгүй"); return hazardListPage(); }
  const x = normHazard(raw);
  view(()=>hazardDetail(id), false);
  const logs = Object.values(x.log||{}).filter(Boolean).sort((a,b)=>(b.ts||0)-(a.ts||0));
  const people = staffList();
  const LOGIC = {status:"check", assign:"userCheck", due:"calendar", corr:"edit", note:"file"};
  const app = mount(shell("аюул", `
    <div class="row-between wrap"><div>${phead(esc(x.area||"Аюул"), `${esc(x.date)} · Мэдээлэгч: ${esc(x.reporter||"—")}${x.via==="qr"?" · QR кодоор":""}${isPastHz(x)?" · Өмнөх бүртгэл":""}`)}</div>
      <div class="row-gap noprint"><button class="btn ghost sm" id="hb">${ic("back","sm")} Жагсаалт</button>${u.role==="hygiene"&&isPastHz(x)?`<button class="btn ghost sm" id="hped">${ic("edit","sm")} Засах</button>`:""}<button class="btn ghost sm" id="hp">${ic("download","sm")} Маягт хэвлэх / PDF</button></div></div>
    <div class="hzgrid">
      <div class="card hzcard ${hzOverdue(x)?"overdue":""}">
        <div class="row-between"><span class="row-gap">${stH(x.status)}${dueTxt(x)}${isPastHz(x)?`<span class="tagp past">Өмнөх бүртгэл</span>`:""}</span>${x.risk?`<span class="tagp risk ${HZ_HIGH(x.risk)?"hi":""}">Эрсдэл: ${esc(x.risk)}</span>`:""}</div>
        <div class="hzmeta"><span class="tagp">${esc((x.types||[]).join(", "))} ${x.cls?.length?"· "+esc(x.cls.join(", ")):""}</span></div>
        <p class="det">${esc(x.det||"")}</p>
        ${x.act?`<p class="muted"><b>Авсан шуурхай арга хэмжээ:</b> ${esc(x.act)}</p>`:""}
        <div class="people"><span>Хянасан: <b>${esc(x.reviewer||"—")}</b></span><span>Хариуцах хэлтэс: <b>${esc(x.acc||"—")}</b></span>${x.closedAt?`<span>Хаасан огноо: <b>${esc(x.closedAt)}</b></span>`:""}</div>
        <div class="thumbs" id="dph"></div>
      </div>
      ${u.role==="manager" && isPastHz(x)?`<div class="card"><p class="muted">Өмнөх бүртгэл — зөвхөн харах (менежер засах эрхгүй).</p></div>`:`<form class="card" id="hzt">
        <div class="ctitle">${ic("userCheck")}<h3>Хяналт, залруулах арга хэмжээ</h3></div>
        <div class="g2">
          <div><label class="f" for="tst">Төлөв</label><select id="tst">${HZ_ST.map(s=>`<option ${s===hzSt(x.status)?"selected":""}>${s}</option>`).join("")}</select></div>
          <div><label class="f" for="tdue">Гүйцэтгэх хугацаа</label><input type="date" id="tdue" value="${esc(x.due||"")}"/></div>
        </div>
        <label class="f" for="tas">Хариуцагч</label>
        <select id="tas"><option value="">— хариуцагчгүй —</option>${people.map(w=>`<option value="${esc(w.sap)}" ${w.sap===x.assignee?"selected":""}>${esc(w.name)} · ${esc(roleName(w.role))}${w.alba?" · "+esc(albaN(w.alba)):""}</option>`).join("")}</select>
        <label class="f" for="tcorr">Залруулах арга хэмжээ (төлөвлөгөө / гүйцэтгэл)</label>
        <textarea id="tcorr" maxlength="1000" rows="4" placeholder="Юу хийх, хэрхэн арилгах, урьдчилан сэргийлэх…">${esc(x.corr||"")}</textarea>
        <label class="f" for="tnote">Тэмдэглэл нэмэх (түүхэнд бичигдэнэ)</label>
        <textarea id="tnote" maxlength="600" rows="2" placeholder="Жишээ: Засварын хүсэлт илгээсэн"></textarea>
        <div class="actions"><button class="btn" type="submit">${ic("check")} Хадгалах</button></div>
      </form>`}
    </div>
    <div class="card"><div class="ctitle">${ic("history")}<h3>Түүх</h3><span class="muted">${logs.length} бичлэг</span></div>
      <ol class="timeline">${logs.map(l=>`<li><span class="tdot">${ic(LOGIC[l.kind]||"file","sm")}</span><div><b>${esc(l.text)}</b><span class="muted">${esc(l.by||"")} · ${esc(l.at||"")}</span></div></li>`).join("")}
        <li><span class="tdot">${ic("send","sm")}</span><div><b>Мэдээлэл ирсэн</b><span class="muted">${esc(x.reporter||"Нэргүй")} · ${esc(x.created||x.date||"")}</span></div></li></ol>
    </div>`));
  bindNav(app, e=>{
    if(e.target.closest("#hb")) hazardListPage();
    if(e.target.closest("#hp")) hazardPrint(id);
    if(e.target.closest("#hped") && u.role==="hygiene") hazardForm({past:true, id});
  });
  if($("#hzt")) app.onsubmit = e=>{
    e.preventDefault();
    if(u.role==="manager" && isPastHz(normHazard(DB.hazards[id]||{}))){ toast("Эрхгүй"); return; }
    const cur = normHazard(DB.hazards[id]||{}); if(!cur.id){ toast("Олдсонгүй"); return; }
    let upd = {};
    const st=$("#tst").value, due=$("#tdue").value, as=$("#tas").value, corr=$("#tcorr").value.trim(), note=$("#tnote").value.trim();
    const add = (k,t)=>{ const [p,v]=hzLogEntry(id,u,k,t); upd[p]=v; };
    if(st!==cur.status) upd = {...upd, ...hzStatusUpd(cur, st, u)};
    if(due!==(cur.due||"")){ upd["hazards/"+id+"/due"]=due||null; add("due", `Хугацаа: ${cur.due||"—"} → ${due||"—"}`); }
    if(as!==(cur.assignee||"")){ const w=DB.users[keyOf(as)]; upd["hazards/"+id+"/assignee"]=as||null; upd["hazards/"+id+"/assigneeName"]=w?w.name:null; add("assign", `Хариуцагч: ${cur.assigneeName||"—"} → ${w?w.name:"—"}`); }
    if(corr!==(cur.corr||"")){ upd["hazards/"+id+"/corr"]=corr||null; add("corr", "Залруулах арга хэмжээ: "+(corr||"(хоосолсон)")); }
    if(note) add("note", note);
    if(!Object.keys(upd).length){ toast("Өөрчлөлт алга"); return; }
    write(upd); toast("Хадгаллаа"); hazardDetail(id);
  };
  const ps = await getPhotos(id); const el=$("#dph");
  if(el) el.innerHTML = ps.slice(0,8).map(p=>`<img src="${esc(p)}" alt="Аюулын зураг" loading="lazy">`).join("");
}
const VERDICT = {huleegdej:"Хүлээгдэж байна", orjbolno:"Орж болно", ersdel:"Ажилд оруулахгүй"};
function infectListPage(){
  if(!requireRole("hygiene","manager")) return;
  view(infectListPage, true);
  const inf=list("infect").sort(byNew);
  const app = mount(shell("халдвар", `${phead("Халдвар — үр дүн гаргах", "Ажилтан бөглөсөн. Асуултыг засаж, орж болно / оруулахгүй-г эндээс тогтооно.")}
    <div class="row-gap noprint"><button class="btn" id="iedit">${ic("sliders")} Асуулт засах</button></div>
    ${inf.map(x=>{ const v = x.verdict && VERDICT[x.verdict] ? x.verdict : "huleegdej"; return `<div class="card">
      <div class="hello"><span class="avatar" aria-hidden="true">${esc(initials(x.name))}</span><div><b>${esc(x.name)}</b><div class="muted">${esc(x.date)} · ${esc(x.sap)} · ${esc(albaN(x.alba))}</div></div>${x.flag?`<span class="badge b-wait">Тийм</span>`:""}</div>
      <div class="qa">${arr(x.ans).map(a=>`<div class="item inl"><p>${esc(a.q)}</p><b class="${a.a==="Тийм"?"bad":""}">${esc(a.a)}</b></div>`).join("")}</div>
      <label class="f">Үр дүн</label>
      <select data-inf="${esc(x.id)}" class="v-${v}">${Object.entries(VERDICT).map(([k,l])=>`<option value="${k}" ${k===v?"selected":""}>${l}</option>`).join("")}</select>
    </div>`;}).join("")||`<div class="card">${emptyState("Халдварын асуумж алга","Хуваарьтай ажилтан ирэх өдрөө бөглөнө","virus")}</div>`}`));
  bindNav(app);
  $("#iedit").onclick = ()=>{ surveyDraft=null; surveyEditPage("infect"); };
  app.onchange = e=>{
    const s=e.target.closest("[data-inf]");
    if(s){ write({["infect/"+s.dataset.inf+"/verdict"]: s.value}); toast("Хадгаллаа"); }
  };
}
let BOOKF = "";
function bookPage(){
  if(!requireRole("hygiene","manager")) return;
  view(bookPage, true);
  const minExp = w=> hasWbNote(w) ? "0000" : (w.bookExp || "9999");
  const all = hbPeople().sort((a,b)=>minExp(a).localeCompare(minExp(b)) || a.name.localeCompare(b.name));
  const worst = w=> { if(hasWbNote(w)) return "leave"; const ss = HB_KINDS.map(k=>hState(w[HB[k].exp])); return ss.includes("exp")?"exp":ss.includes("soon")?"soon":ss.includes("none")?"none":"ok"; };
  const cnt = st=> all.filter(w=>worst(w)===st).length;
  const ws = BOOKF ? all.filter(w=>worst(w)===BOOKF) : all;
  const chip = (k,l)=>`<button type="button" class="chip ${BOOKF===k?"on":""}" data-bookf="${k}">${esc(l)}</button>`;
  const cell = (w,kind)=>{ const H=HB[kind], d=w[H.exp]; return `<td class="nowrap">${esc(d||"—")} ${expBadge(d,w)}${hasWbNote(w)?"":(d?`<div class="muted sm">${esc(hLeftTxt(d))}</div>`:"")}</td>`; };
  const app = mount(shell("дэвтэр", `${phead("Цагаан дэвтэр", "Дуусах хугацаагаар эрэмбэлсэн · мөр дээр дарж хувийн хуудсыг нээж сунгана / тайлбар оруулна")}
    <div class="chips" role="group" aria-label="Төлөвөөр шүүх">${chip("","Бүгд ("+all.length+")")}${chip("leave","Тайлбартай ("+cnt("leave")+")")}${chip("exp","Дууссан ("+cnt("exp")+")")}${chip("soon","Дуусах дөхсөн ("+cnt("soon")+")")}${chip("ok","Хүчинтэй ("+cnt("ok")+")")}${chip("none","Бүртгэлгүй ("+cnt("none")+")")}</div>
    <div class="card">
    ${tbl(["Нэр","SAP","Алба","Дэвтэр","Тайлбар",""], ws.map(w=>`<tr class="click" data-wp="${esc(w.sap)}"><td>${wpLink(w)}</td><td>${esc(w.sap)}</td><td>${esc(albaN(w.alba))}</td>${cell(w,"book")}<td>${hasWbNote(w)?esc(wbNoteTxt(w)):"—"}</td><td><button class="btn ghost sm" data-wp="${esc(w.sap)}">${ic("history","sm")} Сунгах</button></td></tr>`))}</div>`));
  bindNav(app, e=>{ const c=e.target.closest("[data-bookf]"); if(c){ BOOKF=c.dataset.bookf; bookPage(); } });
}
function rosterPage(){
  if(!requireRole("hygiene","manager")) return;
  view(rosterPage, true);
  const ws=workers().sort((a,b)=>a.name.localeCompare(b.name));
  const rs=list("roster").sort((a,b)=>String(b.arrive).localeCompare(String(a.arrive)));
  const app = mount(shell("хуваарь", `${phead("Талбарын хуваарь", "Ажилтны ирэх / гарах өдөр")}
    <form class="card" id="rf">
      <div class="g3">
        <div><label class="f" for="rsap">Ажилтан</label><select id="rsap">${ws.map(u=>`<option value="${esc(u.sap)}">${esc(u.name)} (${esc(u.sap)}) · ${esc(albaN(u.alba))}</option>`).join("")}</select></div>
        <div><label class="f" for="arrive">Ирэх өдөр</label><input type="date" id="arrive" value="${today()}" required/></div>
        <div><label class="f" for="leave">Гарах өдөр</label><input type="date" id="leave"/></div>
      </div>
      <div class="gap"></div><button class="btn" type="submit">${ic("plus")} Нэмэх</button>
    </form>
    <div class="card">${tbl(["Ирэх","Нэр","Алба","Гарах",""], rs.map(x=>{ const w=DB.users[keyOf(x.sap)];
      return `<tr${w?` class="click" data-wp="${esc(w.sap)}"`:""}><td>${esc(x.arrive)}</td><td>${w?wpLink(w, x.name):esc(x.name)}</td><td>${esc(albaN(w?.alba))}</td><td>${esc(x.leave||"")}</td><td><button class="btn warn sm" data-delr="${esc(x.id)}">${ic("trash","sm")} Устгах</button></td></tr>`;}), "Хуваарь бүртгээгүй байна")}</div>`));
  bindNav(app, e=>{
    const d=e.target.closest("[data-delr]");
    if(d && confirm("Хуваарийг устгах уу?")) write({["roster/"+d.dataset.delr]: null});
  });
  app.onsubmit = e=>{
    e.preventDefault();
    const u=DB.users[keyOf($("#rsap").value)]; if(!u) return;
    const arrive=$("#arrive").value, leave=$("#leave").value;
    if(leave && leave<arrive){ toast("Гарах өдөр ирэх өдрөөс өмнө байна"); return; }
    const id=keyOf(u.sap+"_"+arrive);
    write({["roster/"+id]: {id, sap:u.sap, name:u.name, arrive, leave}});
    toast("Нэмлээ");
  };
}

/* ======================= АЖИЛТНУУД ======================= */
function usersPage(editSap){
  const meU = requireRole("hygiene","supervisor","manager"); if(!meU) return;
  const isSup = meU.role==="supervisor";
  const isMgr = meU.role==="manager";
  if((isSup||isMgr) && editSap){ toast(isMgr?"Менежер засах эрхгүй":"Ахлах засах эрхгүй"); return usersPage(); }
  view(()=>usersPage(), !editSap);
  const all = isSup
    ? workers().filter(w=>!albaN(meU.alba) || albaN(w.alba)===albaN(meU.alba)).sort((a,b)=>a.name.localeCompare(b.name))
    : users().sort((a,b)=>(a.role+a.name).localeCompare(b.role+b.name));
  const ed = (!isSup && !isMgr && editSap) ? DB.users[keyOf(editSap)] : null;
  const fixedAlba = isSup && albaN(meU.alba) ? albaN(meU.alba) : null;
  const readOnlyUsers = isMgr;
  const opt = (vals, cur) => vals.map(v=>`<option value="${esc(v[0])}" ${v[0]===cur?"selected":""}>${esc(v[1])}</option>`).join("");
  const app = mount(shell("ажилтан", `${phead("Ажилтнууд", isSup ? (fixedAlba?`${esc(fixedAlba)} · зөвхөн ажилтан нэмнэ`:"Зөвхөн ажилтан нэмнэ (өөрийн алба)") : isMgr ? "Зөвхөн харах (засах/нэмэх эрхгүй)" : "Хэрэглэгч нэмэх, засах, Excel-ээр оруулах")}
    ${readOnlyUsers?"":`<form class="card" id="uf">
      <div class="ctitle">${ic(ed?"edit":"plus")}<h3>${ed?"Засах: "+esc(ed.name):"Шинэ ажилтан"}</h3></div>
      <div class="g3">
        <div><label class="f" for="usap">SAP / нэвтрэх нэр *</label><input id="usap" autocapitalize="none" autocorrect="off" spellcheck="false" required value="${esc(ed?.sap||"")}" ${ed?"readonly":""}/></div>
        <div><label class="f" for="unm">Нэр *</label><input id="unm" required value="${esc(ed?.name||"")}"/></div>
        ${isSup?`<div><label class="f">Үүрэг</label><input value="Ажилтан" readonly/></div>`
          :`<div><label class="f" for="urole">Үүрэг</label><select id="urole">${opt([["worker","Ажилтан"],["supervisor","Ахлах"],["hygiene","Аюулгүй ажиллагаа, эрүүл ахуйч"],["manager","Менежер"]], ed?.role||"worker")}</select></div>`}
        ${fixedAlba?`<div><label class="f">Алба</label><input id="ualba" value="${esc(fixedAlba)}" readonly/></div>`
          :`<div><label class="f" for="ualba">Алба</label><select id="ualba">${opt(ALBA.map(a=>[a,a]), albaN(ed?.alba)||"Бар")}</select></div>`}
        <div><label class="f" for="ugender">Хүйс</label><select id="ugender">${opt([["Эр","Эр"],["Эм","Эм"]], ed?.gender||"Эр")}</select></div>
        <div><label class="f" for="ujob">Албан тушаал / ажил</label><input id="ujob" value="${esc(ed?.job||"")}"/></div>
        <div><label class="f" for="uphone">Утас</label><input id="uphone" type="tel" inputmode="tel" maxlength="30" value="${esc(ed?.phone||"")}"/></div>
        <div><label class="f" for="upin">${ed?"Нууц үг шинэчлэх (хоосон бол хэвээр)":"Нууц үг *"} ${CLOUD_AUTH?"· ≥6":""}</label><input id="upin" type="password" autocomplete="new-password" ${ed?"":"required"} minlength="${CLOUD_AUTH?6:4}"/></div>
        ${isSup?"":`<div><label class="f" for="ubook">Цагаан дэвтэр дуусах</label><input type="date" id="ubook" value="${esc(ed?.bookExp||"")}"/></div>`}
      </div>
      <div class="gap"></div>
      <div class="row-gap"><button class="btn" type="submit">Хадгалах</button>${ed?'<button class="btn ghost" type="button" id="ucancel">Болих</button>':""}</div>
    </form>`}
    <div class="card"><div class="ctitle">${ic("users")}<h3>${isSup?"Албаны ажилтнууд":"Бүх хэрэглэгч"} (${all.length})</h3></div>
    ${!isSup && !isMgr && CLOUD_AUTH?`<p class="muted">Нэвтрэлт: <b>${all.filter(u=>u.uid).length}/${all.length}</b> шинэ (Firebase) нэвтрэлт рүү шилжсэн. Шилжээгүй хэрэглэгч хуучин PIN-ээрээ анх нэвтрэхэд автоматаар шилжинэ.</p>`:""}
    ${isSup
      ? tbl(["Нэр","SAP","Алба","Албан тушаал"], all.map(u=>`<tr class="click" data-wp="${esc(u.sap)}"><td>${wpLink(u)}</td><td>${esc(u.sap)}</td><td>${esc(albaN(u.alba))}</td><td>${esc(u.job||"")}</td></tr>`), "Ажилтан бүртгэгдээгүй")
      : tbl(["Нэр","SAP","Үүрэг","Алба","Албан тушаал",...(CLOUD_AUTH?["Нэвтрэлт"]:[]),...(isMgr?[]:[""])], all.map(u=>`<tr class="click" data-wp="${esc(u.sap)}"><td>${wpLink(u)}</td><td>${esc(u.sap)}</td><td>${esc(roleName(u.role))}</td><td>${esc(albaN(u.alba))}</td><td>${esc(u.job||"")}</td>${CLOUD_AUTH?`<td>${u.uid?'<span class="badge b-ok">Шилжсэн</span>':u.pinHash?'<span class="badge b-wait">Хуучин PIN</span>':'<span class="badge b-bad">Нууц үггүй</span>'}</td>`:""}
      ${isMgr?"":`<td class="nowrap"><button class="btn ghost sm" data-edit="${esc(u.sap)}">${ic("edit","sm")} Засах</button> ${u.sap===meU.sap?"":`<button class="btn warn sm" data-delu="${esc(u.sap)}">${ic("trash","sm")} Устгах</button>`}</td>`}</tr>`))}
    </div>
    ${isSup||isMgr?"":`<div class="card"><div class="ctitle">${ic("sheet")}<h3>Excel-ээр оруулах</h3></div>
      <p class="muted">Багана: SAP, Нэр, Алба, Хүйс, Ажил, Нууц үг, Цагаан дэвтэр</p>
      <button class="btn ghost" id="tmpl" type="button">${ic("download")} Загвар татах</button>
      <div class="gap"></div>
      <input type="file" id="ximp" accept=".xlsx"/>
      <div id="ximperr" class="muted"></div>
      <button class="btn" id="ximpok" type="button">Шалгаад оруулах</button>
    </div>`}`));
  bindNav(app, e=>{
    if(isSup || isMgr) return;
    const ebtn=e.target.closest("[data-edit]"); if(ebtn){ usersPage(ebtn.dataset.edit); window.scrollTo(0,0); return; }
    const d=e.target.closest("[data-delu]");
    if(d && confirm("Хэрэглэгчийг устгах уу? ("+d.dataset.delu+")")){ const du=DB.users[keyOf(d.dataset.delu)]; write({["users/"+keyOf(d.dataset.delu)]: null, ...(du&&du.uid?{["roles/"+du.uid]: null}:{})}); toast("Устгалаа"); }
  });
  if($("#ucancel")) $("#ucancel").onclick = ()=>usersPage();
  if(readOnlyUsers){ loadBestImgs(); return; }
  app.onsubmit = async e=>{
    e.preventDefault();
    if(isMgr){ toast("Менежер ажилтан нэмэх/засах эрхгүй"); return; }
    const sap=ed ? String(ed.sap) : sapKey($("#usap").value), pin=$("#upin").value.trim();
    if(!validKey(sap)){ toast("SAP-д . # $ [ ] / тэмдэгт орж болохгүй"); return; }
    if(!ed && DB.users[keyOf(sap)]){ toast("SAP давхардсан"); return; }
    const albaVal = fixedAlba || $("#ualba").value;
    const roleVal = isSup ? "worker" : $("#urole").value;
    if(isSup && roleVal!=="worker"){ toast("Ахлах зөвхөн ажилтан нэмнэ"); return; }
    if(isSup && fixedAlba && albaN(albaVal)!==fixedAlba){ toast("Зөвхөн өөрийн албанд нэмнэ"); return; }
    const rec = {...(ed||{}), sap, name:$("#unm").value.trim(), role:roleVal, alba:(ed && albaN(ed.alba)===albaN(albaVal)) ? ed.alba : albaN(albaVal)||albaVal, gender:$("#ugender").value,
      job:$("#ujob").value.trim(), phone:$("#uphone").value.trim().slice(0,30), bookExp: isSup ? (ed?.bookExp||"") : $("#ubook").value};
    if(!rec.phone) delete rec.phone;
    if(isSup && !rec.bookExp) delete rec.bookExp;
    delete rec.pin;
    if(!CLOUD_AUTH){
      if(pin && pin.length<4){ toast("Нууц үг дор хаяж 4 тэмдэгт"); return; }
      if(pin){ rec.pinHash = await hashPin(sap, pin); delete rec.mustChange; }
      write({["users/"+keyOf(sap)]: rec});
      toast("Хадгаллаа"); usersPage(); return;
    }
    // Firebase Auth горим
    const k = keyOf(sap); const upd = {};
    if(pin){
      if(pin.length<6){ toast("Нууц үг дор хаяж 6 тэмдэгт"); return; }
      if(!authSapOk(k)){ toast("SAP зөвхөн латин үсэг, тоо, - _ байна (нэвтрэлтэд)"); return; }
      if(navigator.onLine===false){ toast("Хэрэглэгчийн нэвтрэлт үүсгэхэд интернэт шаардлагатай"); return; }
      const btn = $("#uf button[type=submit]"); btn.disabled = true; btn.textContent = "Үүсгэж байна…";
      try{
        const a = await createAuthAccount(k, pin);
        if(ed && ed.uid && ed.uid!==a.uid) upd["roles/"+ed.uid] = null;   // хуучин бүртгэл эрхгүй болно
        upd["roles/"+a.uid] = {sap:k, role:rec.role, by:meU.sap, at:Date.now()};
        if(a.gen) upd["authgen/"+k] = a.gen;
        rec.uid = a.uid; rec.mustChange = true; delete rec.pinHash;
      }catch(ex){ console.warn("create auth", ex); toast("Нэвтрэлт үүсгэж чадсангүй: "+(ex.code||ex.message)); btn.disabled=false; btn.textContent="Хадгалах"; return; }
    } else if(!ed){ toast("Нууц үг оруулна уу"); return; }
    else if(ed.uid && ed.role!==rec.role){ if(isSup){ toast("Ахлах үүрэг солих эрхгүй"); return; } upd["roles/"+ed.uid+"/role"] = rec.role; }
    upd["users/"+k] = rec;
    write(upd);
    toast(pin?"Хадгаллаа · нэвтрэх эрх үүслээ":"Хадгаллаа"); usersPage();
  };
  if(isSup || isMgr) return;
  let pending=null;
  $("#tmpl").onclick=async ()=>{
    if(typeof ExcelJS==="undefined"){ toast("Excel сан ачаалагдаагүй байна"); return; }
    const wb=new ExcelJS.Workbook(); const s=wb.addWorksheet("Ажилтан");
    s.addRow(["SAP","Нэр","Алба","Хүйс","Ажил","Нууц үг","Цагаан дэвтэр"]);
    s.addRow(["50019999","Жишээ Нэр","Бар","Эр","Тогооч","","2026-12-31"]);
    downloadWb(wb, "EAHS_ajiltan_zagvar.xlsx");
  };
  $("#ximp").onchange=async e=>{
    const f=e.target.files[0]; if(!f) return;
    if(typeof ExcelJS==="undefined"){ toast("Excel сан ачаалагдаагүй байна"); return; }
    const wb=new ExcelJS.Workbook();
    try{ await wb.xlsx.load(await f.arrayBuffer()); }catch(err){ $("#ximperr").innerHTML="<div class='warnbox'>Файл уншиж чадсангүй</div>"; return; }
    const sh=wb.worksheets[0]; const rows=[]; const errs=[];
    const cell = (row,i)=>{ const v=row.getCell(i).value; return v&&typeof v==="object"&&"text" in v? String(v.text).trim() : String(v==null?"":v).trim(); };
    sh.eachRow((row,i)=>{
      if(i===1) return;
      const sap=sapKey(cell(row,1)), name=cell(row,2), alba=cell(row,3), gender=cell(row,4), job=cell(row,5), pin=cell(row,6);
      if(!sap) { errs.push(i+"-р мөр: SAP хоосон"); return; }
      if(!validKey(sap)) { errs.push(i+"-р мөр: SAP буруу тэмдэгттэй"); return; }
      if(!name) { errs.push(i+"-р мөр: Нэр хоосон"); return; }
      if(alba && !ALBA.includes(alba)) errs.push(i+"-р мөр: Алба «"+alba+"» → «"+albaN(alba)+"» болгож хадгална (Оффис / Бар)");
      if(gender && gender!=="Эр" && gender!=="Эм") errs.push(i+"-р мөр: Хүйс Эр/Эм биш");
      if(CLOUD_AUTH && (pin.length<6 || !authSapOk(sap))){ errs.push(i+"-р мөр: "+(!authSapOk(sap)?"SAP латин үсэг/тоо биш":"нууц үг 6-аас богино")+" — алгасна"); return; }
      if(!pin) errs.push(i+"-р мөр: Нууц үг хоосон — «1234» болно, солиулна уу");
      rows.push({sap,name,role:"worker",alba:alba?albaN(alba):"Оффис",gender:gender==="Эм"?"Эм":"Эр",job,pin:pin||"1234",
        bookExp:excelDate(row.getCell(7).value)});
    });
    pending=rows;
    $("#ximperr").innerHTML = (errs.length?("<div class='warnbox'>"+errs.map(esc).join("<br>")+"</div>"):"<div class='muted'>Алдаагүй.</div>")+"<div class='muted'>"+rows.length+" мөр бэлэн.</div>";
  };
  $("#ximpok").onclick=async ()=>{
    if(!pending||!pending.length){ toast("Файл сонгоно уу"); return; }
    const skip=[]; const upd={};
    for(const p of pending){
      if(DB.users[keyOf(p.sap)]) { skip.push(p.sap); continue; }
      if(CLOUD_AUTH){
        try{ const a = await createAuthAccount(keyOf(p.sap), p.pin); const rec={...p, uid:a.uid, mustChange:true}; delete rec.pin;
          upd["users/"+keyOf(p.sap)] = rec; upd["roles/"+a.uid] = {sap:keyOf(p.sap), role:"worker", by:meU.sap, at:Date.now()}; if(a.gen) upd["authgen/"+keyOf(p.sap)] = a.gen; }
        catch(ex){ console.warn("import auth", ex); skip.push(p.sap+" (нэвтрэлт үүсээгүй)"); }
        continue;
      }
      const rec={...p, pinHash: await hashPin(p.sap, p.pin)}; delete rec.pin;
      upd["users/"+keyOf(p.sap)] = rec;
    }
    if(Object.keys(upd).length) write(upd);
    alert("Орлоо: "+Object.keys(upd).filter(k=>k.startsWith("users/")).length + (skip.length?" · алгассан SAP: "+skip.join(", "):""));
    usersPage();
  };
}
function excelDate(v){
  if(v==null||v==="") return "";
  if(v instanceof Date) return ymd(v);
  if(typeof v==="number"){ const d=new Date(Math.round((v-25569)*86400*1000)); return d.toISOString().slice(0,10); }
  return String(v).slice(0,10);
}

/* ======================= ТАЙЛАН, ГРАФИК (inline SVG) ======================= */
const CH_COL = {blue:"#1747C8", blue2:"#7FA0EE", ok:"#157A3E", warn:"#E08A00", bad:"#C1272D", vio:"#5B3FD1", gray:"#A9B3C4", sun:"#FCC419"};
const RISK_COL = {"Бага":CH_COL.ok, "Дунд зэрэг":CH_COL.sun, "Их":CH_COL.warn, "Маш их":CH_COL.bad};
const ST_COL = {[HZ_PEND]:CH_COL.warn, [HZ_DONE]:CH_COL.ok};
let REPF = null;
function periodKey(d, g){ if(!d) return ""; const y=d.slice(0,4), m=+d.slice(5,7); return g==="q" ? `${y} Q${Math.ceil(m/3)}` : d.slice(0,7); }
function periodList(from, to, g){
  const out=[]; let y=+from.slice(0,4), m=+from.slice(5,7); const ey=+to.slice(0,4), em=+to.slice(5,7);
  while(y<ey || (y===ey && m<=em)){ const k=periodKey(`${y}-${String(m).padStart(2,"0")}-01`, g); if(out[out.length-1]!==k) out.push(k); if(++m>12){m=1;y++;} if(out.length>60) break; }
  return out;
}
const periodLabel = (k,g)=> g==="q" ? k : (["","1-р","2-р","3-р","4-р","5-р","6-р","7-р","8-р","9-р","10-р","11-р","12-р"][+k.slice(5,7)]+" сар"+(k.slice(5,7)==="01"?" "+k.slice(0,4):""));
/* Багана график (stacked) */
function svgBars(cats, series, opt={}){
  const W=640, H=opt.h||220, pl=34, pr=10, pt=12, pb=34, iw=W-pl-pr, ih=H-pt-pb;
  const tot = cats.map((_,i)=>series.reduce((s,se)=>s+(se.data[i]||0),0));
  const max = Math.max(1, ...tot); const step = Math.max(1, Math.ceil(max/4));
  const top = step*Math.ceil(max/step); const bw = Math.min(46, iw/cats.length*0.62);
  let g=""; for(let v=0; v<=top; v+=step){ const y=pt+ih-ih*v/top; g+=`<line x1="${pl}" x2="${W-pr}" y1="${y}" y2="${y}" class="gl"/><text x="${pl-6}" y="${y+4}" class="ax" text-anchor="end">${v}</text>`; }
  let b=""; cats.forEach((c,i)=>{ const cx = pl + iw*(i+.5)/cats.length; let acc=0;
    series.forEach(se=>{ const v=se.data[i]||0; if(!v) return; const h=ih*v/top; const y=pt+ih-ih*(acc+v)/top; acc+=v;
      b+=`<rect x="${(cx-bw/2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" fill="${se.color}" rx="2"><title>${esc(c.l)} · ${esc(se.name)}: ${v}</title></rect>`; });
    if(tot[i]) b+=`<text x="${cx}" y="${pt+ih-ih*tot[i]/top-4}" class="vl" text-anchor="middle">${tot[i]}</text>`;
    b+=`<text x="${cx}" y="${H-pb+16}" class="ax" text-anchor="middle">${esc(c.l)}</text>`; });
  return `<figure class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opt.title||"")}">${g}${b}</svg>${legend(series)}</figure>`;
}
/* Шугаман график (2 тэнхлэггүй, 0..max) */
function svgLine(cats, series, opt={}){
  const W=640, H=opt.h||200, pl=34, pr=10, pt=14, pb=34, iw=W-pl-pr, ih=H-pt-pb;
  const vals = series.flatMap(s=>s.data.filter(v=>v!=null)); const max = opt.max || Math.max(1, ...vals);
  let g="";
  if(opt.bands && max>=8){ // ядаргааны өнгөт бүс
    const Y = v => pt+ih-ih*Math.min(v,max)/max;
    g+=`<rect x="${pl}" y="${Y(3)}" width="${iw}" height="${Y(0)-Y(3)}" fill="#157A3E22"/><rect x="${pl}" y="${Y(7)}" width="${iw}" height="${Y(3)-Y(7)}" fill="#FCC41933"/><rect x="${pl}" y="${pt}" width="${iw}" height="${Y(7)-pt}" fill="#C1272D22"/>`;
    g+=`<text x="${W-pr-4}" y="${(Y(1.5)+4).toFixed(1)}" class="ax" text-anchor="end" fill="${CH_COL.ok}">Бага</text>`;
    g+=`<text x="${W-pr-4}" y="${(Y(5)+4).toFixed(1)}" class="ax" text-anchor="end" fill="${CH_COL.warn}">Дунд</text>`;
    g+=`<text x="${W-pr-4}" y="${(Y(10.5)+4).toFixed(1)}" class="ax" text-anchor="end" fill="${CH_COL.bad}">Өндөр</text>`;
  }
  [0,.25,.5,.75,1].forEach(f=>{ const y=pt+ih-ih*f; g+=`<line x1="${pl}" x2="${W-pr}" y1="${y}" y2="${y}" class="gl"/><text x="${pl-6}" y="${y+4}" class="ax" text-anchor="end">${+(max*f).toFixed(1)}</text>`; });
  const X = i=> pl + iw*(cats.length===1?.5:i/(cats.length-1));
  let l=""; series.forEach(se=>{ const pts = se.data.map((v,i)=>v==null?null:[X(i), pt+ih-ih*v/max]);
    let d=""; pts.forEach((p,i)=>{ if(!p) return; d += (d && pts[i-1] ? "L":"M")+p[0].toFixed(1)+" "+p[1].toFixed(1); });
    l+=`<path d="${d}" fill="none" stroke="${se.color}" stroke-width="2.5" stroke-linejoin="round"/>`;
    pts.forEach((p,i)=>{ if(p) l+=`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.5" fill="#fff" stroke="${se.color}" stroke-width="2"><title>${esc(cats[i].l)} · ${esc(se.name)}: ${se.data[i]}</title></circle>`; }); });
  cats.forEach((c,i)=> l+=`<text x="${X(i)}" y="${H-pb+16}" class="ax" text-anchor="middle">${esc(c.l)}</text>`);
  return `<figure class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opt.title||"")}">${g}${l}</svg>${legend(series)}</figure>`;
}
/* Хэвтээ багана */
function hbars(items){
  const max = Math.max(1, ...items.map(i=>i.v));
  return `<div class="hbars">${items.map(i=>`<div class="hb"><span>${esc(i.k)}</span><i><b style="width:${(100*i.v/max).toFixed(1)}%;background:${i.color||CH_COL.blue}"></b></i><em>${i.v}</em></div>`).join("")}</div>`;
}
/* Excel маягийн бүлэглэсэн багана */
function svgCols(cats, series, opt={}){
  const W=640, H=opt.h||240, pl=34, pr=10, pt=14, pb=30, iw=W-pl-pr, ih=H-pt-pb;
  const max = Math.max(1, ...series.flatMap(s=>s.data)); const step = Math.max(1, Math.ceil(max/5)); const top = step*Math.ceil(max/step);
  let g=""; for(let v=0; v<=top; v+=step){ const y=pt+ih-ih*v/top; g+=`<line x1="${pl}" x2="${W-pr}" y1="${y}" y2="${y}" class="gl"/><text x="${pl-6}" y="${y+4}" class="ax" text-anchor="end">${v}</text>`; }
  const gw = iw/cats.length, bw = Math.min(40, gw*0.7/series.length);
  let b=""; cats.forEach((c,i)=>{ const cx = pl + gw*(i+.5);
    series.forEach((se,j)=>{ const v=se.data[i]||0, h=ih*v/top, x=cx-bw*series.length/2+bw*j;
      b+=`<rect class="cb" x="${x.toFixed(1)}" y="${(pt+ih-h).toFixed(1)}" width="${(bw-1).toFixed(1)}" height="${h.toFixed(1)}" fill="${se.color}"><title>${esc(c.l)} · ${esc(se.name)}: ${v}</title></rect>`;
      if(v) b+=`<text x="${(x+bw/2).toFixed(1)}" y="${(pt+ih-h-4).toFixed(1)}" class="vl" text-anchor="middle">${v}</text>`; });
    b+=`<text x="${cx}" y="${H-pb+18}" class="ax xl" text-anchor="middle">${esc(c.l)}</text>`; });
  return `<figure class="chart xls"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opt.title||"")}"><line x1="${pl}" x2="${W-pr}" y1="${pt+ih}" y2="${pt+ih}" stroke="#bfbfbf"/>${g}${b}</svg><figcaption class="legend">${series.map(s=>`<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join("")}</figcaption></figure>`;
}
/* Сар бүр цагаан дэвтэр хийлгэсэн (олгосон/сунгасан) ажилтны тоо.
   Эх сурвалж: сунгалтын бүртгэл (iss, эсвэл бүртгэсэн огноо) + ажилтны одоогийн олгосон огноо. Нэг ажилтан нэг сард нэг удаа тоологдоно. */
function hbMonthly(from, to, alba){
  const per = periodList(from, to, "m"), seen = {book:new Set()}, out = {per, book:per.map(()=>0)};
  const add = (sap, kind, d, a)=>{ if(!sap || !d || !seen[kind] || (alba && albaN(a)!==alba)) return; d=String(d).slice(0,10); if(d<from || d>to) return;
    const i = per.indexOf(d.slice(0,7)), k = sap+"|"+d.slice(0,7); if(i<0 || seen[kind].has(k)) return; seen[kind].add(k); out[kind][i]++; };
  const ws = {}; workers().forEach(w=>ws[w.sap]=w);
  list("renew").forEach(r=>add(r.sap, r.kind, r.iss||r.date, ws[r.sap]?.alba||r.alba));
  Object.values(ws).forEach(w=>HB_KINDS.forEach(k=>add(w.sap, k, w[HB[k].iss], w.alba)));
  return out;
}
let HBMN = 6;
const legend = series => series.length>1 ? `<figcaption class="legend">${series.map(s=>`<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join("")}</figcaption>` : "";
function reportsPage(){
  const u = requireRole("hygiene","manager"); if(!u) return;
  view(reportsPage, true);
  if(!REPF){ const d=new Date(); d.setMonth(d.getMonth()-5); REPF = {from: ymd(new Date(d.getFullYear(), d.getMonth(), 1)), to: today(), g:"m", alba:""}; }
  const F = REPF; const inR = x=> x && x.date && x.date>=F.from && x.date<=F.to && (!F.alba || albaN(x.alba)===F.alba);
  const per = periodList(F.from, F.to, F.g); const cats = per.map(k=>({k, l:periodLabel(k,F.g)}));
  const idx = k=> per.indexOf(k); const zero = ()=> per.map(()=>0);
  // аюул
  const hz = list("hazards").map(normHazard).filter(inR);
  const riskSeries = HZ_RISK.map(([r])=>({name:r, color:RISK_COL[r], data:zero()}));
  const noRisk = {name:"Тодорхойгүй", color:CH_COL.gray, data:zero()};
  hz.forEach(x=>{ const i=idx(periodKey(x.date,F.g)); if(i<0) return; const s=riskSeries.find(s=>s.name===x.risk)||noRisk; s.data[i]++; });
  const typeCnt = HZ_TYPES.map(([t])=>({k:t, v:hz.filter(x=>(x.types||[]).includes(t)).length}));
  const stCnt = HZ_ST.map(s=>({k:s, v:hz.filter(x=>x.status===s).length, color:ST_COL[s]}));
  const clsCnt = HZ_CLS.map(([c])=>({k:c, v:hz.filter(x=>(x.cls||[]).includes(c)).length})).filter(x=>x.v).sort((a,b)=>b.v-a.v).slice(0,8);
  const od = hz.filter(hzOverdue).length;
  // ядаргаа — түвшинээр (Бага 0–3 ногоон / Дунд 4–7 шар / Өндөр 8+ улаан)
  const fa = list("fatigue").filter(inR);
  const fAvg = zero(), fN = zero(), fHi = zero(), fLo = zero(), fMid = zero();
  fa.forEach(x=>{ const i=idx(periodKey(x.date,F.g)); if(i<0) return; fN[i]++; fAvg[i]+= +x.score||0;
    const lv = fatLvIdx(x.level); if(lv===2 || x.level==="Өндөр") fHi[i]++; else if(lv===1) fMid[i]++; else fLo[i]++; });
  const avg = fAvg.map((s,i)=> fN[i]? +(s/fN[i]).toFixed(1) : null);
  const _fsum = a=>a.reduce((s,v)=>s+v,0);
  const fTot = fa.length, fCnt = {lo:_fsum(fLo), mid:_fsum(fMid), hi:_fsum(fHi)};
  const FAT_BANDS = [{name:"Бага (0–3)", color:CH_COL.ok, data:fLo}, {name:"Дунд (4–7)", color:CH_COL.sun, data:fMid}, {name:"Өндөр (8+)", color:CH_COL.bad, data:fHi}];
  // ариун цэврийн зөрчил
  const hc = list("hygcheck").filter(inR);
  const hFail = zero(), hOk = zero(), hInc = zero(); const critFail = HYG_CRIT.map(()=>0);
  hc.forEach(h=>{ const i=idx(periodKey(h.date,F.g)); if(i<0) return; rowsOf(h).forEach(r=>{ const st=rowStatus(r);
    (st==="fail"?hFail:st==="ok"?hOk:hInc)[i]++; HYG_CRIT.forEach((_,ci)=>{ if(cellVal(r,ci)==="no") critFail[ci]++; }); }); });
  // халдвар
  const inf = list("infect").filter(inR);
  const vS = [["orjbolno",CH_COL.ok],["ersdel",CH_COL.bad],["huleegdej",CH_COL.gray]].map(([k,c])=>({name:VERDICT[k], color:c, key:k, data:zero()}));
  inf.forEach(x=>{ const i=idx(periodKey(x.date,F.g)); if(i<0) return; (vS.find(s=>s.key===(x.verdict||"huleegdej"))||vS[2]).data[i]++; });
  const sum = (a)=>a.reduce((s,v)=>s+v,0);
  const rows = sum(hFail)+sum(hOk)+sum(hInc);
  // Цагаан дэвтэр: одоогийн төлөв (алба шүүлтүүрээр) + хугацаанд хийсэн сунгалт
  const hp = hbPeople().filter(w=>!F.alba || albaN(w.alba)===F.alba);
  const hCnt = kind=> ["ok","soon","exp","none"].map(st=>({k:H_ST[st][0], v:hp.filter(w=>!hasWbNote(w) && hState(w[HB[kind].exp])===st).length, color:{ok:CH_COL.ok, soon:CH_COL.warn, exp:CH_COL.bad, none:CH_COL.gray}[st]}));
  const hBad = hp.filter(w=>!hasWbNote(w) && HB_KINDS.some(k=>["soon","exp"].includes(hState(w[HB[k].exp])))).length;
  const hExpN = hp.filter(w=>!hasWbNote(w) && HB_KINDS.some(k=>hState(w[HB[k].exp])==="exp")).length;
  const labAll = labList();
  const labBad = labAll.filter(c=>["soon","exp"].includes(hState(c.exp))).length;
  const labExpN = labAll.filter(c=>hState(c.exp)==="exp").length;
  const labCnt = ["ok","soon","exp","none"].map(st=>({k:H_ST[st][0], v:labAll.filter(c=>hState(c.exp)===st).length, color:{ok:CH_COL.ok, soon:CH_COL.warn, exp:CH_COL.bad, none:CH_COL.gray}[st]}));
  const rn = list("renew").filter(x=>inR(x) && HB[x.kind||"book"] && (x.kind||"book")!=="exam");
  const rnS = HB_KINDS.map((k,j)=>({name:HB[k].l, color:j?CH_COL.vio:CH_COL.blue, data:zero()}));
  rn.forEach(x=>{ const i=idx(periodKey(x.date,F.g)); if(i<0) return; rnS[0].data[i]++; });
  const kpi = (cls,icn,t,v,s)=>`<div class="kpi ${cls}"><i>${ic(icn)}</i><div>${t}<b>${v}</b><span class="muted">${s}</span></div></div>`;
  const sec = (icn,t,body,extra="")=>`<section class="card rsec"><div class="ctitle">${ic(icn)}<h3>${t}</h3>${extra}</div>${body}</section>`;
  const app = mount(shell("тайлан", `
    <div class="rep">
    <div class="rephead">${phead("Тайлан, график", `${esc(F.from)} — ${esc(F.to)} · ${F.g==="q"?"Улирлаар":"Сараар"} · ${esc(F.alba||"Бүх алба")}`)}
      <img class="replogo" src="/logo.png" alt="Ерөө говь ХХК"/></div>
    <form class="card filters noprint" id="rf">
      <div class="frow">
        <div><label class="f" for="rfrom">Эхлэх</label><input type="date" id="rfrom" value="${esc(F.from)}" required/></div>
        <div><label class="f" for="rto">Дуусах</label><input type="date" id="rto" value="${esc(F.to)}" required/></div>
        <div><label class="f" for="rg">Хугацааны нэгж</label><select id="rg"><option value="m" ${F.g==="m"?"selected":""}>Сараар</option><option value="q" ${F.g==="q"?"selected":""}>Улирлаар</option></select></div>
        <div><label class="f" for="ralba">Алба</label><select id="ralba"><option value="">Бүх алба</option>${ALBA.map(a=>`<option ${F.alba===a?"selected":""}>${esc(a)}</option>`).join("")}</select></div>
        <div class="end row-gap"><button type="button" class="btn ghost sm" data-rq="3">3 сар</button><button type="button" class="btn ghost sm" data-rq="12">12 сар</button><button type="button" class="btn sm" id="rprint">${ic("printer","sm")} Хэвлэх</button></div>
      </div>
    </form>
    <div class="kpis">
      ${kpi("k-org","alert","Аюулын мэдээлэл",hz.length,`их/маш их: ${hz.filter(x=>HZ_HIGH(x.risk)).length}`)}
      ${kpi("k-red "+(od?"hot":""),"clock","Хугацаа хэтэрсэн",od,`нээлттэй: ${hz.filter(x=>HZ_OPEN(x.status)).length}`)}
      ${kpi("k-blu","battery","Ядаргааны асуумж",fa.length,`өндөр: ${sum(fHi)}`)}
      ${kpi("k-grn","drop","Ариун цэврийн шалгалт",rows,`ажиллахгүй: ${sum(hFail)}${rows?` (${Math.round(100*sum(hFail)/rows)}%)`:""}`)}
      ${kpi("k-vio","virus","Халдварын асуумж",inf.length,`оруулахгүй: ${sum(vS[1].data)}`)}
      ${kpi("k-red "+(hExpN?"hot":""),"book","Цагаан дэвтэр анхаарах",hBad,`дууссан: ${hExpN} · сунгасан: ${rn.length}`)}
      ${kpi("k-red "+(labExpN?"hot":""),"flask","Бүтээгдэхүүний шинжилгээ",labBad,`дууссан: ${labExpN} · бүртгэл: ${labAll.length}`)}
    </div>
    ${sec("alert","Аюулын мэдээлэл — эрсдлийн түвшингээр", hz.length? svgBars(cats, [...riskSeries, ...(sum(noRisk.data)?[noRisk]:[])], {title:"Аюул эрсдлээр"}) : emptyState("Энэ хугацаанд аюулын мэдээлэл алга","","alert"))}
    <div class="rgrid">
      ${sec("filter","Аюулын төрөл", hbars(typeCnt))}
      ${sec("check","Төлөв", hbars(stCnt))}
    </div>
    ${clsCnt.length? sec("map","Аюулын ангилал (эхний 8)", hbars(clsCnt)) : ""}
    ${sec("battery","Ядаргааны чиг хандлага", fa.length? `
      <p class="fatcap muted">Оноо: <b class="rk0">Бага 0–3</b> · <b class="rk1">Дунд 4–7</b> · <b class="rk2">Өндөр 8+</b>. Нийт ${fTot} бүртгэл: Бага ${fCnt.lo}, Дунд ${fCnt.mid}, Өндөр ${fCnt.hi}.</p>
      <div class="fatbands" aria-hidden="true"><span class="fb lo">Бага</span><span class="fb mid">Дунд</span><span class="fb hi">Өндөр</span></div>
      ${hbars([{k:"Бага (0–3)", v:fCnt.lo, color:CH_COL.ok},{k:"Дунд (4–7)", v:fCnt.mid, color:CH_COL.sun},{k:"Өндөр (8+)", v:fCnt.hi, color:CH_COL.bad}])}
      <h4 class="rsub">Түвшингээр — сар/улирал бүрт</h4>
      ${svgBars(cats, FAT_BANDS, {h:200, title:"Ядаргаа түвшингээр"})}
      <h4 class="rsub">Дундаж оноо (0–14) · ногоон≤3 · шар≤7 · улаан≥8</h4>
      ${svgLine(cats, [{name:"Дундаж оноо", color:CH_COL.blue, data:avg}], {max:14, title:"Ядаргааны дундаж оноо", bands:true})}` : emptyState("Ядаргааны асуумж алга","","battery"))}
    ${sec("drop","Ариун цэврийн шалгалт — зөрчил", rows? svgBars(cats, [{name:"Ажиллахгүй", color:CH_COL.bad, data:hFail}, {name:"Хангасан", color:CH_COL.ok, data:hOk}, {name:"Бүрэн бус", color:CH_COL.gray, data:hInc}], {title:"Ариун цэврийн шалгалт"})
        + `<h4 class="rsub">Үзүүлэлтээр хангаагүй тоо</h4>` + hbars(HYG_CRIT.map((c,i)=>({k:c, v:critFail[i], color:CH_COL.bad}))) : emptyState("Ариун цэврийн бүртгэл алга","","drop"))}
    ${sec("virus","Халдварын асуумжийн дүгнэлт", inf.length? svgBars(cats, vS, {title:"Халдвар"}) : emptyState("Халдварын асуумж алга","","virus"))}
    ${(()=>{ const to=today(), d=new Date(); d.setDate(1); d.setMonth(d.getMonth()-(HBMN-1)); const m=hbMonthly(ymd(d), to, F.alba);
      const cs=m.per.map(k=>({k, l:(+k.slice(5,7))+"сар"}));
      return sec("chart","Цагаан дэвтэр — сараар", svgCols(cs, [{name:"Цагаан дэвтэр", color:"#4472C4", data:m.book}], {title:"Цагаан дэвтэр сараар"})
        + `<p class="muted sm">Тухайн сард цагаан дэвтэр олгосон/сунгасан ажилтны тоо${F.alba?" · "+esc(F.alba):""}.</p>`,
        `<select id="hbmn" class="noprint" aria-label="Хугацаа" style="margin-left:auto;width:auto">${[3,6,12].map(n=>`<option value="${n}" ${HBMN===n?"selected":""}>Сүүлийн ${n} сар</option>`).join("")}</select>`).replace('class="card rsec"','class="card rsec" id="hbmon"'); })()}
    <div class="rgrid" id="rep-hb">
      ${sec("book","Цагаан дэвтэр — одоогийн төлөв", hbars(hCnt("book")))}
    </div>
    ${sec("history","Сунгалт (хугацаанд)", rn.length? svgBars(cats, rnS, {h:170, title:"Сунгалт"}) : emptyState("Энэ хугацаанд сунгалт бүртгээгүй","","history"))}
    ${hBad? sec("alert","Дуусах дөхсөн / дууссан ажилтнууд", tbl(["Ажилтан","SAP","Алба","Баримт","Дуусах","Төлөв"], healthAlerts(F.alba||null).map(a=>`<tr><td>${esc(a.w.name)}</td><td>${esc(a.w.sap)}</td><td>${esc(albaN(a.w.alba))}</td><td>${esc(HB[a.kind].l)}</td><td>${esc(a.exp)} <span class="muted">(${esc(hLeftTxt(a.exp))})</span></td><td>${hBadge(a.exp)}</td></tr>`))) : ""}
    ${sec("flask","Бүтээгдэхүүний шинжилгээ — одоогийн төлөв", labAll.length? hbars(labCnt) : emptyState("Шинжилгээний бичиг бүртгэгдээгүй","","flask"))}
    ${labBad? sec("alert","Дуусах дөхсөн / дууссан шинжилгээ", tbl(["Бүтээгдэхүүн","Бичгийн №","Шинжилгээ","Нягтлангаас","Дуусах","Төлөв"], labAlerts().map(a=>`<tr><td>${esc(a.c.name||"")}</td><td>${esc(a.c.certNo||"")}</td><td>${esc(a.c.analyzed||"")}</td><td>${esc(a.c.received||"")}</td><td>${esc(a.c.exp)} <span class="muted">(${esc(hLeftTxt(a.c.exp))})</span></td><td>${hBadge(a.c.exp)}</td></tr>`))) : ""}
    <p class="muted repfoot">Гаргасан: ${esc(u.name)} · ${esc(nowStr())} · ЭАХС — Ерөө говь ХХК</p>
    </div>`));
  bindNav(app, e=>{
    const q=e.target.closest("[data-rq]"); if(q){ const d=new Date(); d.setMonth(d.getMonth()-(+q.dataset.rq-1)); REPF={...REPF, from: ymd(new Date(d.getFullYear(), d.getMonth(), 1)), to: today()}; reportsPage(); return; }
    if(e.target.closest("#rprint")) window.print();
  });
  app.onchange = e=>{
    if(e.target.id==="hbmn"){ HBMN = +e.target.value||6; reportsPage(); return; }
    if(!e.target.closest("#rf")) return;
    const from=$("#rfrom").value, to=$("#rto").value;
    if(!from || !to || from>to){ toast("Огнооны муж буруу"); return; }
    REPF = {from, to, g:$("#rg").value, alba:$("#ralba").value}; reportsPage();
  };
}

/* ======================= QR КОД ======================= */
let _qrLib = null;
function loadQr(){
  if(window.qrcode) return Promise.resolve(window.qrcode);
  return _qrLib ||= new Promise((res, rej)=>{ const s=document.createElement("script"); s.src="/vendor/qrcode.js"; s.onload=()=>res(window.qrcode); s.onerror=()=>{ _qrLib=null; rej(new Error("qr")); }; document.head.appendChild(s); });
}
const qrUrl = area => location.origin + "/?hazard&area=" + encodeURIComponent(area);
function qrSvg(text, cls="qrsvg"){
  const q = window.qrcode(0, "M"); q.addData(text); q.make();
  const n = q.getModuleCount(), m = 4; let d = "";
  for(let r=0;r<n;r++) for(let c=0;c<n;c++) if(q.isDark(r,c)) d += `M${c+m} ${r+m}h1v1h-1z`;
  return `<svg class="${cls}" viewBox="0 0 ${n+2*m} ${n+2*m}" shape-rendering="crispEdges" role="img" aria-label="QR: ${esc(text)}"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
const qrAreas = ()=> { const s = DB.settings.qr; const extra = Array.isArray(s?.areas) ? s.areas : Object.values(s?.areas||{});
  return [...new Set([...ALBA, ...extra.filter(a=>typeof a==="string" && a.trim())])]; };
async function qrPage(){
  const u = requireRole("hygiene","manager"); if(!u) return;
  view(qrPage, true);
  const app = mount(shell("qr", `${phead("QR код — аюул мэдээлэх", "Талбай бүрт наах QR. Уншуулахад «Аюулыг мэдээлэх» маягт тухайн газар бөглөгдсөн нээгдэнэ.")}<div id="qrb"><p class="muted">Ачаалж байна…</p></div>`));
  try{ await loadQr(); }catch{ $("#qrb").innerHTML = `<div class="card">${emptyState("QR сан ачаалагдсангүй","Сүлжээгээ шалгаад дахин оролдоно уу","qr")}</div>`; return; }
  if(VIEW.fn!==qrPage || !$("#qrb")) return;
  const areas = qrAreas(); const extra = areas.filter(a=>!ALBA.includes(a));
  $("#qrb").innerHTML = `
    <form class="card" id="qadd"><div class="ctitle">${ic("map")}<h3>Талбай нэмэх</h3></div>
      <div class="frow"><input id="qnew" maxlength="60" placeholder="Жишээ: Агуулах №2, Гал тогоо" aria-label="Шинэ талбайн нэр"/><button class="btn" type="submit">${ic("plus","sm")} Нэмэх</button></div>
      <p class="muted">Алба: ${ALBA.map(esc).join(", ")} үргэлж жагсаалтад байна (зөвхөн 2 алба).</p></form>
    <form class="card" id="qsel"><div class="ctitle">${ic("qr")}<h3>Хэвлэх стикер сонгох</h3><span class="muted">A4 хуудсанд 8 стикер (2×4)</span></div>
      <div class="qrgrid">${areas.map(a=>`<label class="qritem"><input type="checkbox" value="${esc(a)}" checked/>${qrSvg(qrUrl(a))}<b>${esc(a)}</b>
        <span class="row-gap"><input type="number" min="1" max="24" value="1" data-copies="${esc(a)}" aria-label="${esc(a)} хувь"/> хувь
        ${extra.includes(a)?`<button type="button" class="btn ghost sm" data-qdel="${esc(a)}" aria-label="${esc(a)} устгах">${ic("trash","sm")}</button>`:""}</span>
        <a class="muted qrlink" href="${esc(qrUrl(a))}" target="_blank" rel="noopener">${esc(qrUrl(a))}</a></label>`).join("")}</div>
      <div class="actions"><button class="btn" type="submit">${ic("printer")} A4 стикер хуудас</button></div></form>`;
  const saveAreas = list=> write({"settings/qr": {areas: list}});
  app.onsubmit = e=>{
    e.preventDefault();
    if(e.target.id==="qadd"){ const v=$("#qnew").value.trim().replace(/\s+/g," "); if(!v) return;
      if(qrAreas().includes(v)){ toast("Аль хэдийн байна"); return; } saveAreas([...extra, v]); toast("Нэмлээ"); qrPage(); return; }
    const pick = $$("#qsel input[type=checkbox]:checked").map(c=>c.value);
    if(!pick.length){ toast("Талбай сонгоно уу"); return; }
    const items = pick.flatMap(a=>{ const n=Math.min(24, Math.max(1, +($(`[data-copies="${CSS.escape(a)}"]`)?.value)||1)); return Array(n).fill(a); });
    qrPrint(items);
  };
  bindNav(app, e=>{ const d=e.target.closest("[data-qdel]"); if(d){ e.preventDefault(); if(confirm(`«${d.dataset.qdel}» талбайг устгах уу?`)){ saveAreas(extra.filter(a=>a!==d.dataset.qdel)); qrPage(); } } });
}
async function qrPrint(items){
  if(!requireRole("hygiene")) return;
  await loadQr();
  view(()=>qrPrint(items), false);
  const pages = []; for(let i=0;i<items.length;i+=8) pages.push(items.slice(i,i+8));
  const app = mount(`
    <div class="printbar noprint"><button class="btn sm" id="pdl">${ic("download","sm")} PDF татах</button><button class="btn ghost sm" id="pp">${ic("printer","sm")} Хэвлэх (A4)</button><button class="btn ghost sm" id="pb">${ic("back","sm")} QR код</button><span class="muted">${items.length} стикер · ${pages.length} хуудас</span></div>
    <div class="sheet-wrap"><div class="qrsheet">${pages.map(p=>`<section class="qrpage">${p.map(a=>`<div class="qrst">
      <div class="qrst-h"><img src="/logo.png" alt="Ерөө говь ХХК"/><div><b>АЮУЛЫГ МЭДЭЭЛ</b><span>Report a hazard</span></div></div>
      <div class="qrst-b">${qrSvg(qrUrl(a), "qrsvg big")}<div class="qrst-t"><small>Талбай / Area</small><b>${esc(a)}</b><p>Утасныхаа камераар уншуулж, харсан аюулаа шууд мэдээлнэ үү.</p><i>Нэвтрэх шаардлагагүй · OT-03</i></div></div>
      </div>`).join("")}</section>`).join("")}</div></div>`);
  $("#pp").onclick = ()=>window.print();
  $("#pb").onclick = ()=>qrPage();
}

/* ======================= МЭДЭГДЭЛ ======================= */
const seenKey = ()=> LS+"seen_"+(session ? keyOf(session.sap) : "");
function notifList(){
  const u = me(); if(!u || u.role==="worker") return [];
  return list("notifs").filter(n=> n && n.id && !(n.type==="health" && n.kind==="exam") && (n.type==="infect" ? (u.role==="hygiene" || u.role==="manager") : (u.role==="hygiene" || u.role==="manager" || !n.alba || albaN(n.alba)===albaN(u.alba)))).sort((a,b)=>(b.ts||0)-(a.ts||0));
}
const readSet = ()=> new Set(lsGet(seenKey(), []) || []);
function markRead(ids){ const r=readSet(); ids.forEach(i=>r.add(i)); lsSet(seenKey(), [...r].slice(-800)); }
function unreadCount(){ const r=readSet(); return notifList().filter(n=>!r.has(n.id)).length; }
/* Шинэ мэдэгдэл ирэхэд: апп доторх toast + хөтчийн мэдэгдэл (зөвшөөрсөн бол) */
function onNotifs(){
  const u = me(); if(!u || u.role==="worker") return;
  const k = LS+"lastpush_"+keyOf(u.sap);
  const ns = notifList(); const maxTs = ns.reduce((m,n)=>Math.max(m, n.ts||0), 0);
  const last = lsGet(k, null);
  if(last==null){ lsSet(k, maxTs); return; }          // анх ачаалахад хуучныг дуугаргахгүй
  const fresh = ns.filter(n=>(n.ts||0)>last && n.bySap!==u.sap);
  if(maxTs>last) lsSet(k, maxTs);
  if(!fresh.length) return;
  toast(ic("bell","sm")+" "+fresh[0].title, true);
  fresh.slice(0,3).forEach(showBrowserNotif);
}
async function showBrowserNotif(n){
  if(!("Notification" in window) || Notification.permission!=="granted") return;
  const opts = {body: n.body||"", icon:"/icon-192.png", badge:"/icon-192.png", tag:"eahs-"+n.id, data:{url:"/?n="+encodeURIComponent(n.id)}};
  try{
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if(reg && reg.showNotification){ await reg.showNotification(n.title, opts); return; }
  }catch(e){ console.warn("sw notif", e && e.message); }
  try{ const nn = new Notification(n.title, opts); nn.onclick = ()=>{ window.focus(); openNotif(n.id); }; }catch(e){ console.warn("notif", e && e.message); }
}
function openNotif(id){
  const n = (DB.notifs||{})[id]; if(!n) return notifPage();
  markRead([id]);
  if(n.type==="hazard" && DB.hazards[n.ref]) return hazardDetail(n.ref);
  if(n.type==="hygfail" && DB.hygcheck[n.ref]){ const h=DB.hygcheck[n.ref]; return hygEdit(h.date, h.alba, h.id); }
  if(n.type==="svfix" && DB.svcheck[n.ref]) return svEdit(n.ref);
  if(n.type==="hygfix" && DB.hygcheck[n.ref]){ const h=DB.hygcheck[n.ref]; return hygEdit(h.date, h.alba, h.id); }
  if(n.type==="health" && DB.users[keyOf(n.ref)]){ WP.from = notifPage; return workerProfile(n.ref); }
  if(n.type==="lab" && (DB.labcerts||{})[n.ref]) return labPage(null, n.ref);
  if(n.type==="infect") return infectListPage();
  if(n.type==="fatint" && (DB.fatint||{})[n.ref]){ const r=DB.fatint[n.ref]; return fatIntForm(r.fatId, r.id); }
  notifPage();
}
const NLEVEL = {critical:["Маш их эрсдэл","b-bad","alert"], high:["Их эрсдэл","b-wait","alert"], fail:["Ажиллахгүй","b-bad","drop"],
  hexp:["Дууссан","b-bad","book"], hsoon:["Дуусах дөхсөн","b-wait","book"],
  lexp:["Дууссан","b-bad","flask"], lsoon:["Дуусах дөхсөн","b-wait","flask"],
  infect:["Халдвар","b-wait","virus"], ok:["Залруулсан","b-ok","checks"]};
function notifPage(){
  const u = requireRole("hygiene","supervisor","manager"); if(!u) return;
  view(notifPage, true);
  const ns = notifList(); const r = readSet();
  const perm = !("Notification" in window) ? "none" : Notification.permission;
  const permHtml = perm==="granted" ? `<span class="badge b-ok">Хөтчийн мэдэгдэл асаалттай</span>`
    : perm==="denied" ? `<span class="badge b-bad">Хөтчийн мэдэгдлийг хориглосон — хөтчийн тохиргооноос зөвшөөрнө</span>`
    : perm==="none" ? `<span class="badge b-wait">Энэ хөтөч мэдэгдэл дэмжихгүй</span>`
    : `<button class="btn sm" id="nperm">${ic("bell","sm")} Хөтчийн мэдэгдэл асаах</button>`;
  const app = mount(shell("мэдэгдэл", `${phead("Мэдэгдэл", u.role==="supervisor"?`${esc(albaN(u.alba))} — их/маш их эрсдэлтэй аюул, «Ажиллахгүй» ажилтан, цагаан дэвтэр / бүтээгдэхүүний шинжилгээ`:"Их/маш их эрсдэлтэй аюул, «Ажиллахгүй» ажилтан, цагаан дэвтэр / бүтээгдэхүүний шинжилгээ")}
    <div class="card row-between wrap nperm"><div class="row-gap">${permHtml}</div>
      <button class="btn ghost sm" id="nall" ${ns.some(n=>!r.has(n.id))?"":"disabled"}>${ic("checks","sm")} Бүгдийг уншсан</button></div>
    <p class="muted">Нүүр хуудасны «Мэдэгдэл асаах» товчийг дарсан бол апп/сайт хаалттай байсан ч эдгээр мэдэгдэл утсанд ирнэ.</p>
    <div class="card nlist">${ns.map(n=>{ const L=NLEVEL[n.level]||["Мэдэгдэл","b-new","bell"]; const un=!r.has(n.id);
      return `<button class="nitem ${un?"unread":""}" data-nid="${esc(n.id)}"><span class="nic ${esc(n.level||"")}">${ic(L[2])}</span>
        <span class="nbody"><b>${esc(n.title||"")}</b><span>${esc(n.body||"")}</span><small>${esc(n.by||"")} · ${n.ts?esc(new Date(n.ts).toLocaleString("mn-MN")):""}${n.alba?" · "+esc(albaN(n.alba)):""}</small></span>
        <span class="badge ${L[1]}">${esc(L[0])}</span></button>`; }).join("") || emptyState("Мэдэгдэл алга","Их эрсдэлтэй аюул эсвэл «Ажиллахгүй» тэмдэглэгдэхэд энд гарна","bell")}</div>`));
  bindNav(app, async e=>{
    const it=e.target.closest("[data-nid]"); if(it){ openNotif(it.dataset.nid); return; }
    if(e.target.closest("#nall")){ markRead(ns.map(n=>n.id)); notifPage(); return; }
    if(e.target.closest("#nperm")){
      try{ const p = await Notification.requestPermission(); if(p==="granted"){ toast("Мэдэгдэл асаалаа"); showBrowserNotif({id:"test", title:"ЭАХС мэдэгдэл асаалттай", body:"Их эрсдэлтэй аюул, «Ажиллахгүй» ажилтны мэдээлэл энд ирнэ."}); } }
      catch(err){ console.warn("perm", err); }
      notifPage();
    }
  });
}

/* ======================= ЗӨВЛӨМЖ (аюулгүй ажиллагаа, эрүүл ахуйч → ажилтан) ======================= */
/* advice/{id} = {title,text,date,prio,target:{type:all|alba|workers, alba, saps:{sap:true}},by,bySap,ts,updatedAt,updatedBy,log/{lid}}
   adviceIdx/{id} = {t,a,date,ts} (ажилтан өөрт хамаарахыг олох; текстгүй) · adviceTo/{sap}/{id} = ts (сонгосон ажилтан)
   adviceAck/{sap}/{id} = {ts,at,name} (ажилтан зөвхөн өөрийнхийг нэг удаа бичнэ) */
const ADV_PRIO = {normal:["Энгийн","b-new"], high:["Чухал","b-wait"], urgent:["Яаралтай","b-bad"]};
const advPrio = p => { const P = ADV_PRIO[p] || ADV_PRIO.normal; return `<span class="badge ${P[1]}">${P[0]}</span>`; };
function advTargets(a, w){
  if(!a || !w) return false; const t = a.target || {};
  if(t.type==="all") return true;
  if(t.type==="alba") return albaN(t.alba)===albaN(w.alba);
  return !!(t.saps && t.saps[keyOf(w.sap)]);
}
const advRecipients = a => workers().filter(w=>advTargets(a, w)).sort((x,y)=>x.name.localeCompare(y.name));
function advTargetTxt(a){
  const t = a.target || {};
  if(t.type==="all") return "Бүх ажилтан";
  if(t.type==="alba") return "Алба: "+albaN(t.alba);
  const ss = Object.keys(t.saps||{}); const nm = ss.map(s=>DB.users[s]?.name || s);
  return `Ажилтан (${ss.length}): ${nm.slice(0,3).join(", ")}${ss.length>3?"…":""}`;
}
const advAck = (id, sap) => ((DB.adviceAck||{})[keyOf(sap)]||{})[id];
const advLive = a => !!(a && a.date && a.date<=today());     // ирээдүйн огноотой бол тэр өдрөөс харагдана
const advSort = (a,b)=> String(b.date||"").localeCompare(String(a.date||"")) || (b.ts||0)-(a.ts||0);
const myAdvice = u => list("advice").filter(a=>advLive(a) && advTargets(a, u)).sort(advSort);
const myUnseen = u => myAdvice(u).filter(a=>!advAck(a.id, u.sap));
function advAckStats(a){
  const rs = advRecipients(a); const yes = rs.filter(w=>advAck(a.id, w.sap));
  return {rs, yes, no: rs.filter(w=>!advAck(a.id, w.sap))};
}
let ADVF = "all", ADVQ = "";
/* ---------- Зөвлөмжийн зураг (Storage-гүй, RTDB base64) ----------
   advice/{id}/imgs/{iid} = {w,h,size,o,ts} — жижиг мэдээлэл; агуулга advimg/{id}/{iid} = dataURL (тусдаа, харуулах үед л татна). */
const ADV_IMG_MAX = 4;
let ADV_DRAFT = {key:null, add:[], del:{}};   // маягтын түр зураг — шууд дахин зурахад алдагдахгүй
const advImgList = a => Object.entries((a && a.imgs) || {}).filter(([,m])=>m && typeof m==="object")
  .sort((x,y)=>(x[1].o||0)-(y[1].o||0) || (x[1].ts||0)-(y[1].ts||0)).map(([iid,m])=>({iid, ...m}));
async function getAdvImg(id, iid){
  const k = id+"/"+iid; if(ADVIMG[k]) return ADVIMG[k];
  if(!_fb) return null;
  try{ const v = (await _fb.ref(ROOT+"/advimg/"+id+"/"+iid).once("value")).val(); if(typeof v==="string" && v.startsWith("data:image/")){ ADVIMG[k] = v; return v; } return null; }
  catch(e){ console.warn("advimg", e && (e.code||e.message)); return null; }
}
function advImgsHtml(a, cls=""){
  const im = advImgList(a); if(!im.length) return "";
  return `<div class="advimgs ${cls}" aria-label="Зураг (${im.length})">${im.map((m,i)=>`<button type="button" class="advth" data-advimg="${esc(a.id)}" data-iid="${esc(m.iid)}" aria-label="Зураг ${i+1} / ${im.length} — томруулах"><span class="muted sm">…</span></button>`).join("")}</div>`;
}
function loadAdvThumbs(root){
  (root||document).querySelectorAll("[data-advimg]:not([data-ld])").forEach(async el=>{
    el.dataset.ld = "1";
    const d = await getAdvImg(el.dataset.advimg, el.dataset.iid);
    if(el.isConnected) el.innerHTML = d ? `<img src="${esc(d)}" alt=""/>` : `<span class="muted sm">Ачаалагдсангүй</span>`;
  });
}
function advImgClick(e){
  const b = e.target.closest("[data-advimg]"); if(!b) return false;
  e.preventDefault(); openAdvLightbox(b.dataset.advimg, b.dataset.iid); return true;
}
function openAdvLightbox(id, iid){
  const a = (DB.advice||{})[id]; const im = advImgList(a); if(!im.length) return;
  let i = Math.max(0, im.findIndex(m=>m.iid===iid));
  closeModal("advlb");
  const m = document.createElement("div"); m.id = "advlb"; m.className = "modal-bg lb fs";
  m.innerHTML = `<div class="advlbx" role="dialog" aria-modal="true" aria-labelledby="advlbt">
    <div class="advlb-top"><div><small id="advlbn"></small><b id="advlbt">${esc(a.title||"Зураг")}</b></div>
      <button class="btn ghost sm advlb-x" type="button" id="advlbclose" aria-label="Хаах">✕</button></div>
    <div class="advlb-stage" id="advlbstage"><img id="advlbimg" alt="" draggable="false"/></div>
    <div class="advlb-foot">${im.length>1?`<button class="btn ghost sm" type="button" id="advlbprev">${ic("back","sm")} Өмнөх</button><button class="btn ghost sm" type="button" id="advlbnext">Дараах ${ic("chev","sm")}</button>`:""}
      <button class="btn ghost sm" type="button" id="advlbzout" aria-label="Жижигрүүлэх">−</button>
      <button class="btn ghost sm" type="button" id="advlbzin" aria-label="Томруулах">+</button>
      <button class="btn sm" type="button" id="advlbclose2">Хаах</button></div>
    <p class="advlb-hint muted">Хоёр хуруугаар томруулна · Esc / дэвсгэр дарж хаана</p></div>`;
  document.body.appendChild(m); document.body.classList.add("modal-open");
  const stage = m.querySelector("#advlbstage"), img = m.querySelector("#advlbimg");
  let z = 1, tx = 0, ty = 0;
  const apply = ()=>{ img.style.transform = `translate(${tx}px,${ty}px) scale(${z})`; };
  const resetZ = ()=>{ z=1; tx=0; ty=0; apply(); };
  const show = async ()=>{ const cur = i; m.querySelector("#advlbn").textContent = `Зураг ${i+1} / ${im.length}`;
    img.removeAttribute("src"); img.alt = `Зураг ${i+1}`; resetZ();
    const d = await getAdvImg(id, im[cur].iid); if(img.isConnected && cur===i && d) img.src = d; };
  const close = ()=>{ closeModal("advlb"); document.querySelector("#advmodal #advok")?.focus(); };
  const step = d=>{ i = (i+d+im.length)%im.length; show(); };
  m.querySelector("#advlbclose").onclick = close; m.querySelector("#advlbclose2").onclick = close;
  m.querySelector("#advlbclose").focus();
  m.querySelector("#advlbzin").onclick = ()=>{ z = Math.min(4, +(z+0.4).toFixed(2)); apply(); };
  m.querySelector("#advlbzout").onclick = ()=>{ z = Math.max(1, +(z-0.4).toFixed(2)); if(z===1){tx=0;ty=0;} apply(); };
  if(im.length>1){ m.querySelector("#advlbprev").onclick = ()=>step(-1); m.querySelector("#advlbnext").onclick = ()=>step(1); }
  m.onclick = ev=>{ if(ev.target===m || ev.target===stage) close(); };
  m.onkeydown = ev=>{ ev.stopPropagation(); if(ev.key==="Escape") close(); else if(im.length>1 && ev.key==="ArrowLeft") step(-1); else if(im.length>1 && ev.key==="ArrowRight") step(1); };
  /* pinch + pan (гар утас) */
  let pts = null, baseZ = 1, baseD = 0, pan0 = null;
  const dist = (a,b)=> Math.hypot(a.clientX-b.clientX, a.clientY-b.clientY);
  const mid = (a,b)=> ({x:(a.clientX+b.clientX)/2, y:(a.clientY+b.clientY)/2});
  stage.addEventListener("touchstart", ev=>{
    if(ev.touches.length===2){ pts = [...ev.touches]; baseZ = z; baseD = dist(pts[0], pts[1])||1; pan0 = null; }
    else if(ev.touches.length===1 && z>1){ pan0 = {x:ev.touches[0].clientX-tx, y:ev.touches[0].clientY-ty}; pts=null; }
  }, {passive:true});
  stage.addEventListener("touchmove", ev=>{
    if(pts && ev.touches.length===2){ ev.preventDefault(); z = Math.min(4, Math.max(1, baseZ * dist(ev.touches[0], ev.touches[1])/baseD)); apply(); }
    else if(pan0 && ev.touches.length===1 && z>1){ ev.preventDefault(); tx = ev.touches[0].clientX-pan0.x; ty = ev.touches[0].clientY-pan0.y; apply(); }
  }, {passive:false});
  stage.addEventListener("touchend", ()=>{ pts=null; pan0=null; if(z<1.05) resetZ(); }, {passive:true});
  stage.addEventListener("wheel", ev=>{ ev.preventDefault(); const d = ev.deltaY>0?-0.15:0.15; z = Math.min(4, Math.max(1, +(z+d).toFixed(2))); if(z===1){tx=0;ty=0;} apply(); }, {passive:false});
  show();
}
/* Маягт доторх зургийн хэсэг (одоо байгаа − хассан + шинэ) */
function advDraftKeep(ed){ return ed ? advImgList(ed).filter(m=>!ADV_DRAFT.del[m.iid]) : []; }
function advDraftHtml(ed){
  const keep = advDraftKeep(ed), n = keep.length + ADV_DRAFT.add.length;
  return `<span class="f">Зураг <span class="muted">(${n}/${ADV_IMG_MAX})</span></span>
    ${n?`<div class="advimgs draft">${keep.map((m,i)=>`<figure class="advfig"><button type="button" class="advth" data-advimg="${esc(ed.id)}" data-iid="${esc(m.iid)}" aria-label="Зураг ${i+1} томруулах"><span class="muted sm">…</span></button><button type="button" class="advrm" data-advrm="${esc(m.iid)}" aria-label="Зураг ${i+1} хасах">${ic("trash","sm")}</button></figure>`).join("")}${ADV_DRAFT.add.map((d,j)=>`<figure class="advfig new"><span class="advth"><img src="${esc(d.data)}" alt="Шинэ зураг ${j+1}"/></span><button type="button" class="advrm" data-advrmnew="${j}" aria-label="Шинэ зураг ${j+1} хасах">${ic("trash","sm")}</button><figcaption>${esc(fmtSize(d.size||0))}</figcaption></figure>`).join("")}</div>`:""}
    ${n<ADV_IMG_MAX?`<div class="wbup"><label class="btn ghost sm" for="adimg">${ic("upload","sm")} Зураг нэмэх</label><input type="file" id="adimg" accept="image/*" multiple class="vh"/>
      <label class="btn ghost sm" for="adcam">${ic("camera","sm")} Зураг авах</label><input type="file" id="adcam" accept="image/*" capture="environment" class="vh"/>
      <span class="muted sm">Дээд тал нь ${ADV_IMG_MAX} · зураг бүр ~300 КБ хүртэл шахагдана</span></div>`:`<p class="muted sm">Дээд тал нь ${ADV_IMG_MAX} зураг — нэмэхийн тулд аль нэгийг хасна уу.</p>`}
    <div id="adimgprog" class="muted sm" role="status" aria-live="polite"></div>`;
}
function advDraftBind(ed){
  const box = $("#advimgup"); if(!box) return;
  const dk = ed ? ed.id : "new";
  const redraw = ()=>{ const b = $("#advimgup"); if(!b) return; b.innerHTML = advDraftHtml(ed); advDraftBind(ed); };
  loadAdvThumbs(box);
  const add = async files=>{
    const fs = [...(files||[])]; if(!fs.length) return;
    const room = ADV_IMG_MAX - advDraftKeep(ed).length - ADV_DRAFT.add.length;
    if(room<=0){ toast(`Дээд тал нь ${ADV_IMG_MAX} зураг`); return; }
    if(fs.length>room) toast(`Дээд тал нь ${ADV_IMG_MAX} зураг — эхний ${room}-ийг авлаа`);
    const pr = $("#adimgprog"); if(pr) pr.textContent = "Шахаж байна…";
    VIEW.live = false;   // маягт бөглөж байхад шууд дахин зурахгүй
    for(const f of fs.slice(0, room)){
      if(!/^image\//.test(f.type||"")){ toast("Зөвхөн зураг (JPG, PNG…) оруулна уу"); continue; }
      try{ const r = await prepWbFile(f); if(ADV_DRAFT.key!==dk) return; ADV_DRAFT.add.push({data:r.data, w:r.w, h:r.h, size:r.size}); }
      catch(err){ toast(err.message); }
    }
    redraw();
  };
  ["adimg","adcam"].forEach(i=>{ const inp = document.getElementById(i); if(inp) inp.onchange = ev=>{ ev.stopPropagation(); const f = [...inp.files]; inp.value = ""; add(f); }; });
  box.onclick = e=>{
    const r = e.target.closest("[data-advrm]"); if(r){ e.stopPropagation(); ADV_DRAFT.del[r.dataset.advrm] = true; VIEW.live = false; redraw(); return; }
    const rn = e.target.closest("[data-advrmnew]"); if(rn){ e.stopPropagation(); ADV_DRAFT.add.splice(+rn.dataset.advrmnew, 1); redraw(); return; }
  };
}

function advicePage(editId){
  const u = requireRole("hygiene","manager"); if(!u) return;
  const ed = editId ? (DB.advice||{})[editId] : null;
  const dk = ed ? ed.id : "new"; if(ADV_DRAFT.key!==dk) ADV_DRAFT = {key:dk, add:[], del:{}};
  view(()=>advicePage(), !ed && !ADV_DRAFT.add.length);
  const all = list("advice").sort(advSort);
  const shown = all.filter(a=> ADVF==="live" ? advLive(a) : ADVF==="sched" ? !advLive(a) : ADVF==="open" ? advLive(a) && advAckStats(a).no.length>0 : true);
  const t = ed?.target || {type:"all"};
  const sel = new Set(Object.keys(t.saps||{}));
  const ws = workers().sort((a,b)=>a.name.localeCompare(b.name));
  const chip = (k,l,n)=>`<button type="button" class="chip ${ADVF===k?"on":""}" data-advf="${k}">${esc(l)} (${n})</button>`;
  const app = mount(shell("зөвлөмж", `${phead("Зөвлөмж", "Ажилтнуудад зөвлөмж илгээх · танилцсан эсэхийг хянах")}
    <form class="card advform" id="advf" novalidate>
      <div class="ctitle">${ic(ed?"edit":"chat")}<h3>${ed?"Зөвлөмж засах":"Шинэ зөвлөмж"}</h3>${ed?`<span class="muted">${esc(ed.date||"")}</span>`:""}</div>
      <label class="f" for="adt">Гарчиг *</label><input id="adt" maxlength="200" required value="${esc(ed?.title||"")}" placeholder="Жишээ: Гар угаах дүрэм"/>
      <label class="f" for="adx">Зөвлөмж *</label><textarea id="adx" rows="6" maxlength="5000" required placeholder="Зөвлөмжийн дэлгэрэнгүй…">${esc(ed?.text||"")}</textarea>
      <div class="g3">
        <div><label class="f" for="add">Огноо</label><input type="date" id="add" value="${esc(ed?.date||today())}" required/></div>
        <div><label class="f" for="adp">Ач холбогдол</label><select id="adp">${Object.entries(ADV_PRIO).map(([k,[l]])=>`<option value="${k}" ${(ed?.prio||"normal")===k?"selected":""}>${l}</option>`).join("")}</select></div>
        <div><label class="f" for="ada">Алба</label><select id="ada" ${t.type==="alba"?"":"disabled"}>${ALBA.map(a=>`<option ${albaN(t.alba||"Бар")===a?"selected":""}>${esc(a)}</option>`).join("")}</select></div>
      </div>
      <fieldset class="advtgt"><legend class="f">Хэнд</legend>
        ${[["all","Бүх ажилтан"],["alba","Алба"],["workers","Сонгосон ажилтан"]].map(([k,l])=>`<label class="seg"><input type="radio" name="adtt" value="${k}" ${t.type===k?"checked":""}/><span>${l}</span></label>`).join("")}
      </fieldset>
      <div class="advpick" id="advpick" ${t.type==="workers"?"":"hidden"}>
        <div class="row-gap"><input type="search" id="advq" placeholder="Нэр, SAP-аар хайх" aria-label="Ажилтан хайх"/><span class="muted sm" id="advsel">${sel.size} сонгосон</span></div>
        <div class="advlist">${ws.map(w=>`<label class="advw"><input type="checkbox" name="adts" value="${esc(w.sap)}" ${sel.has(keyOf(w.sap))?"checked":""}/><span><b>${esc(w.name)}</b><small>SAP ${esc(w.sap)} · ${esc(albaN(w.alba))}</small></span></label>`).join("") || `<p class="muted">Ажилтан бүртгэгдээгүй</p>`}</div>
      </div>
      <div class="advimgup" id="advimgup">${advDraftHtml(ed)}</div>
      <p class="muted" id="advcnt"></p>
      ${ed?`<label class="chk"><input type="checkbox" id="adreset"/> Дахин танилцуулах (танилцсан бүртгэлийг цэвэрлэж, ажилтанд дахин гарна)</label>`:""}
      <div class="gap"></div>
      <div class="row-gap"><button class="btn" type="submit">${ic("send","sm")} ${ed?"Хадгалах":"Илгээх"}</button>${ed?'<button class="btn ghost" type="button" id="adcancel">Болих</button>':""}</div>
    </form>
    <div class="chips" role="group" aria-label="Шүүлтүүр">${chip("all","Бүгд",all.length)}${chip("live","Идэвхтэй",all.filter(advLive).length)}${chip("open","Танилцаагүй үлдсэн",all.filter(a=>advLive(a)&&advAckStats(a).no.length).length)}${chip("sched","Товлосон",all.filter(a=>!advLive(a)).length)}</div>
    <div class="advitems">${shown.map(a=>{ const st = advAckStats(a); const n = st.rs.length, y = st.yes.length; const pct = n ? Math.round(100*y/n) : 0;
      return `<article class="card advitem prio-${esc(a.prio||"normal")}" data-adv="${esc(a.id)}">
        <div class="row-between wrap"><div><div class="row-gap">${advPrio(a.prio)}${advLive(a)?"":'<span class="badge b-closed">Товлосон</span>'}<span class="muted sm">${esc(a.date||"")}</span></div>
          <h3 class="advt">${esc(a.title||"")}</h3><p class="muted sm">${esc(advTargetTxt(a))} · ${esc(a.by||"")}</p></div>
          <div class="row-gap"><button class="btn ghost sm" data-advd="${esc(a.id)}">${ic("userCheck","sm")} Танилцсан</button><button class="btn ghost sm" data-adve="${esc(a.id)}">${ic("edit","sm")} Засах</button><button class="btn warn sm" data-advx="${esc(a.id)}">${ic("trash","sm")} Устгах</button></div></div>
        <p class="advtext clamp">${esc(a.text||"")}</p>
        ${advImgsHtml(a)}
        <div class="ackbar"><i style="width:${pct}%"></i></div><p class="muted sm">Танилцсан: <b>${y}/${n}</b>${n?` (${pct}%)`:""}${a.log?` · Засварын түүх: ${Object.keys(a.log).length}`:""}</p>
      </article>`; }).join("") || `<div class="card">${emptyState("Зөвлөмж алга","Дээрх маягтаар шинэ зөвлөмж илгээнэ үү","chat")}</div>`}</div>`));
  const recount = ()=>{
    const type = (app.querySelector("input[name=adtt]:checked")||{}).value || "all";
    $("#ada").disabled = type!=="alba"; $("#advpick").hidden = type!=="workers";
    const n = app.querySelectorAll("input[name=adts]:checked").length; $("#advsel").textContent = n+" сонгосон";
    const tg = advTargetFromForm(app); const c = workers().filter(w=>advTargets({target:tg}, w)).length;
    $("#advcnt").innerHTML = `${ic("users","sm")} Хүлээн авагч: <b>${c}</b> ажилтан`;
  };
  recount();
  app.oninput = e=>{ if(e.target.id==="advq"){ const q=e.target.value.trim().toLowerCase(); app.querySelectorAll(".advw").forEach(l=>{ l.hidden = q && !l.textContent.toLowerCase().includes(q); }); } };
  app.onchange = e=>{ if(e.target.closest("#advf")) recount(); };
  if($("#adcancel")) $("#adcancel").onclick = ()=>{ ADV_DRAFT = {key:null, add:[], del:{}}; advicePage(); };
  advDraftBind(ed); loadAdvThumbs(app);
  bindNav(app, e=>{
    if(advImgClick(e)) return;
    const f = e.target.closest("[data-advf]"); if(f){ ADVF = f.dataset.advf; advicePage(); return; }
    const d = e.target.closest("[data-advd]"); if(d){ adviceDetail(d.dataset.advd); window.scrollTo(0,0); return; }
    const ee = e.target.closest("[data-adve]"); if(ee){ ADV_DRAFT = {key:null, add:[], del:{}}; advicePage(ee.dataset.adve); window.scrollTo(0,0); return; }
    const x = e.target.closest("[data-advx]"); if(x){ const a=(DB.advice||{})[x.dataset.advx]; if(a && confirm(`«${a.title}» зөвлөмжийг устгах уу? Танилцсан бүртгэл ч устна.`)) deleteAdvice(a); }
  });
  app.onsubmit = e=>{ e.preventDefault(); saveAdvice(app, ed, u); };
}
function advTargetFromForm(app){
  const type = (app.querySelector("input[name=adtt]:checked")||{}).value || "all";
  if(type==="alba") return {type, alba: $("#ada").value};
  if(type==="workers"){ const saps = {}; app.querySelectorAll("input[name=adts]:checked").forEach(c=>{ saps[keyOf(c.value)] = true; }); return {type, saps}; }
  return {type:"all"};
}
function saveAdvice(app, ed, u){
  const title = $("#adt").value.trim().slice(0,200), text = $("#adx").value.trim().slice(0,5000), date = $("#add").value, prio = $("#adp").value;
  if(!title){ toast("Гарчиг оруулна уу"); $("#adt").focus(); return; }
  if(!text){ toast("Зөвлөмжийн текст оруулна уу"); $("#adx").focus(); return; }
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){ toast("Огноо буруу"); return; }
  const target = advTargetFromForm(app);
  if(target.type==="workers" && !Object.keys(target.saps).length){ toast("Дор хаяж нэг ажилтан сонгоно уу"); return; }
  const ts = Date.now(), id = ed ? ed.id : keyOf("adv_"+ts.toString(36));
  const upd = {}, lid = uid();
  // зураг: мэдээлэл advice/{id}/imgs, агуулга advimg/{id}/{iid}
  const dr = ADV_DRAFT.key===(ed ? ed.id : "new") ? ADV_DRAFT : {add:[], del:{}};
  const keep = ed ? advImgList(ed).filter(m=>!dr.del[m.iid]) : [];
  const imgs = {};
  keep.forEach((m,i)=>{ imgs[m.iid] = {w:m.w||0, h:m.h||0, size:m.size||0, o:i, ts:m.ts||ts}; });
  dr.add.slice(0, Math.max(0, ADV_IMG_MAX-keep.length)).forEach((d,j)=>{ const iid = keyOf("i"+uid()); imgs[iid] = {w:d.w||0, h:d.h||0, size:d.size||0, o:keep.length+j, ts}; upd[`advimg/${id}/${iid}`] = d.data; });
  const hasImgs = Object.keys(imgs).length > 0;
  if(ed){
    advImgList(ed).forEach(m=>{ if(dr.del[m.iid]) upd[`advimg/${id}/${m.iid}`] = null; });
    upd[`advice/${id}/imgs`] = hasImgs ? imgs : null;
    Object.assign(upd, {[`advice/${id}/title`]:title, [`advice/${id}/text`]:text, [`advice/${id}/date`]:date, [`advice/${id}/prio`]:prio, [`advice/${id}/target`]:target,
      [`advice/${id}/updatedAt`]:nowStr(), [`advice/${id}/updatedBy`]:u.name});
    upd[`advice/${id}/log/${lid}`] = {ts, at:nowStr(), by:u.name, kind:"edited", prev:{title:ed.title||"", text:ed.text||"", date:ed.date||"", prio:ed.prio||"normal", target:advTargetTxt(ed), imgs:advImgList(ed).length}};
    Object.keys(ed.target?.saps||{}).forEach(s=>{ if(!target.saps || !target.saps[s]) upd[`adviceTo/${s}/${id}`] = null; });
    if($("#adreset")?.checked) Object.keys(DB.adviceAck||{}).forEach(s=>{ if((DB.adviceAck[s]||{})[id]) upd[`adviceAck/${s}/${id}`] = null; });
  } else {
    upd["advice/"+id] = {id, title, text, date, prio, target, by:u.name, bySap:u.sap, ts, at:nowStr(), ...(hasImgs?{imgs}:{}), log:{[lid]:{ts, at:nowStr(), by:u.name, kind:"created", ...(hasImgs?{imgs:Object.keys(imgs).length}:{})}}};
  }
  upd["adviceIdx/"+id] = {t:target.type, ...(target.type==="alba"?{a:albaN(target.alba)}:{}), date, ts: ed?.ts || ts};
  Object.keys(target.saps||{}).forEach(s=>{ upd[`adviceTo/${s}/${id}`] = ed?.ts || ts; });
  write(upd);
  ADV_DRAFT = {key:null, add:[], del:{}};
  toast(ed ? "Зөвлөмж хадгалагдлаа" : "Зөвлөмж илгээгдлээ");
  advicePage();
}
function deleteAdvice(a){
  const upd = {["advice/"+a.id]: null, ["adviceIdx/"+a.id]: null, ["advimg/"+a.id]: null};
  Object.keys(a.target?.saps||{}).forEach(s=>{ upd[`adviceTo/${s}/${a.id}`] = null; });
  Object.keys(DB.adviceAck||{}).forEach(s=>{ if((DB.adviceAck[s]||{})[a.id]) upd[`adviceAck/${s}/${a.id}`] = null; });
  write(upd); toast("Устгалаа"); advicePage();
}
function adviceDetail(id){
  const u = requireRole("hygiene"); if(!u) return;
  const a = (DB.advice||{})[id]; if(!a){ toast("Зөвлөмж олдсонгүй"); return advicePage(); }
  view(()=>adviceDetail(id), true);
  const st = advAckStats(a);
  const logs = Object.values(a.log||{}).sort((x,y)=>(y.ts||0)-(x.ts||0));
  const row = (w, ack)=>`<tr class="click" data-wp="${esc(w.sap)}"><td>${wpLink(w)}</td><td>${esc(w.sap)}</td><td>${esc(albaN(w.alba))}</td><td>${ack?`<span class="badge b-ok">Танилцсан</span> <span class="muted sm">${esc(ack.at||"")}</span>`:'<span class="badge b-wait">Танилцаагүй</span>'}</td></tr>`;
  const app = mount(shell("зөвлөмж", `${phead(esc(a.title||"Зөвлөмж"), `${esc(a.date||"")} · ${esc(advTargetTxt(a))}`, `<button class="btn ghost sm" id="advback">${ic("back","sm")} Буцах</button>`)}
    <section class="card advitem prio-${esc(a.prio||"normal")}"><div class="row-gap">${advPrio(a.prio)}${advLive(a)?"":'<span class="badge b-closed">Товлосон</span>'}<span class="muted sm">${esc(a.by||"")} · ${esc(a.at||"")}${a.updatedAt?" · засварласан: "+esc(a.updatedAt):""}</span></div>
      <p class="advtext">${esc(a.text||"")}</p>${advImgsHtml(a,"lg")}</section>
    <div class="kpis kpis3">
      <div class="kpi k-blu"><i>${ic("users")}</i><div>Хүлээн авагч<b>${st.rs.length}</b><span class="muted">ажилтан</span></div></div>
      <div class="kpi k-grn"><i>${ic("userCheck")}</i><div>Танилцсан<b>${st.yes.length}</b><span class="muted">${st.rs.length?Math.round(100*st.yes.length/st.rs.length):0}%</span></div></div>
      <div class="kpi k-org ${st.no.length?"hot":""}"><i>${ic("clock")}</i><div>Танилцаагүй<b>${st.no.length}</b><span class="muted">ажилтан</span></div></div>
    </div>
    <section class="card" id="ackcard"><div class="ctitle">${ic("userCheck")}<h3>Танилцсан эсэх</h3></div>
      ${tbl(["Ажилтан","SAP","Алба","Төлөв"], [...st.no.map(w=>row(w,null)), ...st.yes.sort((x,y)=>(advAck(a.id,y.sap).ts||0)-(advAck(a.id,x.sap).ts||0)).map(w=>row(w, advAck(a.id, w.sap)))], "Хүлээн авагч ажилтан алга")}</section>
    <section class="card"><div class="ctitle">${ic("history")}<h3>Түүх</h3></div>
      <ol class="hbhist">${logs.map(l=>`<li><div><b>${l.kind==="edited"?"Засварласан":"Үүсгэсэн"}</b> <span class="muted sm">${esc(l.by||"")} · ${esc(l.at||"")}${!l.prev && l.imgs?` · ${esc(l.imgs)} зураг`:""}</span>
        ${l.prev?`<details class="advprev"><summary>Өмнөх хувилбар</summary><p><b>${esc(l.prev.title)}</b> · ${esc(l.prev.date)} · ${esc((ADV_PRIO[l.prev.prio]||ADV_PRIO.normal)[0])} · ${esc(l.prev.target||"")}${l.prev.imgs?` · ${esc(l.prev.imgs)} зураг`:""}</p><p class="advtext">${esc(l.prev.text)}</p></details>`:""}</div></li>`).join("") || `<li class="legacy"><span class="muted">Түүх алга</span></li>`}</ol></section>`));
  $("#advback").onclick = ()=>{ advicePage(); window.scrollTo(0,0); };
  loadAdvThumbs(app);
  bindNav(app, e=>{ advImgClick(e); });
}
/* ---------- Ажилтан: pop-up + өмнөх зөвлөмж ---------- */
let ADV_DISMISSED = false;   // «Дараа» дарсан бол энэ удаад дахин гаргахгүй (дараагийн нээлтэд гарна)
function closeModal(id){ const m = document.getElementById(id); if(m){ m.remove(); if(!document.querySelector(".modal-bg")) document.body.classList.remove("modal-open"); } }
function maybeAdvicePopup(u){
  if(!u || u.role!=="worker" || ADV_DISMISSED) return;
  const q = myUnseen(u);
  const open = document.getElementById("advmodal");
  if(open){ const c = open.querySelector("#advctr"); if(c) c.textContent = q.length>1 ? ` · 1 / ${q.length}` : ""; return; }   // шинэ зөвлөмж ирвэл тоолуурыг шинэчилнэ
  if(!q.length) return;
  showAdviceModal(u, q[0], q.length);
}
function showAdviceModal(u, a, total){
  closeModal("advmodal");
  const m = document.createElement("div");
  m.id = "advmodal"; m.className = "modal-bg";
  m.innerHTML = `<div class="modal prio-${esc(a.prio||"normal")}" role="dialog" aria-modal="true" aria-labelledby="advmt">
    <div class="mhead"><span class="mic">${ic("chat")}</span><div><small>Аюулгүй ажиллагаа, эрүүл ахуйчийн зөвлөмж<span id="advctr">${total>1?` · 1 / ${total}`:""}</span></small><h3 id="advmt">${esc(a.title||"")}</h3></div></div>
    <div class="row-gap">${advPrio(a.prio)}<span class="muted sm">${esc(a.date||"")} · ${esc(a.by||"")}</span></div>
    <div class="mbody advtext">${esc(a.text||"")}</div>
    ${advImgsHtml(a,"pop")}
    <div class="mfoot"><button class="btn ghost" type="button" id="advlater">Дараа унших</button><button class="btn" type="button" id="advok">${ic("check","sm")} Танилцлаа</button></div>
  </div>`;
  document.body.appendChild(m); document.body.classList.add("modal-open");
  loadAdvThumbs(m); m.addEventListener("click", e=>{ advImgClick(e); });
  const ok = m.querySelector("#advok"); ok.focus();
  m.querySelector("#advlater").onclick = ()=>{ ADV_DISMISSED = true; closeModal("advmodal"); };
  m.onkeydown = e=>{ if(e.key==="Escape"){ ADV_DISMISSED = true; closeModal("advmodal"); } };
  ok.onclick = ()=>{
    ackAdvice(u, a);
    closeModal("advmodal");
    const rest = myUnseen(u);
    if(rest.length) showAdviceModal(u, rest[0], rest.length); else toast("Баярлалаа — танилцсан нь бүртгэгдлээ");
  };
}
function ackAdvice(u, a){
  if(advAck(a.id, u.sap)) return;
  write({[`adviceAck/${keyOf(u.sap)}/${a.id}`]: {ts:Date.now(), at:nowStr(), name:String(u.name||"").slice(0,100)}});
}
function workerAdvicePage(){
  const u = me(); if(!u) return landing();
  view(workerAdvicePage, true);
  const all = myAdvice(u);
  const app = mount(`${appbar("Зөвлөмж", esc(u.name), true)}
    <main class="page">
    <p class="muted">Аюулгүй ажиллагаа, эрүүл ахуйчаас танд ирсэн зөвлөмжүүд (${all.length})</p>
    ${all.map(a=>{ const ack = advAck(a.id, u.sap); return `<article class="card advitem prio-${esc(a.prio||"normal")}" data-wadv="${esc(a.id)}">
      <div class="row-gap">${advPrio(a.prio)}<span class="muted sm">${esc(a.date||"")} · ${esc(a.by||"")}</span></div>
      <h3 class="advt">${esc(a.title||"")}</h3><p class="advtext">${esc(a.text||"")}</p>
      ${advImgsHtml(a)}
      ${ack?`<p class="muted sm">${ic("check","sm")} Танилцсан: ${esc(ack.at||"")}</p>`:`<button class="btn sm" data-wack="${esc(a.id)}">${ic("check","sm")} Танилцлаа</button>`}
    </article>`; }).join("") || `<div class="card">${emptyState("Зөвлөмж алга","Аюулгүй ажиллагаа, эрүүл ахуйч зөвлөмж илгээхэд энд харагдана","chat")}</div>`}
    <button class="btn ghost" id="wab">${ic("back","sm")} Буцах</button></main>`);
  const back = ()=>{ workerHome(); window.scrollTo(0,0); };
  $("#wab").onclick = back; $("[data-hback]").onclick = back;
  loadAdvThumbs(app);
  app.onclick = e=>{ if(advImgClick(e)) return; const b = e.target.closest("[data-wack]"); if(b){ const a=(DB.advice||{})[b.dataset.wack]; if(a){ ackAdvice(u, a); toast("Танилцсан нь бүртгэгдлээ"); workerAdvicePage(); } } };
}

/* ======================= ЦАГААН ДЭВТРИЙН ФАЙЛ ======================= */
/* Firebase Storage ашиглахгүй (Blaze шаардана): RTDB-д base64. Мэдээлэл wbfiles/{id}, агуулга wbdata/{id} (тусдаа → жагсаалт хурдан). */
const WB_IMG_MAX = 300*1024, WB_PDF_MAX = 1024*1024, WB_IMG_PX = 1600;
const fmtSize = n => n>=1024*1024 ? (n/1024/1024).toFixed(2)+" МБ" : Math.max(1, Math.round(n/1024))+" КБ";
const dataBytes = d => Math.floor((String(d).length - String(d).indexOf(",") - 1) * 3/4);
const readDataUrl = f => new Promise((res, rej)=>{ const r = new FileReader(); r.onerror = ()=>rej(r.error); r.onload = ()=>res(r.result); r.readAsDataURL(f); });
function loadImg(f){
  return new Promise((res, rej)=>{ const url = URL.createObjectURL(f); const img = new Image();
    img.onload = ()=>{ URL.revokeObjectURL(url); res(img); }; img.onerror = ()=>{ URL.revokeObjectURL(url); rej(new Error("img")); }; img.src = url; });
}
function imgToJpeg(img, max, q){
  const sc = Math.min(1, max/Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(img.naturalWidth*sc)); c.height = Math.max(1, Math.round(img.naturalHeight*sc));
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0,0,c.width,c.height); g.drawImage(img, 0, 0, c.width, c.height);
  return {data: c.toDataURL("image/jpeg", q), w: c.width, h: c.height};
}
async function prepWbFile(file){
  const isPdf = file.type==="application/pdf" || /\.pdf$/i.test(file.name||"");
  if(isPdf){
    if(file.size > WB_PDF_MAX) throw new Error(`PDF файл хэт том байна (${fmtSize(file.size)}). 1 МБ-аас бага PDF оруулна уу, эсвэл хуудсыг камераар зураг болгон авбал автоматаар шахагдана.`);
    const data = await readDataUrl(file);
    if(!/^data:application\/pdf/.test(data)) return {data: "data:application/pdf;base64,"+data.split(",")[1], type:"application/pdf", size:file.size};
    return {data, type:"application/pdf", size:file.size};
  }
  if(!/^image\//.test(file.type||"")) throw new Error("Зөвхөн зураг (JPG, PNG…) эсвэл PDF файл оруулна уу.");
  if(file.size > 25*1024*1024) throw new Error(`Зураг хэт том байна (${fmtSize(file.size)}).`);
  let img; try{ img = await loadImg(file); }catch(e){ throw new Error("Зургийг уншиж чадсангүй. HEIC зургийг JPG болгож, эсвэл камераар дахин авна уу."); }
  let max = WB_IMG_PX, q = 0.7, r = imgToJpeg(img, max, q);
  for(let i=0; i<10 && dataBytes(r.data) > WB_IMG_MAX; i++){ if(q > 0.5) q = +(q-0.1).toFixed(2); else max = Math.round(max*0.8); r = imgToJpeg(img, max, q); }
  if(dataBytes(r.data) > WB_IMG_MAX*1.5) throw new Error("Зургийг хангалттай шахаж чадсангүй — өөр зураг оруулна уу.");
  return {data: r.data, type:"image/jpeg", size: dataBytes(r.data), w:r.w, h:r.h, orig:file.size};
}
async function getWbData(id, force){
  const meta = (DB.wbfiles||{})[id];
  const cached = FILES[id];
  const ok = d => typeof d==="string" && /^data:[^;]+;base64,/.test(d) && d.length>32
    && (!meta || !meta.size || Math.abs(dataBytes(d)-(+meta.size||0)) <= Math.max(8192, (+meta.size||0)*0.25));
  if(!force && ok(cached)) return cached;
  if(!_fb) return ok(cached) ? cached : null;
  try{
    const v = (await _fb.ref(ROOT+"/wbdata/"+id).once("value")).val();
    if(ok(v)){ FILES[id] = v; return v; }
    if(ok(cached)) return cached;
    if(typeof v==="string" && v.startsWith("data:")){ FILES[id] = v; return v; }
    return null;
  }catch(e){ console.warn("wbdata", e && (e.code||e.message)); return ok(cached) ? cached : null; }
}
function dataUrlToBlob(d){
  if(typeof d!=="string" || !d.startsWith("data:") || d.indexOf(",")<0) throw new Error("bad-data-url");
  const i = d.indexOf(","), h = d.slice(0,i), b64 = d.slice(i+1);
  const type = (h.match(/^data:([^;,]+)/)||[])[1] || "application/octet-stream";
  let bin; try{ bin = atob(b64); }catch(e){ throw new Error("bad-base64"); }
  const u8 = new Uint8Array(bin.length); for(let j=0;j<bin.length;j++) u8[j] = bin.charCodeAt(j);
  return new Blob([u8], {type});
}
function isPdfType(t, name){ return t==="application/pdf" || /\.pdf$/i.test(name||""); }
function isTouchish(){ try{ return matchMedia("(max-width:700px), (pointer:coarse)").matches; }catch(_){ return false; } }
/* Chrome data: top-frame navigation-ийг блоклодог → blob URL + in-page үзэгч. Мобайл дээр PDF iframe хоосон байдаг. */
function openDataViewer({boxId, title, sub, data, type, name, icon}){
  let url;
  try{ url = URL.createObjectURL(dataUrlToBlob(data)); }
  catch(e){ console.warn("openDataViewer", e); toast("Файлыг нээж чадсангүй — дахин оруулна уу"); return null; }
  const pdf = isPdfType(type, name), touch = isTouchish(), fname = name || (pdf?"file.pdf":"file.jpg");
  closeModal(boxId);
  const m = document.createElement("div"); m.id = boxId; m.className = "modal-bg";
  m.innerHTML = `<div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="${esc(boxId)}t">
    <div class="mhead"><span class="mic">${ic(icon || (pdf?"file":"camera"))}</span><div><small>${esc(sub||"")}</small><h3 id="${esc(boxId)}t">${esc(title||fname)}</h3></div></div>
    <div class="wbview"></div>
    <div class="mfoot">
      <a class="btn ghost" data-wbnew tabindex="0">${ic("eye","sm")} Шинэ цонхонд нээх</a>
      <a class="btn ghost" data-wbdlbtn tabindex="0">${ic("download","sm")} Татах</a>
      <button class="btn" type="button" id="${esc(boxId)}close">Хаах</button>
    </div></div>`;
  const view = m.querySelector(".wbview");
  if(pdf){
    if(touch){
      view.innerHTML = `<div class="wbpdfmob">${ic("file")}<p><b>PDF-ийг татаж нээнэ үү</b></p><p class="muted sm">Утасны хөтөч PDF-ийг энэ цонхонд шууд харуулахгүй. «Татах» эсвэл «Шинэ цонхонд нээх» дарна уу.</p>
        <div class="row-gap wrap" style="justify-content:center;margin-top:8px"><button type="button" class="btn" data-wbdlbtn2>${ic("download","sm")} PDF татах</button><button type="button" class="btn ghost" data-wbnew2>${ic("eye","sm")} Шинэ цонхонд</button></div></div>`;
    } else {
      const ifr = document.createElement("iframe"); ifr.title = fname; ifr.src = url; view.appendChild(ifr);
    }
  } else {
    const img = document.createElement("img"); img.alt = fname; img.src = url; view.appendChild(img);
  }
  document.body.appendChild(m); document.body.classList.add("modal-open");
  const dl = ()=>{ const a=document.createElement("a"); a.href=url; a.download=fname; document.body.appendChild(a); a.click(); a.remove(); };
  const neu = ()=>{ const w=window.open(url, "_blank", "noopener"); if(!w){ toast("Попап хаагдсан — «Татах»-ыг ашиглана уу"); dl(); } };
  m.querySelectorAll("[data-wbdlbtn],[data-wbdlbtn2]").forEach(el=>{ el.onclick = e=>{ e.preventDefault(); dl(); }; });
  m.querySelectorAll("[data-wbnew],[data-wbnew2]").forEach(el=>{ el.onclick = e=>{ e.preventDefault(); neu(); }; });
  const close = ()=>{ closeModal(boxId); setTimeout(()=>URL.revokeObjectURL(url), 60000); };
  const cbtn = m.querySelector("#"+CSS.escape(boxId)+"close"); if(cbtn){ cbtn.onclick = close; cbtn.focus(); }
  m.onclick = ev=>{ if(ev.target===m) close(); }; m.onkeydown = ev=>{ if(ev.key==="Escape") close(); };
  return {url, close, modal:m};
}
const WB_KIND = {book:"Цагаан дэвтэр", exam:"Цагаан дэвтэр"};   // хуучин «exam» файлууд цагаан дэвтэр гэж харагдана
function wbCardHtml(w, canEdit){
  const fs = list("wbfiles").filter(f=>f.sap===w.sap).sort((a,b)=>(b.ts||0)-(a.ts||0));
  return `<section class="card wbcard" id="wbcard"><div class="ctitle">${ic("clip")}<h3>Цагаан дэвтэр — файл</h3><span class="muted">${fs.length}</span></div>
    ${canEdit?`<div class="wbup">
      <input type="hidden" id="wbkind" value="book"/>
      <label class="btn sm" for="wbfile">${ic("upload","sm")} Файл оруулах</label><input type="file" id="wbfile" accept="image/*,application/pdf" class="vh"/>
      <label class="btn ghost sm" for="wbcam">${ic("camera","sm")} Зураг авах</label><input type="file" id="wbcam" accept="image/*" capture="environment" class="vh"/>
      <span class="muted sm">Зураг автоматаар шахагдана (~300 КБ хүртэл) · PDF 1 МБ хүртэл</span>
      <div id="wbprog" class="muted sm" role="status" aria-live="polite"></div></div>`:""}
    ${fs.length?`<div class="wbgrid">${fs.map(f=>{ const pdf = isPdfType(f.type, f.name);
      return `<figure class="wbf" data-wbf="${esc(f.id)}">
        <button type="button" class="wbth ${pdf?"pdf":""}" data-wbview="${esc(f.id)}" aria-label="Харах: ${esc(f.name)}">${pdf?`${ic("file")}<span>PDF</span>`:`<span class="muted sm">Ачаалж байна…</span>`}</button>
        <figcaption><b title="${esc(f.name)}">${esc(f.name)}</b><span>${esc(WB_KIND[f.kind]||WB_KIND.book)} · ${esc(fmtSize(f.size||0))}</span><span>${esc(f.date||"")} · ${esc(f.by||"")}</span></figcaption>
        <div class="wbact"><button type="button" class="btn ghost sm" data-wbview="${esc(f.id)}">${ic("eye","sm")} Харах</button><button type="button" class="btn ghost sm" data-wbdl="${esc(f.id)}">${ic("download","sm")} Татах</button>${canEdit?`<button type="button" class="btn warn sm" data-wbdel="${esc(f.id)}" aria-label="Устгах">${ic("trash","sm")}</button>`:""}</div>
      </figure>`; }).join("")}</div>`:`<p class="muted">Файл оруулаагүй байна${canEdit?" — цагаан дэвтрийн зураг эсвэл PDF-ийг оруулна уу":""}.</p>`}
  </section>`;
}
function wbBind(w, u, canEdit, rerender){
  $$("[data-wbf]").forEach(async el=>{
    const f = (DB.wbfiles||{})[el.dataset.wbf]; if(!f || isPdfType(f.type, f.name)) return;
    const d = await getWbData(f.id); const th = el.querySelector(".wbth");
    if(!th || !th.isConnected) return;
    if(!d){ th.innerHTML = `<span class="muted sm">Ачаалагдсангүй</span>`; return; }
    try{
      const url = URL.createObjectURL(dataUrlToBlob(d));
      const img = document.createElement("img"); img.alt = f.name||""; img.src = url;
      img.onload = ()=> setTimeout(()=>URL.revokeObjectURL(url), 30000);
      img.onerror = ()=>{ URL.revokeObjectURL(url); th.innerHTML = `<span class="muted sm">Зураг алдаатай</span>`; };
      th.replaceChildren(img);
    }catch(e){ th.innerHTML = `<span class="muted sm">Зураг алдаатай</span>`; }
  });
  const up = async file=>{
    if(!file || !canEdit) return;
    const pr = $("#wbprog"); pr.textContent = "Бэлтгэж байна…";
    let r; try{ r = await prepWbFile(file); }catch(err){ pr.textContent = ""; toast(err.message); return; }
    const ts = Date.now(), id = keyOf(`${w.sap}_${ts.toString(36)}`);
    const base = String(file.name||"файл").replace(/[\u0000-\u001f]/g,"").slice(0,120) || "файл";
    const name = r.type==="image/jpeg" && !/\.jpe?g$/i.test(base) ? base.replace(/\.[^.]*$/,"")+".jpg" : base;
    const meta = {id, sap:w.sap, kind: "book", name, type:r.type, size:r.size, by:u.name, bySap:u.sap, ts, at:nowStr(), date:today(),
      ...(r.w?{w:r.w, h:r.h}:{}), ...(r.orig?{orig:r.orig}:{})};
    write({["wbfiles/"+id]: meta, ["wbdata/"+id]: r.data});
    toast(`Файл хадгалагдлаа (${fmtSize(r.size)})`);
    rerender();
  };
  ["wbfile","wbcam"].forEach(i=>{ const inp = document.getElementById(i); if(inp) inp.onchange = ()=>{ const f = inp.files[0]; inp.value = ""; up(f); }; });
}
async function wbAction(e, canEdit, rerender){
  const v = e.target.closest("[data-wbview]"); const dl = e.target.closest("[data-wbdl]"); const del = e.target.closest("[data-wbdel]");
  const id = (v||dl||del)?.dataset.wbview || (v||dl||del)?.dataset.wbdl || (v||dl||del)?.dataset.wbdel; if(!id) return false;
  const f = (DB.wbfiles||{})[id]; if(!f) return true;
  if(del){ if(canEdit && confirm(`«${f.name}» файлыг устгах уу?`)){ write({["wbfiles/"+id]: null, ["wbdata/"+id]: null}); toast("Файл устлаа"); rerender(); } return true; }
  const d = await getWbData(id, true); if(!d){ toast("Файлыг ачаалж чадсангүй"); return true; }
  if(dl){
    try{
      const url = URL.createObjectURL(dataUrlToBlob(d));
      const a = document.createElement("a"); a.href = url; a.download = f.name || "file"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(url), 60000);
    }catch(err){ console.warn(err); toast("Татаж чадсангүй"); }
    return true;
  }
  openDataViewer({boxId:"wbbox", title:f.name, sub:`${WB_KIND[f.kind]||WB_KIND.book} · ${fmtSize(f.size||0)} · ${f.date||""}`, data:d, type:f.type, name:f.name, icon:isPdfType(f.type,f.name)?"file":"camera"});
  return true;
}



/* ======================= БҮТЭЭГДЭХҮҮНИЙ ШИНЖИЛГЭЭНИЙ БИЧИГ ======================= */
/* Firebase Storage-гүй: meta labcerts/{id}, файл labdata/{id} (base64). Аюулгүй ажиллагаа, эрүүл ахуйч CRUD; ахлах зөвхөн харна. */
async function getLabData(id){
  if(LABFILES[id]) return LABFILES[id];
  if(!_fb) return null;
  try{ const v = (await _fb.ref(ROOT+"/labdata/"+id).once("value")).val(); if(v) LABFILES[id] = v; return v; }
  catch(e){ console.warn("labdata", e && (e.code||e.message)); return null; }
}
function labPage(editId, focusId){
  const u = requireRole("hygiene","supervisor","manager"); if(!u) return;
  const canEdit = u.role==="hygiene";
  const ed = editId ? (DB.labcerts||{})[editId] : null;
  view(()=>labPage(), !(ed||focusId));
  const all = labList().sort((a,b)=>String(a.exp||"9999").localeCompare(String(b.exp||"9999")) || String(a.name||"").localeCompare(String(b.name||"")));
  const match = c=>{
    if(LABF==="exp") return hState(c.exp)==="exp";
    if(LABF==="soon") return hState(c.exp)==="soon";
    if(LABF==="ok") return hState(c.exp)==="ok";
    if(LABF==="file") return !!(c.fileName || c.fileType);
    if(LABF==="none") return hState(c.exp)==="none";
    return true;
  };
  const shown = all.filter(match);
  const cnt = st => all.filter(c=> st==="file" ? !!(c.fileName||c.fileType) : hState(c.exp)===st).length;
  const chip = (k,l,n)=>`<button type="button" class="chip ${LABF===k?"on":""}" data-labf="${k}">${esc(l)} (${n})</button>`;
  const q = (typeof LABQ==="string"?LABQ:"");
  const filtered = shown.filter(c=>{
    if(!q) return true; const hay = `${c.name||""} ${c.certNo||""} ${c.note||""}`.toLowerCase();
    return hay.includes(q.toLowerCase());
  });
  const focus = focusId ? (DB.labcerts||{})[focusId] : null;
  const form = canEdit ? `<form class="card labform" id="labf" novalidate>
      <div class="ctitle">${ic(ed?"edit":"flask")}<h3>${ed?"Бичиг засах":"Шинэ шинжилгээний бичиг"}</h3></div>
      <div class="g3">
        <div class="span2"><label class="f" for="lbn">Бүтээгдэхүүний нэр *</label><input id="lbn" maxlength="200" required value="${esc(ed?.name||"")}" placeholder="Жишээ: Ундаа — Кола 0.5л"/></div>
        <div><label class="f" for="lbc">Шинжилгээний бичгийн дугаар *</label><input id="lbc" maxlength="80" required value="${esc(ed?.certNo||"")}" placeholder="Жишээ: АБ-2026/014"/></div>
        <div><label class="f" for="lba">Шинжилгээ хийсэн огноо *</label><input type="date" id="lba" required value="${esc(ed?.analyzed||today())}"/></div>
        <div><label class="f" for="lbr">Нягтлангаас ирсэн огноо *</label><input type="date" id="lbr" required value="${esc(ed?.received||today())}"/></div>
        <div><label class="f" for="lbe">Хүчинтэй хугацаа / дуусах огноо *</label><input type="date" id="lbe" required value="${esc(ed?.exp||"")}"/></div>
      </div>
      <label class="f" for="lbnote">Тэмдэглэл</label><textarea id="lbnote" rows="2" maxlength="500" placeholder="Нэмэлт тэмдэглэл…">${esc(ed?.note||"")}</textarea>
      <div class="wbup" id="labup">
        <span class="f" style="margin:0">Хавсралт (зураг / PDF)</span>
        <label class="btn sm" for="lbfile">${ic("upload","sm")} Файл оруулах</label><input type="file" id="lbfile" accept="image/*,application/pdf" class="vh"/>
        <label class="btn ghost sm" for="lbcam">${ic("camera","sm")} Зураг авах</label><input type="file" id="lbcam" accept="image/*" capture="environment" class="vh"/>
        ${ed && (ed.fileName||ed.fileType)?`<button type="button" class="btn warn sm" id="lbfileclear">${ic("trash","sm")} Файлыг хасах</button>`:""}
        <span class="muted sm">Зураг ~300 КБ хүртэл шахагдана · PDF 1 МБ хүртэл</span>
        <div id="lbprog" class="muted sm" role="status" aria-live="polite">${ed && ed.fileName?`Одоогийн: ${esc(ed.fileName)} (${esc(fmtSize(ed.fileSize||0))})`:""}</div>
      </div>
      <div class="gap"></div>
      <div class="row-gap"><button class="btn" type="submit">${ic("check","sm")} ${ed?"Хадгалах":"Бүртгэх"}</button>${ed?'<button class="btn ghost" type="button" id="lbcancel">Болих</button>':""}</div>
    </form>` : `<div class="card"><p class="muted">${ic("lock","sm")} Шинжилгээний бичгийг аюулгүй ажиллагаа, эрүүл ахуйч бүртгэнэ. Та зөвхөн харах / татах эрхтэй.</p></div>`;
  const row = c=>{
    const st = hState(c.exp); const has = !!(c.fileName||c.fileType);
    return `<article class="card labitem st-${st}${focusId===c.id?" on":""}" data-lab="${esc(c.id)}">
      <div class="row-between wrap">
        <div><div class="row-gap">${hBadge(c.exp)}${has?`<span class="badge b-new">${ic("clip","sm")} Файл</span>`:""}<span class="muted sm">${esc(c.exp?hLeftTxt(c.exp):"Дуусах огноогүй")}</span></div>
          <h3 class="labt">${esc(c.name||"")}</h3>
          <p class="muted sm">№ ${esc(c.certNo||"—")} · Шинжилгээ: ${esc(c.analyzed||"—")} · Нягтлангаас: ${esc(c.received||"—")}</p>
          ${c.note?`<p class="advtext clamp">${esc(c.note)}</p>`:""}
          <p class="muted sm">${esc(c.by||"")} · ${esc(c.at||c.date||"")}${c.updatedAt?" · засвар: "+esc(c.updatedAt):""}</p></div>
        <div class="row-gap wrap labacts">
          ${has?`<button type="button" class="btn ghost sm" data-labview="${esc(c.id)}">${ic("eye","sm")} Харах</button><button type="button" class="btn ghost sm" data-labdl="${esc(c.id)}">${ic("download","sm")} Татах</button>`:""}
          ${canEdit?`<button type="button" class="btn ghost sm" data-labe="${esc(c.id)}">${ic("edit","sm")} Засах</button><button type="button" class="btn warn sm" data-labx="${esc(c.id)}">${ic("trash","sm")} Устгах</button>`:""}
        </div>
      </div>
    </article>`;
  };
  const app = mount(shell("шинжилгээ", `${phead("Бүтээгдэхүүний шинжилгээ", "Шинжилгээний бичиг · нягтлангаас ирсэн огноо · хүчинтэй хугацаа")}
    ${form}
    <div class="chips" role="group" aria-label="Шүүлтүүр">${chip("","Бүгд",all.length)}${chip("exp","Дууссан",cnt("exp"))}${chip("soon","Дуусах дөхсөн",cnt("soon"))}${chip("ok","Хүчинтэй",cnt("ok"))}${chip("none","Огноогүй",cnt("none"))}${chip("file","Файлтай",cnt("file"))}</div>
    <div class="card filters"><label class="f" for="labq">Хайх</label><input type="search" id="labq" value="${esc(q)}" placeholder="Нэр, бичгийн дугаар, тэмдэглэл…"/></div>
    <div class="labitems" id="labitems">${filtered.map(row).join("") || `<div class="card">${emptyState("Шинжилгээний бичиг алга", canEdit?"Дээрх маягтаар бүртгэнэ үү":"Аюулгүй ажиллагаа, эрүүл ахуйч бүртгэхэд энд харагдана","flask")}</div>`}</div>`));
  let pendingFile = null, clearFile = false;
  const setProg = t=>{ const el=$("#lbprog"); if(el) el.textContent = t||""; };
  if(canEdit){
    ["lbfile","lbcam"].forEach(i=>{
      const inp=document.getElementById(i); if(!inp) return;
      inp.onchange = async ()=>{ const f=inp.files[0]; inp.value=""; if(!f) return;
        setProg("Бэлтгэж байна…");
        try{
          pendingFile = await prepWbFile(f);
          const base=String(f.name||"файл").replace(/[\u0000-\u001f]/g,"").slice(0,120)||"файл";
          pendingFile._name = pendingFile.type==="image/jpeg" && !/\.jpe?g$/i.test(base) ? base.replace(/\.[^.]*$/,"")+".jpg" : base;
          clearFile=false; setProg(`Бэлэн: ${pendingFile._name} · ${fmtSize(pendingFile.size)}`);
        }catch(err){ pendingFile=null; setProg(""); toast(err.message); }
      };
    });
    if($("#lbfileclear")) $("#lbfileclear").onclick = ()=>{ pendingFile=null; clearFile=true; setProg("Файл хасагдана (хадгалахад)"); };
    if($("#lbcancel")) $("#lbcancel").onclick = ()=>{ LABQ=$("#labq")?.value||""; labPage(); };
    app.onsubmit = e=>{
      e.preventDefault(); if(!canEdit) return;
      const name=$("#lbn").value.trim().slice(0,200), certNo=$("#lbc").value.trim().slice(0,80);
      const analyzed=$("#lba").value, received=$("#lbr").value, exp=$("#lbe").value, note=$("#lbnote").value.trim().slice(0,500);
      if(!name){ toast("Бүтээгдэхүүний нэр оруулна уу"); $("#lbn").focus(); return; }
      if(!certNo){ toast("Шинжилгээний бичгийн дугаар оруулна уу"); $("#lbc").focus(); return; }
      if(!analyzed || !received || !exp){ toast("Огноонуудыг бүрэн бөглөнө үү"); return; }
      if(exp < analyzed){ toast("Дуусах огноо шинжилгээ хийсэн өдрөөс өмнө байна"); return; }
      const ts=Date.now(), id = ed ? ed.id : keyOf("lab_"+ts.toString(36));
      const prev = ed || {};
      const meta = {id, name, certNo, analyzed, received, exp, by: prev.by||u.name, bySap: prev.bySap||u.sap, ts: prev.ts||ts, at: prev.at||nowStr(), date: prev.date||today()};
      if(note) meta.note = note;
      if(prev.fileName){ meta.fileName=prev.fileName; meta.fileType=prev.fileType; meta.fileSize=prev.fileSize; if(prev.fileW){ meta.fileW=prev.fileW; meta.fileH=prev.fileH; } }
      if(ed){ meta.updatedAt = nowStr(); meta.updatedBy = u.name; }
      const upd = {};
      if(pendingFile){
        meta.fileName = pendingFile._name || (pendingFile.type==="application/pdf"?"shinjelgee.pdf":"shinjelgee.jpg");
        meta.fileType = pendingFile.type; meta.fileSize = pendingFile.size;
        if(pendingFile.w){ meta.fileW = pendingFile.w; meta.fileH = pendingFile.h; }
        upd["labdata/"+id] = pendingFile.data;
      } else if(clearFile){
        delete meta.fileName; delete meta.fileType; delete meta.fileSize; delete meta.fileW; delete meta.fileH;
        upd["labdata/"+id] = null;
      }
      upd["labcerts/"+id] = meta;
      if(ed && ed.exp && ed.exp!==exp){
        ["soon","exp"].forEach(st=>{ const nid=keyOf(`lab_${id}_${ed.exp}_${st}`); if((DB.notifs||{})[nid]) upd["notifs/"+nid]=null; });
      }
      write(upd);
      toast(ed?"Хадгаллаа":"Бүртгэлээ");
      pendingFile=null; clearFile=false; LABQ=$("#labq")?.value||"";
      labPage(); window.scrollTo(0,0);
      ensureLabNotifs(u);
    };
  }
  if($("#labq")) $("#labq").oninput = ()=>{ LABQ = $("#labq").value;
    const hay = LABQ.trim().toLowerCase();
    $$("#labitems [data-lab]").forEach(el=>{
      const c=(DB.labcerts||{})[el.dataset.lab]; if(!c) return;
      el.hidden = !!(hay && !`${c.name||""} ${c.certNo||""} ${c.note||""}`.toLowerCase().includes(hay));
    });
  };
  bindNav(app, e=>{
    if(e.target.closest("[data-labview],[data-labdl]")){ labFileAction(e); return; }
    const f=e.target.closest("[data-labf]"); if(f){ LABF=f.dataset.labf; LABQ=$("#labq")?.value||""; labPage(); return; }
    const ee=e.target.closest("[data-labe]"); if(ee && canEdit){ LABQ=$("#labq")?.value||""; labPage(ee.dataset.labe); window.scrollTo(0,0); return; }
    const x=e.target.closest("[data-labx]"); if(x && canEdit){ const c=(DB.labcerts||{})[x.dataset.labx]; if(c && confirm(`«${c.name}» бичгийг устгах уу?`)){
      const upd={["labcerts/"+c.id]:null, ["labdata/"+c.id]:null};
      ["soon","exp"].forEach(st=>{ const nid=keyOf(`lab_${c.id}_${c.exp}_${st}`); if((DB.notifs||{})[nid]) upd["notifs/"+nid]=null; });
      write(upd); toast("Устгалаа"); labPage(); } return; }
  });
  if(focusId){ const el = app.querySelector(`[data-lab="${String(focusId).replace(/"/g,"")}"]`); el?.scrollIntoView({behavior:"smooth", block:"center"}); }
}
async function labFileAction(e){
  const v=e.target.closest("[data-labview]"); const dl=e.target.closest("[data-labdl]");
  const id=(v||dl)?.dataset.labview || (v||dl)?.dataset.labdl; if(!id) return false;
  const c=(DB.labcerts||{})[id]; if(!c || !(c.fileName||c.fileType)){ toast("Файл алга"); return true; }
  const d=await getLabData(id); if(!d){ toast("Файлыг ачаалж чадсангүй"); return true; }
  const name=c.fileName||"shinjelgee";
  if(dl){
    try{
      const url=URL.createObjectURL(dataUrlToBlob(d));
      const a=document.createElement("a"); a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
    }catch(err){ console.warn(err); toast("Татаж чадсангүй"); }
    return true;
  }
  openDataViewer({boxId:"labbox", title:name, sub:`${c.name||""} · ${fmtSize(c.fileSize||0)} · ${c.exp||""}`, data:d, type:c.fileType, name, icon:isPdfType(c.fileType,name)?"file":"camera"});
  return true;
}
/* ======================= ТОХИРГОО ======================= */
/* Нууц үг солих — бүх үүрэгт (ажилтан ч мөн) */
function pwFormHtml(u){
  return `<form class="card" id="pf">
      <div class="ctitle">${ic("key")}<h3>Нууц үг солих</h3></div>
      ${u.mustChange?'<div class="warnbox">Анхны нууц үгээ заавал солино уу.</div>':""}
      <input type="text" name="username" value="${esc(u.sap)}" autocomplete="username" hidden/>
      <label class="f" for="op">Одоогийн нууц үг</label><input type="password" id="op" autocomplete="current-password" required/>
      <label class="f" for="np">Шинэ нууц үг (дор хаяж 6)</label><input type="password" id="np" autocomplete="new-password" minlength="6" required/>
      <label class="f" for="np2">Шинэ нууц үг давтах</label><input type="password" id="np2" autocomplete="new-password" minlength="6" required/>
      <div class="gap"></div><button class="btn" type="submit">Солих</button>
    </form>`;
}
async function changePassword(form){
  const cur = me(); if(!cur) return false;
  const op = $("#op").value.trim(), np = $("#np").value.trim();
  if(np!==$("#np2").value.trim()){ toast("Шинэ нууц үг таарахгүй байна"); return false; }
  if(np.length<6){ toast("Шинэ нууц үг дор хаяж 6 тэмдэгт"); return false; }
  if(CLOUD_AUTH && session && session.local){ toast("Нууц үг солиход интернэт шаардлагатай"); return false; }
  if(CLOUD_AUTH && _auth.currentUser && !_auth.currentUser.isAnonymous){
    const cu = _auth.currentUser;
    try{
      await cu.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(cu.email, fbPw(op)));
      await cu.updatePassword(np);
    }catch(ex){ console.warn("pw", ex && ex.code); toast(/wrong-password|invalid-credential|invalid-login/.test(ex.code||"")?"Одоогийн нууц үг буруу":"Солиж чадсангүй: "+(ex.code||"")); return false; }
    await rememberOffline(keyOf(cur.sap), cur.role, np);
    if(cur.mustChange) write({["users/"+keyOf(cur.sap)+"/mustChange"]: null});
    toast("Нууц үг солигдлоо"); form.reset(); return true;
  }
  if((await hashPin(cur.sap,op))!==cur.pinHash){ toast("Одоогийн нууц үг буруу"); return false; }
  write({["users/"+keyOf(cur.sap)+"/pinHash"]: await hashPin(cur.sap,np), ["users/"+keyOf(cur.sap)+"/mustChange"]: null});
  toast("Нууц үг солигдлоо"); form.reset(); return true;
}
function workerPwPage(){
  const u = me(); if(!u) return landing();
  view(workerPwPage, false);
  const app = mount(`${appbar("ЭАХС", esc(albaN(u.alba)))}
    <main class="page"><button class="btn ghost sm" id="wb">${ic("back","sm")} Буцах</button><div class="gap"></div>${pwFormHtml(u)}</main>`);
  $("#wb").onclick = workerHome;
  app.onsubmit = async e=>{ e.preventDefault(); if(await changePassword(e.target)) setTimeout(workerHome, 900); };
}
function settingsPage(){
  const u = requireRole("hygiene","supervisor","manager"); if(!u) return;
  view(settingsPage, false);
  const s=settings(); const hyg = u.role==="hygiene";
  const app = mount(shell("тохиргоо", `${phead("Тохиргоо")}
    ${hyg?`<form class="card" id="sf">
      <div class="ctitle">${ic("sliders")}<h3>Ерөнхий</h3></div>
      <label class="f" for="fd">Ядаргаа хэд хоногт 1</label><input type="number" min="1" max="60" id="fd" value="${esc(s.fatigueDays)}"/>
      <label class="f" for="bl">Баримт дуусахад</label>
      <select id="bl"><option value="0">Зөвхөн анхааруул</option><option value="1" ${s.blockExpired?"selected":""}>Хоригло</option></select>
      <div class="gap"></div><button class="btn" type="submit">Хадгалах</button>
    </form>`:""}
    ${pwFormHtml(u)}`));
  bindNav(app);
  app.onsubmit = async e=>{
    e.preventDefault();
    if(e.target.id==="sf"){ write({"settings/main": {fatigueDays:Math.max(1,+$("#fd").value||7), blockExpired:$("#bl").value==="1"}}); toast("Хадгаллаа"); return; }
    if(e.target.id==="pf") await changePassword(e.target);
  };
}

/* ======================= АРИУН ЦЭВРИЙН ХЯНАЛТ ======================= */
const sheetId = (date, alba) => keyOf(date+"_"+alba);
const cellVal = (r,i) => (r && r.c && r.c[i]) || "";
const cellSym = v => v==="ok"?"√":v==="no"?"X":"";
function rowStatus(r){
  const vs = HYG_CRIT.map((_,i)=>cellVal(r,i));
  if(vs.includes("no")) return "fail";
  if(vs.every(v=>v==="ok")) return "ok";
  return vs.some(Boolean) ? "partial" : "empty";
}
function rowsOf(h){ return Object.entries(h?.rows||{}).filter(([,r])=>r).map(([rk,r])=>({rk,...r})).sort((a,b)=>(a.ord||0)-(b.ord||0)); }
/* Тухайн өдөр талбарт байгаа (хуваарьтай) ажилтнууд */
function activeRoster(date, alba){
  return list("roster").filter(x=>x.arrive && x.arrive<=date && (!x.leave || date<=x.leave))
    .map(x=>({x, u:DB.users[keyOf(x.sap)]})).filter(o=>o.u && (!alba || albaN(o.u.alba)===albaN(alba)));
}
/* Уртын ээлжийн эхний өдрөөс эхлэн 2 өдөрт 1 удаа */
const isDueDay = (rosterEntry, date) => daysBetween(rosterEntry.arrive, date) % 2 === 0;
function hygDue(date, alba){
  const res = {total:0, done:0, byAlba:{}};
  const daySheets = list("hygcheck").filter(h=>h.date===date);
  activeRoster(date, alba).filter(o=>isDueDay(o.x, date)).forEach(o=>{
    const a = albaN(o.u.alba); const b = res.byAlba[a] = res.byAlba[a] || {total:0, done:0};
    const done = daySheets.filter(h=>albaN(h.alba)===a).some(h=>rowsOf(h).some(r=>r.sap===o.u.sap && rowStatus(r)!=="empty"));
    res.total++; b.total++; if(done){ res.done++; b.done++; }
  });
  return res;
}
function hygDueCard(alba){
  const d = hygDue(today(), alba);
  const albas = alba ? [albaN(alba)] : ALBA;
  return `<div class="card due"><div class="ctitle">${ic("drop")}<h3>Ариун цэврийн хяналт — өнөөдөр</h3><span class="muted">2 өдөрт 1 удаа (ээлжийн 1-р өдрөөс)</span></div>
    <div class="duegrid">${albas.map(a=>{ const b=d.byAlba[a]||{total:0,done:0}; const left=b.total-b.done;
      return `<button class="duebox ${left>0?"warn":b.total?"ok":""}" data-open-hyg="${esc(a)}"><b>${esc(a)}</b>
        <span>${b.total?`${b.done}/${b.total} бүртгэсэн`:"Өнөөдөр бүртгэх хүнгүй"}</span>${left>0?`<em>${left} үлдсэн</em>`:""}</button>`;}).join("")}</div></div>`;
}

/* v32: ажилтны ариун цэврийн үл нийцэл бүрийн залруулга — rows/{rk}/fixes/{ci} = {text,date,by,bySap,at,ts} */
const hyFix = (r, ci) => (r && r.fixes && r.fixes[String(ci)]) || null;
const hyFixOk = f => !!(f && String(f.text||"").trim());
function hyOpenFixes(r){
  if(!r) return {open:0, fixed:0, total:0};
  let open=0, fixed=0;
  HYG_CRIT.forEach((_,ci)=>{
    if(cellVal(r,ci)!=="no") return;
    if(hyFixOk(hyFix(r,ci))) fixed++; else open++;
  });
  return {open, fixed, total: open+fixed};
}
function hyFixStatusBadge(r){
  const o = hyOpenFixes(r);
  if(!o.total) return "";
  if(o.open) return `<span class="badge b-bad" title="Залруулаагүй ${o.open}/${o.total}">Залруулаагүй · ${o.open}</span>`;
  return `<span class="badge b-ok">Залруулсан</span>`;
}
function hySheetFixBadge(h){
  let open=0, fixed=0;
  rowsOf(h).forEach(r=>{ const o=hyOpenFixes(r); open+=o.open; fixed+=o.fixed; });
  const total = open+fixed;
  if(!total) return `<span class="badge b-ok">Залруулахгүй</span>`;
  if(open) return `<span class="badge b-bad" title="Залруулаагүй ${open}/${total}">Залруулаагүй · ${open}</span>`;
  return `<span class="badge b-ok">Залруулсан</span>`;
}
function hyFixLine(r, ci){
  const f = hyFix(r, ci);
  if(cellVal(r,ci)!=="no") return "";
  if(hyFixOk(f)) return `<div class="svfixp">→ Залруулсан: ${esc(f.text)}${f.date?" ("+esc(f.date)+")":""}${f.by?" · "+esc(f.by):""}</div>`;
  return `<div class="svfixp open">→ Залруулаагүй</div>`;
}

function hygListPage(){
  const u = requireRole("hygiene","supervisor","manager"); if(!u) return;
  view(hygListPage, true);
  const sup = u.role==="supervisor";
  const sheets = list("hygcheck").filter(h=>!sup || albaN(h.alba)===albaN(u.alba)).sort(byNew);
  const app = mount(shell("ариун", `${phead(esc(HYG_TITLE), "Огноо, албаа сонгоод хуудсаа нээнэ")}
    <form class="card" id="hf">
      <div class="g3">
        <div><label class="f" for="hd">Огноо</label><input type="date" id="hd" value="${today()}" required/></div>
        <div><label class="f" for="ha">Алба</label><select id="ha" ${sup?"disabled":""}>${ALBA.map(a=>`<option ${a===(sup?albaN(u.alba):"Бар")?"selected":""}>${esc(a)}</option>`).join("")}</select></div>
        <div class="end"><button class="btn" type="submit">Хуудас нээх / бөглөх</button></div>
      </div>
    </form>
    ${hygDueCard(sup?u.alba:null)}
    <div class="card"><div class="ctitle">${ic("file")}<h3>Бүртгэсэн хуудсууд</h3></div>
    ${tbl(["Огноо","Алба","Ажилтан","Хангаагүй","Залруулга","Шалгасан",""], sheets.map(h=>{ const rs=rowsOf(h); const bad=rs.filter(r=>rowStatus(r)==="fail").length;
      return `<tr><td>${esc(h.date)}</td><td>${esc(albaN(h.alba))}${albaHint(h.alba)}</td><td>${rs.length}</td><td>${bad?`<span class="badge b-bad">${bad}</span>`:'<span class="badge b-ok">0</span>'}</td>
      <td>${hySheetFixBadge(h)}</td>
      <td>${h.checkedBy?esc(h.checkedBy):'<span class="muted">—</span>'}</td>
      <td class="nowrap"><button class="btn sm" data-he="${esc(h.id)}">Засах</button> <button class="btn ghost sm" data-hp="${esc(h.id)}">${ic("printer","sm")} Хэвлэх</button>${sup?"":` <button class="btn warn sm" data-hdel="${esc(h.id)}">${ic("trash","sm")} Устгах</button>`}</td></tr>`;}), "Одоогоор хуудас бүртгээгүй")}
    </div>`));
  bindNav(app, e=>{
    const o=e.target.closest("[data-open-hyg]"); if(o){ hygEdit(today(), o.dataset.openHyg); return; }
    const he=e.target.closest("[data-he]"); if(he){ const h=DB.hygcheck[he.dataset.he]; if(h) hygEdit(h.date, h.alba, h.id); return; }
    const hp=e.target.closest("[data-hp]"); if(hp){ hygPrint(hp.dataset.hp); return; }
    const hd=e.target.closest("[data-hdel]");
    if(hd && confirm("Энэ хуудсыг устгах уу?")){ write({["hygcheck/"+hd.dataset.hdel]: null}); toast("Устгалаа"); }
  });
  app.onsubmit = e=>{ e.preventDefault(); hygEdit($("#hd").value||today(), sup?u.alba:$("#ha").value); };
}

function hygEdit(date, alba, sid){
  const u = requireRole("hygiene","supervisor","manager"); if(!u) return;
  // Хуучин нэртэй (жишээ нь «Оюут баар») хадгалсан хуудсыг id-аар нь нээнэ; шинэ хуудас «Оффис»/«Бар»
  const old = sid && DB.hygcheck[sid] ? DB.hygcheck[sid] : null;
  alba = albaN(u.role==="supervisor" ? u.alba : (old ? old.alba : alba)) || "Бар";
  if(old && u.role==="supervisor" && albaN(old.alba)!==alba){ toast("Энэ хуудас таны албанд хамаарахгүй"); return hygListPage(); }
  view(()=>hygEdit(date, alba, sid), false);
  const id = old ? sid : sheetId(date, alba);
  const orig = DB.hygcheck[id];
  const storeAlba = orig?.alba || alba;  // хадгалсан албаны нэрийг дарж бичихгүй
  const isNew = !orig;
  const canEdit = u.role==="hygiene" || u.role==="supervisor"; // менежер зөвхөн харна (v32)
  const W = { id, date, alba, checkedBy: orig?.checkedBy || "", checkedAt: orig?.checkedAt || "",
    rows: rowsOf(orig).map(r=>({...r, c: HYG_CRIT.map((_,i)=>cellVal(r,i)),
      fixes: Object.fromEntries(HYG_CRIT.map((_,ci)=>{ const f=hyFix(r,ci); return f?[String(ci), {...f}]:null; }).filter(Boolean)) })) };
  const dirty = new Set(), dirtySign = new Set(), dirtyFix = new Set(), removed = new Set();
  let ordSeq = W.rows.reduce((m,r)=>Math.max(m, r.ord||0), 0);
  const rosterOn = activeRoster(date, alba);
  const dueMap = Object.fromEntries(rosterOn.map(o=>[o.u.sap, isDueDay(o.x, date)]));
  const addWorker = w => {
    if(W.rows.some(r=>r.sap && r.sap===w.sap)) return false;
    const rk = keyOf(w.sap); removed.delete(rk);
    W.rows.push({rk, sap:w.sap, name:w.name, pos:w.job||"", c:HYG_CRIT.map(()=>""), fixes:{}, sign:false, ord:++ordSeq}); dirty.add(rk); return true;
  };
  if(isNew) rosterOn.sort((a,b)=>a.u.name.localeCompare(b.u.name)).forEach(o=>addWorker(o.u));
  if(!W.checkedBy && u.role==="supervisor") W.checkedBy = u.name;

  const app = mount(shell("ариун", `<div id="hedit"></div>`));
  const box = $("#hedit");
  function ensureFix(r, ci){
    if(!r.fixes) r.fixes = {};
    const k = String(ci);
    if(!r.fixes[k]) r.fixes[k] = {text:"", date:today(), by:u.name||"", bySap:u.sap||""};
    return r.fixes[k];
  }
  function draw(){
    const albaWorkers = users().filter(w=>albaN(w.alba)===alba && w.role!=="hygiene" && !W.rows.some(r=>r.sap===w.sap)).sort((a,b)=>a.name.localeCompare(b.name));
    const failN = W.rows.filter(r=>rowStatus(r)==="fail").length;
    const openN = W.rows.reduce((n,r)=>n+hyOpenFixes(r).open, 0);
    box.innerHTML = `
      <div class="row-between wrap"><div><h2 class="ptitle">${esc(HYG_TITLE)}</h2>
        <p class="muted">Огноо: <b>${esc(date)}</b> · Алба: <b>${esc(alba)}</b>${albaHint(storeAlba)} · ${isNew?"Шинэ хуудас":"Хадгалсан хуудас"} · ${W.rows.length} ажилтан ${failN?`· <span class="badge b-bad">${failN} ажиллахгүй</span>`:""}${openN?` · <span class="badge b-bad">Залруулаагүй · ${openN}</span>`:failN?` · <span class="badge b-ok">Залруулсан</span>`:""}${canEdit?"":" · Зөвхөн харах"}</p></div>
        <div class="row-gap"><button class="btn ghost sm" data-act="back">${ic("back","sm")} Жагсаалт</button><button class="btn ghost sm" data-act="print">${ic("printer","sm")} Хэвлэх</button></div></div>
      <div class="legend"><span><i class="ck ck-ok">√</i> Шаардлага хангасан</span><span><i class="ck ck-no">X</i> Хангаагүй</span><span>Нүдийг дарж солино: хоосон → √ → X · X бол залруулгын тайлбар</span></div>
      <div class="tw hygtw"><table class="hyg">
        <thead><tr><th rowspan="2">№</th><th rowspan="2">Ажилтны нэр</th><th rowspan="2">Албан тушаал</th><th colspan="${HYG_CRIT.length}">Үзүүлэлт</th><th rowspan="2">Ажилтны гарын үсэг</th><th rowspan="2"></th></tr>
        <tr>${HYG_CRIT.map(c=>`<th class="crit">${esc(c)}</th>`).join("")}</tr></thead>
        <tbody>${W.rows.map((r,i)=>{ const st=rowStatus(r); const due = r.sap && dueMap[r.sap];
          const badIdx = HYG_CRIT.map((_,ci)=>ci).filter(ci=>r.c[ci]==="no");
          return `<tr class="${st==="fail"?"fail":""}" data-rk="${esc(r.rk)}">
            <td data-l="№" class="num">${i+1}</td>
            <td data-l="Ажилтны нэр"><input class="cin" data-f="name" value="${esc(r.name||"")}" aria-label="Ажилтны нэр" ${canEdit?"":"readonly"}/>
              ${due===true?'<small class="tag due">Бүртгэх өдөр</small>':due===false?'<small class="tag">2 өдөрт 1 — өнөөдөр заавал биш</small>':""}
              ${hyFixStatusBadge(r)}</td>
            <td data-l="Албан тушаал"><input class="cin" data-f="pos" value="${esc(r.pos||"")}" aria-label="Албан тушаал" ${canEdit?"":"readonly"}/></td>
            ${HYG_CRIT.map((c,ci)=>{ const v=r.c[ci]; return `<td data-l="${esc(c)}" class="cc"><button type="button" class="ck ${v?"ck-"+v:""}" data-ci="${ci}" aria-label="${esc(c)}: ${v==="ok"?"хангасан":v==="no"?"хангаагүй":"тэмдэглээгүй"}" ${canEdit?"":"disabled"}>${cellSym(v)}</button></td>`; }).join("")}
            <td data-l="Гарын үсэг" class="cc"><label class="sign"><input type="checkbox" data-f="sign" ${r.sign?"checked":""} ${canEdit?"":"disabled"}/> <span>${r.sign?"Танилцсан":"—"}</span></label></td>
            <td class="acts"><span class="st">${st==="fail"?'<span class="badge b-bad">Ажиллахгүй</span>':st==="ok"?'<span class="badge b-ok">Хангасан</span>':""}</span>
              ${canEdit?`<button type="button" class="btn ghost sm" data-all>Бүгд √</button><button type="button" class="btn ghost sm" data-del aria-label="Мөр устгах">✕</button>`:""}</td>
          </tr>
          ${badIdx.length?`<tr class="hyfixrow" data-frk="${esc(r.rk)}"><td colspan="${HYG_CRIT.length+5}">
            <div class="svfix-h">Үл нийцлийн залруулга · ${esc(r.name||r.sap||"")} ${hyFixStatusBadge(r)}</div>
            ${badIdx.map(ci=>{ const fx=ensureFix(r,ci); const ok=hyFixOk(fx);
              return `<div class="svfix" data-fci="${ci}">
                <div class="svfix-h"><b>${esc(HYG_CRIT[ci])}</b> ${ok?'<span class="badge b-ok svfixst">Залруулсан</span>':'<span class="badge b-bad svfixst">Залруулаагүй</span>'}</div>
                <label class="f">Тайлбар ${canEdit?"(заавал)":""} — жишээ: будгийг арилгуулж, хумсыг авхуулсан</label>
                <textarea class="svfix-txt ${canEdit&&!ok?"need":""}" data-hfx="text" data-ci="${ci}" maxlength="500" rows="2" placeholder="Юу хийсэн / залруулсан тайлбар" ${canEdit?"":"readonly"}>${esc(fx.text||"")}</textarea>
                <div class="frow svfix-meta">
                  <label class="f">Огноо<input type="date" data-hfx="date" data-ci="${ci}" value="${esc(fx.date||today())}" ${canEdit?"":"readonly disabled"}/></label>
                  <label class="f">Хэн<input type="text" data-hfx="by" data-ci="${ci}" maxlength="80" value="${esc(fx.by||(canEdit?u.name:""))}" ${canEdit?"":"readonly"}/></label>
                </div>
              </div>`; }).join("")}
          </td></tr>`:""}`; }).join("") || `<tr><td colspan="${HYG_CRIT.length+5}" class="muted">Мөр алга. Доороос ажилтан нэмнэ үү.${rosterOn.length?"":" (Энэ өдөр энэ албанд хуваарьтай ажилтан алга.)"}</td></tr>`}</tbody>
      </table></div>
      ${canEdit?`<div class="card addrow">
        <div class="g3">
          <div><label class="f" for="addw">Ажилтан нэмэх</label><select id="addw"><option value="">— сонгох —</option>${albaWorkers.map(w=>`<option value="${esc(w.sap)}">${esc(w.name)} (${esc(w.sap)})${dueMap[w.sap]===true?" · бүртгэх өдөр":""}</option>`).join("")}</select></div>
          <div class="end"><button type="button" class="btn ghost" data-act="addroster">Хуваарийн бүх ажилтныг нэмэх</button></div>
          <div class="end"><button type="button" class="btn ghost" data-act="addmanual">+ Гараар мөр нэмэх</button></div>
        </div>
      </div>`:""}
      <div class="card">
        <div class="g3">
          <div><label class="f" for="chk">Шалгасан (Ахлах ажилтан)</label><input id="chk" value="${esc(W.checkedBy)}" placeholder="Нэр" ${canEdit?"":"readonly"}/></div>
          <div class="end">${canEdit?`<button type="button" class="btn ghost" data-act="confirm">${ic("check")} Шалгасан гэж батлах</button>`:""}</div>
          <div class="end muted">${W.checkedAt?"Баталсан: "+esc(W.checkedAt):""}</div>
        </div>
        <div class="notes"><b>Анхаарах:</b><ul>${HYG_NOTES.map(n=>`<li>${esc(n)}</li>`).join("")}<li>Үл нийцэл (X) илэрвэл залруулсан тайлбар, огноо, хэн зассаныг бичнэ.</li></ul></div>
      </div>
      ${canEdit?`<div class="savebar"><button type="button" class="btn" data-act="save">${ic("check")} Хадгалах</button><button type="button" class="btn ghost" data-act="saveprint">${ic("printer")} Хадгалаад хэвлэх</button></div>`:""}`;
  }
  const rowOf = el => { const tr=el.closest("tr[data-rk],tr[data-frk]"); const rk = tr && (tr.dataset.rk||tr.dataset.frk); return rk ? W.rows.find(r=>r.rk===rk) : null; };
  function save(silent){
    if(!canEdit) return;
    const base = "hygcheck/"+id;
    const upd = { [base+"/id"]:id, [base+"/date"]:date, [base+"/alba"]:storeAlba, [base+"/checkedBy"]:W.checkedBy||"", [base+"/checkedAt"]:W.checkedAt||"",
      [base+"/_u"]:Date.now(), [base+"/updatedBy"]:u.name };
    if(isNew && !DB.hygcheck[id]) upd[base+"/createdBy"] = u.name;
    W.rows.forEach(r=>{
      const rp = base+"/rows/"+r.rk;
      if(dirty.has(r.rk)){ upd[rp+"/sap"]=r.sap||""; upd[rp+"/name"]=r.name||""; upd[rp+"/pos"]=r.pos||""; upd[rp+"/ord"]=r.ord||0; upd[rp+"/c"]=r.c.slice(); }
      if(dirtySign.has(r.rk)){ upd[rp+"/sign"]=!!r.sign; upd[rp+"/signAt"]=r.sign?(r.signAt||nowStr()):""; }
      // залруулга: үл нийцэл бүрт бичнэ / хангасан бол арилгана
      HYG_CRIT.forEach((_,ci)=>{
        const k = String(ci);
        if(r.c[ci]==="no"){
          const fx = ensureFix(r, ci);
          if(dirtyFix.has(r.rk+"_"+ci) || dirty.has(r.rk)){
            const text = String(fx.text||"").trim();
            if(text){
              upd[rp+"/fixes/"+k] = {text: text.slice(0,500), date: fx.date||today(), by: String(fx.by||u.name||"").slice(0,80),
                bySap: u.sap||fx.bySap||"", at: nowStr(), ts: Date.now()};
            } else if(dirtyFix.has(r.rk+"_"+ci)){
              // хоосон — хадгалахгүй (залруулаагүй төлөв үлдэнэ); өмнө байсан бол устгахгүй хүртэл текст ирнэ
            }
          }
        } else if((dirty.has(r.rk) || dirtyFix.has(r.rk+"_"+ci)) && (r.fixes && r.fixes[k] || (DB.hygcheck[id]?.rows?.[r.rk]?.fixes?.[k]))){
          upd[rp+"/fixes/"+k] = null;
          if(r.fixes) delete r.fixes[k];
        }
      });
    });
    removed.forEach(rk=>upd[base+"/rows/"+rk]=null);
    // Шинээр «Ажиллахгүй» болсон ажилтнууд → мэдэгдэл
    const prev = DB.hygcheck[id]?.rows || {};
    const newFail = W.rows.filter(r=>rowStatus(r)==="fail" && rowStatus(prev[r.rk])!=="fail" && (r.name||r.sap));
    if(newFail.length){
      const nid = keyOf("hf_"+id+"_"+Date.now().toString(36));
      upd["notifs/"+nid] = {id:nid, type:"hygfail", level:"fail", ts:Date.now(), alba, ref:id, by:u.name, bySap:u.sap,
        title: ("Ажиллахгүй: "+newFail.map(r=>r.name||r.sap).join(", ")).slice(0,180),
        body: (alba+" · "+date+" — ариун цэврийн шаардлага хангаагүй: "+newFail.map(r=>HYG_CRIT.filter((c,i)=>r.c[i]==="no").join("; ")).join(" | ")).slice(0,280)};
    }
    // бүх үл нийцэл залруулагдсан бол hygfix мэдэгдэл
    const sheetOpen = W.rows.reduce((n,r)=>n+hyOpenFixes(r).open, 0);
    const sheetTotal = W.rows.reduce((n,r)=>n+hyOpenFixes(r).total, 0);
    if(sheetTotal && !sheetOpen){
      const nid = "hygfix_"+id;
      upd["notifs/"+nid] = {id:nid, type:"hygfix", level:"ok", ts:Date.now(), alba, ref:id, by:u.name, bySap:u.sap,
        title: ("Ариун цэвэр залруулсан: "+alba).slice(0,180),
        body: (date+" · "+sheetTotal+" үл нийцэл залруулсан · "+(u.name||"")).slice(0,280)};
    }
    write(upd);
    dirty.clear(); dirtySign.clear(); dirtyFix.clear(); removed.clear();
    if(!silent) toast("Хадгаллаа");
  }
  const hasChanges = ()=> dirty.size || dirtySign.size || dirtyFix.size || removed.size || (W.checkedBy!==(DB.hygcheck[id]?.checkedBy||""));
  app.oninput = e=>{
    if(!canEdit) return;
    const f=e.target.dataset.f; if(f==="name"||f==="pos"){ const r=rowOf(e.target); if(r){ r[f]=e.target.value; dirty.add(r.rk);} }
    if(e.target.id==="chk") W.checkedBy=e.target.value;
    const hfx = e.target.dataset.hfx;
    if(hfx){ const r=rowOf(e.target); const ci=+e.target.dataset.ci; if(r!=null && !Number.isNaN(ci)){ const fx=ensureFix(r,ci); fx[hfx]=e.target.value; dirtyFix.add(r.rk+"_"+ci); } }
  };
  bindNav(app, e=>{
    const ck=e.target.closest(".ck[data-ci]");
    if(ck){ if(!canEdit) return; const r=rowOf(ck); const ci=+ck.dataset.ci; const was=r.c[ci]; r.c[ci] = r.c[ci]===""?"ok":r.c[ci]==="ok"?"no":"";
      if(was==="no" && r.c[ci]!=="no" && r.fixes){ delete r.fixes[String(ci)]; dirtyFix.add(r.rk+"_"+ci); }
      if(r.c[ci]==="no") ensureFix(r,ci);
      dirty.add(r.rk); draw(); return; }
    if(e.target.closest("[data-all]")){ if(!canEdit) return; const r=rowOf(e.target); r.c=HYG_CRIT.map(()=>"ok"); if(r.fixes){ Object.keys(r.fixes).forEach(k=>dirtyFix.add(r.rk+"_"+k)); r.fixes={}; } dirty.add(r.rk); draw(); return; }
    if(e.target.closest("[data-del]")){ if(!canEdit) return; const r=rowOf(e.target); if(r && confirm("Мөрийг устгах уу? ("+(r.name||"")+")")){ W.rows=W.rows.filter(x=>x!==r); dirty.delete(r.rk); removed.add(r.rk); draw(); } return; }
    const sg=e.target.closest('input[data-f="sign"]');
    if(sg){ if(!canEdit) return; const r=rowOf(sg); r.sign=sg.checked; r.signAt=sg.checked?nowStr():""; dirtySign.add(r.rk); draw(); return; }
    const act=e.target.closest("[data-act]")?.dataset.act;
    if(act==="back"){ if(hasChanges() && !confirm("Хадгалаагүй өөрчлөлт байна. Гарах уу?")) return; hygListPage(); }
    if(act==="addroster"){ if(!canEdit) return; let n=0; rosterOn.forEach(o=>{ if(addWorker(o.u)) n++; }); toast(n?n+" ажилтан нэмлээ":"Нэмэх ажилтан алга"); draw(); }
    if(act==="addmanual"){ if(!canEdit) return; const rk="m"+uid(); W.rows.push({rk, sap:"", name:"", pos:"", c:HYG_CRIT.map(()=>""), fixes:{}, sign:false, ord:++ordSeq}); dirty.add(rk); draw();
      const ins=$$('tr[data-rk] input[data-f="name"]'); ins[ins.length-1]?.focus(); }
    if(act==="confirm"){ if(!canEdit) return; W.checkedBy = ($("#chk").value||u.name).trim(); W.checkedAt = nowStr(); save(true); toast("Шалгасан гэж баталлаа"); draw(); }
    if(act==="save"){ if(!canEdit) return; save(); draw(); }
    if(act==="print"){ if(canEdit && hasChanges()) save(true); hygPrint(id); }
    if(act==="saveprint"){ if(!canEdit) return; save(true); hygPrint(id); }
  });
  app.onchange = e=>{
    if(!canEdit) return;
    if(e.target.id==="addw" && e.target.value){ const w=DB.users[keyOf(e.target.value)]; if(w){ addWorker(w); draw(); } }
    const hfx = e.target.dataset.hfx;
    if(hfx){ const r=rowOf(e.target); const ci=+e.target.dataset.ci; if(r!=null && !Number.isNaN(ci)){ const fx=ensureFix(r,ci); fx[hfx]=e.target.value; dirtyFix.add(r.rk+"_"+ci); } }
  };
  draw();
}

function hygPrint(id){
  const u = requireRole("hygiene","supervisor","manager"); if(!u) return;
  const h = DB.hygcheck[id]; if(!h){ toast("Хуудас олдсонгүй"); return; }
  view(()=>hygPrint(id), true);
  const rs = rowsOf(h);
  const n = Math.max(HYG_MIN_ROWS, rs.length);
  const body = Array.from({length:n}, (_,i)=>{ const r=rs[i];
    return `<tr><td class="c">${i+1}</td><td>${esc(r?.name||"")}</td><td>${esc(r?.pos||"")}</td>${HYG_CRIT.map((_,ci)=>`<td class="c mk ${cellVal(r,ci)==="no"?"x":""}">${cellSym(cellVal(r,ci))}</td>`).join("")}<td class="c sg">${r?.sign?"Танилцсан":""}</td></tr>`; }).join("");
  const fixRows = rs.flatMap(r=> HYG_CRIT.map((c,ci)=> cellVal(r,ci)==="no" ? {r,c,ci,f:hyFix(r,ci)} : null).filter(Boolean));
  const fixApp = fixRows.length ? `<div class="svfix-app"><h3>Залруулсан арга хэмжээ ${hySheetFixBadge(h)}</h3>
    <table class="svfix-t"><thead><tr><th>Ажилтан</th><th>Үзүүлэлт</th><th>Залруулга</th><th>Огноо</th><th>Хэн</th><th>Төлөв</th></tr></thead>
    <tbody>${fixRows.map(({r,c,ci,f})=>{ const ok=hyFixOk(f);
      return `<tr><td>${esc(r.name||r.sap||"")}</td><td>${esc(c)}</td><td>${esc((f&&f.text)||"—")}</td><td>${esc((f&&f.date)||"—")}</td><td>${esc((f&&f.by)||"—")}</td>
        <td class="${ok?"ok":"bad"}">${ok?"Залруулсан":"Залруулаагүй"}</td></tr>`; }).join("")}</tbody></table></div>` : "";
  const app = mount(`
    <div class="printbar noprint">
      <button class="btn sm" id="pp">${ic("printer","sm")} Хэвлэх (A4 хэвтээ)</button>
      <button class="btn ghost sm" id="pe">${ic("edit","sm")} Засах</button>
      <button class="btn ghost sm" id="pb">${ic("back","sm")} Жагсаалт</button>
    </div>
    <div class="sheet-wrap"><div class="sheet">
      <div class="sh-top">
        <img src="/logo.png" class="sh-logo" alt="Лого"/>
        <h1>${esc(HYG_TITLE)}</h1>
        <div class="sh-logo-sp"></div>
      </div>
      <div class="sh-meta"><span>Алба: ${esc(albaN(h.alba))}</span><span>Огноо: <b>${esc(h.date||"")}</b></span></div>
      <table class="sht">
        <colgroup><col class="w-no"/><col class="w-name"/><col class="w-pos"/>${HYG_CRIT.map(()=>'<col class="w-crit"/>').join("")}<col class="w-sign"/></colgroup>
        <thead>
          <tr><th rowspan="2">№</th><th rowspan="2">Ажилтны нэр</th><th rowspan="2">Албан тушаал</th><th colspan="${HYG_CRIT.length}">Үзүүлэлт</th><th rowspan="2">Ажилтны гарын үсэг</th></tr>
          <tr>${HYG_CRIT.map(c=>`<th class="crit">${esc(c)}</th>`).join("")}</tr>
        </thead>
        <tbody>${body}</tbody>
      </table>
      ${fixApp}
      <div class="sh-foot">
        <div class="sh-notes"><b>Анхаарах:</b>${HYG_NOTES.map(x=>`<div>${esc(x)}</div>`).join("")}</div>
        <div class="sh-sign">Шалгасан: <span class="dots">${esc(h.checkedBy||"")}</span>/Ахлах ажилтан/</div>
      </div>
    </div></div>`);
  const fit = ()=>{ const sh=$(".sheet"); if(!sh) return; const z=Math.min(1,(window.innerWidth-24)/1060); sh.style.zoom = z<1? z.toFixed(3) : ""; };
  fit(); window.onresize = fit;
  $("#pp").onclick = ()=>window.print();
  $("#pe").onclick = ()=>hygEdit(h.date, h.alba, h.id);
  $("#pb").onclick = hygListPage;
}

/* ======================= АХЛАХЫН ХЯНАЛТЫН ХУУДАС (xlsx маягт) =======================
   Эх: «Ахлах ажилтны өдөр тутмын цэвэрлэгээ үйлчилгээний хяналт шалгалтын хуудас» (8 хуудас/sheet).
   Бичлэг: svcheck/{id} = {id,tpl,start,heseg,alba,inspector,createdBy,createdBySap,_u,updatedBy,
     cells/{ik}/{d0..d6} = "ok"|"imp"|"no", notes/{ik}/{d0..d6} = "…", sign/{d0..d6} = {by,sap,at},
     fixes/{ik}/{d0..d6} = {text,date,by,bySap,at,ts}  — «Сайжруулах» мөрийн залруулга (v31)}
   Бичихдээ зөвхөн өөрчлөгдсөн замыг (per-path) бичнэ. Ахлах өөрийн албаныхыг бөглөнө;
   хадгалсан хуудсан дээр олдвор (cells/notes/sign) хэвээр, залруулга (fixes) нэмж/засна. */
const SV_TPL = {"oyut":{"name":"Оюут","heseg":"Оюут","sheet":"Оюут","kind":"weekly","freq":["d","w","2w"],"orient":"landscape","secs":[{"k":"zg","name":"Зөөгч","items":[["Текний цэвэрлэгээ","d"],["Тоглоомнуудын тоос","d"],["Эмийн сан цэвэрлэгээ","d"],["Зөөврийн депүзер цэвэрлэгээ","w"],["Задгай пивоны хөргүүр дотор гадна","w"],["Хөргүүрийн дотор гадна талын цэвэрлэгээ","w"],["Тавиурын цэвэрлэгээ","d"],["Ханын гэрэлний цэвэрлэгээ","w"],["Ширээний цэвэрлэгээ /хөл/","w"],["Сандалны цэвэрлэгээ /хөл/","w"],["Цонхны цэвэрлэгээ /гадна, дотор/","w"],["Цонхны тавцан цэвэрлэгээ","d"],["Ханийн цэвэрлэгээ","2w"],["Ханын доод гарнез цэвэрлэгээ","2w"],["Өлгүүрнүүдийн цэвэрлэгээ","w"],["Диспенсерүүдийн цэвэрлэгээ","d"],["Галын хорны тоос арчсан эсэх","d"],["Контейнерийн цэвэрлэгээ","w"],["Паарны цэвэрлэгээ","d"],["Пьечны цэвэрлэгээ","d"],["Хурлын өрөөний бичиг цаас эмх цэгц","d"],["Хогийн савны цэвэрлэгээ","d"],["Хогийн уут хийгдсэн эсэх","d"],["Хогийн савны sign","d"],["Хаалганы цэвэрлэгээ","d"],["Вино тогоо цэвэрлэсэн эсэх","d"],["Гарцны тэмдэглэгээний цэвэрлэгээ","w"],["Унтраалганы цэвэрлэгээ","d"],["Буйдангийн цэвэрлэгээ","w"],["Спорт тоглоомны ширээнүүд","d"],["Хөргүүр цэвэрлэгээний бүртгэл","d"],["Пос цэнэглэх, цэвэрлэх","d"],["Цэвэрлэгээний бүртгэл","d"],["Хөргүүрийн дээгүүр тоос","w"],["Хөргүүрийн дотор цэвэрлэгээ","w"],["Хөгжимийн хэсэг","d"],["Дарсны тек цэвэрлэгээ","d"],["Ком дэлгэц арчих","d"],["Ахлахын өрөөний цэвэрлэгээ","d"],["ХАБ гүйдэг хаалга","w"],["Хувин цэвэрлэгээ","d"],["Алчуур дэлгэж хатаах","d"],["5s буюу эмх цэгц","d"]]},{"k":"hk","name":"Үйлчилгээний ажилтан","items":[["Үйлчлэгчийн өрөөний цэвэрлэгээ","d"],["Шалны цэвэрлэгээ /Ногоон/","d"],["Тосгуурны цэвэрлэгээ","d"],["Шээлтүүрний цэвэрлэгээ","d"],["Крантны өнгөлгөө","w"],["Цонхны цэвэрлэгээ","d"],["Угаалтуурны цэвэрлэгээ","d"],["Суултуурны цэвэрлэгээ","d"],["Нойлын кабины цэвэрлэгээ","d"],["Нойлын кабины никель хүрээний өнгөлгөө","w"],["Паарны цэвэрлэгээ","d"],["Хаалганы цэвэрлэгээ","d"],["Тольны цэвэрлэгээ","d"],["Унтраалганы цэвэрлэгээ","w"],["Хогийн савны цэвэрлэгээ","d"],["Ангор шал","d"],["Хогийн савны sign","d"],["Нойлын сойтог тавигдсан эсэх","d"],["Такси цэвэрлэгээ","w"],["Тэмдэг тэмдэглэгээ арчих","w"],["Тавилагны арын хог","w"],["Хогын шүүр хутгуур цэвэрлэгээ","w"],["Хурлын өрөөний цэвэрлэгээ","d"],["Гар цаастай эсэх түүний тавиур","d"],["5s буюу эмх цэгц","d"]]},{"k":"gt","name":"Гадаа талбай /Туслах ажилтан/","items":[["Гадаа талбайн тоос шороо","d"],["Гадаа талбайн хог түүх","d"],["BBQ хашаа хэсэг","d"],["Хогын цэг","d"],["Тамхины цэг","d"],["Гадаа хогын сав","d"]]},{"k":"bm","name":"Бармен","items":[["AC болон удирдлага ажиллагаатай эсэх","d"],["Зурагт болон удирдлага ажиллагаатай эсэх","d"],["Заал шал","d"],["Текний эмх цэгц","d"],["Кордор шал","d"],["Тооллого тооцоо","d"]]}]},"manlai":{"name":"Манлай","heseg":"Манлай","sheet":"Манлай","kind":"weekly","freq":["d","w","2w"],"orient":"landscape","secs":[{"k":"zg","name":"Зөөгч","items":[["Дарс Текний цэвэрлэгээ","d"],["Ширээний цэвэрлэгээ /тавцан/","d"],["Ширээ тавцан /сойтогдож угаах/","w"],["Шалны хүрээ","w"],["Эмийн сан цэвэрлэгээ","d"],["Задгай пивоны хөргүүр дотор гадна","d"],["Хөргүүрийн дотор гадна талын цэвэрлэгээ","d"],["Тавиурын цэвэрлэгээ","d"],["Ханын гэрэлний цэвэрлэгээ","w"],["Ширээний цэвэрлэгээ /хөл/","w"],["Сандалны цэвэрлэгээ /хөл/","w"],["Цонхнй цэвэрлэгээ /гадна,дотор/","d"],["Цонхны тавцан цэвэрлэгээ","d"],["Ханын цэвэрлэгээ","w"],["Ханын доод гарнез цэвэрлэгээ","w"],["Өлгүүрнүүдийн цэвэрлэгээ","d"],["Диспенсерүүдийн цэвэрлэгээ","d"],["Галын хорны тоос арчсан эсэх","d"],["Контейнерийн цэвэрлэгээ","w"],["Паарны цэвэрлэгээ","d"],["Хөргүүрийн дээгүүр тоос","w"],["Хогийн савны цэвэрлэгээ","d"],["Хогийн уут хийгдсэн эсэх","d"],["Хогийн савны sign","d"],["Хаалганы цэвэрлэгээ","d"],["Вино тогоо цэвэрлэсэн эсэх","d"],["Гарцны тэмдэглэгээний цэвэрлэгээ","d"],["Унтраалганы цэвэрлэгээ","d"],["Спорт тоглоомны ширээнүүд","d"],["Хөргүүр цэвэрлэгээний бүртгэл","d"],["Хөргүүрийн темпратур бүртгэл","d"],["Пос цэнэглэх, арчиж цэвэрлэх","d"],["5S буюу эмх цэгц",""]]},{"k":"hk","name":"Үйлчилгээний ажилтан","items":[["Үйлчлэгчийн өрөөний цэвэрлэгээ","d"],["Шалны цэвэрлэгээ","d"],["Тосгуурны цэвэрлэгээ","d"],["Шээлтүүрний цэвэрлэгээ","d"],["Крантны өнгөлгөө","d"],["Цонхны цэвэрлэгээ","d"],["Угаалтуурны цэвэрлэгээ","d"],["Суултуурны цэвэрлэгээ","d"],["Нойлын кабины цэвэрлэгээ","d"],["Нойлын кабины никель хүрээний өнгөлгөө","d"],["Паарны цэвэрлэгээ","d"],["Хаалганы цэвэрлэгээ","d"],["Тольны цэвэрлэгээ","d"],["Унтраалганы цэвэрлэгээ","d"],["Хогийн савны цэвэрлэгээ","d"],["Хогийн уут хийгдсэн эсэх","d"],["Хогийн савны sign","d"],["Нойлын сойтог тавигдсан эсэх","d"],["Хурлын өрөөний цэврэлгээ","d"],["Гар цаастай эсэх түүний тавиур",""]]},{"k":"gt","name":"Гадаа талбай /Туслах ажилтан/","items":[["Гадаа талбай шүүрдэх","d"],["Гадна талбайн хог түүх","d"],["Тамхны цэгийн хог түүх","d"],["Тамхны цэгийн хог сав угаах","w"],["Хогоо ангилаж хаях","d"],["Хогын цэгийг эмх цэгцтэй байлгах","d"],["Гадаа талбай мөс хусаж цэвэрлэх / давс цацах/","d"]]},{"k":"bm","name":"Бармен","items":[["AC болон удирдлага ажиллагаатай эсэх","d"],["Шалны цэвэрлэгээ","d"],["Текны эмх цэгц","d"],["Хогоо ангилаж хаях","d"]]}]},"zoogch":{"name":"Зөөгч","sheet":"Зөөгч","kind":"weekly","freq":["d","w","2w"],"orient":"landscape","title":"Ахлах ажилтны цэвэрлэгээ үйлчилгээний хяналт шалгалтын хуудас","secs":[{"k":"zg","name":"Зөөгч","items":[["Текний цэвэрлэгээ","d"],["Тоглоомнуудын тоос","d"],["Эмийн сан цэвэрлэгээ","d"],["Зөөврийн депүзер цэвэрлэгээ","w"],["Задгай пивоны хөргүүр дотор гадна","w"],["Хөргүүрийн дотор гадна талын цэвэрлэгээ","w"],["Тавиурын цэвэрлэгээ","d"],["Ханын гэрэлний цэвэрлэгээ","w"],["Ширээний цэвэрлэгээ /хөл/","w"],["Сандалны цэвэрлэгээ /хөл/","w"],["Цонхны цэвэрлэгээ /гадна, дотор/","w"],["Цонхны тавцан цэвэрлэгээ","d"],["Ханийн цэвэрлэгээ","2w"],["Ханын доод гарнез цэвэрлэгээ","2w"],["Өлгүүрнүүдийн цэвэрлэгээ","w"],["Диспенсерүүдийн цэвэрлэгээ","w"],["Галын хорны тоос арчсан эсэх","d"],["Контейнерийн цэвэрлэгээ","w"],["Паарны цэвэрлэгээ","d"],["Пьечны цэвэрлэгээ","d"],["Хурлын өрөөний цэвэрлэгээ","d"],["Хогийн савны цэвэрлэгээ","d"],["Хогийн уут хийгдсэн эсэх","d"],["Хогийн савны sign","d"],["Хаалганы цэвэрлэгээ","d"],["Вино тогоо цэвэрлэсэн эсэх","d"],["Гарцны тэмдэглэгээний цэвэрлэгээ","w"],["Унтраалганы цэвэрлэгээ","w"],["Буйдангийн цэвэрлэгээ","w"],["Спорт тоглоомны ширээнүүд","d"],["Хөргүүр цэвэрлэгээний бүртгэл","d"],["Пос цэнэглэх, цэвэрлэх","d"],["Цэвэрлэгээний бүртгэл","d"],["Хөргүүрийн дээгүүр тоос","w"],["Хөргүүр дотор цэвэрлгээ","w"],["Хөгжимийн хэсэг",""],["Дарсны тек цэврэлгээ","d"],["Ком арчих","d"],["Ахлахын өрөөний эмх цэгц","d"],["HUB-гүйдэг хаалга","w"],["Хувин цэврэлгээ","d"],["Арчуур дэлгэж хатаах","d"]]}]},"hk":{"name":"Үйлчилгээний ажилтан (HK)","sheet":"HK","kind":"weekly","freq":["d","w","2w"],"orient":"landscape","secs":[{"k":"hk","name":"Үйлчилгээний ажилтан","items":[["Үйлчлэгчийн өрөөний цэвэрлэгээ","d"],["Шалны цэвэрлэгээ /Ногоон/","d"],["Тосгуурны цэвэрлэгээ","d"],["Шээлтүүрний цэвэрлэгээ","d"],["Крантны өнгөлгөө","w"],["Цонхны цэвэрлэгээ","w"],["Угаалтуурны цэвэрлэгээ","d"],["Суултуурны цэвэрлэгээ","d"],["Нойлын кабины цэвэрлэгээ","w"],["Нойлын кабины никель хүрээний өнгөлгөө","w"],["Паарны цэвэрлэгээ","d"],["Хаалганы цэвэрлэгээ","w"],["Толины цэвэрлэгээ","d"],["Унтраалганы цэвэрлэгээ","w"],["Хогийн савны цэвэрлэгээ","d"],["Такси цэврэлгээ","d"],["Хогийн савны sign","d"],["Нойлын сойтог тавигдсан эсэх","d"],["Гар цаастай эсэх түүний тавиур","d"],["Тэмдэг тэмдэглэгээ арчих","d"],["Тавилганы арын хог","w"],["Тосгуурны гаднах цагаан тавцан","d"],["Хогын шүүр хутгуур цэврэлгээ","d"],["Ханын цэвэрлэгээ","2w"],["Хурлын өрөө цэвэрлэгээ","d"]]}]},"tuslah":{"name":"Туслах ажилтан (гадаа талбай)","sheet":"Туслах","kind":"weekly","freq":["d","w","2w"],"orient":"portrait","secs":[{"k":"gt","name":"Гадаа талбай /Туслах ажилтан/","items":[["Гадаа талбайн шороо шүүрдэх","d"],["Гадаа талбайн хог түүх","d"],["Гадаа хогын сав угаах","w"],["Гадаа талбайг угаах","w"],["Тамхины цэгийн хог түүх","d"],["Тамхины цэгийг угаах","w"],["Гадуур тамхины иш түүх","d"],["Ширээ сандал зөөх эмх цэгц","d"],["Ногоон шал угаах","d"],["Агуулах цэгцлэж янзлах","w"],["Дартс биллиард цэвэрлэгээ","d"],["Хогыг ангилаж цэгцлэж хаях","d"],["Гадаа талбайд давс цацах","d"],["Хогын цэгийг цэгцлэх","d"],["BBQ хашаа хэсэг цэвэрлэх","d"]]}]},"barmen":{"name":"Бармен","sheet":"Бармен","kind":"weekly","freq":["d"],"orient":"portrait","approve":"Батлав. Үйл ажиллагааны менежер","extra":1,"secs":[{"k":"bm","name":"Бармен","items":[["AC болон удирдлага ажиллагаатай эсэх","d"],["Зурагт болон удирдлага ажиллагаатай эсэх","d"],["Хог ангилж цэгцэлж хаях","d"],["Текний эмх цэгц","d"],["Хогын цэгийг цэгцлэх","d"],["Дартс биллиард цэвэрлэгээ","d"],["Ногоон шал угаах","d"],["Ширээ сандал зөөх эмх цэгц","d"],["Текний эмх цэгц","d"],["Хогын цэгийг цэгцлэх","d"],["Дартс биллиард цэвэрлэгээ","d"],["Коридор шал",""],["Тооллого тооцоо","d"]]}]},"servis":{"name":"Сервисийн өмнөх шалгалт (бармен)","sheet":"Сервис","kind":"service","freq":[],"orient":"landscape","extra":2,"title":"Ахлах ажилтан барменыг сервист гарахаас өмнөх хяналт шалгалт хийх хуудас","secs":[{"k":"sv","name":"","items":[["Хувцас жигдрэлт",""],["Үс засалт",""],["ХХХ-бүрэн байдал",""],["Пос цаас бэлдэх",""],["Пиво, Вино оруулах",""],["Пиво тоолох",""],["Ком шалгах",""],["Пос шалгах",""],["Касс мөнгө тулгах",""],["Биеэ бэлдэх",""],["Пиво, Вино задлагч",""],["Хогын уут бэлдэх",""],["Бээлий бэлдэх",""],["Тооцооны цаас бэлдэх",""],["Хутга бэлдэх",""],["Цаг баримтлах",""],["10-20мин өмнө тамхи татах",""],["QR-Тай stand бэлдэх",""],["Текний арын өрөлт",""],["АЭӨмнөх эмх цэгц",""],["Ай ди уншигч шалгах",""],["Зурагт асаасан эсэх",""]]}]},"abarmen":{"name":"Ахлах бармены ажил үүрэг","sheet":"А.Бармен","kind":"duty","freq":[],"orient":"portrait","title":"Ахлах бармены өдөр тутмын ажил үүрэгийн жагсаалт","inspector":"Ээлжийн ахлах ажилтан","itemHead":"Хийгдэх ажилууд","secs":[{"k":"ab","name":"","items":[["Тооллого хийх",""],["Цэвэрлэгээ үйлчилгээ шалгах",""],["Сервист гарах",""],["Ахлах ажилтантай өглөө ээлжилж ирэх",""],["Шаардлагатхай тохиолдолд тооцоо хийх",""],["Ахлах ажилтны өгсөн үүрэг даалгавар чиглэлийн дагуу ажиллах",""],["Аваарын хаалга онгойлгох",""]]}]}};
const SV_TITLE = "Ахлах ажилтны өдөр тутмын цэвэрлэгээ үйлчилгээний хяналт шалгалтын хуудас";
const SV_FQ = {d:"Өдөр бүр", w:"7х1", "2w":"14х1"};
const SV_FQ_L = {d:"Өдөр бүр", w:"7 хоногт 1", "2w":"14 хоногт 1", "":"Давтамж заагаагүй"};
const SV_WD = ["Да","Мя","Лх","Пү","Ба","Бя","Ня"];
const SV_DK = ["d0","d1","d2","d3","d4","d5","d6"];
const svT = k => SV_TPL[k] || SV_TPL.oyut;
/* Сонгох маягт зөвхөн 2 (хэсэг = маягт). Бусад 6 нь хуучин бичлэгийг харах/хэвлэхэд л үлдсэн (legacy) */
const SV_ACTIVE = ["oyut","manlai"];
const svActive = k => SV_ACTIVE.includes(k);
const SV_ALBA = "Бар";
const svDays = start => SV_DK.map((_,i)=>addDays(i, start));
const svMon = d => { const x = new Date(d+"T00:00:00"); return addDays(-((x.getDay()+6)%7), d); };
const svId = (tpl, start, heseg) => keyOf(tpl+"_"+start+"_"+String(heseg||"").trim().slice(0,60));
const svItems = t => t.secs.flatMap(s=>s.items.map((it,i)=>({sk:s.k, sec:s.name, n:i+1, text:it[0], f:it[1], ik:s.k+(i+1)})));
const svHeseg = h => { const s = String(h||"").trim(); return !s ? "" : /ба?ар$/i.test(s) ? s : s+" баар"; };
const svCell = (r, ik, d) => (r && r.cells && r.cells[ik] && r.cells[ik][d]) || "";
const svNote = (r, ik, d) => (r && r.notes && r.notes[ik] && r.notes[ik][d]) || "";
const svFix = (r, ik, d) => (r && r.fixes && r.fixes[ik] && r.fixes[ik][d]) || null;
const svFixOk = f => !!(f && String(f.text||"").trim());
function svOpenFixes(r){
  if(!r) return {open:0, fixed:0, total:0};
  const t = svT(r.tpl), its = svItems(t); let open=0, fixed=0;
  its.forEach(it=>SV_DK.forEach(d=>{
    if(t.kind==="service") return;
    if(svCell(r,it.ik,d)!=="imp") return;
    if(svFixOk(svFix(r,it.ik,d))) fixed++; else open++;
  }));
  return {open, fixed, total: open+fixed};
}
function svFixStatusBadge(r){
  const o = svOpenFixes(r);
  if(!o.total) return `<span class="badge b-ok">Залруулахгүй</span>`;
  if(o.open) return `<span class="badge b-bad" title="Залруулаагүй ${o.open} / ${o.total}">Залруулаагүй · ${o.open}</span>`;
  return `<span class="badge b-ok">Залруулсан</span>`;
}
function svOpenFixCount(u){
  if(!u) return 0;
  const own = u.role==="supervisor";
  return list("svcheck").filter(r=>r && r.id && (!own || albaN(r.alba)===albaN(u.alba)))
    .reduce((n,r)=>n + svOpenFixes(r).open, 0);
}
const svWd = d => SV_WD[(new Date(d+"T00:00:00").getDay()+6)%7];
const svMD = d => d ? d.slice(5).replace("-","/") : "";
function svStats(r){
  const t = svT(r.tpl), its = svItems(t); let ok=0, imp=0, no=0;
  its.forEach(it=>SV_DK.forEach(d=>{
    const vs = t.kind==="service" ? [svCell(r,it.ik+"m",d), svCell(r,it.ik+"e",d)] : [svCell(r,it.ik,d)];
    vs.forEach(v=>{ if(v==="ok") ok++; else if(v==="imp") imp++; else if(v==="no") no++; });
  }));
  const signed = SV_DK.filter(d=>r.sign && r.sign[d]).length;
  const fx = svOpenFixes(r);
  return {ok, imp, no, bad: imp+no, signed, items: its.length, openFix: fx.open, fixedFix: fx.fixed, fixTotal: fx.total};
}
/* Давтамжтай мөр энэ 7 хоногт (14х1 бол өмнөх 7 хоногийн хуудсанд ч) хийгдсэн эсэх */
function svDoneElsewhere(r, it, di){
  const t = svT(r.tpl); if(t.kind!=="weekly" || !(it.f==="w" || it.f==="2w")) return "";
  const days = svDays(r.start);
  for(let i=0;i<7;i++){ if(i!==di && svCell(r,it.ik,SV_DK[i])==="ok") return days[i]; }
  if(it.f==="2w"){ const p = DB.svcheck[svId(r.tpl, addDays(-7, r.start), r.heseg)];
    if(p) for(let i=6;i>=0;i--){ if(svCell(p,it.ik,SV_DK[i])==="ok") return svDays(p.start)[i]; } }
  return "";
}
function svCanEdit(u, r){ return u.role==="supervisor" && albaN(u.alba)===SV_ALBA && (!r || (svActive(r.tpl) && albaN(r.alba)===SV_ALBA)); }

function svListPage(){
  const u = requireRole("hygiene","supervisor","manager"); if(!u) return;
  view(svListPage, true);
  const sup = u.role==="supervisor";
  const F = window.SVF = window.SVF || {tpl:"", alba:""};
  const recs = list("svcheck").filter(r=>r && r.id && (!sup || albaN(r.alba)===albaN(u.alba)))
    .filter(r=>(!F.tpl || r.tpl===F.tpl) && (sup || !F.alba || albaN(r.alba)===F.alba))
    .sort((a,b)=>String(b.start||"").localeCompare(String(a.start||"")) || String(a.heseg||"").localeCompare(String(b.heseg||"")));
  const tplOpts = sel => SV_ACTIVE.map(k=>`<option value="${k}" ${k===sel?"selected":""}>${esc(SV_TPL[k].name)}</option>`).join("");
  const canNew = sup && albaN(u.alba)===SV_ALBA;
  const pick = F.last && svActive(F.last) ? F.last : "oyut";
  const app = mount(shell("хяналт", `${phead("Ахлахын хяналтын хуудас", sup?`${esc(albaN(u.alba))} · Цэвэрлэгээ үйлчилгээний 7 хоногийн хяналт`:"Ахлах ажилтнуудын бөглөсөн хяналтын хуудас — харах, хэвлэх, Excel")}
    ${canNew?`<form class="card" id="svf"><div class="ctitle">${ic("clipboard")}<h3>Хуудас нээх / бөглөх</h3></div>
      <fieldset class="svpicks"><legend class="f">Хэсэг (маягт)</legend>
        ${SV_ACTIVE.map(k=>{ const t=SV_TPL[k], n=svItems(t).length;
          return `<label class="svpick"><input type="radio" name="svtpl" value="${k}" ${k===pick?"checked":""}/><span><b>${esc(t.name)}</b><small>${n} мөр · ${t.secs.length} хэсэг</small></span></label>`; }).join("")}
      </fieldset>
      <label class="f" for="svst">7 хоногийн эхний өдөр (Даваа)</label><input type="date" id="svst" value="${svMon(today())}" required/>
      <div class="svfoot"><button class="btn" type="submit">${ic("edit","sm")} Нээх / бөглөх</button></div></form>`
      : sup?`<div class="card muted">Хяналтын хуудсыг Бар албаны ахлах бөглөнө.</div>`:""}
    <div class="card"><div class="ctitle">${ic("file")}<h3>Бүртгэсэн хуудсууд</h3><span class="muted">${recs.length}</span></div>
      <div class="frow svfilt">
        <select id="svft" aria-label="Маягт"><option value="">Бүх маягт</option>${tplOpts(F.tpl)}</select>
        ${sup?"":`<select id="svfa" aria-label="Алба"><option value="">Бүх алба</option>${ALBA.map(a=>`<option ${F.alba===a?"selected":""}>${esc(a)}</option>`).join("")}</select>`}
      </div>
      ${tbl(["7 хоног","Маягт","Хэсэг","Алба","Бөглөсөн","Сайжруулах","Залруулга","Гарын үсэг",""], recs.map(r=>{ const s=svStats(r); const ds=svDays(r.start);
        return `<tr><td class="nowrap">${esc(r.start)} — ${esc(svMD(ds[6]))}</td><td>${esc(svT(r.tpl).name)}${svActive(r.tpl)?"":' <small class="tag">хуучин маягт</small>'}</td><td>${esc(r.heseg||"")}</td><td>${esc(albaN(r.alba))}</td>
          <td>${s.ok+s.bad}</td><td>${s.bad?`<span class="badge b-bad">${s.bad}</span>`:'<span class="badge b-ok">0</span>'}</td><td>${svFixStatusBadge(r)}</td><td>${s.signed}/7</td>
          <td class="nowrap"><button class="btn sm" data-svo="${esc(r.id)}">${svCanEdit(u,r)?"Бөглөх":"Харах"}</button> <button class="btn ghost sm" data-svp="${esc(r.id)}">${ic("printer","sm")} Хэвлэх</button> ${svActive(r.tpl)?`<button class="btn ghost sm" data-svx="${esc(r.id)}">${ic("sheet","sm")} Excel</button>`:""}${sup?"":` <button class="btn warn sm" data-svd="${esc(r.id)}">${ic("trash","sm")} Устгах</button>`}</td></tr>`; }), "Одоогоор хяналтын хуудас бүртгээгүй")}
    </div>`));
  bindNav(app, async e=>{
    const o=e.target.closest("[data-svo]"); if(o){ svEdit(o.dataset.svo); window.scrollTo(0,0); return; }
    const p=e.target.closest("[data-svp]"); if(p){ svPrint(p.dataset.svp); return; }
    const x=e.target.closest("[data-svx]"); if(x){ await svExcel([DB.svcheck[x.dataset.svx]]); return; }
    const d=e.target.closest("[data-svd]");
    if(d && confirm("Энэ хяналтын хуудсыг устгах уу?")){ write({["svcheck/"+d.dataset.svd]: null}); toast("Устгалаа"); }
  });
  app.onchange = e=>{
    if(e.target.id==="svft"){ F.tpl=e.target.value; svListPage(); }
    if(e.target.id==="svfa"){ F.alba=e.target.value; svListPage(); }
  };
  const f = $("#svf");
  if(f) f.onsubmit = e=>{ e.preventDefault();
    const tpl=(document.querySelector('input[name="svtpl"]:checked')||{}).value||"oyut", start=$("#svst").value||svMon(today());
    if(!svActive(tpl)) return; const heseg=SV_TPL[tpl].heseg;
    F.last=tpl;
    svEdit(svId(tpl,start,heseg), {tpl, start, heseg}); window.scrollTo(0,0);
  };
}

function svEdit(id, init){
  const u = requireRole("hygiene","supervisor","manager"); if(!u) return;
  const existing = DB.svcheck[id];
  if(!existing && !(init && svCanEdit(u, {tpl:init.tpl, alba:SV_ALBA}))){ toast("Хуудас олдсонгүй"); return svListPage(); }
  if(existing && u.role==="supervisor" && albaN(existing.alba)!==albaN(u.alba)){ toast("Энэ хуудас таны албанд хамаарахгүй"); return svListPage(); }
  view(()=>svEdit(id, init), false);
  const R = ()=> DB.svcheck[id] || {id, tpl:init.tpl, start:init.start, heseg:init.heseg, alba:SV_ALBA, inspector:u.name};
  const edit = svCanEdit(u, existing);
  const t = svT(R().tpl), its = svItems(t), days = svDays(R().start);
  let di = Math.max(0, days.indexOf(today()));
  const base = "svcheck/"+id;
  const app = mount(shell("хяналт", `<div id="sved"></div>`));
  const box = $("#sved");
  function put(upd){
    if(!edit) return;
    const all = {};
    if(!DB.svcheck[id]){ const r=R(); Object.assign(all, {[base+"/id"]:id, [base+"/tpl"]:r.tpl, [base+"/start"]:r.start, [base+"/heseg"]:r.heseg,
      [base+"/alba"]:r.alba, [base+"/inspector"]:r.inspector||"", [base+"/createdBy"]:u.name, [base+"/createdBySap"]:u.sap}); }
    Object.assign(all, upd, {[base+"/_u"]:Date.now(), [base+"/updatedBy"]:u.name});
    write(all);
  }
  function itemHtml(it){
    const r = R(), d = SV_DK[di];
    if(t.kind==="service"){
      const seg = (sfx, lbl) => { const v=svCell(r,it.ik+sfx,d);
        return `<div class="svseg" role="group" aria-label="${esc(lbl)}"><span>${esc(lbl)}</span>
          <button type="button" class="svb ok ${v==="ok"?"on":""}" data-k="${it.ik+sfx}" data-v="ok" aria-pressed="${v==="ok"}" ${edit?"":"disabled"}>✓</button>
          <button type="button" class="svb no ${v==="no"?"on":""}" data-k="${it.ik+sfx}" data-v="no" aria-pressed="${v==="no"}" ${edit?"":"disabled"}>✗</button></div>`; };
      const st = [svCell(r,it.ik+"m",d), svCell(r,it.ik+"e",d)];
      return `<div class="svi ${st.includes("no")?"imp":st.every(v=>v==="ok")?"ok":""}"><span class="svn">${it.n}</span><div class="svt">${esc(it.text)}</div>
        <div class="svbs two">${seg("m","Өглөө")}${seg("e","Орой")}</div></div>`;
    }
    const v = svCell(r,it.ik,d), note = svNote(r,it.ik,d), el = svDoneElsewhere(r, it, di);
    const fx = svFix(r,it.ik,d), fxOk = svFixOk(fx), canFix = edit; /* ахлах өөрийн алба — findings+fixes; hyg/mgr харна */
    const fxBadge = v==="imp" ? (fxOk?`<span class="badge b-ok svfixst">Залруулсан</span>`:`<span class="badge b-bad svfixst">Залруулаагүй</span>`) : "";
    return `<div class="svi ${v} ${el&&!v?"done-el":""} ${v==="imp"?(fxOk?"fixed":"unfixed"):""}"><span class="svn">${it.n}</span>
      <div class="svt">${esc(it.text)}${t.freq.length?` <small class="fq fq-${it.f||"x"}">${esc(SV_FQ_L[it.f||""])}</small>`:""}${el&&!v?` <small class="fq fq-done">${esc(svMD(el))}-нд хийсэн</small>`:""}${fxBadge}</div>
      <div class="svbs"><button type="button" class="svb ok ${v==="ok"?"on":""}" data-k="${it.ik}" data-v="ok" aria-pressed="${v==="ok"}" ${edit?"":"disabled"}>✓ Бүрэн</button>
        <button type="button" class="svb imp ${v==="imp"?"on":""}" data-k="${it.ik}" data-v="imp" aria-pressed="${v==="imp"}" ${edit?"":"disabled"}>! Сайжруулах</button></div>
      ${v==="imp"?`<input class="svnote ${!note&&edit?"need":""}" data-nk="${it.ik}" maxlength="200" value="${esc(note)}" placeholder="Юуг сайжруулах вэ? (заавал)" aria-label="Сайжруулах тэмдэглэл — заавал" required ${edit?"":"readonly"}/>${!note&&edit?`<small class="svneed">Сайжруулах бол тайлбар заавал</small>`:""}
      <div class="svfix" data-fk="${it.ik}">
        <div class="svfix-h">Залруулсан арга хэмжээ ${fxBadge}</div>
        <label class="f" for="svfx-${it.ik}">Тайлбар ${canFix?"(заавал)":""}</label>
        <textarea id="svfx-${it.ik}" class="svfix-txt ${canFix&&!fxOk?"need":""}" data-fxk="${it.ik}" maxlength="500" rows="2" placeholder="Юу хийсэн / залруулсан тайлбар" ${canFix?"":"readonly"}>${esc((fx&&fx.text)||"")}</textarea>
        <div class="frow svfix-meta">
          <label class="f">Огноо<input type="date" data-fxd="${it.ik}" value="${esc((fx&&fx.date)||today())}" ${canFix?"":"readonly disabled"}/></label>
          <label class="f">Хэн<input type="text" data-fxb="${it.ik}" maxlength="80" value="${esc((fx&&fx.by)||(canFix?u.name:""))}" ${canFix?"":"readonly"}/></label>
        </div>
        ${canFix?`<button type="button" class="btn sm" data-fxsave="${it.ik}">${fxOk?"Залруулга шинэчлэх":"Залруулга хадгалах"}</button>`:""}
      </div>`:""}
    </div>`;
  }
  function dayProg(i){
    const r = R(), d = SV_DK[i]; let need=0, done=0;
    its.forEach(it=>{
      if(t.kind==="service"){ need+=2; done += ["m","e"].filter(s=>svCell(r,it.ik+s,d)).length; return; }
      const v = svCell(r,it.ik,d);
      if(v){ need++; done++; return; }
      if(!svDoneElsewhere(r, it, i)) need++;
    });
    return {need, done};
  }
  function draw(){
    const r = R(), d = SV_DK[di], sg = r.sign && r.sign[d], p = dayProg(di);
    box.innerHTML = `
      <div class="phead"><div><h2 class="ptitle">${esc(t.title||SV_TITLE)}</h2>
        <p class="muted">${esc(t.name)} · Хэсэг: <b>${esc(svHeseg(r.heseg))}</b> · ${esc(albaN(r.alba))} · ${esc(r.start)} — ${esc(svMD(days[6]))}${DB.svcheck[id]?"":" · Шинэ хуудас"}${edit?"":" · Зөвхөн харах"}${svActive(R().tpl)?"":' <small class="tag">хуучин маягт</small>'}</p></div>
        <div class="row-gap noprint"><button class="btn ghost sm" data-act="back">${ic("back","sm")} Жагсаалт</button><button class="btn ghost sm" data-act="print">${ic("printer","sm")} Хэвлэх</button>${u.role==="hygiene"&&svActive(R().tpl)?`<button class="btn ghost sm" data-act="xl">${ic("sheet","sm")} Excel</button>`:""}</div></div>
      <div class="card svmeta">
        <label class="f" for="svins">Шалгалт хийсэн: ${esc(t.inspector||"Ахлах ажилтан")}</label>
        <input id="svins" maxlength="80" value="${esc(r.inspector||"")}" placeholder="Нэр" ${edit?"":"readonly"}/>
      </div>
      <div class="svdays" role="tablist" aria-label="Өдөр сонгох">${days.map((dd,i)=>{ const q=dayProg(i); const s=r.sign&&r.sign[SV_DK[i]];
        return `<button type="button" role="tab" class="svday ${i===di?"on":""} ${dd===today()?"today":""}" data-di="${i}" aria-selected="${i===di}">
          <span>${svWd(dd)}</span><b>${esc(svMD(dd))}</b><small>${s?"✓ гарын үсэг":q.done?`${q.done}/${q.need}`:"—"}</small></button>`; }).join("")}</div>
      <div class="card svprog"><div class="row-between"><b>${esc(days[di])} (${svWd(days[di])})</b><span class="muted">${p.done}/${p.need} шалгасан</span></div>
        <div class="bar"><i style="width:${p.need?Math.round(100*p.done/p.need):0}%"></i></div>
        ${(()=>{ const fx=svOpenFixes(r); return fx.total?`<div class="row-between svfixsum">${svFixStatusBadge(r)}<span class="muted small">Залруулсан ${fx.fixed}/${fx.total}</span></div>`:""; })()}
        ${t.kind==="weekly"&&t.freq.length>1?`<p class="muted small">7х1 / 14х1 мөрийг 7 (14) хоногт нэг удаа шалгана — өөр өдөр «Бүрэн» болсон бол саарал харагдана.</p>`:""}</div>
      ${t.secs.map(s=>{ const sits = its.filter(it=>it.sk===s.k);
        return `<section class="card svsec"><div class="svsh"><h3>${esc(s.name||t.itemHead||"Шалгах зүйлс")}</h3>
          ${edit?`<button type="button" class="btn ghost sm" data-allok="${s.k}">${ic("checks","sm")} Бүгд бүрэн</button>`:""}</div>
          ${sits.map(itemHtml).join("")}</section>`; }).join("")}
      <div class="savebar noprint">
        ${edit?`<button type="button" class="btn ${sg?"ghost":""}" data-act="sign">${ic("check")} ${sg?`Батлагдсан · ${esc(sg.by)} (цуцлах)`:`Өдрийг батлах · ${esc(svMD(days[di]))}`}</button>`:""}
        <button type="button" class="btn ghost" data-act="print">${ic("printer")} Хэвлэх</button>
      </div>`;
  }
  bindNav(app, async e=>{
    const a = e.target.closest("[data-act]")?.dataset.act;
    if(a==="back"){ svListPage(); window.scrollTo(0,0); return; }
    if(a==="print"){ if(!DB.svcheck[id]){ toast("Эхлээд нэг ч гэсэн мөр бөглөнө үү"); return; } svPrint(id); return; }
    if(a==="xl"){ await svExcel([DB.svcheck[id]]); return; }
    const dEl = e.target.closest("[data-di]"); if(dEl){ di = +dEl.dataset.di; draw(); return; }
    if(!edit) return;
    const d = SV_DK[di];
    if(a==="sign"){ const s = R().sign && R().sign[d];
      if(s && !confirm("Энэ өдрийн баталгаажуулалтыг цуцлах уу?")) return;
      if(!s && t.kind!=="service"){
        const miss = its.filter(it=> svCell(R(),it.ik,d)==="imp" && !svNote(R(),it.ik,d));
        if(miss.length){ toast("«Сайжруулах» мөрүүдэд тайлбар бичнэ үү ("+miss.length+")"); draw(); const n=box.querySelector(".svnote.need"); if(n){ n.focus(); n.scrollIntoView({block:"center"}); } return; }
      }
      put({[base+"/sign/"+d]: s ? null : {by:u.name, sap:u.sap, at:nowStr()}}); toast(s?"Цуцаллаа":"Баталгаажууллаа"); draw(); return; }
    const b = e.target.closest("[data-k]");
    if(b){ const k=b.dataset.k, v=b.dataset.v, cur=svCell(R(),k,d);
      const nxt = cur===v ? null : v;
      const upd = {[base+"/cells/"+k+"/"+d]: nxt};
      if(cur==="imp" && nxt!=="imp" && svNote(R(),k,d)) upd[base+"/notes/"+k+"/"+d] = null;
      if(cur==="imp" && nxt!=="imp" && svFix(R(),k,d)) upd[base+"/fixes/"+k+"/"+d] = null;
      put(upd); draw();
      if(nxt==="imp"){ const n=box.querySelector(`.svnote[data-nk="${CSS.escape(k)}"]`); if(n){ n.focus(); n.scrollIntoView({block:"center"}); } }
      return; }
    const all = e.target.closest("[data-allok]");
    if(all){ const upd = {};
      its.filter(it=>it.sk===all.dataset.allok).forEach(it=>{
        if(t.kind==="service"){ ["m","e"].forEach(s=>{ if(!svCell(R(),it.ik+s,d)) upd[base+"/cells/"+it.ik+s+"/"+d]="ok"; }); return; }
        if(!svCell(R(),it.ik,d) && !svDoneElsewhere(R(), it, di)) upd[base+"/cells/"+it.ik+"/"+d]="ok"; });
      if(Object.keys(upd).length){ put(upd); draw(); toast(Object.keys(upd).length+" мөр «Бүрэн»"); } else toast("Хоосон мөр алга");
      return; }
    const fxsave = e.target.closest("[data-fxsave]");
    if(fxsave){
      const k=fxsave.dataset.fxsave;
      if(svCell(R(),k,d)!=="imp"){ toast("Зөвхөн «Сайжруулах» мөрт залруулга оруулна"); return; }
      const root = box.querySelector(`.svfix[data-fk="${CSS.escape(k)}"]`);
      const text = (root?.querySelector("[data-fxk]")?.value||"").trim();
      const date = root?.querySelector("[data-fxd]")?.value || today();
      const by = (root?.querySelector("[data-fxb]")?.value||"").trim() || u.name;
      if(!text){ toast("Залруулсан арга хэмжээний тайлбар заавал"); root?.querySelector("[data-fxk]")?.focus(); return; }
      const beforeOpen = svOpenFixes(R()).open;
      const rec = {text, date, by, bySap:u.sap, at:nowStr(), ts:Date.now()};
      put({[base+"/fixes/"+k+"/"+d]: rec});
      // optional: notify hygienist when last open item is corrected
      const after = Object.assign({}, R(), {fixes: Object.assign({}, (R().fixes||{}), {[k]: Object.assign({}, ((R().fixes||{})[k]||{}), {[d]: rec})})});
      const left = svOpenFixes(after).open;
      if(beforeOpen>0 && left===0){
        const nid = "svfix_"+id;
        const title = "Ахлахын хяналт — бүх үл нийцэл залруулагдлаа";
        const body = `${svT(R().tpl).name} · ${R().heseg||""} · ${R().start} — ${svOpenFixes(after).fixed} мөр`;
        write({["notifs/"+nid]: {id:nid, type:"svfix", level:"ok", ts:Date.now(), alba:R().alba, ref:id, by:u.name, bySap:u.sap, title, body}});
        toast("Залрууллаа · эрүүл ахуйчид мэдэгдлээ");
      } else toast("Залруулга хадгаллаа");
      draw(); return;
    }
  });
  app.onchange = e=>{
    if(!edit) return;
    if(e.target.id==="svins"){ put({[base+"/inspector"]: e.target.value.trim()}); return; }
    const nk = e.target.dataset.nk;
    if(nk){ put({[base+"/notes/"+nk+"/"+SV_DK[di]]: e.target.value.trim() || null}); }
  };
  draw();
}

/* ---- Цаасан маягттай ижил хэвлэх хувилбар ---- */
function svSheetHtml(r){
  const t = svT(r.tpl), its = svItems(t), days = svDays(r.start);
  const FQ = t.kind==="weekly" ? t.freq : [];
  const sub = t.kind==="service" ? ["Өглөө сервис","Орой сервис"] : ["Бүрэн эсэх","Сайжруулах шаардлагатай"];
  const ncol = 2 + FQ.length + 14;
  const yr = String(r.start||"").slice(0,4);
  const cellsFor = it => SV_DK.map(d=>{
    if(t.kind==="service"){ const m=svCell(r,it.ik+"m",d), e=svCell(r,it.ik+"e",d);
      return `<td class="mk">${m==="ok"?"✓":m==="no"?"✗":""}</td><td class="mk">${e==="ok"?"✓":e==="no"?"✗":""}</td>`; }
    const v=svCell(r,it.ik,d), n=svNote(r,it.ik,d), fx=svFix(r,it.ik,d);
      let nt = "";
      if(v==="imp"){
        nt = n ? esc(n) : '<span class="mk">✓</span>';
        if(svFixOk(fx)) nt += `<div class="svfixp">→ Залруулсан: ${esc(fx.text)}${fx.date?" ("+esc(fx.date)+")":""}${fx.by?" · "+esc(fx.by):""}</div>`;
        else nt += `<div class="svfixp open">→ Залруулаагүй</div>`;
      }
      return `<td class="mk">${v==="ok"?"✓":""}</td><td class="nt">${nt}</td>`; }).join("");
  const blank = () => `<tr><td></td><td class="it"></td>${FQ.map(()=>"<td></td>").join("")}${SV_DK.map(()=>"<td></td><td></td>").join("")}</tr>`;
  const body = t.secs.map(s=>`${s.name?`<tr class="sec"><td colspan="${ncol}">${esc(s.name)}</td></tr>`:""}
    ${its.filter(it=>it.sk===s.k).map(it=>`<tr><td class="no">${t.kind==="duty"?"":it.n}</td><td class="it">${esc(it.text)}</td>${FQ.map(f=>`<td class="fqc ${it.f===f?"on":""}">${it.f===f?"1":""}</td>`).join("")}${cellsFor(it)}</tr>`).join("")}`).join("")
    + Array.from({length:t.extra||0}, blank).join("");
  return `<div class="svsheet ${t.orient==="portrait"?"portrait":""}">
    <div class="svs-top"><span>${esc(t.approve||"Баталсан:Үйл ажиллагааны менежер")}............................./...................../</span><span>${esc(yr)} он</span></div>
    <div class="svs-title"><img src="/logo.png" alt="Лого"/><h1>${esc(t.title||SV_TITLE)}</h1><span></span></div>
    <div class="svs-meta"><span>Хэсэг: <b class="dots">${esc(svHeseg(r.heseg)||".................................. баар")}</b></span>
      <span>${esc(t.inspector||"Шалгалт хийсэн: Ахлах ажилтан")} / <b class="dots">${esc(r.inspector||"")}</b> / ..............................</span></div>
    <table class="svt">
      <colgroup><col class="c-no"/><col class="c-it"/>${FQ.map(()=>'<col class="c-fq"/>').join("")}${SV_DK.map(()=>t.kind==="service"?'<col class="c-sv"/><col class="c-sv"/>':'<col class="c-ok"/><col class="c-im"/>').join("")}</colgroup>
      <thead>
        <tr><th colspan="2" rowspan="2" class="hd">${esc(t.itemHead||"Шалгах зүйлс")}</th>${FQ.length?`<th colspan="${FQ.length}" class="hd">Давтамж</th>`:""}${days.map(d=>`<th colspan="2" class="dt">${esc(d.replace(/-/g,"/"))}</th>`).join("")}</tr>
        <tr>${FQ.map(f=>`<th class="hd fqh">${esc(SV_FQ[f])}</th>`).join("")}${SV_DK.map(()=>`<th class="hd sb">${esc(sub[0])}</th><th class="hd sb">${esc(sub[1])}</th>`).join("")}</tr>
      </thead>
      <tbody>${body}
        <tr class="sg"><td colspan="${2+FQ.length}">Шалгасан гарын үсэг</td>${SV_DK.map(d=>`<td colspan="2">${r.sign&&r.sign[d]?esc(r.sign[d].by):""}</td>`).join("")}</tr>
      </tbody>
    </table>
    ${(()=>{ const fx=svOpenFixes(r); if(!fx.total) return "";
      const rows=[]; its.forEach(it=>SV_DK.forEach((d,di)=>{ if(svCell(r,it.ik,d)!=="imp") return;
        const f=svFix(r,it.ik,d), ok=svFixOk(f);
        rows.push(`<tr><td>${esc(it.n)}</td><td>${esc(it.text)}</td><td>${esc(days[di])}</td><td>${esc(svNote(r,it.ik,d)||"—")}</td>
          <td class="${ok?"ok":"bad"}">${ok?"Залруулсан":"Залруулаагүй"}</td>
          <td>${ok?esc(f.text):"—"}</td><td>${ok?esc(f.date||""):""}</td><td>${ok?esc(f.by||""):""}</td></tr>`); }));
      return `<div class="svfix-app"><h3>Залруулсан арга хэмжээ ${svFixStatusBadge(r)} <small>Залруулсан ${fx.fixed}/${fx.total}</small></h3>
        <table class="svfix-t"><thead><tr><th>№</th><th>Мөр</th><th>Өдөр</th><th>Үл нийцэл</th><th>Төлөв</th><th>Залруулга</th><th>Огноо</th><th>Хэн</th></tr></thead>
        <tbody>${rows.join("")}</tbody></table></div>`; })()}
    </div>`;
}
function svPrint(id){
  const u = requireRole("hygiene","supervisor","manager"); if(!u) return;
  const r = DB.svcheck[id]; if(!r){ toast("Хуудас олдсонгүй"); return; }
  view(()=>svPrint(id), true);
  const portrait = svT(r.tpl).orient==="portrait";
  mount(`<div class="printbar noprint">
      <button class="btn sm" id="pp">${ic("printer","sm")} Хэвлэх (A4 ${portrait?"босоо":"хэвтээ"})</button>
      ${u.role==="hygiene"&&svActive(r.tpl)?`<button class="btn ghost sm" id="px">${ic("sheet","sm")} Excel</button>`:""}
      <button class="btn ghost sm" id="pe">${ic("edit","sm")} ${svCanEdit(u,r)?"Засах":"Харах"}</button>
      <button class="btn ghost sm" id="pb">${ic("back","sm")} Жагсаалт</button>
    </div>
    <div class="sheet-wrap svwrap">${svSheetHtml(r)}</div>`);
  const fit = ()=>{ const sh=$(".svsheet"); if(!sh) return; const w = portrait?740:1060; const z=Math.min(1,(window.innerWidth-24)/w); sh.style.zoom = z<1? z.toFixed(3) : ""; };
  fit(); window.onresize = fit;
  $("#pp").onclick = ()=>window.print();
  if($("#px")) $("#px").onclick = ()=>svExcel([r]);
  $("#pe").onclick = ()=>svEdit(id);
  $("#pb").onclick = svListPage;
}

/* ---- Excel: эх xlsx-тэй ижил бүтэц (нэгтгэсэн нүд, өнгө, Times New Roman, лого) ---- */
let SV_LOGO = null;
async function svLogo(){ if(SV_LOGO) return SV_LOGO; try{ const r = await fetch("/logo.png"); SV_LOGO = new Uint8Array(await r.arrayBuffer()); }catch(e){ console.warn(e); } return SV_LOGO; }
function addSvSheet(wb, r, used, logo){
  const t = svT(r.tpl), its = svItems(t), days = svDays(r.start);
  const FQ = t.kind==="weekly" ? t.freq : [];
  let nm = (String(r.start||"").slice(5)+" "+(r.heseg||"")+" "+t.sheet).replace(/[\\\/\?\*\[\]:]/g," ").slice(0,31);
  let k=2; while(used.has(nm)){ nm = nm.slice(0,28)+" "+(k++); } used.add(nm);
  const s = wb.addWorksheet(nm, {pageSetup:{paperSize:9, orientation:t.orient||"landscape", fitToPage:true, fitToWidth:1, fitToHeight:0,
    margins:{left:0.25,right:0.25,top:0.4,bottom:0.4,header:0.2,footer:0.2}, printTitlesRow:"4:5"}});
  const D0 = 3 + FQ.length, NC = D0 - 1 + 14;
  const sub = t.kind==="service" ? ["Өглөө сервис","Орой сервис"] : ["Бүрэн эсэх","Сайжруулах шаардлагатай"];
  s.columns = [{width:3.2},{width:34}, ...FQ.map(()=>({width:4.6})), ...SV_DK.flatMap(()=> t.kind==="service" ? [{width:7.5},{width:7.5}] : [{width:4.9},{width:11.4}])];
  const thin = {style:"thin", color:{argb:"FF000000"}}, border = {top:thin,left:thin,bottom:thin,right:thin};
  const F = (o={}) => ({name:"Times New Roman", size:9, ...o});
  const fill = argb => ({type:"pattern", pattern:"solid", fgColor:{argb}});
  const C = (row,col) => s.getCell(row,col);
  s.mergeCells(1,2,1,Math.min(NC-3, 12)); C(1,2).value = (t.approve||"Баталсан:Үйл ажиллагааны менежер")+"............................./...................../"; C(1,2).font=F({size:10});
  s.mergeCells(1,NC-2,1,NC); C(1,NC-2).value = String(r.start||"").slice(0,4)+"он"; C(1,NC-2).font=F({size:10}); C(1,NC-2).alignment={horizontal:"right"};
  s.mergeCells(2,1,2,NC); C(2,1).value = t.title||SV_TITLE; C(2,1).font=F({size:16, bold:true, italic:true}); C(2,1).alignment={horizontal:"center", vertical:"middle"}; s.getRow(2).height=34;
  s.mergeCells(3,1,3,D0-1+2); C(3,1).value = "Хэсэг:  "+(svHeseg(r.heseg)||".................................. баар "); C(3,1).font=F({size:11});
  s.mergeCells(3,D0+2,3,NC); C(3,D0+2).value = (t.inspector||"Шалгалт хийсэн: Ахлах ажилтан")+" / "+(r.inspector||"............................................")+"/ ..................................................."; C(3,D0+2).font=F({size:11});
  s.getRow(3).height = 18.75;
  // толгой
  s.mergeCells(4,1,5,2); C(4,1).value = t.itemHead||"Шалгах зүйлс";
  if(FQ.length){ if(FQ.length>1) s.mergeCells(4,3,4,2+FQ.length); C(4,3).value="Давтамж"; FQ.forEach((f,i)=>C(5,3+i).value = SV_FQ[f]); }
  days.forEach((d,i)=>{ const c=D0+2*i; s.mergeCells(4,c,4,c+1); C(4,c).value = d.replace(/-/g,"/"); C(5,c).value=sub[0]; C(5,c+1).value=sub[1]; });
  for(let rr=4; rr<=5; rr++) for(let c=1;c<=NC;c++){ const x=C(rr,c); x.border=border; x.font=F({size:rr===4?(c===1?14:10):8, bold:rr===4}); x.alignment={horizontal:"center",vertical:"middle",wrapText:true};
    x.fill = fill(rr===4 && c>=D0 ? "FFFFFF00" : "FFA9D08E"); }
  s.getRow(4).height = 17.25; s.getRow(5).height = 33;
  let row = 6;
  t.secs.forEach(sec=>{
    if(sec.name){ s.mergeCells(row,1,row,NC); C(row,1).value = sec.name; C(row,1).font=F({size:10,bold:true}); C(row,1).fill=fill("FF92D050");
      for(let c=1;c<=NC;c++) C(row,c).border=border; row++; }
    its.filter(it=>it.sk===sec.k).forEach(it=>{
      C(row,1).value = t.kind==="duty" ? "" : it.n; C(row,2).value = it.text;
      FQ.forEach((f,i)=>{ if(it.f===f){ C(row,3+i).value=1; C(row,3+i).fill=fill("FFE2EFDA"); } });
      SV_DK.forEach((d,i)=>{ const c=D0+2*i;
        if(t.kind==="service"){ const m=svCell(r,it.ik+"m",d), e=svCell(r,it.ik+"e",d); C(row,c).value = m==="ok"?"✓":m==="no"?"✗":""; C(row,c+1).value = e==="ok"?"✓":e==="no"?"✗":""; }
        else { const v=svCell(r,it.ik,d); C(row,c).value = v==="ok"?"✓":"";
          if(v==="imp"){ const n=svNote(r,it.ik,d)||"✓", fx=svFix(r,it.ik,d);
            C(row,c+1).value = svFixOk(fx) ? (n + " → Залруулсан: " + fx.text + (fx.date?" ("+fx.date+")":"") + (fx.by?" · "+fx.by:"")) : (n + " → Залруулаагүй"); }
          else C(row,c+1).value = ""; } });
      for(let c=1;c<=NC;c++){ const x=C(row,c); x.border=border; x.font=F(); x.alignment={vertical:"middle", horizontal: c===2?"left": (c>=D0 && (c-D0)%2===1 && t.kind!=="service")?"left":"center", wrapText: c>=D0}; }
      s.getRow(row).height = SV_DK.some(d=>svNote(r,it.ik,d)||svFixOk(svFix(r,it.ik,d))) ? 28 : 13.5; row++;
    });
  });
  for(let i=0;i<(t.extra||0);i++){ for(let c=1;c<=NC;c++) C(row,c).border=border; s.getRow(row).height=13.5; row++; }
  s.mergeCells(row,1,row,D0-1); C(row,1).value = "Шалгасан гарын үсэг"; C(row,1).font=F({size:10,bold:true});
  SV_DK.forEach((d,i)=>{ const c=D0+2*i; s.mergeCells(row,c,row,c+1); C(row,c).value = r.sign&&r.sign[d] ? r.sign[d].by : ""; C(row,c).alignment={horizontal:"center",vertical:"middle"}; C(row,c).font=F({size:8}); });
  for(let c=1;c<=NC;c++) C(row,c).border=border; s.getRow(row).height = 24;
  // Залруулгын хавсралт
  const fx = svOpenFixes(r);
  if(fx.total){
    row += 2;
    s.mergeCells(row,1,row,Math.min(8,NC));
    C(row,1).value = `Залруулсан арга хэмжээ — ${fx.open?("Залруулаагүй · "+fx.open):"Залруулсан"} (${fx.fixed}/${fx.total})`;
    C(row,1).font=F({size:11,bold:true}); row++;
    ["№","Мөр","Өдөр","Үл нийцэл","Төлөв","Залруулга","Огноо","Хэн"].forEach((h,i)=>{ C(row,i+1).value=h; C(row,i+1).font=F({bold:true}); C(row,i+1).border=border; C(row,i+1).fill=fill("FFA9D08E"); });
    row++;
    its.forEach(it=>SV_DK.forEach((d,di)=>{
      if(svCell(r,it.ik,d)!=="imp") return;
      const f=svFix(r,it.ik,d), ok=svFixOk(f);
      const vals=[it.n, it.text, days[di], svNote(r,it.ik,d)||"—", ok?"Залруулсан":"Залруулаагүй", ok?(f.text||""):"—", ok?(f.date||""):"", ok?(f.by||""):""];
      vals.forEach((v,i)=>{ C(row,i+1).value=v; C(row,i+1).border=border; C(row,i+1).font=F(); C(row,i+1).alignment={wrapText:true,vertical:"middle"}; });
      if(!ok) C(row,5).fill=fill("FFFFC7CE"); else C(row,5).fill=fill("FFC6EFCE");
      s.getRow(row).height=18; row++;
    }));
  }
  if(logo){ try{ const img = wb.addImage({buffer:logo, extension:"png"}); s.addImage(img, {tl:{col:0.15,row:1.05}, ext:{width:52,height:43}}); }catch(e){ console.warn(e); } }
  s.pageSetup.printArea = `A1:${s.getColumn(NC).letter}${row}`;
  return s;
}
async function svExcel(recs, wb0){
  recs = (recs||[]).filter(r=>r && svActive(r.tpl));  // хуучин маягтыг Excel-д гаргахгүй
  if(!recs.length){ if(!wb0) toast("Excel-д гаргах хуудас алга"); return wb0; }
  if(typeof ExcelJS==="undefined"){ toast("Excel сан ачаалагдаагүй байна"); return; }
  const wb = wb0 || new ExcelJS.Workbook(); if(!wb0) wb.creator = "EAHS";
  const logo = await svLogo(); const used = new Set(wb.worksheets.map(w=>w.name));
  recs.forEach(r=>addSvSheet(wb, r, used, logo));
  if(!wb0){ const r=recs[0]; await downloadWb(wb, recs.length===1 ? `EAHS_ahlah_hyanalt_${r.start}_${keyOf(r.heseg||"")}.xlsx` : "EAHS_ahlah_hyanalt.xlsx"); }
  return wb;
}

/* ======================= ТЭЭВРИЙН ХЭРЭГСЭЛИЙН ХЯНАЛТ (v30b) =======================
   Эрүүл ахуйч: ариун цэвэр + аюулгүй ажиллагааны шалгалт (хүнс/ажилтан тээвэр).
   Бичлэг: vehicles/{id} = {id,date,time,plate,driver,purpose,
     checks:{k:{v,note}}, result, notes, photos:[dataURL…], signature:dataURL, by,bySap,at,ts}
   (v36: vtype/model/license + checks health/clothes/docs хассан; хуучин бичлэгт байвал нууна)
   Зөвхөн эрүүл ахуйч CRUD. Менежер унших эрхийг gen-rules-д хялбар нэмнэ. */
const VEH_PURPOSE = [["food","Хүнс тээвэрлэх"],["staff","Ажилтан тээвэрлэх"],["other","Бусад"]];
const VEH_RESULT = [["pass","Тэнцсэн"],["fail","Тэнцээгүй"]];
const VEH_ANS = ["Тийм","Үгүй","Хамаарахгүй"];
const VEH_CHECKS = [
  ["cargo","Ачааны хэсэг цэвэр"],
  ["temp","Температурын хяналт / термометрийн заалт"],
  ["sep","Хүнс химийн бодис / бохирдолоос тусдаа"],
  ["pest","Хортон шавьж / мэрэгчгүй"],
  ["firstaid","Анхны тусламжийн хэрэгсэл"],
  ["fire","Гал унтраагуур"],
  ["belt","Суудлын бүс"],
  ["tyre","Дугуй / гэрэл хэвийн"]
];
/* v36: removed from form/detail/print/export (hidden if present on old records):
   header: vtype/model (төрөл/загвар), license (жолооны үнэмлэх);
   checks: health (жолоочийн эрүүл мэнд), clothes (хувцас), docs (бичиг баримт). */
const VEH_CHECKS_HIDDEN = ["health","clothes","docs"];
const VEH_PHOTO_MAX = 3;
let VEHF = {q:"", from:"", to:"", result:""};
let VEH_DRAFT = {photos:[], signature:null};

const vehPurpose = k => (VEH_PURPOSE.find(x=>x[0]===k)||[k,k])[1];
const vehResult = k => (VEH_RESULT.find(x=>x[0]===k)||[k,k||"—"])[1];
const vehList = () => list("vehicles").filter(x=>x && x.id);
const vehBadge = r => r==="pass" ? `<span class="badge b-ok">Тэнцсэн</span>` : r==="fail" ? `<span class="badge b-bad">Тэнцээгүй</span>` : `<span class="badge b-wait">—</span>`;
const vehPhotos = v => arr(v && v.photos).filter(d => typeof d==="string" && d.startsWith("data:"));

/* v30: vehicle signature host — shared sigPad helper (also used by fatint interview) */
function vehSigPad(host, initial){
  if(!host) return {empty:()=>true, data:()=>null, clear:()=>{}};
  host.innerHTML = `<canvas class="sigcanvas" width="640" height="200" aria-label="Жолоочийн гарын үсэг"></canvas>
    <div class="row-gap wrap"><button type="button" class="btn ghost sm" data-sigclear>${ic("trash","sm")} Цэвэрлэх</button><span class="muted sm">Хуруу эсвэл хулганаар зурна</span></div>`;
  const c = host.querySelector("canvas");
  // size canvas CSS before sigPad reads clientWidth
  c.style.width = "100%"; c.style.height = "160px"; c.style.maxWidth = "100%";
  const pad = sigPad(c, {w:640, h:160});
  if(initial) pad.load(initial);
  host.querySelector("[data-sigclear]").onclick = ()=> pad.clear();
  return {
    empty:()=> pad.isEmpty(),
    data:()=> pad.isEmpty() ? null : pad.dataURL(),
    clear:()=> pad.clear(),
    canvas:c
  };
}

function vehicleListPage(editId){
  const u = requireRole("hygiene","manager"); if(!u) return;
  const ro = u.role==="manager";
  if(ro && editId){ toast("Менежер засах эрхгүй"); editId = null; }
  view(()=>vehicleListPage(), !editId);
  const F = VEHF;
  const all = vehList().sort((a,b)=>String(b.date||"").localeCompare(String(a.date||"")) || String(b.time||"").localeCompare(String(a.time||"")) || (b.ts||0)-(a.ts||0));
  const q = (F.q||"").trim().toLowerCase();
  const shown = all.filter(v=>{
    if(F.from && String(v.date||"") < F.from) return false;
    if(F.to && String(v.date||"") > F.to) return false;
    if(F.result && v.result!==F.result) return false;
    if(!q) return true;
    const hay = `${v.plate||""} ${v.driver||""} ${v.notes||""} ${vehPurpose(v.purpose)}`.toLowerCase();
    return hay.includes(q);
  });
  const ed = editId ? (DB.vehicles||{})[editId] : null;
  if(editId && !ed){ toast("Бичлэг олдсонгүй"); return vehicleListPage(); }
  if(!editId) VEH_DRAFT = {photos:[], signature:null};
  else if(VEH_DRAFT.key!==editId) VEH_DRAFT = {key:editId, photos:vehPhotos(ed), signature:ed.signature||null};

  const checkRows = VEH_CHECKS.map(([k,l])=>{
    const cur = (ed && ed.checks && ed.checks[k]) || {};
    const v = cur.v || "";
    return `<div class="vehchk" data-ck="${k}">
      <div class="vehchkl"><b>${esc(l)}</b>
        <div class="row-gap wrap vehans">${VEH_ANS.map(a=>`<label class="seg"><input type="radio" name="ck_${k}" value="${esc(a)}" ${v===a?"checked":""}/><span>${esc(a)}</span></label>`).join("")}</div>
      </div>
      <input type="text" class="vehnote" data-ckn="${k}" maxlength="200" placeholder="Тайлбар (заавал биш)" value="${esc(cur.note||"")}"/>
    </div>`;
  }).join("");

  const form = `<form class="card vehform" id="vehf" novalidate>
    <div class="ctitle">${ic(ed?"edit":"truck")}<h3>${ed?"Хяналт засах":"Шинэ тээврийн хяналт"}</h3></div>
    <div class="g3">
      <div><label class="f" for="vdate">Огноо *</label><input type="date" id="vdate" required value="${esc(ed?.date||today())}" max="${today()}"/></div>
      <div><label class="f" for="vtime">Цаг *</label><input type="time" id="vtime" required value="${esc(ed?.time||new Date().toTimeString().slice(0,5))}"/></div>
      <div><label class="f" for="vplate">Улсын дугаар *</label><input id="vplate" maxlength="20" required value="${esc(ed?.plate||"")}" placeholder="Жишээ: 1234 УБА" autocomplete="off"/></div>
      <div><label class="f" for="vdriver">Жолоочийн нэр *</label><input id="vdriver" maxlength="100" required value="${esc(ed?.driver||"")}" placeholder="Жолоочийн нэр"/></div>
      <div><label class="f" for="vpur">Зориулалт *</label><select id="vpur">${VEH_PURPOSE.map(([k,l])=>`<option value="${k}" ${(ed?.purpose||"food")===k?"selected":""}>${esc(l)}</option>`).join("")}</select></div>
      <div><label class="f" for="vres">Ерөнхий дүн *</label><select id="vres">${VEH_RESULT.map(([k,l])=>`<option value="${k}" ${(ed?.result||"pass")===k?"selected":""}>${esc(l)}</option>`).join("")}</select></div>
    </div>
    <h4 class="vehh">Шалгах зүйлс</h4>
    <div class="vehchecks">${checkRows}</div>
    <label class="f" for="vnotes">Нэмэлт тэмдэглэл</label>
    <textarea id="vnotes" rows="2" maxlength="800" placeholder="Жишээ: Температур +4°C, ачаа бүрэн битүүмжилсэн…">${esc(ed?.notes||"")}</textarea>
    <div class="wbup" id="vehup">
      <span class="f" style="margin:0">Зураг (заавал биш, ${VEH_PHOTO_MAX} хүртэл)</span>
      <label class="btn sm" for="vfile">${ic("upload","sm")} Зураг оруулах</label><input type="file" id="vfile" accept="image/*" multiple class="vh"/>
      <label class="btn ghost sm" for="vcam">${ic("camera","sm")} Зураг авах</label><input type="file" id="vcam" accept="image/*" capture="environment" class="vh"/>
      <span class="muted sm">Автоматаар шахагдана (~300 КБ)</span>
      <div id="vphprog" class="muted sm" role="status"></div>
      <div class="vehphotos" id="vehphotos"></div>
    </div>
    <div class="vehsigbox">
      <label class="f">Жолоочийн гарын үсэг *</label>
      <div id="vehsig" class="sigpad"></div>
      <p class="muted sm">Хадгалахаас өмнө жолооч гарын үсэг зурна. Шалгасан: <b>${esc(u.name)}</b></p>
    </div>
    <div class="row-gap"><button class="btn" type="submit">${ic("check","sm")} ${ed?"Хадгалах":"Бүртгэх"}</button>${ed?'<button class="btn ghost" type="button" id="vcancel">Болих</button>':""}</div>
  </form>`;

  const rows = shown.map(v=>`<tr>
    <td class="nowrap">${esc(v.date||"")}<div class="muted sm">${esc(v.time||"")}</div></td>
    <td><b>${esc(v.plate||"—")}</b></td>
    <td>${esc(v.driver||"—")}<div class="muted sm">${esc(vehPurpose(v.purpose))}</div></td>
    <td>${vehBadge(v.result)}</td>
    <td class="nowrap">
      <button type="button" class="btn sm" data-vo="${esc(v.id)}">${ic("eye","sm")} Харах</button>
      <button type="button" class="btn ghost sm" data-vp="${esc(v.id)}">${ic("printer","sm")}</button>
      ${ro?"":`<button type="button" class="btn ghost sm" data-ve="${esc(v.id)}">${ic("edit","sm")}</button>
      <button type="button" class="btn warn sm" data-vd="${esc(v.id)}">${ic("trash","sm")}</button>`}
    </td></tr>`);

  const app = mount(shell("тээвэр", `${phead("Тээврийн хэрэгсэлийн хяналт", ro ? "Зөвхөн харах · жолоочийн гарын үсэг" : "Ариун цэвэр + аюулгүй ажиллагаа · жолоочийн гарын үсэг")}
    ${ro?"":form}
    <div class="card filters" id="vehfilt">
      <div class="frow g3">
        <div><label class="f" for="vq">Хайх</label><input type="search" id="vq" value="${esc(F.q||"")}" placeholder="Дугаар, жолооч…"/></div>
        <div><label class="f" for="vfrom">Эхлэх</label><input type="date" id="vfrom" value="${esc(F.from||"")}"/></div>
        <div><label class="f" for="vto">Дуусах</label><input type="date" id="vto" value="${esc(F.to||"")}"/></div>
        <div><label class="f" for="vresf">Дүн</label><select id="vresf"><option value="">Бүгд</option>${VEH_RESULT.map(([k,l])=>`<option value="${k}" ${F.result===k?"selected":""}>${esc(l)}</option>`).join("")}</select></div>
      </div>
      <p class="muted sm">${shown.length} / ${all.length} бүртгэл</p>
    </div>
    <div class="card"><div class="ctitle">${ic("truck")}<h3>Бүртгэл</h3>
      <button type="button" class="btn ghost sm" id="vxl">${ic("sheet","sm")} Excel</button></div>
      ${tbl(["Огноо","Улсын дугаар","Жолооч","Дүн",""], rows, "Одоогоор тээврийн хяналт бүртгээгүй")}
    </div>`));

  const redrawPh = ()=>{
    const box = $("#vehphotos"); if(!box) return;
    const ph = VEH_DRAFT.photos||[];
    box.innerHTML = ph.map((d,i)=>`<figure class="vehph"><img src="${d}" alt="Зураг ${i+1}"/><button type="button" class="btn warn sm" data-vphx="${i}">${ic("trash","sm")}</button></figure>`).join("")
      || `<p class="muted sm">Зураг оруулаагүй</p>`;
  };
  if(!ro) redrawPh();
  const pad = (!ro && $("#vehsig")) ? vehSigPad($("#vehsig"), VEH_DRAFT.signature||null) : {empty:()=>true, data:()=>null, clear:()=>{}};

  const addPh = async files=>{
    const pr = $("#vphprog");
    for(const f of files){
      if((VEH_DRAFT.photos||[]).length >= VEH_PHOTO_MAX){ toast(`Зураг ${VEH_PHOTO_MAX}-аас ихгүй`); break; }
      if(pr) pr.textContent = "Шахаж байна…";
      try{
        const r = await prepWbFile(f);
        if(!/^image\//.test(r.type)){ toast("Зөвхөн зураг оруулна уу"); continue; }
        VEH_DRAFT.photos.push(r.data);
      }catch(err){ toast(err.message||"Зураг алдаатай"); }
    }
    if(pr) pr.textContent = "";
    redrawPh();
  };
  ["vfile","vcam"].forEach(id=>{ const inp=document.getElementById(id); if(inp) inp.onchange = ()=>{ const fs=[...inp.files]; inp.value=""; addPh(fs); }; });
  if($("#vehphotos")) $("#vehphotos").onclick = e=>{ const b=e.target.closest("[data-vphx]"); if(b){ VEH_DRAFT.photos.splice(+b.dataset.vphx,1); redrawPh(); } };
  if($("#vcancel")) $("#vcancel").onclick = ()=>{ VEH_DRAFT={photos:[],signature:null}; vehicleListPage(); window.scrollTo(0,0); };

  const applyFilt = ()=>{
    VEHF = {q:$("#vq").value, from:$("#vfrom").value, to:$("#vto").value, result:$("#vresf").value};
    vehicleListPage(editId||undefined);
  };
  ["vq","vfrom","vto","vresf"].forEach(id=>{ const el=document.getElementById(id); if(!el) return;
    el.onchange = applyFilt; if(id==="vq") el.oninput = ()=>{ clearTimeout(el._t); el._t=setTimeout(applyFilt, 280); }; });

  if($("#vxl")) $("#vxl").onclick = async ()=>{
    if(typeof ExcelJS==="undefined"){ toast("Excel сан ачаалагдаагүй байна"); return; }
    const wb = new ExcelJS.Workbook(); wb.creator="EAHS";
    addVehSheet(wb, ()=>true);
    await downloadWb(wb, `EAHS_teevir_${today()}.xlsx`);
  };

  bindNav(app, e=>{
    const o=e.target.closest("[data-vo]"); if(o){ vehicleDetail(o.dataset.vo); return; }
    const p=e.target.closest("[data-vp]"); if(p){ vehiclePrint(p.dataset.vp); return; }
    const ee=e.target.closest("[data-ve]"); if(ee){ if(ro){ toast("Менежер засах эрхгүй"); return; } vehicleListPage(ee.dataset.ve); window.scrollTo(0,0); return; }
    const d=e.target.closest("[data-vd]"); if(d){
      if(ro){ toast("Менежер устгах эрхгүй"); return; }
      const v=(DB.vehicles||{})[d.dataset.vd];
      if(v && confirm(`«${v.plate||""}» · ${v.date||""} хяналтыг устгах уу?`)){ write({["vehicles/"+v.id]:null}); toast("Устгалаа"); vehicleListPage(); }
    }
  });

  if(ro) return;

  app.onsubmit = async e=>{
    e.preventDefault();
    const date=$("#vdate").value, time=$("#vtime").value, plate=$("#vplate").value.trim().slice(0,20);
    const driver=$("#vdriver").value.trim().slice(0,100);
    const purpose=$("#vpur").value, result=$("#vres").value;
    const notes=$("#vnotes").value.trim().slice(0,800);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){ toast("Огноо буруу"); return; }
    if(!time){ toast("Цаг оруулна уу"); return; }
    if(!plate){ toast("Улсын дугаар оруулна уу"); $("#vplate").focus(); return; }
    if(!driver){ toast("Жолоочийн нэр оруулна уу"); return; }
    const checks={}; let missing=0;
    VEH_CHECKS.forEach(([k])=>{
      const inp = app.querySelector(`input[name="ck_${k}"]:checked`);
      const note = (app.querySelector(`[data-ckn="${k}"]`)?.value||"").trim().slice(0,200);
      if(!inp){ missing++; return; }
      checks[k] = {v:inp.value, ...(note?{note}:{})};
    });
    if(missing){ toast("Шалгах зүйлс бүгдийг бөглөнө үү"); return; }
    const signature = pad.data();
    if(!signature){ toast("Жолоочийн гарын үсэг зурна уу"); return; }
    const ts = Date.now(), id = ed ? ed.id : keyOf("veh_"+ts.toString(36)+uid().slice(-3));
    const photos = (VEH_DRAFT.photos||[]).slice(0, VEH_PHOTO_MAX);
    const rec = {id, date, time, plate, driver, purpose, checks, result, notes,
      photos, signature, by:u.name, bySap:u.sap, at:nowStr(), ts: ed?.ts||ts, ...(ed?{updatedAt:nowStr(), updatedBy:u.name}:{})};
    // v36: do not keep/write removed fields (vtype/model/license + hidden checks)
    write({["vehicles/"+id]: rec});
    VEH_DRAFT = {photos:[], signature:null};
    toast(ed?"Хадгаллаа":"Бүртгэлээ");
    vehicleListPage();
    window.scrollTo(0,0);
  };
}

function vehicleDetail(id){
  const u = requireRole("hygiene","manager"); if(!u) return;
  const ro = u.role==="manager";
  const v = (DB.vehicles||{})[id]; if(!v){ toast("Бичлэг олдсонгүй"); return vehicleListPage(); }
  view(()=>vehicleDetail(id), true);
  const checks = VEH_CHECKS.map(([k,l])=>{
    const c = (v.checks||{})[k]||{};
    return `<tr><td>${esc(l)}</td><td>${esc(c.v||"—")}</td><td>${esc(c.note||"")}</td></tr>`;
  });
  const ph = vehPhotos(v).map((d,i)=>`<figure class="vehph"><img src="${d}" alt="Зураг ${i+1}"/></figure>`).join("");
  const app = mount(shell("тээвэр", `${phead(esc(v.plate||"Тээвэр"), `${esc(v.date||"")} · ${esc(v.time||"")} · ${esc(vehPurpose(v.purpose))}`, `<button class="btn ghost sm" id="vback">${ic("back","sm")} Жагсаалт</button>`)}
    <div class="card">
      <div class="row-between wrap"><div class="row-gap">${vehBadge(v.result)}<span class="muted sm">${esc(v.by||"")} · ${esc(v.at||"")}</span></div>
        <div class="row-gap"><button class="btn ghost sm" id="vprint">${ic("printer","sm")} Хэвлэх</button>${ro?"":`<button class="btn ghost sm" id="vedit">${ic("edit","sm")} Засах</button>`}</div></div>
      <div class="lockgrid" style="margin-top:10px">
        <div class="cell"><span>Улсын дугаар</span><b>${esc(v.plate||"—")}</b></div>
        <div class="cell"><span>Жолооч</span><b>${esc(v.driver||"—")}</b></div>
        <div class="cell"><span>Зориулалт</span><b>${esc(vehPurpose(v.purpose))}</b></div>
        <div class="cell"><span>Шалгасан</span><b>${esc(v.by||"—")}</b></div>
      </div>
      ${v.notes?`<p class="advtext" style="margin-top:10px">${esc(v.notes)}</p>`:""}
    </div>
    <div class="card"><div class="ctitle">${ic("clipboard")}<h3>Шалгах зүйлс</h3></div>
      ${tbl(["Шалгуур","Үр дүн","Тайлбар"], checks)}</div>
    ${ph?`<div class="card"><div class="ctitle">${ic("camera")}<h3>Зураг</h3></div><div class="vehphotos">${ph}</div></div>`:""}
    <div class="card"><div class="ctitle">${ic("edit")}<h3>Жолоочийн гарын үсэг</h3></div>
      ${v.signature?`<img class="sigimg" src="${v.signature}" alt="Гарын үсэг"/>`:`<p class="muted">Гарын үсэг алга</p>`}
    </div>`));
  $("#vback").onclick = ()=>{ vehicleListPage(); window.scrollTo(0,0); };
  $("#vprint").onclick = ()=>vehiclePrint(id);
  if($("#vedit")) $("#vedit").onclick = ()=>{ vehicleListPage(id); window.scrollTo(0,0); };
  bindNav(app);
}

function vehiclePrint(id){
  const u = requireRole("hygiene","manager"); if(!u) return;
  const v = (DB.vehicles||{})[id]; if(!v){ toast("Бичлэг олдсонгүй"); return; }
  view(()=>vehiclePrint(id), true);
  const body = VEH_CHECKS.map(([k,l],i)=>{
    const c=(v.checks||{})[k]||{};
    return `<tr><td class="c">${i+1}</td><td>${esc(l)}</td><td class="c">${esc(c.v||"")}</td><td>${esc(c.note||"")}</td></tr>`;
  }).join("");
  const ph = vehPhotos(v).map(d=>`<img class="vehprintph" src="${d}" alt=""/>`).join("");
  mount(`
    <div class="printbar noprint">
      <button class="btn sm" id="pp">${ic("printer","sm")} Хэвлэх (A4)</button>
      <button class="btn ghost sm" id="pb">${ic("back","sm")} Буцах</button>
    </div>
    <div class="sheet-wrap"><div class="sheet vehsheet">
      <div class="sh-top"><img src="/logo.png" class="sh-logo" alt="Лого"/><h1>Тээврийн хэрэгсэлийн хяналтын хуудас</h1><div class="sh-logo-sp"></div></div>
      <div class="sh-meta"><span>Огноо: <b>${esc(v.date||"")}</b> ${esc(v.time||"")}</span><span>Дүн: <b>${esc(vehResult(v.result))}</b></span></div>
      <table class="sht vehm">
        <tbody>
          <tr><th>Улсын дугаар</th><td>${esc(v.plate||"")}</td><th>Жолооч</th><td>${esc(v.driver||"")}</td></tr>
          <tr><th>Зориулалт</th><td>${esc(vehPurpose(v.purpose))}</td><th>Шалгасан</th><td>${esc(v.by||"")}</td></tr>
        </tbody>
      </table>
      <table class="sht" style="margin-top:10px">
        <thead><tr><th>№</th><th>Шалгуур</th><th>Үр дүн</th><th>Тайлбар</th></tr></thead>
        <tbody>${body}</tbody>
      </table>
      ${v.notes?`<div class="sh-notes"><b>Тэмдэглэл:</b><div>${esc(v.notes)}</div></div>`:""}
      ${ph?`<div class="vehprintphs">${ph}</div>`:""}
      <div class="sh-sign vehsignrow">
        <div>Жолоочийн гарын үсэг:<div class="sigbox">${v.signature?`<img src="${v.signature}" alt="Гарын үсэг"/>`:""}</div></div>
        <div>Шалгасан (ЭАХ): <span class="dots">${esc(v.by||"")}</span></div>
      </div>
    </div></div>`);
  const fit = ()=>{ const sh=$(".sheet"); if(!sh) return; const z=Math.min(1,(window.innerWidth-24)/900); sh.style.zoom = z<1? z.toFixed(3) : ""; };
  fit(); window.onresize = fit;
  $("#pp").onclick = ()=>window.print();
  $("#pb").onclick = ()=>vehicleDetail(id);
}

function addVehSheet(wb, inR){
  const head = r=>{ r.font={bold:true}; r.eachCell(c=>{ c.fill={type:"pattern", pattern:"solid", fgColor:{argb:"FFDCE5FB"}}; c.border={bottom:{style:"thin"}}; }); };
  const s = wb.addWorksheet("Тээврийн хяналт");
  const cols = ["Огноо","Цаг","Улсын дугаар","Жолооч","Зориулалт","Дүн","Тэмдэглэл", ...VEH_CHECKS.map(([,l])=>l), ...VEH_CHECKS.map(([,l])=>l+" (тайлбар)"), "Зураг тоо","Гарын үсэг","Шалгасан","Бүртгэсэн"];
  head(s.addRow(cols));
  vehList().filter(v=>!inR || inR(v.date||"")).sort((a,b)=>String(b.date||"").localeCompare(String(a.date||""))).forEach(v=>{
    const checks = VEH_CHECKS.map(([k])=>((v.checks||{})[k]||{}).v||"");
    const notes = VEH_CHECKS.map(([k])=>((v.checks||{})[k]||{}).note||"");
    s.addRow([v.date||"", v.time||"", v.plate||"", v.driver||"", vehPurpose(v.purpose), vehResult(v.result), v.notes||"", ...checks, ...notes, vehPhotos(v).length, v.signature?"Тийм":"Үгүй", v.by||"", v.at||""]);
  });
  s.columns.forEach((c,i)=>{ c.width = [12,8,14,18,16,12,28][i] || 14; });
  s.views=[{state:"frozen", ySplit:1}];
}

/* ======================= EXCEL ======================= */
function reportPage(){
  if(!requireRole("hygiene","manager")) return;
  view(reportPage, false);
  const app = mount(shell("excel", `${phead("Excel татах", "УХААН орохгүй. Хэрэгтэй тайлангаа сонгоно уу.")}
    <form class="card" id="xf">
      <div class="ctitle">${ic("sheet")}<h3>Тайлан</h3></div>
      <div class="g3">
        <div><label class="f" for="from">Эхлэх</label><input type="date" id="from" value="${addDays(-13)}"/></div>
        <div><label class="f" for="to">Дуусах</label><input type="date" id="to" value="${today()}"/></div>
      </div>
      <label class="f">Аль тайлан</label>
      <label class="chk"><input type="checkbox" id="x-hyg" checked/> Ариун цэврийн хяналт (хуудас бүр тусдаа)</label>
      <label class="chk"><input type="checkbox" id="x-sv" checked/> Ахлахын хяналтын хуудас (маягтаар, хуудас бүр тусдаа)</label>
      <label class="chk"><input type="checkbox" id="x-ayul" checked/> Аюул (зурагтай)</label>
      <label class="chk"><input type="checkbox" id="x-inf" checked/> Халдварын асуумж</label>
      <label class="chk"><input type="checkbox" id="x-fat" checked/> Ядаргааны үнэлгээ</label>
      <label class="chk"><input type="checkbox" id="x-sleep" checked/> Нойрны чанарын судалгаа</label>
      <label class="chk"><input type="checkbox" id="x-water" checked/> Ус уух (өдөр бүрийн аяга)</label>
      <label class="chk"><input type="checkbox" id="x-book" checked/> Цагаан дэвтэр (одоогийн төлөв + сунгалтын түүх)</label>
      <label class="chk"><input type="checkbox" id="x-lab" checked/> Бүтээгдэхүүний шинжилгээний бичиг</label>
      <label class="chk"><input type="checkbox" id="x-veh" checked/> Тээврийн хэрэгсэлийн хяналт</label>
      <div class="gap"></div>
      <button class="btn" type="submit" id="xl">${ic("download")} Татах</button>
    </form>`));
  bindNav(app);
  app.onsubmit = async e=>{
    e.preventDefault();
    const kinds=[["x-hyg","hyg"],["x-sv","sv"],["x-ayul","ayul"],["x-inf","inf"],["x-fat","fat"],["x-sleep","sleep"],["x-water","water"],["x-book","book"],["x-lab","lab"],["x-veh","veh"]].filter(([i])=>$("#"+i).checked).map(([,k])=>k);
    if(!kinds.length){ toast("Дор хаяж нэг тайлан сонгоно уу"); return; }
    if(typeof ExcelJS==="undefined"){ toast("Excel сан ачаалагдаагүй байна"); return; }
    $("#xl").disabled=true; $("#xl").textContent="Бэлдэж байна…";
    try{ await exportExcel($("#from").value,$("#to").value,kinds); }
    catch(err){ console.error(err); toast("Excel үүсгэхэд алдаа гарлаа"); }
    finally{ const b=$("#xl"); if(b){ b.disabled=false; b.textContent="Татах"; } }
  };
}
function dataUrlToBuf(url){
  const b64=String(url).split(",")[1]||""; const bin=atob(b64); const u=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i);
  return u;
}
function downloadWb(wb, name){
  return wb.xlsx.writeBuffer().then(buf=>{
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([buf],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
    a.download=name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
  });
}
function addHygSheet(wb, h, usedNames){
  let nm = (h.date+" "+albaN(h.alba)).replace(/[\\\/\?\*\[\]:]/g," ").slice(0,31);
  let k=2; while(usedNames.has(nm)){ nm = nm.slice(0,28)+" "+(k++); } usedNames.add(nm);
  const s = wb.addWorksheet(nm, {pageSetup:{paperSize:9, orientation:"landscape", fitToPage:true, fitToWidth:1, fitToHeight:0, margins:{left:0.4,right:0.4,top:0.5,bottom:0.5,header:0.2,footer:0.2}}});
  const NC = 3 + HYG_CRIT.length + 1;  // 11 багана
  const last = String.fromCharCode(64+NC);
  s.columns = [{width:5},{width:26},{width:16}, ...HYG_CRIT.map(()=>({width:11})), {width:16}];
  const thin = {style:"thin", color:{argb:"FF000000"}};
  const border = {top:thin,left:thin,bottom:thin,right:thin};
  const font = {name:"Times New Roman", size:11};
  s.mergeCells(`A1:${last}1`);
  Object.assign(s.getCell("A1"), {value:HYG_TITLE});
  s.getCell("A1").font = {...font, size:14, bold:true}; s.getCell("A1").alignment={horizontal:"center", vertical:"middle"};
  s.getRow(1).height = 26;
  s.getCell("A2").value = "Алба: "+albaN(h.alba); s.getCell("A2").font=font;
  s.mergeCells(`${String.fromCharCode(64+NC-2)}2:${last}2`);
  s.getCell(`${String.fromCharCode(64+NC-2)}2`).value = "Огноо: "+(h.date||"");
  s.getCell(`${String.fromCharCode(64+NC-2)}2`).font = font;
  s.getCell(`${String.fromCharCode(64+NC-2)}2`).alignment = {horizontal:"right"};
  // Толгой: 3-4-р мөр
  s.mergeCells("A3:A4"); s.mergeCells("B3:B4"); s.mergeCells("C3:C4");
  s.mergeCells(`D3:${String.fromCharCode(64+3+HYG_CRIT.length)}3`);
  s.mergeCells(`${last}3:${last}4`);
  s.getCell("A3").value="№"; s.getCell("B3").value="Ажилтны нэр"; s.getCell("C3").value="Албан тушаал";
  s.getCell("D3").value="Үзүүлэлт"; s.getCell(`${last}3`).value="Ажилтны гарын үсэг";
  HYG_CRIT.forEach((c,i)=> s.getCell(4, 4+i).value = c);
  s.getRow(4).height = 62;
  for(let r=3;r<=4;r++) for(let c=1;c<=NC;c++){ const cell=s.getCell(r,c); cell.border=border; cell.font=font; cell.alignment={horizontal:"center",vertical:"middle",wrapText:true}; }
  const rs = rowsOf(h); const n = Math.max(HYG_MIN_ROWS, rs.length);
  for(let i=0;i<n;i++){
    const r = rs[i]; const rowN = 5+i;
    const vals = [i+1, r?.name||"", r?.pos||"", ...HYG_CRIT.map((_,ci)=>cellSym(cellVal(r,ci))), r?.sign?"Танилцсан":""];
    s.getRow(rowN).values = vals; s.getRow(rowN).height = 18;
    for(let c=1;c<=NC;c++){ const cell=s.getCell(rowN,c); cell.border=border; cell.font = (c>3 && c<NC && cell.value==="X") ? {...font, bold:true, color:{argb:"FFC0352B"}} : font;
      cell.alignment = {vertical:"middle", horizontal:(c===2||c===3)?"left":"center"}; }
  }
  const f = 5+n;
  s.getCell(`A${f}`).value = "Анхаарах:"; s.getCell(`A${f}`).font = {...font, bold:true};
  s.mergeCells(`G${f}:${last}${f}`);
  s.getCell(`G${f}`).value = "Шалгасан: "+(h.checkedBy||"..............................")+" /Ахлах ажилтан/";
  s.getCell(`G${f}`).font = font; s.getCell(`G${f}`).alignment={horizontal:"right"};
  HYG_NOTES.forEach((t,i)=>{ s.mergeCells(`A${f+1+i}:F${f+1+i}`); s.getCell(`A${f+1+i}`).value=t; s.getCell(`A${f+1+i}`).font=font; });
  let lastRow = f+HYG_NOTES.length;
  const fixes = rs.flatMap(r=> HYG_CRIT.map((c,ci)=> cellVal(r,ci)==="no" ? {name:r.name||r.sap||"", c, f:hyFix(r,ci)} : null).filter(Boolean));
  if(fixes.length){
    lastRow += 2;
    s.getCell(`A${lastRow}`).value = "Залруулсан арга хэмжээ"; s.getCell(`A${lastRow}`).font = {...font, bold:true}; lastRow++;
    s.getRow(lastRow).values = [1,"Ажилтан","Үзүүлэлт","Залруулга","Огноо","Хэн","Төлөв"];
    // values with leading undefined quirks — set cells explicitly
    ["Ажилтан","Үзүүлэлт","Залруулга","Огноо","Хэн","Төлөв"].forEach((t,i)=>{ s.getCell(lastRow, i+1).value=t; s.getCell(lastRow,i+1).font={...font,bold:true}; });
    lastRow++;
    fixes.forEach(x=>{ const ok=hyFixOk(x.f);
      [x.name, x.c, (x.f&&x.f.text)||"", (x.f&&x.f.date)||"", (x.f&&x.f.by)||"", ok?"Залруулсан":"Залруулаагүй"].forEach((v,i)=>{ s.getCell(lastRow,i+1).value=v; s.getCell(lastRow,i+1).font=font; });
      lastRow++;
    });
  }
  s.pageSetup.printArea = `A1:${last}${lastRow}`;
}
async function exportExcel(from,to,kinds){
  const wb=new ExcelJS.Workbook();
  wb.creator="EAHS";
  const inR=d=>d>=from && d<=to;
  if(kinds.includes("hyg")){
    const hs = list("hygcheck").filter(h=>inR(h.date)).sort((a,b)=>String(a.date+albaN(a.alba)).localeCompare(String(b.date+albaN(b.alba))));
    const used = new Set();
    const sum = wb.addWorksheet("Ариун цэвэр (нэгтгэл)");
    sum.addRow(["Огноо","Алба","Ажилтны нэр","Албан тушаал",...HYG_CRIT,"Гарын үсэг","Дүгнэлт","Залруулга","Шалгасан"]);
    sum.getRow(1).font={bold:true}; sum.getRow(1).alignment={wrapText:true, vertical:"middle"};
    hs.forEach(h=> rowsOf(h).forEach(r=>{
      const fxTxt = HYG_CRIT.map((c,i)=>{ if(cellVal(r,i)!=="no") return null; const f=hyFix(r,i);
        return c+": "+(hyFixOk(f)?("Залруулсан — "+f.text+(f.date?" ("+f.date+")":"")+(f.by?" · "+f.by:"")):"Залруулаагүй"); }).filter(Boolean).join("\n");
      const o=hyOpenFixes(r); const fxSt = !o.total?"": o.open?"Залруулаагүй · "+o.open:"Залруулсан";
      sum.addRow([h.date,albaN(h.alba),r.name,r.pos,...HYG_CRIT.map((_,i)=>cellSym(cellVal(r,i))), r.sign?"Танилцсан":"", rowStatus(r)==="fail"?"Ажиллахгүй":rowStatus(r)==="ok"?"Хангасан":"Бүрэн бус", fxTxt||fxSt, h.checkedBy||""]);
    }));
    sum.columns.forEach((c,i)=> c.width = i<2?12: i<4?22: 14);
    hs.forEach(h=>addHygSheet(wb, h, used));
  }
  if(kinds.includes("sv")){
    const rs = list("svcheck").filter(r=>r && svActive(r.tpl) && r.start && r.start<=to && addDays(6, r.start)>=from).sort((a,b)=>String(a.start+a.heseg).localeCompare(String(b.start+b.heseg)));
    if(rs.length) await svExcel(rs, wb);
  }
  if(kinds.includes("ayul")){
    const hz=list("hazards").map(normHazard).filter(x=>inR(x.date)).sort(byNew);
    const s1=wb.addWorksheet("Аюул");
    s1.addRow(["Огноо","Газар","Хариуцах","Мэдээлэгч","Хянасан","Төрөл","Ангилал","Эрсдэл","Дэлгэрэнгүй","Шуурхай арга","Зураг тоо","Төлөв","Алба","Хариуцагч","Гүйцэтгэх хугацаа","Хугацаа хэтэрсэн","Залруулах арга хэмжээ","Хаасан огноо","Түүх"]);
    hz.map(normHazard).forEach(x=>s1.addRow([x.date,x.area,x.acc,x.reporter,x.reviewer||"",(x.types||[]).join("; "),(x.cls||[]).join("; "),x.risk,x.det,x.act,x.photoCount||0,x.status,
      albaN(x.alba),x.assigneeName||"",x.due||"",hzOverdue(x)?"Тийм":"",x.corr||"",x.closedAt||"",
      Object.values(x.log||{}).filter(Boolean).sort((a,b)=>(a.ts||0)-(b.ts||0)).map(l=>`${l.at} ${l.by}: ${l.text}`).join("\n")]));
    const sP=wb.addWorksheet("Аюул_зураг");
    sP.addRow(["Огноо","Газар","Мэдээлэгч","Зураг №"]);
    let r=2;
    for(const x of hz){
      const ps = await getPhotos(x.id);
      ps.forEach((p,i)=>{
        sP.getRow(r).values=[x.date,x.area,x.reporter,i+1];
        sP.getRow(r).height=80;
        try{ const imgId=wb.addImage({buffer:dataUrlToBuf(p), extension:"jpeg"}); sP.addImage(imgId,{tl:{col:4,row:r-1}, ext:{width:120,height:90}}); }catch(e){ console.warn(e); }
        r++;
      });
    }
    sP.getColumn(5).width=22;
  }
  if(kinds.includes("inf")){
    const s2=wb.addWorksheet("Халдвар");
    s2.addRow(["Огноо","SAP","Нэр","Алба","Үр дүн","Хариу"]);
    list("infect").filter(x=>inR(x.date)).sort(byNew).forEach(x=>s2.addRow([x.date,x.sap,x.name,albaN(x.alba),VERDICT[x.verdict]||VERDICT.huleegdej,arr(x.ans).map(a=>a.q+": "+a.a).join("; ")]));
  }
  if(kinds.includes("fat")){
    const s3=wb.addWorksheet("Ядаргаа");
    s3.addRow(["Огноо","SAP","Нэр","Алба","Байршил","Хүйс","24ц","48ц","Сэрүүн","Архи","Эм","Шөнийн ээлжийн өмнө амарсан","Төвлөрөл","Оноо","Түвшин"]);
    list("fatigue").filter(x=>inR(x.date)).sort(byNew).forEach(x=>s3.addRow([x.date,x.sap,x.name,albaN(x.alba),locTxt(x),x.gender,x.q5,x.q6,x.q7,x.q8,x.q10,x.q12||"",x.q11,x.score,fatLvTxt(x.level)]));
  }
  if(kinds.includes("sleep")){
    const s4=wb.addWorksheet("Нойр");
    s4.addRow(["Огноо","SAP","Нэр","Алба","Ажлын байр","Унтсан цаг","Сэрсэн цаг","Нойр (цаг)","Өглөөний цай","Юу иддэг","Ороогүй шалтгаан"]);
    list("sleep").filter(x=>inR(x.date)).sort(byNew).forEach(x=>s4.addRow([x.date,x.sap,x.name,albaN(x.alba),sleepLoc(x),x.bed||"",x.wake||"",x.hours??"",x.bf||"",x.food||"",x.reason||""]));
  }
  if(kinds.includes("water")){
    const s5=wb.addWorksheet("Ус");
    s5.addRow(["Огноо","SAP","Нэр","Алба","Эрх","Аяга",WATER_GOAL+"+ аяга"]);
    list("water").filter(x=>inR(x.date)).sort((a,b)=>byNew(a,b)||String(a.name||"").localeCompare(String(b.name||""))).forEach(x=>s5.addRow([x.date,x.sap,x.name||"",albaN(x.alba),roleName(x.role),+x.cups||0,(+x.cups||0)>=WATER_GOAL?"Тийм":"Үгүй"]));
  }
  if(kinds.includes("book")) addBookSheets(wb, inR);
  if(kinds.includes("lab")) addLabSheet(wb);
  if(kinds.includes("veh")) addVehSheet(wb, inR);
  await downloadWb(wb, `EAHS_${kinds.join("-")}_${from}_${to}.xlsx`);
}

/* Цагаан дэвтэр: одоогийн төлөв (огнооноос үл хамаарна) + хугацаан дахь сунгалтын түүх */
function addBookSheets(wb, inR){
  const FILL = {exp:"FFFDE2E2", soon:"FFFFF1D6", ok:"FFE3F4E8", none:"FFF1F3F7"};
  const head = r=>{ r.font={bold:true}; r.eachCell(c=>{ c.fill={type:"pattern", pattern:"solid", fgColor:{argb:"FFDCE5FB"}}; c.border={bottom:{style:"thin"}}; }); };
  const s = wb.addWorksheet("Цагаан дэвтэр");
  head(s.addRow(["SAP","Нэр","Алба","Албан тушаал","Утас","Дэвтэр олгосон","Дэвтэр дуусах","Дэвтэр төлөв","Дэвтэр үлдсэн хоног"]));
  hbPeople().sort((a,b)=>albaN(a.alba).localeCompare(albaN(b.alba)) || a.name.localeCompare(b.name)).forEach(w=>{
    const v = kind=>{ const H=HB[kind], d=w[H.exp]||"", st=hState(d); return [w[H.iss]||"", d, H_ST[st][0], d?daysBetween(today(), d):""]; };
    const r = s.addRow([w.sap, w.name, albaN(w.alba), w.job||"", w.phone||"", ...v("book")]);
    [[8,"book"]].forEach(([col,kind])=>{ r.getCell(col).fill={type:"pattern", pattern:"solid", fgColor:{argb:FILL[hState(w[HB[kind].exp])]}}; });
  });
  s.columns.forEach((c,i)=>{ c.width = [12,24,10,20,14,14,14,15,12][i]||14; });
  s.views = [{state:"frozen", ySplit:1}];
  const h = wb.addWorksheet("Сунгалтын түүх");
  head(h.addRow(["Бүртгэсэн огноо","SAP","Нэр","Алба","Баримт","Олгосон","Шинэ дуусах","Өмнөх дуусах","Тэмдэглэл","Зураг","Бүртгэсэн"]));
  list("renew").filter(x=>inR(x.date||"") && x.kind!=="exam").sort((a,b)=>(b.ts||0)-(a.ts||0)).forEach(x=>h.addRow([x.at||x.date, x.sap, x.name||"", albaN(x.alba), HB[x.kind]?.l||x.kind, x.iss||"", x.exp, x.prevExp||"", x.note||"", x.photo?"Тийм":"", x.by||""]));
  h.columns.forEach((c,i)=>{ c.width = [17,12,24,10,18,13,13,13,36,8,20][i]||14; });
  h.views = [{state:"frozen", ySplit:1}];
}
function addLabSheet(wb){
  const FILL = {exp:"FFFDE2E2", soon:"FFFFF1D6", ok:"FFE3F4E8", none:"FFF1F3F7"};
  const head = r=>{ r.font={bold:true}; r.eachCell(c=>{ c.fill={type:"pattern", pattern:"solid", fgColor:{argb:"FFDCE5FB"}}; c.border={bottom:{style:"thin"}}; }); };
  const s = wb.addWorksheet("Шинжилгээний бичиг");
  head(s.addRow(["Бүтээгдэхүүн","Бичгийн №","Шинжилгээ хийсэн","Нягтлангаас ирсэн","Дуусах","Төлөв","Үлдсэн хоног","Тэмдэглэл","Файл","Файл хэмжээ","Бүртгэсэн","Бүртгэсэн огноо"]));
  labList().sort((a,b)=>String(a.exp||"9999").localeCompare(String(b.exp||"9999")) || String(a.name||"").localeCompare(String(b.name||""))).forEach(c=>{
    const st=hState(c.exp);
    const r=s.addRow([c.name||"", c.certNo||"", c.analyzed||"", c.received||"", c.exp||"", H_ST[st][0], c.exp?daysBetween(today(), c.exp):"", c.note||"", c.fileName||"", c.fileSize||"", c.by||"", c.at||c.date||""]);
    r.getCell(6).fill={type:"pattern", pattern:"solid", fgColor:{argb:FILL[st]}};
  });
  s.columns.forEach((c,i)=>{ c.width=[28,16,14,16,12,14,12,36,22,12,18,18][i]||14; });
  s.views=[{state:"frozen", ySplit:1}];
}

/* ======================= АЛДАА МЭДЭЭЛЭХ (v13) ======================= */
/* Дэлгэц бүрт: толгойд (appbar/самбарын лого) жижиг товч, толгойгүй дэлгэцэд (нүүр, аюулын маягт) зүүн доод буланд хөвөгч товч.
   Илгээх: POST /api/bug (Vercel function) → webhook. Нууц үг/PIN/токен/Firebase өгөгдөл ХЭЗЭЭ Ч хавсаргахгүй. */
const BUG_DESC_MAX = 2000, BUG_IMG_MAX = 200*1024, BUG_IMG_PX = 1400, BUG_GAP_MS = 60*1000;
let BUG_DRAFT = {text:"", img:null};   // илгээхээс өмнө хаасан ч алдагдахгүй (хуудас дахин зурахад)
const bugBtnHtml = cls => `<button type="button" class="${cls}" data-bug aria-label="Алдаа мэдээлэх" title="Алдаа мэдээлэх">${ic("bug")}</button>`;
function placeBugBtn(){
  // самбар: компьютер дээр доод хэрэглэгчийн мөрөнд (.suser), утсан дээр дээд толгойд (.sbrand) — CSS аль нэгийг нь харуулна
  const slots = $("#app .fhead") ? [[$("#app .fhead"), "hbug"]]
    : $("#app .sbrand") ? [[$("#app .sbrand"), "hbug dark sb"], [$("#app .suser"), "hbug dark su"]]
    : $("#app .printbar") ? [[$("#app .printbar"), "hbug pb"]] : [];
  let fab = document.getElementById("bugfab");
  if(slots.length){
    slots.forEach(([slot, cls])=>{
      if(!slot) return;
      if(!slot.querySelector("[data-bug]")) slot.insertAdjacentHTML("beforeend", bugBtnHtml(cls));
      slot.querySelector("[data-bug]").onclick = e=>{ e.stopPropagation(); openBugReport(); };
    });
    if(fab) fab.hidden = true;
    return;
  }
  if(!fab){
    document.body.insertAdjacentHTML("beforeend", bugBtnHtml("bugfab noprint").replace("<button ", '<button id="bugfab" '));
    fab = document.getElementById("bugfab");
    fab.onclick = e=>{ e.stopPropagation(); openBugReport(); };
  }
  fab.hidden = false;
}
function bugContext(){
  const s = session || null;
  const role = s && ["worker","supervisor","hygiene","manager"].includes(s.role) ? s.role : "none";
  const sap = s && authSapOk(s.sap) ? String(s.sap) : (s && s.sap ? keyOf(s.sap).slice(0,40) : null);
  return {
    view: viewName(), nav: ($("#app .navb.on")||{}).dataset?.nav || "", modals: $$(".modal-bg").map(m=>m.id).filter(id=>id && id!=="bugmodal"),
    path: location.pathname, role, sap: sap || null, appVersion: APP_VER, userAgent: navigator.userAgent,
    screen: {w: screen.width, h: screen.height, vw: window.innerWidth, vh: window.innerHeight, dpr: window.devicePixelRatio||1},
    ts: new Date().toISOString(), localTime: new Date().toLocaleString("mn-MN"), tzOffset: -new Date().getTimezoneOffset(),
    lang: navigator.language||"", online: navigator.onLine!==false, cloud: typeof CLOUD_AUTH!=="undefined" ? !!CLOUD_AUTH : false,
    errors: BUG_ERRS.slice(-10),
  };
}
async function prepBugImg(file){
  if(!/^image\//.test(file.type||"")) throw new Error("Зөвхөн зураг (JPG, PNG…) хавсаргана уу.");
  if(file.size > 25*1024*1024) throw new Error(`Зураг хэт том байна (${fmtSize(file.size)}).`);
  let img; try{ img = await loadImg(file); }catch(e){ throw new Error("Зургийг уншиж чадсангүй. Өөр зураг сонгоно уу."); }
  let max = BUG_IMG_PX, q = 0.72, r = imgToJpeg(img, max, q);
  for(let i=0; i<14 && dataBytes(r.data) > BUG_IMG_MAX; i++){ if(q > 0.5) q = +(q-0.1).toFixed(2); else max = Math.round(max*0.8); r = imgToJpeg(img, max, q); }
  if(dataBytes(r.data) > BUG_IMG_MAX) throw new Error("Зургийг хангалттай шахаж чадсангүй — өөр зураг оруулна уу.");
  return {data:r.data, size:dataBytes(r.data), w:r.w, h:r.h};
}
function bugWaitLeft(){ const t = +lsGet(LS+"bugts", 0) || 0; return Math.max(0, BUG_GAP_MS - (Date.now() - t)); }
function openBugReport(){
  if(document.getElementById("bugmodal")) return;
  const opener = document.activeElement;
  const ctx = bugContext();
  const m = document.createElement("div");
  m.id = "bugmodal"; m.className = "modal-bg bugbg";
  const ctxRows = [["Дэлгэц", ctx.view + (ctx.nav ? " · "+ctx.nav : "")], ["Үүрэг", ctx.role==="none" ? "Нэвтрээгүй" : roleName(ctx.role)], ...(ctx.sap ? [["SAP", ctx.sap]] : []),
    ["Хувилбар", ctx.appVersion], ["Төхөөрөмж", `${ctx.screen.vw}×${ctx.screen.vh} · ${ctx.userAgent}`], ["Цаг", ctx.localTime], ["Сүүлийн алдаа", ctx.errors.length ? `${ctx.errors.length} ширхэг` : "Алга"]];
  m.innerHTML = `<div class="modal bugm" role="dialog" aria-modal="true" aria-labelledby="bugt">
    <div class="mhead"><span class="mic">${ic("bug")}</span><div><small>ЭАХС · тусламж</small><h3 id="bugt">Алдаа мэдээлэх</h3></div></div>
    <form id="bugf" class="bugform" novalidate>
      <label class="f" for="bugtx">Юу болсон бэ? <span class="req" aria-hidden="true">*</span></label>
      <textarea id="bugtx" maxlength="${BUG_DESC_MAX}" rows="5" required placeholder="Жишээ: «Хадгалах» дарахад юу ч болохгүй байна. Ямар дэлгэц дээр, юу хийж байхад гарсныг бичнэ үү."></textarea>
      <div class="bugmeta"><span class="muted sm">Нууц үг, PIN бүү бичээрэй.</span><span class="muted sm" id="bugcnt">0 / ${BUG_DESC_MAX}</span></div>
      <div class="bugimg" id="bugimg"></div>
      <details class="bugctx"><summary>Хамт илгээх техникийн мэдээлэл</summary>
        <dl>${ctxRows.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
        ${ctx.errors.length ? `<ul class="bugerrs">${ctx.errors.map(e=>`<li><code>${esc(e.message)}</code>${e.source?` <span class="muted sm">${esc(String(e.source).split("/").pop())}${e.line?":"+esc(e.line):""}</span>`:""}</li>`).join("")}</ul>` : ""}
        <p class="muted sm">Нэр, нууц үг, PIN болон бүртгэлийн өгөгдөл илгээгдэхгүй.</p>
      </details>
      <div id="bugmsg" class="bugmsg" role="status" aria-live="polite"></div>
      <div class="mfoot"><button class="btn ghost" type="button" id="bugcancel">Болих</button><button class="btn" type="submit" id="bugsend">${ic("send","sm")} Илгээх</button></div>
    </form>
  </div>`;
  document.body.appendChild(m); document.body.classList.add("modal-open");
  const tx = m.querySelector("#bugtx"), cnt = m.querySelector("#bugcnt"), msg = m.querySelector("#bugmsg"), sendB = m.querySelector("#bugsend");
  const say = (t, kind)=>{ msg.textContent = t; msg.className = "bugmsg" + (kind ? " "+kind : ""); };
  tx.value = BUG_DRAFT.text || "";
  const upd = ()=>{ BUG_DRAFT.text = tx.value; cnt.textContent = `${tx.value.length} / ${BUG_DESC_MAX}`; };
  tx.oninput = ()=>{ upd(); if(msg.classList.contains("err") && tx.value.trim()) say(""); }; upd();
  const drawImg = ()=>{
    const box = m.querySelector("#bugimg"), im = BUG_DRAFT.img;
    box.innerHTML = im
      ? `<figure class="advfig bugfig"><span class="advth"><img src="${esc(im.data)}" alt="Хавсаргасан зураг"/></span><figcaption>${esc(fmtSize(im.size))}</figcaption><button type="button" class="advrm" id="bugrm" aria-label="Зураг хасах">${ic("trash","sm")}</button></figure>`
      : `<label class="btn ghost sm" for="bugfile">${ic("camera","sm")} Дэлгэцийн зураг хавсаргах</label><input id="bugfile" class="vh" type="file" accept="image/*"/><span class="muted sm">Сонголттой · 1 зураг</span>`;
    const f = box.querySelector("#bugfile");
    if(f) f.onchange = async ()=>{
      const file = f.files && f.files[0]; if(!file) return;
      say("Зургийг шахаж байна…");
      try{ BUG_DRAFT.img = await prepBugImg(file); say(""); }
      catch(ex){ say(ex.message || "Зургийг уншиж чадсангүй.", "err"); }
      if(document.getElementById("bugmodal")===m) drawImg();
    };
    const rm = box.querySelector("#bugrm"); if(rm) rm.onclick = ()=>{ BUG_DRAFT.img = null; drawImg(); };
  };
  drawImg();
  const close = ()=>{ closeModal("bugmodal"); if(opener && opener.focus && document.contains(opener)) try{ opener.focus(); }catch(_){} };
  m.querySelector("#bugcancel").onclick = close;
  m.addEventListener("click", e=>{ if(e.target===m) close(); });
  m.addEventListener("keydown", e=>{ if(e.key==="Escape"){ e.stopPropagation(); close(); } });
  m.querySelector("#bugf").onsubmit = async e=>{
    e.preventDefault();
    const text = tx.value.trim();
    if(!text){ say("«Юу болсон бэ?» хэсгийг бөглөнө үү.", "err"); tx.focus(); return; }
    if(text.length > BUG_DESC_MAX){ say(`Тайлбар ${BUG_DESC_MAX} тэмдэгтээс хэтэрсэн байна.`, "err"); return; }
    const left = bugWaitLeft();
    if(left > 0){ say(`Саяхан илгээсэн байна. ${Math.ceil(left/1000)} секундын дараа дахин илгээнэ үү.`, "err"); return; }
    const payload = {description: text, context: bugContext(), ...(BUG_DRAFT.img ? {screenshot: BUG_DRAFT.img.data} : {})};
    sendB.disabled = true; say("Илгээж байна…");
    let res = null, data = null;
    const ac = typeof AbortController!=="undefined" ? new AbortController() : null; const tm = setTimeout(()=>ac && ac.abort(), 20000);
    try{
      res = await fetch("/api/bug", {method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify(payload), signal: ac ? ac.signal : undefined, credentials:"same-origin"});
      try{ data = await res.json(); }catch(_){ data = null; }
    }catch(ex){ res = null; }
    finally{ clearTimeout(tm); }
    if(!document.getElementById("bugmodal")) return;
    sendB.disabled = false;
    if(res && res.ok && data && data.ok){
      lsSet(LS+"bugts", Date.now());
      BUG_DRAFT = {text:"", img:null};
      m.querySelector(".bugm").innerHTML = `<div class="mhead"><span class="mic ok">${ic("check")}</span><div><small>ЭАХС · тусламж</small><h3 id="bugt">Баярлалаа!</h3></div></div>
        <div class="bugdone" role="status"><p>Алдааны мэдээлэл илгээгдлээ. Бид шалгаад засах болно.</p></div>
        <div class="mfoot"><button class="btn" type="button" id="bugclose">Хаах</button></div>`;
      const cb = m.querySelector("#bugclose"); cb.onclick = close; cb.focus();
      return;
    }
    const code = data && data.error ? String(data.error).slice(0,40) : res ? "HTTP "+res.status : "";
    if(!res) say(navigator.onLine===false ? "Интернэт холболтгүй байна. Холбогдсоны дараа дахин илгээнэ үү." : "Түр илгээж чадсангүй. Түр хүлээгээд дахин оролдоно уу.", "err");
    else if(res.status===413) say("Хавсралт хэт том байна. Зургаа хасаад дахин илгээнэ үү.", "err");
    else if(res.status===400) say("Мэдээлэл буруу байна — тайлбараа шалгаад дахин илгээнэ үү. ("+code+")", "err");
    else say("Түр илгээж чадсангүй. Түр хүлээгээд дахин оролдоно уу." + (code ? " ("+code+")" : ""), "err");
  };
  setTimeout(()=>tx.focus(), 30);
}

/* ======================= УС УУХ (v21) — бүх эрх =======================
   water/{sap}_{YYYY-MM-DD} = {id,sap,name,alba,role,date,cups,ts}
   Сануулга: сайт нээлттэй үед 07:00–22:00 цагт ~75 мин тутам (10 аяга хүртэл); хөтчийн мэдэгдэл (зөвшөөрсөн бол).
   Аюулгүй ажиллагаа, эрүүл ахуйч: «Ус» — 7 хоногийн тайлан, Даваа гараг бүр 7 хоногийн хураангуй. */
const WATER_GOAL = 10, WATER_MAX = 50, WATER_START = 7, WATER_END = 22;
const WATER_GAP = 75*60000, WATER_LOGIN_GAP = 15*60000;
const WDAYS = ["Да","Мя","Лх","Пү","Ба","Бя","Ня"];
const waterId = (sap, d) => keyOf(sap)+"_"+(d||today());
function waterCups(sap, d){ const r = (DB.water||{})[waterId(sap,d)]; return r && typeof r.cups==="number" ? r.cups : 0; }
const GLASS_SVG = full => `<svg viewBox="0 0 24 24" class="wgl ${full?"full":""}" aria-hidden="true"><path d="M5 3h14l-1.6 17.2a2 2 0 0 1-2 1.8H8.6a2 2 0 0 1-2-1.8z" class="wgo"/><path d="M6.3 9h11.4l-1.1 11.1a1 1 0 0 1-1 .9H8.4a1 1 0 0 1-1-.9z" class="wgw"/></svg>`;
function waterBehind(c){
  const n = new Date(), h = n.getHours()+n.getMinutes()/60;
  if(h < WATER_START) return false;
  const exp = Math.min(WATER_GOAL, Math.floor((h-WATER_START)/(WATER_END-WATER_START)*WATER_GOAL));
  return c < exp;
}
function waterAdd(delta){
  const u = me(); if(!u) return;
  const id = waterId(u.sap), cur = waterCups(u.sap);
  const cups = Math.max(0, Math.min(WATER_MAX, cur+delta));
  if(cups===cur) return;
  write({["water/"+id]: {id, sap:u.sap, name:String(u.name||"").slice(0,100), alba:albaN(u.alba), role:u.role||"", date:today(), cups, ts:Date.now()}});
  if(delta>0) toast(cups===WATER_GOAL ? "Баяр хүргэе! Өнөөдрийн 10 аягаа уучихлаа" : `Ус +1 аяга · ${cups}/${WATER_GOAL}`);
  const rem = document.getElementById("wrem");
  if(rem){ if(cups>=WATER_GOAL) closeModal("wrem"); else { const b = rem.querySelector("#wremcnt"); if(b) b.textContent = cups; } }
}
function waterPermBtn(){
  if(!("Notification" in window) || Notification.permission!=="default") return "";
  return `<button type="button" class="btn ghost sm" data-wperm>${ic("bell","sm")} Сануулгыг утсан дээр асаах</button>`;
}
function waterCard(u){
  if(!u) return "";
  const c = waterCups(u.sap), done = c>=WATER_GOAL, pct = Math.min(100, Math.round(c/WATER_GOAL*100));
  const hyg = u.role==="hygiene";
  return `<div class="card water ${done?"done":""}" id="watercard">
    <div class="ctitle">${ic("drop")}<h3>Усаа уугаарай</h3><span class="muted">${today()}</span></div>
    <div class="wrow"><div class="wbig"><b id="wcnt">${c}</b><span>/${WATER_GOAL} аяга</span>${done?`<span class="wok" aria-label="Зорилго биелсэн">${ic("check","sm")}</span>`:""}</div>
      <div class="wbtns"><button type="button" class="btn ghost sm wminus" data-water="-1" aria-label="1 аяга хасах" ${c?"":"disabled"}>−1</button><button type="button" class="btn wplus" data-water="1">+1 аяга</button></div></div>
    <div class="wbar" role="progressbar" aria-valuemin="0" aria-valuemax="${WATER_GOAL}" aria-valuenow="${c}"><i style="width:${pct}%"></i></div>
    <div class="wglass">${Array.from({length:WATER_GOAL},(_,i)=>GLASS_SVG(i<c)).join("")}</div>
    <p class="muted wsub">${done?"Өнөөдрийн зорилго биелсэн. Сайн байна!":`Өдөрт дор хаяж ${WATER_GOAL} аяга ус ууна · дутуу: ${WATER_GOAL-c} аяга`}</p>
    ${pushBox()}<div class="row-gap">${hyg?`<button type="button" class="btn ghost sm" data-nav="ус" data-wrep>${ic("chart","sm")} 7 хоногийн тайлан</button>`:""}</div>
  </div>`;
}
async function waterBrowserNotif(title, body, nid){
  if(!("Notification" in window) || Notification.permission!=="granted") return;
  const opts = {body, icon:"/icon-192.png", badge:"/icon-192.png", tag:"eahs-"+nid, renotify:true, data:{url:"/?n="+nid}};
  try{ const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if(reg && reg.showNotification){ await reg.showNotification(title, opts); return; } }catch(e){ console.warn("sw notif", e && e.message); }
  try{ const n = new Notification(title, opts); n.onclick = ()=>{ window.focus(); n.close(); }; }catch(e){ console.warn("notif", e && e.message); }
}
function showWaterReminder(u, c){
  closeModal("wrem");
  const m = document.createElement("div");
  m.id = "wrem"; m.className = "wrem"; m.setAttribute("role","alertdialog"); m.setAttribute("aria-labelledby","wremt");
  m.innerHTML = `<span class="wremi">${ic("drop")}</span><div class="wremb"><b id="wremt">Усаа уугаарай!</b><span>Өнөөдөр <b id="wremcnt">${c}</b>/${WATER_GOAL} аяга</span></div>
    <button type="button" class="btn sm wplus" data-water="1">+1 аяга</button><button type="button" class="wremx" aria-label="Хаах">×</button>`;
  document.body.appendChild(m);
  m.querySelector(".wremx").onclick = ()=>closeModal("wrem");
  clearTimeout(window._wremT); window._wremT = setTimeout(()=>closeModal("wrem"), 60000);
}
let _wLoginShown = false;
function waterTick(){
  const u = me(); if(!u || !session) return;
  if(_fb && CLOUD_AUTH && !SYNCED.has("water")) return;          // өгөгдөл ачаалагдаагүй — буруу сануулахгүй
  const n = new Date(), h = n.getHours();
  if(u.role==="hygiene") waterWeeklyPopup(u);
  if(h < WATER_START || h >= WATER_END) return;
  const c = waterCups(u.sap); if(c >= WATER_GOAL) return;
  const k = LS+"wlast_"+keyOf(u.sap), last = +lsGet(k, 0) || 0, since = Date.now()-last;
  const due = since >= WATER_GAP || (!_wLoginShown && waterBehind(c) && since >= WATER_LOGIN_GAP);
  _wLoginShown = true;
  if(!due) return;
  if(document.querySelector(".modal-bg")) return;                  // өөр цонх нээлттэй бол дараа
  lsSet(k, Date.now());
  showWaterReminder(u, c);
  if(document.hidden || !document.hasFocus()) waterBrowserNotif("Усаа уугаарай!", `Өнөөдөр ${c}/${WATER_GOAL} аяга. Өдөрт дор хаяж ${WATER_GOAL} аяга ус ууна уу.`, "water");
}
/* 7 хоног (Даваа–Ням) */
function mondayOf(d){ const dt = new Date(d+"T00:00:00"); return addDays(-((dt.getDay()+6)%7), d); }
function waterWeek(mon, alba){
  const days = Array.from({length:7},(_,i)=>addDays(i, mon)), sun = days[6];
  const elapsed = Math.max(1, Math.min(7, daysBetween(mon, today())+1));
  const recs = list("water").filter(x=>x.date>=mon && x.date<=sun);
  const ppl = new Map();
  users().filter(w=>w.role==="worker").forEach(w=>ppl.set(keyOf(w.sap), {sap:w.sap, name:w.name, alba:albaN(w.alba), role:w.role}));
  recs.forEach(x=>{ const k = keyOf(x.sap); if(!ppl.has(k)){ const w = (DB.users||{})[k]; ppl.set(k, {sap:x.sap, name:(w&&w.name)||x.name||x.sap, alba:albaN((w&&w.alba)||x.alba), role:(w&&w.role)||x.role}); } });
  const byKey = {}; recs.forEach(x=>{ byKey[keyOf(x.sap)+"_"+x.date] = +x.cups||0; });
  const rows = [...ppl.entries()].filter(([,p])=>!alba || p.alba===alba).map(([k,p])=>{
    const cups = days.map(d=>byKey[k+"_"+d]);
    const sum = cups.reduce((s,v)=>s+(v||0),0), logged = cups.some(v=>v!=null);
    return {...p, cups, sum, logged, avg: Math.round(sum/elapsed*10)/10, hit: cups.filter(v=>(v||0)>=WATER_GOAL).length};
  }).sort((a,b)=>(b.logged-a.logged) || String(a.name).localeCompare(String(b.name)));
  const act = rows.filter(r=>r.logged);
  const avg = act.length ? Math.round(act.reduce((s,r)=>s+r.avg,0)/act.length*10)/10 : 0;
  return {mon, sun, days, elapsed, rows, act:act.length, avg, met: act.filter(r=>r.avg>=WATER_GOAL).length};
}
function waterWeeklyPopup(u){
  const mon = mondayOf(today()), k = LS+"wweek_"+keyOf(u.sap);
  if(lsGet(k, null)===mon) return;
  if(document.querySelector(".modal-bg")) return;
  const last = addDays(-7, mon), w = waterWeek(last, "");
  lsSet(k, mon);
  closeModal("wweek");
  const m = document.createElement("div");
  m.id = "wweek"; m.className = "modal-bg";
  m.innerHTML = `<div class="modal wweekm" role="dialog" aria-modal="true" aria-labelledby="wwt">
    <div class="mhead"><span class="mic">${ic("drop")}</span><div><small>${esc(w.mon)} – ${esc(w.sun)}</small><h3 id="wwt">7 хоногийн усны тайлан</h3></div></div>
    <div class="wsum">
      <div><b>${w.act}</b><span>хүн бүртгэсэн</span></div>
      <div><b>${w.avg}</b><span>дундаж аяга / өдөр</span></div>
      <div class="${w.act&&w.met<w.act?"bad":"good"}"><b>${w.met}</b><span>${WATER_GOAL}+ аяга биелүүлсэн</span></div>
    </div>
    ${w.act&&w.act>w.met?`<p class="muted">${w.act-w.met} хүн өдөрт дунджаар ${WATER_GOAL} аягад хүрээгүй.</p>`:""}
    <div class="mfoot"><button class="btn ghost" type="button" id="wwclose">Хаах</button><button class="btn" type="button" id="wwopen">${ic("chart","sm")} Тайлан харах</button></div>
  </div>`;
  document.body.appendChild(m); document.body.classList.add("modal-open");
  m.querySelector("#wwclose").onclick = ()=>closeModal("wweek");
  m.onkeydown = e=>{ if(e.key==="Escape") closeModal("wweek"); };
  m.querySelector("#wwopen").onclick = ()=>{ closeModal("wweek"); WF.mon = last; waterReportPage(); window.scrollTo(0,0); };
  if(document.hidden || !document.hasFocus()) waterBrowserNotif("7 хоногийн усны тайлан", `${w.mon}–${w.sun}: ${w.act} хүн, дундаж ${w.avg} аяга, ${w.met} хүн ${WATER_GOAL}+`, "waterweek");
}
let WF = {mon:null, alba:""};
function waterReportPage(){
  if(!requireRole("hygiene","manager")) return;
  view(waterReportPage, true);
  if(!WF.mon) WF.mon = mondayOf(today());
  const w = waterWeek(WF.mon, WF.alba), cur = WF.mon===mondayOf(today());
  const cell = (v,d)=> d>today() ? `<td class="wc fut">·</td>` : v==null ? `<td class="wc none">—</td>` : `<td class="wc ${v>=WATER_GOAL?"ok":"lo"}">${v}</td>`;
  const app = mount(shell("ус", `${phead("Ус уух — 7 хоногийн тайлан", `Зорилго: өдөрт дор хаяж ${WATER_GOAL} аяга · ${esc(w.mon)} – ${esc(w.sun)}${cur?" (энэ 7 хоног)":""}`)}
    <div class="card filters noprint"><div class="frow">
      <button class="btn ghost sm" id="wprev" aria-label="Өмнөх 7 хоног">‹ Өмнөх</button>
      <input type="date" id="wmon" value="${esc(w.mon)}" aria-label="7 хоног сонгох"/>
      <button class="btn ghost sm" id="wnext" ${cur?"disabled":""} aria-label="Дараах 7 хоног">Дараах ›</button>
      <select id="walba" aria-label="Алба"><option value="">Бүх алба</option>${ALBA.map(a=>`<option ${WF.alba===a?"selected":""}>${esc(a)}</option>`).join("")}</select>
      <button class="btn sm" id="wxl">${ic("download","sm")} Excel</button></div></div>
    <div class="kpis wkpis">
      <div class="kpi k-blu"><i>${ic("users")}</i><div>Бүртгэсэн хүн<b>${w.act}</b><span class="muted">нийт ${w.rows.length}</span></div></div>
      <div class="kpi k-grn"><i>${ic("drop")}</i><div>Дундаж аяга / өдөр<b>${w.avg}</b><span class="muted">${w.elapsed} өдрөөр</span></div></div>
      <div class="kpi ${w.act&&w.met<w.act?"k-red":"k-grn"}"><i>${ic("check")}</i><div>${WATER_GOAL}+ биелүүлсэн<b>${w.met}</b><span class="muted">бүртгэсэн ${w.act}-аас</span></div></div>
    </div>
    <div class="card wtw">
    ${tbl(["Ажилтан", ...w.days.map((d,i)=>WDAYS[i]+" "+d.slice(8)), "Дундаж", `${WATER_GOAL}+ өдөр`],
      w.rows.map(r=>`<tr class="${r.logged && r.avg<WATER_GOAL?"wlow":""} ${r.logged?"":"wnone"}"><td><b>${esc(r.name||"")}</b><br><small class="muted">${esc(r.sap)} · ${esc(r.alba)}</small></td>${r.cups.map((v,i)=>cell(v,w.days[i])).join("")}<td class="wc avg ${r.logged?(r.avg>=WATER_GOAL?"ok":"lo"):""}"><b>${r.logged?r.avg:"—"}</b></td><td class="wc">${r.hit}/${w.elapsed}</td></tr>`),
      "Энэ 7 хоногт бүртгэл алга")}
    <p class="muted">Улаан мөр — өдөрт дунджаар ${WATER_GOAL} аягад хүрээгүй. «—» — тухайн өдөр бүртгээгүй.</p></div>`));
  bindNav(app);
  const go = d=>{ WF.mon = mondayOf(d); waterReportPage(); };
  $("#wprev").onclick = ()=>go(addDays(-7, WF.mon));
  $("#wnext").onclick = ()=>{ if(!cur) go(addDays(7, WF.mon)); };
  $("#wmon").onchange = e=>{ if(e.target.value) go(e.target.value); };
  $("#walba").onchange = e=>{ WF.alba = e.target.value; waterReportPage(); };
  $("#wxl").onclick = async ()=>{
    if(typeof ExcelJS==="undefined"){ toast("Excel сан ачаалагдаагүй байна"); return; }
    const wb = new ExcelJS.Workbook(); wb.creator = "EAHS"; addWaterSheet(wb, w);
    await downloadWb(wb, `EAHS_us_${w.mon}_${w.sun}${WF.alba?"_"+WF.alba:""}.xlsx`);
  };
}
function addWaterSheet(wb, w){
  const s = wb.addWorksheet("Ус "+w.mon);
  const hr = s.addRow(["SAP","Нэр","Алба", ...w.days.map((d,i)=>WDAYS[i]+" "+d), "Нийт","Дундаж", WATER_GOAL+"+ өдөр"]);
  hr.font = {bold:true};
  w.rows.forEach(r=>{
    const row = s.addRow([r.sap, r.name, r.alba, ...r.cups.map(v=>v==null?"":v), r.sum, r.logged?r.avg:"", r.hit]);
    if(r.logged && r.avg<WATER_GOAL) row.eachCell(c=>{ c.fill = {type:"pattern", pattern:"solid", fgColor:{argb:"FFFDE2E2"}}; });
  });
  s.addRow([]); s.addRow(["Бүртгэсэн", w.act, "", "Дундаж аяга/өдөр", w.avg, "", WATER_GOAL+"+ биелүүлсэн", w.met]);
  s.columns.forEach((c,i)=>{ c.width = i===1 ? 24 : i<3 ? 12 : 10; });
}
document.addEventListener("click", async e=>{
  const b = e.target.closest("[data-water]");
  if(b){ e.preventDefault(); waterAdd(+b.dataset.water); return; }
  if(e.target.closest("[data-wperm]")){
    try{ const p = await Notification.requestPermission(); if(p==="granted"){ toast("Сануулга асаалаа"); waterBrowserNotif("Усаа уугаарай!", `Өдөрт дор хаяж ${WATER_GOAL} аяга ус ууна уу.`, "water"); } else toast("Сануулга зөвхөн сайт дотор харагдана"); }
    catch(err){ console.warn("perm", err); }
    scheduleRender(); const vf = VIEW.fn; if(vf && !VIEW.live) vf();
  }
});
setInterval(waterTick, 60000);

/* ======================= WEB PUSH (v22) — сайт хаалттай үед ч утсан дээр =======================
   push/{sap}/{hash} = {endpoint, keys:{p256dh,auth}, role, sap, ua, ts}   (hash = SHA-256(endpoint)-ийн эхний 32 тэмдэгт)
   Сервер: /api/push-water (GitHub Actions цаг тутам) — 10 аягад хүрээгүй хүмүүст «Усаа уугаарай 💧», Даваа гарагт эрүүл ахуйчид 7 хоногийн тайлан.
   iPhone: iOS 16.4+ дээр зөвхөн «Нүүр дэлгэцэнд нэмэх»-ээр суулгасан апп-аас push ажиллана. */
const VAPID_PUBLIC = "BNroAraZuHJ8d-dWf4cDyMDGWN1_j6qGvXfSH-iG8_8xNamXa2VE90VttLpMRpFfupZts4w58m0ZlhCoysnovAQ";
const PUSH = {state:"init", hash:null, sap:null, busy:false};   // state: init|unsupported|ios|denied|off|on|nocloud
const isIOS = ()=>/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1);
const isStandalone = ()=>!!((window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone);
const pushSupported = ()=>("serviceWorker" in navigator) && ("PushManager" in window) && ("Notification" in window) && !EMU_NO_SW;
function b64uToU8(b){ const p = "=".repeat((4-b.length%4)%4), r = atob((b+p).replace(/-/g,"+").replace(/_/g,"/")); return Uint8Array.from(r, c=>c.charCodeAt(0)); }
async function subHash(ep){ const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ep)); return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("").slice(0,32); }
async function swReg(){ if(!navigator.serviceWorker) return null; try{ return await navigator.serviceWorker.register("/sw.js"); }catch(e){ console.warn("sw", e && e.message); return null; } }
function pushSet(st){ if(PUSH.state!==st){ PUSH.state = st; scheduleRender(); const vf = VIEW.fn; if(vf && !VIEW.live) vf(); } }
/* ask=true — товч дарсан (зөвшөөрөл асууна). ask=false — нэвтэрсний дараа чимээгүй шалгаж, зөвшөөрсөн бол захиалгыг шинэчилнэ */
async function pushSync(ask){
  const u = me(); if(!u || !session) return;
  if(!pushSupported()){ pushSet(isIOS() && !isStandalone() ? "ios" : "unsupported"); return; }
  if(Notification.permission==="denied"){ pushSet("denied"); return; }
  if(Notification.permission!=="granted" && !ask){ pushSet("off"); return; }
  if(PUSH.busy) return; PUSH.busy = true;
  try{
    if(ask && Notification.permission!=="granted"){
      const p = await Notification.requestPermission();
      if(p!=="granted"){ pushSet(p==="denied"?"denied":"off"); toast("Мэдэгдэл зөвшөөрөгдсөнгүй"); return; }
    }
    const reg = await swReg(); if(!reg){ pushSet("unsupported"); return; }
    await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if(sub){ const k = sub.options && sub.options.applicationServerKey;
      if(k){ const a = new Uint8Array(k), b = b64uToU8(VAPID_PUBLIC); if(a.length!==b.length || a.some((x,i)=>x!==b[i])){ try{ await sub.unsubscribe(); }catch(_){} sub = null; } } }
    if(!sub) sub = await reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:b64uToU8(VAPID_PUBLIC)});
    const j = sub.toJSON(), hash = await subHash(j.endpoint), sap = keyOf(u.sap);
    if(!(_fb && CLOUD_AUTH && _auth && _auth.currentUser && !_auth.currentUser.isAnonymous)){ pushSet("nocloud"); return; }
    const mark = LS+"push_"+sap;
    if(ask || lsGet(mark, null)!==hash){
      await _fb.ref(ROOT+"/push/"+sap+"/"+hash).set({endpoint:j.endpoint, keys:{p256dh:j.keys.p256dh, auth:j.keys.auth}, role:u.role||"", sap:u.sap, ua:String(navigator.userAgent).slice(0,300), ts:Date.now()});
      lsSet(mark, hash);
    }
    PUSH.hash = hash; PUSH.sap = sap;
    pushSet("on");
    if(ask){ toast("Утсан дээрх мэдэгдэл асаалаа"); waterBrowserNotif("Мэдэгдэл асаалттай 💧", "Сайт хаалттай байсан ч ус уух сануулга энэ төхөөрөмж дээр ирнэ.", "water"); }
  }catch(e){ console.warn("push", e && (e.code||e.message)); pushSet("off"); if(ask) toast("Мэдэгдэл асааж чадсангүй. Дахин оролдоно уу"); }
  finally{ PUSH.busy = false; }
}
/* v25: шинэ мэдэгдэл (аюул, «Ажиллахгүй», ...) бичигдсэний дараа серверт мэдэгдэнэ → хянагч/эрүүл ахуйчийн утсанд push (апп хаалттай ч) */
let _pingT = 0;
async function pushPing(){
  try{
    if(!_auth || !_auth.currentUser || EMU_NO_SW || !/^https:/.test(location.protocol)) return;
    if(Date.now()-_pingT < 3000) return; _pingT = Date.now();
    const tok = await _auth.currentUser.getIdToken();
    await fetch("/api/push-water?notif=1", {method:"POST", headers:{Authorization:"Bearer "+tok}, keepalive:true});
  }catch(e){ console.warn("push ping", e && e.message); }
}
async function pushForget(){
  try{
    if(PUSH.hash && PUSH.sap && _fb){ const h = PUSH.hash, s = PUSH.sap; PUSH.hash = PUSH.sap = null; PUSH.state = "init"; lsSet(LS+"push_"+s, null);
      await Promise.race([_fb.ref(ROOT+"/push/"+s+"/"+h).set(null), new Promise(r=>setTimeout(r, 2500))]); }
  }catch(e){ console.warn("push forget", e && (e.code||e.message)); }
}
async function pushOff(){
  await pushForget();
  try{ const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); const sub = reg && await reg.pushManager.getSubscription(); if(sub) await sub.unsubscribe(); }catch(_){}
  pushSet("off"); toast("Утсан дээрх мэдэгдэл унтарлаа");
}
function pushBox(){
  const st = PUSH.state;
  if(st==="on") return `<p class="pushon">${ic("bell","sm")} Утсан дээр мэдэгдэл асаалттай — сайт хаалттай байсан ч сануулга ирнэ. <button type="button" class="linkbtn" data-pushoff>Унтраах</button></p>`;
  if(st==="ios") return `<div class="pushhint" role="note"><b>${ic("bell","sm")} iPhone дээр мэдэгдэл авах бол:</b>
    <ol><li>Safari-н доод талын <b>Хуваалцах</b> <span aria-hidden="true">⬆︎</span> товчийг дарна</li><li><b>«Нүүр дэлгэцэнд нэмэх»</b> (Add to Home Screen) сонгоно</li><li>Нүүр дэлгэцэн дээрх <b>ЭАХС</b> аппаас нээж нэвтрээд <b>«Мэдэгдэл асаах»</b> дарна</li></ol>
    <small class="muted">iOS 16.4 буюу түүнээс шинэ хувилбар шаардлагатай.</small></div>`;
  if(st==="denied") return `<p class="pushhint">Мэдэгдэл хаалттай байна. Утасныхаа тохиргоо → хөтөч/апп → <b>Мэдэгдэл</b>-ийг зөвшөөрөөд дахин нээнэ үү.</p>`;
  if(st==="unsupported" || st==="init") return "";
  return `<div class="row-gap"><button type="button" class="btn sm pushbtn" data-pushon ${PUSH.busy?"disabled":""}>${ic("bell","sm")} Мэдэгдэл асаах</button><small class="muted">Сайт хаалттай байсан ч утсан дээр сануулга ирнэ</small></div>`;
}
document.addEventListener("click", e=>{
  if(e.target.closest("[data-pushon]")){ e.preventDefault(); pushSync(true); }
  else if(e.target.closest("[data-pushoff]")){ e.preventDefault(); pushOff(); }
});

/* ======================= v30: Гарын үсгийн pad (өөртөө агуулсан) ======================= */
function sigPad(canvas, opts){
  const o = opts||{}; const ratio = Math.max(1, Math.min(2, window.devicePixelRatio||1));
  const cssW = canvas.clientWidth || o.w || 320, cssH = canvas.clientHeight || o.h || 110;
  canvas.width = Math.round(cssW*ratio); canvas.height = Math.round(cssH*ratio);
  const ctx = canvas.getContext("2d"); ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.fillStyle = "#fff"; ctx.fillRect(0,0,cssW,cssH);
  ctx.strokeStyle = "#111"; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.lineJoin = "round";
  let drawing=false, empty=true, last=null;
  const pos = e=>{
    const r = canvas.getBoundingClientRect();
    const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
    return {x:(t.clientX-r.left)*(cssW/r.width), y:(t.clientY-r.top)*(cssH/r.height)};
  };
  const start = e=>{ e.preventDefault(); drawing=true; last=pos(e); };
  const move = e=>{
    if(!drawing) return; e.preventDefault();
    const p=pos(e); ctx.beginPath(); ctx.moveTo(last.x,last.y); ctx.lineTo(p.x,p.y); ctx.stroke();
    last=p; empty=false;
  };
  const end = e=>{ if(!drawing) return; e.preventDefault(); drawing=false; last=null; };
  canvas.addEventListener("mousedown", start); canvas.addEventListener("mousemove", move);
  window.addEventListener("mouseup", end);
  canvas.addEventListener("touchstart", start, {passive:false});
  canvas.addEventListener("touchmove", move, {passive:false});
  canvas.addEventListener("touchend", end, {passive:false});
  canvas.addEventListener("touchcancel", end, {passive:false});
  return {
    clear(){ ctx.fillStyle="#fff"; ctx.fillRect(0,0,cssW,cssH); empty=true; },
    isEmpty(){ return empty; },
    dataURL(){ return empty ? "" : canvas.toDataURL("image/png"); },
    load(data){ if(!data) return; const img=new Image(); img.onload=()=>{ ctx.fillStyle="#fff"; ctx.fillRect(0,0,cssW,cssH); ctx.drawImage(img,0,0,cssW,cssH); empty=false; }; img.src=data; }
  };
}

/* ======================= v38: Алдаа, санал (api/bug.js → RTDB bugreports) — эрүүл ахуйч ======================= */
const BUG_ST = {new:["Шинэ","b-wait"], done:["Шийдсэн","b-ok"], later:["Дараа","b-new"], rejected:["Татгалзсан","b-bad"]};
const BUG_KIND = {bug:"Алдаа", feature:"Санал / шинэ боломж"};
let BUGF = {st:"new", kind:""};
const bugRows = ()=> list("bugreports").filter(x=>x && x.id).sort((a,b)=>(b.ts||0)-(a.ts||0));
function bugNewCount(){ const u=me(); return u && u.role==="hygiene" ? bugRows().filter(x=>x.status==="new").length : 0; }
function bugListPage(){
  const u = requireRole("hygiene"); if(!u) return;
  view(bugListPage, true);
  const all = bugRows();
  const f = all.filter(x=>(!BUGF.st || x.status===BUGF.st) && (!BUGF.kind || (BUGF.kind==="?"?!x.kind:x.kind===BUGF.kind)));
  const cnt = s=>all.filter(x=>x.status===s).length;
  const row = x=>{
    const st = BUG_ST[x.status]||BUG_ST.new, fw = x.fwd||"";
    const errs = (x.errors||[]).map(e=>`<li><code>${esc(e.message||"")}</code> <span class="muted sm">${esc(e.source||"")}${e.line?":"+e.line:""}</span></li>`).join("");
    return `<article class="card bugitem" data-bugid="${esc(x.id)}">
      <div class="row-gap"><span class="badge ${st[1]}">${st[0]}</span>${x.kind?`<span class="badge b-new">${esc(BUG_KIND[x.kind]||x.kind)}</span>`:""}
        <span class="muted sm">${esc(x.at||"")} · ${esc(roleName(x.role)||x.role||"—")}${x.sap?" · SAP "+esc(x.sap):""}</span></div>
      <p class="bugdesc">${esc(x.desc||"")}</p>
      <p class="muted sm">Хуудас: ${esc(x.view||"—")}${x.nav?" · "+esc(x.nav):""} · ${esc(x.appVersion||"")} · webhook: ${esc(fw==="ok"?"илгээсэн":fw==="pending"?"хүлээгдэж":fw==="none"?"тохируулаагүй":fw||"—")}</p>
      ${errs?`<details><summary class="muted sm">JS алдаа (${(x.errors||[]).length})</summary><ul>${errs}</ul></details>`:""}
      ${x.hasShot?`<div><button type="button" class="btn ghost sm" data-bugshot="${esc(x.id)}">${ic("image","sm")} Дэлгэцийн зураг</button><div class="bugshot" id="bs-${esc(x.id)}"></div></div>`:""}
      <div class="row-gap noprint">
        <select data-bugkind="${esc(x.id)}" aria-label="Төрөл"><option value="">Төрөл…</option>${Object.entries(BUG_KIND).map(([k,l])=>`<option value="${k}" ${x.kind===k?"selected":""}>${l}</option>`).join("")}</select>
        ${Object.entries(BUG_ST).filter(([k])=>k!==x.status).map(([k,[l]])=>`<button class="btn sm ghost" data-bugst="${esc(x.id)}" data-v="${k}">${l}</button>`).join("")}
        <button class="btn sm warn" data-bugdel="${esc(x.id)}" aria-label="Устгах" title="Устгах">${ic("trash","sm")}</button></div>
    </article>`;
  };
  const app = mount(shell("баг", `${phead("Алдаа, санал", "«Алдаа мэдээлэх» товчоор ирсэн мэдээлэл — бот ажиллаагүй үед ч энд хадгалагдана")}
    <div class="card filters noprint"><div class="frow">
      <select id="bgst" aria-label="Төлөв"><option value="" ${!BUGF.st?"selected":""}>Бүх төлөв (${all.length})</option>${Object.entries(BUG_ST).map(([k,[l]])=>`<option value="${k}" ${BUGF.st===k?"selected":""}>${l} (${cnt(k)})</option>`).join("")}</select>
      <select id="bgk" aria-label="Төрөл"><option value="">Бүх төрөл</option>${Object.entries(BUG_KIND).map(([k,l])=>`<option value="${k}" ${BUGF.kind===k?"selected":""}>${l}</option>`).join("")}<option value="?" ${BUGF.kind==="?"?"selected":""}>Ангилаагүй</option></select></div></div>
    ${f.map(row).join("") || `<div class="card">${emptyState("Мэдээлэл алга","Шинэ мэдээлэл ирэхэд энд харагдана")}</div>`}`));
  bindNav(app, async e=>{
    const sh=e.target.closest("[data-bugshot]");
    if(sh && _fb){
      const box=$("#bs-"+CSS.escape(sh.dataset.bugshot)); if(!box || box.dataset.l) return; box.dataset.l="1"; box.textContent="…";
      try{ const v=(await _fb.ref(ROOT+"/bugimg/"+sh.dataset.bugshot).once("value")).val(); box.innerHTML = v?`<img src="${esc(v)}" alt="Дэлгэцийн зураг" style="max-width:100%;border-radius:10px;margin-top:8px"/>`:"Зураг алга"; }catch(_){ box.textContent="Зураг уншиж чадсангүй"; }
      return;
    }
    const st=e.target.closest("[data-bugst]");
    if(st){ write({["bugreports/"+st.dataset.bugst+"/status"]: st.dataset.v}); toast("Төлөв шинэчиллээ"); bugListPage(); return; }
    const d=e.target.closest("[data-bugdel]");
    if(d && confirm("Энэ мэдээллийг устгах уу?")){ write({["bugreports/"+d.dataset.bugdel]:null, ["bugimg/"+d.dataset.bugdel]:null}); toast("Устгалаа"); bugListPage(); }
  });
  $("#bgst").onchange = ()=>{ BUGF.st=$("#bgst").value; bugListPage(); };
  $("#bgk").onchange = ()=>{ BUGF.kind=$("#bgk").value; bugListPage(); };
  $$("[data-bugkind]").forEach(s=> s.onchange = ()=>{ if(s.value){ write({["bugreports/"+s.dataset.bugkind+"/kind"]: s.value}); toast("Хадгаллаа"); } });
}

/* ======================= v30: Шилдэг ажилтан ======================= */
/* v37: баяр хүргэх popup — bestseen/{sap}/{bestId}; нэг удаа харуулна */
let BEST_POP_DISMISSED = false;
function bestPeriodLabel(p){
  if(!p || !/^\d{4}-\d{2}$/.test(p)) return p||"";
  const [y,m] = p.split("-");
  return y+" оны "+(+m)+"-р сар";
}
function bestMine(u){
  if(!u) return [];
  return bestList().filter(x=>String(x.sap||"")===String(u.sap||""));
}
function bestSeen(id, sap){
  const bag = (DB.bestseen||{})[keyOf(sap)]||{};
  return !!(bag && bag[id]);
}
function bestUnseen(u){
  return bestMine(u).filter(x=>x && x.id && !bestSeen(x.id, u.sap));
}
function bestAwardThisMonth(u){
  const per = bestPeriodNow();
  return bestMine(u).find(x=>x.period===per) || null;
}
function bestBadgeHtml(u){
  const a = bestAwardThisMonth(u);
  if(!a) return "";
  return `<span class="bestbadge" title="${esc(bestPeriodLabel(a.period))}">${ic("star","sm")} Энэ сарын шилдэг</span>`;
}
function markBestSeen(u, a){
  if(!u || !a || !a.id) return;
  if(bestSeen(a.id, u.sap)) return;
  write({[`bestseen/${keyOf(u.sap)}/${a.id}`]: {at:Date.now(), period:String(a.period||"").slice(0,7), name:String(u.name||"").slice(0,100)}});
}
function maybeBestPopup(u){
  if(!u || u.role!=="worker" || BEST_POP_DISMISSED) return;
  if(document.getElementById("bestmodal") || document.getElementById("advmodal")) return;
  const q = bestUnseen(u);
  if(!q.length) return;
  showBestModal(u, q[0], q.length);
}
function showBestModal(u, a, total){
  closeModal("bestmodal");
  const perLbl = bestPeriodLabel(a.period||bestPeriodNow());
  const m = document.createElement("div");
  m.id = "bestmodal"; m.className = "modal-bg bestbg";
  m.innerHTML = `<div class="modal bestm" role="dialog" aria-modal="true" aria-labelledby="bestmt">
    <div class="bestconfetti" aria-hidden="true">${Array.from({length:18},(_,i)=>`<i style="--i:${i}"></i>`).join("")}</div>
    <div class="mhead bestmh"><span class="mic beststar">${ic("star")}</span>
      <div><small>Аюулыг мэдээлэх хуудас · шилдэг ажилтан${total>1?` · 1 / ${total}`:""}</small>
        <h3 id="bestmt">Баяр хүргэе, ${esc(u.name||a.name||"")}!</h3></div></div>
    <div class="mbody bestbody">
      <p class="bestlead">Баяр хүргэе! Та <b>аюулыг мэдээлэх хуудасны энэ сарын шилдэг ажилтан</b> боллоо.</p>
      <p class="muted"><b>${esc(perLbl)}</b> · таны аюулын мэдээлэл багийн аюулгүй ажиллагаанд хувь нэмэр оруулсан.</p>
      ${a.reason?`<div class="bestreason"><small class="muted">Шалтгаан</small><div>${esc(a.reason)}</div></div>`:""}
      <p class="muted sm">${esc(perLbl)}${a.by?` · сонгосон: ${esc(a.by)}`:""}</p>
    </div>
    <div class="mfoot"><button class="btn" type="button" id="bestok">${ic("check","sm")} Баярлалаа</button></div>
  </div>`;
  document.body.appendChild(m); document.body.classList.add("modal-open");
  const done = ()=>{
    markBestSeen(u, a);
    closeModal("bestmodal");
    const rest = bestUnseen(u);
    if(rest.length) showBestModal(u, rest[0], rest.length);
  };
  m.querySelector("#bestok").onclick = done;
  m.onkeydown = e=>{ if(e.key==="Escape") done(); };
  m.querySelector("#bestok").focus();
}
const BEST_ROLES_WRITE = u => u && (u.role==="hygiene" || u.role==="manager");
function bestList(){ return list("best").filter(x=>x && x.id).sort((a,b)=>String(b.period||"").localeCompare(String(a.period||"")) || (b.ts||0)-(a.ts||0)); }
function bestPeriodNow(){ const d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0"); }
function bestSuggest(period){
  let from = addDays(-30), to = null;
  if(period && /^\d{4}-\d{2}$/.test(period)){
    from = period + "-01";
    const [y,m] = period.split("-").map(Number);
    to = period + "-" + String(new Date(y, m, 0).getDate()).padStart(2,"0");
  }
  const hz = {};
  list("hazards").map(normHazard).forEach(x=>{
    const sap = x.bySap || (x.reporter && (users().find(u=>u.name===x.reporter)||{}).sap);
    if(!sap || !x.date || x.date<from || (to && x.date>to)) return;
    hz[sap]=(hz[sap]||0)+1;
  });
  return users().filter(u=>u.role==="worker").map(u=>({
    sap:u.sap, name:u.name, alba:albaN(u.alba), hz:hz[u.sap]||0, score:hz[u.sap]||0
  })).filter(x=>x.hz>0).sort((a,b)=>b.hz-a.hz || a.name.localeCompare(b.name)).slice(0,8);
}
function bestCardHtml(limit){
  const period = bestPeriodNow();
  const items = bestList().filter(x=>x.period===period).slice(0, limit||6);
  if(!items.length){
    const prev = bestList().slice(0, limit||3);
    if(!prev.length) return `<div class="card bestboard"><div class="ctitle">${ic("star")}<h3>Аюулгүй ажиллагааны шилдэг ажилтан</h3></div><p class="muted">Энэ сард сонгогдоогүй байна.</p></div>`;
    return `<div class="card bestboard"><div class="ctitle">${ic("star")}<h3>Аюулгүй ажиллагааны шилдэг ажилтан</h3><span class="muted">Сүүлийн</span></div>
      <div class="bestgrid">${prev.map(bestTile).join("")}</div>
      <button class="btn ghost sm" data-nav="шилдэг">Бүгд ${ic("chev","sm")}</button></div>`;
  }
  return `<div class="card bestboard"><div class="ctitle">${ic("star")}<h3>Аюулгүй ажиллагааны шилдэг ажилтан</h3><span class="muted">${esc(period)}</span></div>
    <div class="bestgrid">${items.map(bestTile).join("")}</div>
    <button class="btn ghost sm" data-nav="шилдэг">Бүгд ${ic("chev","sm")}</button></div>`;
}
function bestTile(x){
  const ph = x.hasPhoto ? `<img class="bestph" data-bestimg="${esc(x.id)}" alt=""/>` : `<span class="bestav">${esc(initials(x.name))}</span>`;
  return `<div class="besttile"><div class="bestmedia">${ph}</div><div><b>${esc(x.name||"")}</b><small class="muted">${esc(albaN(x.alba)||"")} · ${esc(x.period||"")}</small>
    ${x.reason?`<p class="bestwhy">${esc(x.reason)}</p>`:""}</div></div>`;
}
async function loadBestImgs(root){
  if(!_fb) return;
  $$(root?"#"+(root.id||"")+" [data-bestimg]":"[data-bestimg]").forEach(async el=>{
    const id = el.dataset.bestimg; if(!id || el.dataset.loaded) return;
    try{
      const snap = await _fb.ref(ROOT+"/bestimg/"+id).once("value");
      const v = snap.val(); if(v){ el.src=v; el.dataset.loaded="1"; }
    }catch(_){}
  });
}
function bestPage(){
  const u = requireRole("hygiene","manager","supervisor","worker"); if(!u) return;
  // worker has no shell — use simple page; staff uses shell
  const canWrite = BEST_ROLES_WRITE(u);
  const canDel = u.role==="hygiene";
  const period = bestPeriodNow();
  const all = bestList();
  const months = [...new Set(all.map(x=>x.period).filter(Boolean))];
  if(!months.includes(period)) months.unshift(period);
  const show = (window._BESTP || period);
  window._BESTP = show;
  const items = all.filter(x=>x.period===show);
  const people = users().filter(w=>w.role==="worker"||w.role==="supervisor").sort((a,b)=>a.name.localeCompare(b.name));
  const sug = canWrite ? bestSuggest(show) : [];
  const sugLabel = /^\d{4}-\d{2}$/.test(show) ? (show+" сар: илрүүлсэн аюул") : "сүүлийн 30 хоног: илрүүлсэн аюул";
  const body = `${phead("Аюулгүй ажиллагааны шилдэг ажилтан", "Сараар сонгосон ажилтнууд · бүх нэвтэрсэн хэрэглэгч харна")}
    <div class="card filters noprint"><div class="frow">
      <select id="bp" aria-label="Сар">${months.map(m=>`<option value="${esc(m)}" ${m===show?"selected":""}>${esc(m)}</option>`).join("")}</select>
    </div></div>
    ${canWrite?`<form class="card noprint" id="bf">
      <div class="ctitle">${ic("plus")}<h3>Шинээр нэмэх</h3></div>
      <div class="g3">
        <div><label class="f" for="bper">Сар *</label><input id="bper" type="month" required value="${esc(period)}"/></div>
        <div><label class="f" for="bsap">Ажилтан *</label><select id="bsap" required><option value="">— Сонгоно уу —</option>${people.map(w=>`<option value="${esc(w.sap)}">${esc(w.name)} (${esc(w.sap)}) · ${esc(albaN(w.alba))}</option>`).join("")}</select></div>
        <div><label class="f" for="balba">Алба</label><input id="balba" readonly value=""/></div>
      </div>
      <label class="f" for="breason">Шалтгаан / амжилт *</label><textarea id="breason" maxlength="500" required placeholder="Жишээ: Аюулыг цаг тухайд нь мэдээлсэн, УХААН сахисан…"></textarea>
      <label class="f" for="bph">Зураг (заавал биш)</label><input type="file" id="bph" accept="image/*"/>
      ${sug.length?`<details class="bsug"><summary>Санал болгох (${esc(sugLabel)})</summary>
        <ul>${sug.map(s=>`<li><button type="button" class="linkbtn" data-bsug="${esc(s.sap)}">${esc(s.name)}</button> <span class="muted">аюул ${s.hz}</span></li>`).join("")}</ul></details>`:""}
      <div class="gap"></div><button class="btn" type="submit">${ic("check")} Хадгалах</button>
    </form>`:""}
    <div class="card"><div class="ctitle">${ic("star")}<h3>${esc(show)} · ${items.length}</h3></div>
      <div class="bestgrid lg">${items.map(x=>`${bestTile(x)}${canDel?`<button class="btn warn sm noprint" data-bdel="${esc(x.id)}">${ic("trash","sm")} Устгах</button>`:""}`).join("") || `<p class="muted">Энэ сард бүртгэл алга.</p>`}</div>
    </div>`;
  if(u.role==="worker"){
    view(bestPage, true);
    const app = mount(`${appbar("Шилдэг ажилтан", esc(u.name), true)}<main class="page">${body}<div class="actions"><button class="btn ghost" id="bback">Буцах</button></div></main>`);
    $("#bback").onclick = workerHome; $("[data-hback]").onclick = workerHome;
    $("#bp").onchange = ()=>{ window._BESTP=$("#bp").value; bestPage(); };
    loadBestImgs();
    return;
  }
  view(bestPage, true);
  const app = mount(shell("шилдэг", body));
  bindNav(app, e=>{
    const d=e.target.closest("[data-bdel]");
    if(d && canDel && confirm("Устгах уу?")){
      write({["best/"+d.dataset.bdel]:null, ["bestimg/"+d.dataset.bdel]:null});
      toast("Устгалаа"); bestPage();
    }
    const s=e.target.closest("[data-bsug]");
    if(s && $("#bsap")){ $("#bsap").value=s.dataset.bsug; $("#bsap").dispatchEvent(new Event("change")); }
  });
  $("#bp").onchange = ()=>{ window._BESTP=$("#bp").value; bestPage(); };
  if($("#bsap")) $("#bsap").onchange = ()=>{ const w=DB.users[keyOf($("#bsap").value)]; $("#balba").value = w?albaN(w.alba):""; };
  if($("#bper")) $("#bper").onchange = ()=>{
    const per=$("#bper").value; const box=$(".bsug");
    if(!box) return;
    const list = bestSuggest(per);
    const lab = /^\d{4}-\d{2}$/.test(per) ? (per+" сар: илрүүлсэн аюул") : "сүүлийн 30 хоног: илрүүлсэн аюул";
    box.querySelector("summary").textContent = "Санал болгох ("+lab+")";
    const ul=box.querySelector("ul");
    if(!ul) return;
    ul.innerHTML = list.map(s=>`<li><button type="button" class="linkbtn" data-bsug="${esc(s.sap)}">${esc(s.name)}</button> <span class="muted">аюул ${s.hz}</span></li>`).join("") || `<li class="muted">Энэ сард аюул алга</li>`;
  };
  if($("#bf")) $("#bf").onsubmit = async e=>{
    e.preventDefault();
    if(!canWrite) return;
    const sap=$("#bsap").value, w=DB.users[keyOf(sap)];
    if(!w){ toast("Ажилтан сонгоно уу"); return; }
    const per=$("#bper").value; if(!/^\d{4}-\d{2}$/.test(per)){ toast("Сар буруу"); return; }
    const reason=$("#breason").value.trim(); if(!reason){ toast("Шалтгаан бичнэ үү"); return; }
    const id=uid(); const upd={};
    let hasPhoto=false;
    const f=$("#bph").files[0];
    if(f){
      try{
        const data = await new Promise((res,rej)=>{ const img=new Image(); const url=URL.createObjectURL(f); img.onload=()=>{ try{ const j=imgToJpeg(img,900,0.72); URL.revokeObjectURL(url); res(j.data); }catch(ex){ rej(ex);} }; img.onerror=()=>rej(new Error("img")); img.src=url; });
        if(data && data.length<=640000){ upd["bestimg/"+id]=data; hasPhoto=true; }
        else toast("Зураг хэт том — мета хадгаллаа");
      }catch(ex){ toast("Зураг уншиж чадсангүй"); }
    }
    upd["best/"+id]={id, period:per, sap:w.sap, name:w.name, alba:albaN(w.alba), reason:reason.slice(0,500), by:u.name, bySap:u.sap, at:nowStr(), ts:Date.now(), hasPhoto};
    write(upd); toast("Хадгаллаа · "+w.name+"-д баяр хүргэх цонх гарна"); window._BESTP=per; bestPage();
  };
  loadBestImgs();
}

/* ======================= v30: Удирдах ажилтны алжаал ядаргааны үнэлгээ ======================= */
const FI_OBS = {
  appearance: ["Нүд анилдах","Нүд улайх","Ойр ойрхон эвшээлгэх","Удаан тасалдсан яриа"],
  mood: ["Бухимдуу, уцаартай","Тэвчээр муутай","Шийдвэр гаргахдаа муу","Маргах шинжтэй"],
  perf: ["Анхаарал сул","Зааварчилгааг дутуу ойлгох","Оюуны чадамж буурах"]
};
const FI_OBS_L = {appearance:"Харагдах байдал", mood:"Ааш зан", perf:"Ажлын гүйцэтгэл"};
const FI_LV = [
  {n:1, name:"Сэргэг", cls:"fi-g", desc:"Идэвхитэй, сэргэг, орчин тойрндоо анхааралтай, чиг баримжаа сайн"},
  {n:2, name:"Бага зэрэг ядарсан", cls:"fi-a", desc:"Сэргэг гэхдээ анхаарал бага зэрэг буурсан. Нөхцөл байдалд хариу үйлдэл хийнэ, гэхдээ чармайлт шаардана. Амрахыг илүүд үзнэ."},
  {n:3, name:"Ядарсан", cls:"fi-r", desc:"Нүд чилсэн, анхаарал төвлөрөхөд хүнд, зааварчилгааг удаан ойлгоно, эрч хүч сул, ойлгомжгүй ярина."},
  {n:4, name:"Маш их ядарсан", cls:"fi-r", desc:"Зовхи хүндрэнэ, дохилзоно, унтахгүйг хичээнэ, ярихаас төвөгшөөнө, хэлэх гэсэн зүйлээ мартана, ганцаар байхыг илүүд үзнэ, унтах хүсэл маш их төрнө."}
];
const FI_QS = [
  {id:"q1", t:"Хэдэн цаг сэрүүн байна вэ?", b:"< 14 цаг", d:"14-16 цаг", i:"> 16 цаг"},
  {id:"q2", t:"Сүүлийн 24 цагийн хугацаанд хэдэн цаг унтсан бэ?", b:"7 цаг", d:"6 - 7 цаг", i:"< 6 цаг"},
  {id:"q3", t:"Сүүлийн 48 цагийн хугацаанд хэдэн цаг унтсан бэ?", b:"> 14 цаг", d:"12 - 14 цаг", i:"< 12 цаг"},
  {id:"q4", t:"Сүүлийн 24 цагийн хугацаанд согтууруулах ундааны зүйл уусан эсэх?", b:"Эрэгтэй: 0-3 / Эмэгтэй: 0-2", d:"Эрэгтэй: 4-6 / Эмэгтэй: 3-4", i:"Эрэгтэй: > 6 / Эмэгтэй: > 4"},
  {id:"q5", t:"Ажлын гүйцэтгэлд нөлөөлж болзошгүй эм тариа, бусад бэлдмэл хэрэглэсэн эсэх?", b:"Үгүй", d:"", i:"Тийм"},
  {id:"q6", t:"Биеийн хүч хэр их шаардсан ажил вэ? Нэгэн хэмийн давтамжтай ажил уу?", b:"Дунд зэрэг", d:"Бага зэрэг", i:"Их-нэгэн хэмийн"},
  {id:"q7", t:"Оюуны хүч хэр их шаардсан ажил вэ?", b:"Дунд зэрэг", d:"Бага зэрэг", i:"Их"},
  {id:"q8", t:"Эрсдлийн түвшин их ажил үүрэг гүйцэтгэх шаардлагатай ажил уу?", b:"Үгүй", d:"", i:"Тийм"},
  {id:"q9", t:"Тухайн ажлыг гүйцэтгэж дуусах үед ажилтан хэдэн цаг сэрүүн байх вэ?", b:"< 14 цаг", d:"14-18 цаг", i:"> 18 цаг"}
];
const FI_CTRL = {
  "Бага": {
    when:["Бүх хариу Бага Эрсдэл байвал","Ядарсан шинж тэмдэг илрээгүй бол","Удирдах ажилтан ажилтнаа ажилд бэлэн байна гэж үзэж байвал"],
    acts:["Хувийн алжаал ядаргааны үнэлгээг УХААН-ы хамт хийх","Ажилтан өөрийгөө үргэлжлүүлэн хянах","Завсарлага авах боломжтойг сануулах","Ажилтантай хяналтын арга хэмжээнүүдийн талаар ярилцах (кофе, дасгал хөдөлгөөн, сэргүүцэх зэргийн ач холбогдол гм)"]
  },
  "Дунд": {
    when:["Нэг болон түүнээс дээш Дунд Эрсдэл гарсан","Их Эрсдэл гараагүй","Удирдах ажилтан нэмэлт хяналттайгаар ажиллуулж болно гэж үзэж байвал"],
    acts:["Дээрхийн адил","Ажил гүйцэтгэх үед нэмэлт хяналтад байлгах","Ажил гүйцэтгэх үед нэмэлт завсарлага өгөх","Ажил үүргийг ээлжлүүлэх / солих","Дээр дурдсантай төстэй хяналтын арга хэмжээг авч хэрэгжүүлэх"]
  },
  "Их": {
    when:["Нэг болон түүнээс дээш Их Эрсдэл гарсан","Олон Дунд Эрсдэл гарсан","Удирдах ажилтан ажилтнаа ажилд бэлэн эсэхэд эргэлзэж байвал"],
    acts:["Дээрхийн адил","Эрсдэл ихтэй ажил, үүрэг гүйцэтгүүлэхгүй байх","Тухайн ээлжийн ажлаас чөлөөлж амрах газарт явуулах эсэхийг шийдэх","Илүү цагаар ажиллах төлөвлөгөөтэй байсан бол зөвхөн зайлшгүй шаардлагатай ажлыг гүйцэтгүүлэх","Эрсдлийг тооцоолж шаардлагатай хяналтын арга хэмжээ авах","Үнэлгээний дүнг ахлах мэргэжилтэнтэй зөвлөлдөх","Илүү цагаар ажиллах хүсэлтийг зөвшөөрөхгүй байх"]
  }
};
const FI_NOTICE = "Дээр дурдсан алжаал ядаргааны хяналтын арга хэмжээг ойлгож хэрэгжүүлснээр тухайн ээлжинд ажлын явцад гарч болох алжаал ядарлын эрсдлийг бууруулна гэж үзэж байна. Уг бичиг баримтыг хариуцсан хэлтсийн ахлах мэргэжилтэнд хүргүүлнэ.";
function fiRiskFromQs(qs){
  const vals = Object.values(qs||{});
  if(vals.some(v=>v==="Их")) return "Их";
  if(vals.filter(v=>v==="Дунд").length>=3) return "Их"; // «олон дунд»
  if(vals.some(v=>v==="Дунд")) return "Дунд";
  return "Бага";
}
function fatIntByFatId(fatId){ return list("fatint").find(x=>x && x.fatId===fatId); }
function fatIntPending(u){
  const red = fatigueMine(u).filter(x=>x.level==="Өндөр"||x.level==="Их");
  return red.filter(x=>!fatIntByFatId(x.id)).sort(byNew);
}
function fatIntDone(u){
  let all = list("fatint").filter(x=>x && x.status==="done");
  if(u.role==="supervisor") all = all.filter(x=>albaN(x.alba)===albaN(u.alba) || x.bySap===u.sap);
  return all.sort((a,b)=>(b.ts||0)-(a.ts||0));
}
function fatIntBadgeHtml(u){
  if(!u || u.role!=="supervisor") return "";
  const n = fatIntPending(u).length;
  if(!n) return "";
  return `<span class="badge b-bad" title="Өндөр ядаргааны ярилцлага">Ярилцлага ${n}</span>`;
}
function fatIntForm(fatId, existingId){
  const u = requireRole("hygiene","supervisor","manager"); if(!u) return;
  const fat = (DB.fatigue||{})[fatId];
  const ed = existingId ? (DB.fatint||{})[existingId] : (fat ? fatIntByFatId(fatId) : null);
  if(!fat && !ed){ toast("Ядаргааны бүртгэл олдсонгүй"); return fatigueListPage(); }
  const w = DB.users[keyOf((ed&&ed.sap)||fat.sap)] || {sap:(ed&&ed.sap)||fat.sap, name:(ed&&ed.name)||fat.name, alba:(ed&&ed.alba)||fat.alba, job:""};
  if(u.role==="supervisor" && albaN(w.alba)!==albaN(u.alba) && w.sap!==u.sap){ toast("Зөвхөн өөрийн албаны ажилтан"); return fatigueListPage(); }
  const canEdit = u.role==="supervisor" && (!ed || ed.status!=="done" || true) && albaN(w.alba)===albaN(u.alba);
  const readOnly = u.role!=="supervisor" || (ed && ed.status==="done" && location.hash==="#view");
  // supervisors always can fill/edit pending; hygiene/manager view
  const ro = u.role!=="supervisor";
  view(()=>fatIntForm(fatId, existingId||(ed&&ed.id)), false);
  const date0 = (ed&&ed.date)||today();
  const obs = (ed&&ed.obs)||{};
  const qs0 = (ed&&ed.qs)||{};
  const lvl0 = (ed&&ed.level)||"";
  const purpose = (ed&&ed.purpose)||{fit:true, ot:false};
  const risk0 = (ed&&ed.risk)||"";
  const ctrls0 = (ed&&ed.ctrls)||{};
  const chip = (group, label)=>`<label class="fi-chip"><input type="checkbox" data-obs="${group}" value="${esc(label)}" ${(obs[group]||[]).includes(label)?"checked":""} ${ro?"disabled":""}/> ${esc(label)}</label>`;
  const qRow = q=>{
    const cur = qs0[q.id]||"";
    const cell = (v,txt)=> !txt?`<td class="fi-na">—</td>`:`<td class="fi-q ${v==="Бага"?"fi-g":v==="Дунд"?"fi-a":"fi-r"}"><label><input type="radio" name="${q.id}" value="${v}" ${cur===v?"checked":""} ${ro?"disabled":""}/> <span>${esc(txt)}</span></label></td>`;
    return `<tr><th>${esc(q.t)}</th>${cell("Бага",q.b)}${cell("Дунд",q.d)}${cell("Их",q.i)}</tr>`;
  };
  const app = mount(`${appbar("Удирдах ажилтны үнэлгээ", esc(w.name), true)}
    <div class="sheet-wrap fi-wrap"><div class="sheet fi-sheet" id="fisheet">
      <h2 class="fi-title">УДИРДАХ АЖИЛТНЫ АЛЖААЛ ЯДАРГААНЫ ҮНЭЛГЭЭ</h2>
      ${fat?`<p class="muted noprint">Холбоос: ядаргааны үнэлгээ ${esc(fat.date)} · ${fLvlB(fat.level)} · оноо ${esc(fat.score)}</p>`:""}
      <table class="fi-head"><tr>
        <td><b>Ажилтны нэр:</b> ${esc(w.name||"")}</td>
        <td><b>Огноо:</b> ${ro?esc(date0):`<input type="date" id="fidate" value="${esc(date0)}"/>`}</td>
      </tr><tr>
        <td><b>Удирдлагын нэр:</b> ${esc((ed&&ed.byName)||u.name)}</td>
        <td><b>Албан тушаал:</b> ${esc((ed&&ed.byJob)||u.job||roleName(u.role))}</td>
      </tr><tr>
        <td colspan="2"><b>Хэлтэс:</b> ${esc(albaN(w.alba)||"")}</td>
      </tr><tr>
        <td colspan="2"><b>Үнэлгээний зорилго:</b>
          <label class="fi-inline"><input type="checkbox" id="fipfit" ${(purpose.fit!==false)?"checked":""} ${ro?"disabled":""}/> Ажилд бэлэн эсэх</label>
          <label class="fi-inline"><input type="checkbox" id="fipot" ${purpose.ot?"checked":""} ${ro?"disabled":""}/> Илүү цаг</label>
        </td>
      </tr><tr>
        <td colspan="2"><b>Товч тайлбар:</b><br/>${ro?`<div class="fi-box">${esc(ed&&ed.brief||"")}</div>`:`<textarea id="fibrief" maxlength="1000" rows="2">${esc(ed&&ed.brief||"")}</textarea>`}</td>
      </tr></table>

      <h3>Ажиглалт (дугуйлна уу) — Ажилтанд алжаал ядаргааны доорх шинж тэмдгүүдээс аль нь илэрч байна?</h3>
      ${Object.keys(FI_OBS).map(g=>`<div class="fi-obs"><b>${esc(FI_OBS_L[g])}:</b> ${FI_OBS[g].map(l=>chip(g,l)).join(" ")}</div>`).join("")}

      <h3>Үнэлгээ</h3>
      <table class="fi-lv">${FI_LV.map(L=>`<tr class="${L.cls}"><td><label><input type="radio" name="filevel" value="${L.n}" ${+lvl0===L.n?"checked":""} ${ro?"disabled":""}/> <b>${esc(L.name)}</b></label></td><td>${esc(L.desc)}</td><td class="fi-n">${L.n}</td></tr>`).join("")}</table>

      <h3>Асуултууд / Эрсдэл</h3>
      <table class="fi-qs"><thead><tr><th>Асуултууд</th><th class="fi-g">Бага</th><th class="fi-a">Дунд</th><th class="fi-r">Их</th></tr></thead>
        <tbody>${FI_QS.map(qRow).join("")}</tbody></table>

      <p><b>Нэмэлт тэмдэглэл (байгаа бол):</b></p>
      ${ro?`<div class="fi-box">${esc(ed&&ed.notes||"")}</div>`:`<textarea id="finotes" maxlength="2000" rows="3">${esc(ed&&ed.notes||"")}</textarea>`}

      <h3>Хяналтын арга хэмжээ / Тайлбар</h3>
      <div id="fictrl"></div>
      <p><b>Нэмэлт хяналтын арга хэмжээ:</b></p>
      ${ro?`<div class="fi-box">${esc(ed&&ed.ctrlExtra||"")}</div>`:`<textarea id="fiextra" maxlength="1000" rows="2">${esc(ed&&ed.ctrlExtra||"")}</textarea>`}

      <div class="fi-notice"><b>Мэдэгдэл:</b> ${esc(FI_NOTICE)}</div>

      <table class="fi-sig"><tr>
        <td><b>Ажилтны гарын үсэг:</b><div class="sigbox"><canvas id="sigw" width="320" height="110"></canvas>${ro?"":`<button type="button" class="btn ghost sm noprint" id="clrw">Цэвэрлэх</button>`}</div></td>
        <td class="fi-sigdate"><b>Огноо:</b> ${ro?esc(ed&&ed.sigWorkerAt||""):`<input type="date" id="sigwd" value="${esc((ed&&ed.sigWorkerAt)||today())}"/>`}</td>
      </tr><tr>
        <td><b>Удирдах ажилтны гарын үсэг:</b><div class="sigbox"><canvas id="sigs" width="320" height="110"></canvas>${ro?"":`<button type="button" class="btn ghost sm noprint" id="clrs">Цэвэрлэх</button>`}</div></td>
        <td class="fi-sigdate"><b>Огноо:</b> ${ro?esc(ed&&ed.sigSupAt||""):`<input type="date" id="sigsd" value="${esc((ed&&ed.sigSupAt)||today())}"/>`}</td>
      </tr></table>
    </div>
    <div class="actions noprint">
      ${ro?"":`<button class="btn" id="fisave">${ic("check")} Хадгалах (дуусгах)</button>`}
      <button class="btn ghost" id="fiprint">${ic("printer")} Хэвлэх (A4)</button>
      <button class="btn ghost" id="fiback">Буцах</button>
    </div></div>`);

  const padW = sigPad($("#sigw")), padS = sigPad($("#sigs"));
  if(ed&&ed.sigWorker) padW.load(ed.sigWorker);
  if(ed&&ed.sigSup) padS.load(ed.sigSup);
  if($("#clrw")) $("#clrw").onclick=()=>padW.clear();
  if($("#clrs")) $("#clrs").onclick=()=>padS.clear();

  const drawCtrl = ()=>{
    const qs={}; FI_QS.forEach(q=>{ const el=document.querySelector(`input[name="${q.id}"]:checked`); if(el) qs[q.id]=el.value; else if(qs0[q.id]) qs[q.id]=qs0[q.id]; });
    const risk = Object.keys(qs).length? fiRiskFromQs(qs) : (risk0||"");
    const box = $("#fictrl");
    const row = (band, cls)=>{
      const C = FI_CTRL[band]; const on = risk===band;
      return `<tr class="fi-risk-${cls} ${on?"fi-on":""}">
        <td><ul>${C.when.map(t=>`<li>${esc(t)}</li>`).join("")}</ul>${on?`<p class="fi-cur"><b>Одоогийн түвшин: ${esc(band)}</b></p>`:""}</td>
        <td><ul class="fi-acts">${C.acts.map((a,i)=>`<li><label><input type="checkbox" data-ctrl="${band}-${i}" ${ctrls0[band+"-"+i]||(on&&(ctrls0[i]||ctrls0["c"+i]))?"checked":""} ${ro||!on?"disabled":""}/> ${esc(a)}</label></li>`).join("")}</ul></td>
        <td class="fi-tick"></td></tr>`;
    };
    box.innerHTML = `<p class="muted noprint">Эрсдэлийн түвшин: <b id="firisk">${esc(risk||"—")}</b> (бүх Бага → Бага; ≥1 Дунд, Ихгүй → Дунд; ≥1 Их эсвэл олон Дунд → Их)</p>
      <table class="fi-ctrl"><thead><tr><th>Алжаал ядаргааны эрсдэл</th><th>Санал болгож буй хяналтын арга хэмжээ</th><th>☐</th></tr></thead>
      <tbody>${row("Бага","g")}${row("Дунд","a")}${row("Их","r")}</tbody></table>`;
  };
  drawCtrl();
  app.addEventListener("change", e=>{ if(e.target.matches('input[type="radio"][name^="q"]')) drawCtrl(); });

  $("#fiback").onclick = fatigueListPage; $("[data-hback]").onclick = fatigueListPage;
  $("#fiprint").onclick = ()=>window.print();
  if($("#fisave")) $("#fisave").onclick = ()=>{
    if(ro) return;
    const qs={}; let miss=false;
    FI_QS.forEach(q=>{ const el=document.querySelector(`input[name="${q.id}"]:checked`); if(!el) miss=true; else qs[q.id]=el.value; });
    const lvEl=document.querySelector('input[name="filevel"]:checked');
    if(!lvEl){ toast("Үнэлгээний түвшин сонгоно уу"); return; }
    if(miss){ toast("Бүх асуултыг хариулна уу"); return; }
    if(padW.isEmpty()||padS.isEmpty()){ toast("Хоёр гарын үсэг зурна уу"); return; }
    const obsOut={}; Object.keys(FI_OBS).forEach(g=>{ obsOut[g]=$$(`input[data-obs="${g}"]:checked`).map(x=>x.value); });
    const risk = fiRiskFromQs(qs);
    const ctrls={}; $$("#fictrl input[data-ctrl]:checked").forEach(x=>{ ctrls[x.dataset.ctrl]=true; }); /* keys like Бага-0 */
    const id = (ed&&ed.id)||uid();
    const rec = {
      id, fatId: fat?fat.id:(ed&&ed.fatId)||"", sap:w.sap, name:w.name, alba:albaN(w.alba),
      date: $("#fidate")?$("#fidate").value:date0,
      bySap:u.sap, byName:u.name, byJob:u.job||roleName(u.role),
      purpose:{fit:!!$("#fipfit").checked, ot:!!$("#fipot").checked},
      brief:($("#fibrief")&&$("#fibrief").value||"").slice(0,1000),
      obs:obsOut, level:+lvEl.value, qs, notes:($("#finotes")&&$("#finotes").value||"").slice(0,2000),
      risk, ctrls, ctrlExtra:($("#fiextra")&&$("#fiextra").value||"").slice(0,1000),
      sigWorker:padW.dataURL(), sigWorkerAt:($("#sigwd")&&$("#sigwd").value)||today(),
      sigSup:padS.dataURL(), sigSupAt:($("#sigsd")&&$("#sigsd").value)||today(),
      status:"done", ts:Date.now(), at:nowStr()
    };
    const nid = keyOf("fatint_"+id);
    const upd = {["fatint/"+id]: rec};
    upd["notifs/"+nid] = {id:nid, type:"fatint", level:"high", ts:Date.now(),
      title: `Ядаргааны ярилцлага хийгдсэн: ${w.name}`.slice(0,200),
      body: `${albaN(w.alba)} · ${rec.date} · эрсдэл ${risk} · түвшин ${rec.level}`.slice(0,300),
      alba: albaN(w.alba), ref:id, by:u.name, bySap:u.sap};
    write(upd); toast("Хадгаллаа · эрүүл ахуйчид мэдэгдлээ"); fatigueListPage();
  };
}



/* ======================= ЭХЛЭЛ ======================= */
(function boot(){
  let started=false;
  // QR стикер: /?hazard&area=<газар> → аюулын маягт (газар бөглөгдсөн), мэдэгдэл: /?n=<id>
  const QP = new URLSearchParams(location.search);
  const qrArea = QP.has("hazard") ? (QP.get("area")||"") : null;
  const openN = QP.get("n");
  if(qrArea!=null || openN) history.replaceState(null, "", location.pathname);
  const start = ()=>{
    started=true;
    if(qrArea!=null) return hazardForm({area: qrArea});
    homeFor(me());
    if(openN==="water" || openN==="waterweek"){ if(openN==="waterweek" && me() && me().role==="hygiene"){ WF.mon = addDays(-7, mondayOf(today())); waterReportPage(); } }
    else if(openN && me() && me().role!=="worker") openNotif(openN);
  };
  if("serviceWorker" in navigator && !EMU_NO_SW){
    navigator.serviceWorker.register("/sw.js").catch(e=>console.warn("sw", e && e.message));
    navigator.serviceWorker.addEventListener("message", e=>{
      if(e.data && e.data.type==="eahs-open"){ const id = new URL(e.data.url, location.origin).searchParams.get("n");
        if(id==="waterweek"){ if(me() && me().role==="hygiene"){ WF.mon = addDays(-7, mondayOf(today())); waterReportPage(); } }
        else if(id==="water"){ if(me()) homeFor(me()); }
        else if(id && me()) openNotif(id); }
    });
  }
  if(Object.keys(DB.users).length) start();       // локал өгөгдлөөр шууд харуулна
  else mount(`<div class="land"><div class="center"><img src="/logo.png" alt="" width="120" style="opacity:.9"/><p class="muted">Ачаалж байна…</p></div></div>`);
  initCloud().then(()=>{
    if(!started) start();
    else if(session && !me() && !CLOUD_AUTH) landing();
    else scheduleRender();
  });
})();
