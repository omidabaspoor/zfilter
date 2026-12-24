export const ADMIN_PAGE = String.raw`<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark"><title>Z Filter · پنل عملیات</title>
<style>
:root{color-scheme:dark;--bg:#070e1a;--card:#0e1a2c;--card2:#122239;--line:#243850;--text:#eef4ff;--muted:#93a7c4;--blue:#6ea8ff;--mint:#3ddc97;--amber:#ffb84d;--red:#fb7185;--violet:#a78bfa;--shadow:0 14px 38px rgba(0,0,0,.42)}
*{box-sizing:border-box}
html{scrollbar-color:#2b4160 #0a1424}
body{margin:0;color:var(--text);font:15px/1.7 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;background:radial-gradient(900px 460px at 95% -10%,rgba(39,100,181,.28) 0,transparent 60%),radial-gradient(700px 420px at 0% 0,rgba(61,220,151,.08) 0,transparent 55%),var(--bg);background-attachment:fixed;min-height:100vh}
button,input,select{font:inherit}
button{cursor:pointer;border:1px solid var(--line);color:var(--text);background:linear-gradient(180deg,#182b46,#122239);border-radius:12px;padding:10px 15px;min-height:44px;transition:transform .15s,border-color .15s,box-shadow .15s}
button:hover:not(:disabled){transform:translateY(-1px);border-color:var(--blue)}
button:disabled{opacity:.5;cursor:wait;transform:none}
.primary{background:linear-gradient(135deg,#2f6fd0,#1d4e96);border-color:#5b93e8}
.danger{border-color:#7c3f4c;color:#ffb9c2}
input,select{background:#091524;color:var(--text);border:1px solid var(--line);border-radius:11px;padding:11px 12px;min-height:44px;outline:none;width:100%}
input:focus,select:focus{border-color:var(--blue);box-shadow:0 0 0 3px rgba(110,168,255,.18)}
.mono{font-family:ui-monospace,Consolas,monospace;direction:ltr;display:inline-block}
.muted{color:var(--muted)}
.small{font-size:12px}
.warn-t{color:var(--amber)}
.link{color:var(--blue);text-decoration:none}
.link:hover{text-decoration:underline}
.hidden{display:none!important}
.wrap{max-width:1220px;margin:auto;padding:16px 14px 110px}
.topbar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;background:rgba(10,19,33,.9);border:1px solid var(--line);border-radius:18px;padding:11px 15px}
.brand{display:flex;gap:12px;align-items:center;min-width:0}
.logo{width:46px;height:46px;flex:none;display:grid;place-items:center;border-radius:14px;background:linear-gradient(135deg,#0ea47a,#2f6fd0 60%,#7c5cff);font-size:23px;box-shadow:0 8px 22px rgba(20,90,160,.45)}
h1{font-size:18px;margin:0;line-height:1.4}
.grad-text{background:linear-gradient(90deg,var(--mint),var(--blue),var(--violet));-webkit-background-clip:text;background-clip:text;color:transparent}
.sub{color:var(--muted);font-size:12px}
.toolbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.live-badge{display:inline-flex;align-items:center;gap:7px;border:1px solid #1f6b4d;background:rgba(61,220,151,.10);color:#7cf2c0;border-radius:999px;padding:6px 12px;font-size:12.5px;font-weight:650;min-height:36px}
.pulse{width:9px;height:9px;border-radius:50%;background:var(--mint);animation:pulse 1.8s infinite}
@keyframes pulse{0%{box-shadow:0 0 0 0 rgba(61,220,151,.5)}70%{box-shadow:0 0 0 9px rgba(61,220,151,0)}100%{box-shadow:0 0 0 0 rgba(61,220,151,0)}}
.tabbar{display:flex;gap:7px;margin-top:12px;background:rgba(10,19,33,.92);border:1px solid var(--line);border-radius:16px;padding:7px;position:sticky;top:8px;z-index:8;backdrop-filter:blur(12px)}
.tab{flex:1;display:flex;flex-direction:column;align-items:center;gap:1px;border:1px solid transparent;background:transparent;border-radius:12px;padding:8px 4px;min-height:52px;color:var(--muted)}
.tab .tic{font-size:18px;line-height:1.2}
.tab .tlb{font-size:12px;font-weight:650}
.tab:hover:not(:disabled){transform:none;border-color:var(--line)}
.tab.active{background:linear-gradient(135deg,#1d4e96,#2f6fd0);color:#fff;border-color:#5b93e8;box-shadow:0 8px 20px rgba(20,80,160,.35)}
main{margin-top:14px}
.tab-panel{display:none}
.tab-panel.active{display:block;animation:fadeIn .22s ease}
@keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
.card{background:linear-gradient(165deg,var(--card2),var(--card));border:1px solid var(--line);border-radius:18px;padding:16px;box-shadow:var(--shadow);min-width:0;position:relative}
.section{margin-top:14px}
.section-title{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 11px}
.section-title h2,.section-head-row h2{font-size:16px;margin:0}
.section-head-row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:2px 0 12px;flex-wrap:wrap}
.sub-title{margin:16px 0 8px;font-size:13px;font-weight:700;color:var(--muted)}
.pill{display:inline-flex;align-items:center;padding:3px 10px;border:1px solid var(--line);border-radius:999px;color:var(--muted);font-size:12px;white-space:nowrap}
.pill.st-active{color:#7cf2c0;border-color:#1f6b4d;background:rgba(61,220,151,.10)}
.pill.st-candidate{color:#ffd28a;border-color:#7a5a1e;background:rgba(255,184,77,.10)}
.pill.st-dead{color:#ffb3bf;border-color:#7c3f4c;background:rgba(251,113,133,.10)}
.pill.st-unsupported{color:#aebdd2}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.grid2{display:grid;grid-template-columns:1fr;gap:12px}
.grid3{display:grid;grid-template-columns:1fr;gap:12px}
.kpis{grid-template-columns:1fr 1fr}
.kpi::before{content:"";position:absolute;inset:0 0 auto 0;height:3px;border-radius:18px 18px 0 0;background:var(--acc,var(--blue))}
.acc-green{--acc:var(--mint)}.acc-blue{--acc:var(--blue)}.acc-red{--acc:var(--red)}.acc-violet{--acc:var(--violet)}
.kpi-ico{font-size:19px}
.metric-label{color:var(--muted);font-size:12.5px}
.metric{font-size:24px;font-weight:800;margin:2px 0;line-height:1.35}
.metric.sm{font-size:19px}
.metric-note{color:var(--muted);font-size:11.5px}
.statusbar{border:1px solid var(--line);border-radius:14px;padding:11px 14px;background:rgba(16,33,57,.85);display:flex;gap:9px;align-items:center;flex-wrap:wrap;font-size:13px}
.dot{width:10px;height:10px;border-radius:50%;background:var(--mint);box-shadow:0 0 14px var(--mint);flex:none}
.spacer{flex:1}
.cd-track{height:4px;border-radius:99px;background:#16263e;overflow:hidden;margin:8px 2px 0}
.cd-fill{height:100%;width:100%;border-radius:99px;background:linear-gradient(90deg,var(--mint),var(--blue));transition:width 1s linear}
.controls-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px}
.controls-row select{width:auto}
.alerts{display:flex;flex-direction:column;gap:8px;margin-bottom:12px}
.alert{display:flex;align-items:center;justify-content:space-between;gap:10px;border-radius:13px;padding:11px 14px;font-size:13px;border:1px solid}
.alert.bad{border-color:#7c3f4c;background:rgba(251,113,133,.12);color:#ffc9d1}
.alert.warn{border-color:#7a5a1e;background:rgba(255,184,77,.10);color:#ffe1ae}
.alert .mini{flex:none}
.wf-strip{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}
.wf-chip{display:inline-flex;align-items:center;gap:7px;border-radius:999px;padding:8px 13px;font-size:12.5px;min-height:40px}
.wf-chip .wdot{width:9px;height:9px;border-radius:50%;flex:none}
.wd-ok{background:var(--mint)}.wd-bad{background:var(--red)}.wd-run{background:var(--amber)}.wd-mut{background:#64748b}
.chips{display:flex;gap:7px;flex-wrap:wrap;margin:8px 0 4px}
.chip{font-size:12px;color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:3px 10px;background:#0d1c31}
.chip b{color:var(--text)}
.chip.ok{border-color:#1f6b4d;color:#7cf2c0}.chip.ok b{color:#a9f7cf}
.chip.bad{border-color:#7c3f4c;color:#ffb3bf}.chip.bad b{color:#ffc9d1}
.bar{height:9px;border-radius:99px;background:#15263f;overflow:hidden;margin:8px 0 6px}
.bar-fill{height:100%;width:0;border-radius:99px;transition:width .7s ease}
.bar-fill.ok{background:linear-gradient(90deg,#1fae74,var(--mint))}
.bar-fill.violet{background:linear-gradient(90deg,#7c5cff,var(--violet))}
.donut-wrap{position:relative;width:168px;height:168px;margin:4px auto}
.donut{width:168px;height:168px}
.donut-center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none}
.donut-total{font-size:24px;font-weight:800;line-height:1.2}
.legend{display:flex;flex-direction:column;gap:5px;margin-top:6px}
.legend-row{display:flex;align-items:center;gap:8px;font-size:13px}
.ldot{width:11px;height:11px;border-radius:4px;flex:none}
.legend-row b{margin-right:auto}
.stack{display:flex;flex-direction:column;gap:9px}
.brow{display:grid;grid-template-columns:104px 1fr auto;gap:9px;align-items:center;font-size:12.5px}
.brow-name{font-weight:700;direction:ltr;text-align:right;font-family:ui-monospace,Consolas,monospace;font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.brow-track{height:9px;border-radius:99px;background:#15263f;overflow:hidden}
.brow-fill{height:100%;border-radius:99px;background:linear-gradient(90deg,#2f6fd0,var(--mint));transition:width .7s ease}
.brow-fill.lat-fast{background:linear-gradient(90deg,#1fae74,var(--mint))}
.brow-fill.lat-mid{background:linear-gradient(90deg,#2f6fd0,var(--blue))}
.brow-fill.lat-slow{background:linear-gradient(90deg,#d98a2b,var(--amber))}
.brow-fill.lat-vslow{background:linear-gradient(90deg,#e0526e,var(--red))}
.feed{display:flex;flex-direction:column;gap:8px}
.feed-item{display:flex;align-items:center;gap:9px;border:1px solid #1e3049;background:rgba(10,20,36,.55);border-radius:13px;padding:9px 11px;font-size:12.5px;flex-wrap:wrap}
.feed-item .fdot{width:9px;height:9px;border-radius:50%;flex:none}
.feed-item .fmain{flex:1;min-width:0}
.feed-item .ftime{color:var(--muted);font-size:11.5px;white-space:nowrap}
.lat-chip{border:1px solid var(--line);border-radius:999px;padding:1px 8px;font-size:11.5px;color:#9fd8ff;direction:ltr;white-space:nowrap}
.table-wrap{overflow:auto;border-radius:12px}
table{width:100%;border-collapse:collapse;min-width:400px}
th,td{text-align:right;padding:9px 8px;border-bottom:1px solid #1e3049;vertical-align:top}
th{color:var(--muted);font-size:12px;font-weight:650;white-space:nowrap}
td{font-size:13px}
.seg{display:flex;gap:7px;flex-wrap:wrap;margin:10px 0}
.seg-btn{border-radius:999px;padding:8px 16px;min-height:42px;font-size:13px}
.seg-btn.active{background:linear-gradient(135deg,#1d4e96,#2f6fd0);border-color:#5b93e8;color:#fff}
.cfg-row2{display:grid;grid-template-columns:1fr 1fr auto;gap:8px;margin-bottom:12px}
.cfg-head{display:none}
.cfg-list{display:flex;flex-direction:column;gap:10px;max-height:none}
.cfg-card{display:grid;gap:8px 12px;border:1px solid #1e3049;background:rgba(10,20,36,.6);border-radius:15px;padding:13px;grid-template-columns:1fr auto;grid-template-areas:"proto status" "source lat" "engines checks" "time time" "acts acts"}
.c-proto{grid-area:proto}.c-source{grid-area:source}.c-status{grid-area:status;justify-self:end}.c-lat{grid-area:lat;justify-self:end}.c-engines{grid-area:engines}.c-checks{grid-area:checks;justify-self:end}.c-time{grid-area:time}.c-acts{grid-area:acts}
.proto-cell{display:flex;flex-direction:column;line-height:1.5}
.proto-cell b{direction:ltr;text-align:right;font-family:ui-monospace,Consolas,monospace;font-size:14px}
.engs{display:flex;gap:5px;flex-wrap:wrap}
.eng{font-size:11px;border:1px solid var(--line);border-radius:8px;padding:2px 7px;color:var(--muted);direction:ltr}
.eng.pass{color:#7cf2c0;border-color:#1f6b4d}
.eng.fail{color:#ffb3bf;border-color:#7c3f4c}
.eng.error{color:#ffd28a;border-color:#7a5a1e}
.fail-streak{color:#ff9d5c;font-size:12px;margin-right:4px}
.row-acts{display:flex;gap:7px;flex-wrap:wrap}
.row-acts .mini{flex:1;min-height:44px}
.mini{padding:7px 12px;font-size:12.5px;border-radius:10px}
.mini.warn{border-color:#7a5a1e;color:#ffd28a}
.mini.danger{border-color:#7c3f4c;color:#ffb3bf}
.cfg-empty{border:1px dashed var(--line);border-radius:14px;padding:22px;text-align:center;color:var(--muted);font-size:13px}
.cfg-pager{display:flex;align-items:center;gap:9px;margin-top:13px;flex-wrap:wrap}
.cfg-pager button{flex:1;max-width:170px}
.op-row{display:flex;flex-direction:column;gap:9px;border:1px solid #1e3049;background:rgba(10,20,36,.55);border-radius:14px;padding:13px;margin-bottom:10px}
.op-row .op-txt b{display:block;font-size:14.5px}
.op-row .op-txt span{color:var(--muted);font-size:12.5px}
.op-row button{width:100%}
.gh-links{display:grid;grid-template-columns:1fr;gap:8px}
.gh-link{border:1px solid var(--line);border-radius:12px;padding:12px;color:var(--text);text-decoration:none;font-size:13px;background:rgba(10,20,36,.55);display:block}
.gh-link:hover{border-color:var(--blue)}
.admin-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 2px;border-bottom:1px solid #1e3049;font-size:13.5px}
.admin-form{display:flex;flex-direction:column;gap:8px;margin-top:14px}
.detail-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.detail-item{border:1px solid #1e3049;border-radius:12px;padding:9px 11px;background:rgba(10,20,36,.5);display:flex;flex-direction:column}
.detail-item span{font-size:11.5px;color:var(--muted)}
.detail-item b{color:var(--text);font-size:14px}
.sec-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:9px;font-size:13.5px}
.audit-item{display:flex;align-items:center;gap:9px;padding:9px 2px;border-bottom:1px solid #1e3049;font-size:12.5px;flex-wrap:wrap}
.audit-item .a-act{font-weight:700}
.audit-item .a-ip{font-family:ui-monospace,Consolas,monospace;direction:ltr;color:var(--muted);font-size:11.5px}
.wf-summary{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}
.wf-sum{border:1px solid var(--line);border-radius:12px;padding:9px 14px;font-size:13px;background:rgba(16,33,57,.7)}
.wf-cards{display:flex;flex-direction:column;gap:12px}
.wf-card h3{margin:0;font-size:15.5px}
.wf-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap}
.gh-open{color:var(--blue);text-decoration:none;font-size:12.5px;border:1px solid var(--line);border-radius:10px;padding:7px 11px;white-space:nowrap}
.gh-open:hover{border-color:var(--blue)}
.wf-latest{display:flex;align-items:center;gap:12px;margin-top:12px;border:1px solid #1e3049;background:rgba(10,20,36,.55);border-radius:13px;padding:11px 13px;flex-wrap:wrap}
.wf-badge{font-weight:800;font-size:13px;border-radius:999px;padding:6px 14px;border:1px solid var(--line);white-space:nowrap}
.wf-badge.ok{color:#7cf2c0;border-color:#1f6b4d;background:rgba(61,220,151,.12)}
.wf-badge.bad{color:#ffb3bf;border-color:#7c3f4c;background:rgba(251,113,133,.12)}
.wf-badge.run{color:#ffd28a;border-color:#7a5a1e;background:rgba(255,184,77,.12)}
.wf-badge.mut{color:var(--muted)}
.wf-meta{font-size:13px}
.wf-warn{margin-top:10px;border-radius:12px;padding:10px 13px;font-size:13px;border:1px solid}
.wf-warn.bad{border-color:#7c3f4c;background:rgba(251,113,133,.12);color:#ffc9d1}
.wf-warn.warn{border-color:#7a5a1e;background:rgba(255,184,77,.10);color:#ffe1ae}
.wf-hist{margin-top:12px;display:flex;flex-direction:column}
.wf-hist-title{font-size:12.5px;color:var(--muted);font-weight:700;margin-bottom:6px}
.wf-run{display:flex;align-items:center;gap:9px;padding:8px 2px;border-bottom:1px solid #1e3049;font-size:12.5px;flex-wrap:wrap}
.wf-run .wr-badge{font-size:11px;font-weight:750;border-radius:999px;padding:2px 9px;border:1px solid var(--line);white-space:nowrap}
.wr-badge.ok{color:#7cf2c0;border-color:#1f6b4d}.wr-badge.bad{color:#ffb3bf;border-color:#7c3f4c}.wr-badge.run{color:#ffd28a;border-color:#7a5a1e}.wr-badge.mut{color:var(--muted)}
.steps{margin:10px 0;padding-right:20px;display:flex;flex-direction:column;gap:9px;font-size:13.5px}
.login-shade{position:fixed;inset:0;background:rgba(3,7,14,.9);backdrop-filter:blur(8px);display:grid;place-items:center;padding:18px;z-index:30}
.login{width:min(430px,100%);padding:28px;background:linear-gradient(165deg,#13263f,#0c1828);border:1px solid var(--line);border-radius:22px;box-shadow:var(--shadow)}
.login h2{margin:0;font-size:20px;letter-spacing:.5px}
.login p{margin:16px 0 14px;color:var(--muted);font-size:13px}
.fld{display:flex;flex-direction:column;gap:6px;margin-bottom:12px;font-size:13px;color:var(--muted)}
.btn-block{width:100%}
.toast{position:fixed;bottom:96px;left:14px;right:14px;max-width:480px;margin:auto;padding:13px 17px;background:#172a47;border:1px solid var(--blue);border-radius:14px;box-shadow:var(--shadow);display:none;z-index:40;font-size:13.5px;text-align:center}
.toast.error{border-color:#a74f5b;color:#ffd5d9}
.foot{margin-top:20px;text-align:center}
::-webkit-scrollbar{width:9px;height:9px}
::-webkit-scrollbar-thumb{background:#2b4160;border-radius:99px}
::-webkit-scrollbar-track{background:#0a1424}
@media(min-width:700px){
.grid.kpis{grid-template-columns:repeat(4,1fr)}
.grid2{grid-template-columns:1fr 1fr}
.gh-links{grid-template-columns:1fr 1fr}
.admin-form{flex-direction:row}
.admin-form input{flex:1}
.op-row{flex-direction:row;align-items:center}
.op-row .op-txt{flex:1}
.op-row button{width:auto;min-width:150px}
.toast{left:20px;right:auto;margin:0;text-align:right}
}
@media(min-width:1000px){
.grid3{grid-template-columns:repeat(3,1fr)}
.wrap{padding-bottom:40px}
.tabbar{position:sticky;top:10px}
.tab{flex-direction:row;justify-content:center;gap:8px;min-height:46px;padding:9px 14px}
.tab .tlb{font-size:13.5px}
.cfg-head{display:grid;grid-template-columns:150px 150px 104px 176px 84px 84px 150px 196px;gap:12px;padding:0 13px 8px;color:var(--muted);font-size:12px;font-weight:650}
.cfg-card{grid-template-columns:150px 150px 104px 176px 84px 84px 150px 196px;grid-template-areas:"proto source status engines checks lat time acts";align-items:center;padding:12px 13px}
.c-status,.c-lat,.c-checks{justify-self:start}
.row-acts .mini{flex:none;min-height:38px}
}
@media(max-width:699px){
.tabbar{position:fixed;top:auto;bottom:0;left:0;right:0;border-radius:18px 18px 0 0;padding:7px 8px calc(7px + env(safe-area-inset-bottom));z-index:25;box-shadow:0 -10px 30px rgba(0,0,0,.5)}
.cfg-row2{grid-template-columns:1fr 1fr}
.cfg-row2 button{grid-column:1/-1}
}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style></head>
<body>
<div id="loginShade" class="login-shade"><form id="loginForm" class="login"><div class="brand"><div class="logo">⚡</div><div><h2>Z FILTER</h2><div class="sub">ورود امن به پنل عملیات</div></div></div><p>کلید پنل فقط برای ورود بررسی می‌شود و در مرورگر ذخیره نمی‌شود؛ نشست بعدی با کوکی امن و امضاشده انجام می‌شود.</p><label class="fld"><span>کلید دسترسی پنل</span><input id="keyInput" type="password" autocomplete="current-password" placeholder="کلید دسترسی پنل" required></label><button class="primary btn-block" type="submit">ورود به پنل</button><div id="loginError" class="small warn-t" style="margin-top:10px"></div></form></div>
<div class="wrap">
<header class="topbar"><div class="brand"><div class="logo">⚡</div><div><h1>Z FILTER <span class="grad-text">پنل عملیات</span></h1><div class="sub" id="clockNow">—</div></div></div><div class="toolbar"><span class="live-badge"><span class="pulse"></span>زنده</span><button id="logoutBtn" type="button">خروج امن</button></div></header>
<nav class="tabbar" role="tablist" aria-label="بخش‌های پنل">
<button type="button" role="tab" class="tab active" data-tab="dashboard" aria-selected="true"><span class="tic">🏠</span><span class="tlb">داشبورد</span></button>
<button type="button" role="tab" class="tab" data-tab="configs" aria-selected="false"><span class="tic">🔎</span><span class="tlb">کانفیگ‌ها</span></button>
<button type="button" role="tab" class="tab" data-tab="ops" aria-selected="false"><span class="tic">🛠</span><span class="tlb">عملیات</span></button>
<button type="button" role="tab" class="tab" data-tab="workflows" aria-selected="false"><span class="tic">▶️</span><span class="tlb">ورک‌فلوها</span></button>
<button type="button" role="tab" class="tab" data-tab="security" aria-selected="false"><span class="tic">🔐</span><span class="tlb">امنیت</span></button>
</nav>
<main>
<section class="tab-panel active" id="panel-dashboard" role="tabpanel">
<div id="dashAlerts" class="alerts hidden"></div>
<div id="wfStrip" class="wf-strip"></div>
<div class="statusbar"><span class="dot" id="connDot"></span><span id="statusText">در حال اتصال…</span><span class="spacer"></span><span id="updatedAt" class="pill">—</span></div>
<div class="cd-track"><div id="cdBar" class="cd-fill"></div></div>
<div class="controls-row"><label class="muted small">تازه‌سازی خودکار <select id="autoSel" style="width:auto;display:inline-block"><option value="0">خاموش</option><option value="15">۱۵ ثانیه</option><option value="30" selected>۳۰ ثانیه</option><option value="60">۱ دقیقه</option></select></label><button id="refreshBtn" type="button">↻ تازه‌سازی همین حالا</button><span id="cdText" class="muted small"></span></div>
<div class="grid kpis section">
<div class="card kpi acc-green"><div class="kpi-ico">✅</div><div class="metric-label">فعال آماده ارسال</div><div id="mReady" class="metric">—</div><div id="mReadySub" class="metric-note">—</div></div>
<div class="card kpi acc-blue"><div class="kpi-ico">🧪</div><div class="metric-label">در صف بررسی</div><div id="mPending" class="metric">—</div><div id="mPendingSub" class="metric-note">—</div></div>
<div class="card kpi acc-red"><div class="kpi-ico">💀</div><div class="metric-label">مرده</div><div id="mDead" class="metric">—</div><div class="metric-note">پس از شکست‌های تکراری موتورها</div></div>
<div class="card kpi acc-violet"><div class="kpi-ico">🗄️</div><div class="metric-label">کل رکوردهای D1</div><div id="mTotal" class="metric">—</div><div id="mTotalSub" class="metric-note">—</div></div>
</div>
<div class="grid2 section">
<div class="card"><div class="metric-label">🧪 آخرین دور تست کیفیت</div><div id="mTest" class="metric sm">—</div><div class="chips"><span class="chip ok">تازه‌فعال <b id="tActivated">—</b></span><span class="chip">فعال بازتست <b id="tRechecked">—</b></span><span class="chip bad">خارج‌شده <b id="tDeactivated">—</b></span></div><div id="mTestNote" class="metric-note">—</div></div>
<div class="card"><div class="metric-label">📡 آخرین برداشت منابع</div><div id="mHarvest" class="metric sm">—</div><div id="mHarvestNote" class="metric-note">—</div><div id="harvestSrcMini" class="metric-note" style="margin-top:6px"></div></div>
<div class="card"><div class="metric-label">👥 بازخورد کاربران</div><div id="mVotes" class="metric sm">—</div><div class="bar"><div id="votesFill" class="bar-fill ok"></div></div><div id="mVotesNote" class="metric-note">—</div></div>
<div class="card"><div class="metric-label">🗂 شاخص KV</div><div id="mKv" class="metric sm">—</div><div class="bar"><div id="kvFill" class="bar-fill violet"></div></div><div id="mKvNote" class="metric-note">سقف ۵۰۰۰ · شاخص قدیمی، آمار اصلی از D1 است</div></div>
</div>
<div class="grid3 section">
<section class="card"><div class="section-title"><h2>🍩 توزیع وضعیت‌ها</h2></div><div class="donut-wrap"><svg id="donutSvg" viewBox="0 0 100 100" class="donut"></svg><div class="donut-center"><div id="donutTotal" class="donut-total">—</div><div class="metric-note">کل کانفیگ</div></div></div><div id="donutLegend" class="legend"></div></section>
<section class="card"><div class="section-title"><h2>🔌 پروتکل‌ها</h2><span id="protoCount" class="pill">—</span></div><div id="protoRows" class="stack"><div class="muted small">در حال بارگذاری…</div></div></section>
<section class="card"><div class="section-title"><h2>⏱ تأخیر فعال‌ها</h2><span id="latCount" class="pill">—</span></div><div id="latAvg" class="metric sm">—</div><div id="latNote" class="metric-note">—</div><div id="latBuckets" class="stack" style="margin-top:10px"></div></section>
</div>
<section class="card section"><div class="section-title"><h2>🛰 فعالیت زنده موتورها</h2><span class="pill">آخرین بررسی‌ها</span></div><div id="feedRows" class="feed"><div class="muted small">هنوز داده‌ای نیست</div></div></section>
</section>
<section class="tab-panel" id="panel-configs" role="tabpanel">
<section class="card">
<div class="section-title"><h2>🔎 کاوشگر کانفیگ‌ها</h2><span id="cfgInfo" class="pill">—</span></div>
<input id="cfgSearch" type="search" placeholder="جست‌وجو: هش، منبع، کشور، پروتکل…" autocomplete="off">
<div id="cfgStatusChips" class="seg">
<button type="button" class="seg-btn active" data-cfgstatus="all">همه</button>
<button type="button" class="seg-btn" data-cfgstatus="active">✅ فعال</button>
<button type="button" class="seg-btn" data-cfgstatus="candidate">🧪 در صف</button>
<button type="button" class="seg-btn" data-cfgstatus="dead">💀 مرده</button>
</div>
<div class="cfg-row2"><select id="cfgProto" aria-label="پروتکل"><option value="all">همه پروتکل‌ها</option></select><select id="cfgSort" aria-label="مرتب‌سازی"><option value="recent">🕘 آخرین بررسی</option><option value="newest">🆕 جدیدترین</option><option value="latency">⚡ سریع‌ترین</option><option value="checks">🔁 بیشترین بررسی</option></select><button id="cfgReload" type="button">اعمال فیلتر</button></div>
<div class="cfg-head"><span>پروتکل / کشور</span><span>منبع</span><span>وضعیت</span><span>موتورها</span><span>چک‌ها</span><span>تأخیر</span><span>آخرین بررسی</span><span>عملیات</span></div>
<div id="cfgList" class="cfg-list"><div class="cfg-empty">پس از ورود، لیست کانفیگ‌ها اینجا بارگذاری می‌شود</div></div>
<div class="cfg-pager"><button id="cfgPrev" type="button">‹ قبلی</button><span id="cfgPageInfo" class="muted small">—</span><button id="cfgNext" type="button">بعدی ›</button></div>
<p class="muted small">دکمه کپی، لینک کامل کانفیگ را در کلیپ‌بورد می‌گذارد.</p>
</section>
</section>
<section class="tab-panel" id="panel-ops" role="tabpanel">
<section class="card"><div class="section-title"><h2>📤 انتشار در کانال</h2></div>
<div class="op-row"><div class="op-txt"><b>پست کانفیگ در کانال</b><span>یک پست تازه از کانفیگ‌های فعال و تأییدشده در کانال منتشر می‌کند.</span></div><button id="postBtn" class="primary" type="button">📤 انتشار پست</button></div>
<div class="op-row"><div class="op-txt"><b>انتشار پست معرفی</b><span>پست معرفی کانال و ربات؛ حداکثر هر ۷ روز یک‌بار.</span></div><button id="promoBtn" type="button">✨ انتشار معرفی</button></div>
</section>
<section class="card section"><div class="section-title"><h2>🔄 همگام‌سازی و برداشت</h2></div>
<div class="op-row"><div class="op-txt"><b>برداشت از منابع</b><span>منبع‌های عمومی را می‌خواند و کانفیگ‌های تازه را وارد صف تست کیفیت می‌کند.</span></div><button id="harvestBtn" type="button">📥 برداشت منابع</button></div>
<div class="op-row"><div class="op-txt"><b>همگام‌سازی فعال‌ها با ربات</b><span>کانفیگ‌های فعال D1 را در مخزن آماده ارسال ربات می‌نویسد.</span></div><button id="syncBtn" type="button">🔄 همگام‌سازی</button></div>
</section>
<section class="card section"><div class="section-title"><h2>🧹 نگهداری</h2></div>
<div class="op-row"><div class="op-txt"><b>تازه‌سازی راهنماها</b><span>پست‌های آموزشی کانال را درجا با متن و دکمه‌های فعلی ویرایش می‌کند.</span></div><button id="guidesBtn" type="button">📚 تازه‌سازی راهنماها</button></div>
<div class="op-row"><div class="op-txt"><b>ثبت پست‌های فعلی (ضدتکرار)</b><span>هش پست‌های موجود کانال را ثبت می‌کند تا پست تکراری ساخته نشود.</span></div><button id="seedBtn" type="button">🧹 ثبت پست‌ها</button></div>
</section>
<section class="card section"><div class="section-title"><h2>📚 منابع</h2><span id="sourceCount" class="pill">—</span></div>
<div class="sub-title" style="margin-top:0">📡 برداشت اخیر</div><div class="table-wrap"><table><thead><tr><th>منبع</th><th>معتبر</th><th>استخراج‌شده</th><th>بازده</th></tr></thead><tbody id="sourceRows"><tr><td colspan="4" class="muted">هنوز گزارشی نیست</td></tr></tbody></table></div>
<div class="sub-title">🏆 برترین منابع در D1</div><div id="srcTopRows" class="stack"><div class="muted small">—</div></div>
<div class="sub-title">🔗 لینک‌های گیت‌هاب</div><div class="gh-links"><a class="gh-link" href="https://github.com/omidabaspoor/zfilter/actions/workflows/quality-runner.yml" target="_blank" rel="noopener">🧪 تست کاندیدها · Quality Probe</a><a class="gh-link" href="https://github.com/omidabaspoor/zfilter/actions/workflows/active-recheck.yml" target="_blank" rel="noopener">♻️ بازآزمایی فعال‌ها · Active Recheck</a><a class="gh-link" href="https://github.com/omidabaspoor/zfilter/actions/workflows/deploy-worker.yml" target="_blank" rel="noopener">🚀 دیپلوی · Deploy Worker</a><a class="gh-link" href="https://github.com/omidabaspoor/zfilter/actions" target="_blank" rel="noopener">📋 همه اجراهای Actions</a></div>
</section>
</section>
<section class="tab-panel" id="panel-workflows" role="tabpanel">
<div class="section-head-row"><h2>▶️ وضعیت اجرای ورک‌فلوها</h2><button id="wfRefreshBtn" type="button">↻ بارگذاری مجدد</button></div>
<div id="wfError" class="alerts hidden"></div>
<div id="wfSetup" class="card">
<h3 style="margin:0 0 6px">🔌 اتصال پنل به GitHub Actions</h3>
<p class="muted" style="margin:0">برای اینکه پنل وضعیت واقعی اجرای ورک‌فلوها را نشان دهد (موفق، ناموفق، زمان و مدت اجرا)، یک توکن فقط‌خواندنی گیت‌هاب لازم است:</p>
<ol class="steps">
<li>توکن بساز: <a class="link" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">صفحه ساخت Fine-grained token</a> ← ریپوی <b class="mono">zfilter</b> ← پرمیشن <b>Actions: Read-only</b> ← انقضا مثلاً ۹۰ روز</li>
<li>توکن را در کلادفلر به‌عنوان Secret با نام <b class="mono">GITHUB_READ_TOKEN</b> به ورکر <b class="mono">zfilter-bot</b> اضافه کن: Workers &amp; Pages ← zfilter-bot ← Settings ← Variables and Secrets</li>
<li>یا توکن را همین‌جا برای من بفرست تا ست کنم؛ بعد از ست شدن بدون دیپلوی مجدد همین‌جا فعال می‌شود.</li>
</ol>
<p class="muted small">تا وقتی متصل نشده، پنل از روی زمان آخرین تست و برداشت، توقف احتمالی را در داشبورد هشدار می‌دهد.</p>
</div>
<div id="wfSummary" class="wf-summary"></div>
<div id="wfCards" class="wf-cards"></div>
</section>
<section class="tab-panel" id="panel-security" role="tabpanel">
<section class="card"><div class="section-title"><h2>🔐 امنیت پنل</h2></div>
<ul class="sec-list">
<li>🍪 ورود با کوکی <b>HttpOnly</b> و امضای HMAC انجام می‌شود؛ کلید پنل در مرورگر ذخیره نمی‌شود.</li>
<li>🚫 بعد از ۱۰ تلاش ناموفق در ۱۵ دقیقه، آن IP به مدت ۱۵ دقیقه قفل می‌شود.</li>
<li>🛡 هدرهای امنیتی (CSP، HSTS و ضدفریم) روی پنل فعال است و همه درخواست‌ها فقط به همین دامنه می‌روند.</li>
<li>🧾 همه عملیات مدیر (ورود، پست، حذف کانفیگ و…) در گزارش فعالیت پایین ثبت می‌شود.</li>
</ul>
<div style="margin-top:14px"><button id="logoutBtnSec" type="button" class="danger">خروج امن از پنل</button></div>
</section>
<section class="card section"><div class="section-title"><h2>👥 مدیران ربات</h2><span id="adminCount" class="pill">—</span></div><div id="adminRows" class="muted small">در حال بارگذاری…</div><form id="adminForm" class="admin-form"><input id="adminInput" placeholder="@username یا شناسه عددی" autocomplete="off"><button class="primary" type="submit">افزودن مدیر</button></form><p class="muted small">مدیرهای ثابت داخل کد قابل حذف نیستند.</p></section>
<section class="card section"><div class="section-title"><h2>🧾 گزارش فعالیت مدیر</h2><span class="pill">آخرین رویدادها</span></div><div id="auditRows" class="muted small">هنوز رویدادی ثبت نشده است</div></section>
<section class="card section"><div class="section-title"><h2>📈 نبض سیستم</h2></div><div id="details" class="detail-grid muted small">—</div></section>
</section>
</main>
<footer class="foot muted small">Z Filter Bot · Worker روی Cloudflare · داده‌ها زنده از D1 و KV خوانده می‌شوند · <a class="link" href="https://t.me/Zfilterng" target="_blank" rel="noopener">کانال</a> · <a class="link" href="https://t.me/zfilterngbot" target="_blank" rel="noopener">ربات</a></footer>
</div><div id="toast" class="toast" role="status"></div>
<script>
(function(){
const $=function(id){return document.getElementById(id)};
function storeGet(k){try{return sessionStorage.getItem(k)}catch(e){return null}}
function storeSet(k,v){try{sessionStorage.setItem(k,v)}catch(e){}}
function storeDel(k){try{sessionStorage.removeItem(k)}catch(e){}}
let busy=false,loggedIn=false,cfgLoaded=false,currentTab='dashboard';
let autoSec=30,cdLeft=30,lastStats=null,wfData=null,wfLoading=false,wfFetchedAt=0;
const cfg={status:'all',protocol:'all',q:'',sort:'recent',offset:0,limit:20,total:0,loading:false,byHash:{}};
const STATUS_META={active:['فعال','#3ddc97'],candidate:['در صف بررسی','#ffb84d'],dead:['مرده','#fb7185'],unsupported:['پشتیبانی‌نشده','#64748b']};
const ACTION_FA={login:'ورود موفق',logout:'خروج',harvest:'برداشت منابع',sync_ready:'همگام‌سازی فعال‌ها',post:'پست کانفیگ در کانال',refresh_guides:'تازه‌سازی راهنماها',promo:'انتشار معرفی',seed:'ثبت پست‌های فعلی',add_admin:'افزودن مدیر',remove_admin:'حذف مدیر',config_status:'تغییر وضعیت کانفیگ',config_delete:'حذف کانفیگ'};
const WF_TITLES=[['quality-runner','تست کاندیدها · Quality Probe','تست کاندیدها'],['active-recheck','بازآزمایی فعال‌ها · Active Recheck','بازآزمایی فعال‌ها'],['deploy-worker','دیپلوی ورکر · Deploy Worker','دیپلوی']];
const WF_STALE={'quality-runner.yml':75*60,'active-recheck.yml':210*60};
function toast(text,error){const t=$('toast');t.textContent=text;t.className='toast'+(error?' error':'');t.style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(function(){t.style.display='none'},5200)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function num(n){return new Intl.NumberFormat('fa-IR').format(Number(n)||0)}
function pct(a,b){if(!Number(b))return 0;return Math.round(Number(a)/Number(b)*100)}
function ago(ts){if(!ts)return 'ثبت نشده';const sec=Math.max(0,Math.floor(Date.now()/1000)-Number(ts));if(sec<60)return 'همین الان';if(sec<3600)return num(Math.floor(sec/60))+' دقیقه پیش';if(sec<86400)return num(Math.floor(sec/3600))+' ساعت پیش';return num(Math.floor(sec/86400))+' روز پیش'}
function dt(ts){if(!ts)return '—';try{return new Intl.DateTimeFormat('fa-IR',{timeZone:'Asia/Tehran',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(Number(ts)*1000))}catch(e){return '—'}}
function agoIso(iso){const ms=Date.parse(iso||'');return ms?ago(Math.floor(ms/1000)):'—'}
function dtIso(iso){const ms=Date.parse(iso||'');return ms?dt(Math.floor(ms/1000)):'—'}
function clock(){try{$('clockNow').textContent=new Intl.DateTimeFormat('fa-IR',{timeZone:'Asia/Tehran',weekday:'short',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(new Date())+' · تهران'}catch(e){}}
async function api(path,body){const opt={method:body?'POST':'GET',headers:{'X-Admin-Request':'1'}};if(body){opt.headers['Content-Type']='application/json';opt.body=JSON.stringify(body)}const r=await fetch(path,opt);let d={};try{d=await r.json()}catch(e){}if(!r.ok){const err=new Error(d.error||('HTTP '+r.status));err.code=d.error||'';err.retryAfterSec=d.retryAfterSec||0;throw err}return d}
function logged(on){loggedIn=on;$('loginShade').classList.toggle('hidden',on);if(on){cdLeft=autoSec;updateCd()}}
function showTab(name,scrollTop){
const valid=['dashboard','configs','ops','workflows','security'];
if(!valid.includes(name))name='dashboard';
currentTab=name;
document.querySelectorAll('.tab-panel').forEach(function(pn){pn.classList.toggle('active',pn.id==='panel-'+name)});
document.querySelectorAll('.tabbar .tab').forEach(function(b){const on=b.dataset.tab===name;b.classList.toggle('active',on);b.setAttribute('aria-selected',on?'true':'false')});
storeSet('zf_admin_tab',name);
if(name==='workflows')loadWorkflows(false);
if(name==='configs'&&!cfgLoaded){cfgLoaded=true;loadConfigs()}
if(scrollTop!==false)window.scrollTo(0,0);
}
function pill(status){const m=STATUS_META[status]||[status||'—',''];return '<span class="pill st-'+esc(status||'')+'">'+esc(m[0])+'</span>'}
function eng(label,state,passes){const s=state||'—';const cls=(s==='pass')?'pass':(s==='fail')?'fail':(s==='error')?'error':'';return '<span class="eng '+cls+'" title="'+esc(label)+' = '+esc(s)+'">'+label+' '+esc(s)+' ×'+num(passes||0)+'</span>'}
function barRow(name,fillClass,p,w,extra){return '<div class="brow"><span class="brow-name">'+esc(name)+'</span><div class="brow-track"><div class="brow-fill '+fillClass+'" style="width:'+Math.max(0,Math.min(100,p))+'%"></div></div><span class="muted small">'+extra+'</span></div>'}
function renderDonut(q){
const segs=[['candidate',num(q.candidate),'#6ea8ff','در صف بررسی'],['active',num(q.active),'#3ddc97','فعال'],['dead',num(q.dead),'#fb7185','مرده'],['unsupported',num(q.unsupported),'#64748b','پشتیبانی‌نشده']];
const total=segs.reduce(function(a,x){return a+Number(x[1].replace(/[^\d]/g,''))},0)||Number(q.total)||0;
const C=2*Math.PI*34;let start=0,svg='<circle cx="50" cy="50" r="34" fill="none" stroke="#16263e" stroke-width="11"/>';
segs.forEach(function(x){const v=pct(x[1],total);if(v>0){const len=Math.max(1.2,C*v/100-1.1);svg+='<circle cx="50" cy="50" r="34" fill="none" stroke="'+x[2]+'" stroke-width="11" stroke-dasharray="'+len.toFixed(2)+' '+(C-len).toFixed(2)+'" stroke-dashoffset="'+(-start).toFixed(2)+'" transform="rotate(-90 50 50)"/>';start+=C*v/100}});
$('donutSvg').innerHTML=svg;$('donutTotal').textContent=num(total);
$('donutLegend').innerHTML=segs.map(function(x){return '<div class="legend-row"><span class="ldot" style="background:'+x[2]+'"></span><span>'+x[3]+'</span><b>'+num(x[1])+' · '+num(pct(x[1],total))+'٪</b></div>'}).join('');
}
function fillProtoSelect(list){const sel=$('cfgProto');const cur=sel.value;const known={};for(let i=0;i<sel.options.length;i++)known[sel.options[i].value]=1;list.forEach(function(p){if(p&&!known[p]){const o=document.createElement('option');o.value=p;o.textContent=p;sel.appendChild(o);known[p]=1}});sel.value=cur||'all'}
function renderProtocols(dash){
if(!dash||!dash.byProtocol){$('protoRows').innerHTML='<div class="muted small">داده‌ای نیست</div>';return}
const rows=dash.byProtocol;const max=Math.max.apply(null,rows.map(function(r){return r.total}).concat([1]));
$('protoCount').textContent=num(rows.length)+' پروتکل';fillProtoSelect(rows.map(function(r){return r.protocol}));
$('protoRows').innerHTML=rows.slice(0,9).map(function(r){return barRow(r.protocol,'',pct(r.total,max),num(r.active)+' فعال از '+num(r.total))}).join('')||'<div class="muted small">—</div>';
}
function renderLatency(dash){
const lat=dash&&dash.latency,buc=dash&&dash.buckets;
if(!lat||!lat.n){$('latAvg').textContent='—';$('latNote').textContent='هنوز تأخیر کانفیگ فعالی ثبت نشده';$('latCount').textContent='—';$('latBuckets').innerHTML='';return}
$('latAvg').innerHTML=num(lat.avg)+' <small class="muted" style="font-size:13px">میلی‌ثانیه میانگین</small>';
$('latNote').textContent='کمینه '+num(lat.min)+' · بیشینه '+num(lat.max)+' میلی‌ثانیه';
$('latCount').textContent=num(lat.n)+' کانفیگ فعال';
if(buc){const items=[['زیر ۳۰۰ms','lat-fast',buc.fast],['۳۰۰ms تا ۱s','lat-mid',buc.mid],['۱ تا ۳ ثانیه','lat-slow',buc.slow],['بالای ۳ ثانیه','lat-vslow',buc.vslow]];const mx=Math.max.apply(null,items.map(function(x){return x[2]}).concat([1]));
$('latBuckets').innerHTML=items.map(function(x){return barRow(x[0],x[1],pct(x[2],mx),num(x[2]))}).join('')}
}
function feedDot(status){const m=STATUS_META[status];return m?m[1]:'#64748b'}
function renderFeed(dash){
const rows=(dash&&dash.recent)||[];
$('feedRows').innerHTML=rows.length?rows.map(function(r){const lat=r.last_latency_ms!=null?'<span class="lat-chip">'+num(r.last_latency_ms)+'ms</span>':'';const reason=r.last_reason?'<span class="muted small" style="direction:ltr;display:inline-block">'+esc(r.last_reason)+'</span>':'';return '<div class="feed-item"><span class="fdot" style="background:'+feedDot(r.status)+'"></span><div class="fmain"><b class="mono">'+esc(r.protocol||'?')+'</b> '+esc(r.country||'')+' <span class="muted small">'+esc(r.source||'')+'</span> '+pill(r.status)+' '+lat+' '+reason+'</div><span class="ftime" title="'+esc(dt(r.last_checked_at))+'">'+esc(ago(r.last_checked_at))+'</span></div>'}).join(''):'<div class="muted small">هنوز بررسی‌ای ثبت نشده</div>';
}
function renderSourcesTop(dash){
const rows=(dash&&dash.sources)||[];
if(!rows.length){$('srcTopRows').innerHTML='<div class="muted small">—</div>';return}
const max=Math.max.apply(null,rows.map(function(r){return r.total}).concat([1]));
$('srcTopRows').innerHTML=rows.slice(0,7).map(function(r){return barRow(r.source,'',pct(r.total,max),num(r.active)+' فعال / '+num(r.total)+' کل')}).join('');
}
function renderHarvestSources(sources){
$('sourceCount').textContent=num((sources||[]).length)+' منبع اخیر';
if(!sources||!sources.length){$('sourceRows').innerHTML='<tr><td colspan="4" class="muted">هنوز گزارشی نیست</td></tr>';return}
$('sourceRows').innerHTML=sources.map(function(x){const w=x.extracted?pct(x.valid,x.extracted):0;return '<tr><td>'+esc(x.name)+'</td><td>'+num(x.valid)+'</td><td>'+num(x.extracted)+'</td><td style="min-width:90px"><div class="bar" style="margin:4px 0"><div class="bar-fill ok" style="width:'+w+'%"></div></div><span class="muted small">'+num(w)+'٪</span></td></tr>'}).join('');
}
function renderAudit(list){
const rows=list||[];
if(!rows.length){$('auditRows').textContent='هنوز رویدادی ثبت نشده است';return}
$('auditRows').innerHTML=rows.map(function(a){const label=ACTION_FA[a.action]||a.action||'رویداد';return '<div class="audit-item"><span class="a-act">'+esc(label)+'</span><span class="a-ip">'+esc(a.ip||'')+'</span><span class="spacer"></span><span class="muted" title="'+esc(dt(a.at))+'">'+esc(ago(a.at))+'</span></div>'}).join('');
}
function detailItems(list){return list.map(function(x){return '<div class="detail-item"><span>'+esc(x[0])+'</span><b>'+esc(x[1])+'</b></div>'}).join('')}
function wfTitleFor(path){for(let i=0;i<WF_TITLES.length;i++){if(path.indexOf(WF_TITLES[i][0])>=0)return WF_TITLES[i]}return['',path,path]}
function wfBadge(run){
if(!run)return{t:'—',c:'mut',dot:'wd-mut'};
if(run.status!=='completed')return run.status==='in_progress'?{t:'⏳ در حال اجرا',c:'run',dot:'wd-run'}:{t:'در صف اجرا',c:'mut',dot:'wd-run'};
if(run.conclusion==='success')return{t:'✅ موفق',c:'ok',dot:'wd-ok'};
if(run.conclusion==='failure')return{t:'❌ ناموفق',c:'bad',dot:'wd-bad'};
if(run.conclusion==='timed_out')return{t:'⏰ تایم‌اوت',c:'bad',dot:'wd-bad'};
if(run.conclusion==='cancelled')return{t:'🚫 لغوشده',c:'bad',dot:'wd-bad'};
return{t:run.conclusion||run.status,c:'mut',dot:'wd-mut'};
}
function wfDuration(run){
if(!run||!run.createdAt||!run.updatedAt)return '—';
const sec=Math.round((Date.parse(run.updatedAt)-Date.parse(run.createdAt))/1000);
if(!isFinite(sec)||sec<0)return '—';
if(sec<60)return num(sec)+' ثانیه';
return num(Math.floor(sec/60))+' دقیقه و '+num(sec%60)+' ثانیه';
}
function wfStaleSecLeft(wf){
const key=wf.path.split('/').pop();const limit=WF_STALE[key];if(!limit)return 0;
const latest=wf.runs&&wf.runs[0];if(!latest)return limit;
const age=Math.floor(Date.now()/1000)-Math.floor(Date.parse(latest.createdAt||'')/1000);
return isFinite(age)?limit-age:0;
}
function buildAlerts(){
const box=$('dashAlerts');const out=[];const s=lastStats;
if(s){
const now=Math.floor(Date.now()/1000);const lt=s.lastTest,lh=s.lastHarvest;
if(!lt)out.push(['warn','هنوز هیچ تست کیفیتی ثبت نشده است؛ اجرای Quality Probe را از تب ورک‌فلوها بررسی کن.']);
else if(now-Number(lt.at||0)>45*60)out.push(['bad','بیش از ۴۵ دقیقه از آخرین تست کیفیت گذشته است؛ احتمالاً اجرای Quality Probe متوقف شده است.']);
if(!lh)out.push(['warn','هنوز برداشتی از منابع ثبت نشده است.']);
else if(now-Number(lh.at||0)>30*60)out.push(['bad','بیش از ۳۰ دقیقه از آخرین برداشت منابع گذشته است؛ کرون ورکر یا برداشت را بررسی کن.']);
}
if(wfData&&wfData.configured&&!wfData.error){
(wfData.workflows||[]).forEach(function(wf){
const latest=wf.runs&&wf.runs[0];const title=wfTitleFor(wf.path)[1];
if(latest&&latest.status==='completed'&&latest.conclusion&&latest.conclusion!=='success')out.push(['bad','آخرین اجرای «'+title+'» ناموفق بوده است ('+esc(agoIso(latest.createdAt))+'). جزئیات در تب ورک‌فلوها.']);
else if(wfStaleSecLeft(wf)<0)out.push(['bad','اجرای اخیر «'+title+'» گذشته از مهلت مورد انتظار است؛ احتمالاً کرون یا زمان‌بندی متوقف شده است.']);
});
}
box.innerHTML=out.map(function(a){return '<div class="alert '+a[0]+'"><span>'+a[1]+'</span><button type="button" class="mini" data-goto="workflows">ورک‌فلوها</button></div>'}).join('');
box.classList.toggle('hidden',!out.length);
}
function renderWfStrip(){
const strip=$('wfStrip');
if(!loggedIn){strip.innerHTML='';return}
if(!wfData){strip.innerHTML='<button type="button" class="wf-chip" data-goto="workflows"><span class="wdot wd-mut"></span>وضعیت ورک‌فلوها: در حال خواندن…</button>';return}
if(!wfData.configured){strip.innerHTML='<button type="button" class="wf-chip" data-goto="workflows"><span class="wdot wd-mut"></span>▶️ ورک‌فلوها متصل نیستند — برای فعال‌سازی کلیک کن</button>';return}
if(wfData.error){strip.innerHTML='<button type="button" class="wf-chip" data-goto="workflows"><span class="wdot wd-bad"></span>خطا در خواندن وضعیت گیت‌هاب</button>';return}
strip.innerHTML=(wfData.workflows||[]).map(function(wf){
const latest=wf.runs&&wf.runs[0];const b=wfBadge(latest);const short=wfTitleFor(wf.path)[2];
const when=latest?agoIso(latest.createdAt):'بدون اجرا';
return '<button type="button" class="wf-chip" data-goto="workflows"><span class="wdot '+b.dot+'"></span>'+esc(short)+' · '+esc(b.t)+' · '+esc(when)+'</button>';
}).join('');
}
function eventFa(ev){
if(ev==='schedule')return 'زمان‌بندی خودکار';
if(ev==='workflow_dispatch')return 'اجرای دستی';
if(ev==='push')return 'پوش کد';
return ev||'—';
}
function renderWorkflows(){
const setup=$('wfSetup'),cards=$('wfCards'),summary=$('wfSummary'),errBox=$('wfError');
if(!wfData){setup.classList.add('hidden');summary.innerHTML='';cards.innerHTML='<div class="card muted small">در حال خواندن وضعیت گیت‌هاب…</div>';errBox.classList.add('hidden');return}
if(!wfData.configured){setup.classList.remove('hidden');summary.innerHTML='';cards.innerHTML='';errBox.classList.add('hidden');return}
setup.classList.add('hidden');
if(wfData.error){errBox.innerHTML='<div class="alert bad"><span>خواندن وضعیت از گیت‌هاب ناموفق بود. توکن GITHUB_READ_TOKEN را بررسی کن (دسترسی Actions فقط‌خواندنی و انقضای آن).</span></div>';errBox.classList.remove('hidden')}
else errBox.classList.add('hidden');
const wfs=wfData.workflows||[];
let okN=0,badN=0,runN=0;
wfs.forEach(function(wf){const b=wfBadge(wf.runs&&wf.runs[0]);if(b.c==='ok')okN++;else if(b.c==='bad')badN++;else if(b.c==='run')runN++});
summary.innerHTML='<span class="wf-sum">✅ آخرین اجرای موفق: <b>'+num(okN)+'</b></span><span class="wf-sum">❌ ناموفق اخیر: <b>'+num(badN)+'</b></span><span class="wf-sum">⏳ در حال اجرا: <b>'+num(runN)+'</b></span><span class="wf-sum muted">به‌روزرسانی داده: '+esc(dt(Math.floor((wfData.fetchedAt||Date.now())/1000)))+'</span>';
cards.innerHTML=wfs.map(function(wf){
const title=wfTitleFor(wf.path)[1];const latest=wf.runs&&wf.runs[0];const b=wfBadge(latest);
const file=wf.path.split('/').pop();
let warnHtml='';
if(latest&&latest.status==='completed'&&latest.conclusion&&latest.conclusion!=='success')warnHtml='<div class="wf-warn bad">⚠️ آخرین اجرا ناموفق بوده است. لاگ اجرا را در گیت‌هاب ببین و بعد از رفع مشکل دوباره اجرا کن.</div>';
else if(wfStaleSecLeft(wf)<0)warnHtml='<div class="wf-warn warn">⚠️ خیلی وقت است این ورک‌فلو اجرا نشده است؛ کرون ساعتی/زمان‌بندی را بررسی کن.</div>';
const latestHtml=latest?'<div class="wf-latest"><span class="wf-badge '+b.c+'">'+esc(b.t)+'</span><div class="wf-meta"><div>آخرین اجرا: <b>'+esc(agoIso(latest.createdAt))+'</b> <span class="muted">('+esc(dtIso(latest.createdAt))+' تهران)</span></div><div class="muted small">مدت: '+esc(wfDuration(latest))+' · شاخه: '+esc(latest.branch||'—')+' · توسط: '+esc(latest.actor||'—')+' · رویداد: '+esc(eventFa(latest.event))+'</div></div></div>'+warnHtml:'<div class="muted small" style="margin-top:10px">هنوز اجرایی برای این ورک‌فلو ثبت نشده است.</div>';
const hist=(wf.runs||[]).map(function(r){
const rb=wfBadge(r);
return '<div class="wf-run"><span class="wr-badge '+rb.c+'">'+esc(rb.t)+'</span><span>'+esc(dtIso(r.createdAt))+'</span><span class="muted small">'+esc(agoIso(r.createdAt))+' · '+esc(wfDuration(r))+'</span><span class="spacer"></span>'+(r.htmlUrl?'<a class="link" href="'+esc(r.htmlUrl)+'" target="_blank" rel="noopener">مشاهده اجرا ↗</a>':'')+'</div>';
}).join('');
return '<article class="card wf-card"><div class="wf-head"><div><h3>'+esc(title)+'</h3><div class="mono muted small">'+esc(wf.path)+'</div></div><a class="gh-open" href="https://github.com/omidabaspoor/zfilter/actions/workflows/'+esc(file)+'" target="_blank" rel="noopener">همه اجراها در گیت‌هاب ↗</a></div>'+latestHtml+(hist?'<div class="wf-hist"><div class="wf-hist-title">اجراهای اخیر</div>'+hist+'</div>':'')+'</article>';
}).join('')||'<div class="card muted small">داده‌ای از گیت‌هاب برنگشت.</div>';
}
async function loadWorkflows(force){
if(!loggedIn||wfLoading)return;
if(wfData&&!force&&Date.now()-wfFetchedAt<50000){renderWfStrip();if(currentTab==='workflows')renderWorkflows();return}
wfLoading=true;
try{wfData=await api('/admin/api/workflows');wfFetchedAt=Date.now()}
catch(e){wfData={configured:true,error:'github_fetch_failed',workflows:[]};wfFetchedAt=Date.now()}
finally{wfLoading=false}
renderWfStrip();buildAlerts();
if(currentTab==='workflows')renderWorkflows();
}
function renderStatus(d){
const s=d.stats||{},q=s.quality||{},dash=s.dashboard||null,due=dash&&dash.due;
lastStats=s;
logged(true);
const dot=$('connDot');dot.style.background='';dot.style.boxShadow='';
$('statusText').textContent='متصل و زنده · '+(d.worker||'Worker')+' · '+num(q.checks||0)+' بررسی تجمعی موتورها';
$('mReady').textContent=num(s.ready);
$('mReadySub').textContent=num(q.active)+' کانفیگ فعال در D1';
$('mPending').textContent=num(q.candidate);
$('mPendingSub').textContent=due?(num(due.candidatesDue)+' آماده بررسی همین حالا · '+num(due.leased)+' در حال تست'):'منتظر نوبت موتورهای تست';
$('mDead').textContent=num(q.dead);
$('mTotal').textContent=num(q.total);
$('mTotalSub').textContent=due?(num(due.new24h)+' ورودی جدید در ۲۴ ساعت اخیر'):'—';
const lt=s.lastTest;
$('mTest').textContent=lt?num(lt.checked)+' بررسی':'اجرا نشده';
$('tActivated').textContent=num(lt?lt.activated:0);$('tRechecked').textContent=num(lt?lt.activeRechecked:0);$('tDeactivated').textContent=num(lt?lt.deactivated:0);
$('mTestNote').textContent=lt?(num(lt.active)+' فعال آماده · '+esc(lt.engine||'')+' · '+esc(lt.age||'')):'—';
const lh=s.lastHarvest;
$('mHarvest').textContent=lh?num(lh.fresh)+' تازه':'اجرا نشده';
$('mHarvestNote').textContent=lh?(num(lh.qualityInserted)+' وارد صف تست · '+num(lh.left)+' باقی‌مانده · '+esc(lh.age||'')):'—';
$('harvestSrcMini').textContent=s.sources&&s.sources.length?s.sources.slice(0,3).map(function(x){return x.name+' '+num(x.valid)+'/'+num(x.extracted)}).join(' · '):'';
const c=s.counters||{},ok=Number(c.ok)||0,fail=Number(c.fail)||0,votes=ok+fail;
$('mVotes').textContent='✅ '+num(ok)+' · ❌ '+num(fail);
$('votesFill').style.width=(votes?pct(ok,votes):50)+'%';
$('mVotesNote').textContent=num(votes)+' رأی ثبت‌شده · '+num(c.reqs)+' درخواست امروز · '+num(c.posts)+' پست کانال';
$('mKv').textContent=num(s.kvIndex)+' / ۵۰۰۰';
$('kvFill').style.width=pct(s.kvIndex,5000)+'%';
$('mKvNote').textContent='کش فعال ربات: '+num(s.ready)+' · کش کلی: '+num(s.cache)+' (سقف ۵۰۰۰)';
renderDonut(q);renderProtocols(dash);renderLatency(dash);renderFeed(dash);renderSourcesTop(dash);renderHarvestSources(s.sources);
$('adminCount').textContent=num((d.admins||[]).length)+' مدیر';
$('adminRows').innerHTML=(d.admins||[]).map(function(a){return '<div class="admin-row"><span>'+esc(a.label)+' '+(a.fixed?'<span class="pill">ثابت</span>':'')+'</span>'+(a.fixed?'':'<button type="button" class="danger mini" data-del="'+esc(a.id)+'">حذف</button>')+'</div>'}).join('')||'<span class="muted">مدیری ثبت نشده</span>';
renderAudit(d.audit||[]);
const items=[['بررسی تجمعی D1',num(q.checks)],['آماده ارسال در ربات',num(s.ready)],['بررسی در ۲۴ ساعت',(due?num(due.checks24h):'—')],['موفقیت در ۲۴ ساعت',(due?num(due.success24h):'—')],['فعال‌های منتظر بازتست',(due?num(due.activesDue):'—')],['در حال تست الان',(due?num(due.leased):'—')],['آخرین برداشت',lh?esc(lh.age||''):'ثبت نشده'],['آخرین تست',lt?esc(lt.age||''):'ثبت نشده']];
$('details').innerHTML=detailItems(items);
try{$('updatedAt').textContent='به‌روزرسانی '+new Intl.DateTimeFormat('fa-IR',{timeZone:'Asia/Tehran',hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(new Date())}catch(e){}
buildAlerts();
}
async function load(){
try{const d=await api('/admin/api/status');renderStatus(d);loadWorkflows(false);if(!cfgLoaded&&currentTab==='configs'){cfgLoaded=true;loadConfigs()}}
catch(e){
if(e.code==='unauthorized'||String(e.message).indexOf('unauthorized')>=0){const was=loggedIn;logged(false);if(was)$('loginError').textContent='نشست پنل منقضی شده است؛ دوباره وارد شو.'}
else{$('connDot').style.background='var(--red)';$('connDot').style.boxShadow='none';$('statusText').textContent='خطای اتصال: '+e.message;if(!loggedIn){logged(false);$('loginError').textContent='اتصال ناموفق: '+e.message}}
}
}
function cfgRowHtml(r){
let acts='<button type="button" class="mini primary" data-act="copy" data-hash="'+esc(r.hash)+'">📋 کپی لینک</button>';
if(r.status==='active')acts+='<button type="button" class="mini warn" data-act="dead" data-hash="'+esc(r.hash)+'">خروج از فعال‌ها</button>';
if(r.status==='candidate')acts+='<button type="button" class="mini warn" data-act="dead" data-hash="'+esc(r.hash)+'">مرده کن</button>';
if(r.status==='dead'||r.status==='unsupported')acts+='<button type="button" class="mini" data-act="candidate" data-hash="'+esc(r.hash)+'">بازگردانی به صف</button>';
acts+='<button type="button" class="mini danger" data-act="delete" data-hash="'+esc(r.hash)+'">حذف</button>';
const lat=r.last_latency_ms!=null?'<span class="lat-chip">'+num(r.last_latency_ms)+'ms</span>':'<span class="muted">—</span>';
const streak=Number(r.consecutive_failures)>0?'<span class="fail-streak" title="شکست متوالی">🔥'+num(r.consecutive_failures)+'</span>':'';
return '<article class="cfg-card"><div class="c-proto proto-cell"><b>'+esc(r.protocol||'?')+'</b><span class="muted small">'+esc(r.country||'—')+'</span></div><div class="c-source muted small">'+esc(r.source||'—')+'</div><div class="c-status">'+pill(r.status)+'</div><div class="c-engines engs">'+eng('SB',r.singbox_state,r.singbox_passes)+eng('XR',r.xray_state,r.xray_passes)+'</div><div class="c-checks">'+num(r.total_checks)+streak+' <span class="muted small">چک</span></div><div class="c-lat">'+lat+'</div><div class="c-time"><div>'+esc(ago(r.last_checked_at))+'</div><div class="muted small">'+esc(dt(r.last_checked_at))+'</div></div><div class="c-acts row-acts">'+acts+'</div></article>';
}
async function loadConfigs(){
if(!loggedIn||cfg.loading)return;cfg.loading=true;
const box=$('cfgList');box.innerHTML='<div class="cfg-empty">در حال بارگذاری…</div>';
$('cfgPrev').disabled=true;$('cfgNext').disabled=true;
const qs='status='+encodeURIComponent(cfg.status)+'&protocol='+encodeURIComponent(cfg.protocol)+'&q='+encodeURIComponent(cfg.q)+'&sort='+encodeURIComponent(cfg.sort)+'&limit='+cfg.limit+'&offset='+cfg.offset;
try{
const d=await api('/admin/api/configs?'+qs);
cfg.total=Number(d.total)||0;cfg.byHash={};
(d.rows||[]).forEach(function(r){cfg.byHash[r.hash]=r});
box.innerHTML=(d.rows||[]).length?d.rows.map(cfgRowHtml).join(''):'<div class="cfg-empty">کانفیگی با این فیلتر پیدا نشد</div>';
$('cfgInfo').textContent=num(cfg.total)+' کانفیگ';
$('cfgPageInfo').textContent=cfg.total?('نمایش '+num(Math.min(cfg.offset+1,cfg.total))+' تا '+num(Math.min(cfg.offset+(d.rows||[]).length,cfg.total))+' از '+num(cfg.total)):'داده‌ای نیست';
$('cfgPrev').disabled=cfg.offset<=0;
$('cfgNext').disabled=cfg.offset+cfg.limit>=cfg.total;
}catch(e){
box.innerHTML='<div class="cfg-empty">خطا در بارگذاری: '+esc(e.message)+'</div>';
if(e.code==='unauthorized'){logged(false);cfgLoaded=false}
}finally{cfg.loading=false}
}
function fallbackCopy(text){
const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();try{document.execCommand('copy')}catch(e){}document.body.removeChild(ta);toast('لینک کانفیگ کپی شد ✅');
}
async function act(action,label,confirmText,extra){
if(busy)return;
if(confirmText&&!confirm(confirmText))return;
busy=true;const btns=document.querySelectorAll('button');btns.forEach(function(b){b.disabled=true});
try{
const body={action:action};if(extra){Object.keys(extra).forEach(function(k){body[k]=extra[k]})}
const r=await api('/admin/api/action',body);
toast(r.message||label+' انجام شد');
await load();if(currentTab==='configs'||cfgLoaded)await loadConfigs();
}catch(e){toast(e.message,true);if(e.code==='unauthorized')logged(false)}
finally{busy=false;btns.forEach(function(b){b.disabled=false});$('cfgPrev').disabled=cfg.offset<=0;$('cfgNext').disabled=cfg.total?cfg.offset+cfg.limit>=cfg.total:true}
}
function updateCd(){
$('cdText').textContent=autoSec?('تازه‌سازی خودکار تا '+num(Math.max(0,cdLeft))+' ثانیه دیگر'):'تازه‌سازی خودکار خاموش است';
$('cdBar').style.width=autoSec?pct(cdLeft,autoSec)+'%':'0%';
}
async function doLogout(){
try{await api('/admin/api/logout',{})}catch(e){}
loggedIn=false;cfgLoaded=false;wfData=null;$('wfStrip').innerHTML='';$('dashAlerts').classList.add('hidden');
logged(false);
$('cfgList').innerHTML='<div class="cfg-empty">وارد پنل شو تا لیست کانفیگ‌ها بارگذاری شود</div>';$('cfgInfo').textContent='—';$('cfgPageInfo').textContent='—';
toast('با موفقیت خارج شدی');
}
$('loginForm').addEventListener('submit',async function(e){
e.preventDefault();
const keyVal=$('keyInput').value.trim();if(!keyVal)return;
$('loginError').textContent='';
try{
await api('/admin/api/login',{key:keyVal});
$('keyInput').value='';
logged(true);
await load();
}catch(err){
if(err.code==='too_many_attempts')$('loginError').textContent='تلاش ناموفق زیاد بوده است. '+num(err.retryAfterSec||900)+' ثانیه صبر کن و دوباره تلاش کن.';
else if(err.code==='unauthorized')$('loginError').textContent='کلید درست نیست.';
else $('loginError').textContent='خطا: '+err.message;
}
});
$('refreshBtn').onclick=function(){cdLeft=autoSec;load();loadWorkflows(true);if(cfgLoaded)loadConfigs()};
$('logoutBtn').onclick=doLogout;
$('logoutBtnSec').onclick=doLogout;
$('autoSel').addEventListener('change',function(e){autoSec=Number(e.target.value)||0;cdLeft=autoSec;updateCd()});
document.querySelector('.tabbar').addEventListener('click',function(e){const b=e.target&&e.target.closest?e.target.closest('button[data-tab]'):null;if(b)showTab(b.dataset.tab,true)});
document.addEventListener('click',function(e){const b=e.target&&e.target.closest?e.target.closest('button[data-goto]'):null;if(b)showTab(b.dataset.goto,true)});
$('harvestBtn').onclick=function(){act('harvest','برداشت','همه منبع‌های عمومی خوانده شوند و موارد تازه وارد صف تست شوند؟')};
$('syncBtn').onclick=function(){act('sync_ready','همگام‌سازی','کانفیگ‌های فعال D1 در مخزن آماده ارسال ربات همگام شوند؟')};
$('postBtn').onclick=function(){act('post','پست کانفیگ','یک پست کانفیگ تازه در کانال منتشر شود؟')};
$('guidesBtn').onclick=function(){act('refresh_guides','راهنماها','پست‌های راهنمای موجود درجا ویرایش شوند؟')};
$('promoBtn').onclick=function(){act('promo','معرفی','یک پست معرفی جدید در کانال منتشر شود؟ اگر مشابهی در ۷ روز اخیر منتشر شده، سیستم رد می‌کند.')};
$('seedBtn').onclick=function(){act('seed','ثبت پست‌ها','هش‌های پست‌های فعلی کانال ثبت شوند تا پست تکراری ساخته نشود؟')};
$('wfRefreshBtn').onclick=function(){loadWorkflows(true)};
$('adminForm').addEventListener('submit',async function(e){e.preventDefault();const u=$('adminInput').value.trim();if(!u)return;try{const r=await api('/admin/api/action',{action:'add_admin',username:u});toast(r.message||'مدیر اضافه شد');$('adminInput').value='';await load()}catch(err){toast(err.message,true)}});
$('adminRows').addEventListener('click',async function(e){const id=e.target&&e.target.dataset?e.target.dataset.del:null;if(!id)return;if(!confirm('دسترسی این مدیر حذف شود؟'))return;try{await api('/admin/api/action',{action:'remove_admin',id:id});toast('دسترسی مدیر حذف شد');await load()}catch(err){toast(err.message,true)}});
let searchTimer=null;
$('cfgSearch').addEventListener('input',function(e){cfg.q=e.target.value.trim();cfg.offset=0;clearTimeout(searchTimer);searchTimer=setTimeout(loadConfigs,420)});
$('cfgStatusChips').addEventListener('click',function(e){
const b=e.target&&e.target.closest?e.target.closest('button[data-cfgstatus]'):null;if(!b)return;
cfg.status=b.dataset.cfgstatus;cfg.offset=0;
document.querySelectorAll('#cfgStatusChips .seg-btn').forEach(function(x){x.classList.toggle('active',x===b)});
loadConfigs();
});
$('cfgProto').addEventListener('change',function(e){cfg.protocol=e.target.value;cfg.offset=0;loadConfigs()});
$('cfgSort').addEventListener('change',function(e){cfg.sort=e.target.value;cfg.offset=0;loadConfigs()});
$('cfgReload').onclick=function(){cfg.offset=0;loadConfigs()};
$('cfgPrev').onclick=function(){if(cfg.offset>0){cfg.offset=Math.max(0,cfg.offset-cfg.limit);loadConfigs()}};
$('cfgNext').onclick=function(){if(cfg.offset+cfg.limit<cfg.total){cfg.offset+=cfg.limit;loadConfigs()}};
$('cfgList').addEventListener('click',function(e){
const btn=e.target&&e.target.closest?e.target.closest('button[data-act]'):null;if(!btn)return;
const hash=btn.dataset.hash,what=btn.dataset.act,row=cfg.byHash[hash];
if(what==='copy'){if(!row||!row.url){toast('لینک این کانفیگ در دسترس نیست',true);return}if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(row.url).then(function(){toast('لینک کانفیگ کپی شد ✅')}).catch(function(){fallbackCopy(row.url)})}else{fallbackCopy(row.url)}return}
if(what==='dead')act('config_status','خروج از فعال‌ها','این کانفیگ از فعال‌ها خارج و مرده شود؟ در صف بازتست ۶ ساعته می‌ماند.',{hash:hash,status:'dead'});
else if(what==='candidate')act('config_status','بازگردانی','این کانفیگ به صف بررسی برگردد و دوباره تست شود؟',{hash:hash,status:'candidate'});
else if(what==='delete')act('config_delete','حذف کانفیگ','این کانفیگ برای همیشه از D1 حذف شود؟ این کار برگشت‌ناپذیر است.',{hash:hash});
});
clock();
setInterval(function(){
clock();
if(!loggedIn)return;
if(autoSec>0){cdLeft--;if(cdLeft<=0){cdLeft=autoSec;if(!document.hidden&&!busy&&!cfg.loading){load();if(currentTab==='workflows')loadWorkflows(true)}}updateCd()}
},1000);
const startTab=storeGet('zf_admin_tab')||'dashboard';
showTab(startTab,false);
const oldKey=storeGet('zf_admin_key');
if(oldKey){
storeDel('zf_admin_key');
api('/admin/api/login',{key:oldKey}).then(function(){$('keyInput').value='';logged(true);load()}).catch(function(){logged(false)});
}else{
load();
}
})();
</script></body></html>`;
