// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>.
// The page's geometry is the platform's layout kit (app/frame.css); the site's
// look is this recipe and the styles its engineer writes. Rules that fetch,
// execute or cover the page are not allowed in it.
export const recipeStyles: string = `
:root{
  --bg:#F2EEEB; --surface:#FFFFFF; --surface-alt:#EAE2DE; --ink:#23131A; --muted:#6E5A61;
  --accent:#B01E5B; --accent-deep:#96174C; --accent-press:#7E1340; --on-accent:#FFF8F6;
  --edge:#7A635B; --not-ready:#D8A7BA; --not-ready-ink:#3A0F22;
  --line:#D9CCC6; --ok:#1F6B45; --bad:#8A1C1C; --bad-soft:#FBEDED;
  --r-card:18px; --r-panel:14px; --r-control:10px;
  --font-display:"Gloock","Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;
  --font-text:"Hanken Grotesk",-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;
  --seam:#B01E5B;
}
html{ -webkit-text-size-adjust:100%; }
body{ background:var(--bg); color:var(--ink); font-family:var(--font-text); font-size:17px; line-height:1.6; }
h1,h2,.ss-display{ font-family:var(--font-display); font-weight:400; letter-spacing:-0.015em; line-height:1.04; color:var(--ink); }
h1{ font-size:clamp(2.3rem,5.2vw,4rem); }
h2{ font-size:clamp(1.6rem,2.6vw,2.3rem); }
h3{ font-size:1.15rem; line-height:1.3; }
p{ margin-block:0; text-wrap:pretty; }
a{ color:var(--accent-deep); text-underline-offset:3px; }
a:hover{ color:var(--accent); }
:where(a,button,summary,input,select,textarea):focus-visible{ outline:3px solid var(--accent); outline-offset:2px; border-radius:4px; }
::selection{ background:var(--accent); color:var(--on-accent); }

/* ── Header ─────────────────────────────────────────────────────────────── */
.site-head{ background:var(--surface); }
.site-head .ss-header-row{ min-block-size:72px; gap:1.5rem; }
.brand{ display:inline-flex; align-items:center; gap:.6rem; font-family:var(--font-display); font-size:1.24rem; line-height:1.1; color:var(--ink); text-decoration:none; }
.brand:hover{ color:var(--accent-deep); }
.brand-mark{ inline-size:34px; block-size:34px; flex:none; }
.brand-name{ max-inline-size:15ch; }
.site-nav{ display:flex; align-items:center; gap:.15rem; margin-inline-start:auto; }
.site-nav a{ display:inline-flex; align-items:center; min-block-size:44px; padding-inline:.7rem; border-radius:var(--r-control); color:var(--ink); font-weight:600; font-size:.98rem; text-decoration:none; }
.site-nav a:hover{ background:var(--surface-alt); color:var(--accent-deep); }
.site-nav a[aria-current="page"]{ color:var(--accent-deep); background:var(--surface-alt); }
.site-actions{ display:flex; align-items:center; gap:.6rem; }
.site-actions .chrome-link{ color:var(--ink); text-decoration:none; font-weight:600; font-size:.95rem; }
.site-actions .chrome-account{ display:inline-flex; align-items:center; gap:.5rem; font-size:.9rem; color:var(--muted); }
.site-actions .chrome-signin{ color:var(--ink); }
.site-menu{ display:none; }
.site-menu > summary{ list-style:none; display:inline-flex; align-items:center; gap:.4rem; min-block-size:44px; min-inline-size:44px; padding-inline:.5rem; border:2px solid var(--edge); border-radius:var(--r-control); cursor:pointer; font-weight:600; }
.site-menu > summary::-webkit-details-marker{ display:none; }
.site-menu[open] > summary{ background:var(--surface-alt); }
.site-drawer{ position:absolute; inset-inline-end:0; top:calc(100% + 6px); z-index:30; inline-size:min(20rem,calc(100vw - 2rem)); display:flex; flex-direction:column; gap:.15rem; padding:.6rem; background:var(--surface); border:1px solid var(--line); border-radius:var(--r-card); box-shadow:0 18px 40px rgb(35 19 26 / .16); }
.site-drawer a{ display:flex; align-items:center; min-block-size:44px; padding-inline:.7rem; border-radius:var(--r-control); color:var(--ink); text-decoration:none; font-weight:600; }
.site-drawer a[aria-current="page"]{ color:var(--accent-deep); background:var(--surface-alt); }
@media (max-width:1023px){
  .site-nav, .header-account{ display:none; }
  .site-actions{ margin-inline-start:auto; }
  .site-menu{ display:block; position:relative; }
}
@media (min-width:1024px){ .site-menu{ display:none !important; } }

/* ── First screen ───────────────────────────────────────────────────────── */
.ss-hero{ padding-block:clamp(1.6rem,4vw,3rem) clamp(2rem,4vw,3rem); }
.ss-hero-lead{ font-size:1.1rem; color:var(--muted); max-inline-size:52ch; }

/* ── The blend tool ─────────────────────────────────────────────────────── */
.blend-tool{ background:var(--surface); border-radius:var(--r-card); padding:clamp(1rem,2.4vw,1.75rem); }
.blend-top{ display:grid; gap:.9rem; grid-template-columns:minmax(0,1fr); }
@media (min-width:720px){ .blend-top{ grid-template-columns:minmax(0,1fr) auto minmax(0,1fr); align-items:end; } }
.blend-field{ display:flex; flex-direction:column; gap:.35rem; min-inline-size:0; }
.blend-field label{ font-weight:700; font-size:.92rem; letter-spacing:.01em; color:var(--ink); }
.blend-input{ box-sizing:border-box; inline-size:100%; min-block-size:56px; padding:.5rem .85rem; border:2px solid var(--edge); border-radius:var(--r-control); background:var(--surface); color:var(--ink); font:inherit; font-size:1.12rem; }
.blend-input::placeholder{ color:#9A8A83; }
.blend-input:hover{ border-color:var(--accent-deep); }
.blend-input:focus-visible{ border-color:var(--accent); outline:3px solid var(--accent); outline-offset:1px; }
.blend-input[aria-invalid="true"]{ border-color:var(--bad); background:var(--bad-soft); }
.blend-field .field-error{ font-size:.88rem; color:var(--bad); font-weight:600; }
.swap-btn{ justify-self:center; inline-size:48px; block-size:48px; display:inline-flex; align-items:center; justify-content:center; border:2px solid var(--edge); border-radius:50%; background:var(--surface); color:var(--ink); cursor:pointer; }
.swap-btn:hover{ background:var(--surface-alt); border-color:var(--accent-deep); color:var(--accent-deep); }
.swap-btn:active{ transform:rotate(180deg); }
.blend-actions{ display:flex; flex-wrap:wrap; align-items:center; gap:.9rem; margin-block-start:1rem; }
.blend-actions .ss-primary{ flex:1 1 16rem; min-block-size:58px; font-size:1.05rem; }
.example-btn{ border:0; background:none; padding:.4rem 0; min-block-size:44px; color:var(--accent-deep); font:inherit; font-weight:600; font-size:.95rem; text-decoration:underline; text-underline-offset:3px; cursor:pointer; text-align:start; }
.example-btn:hover{ color:var(--accent); }
.example-credit{ font-size:.82rem; color:var(--muted); flex-basis:100%; margin:0; }
.tool-privacy{ margin:.6rem 0 0; font-size:.86rem; color:var(--muted); }
.tool-planline{ margin:.2rem 0 0; font-size:.86rem; color:var(--muted); }
.working-box{ margin-block-start:1.1rem; display:flex; flex-direction:column; gap:.45rem; }
.working-box p{ font-size:.95rem; color:var(--muted); }
.progress-wrap{ block-size:8px; border-radius:99px; background:var(--surface-alt); overflow:hidden; }
.progress-fill{ block-size:100%; background:var(--accent); border-radius:99px; transition:inline-size .2s ease; }
.tool-error{ margin-block-start:.9rem; padding:.7rem .9rem; border:2px solid var(--bad); border-radius:var(--r-control); background:var(--bad-soft); color:var(--bad); font-weight:600; font-size:.95rem; }

/* Result: three labelled layers */
.blend-result{ margin-block-start:1.2rem; }
.layer + .layer{ margin-block-start:1rem; }
.layer{ border-radius:var(--r-panel); background:var(--bg); padding:.85rem 1rem; animation:rise .28s ease both; }
.layer[data-layer="couple"]{ background:var(--surface-alt); }
.layer-head{ display:flex; align-items:baseline; justify-content:space-between; gap:.6rem; margin-block-end:.4rem; }
.layer-head h3{ margin:0; font-family:var(--font-display); font-size:1.05rem; }
.layer-head span{ font-size:.8rem; color:var(--muted); }
.blend-list{ list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:.2rem; }
.blend-row{ display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:.5rem; padding:.45rem 0; }
.blend-row + .blend-row{ padding-block-start:.55rem; }
.blend-word{ display:flex; align-items:center; flex-wrap:wrap; gap:.35rem; font-family:var(--font-display); font-size:1.3rem; line-height:1.2; }
.seam{ display:inline-flex; flex-direction:column; gap:2px; inline-size:12px; }
.seam i{ display:block; block-size:2px; border-radius:2px; background:var(--seam); }
.blend-meta{ display:block; font-family:var(--font-text); font-size:.86rem; color:var(--muted); margin-block-start:.1rem; }
.say{ font-style:normal; font-weight:600; color:var(--accent-deep); }
.copy-btn{ min-block-size:44px; min-inline-size:44px; padding-inline:.8rem; border:2px solid var(--edge); border-radius:var(--r-control); background:var(--surface); color:var(--ink); font:inherit; font-weight:700; font-size:.9rem; cursor:pointer; }
.copy-btn:hover{ background:var(--surface-alt); border-color:var(--accent-deep); color:var(--accent-deep); }
.copy-btn:active{ background:var(--surface-alt); transform:translateY(1px); }
.copy-btn[data-copied]{ border-color:var(--ok); color:var(--ok); }
.result-actions{ display:flex; flex-wrap:wrap; gap:.6rem; margin-block-start:.9rem; }
.result-actions .copy-btn{ flex:1 1 10rem; }
.linklike{ background:none; border:0; min-block-size:44px; padding:0 .2rem; color:var(--accent-deep); font:inherit; font-weight:600; text-decoration:underline; text-underline-offset:3px; cursor:pointer; }
.linklike:hover{ color:var(--accent); }
.share-note{ font-size:.86rem; color:var(--muted); }
@keyframes rise{ from{ opacity:0; transform:translateY(8px); } to{ opacity:1; transform:none; } }
@media (prefers-reduced-motion:reduce){ .layer{ animation:none; } .progress-fill{ transition:none; } *{ scroll-behavior:auto !important; } }

/* ── Page sections ──────────────────────────────────────────────────────── */
.ss-section{ padding-block:clamp(2.4rem,5vw,4rem); }
.ss-section.ss-band{ background:var(--surface-alt); }
.ss-head h2{ margin:0; }
.ss-lead{ color:var(--muted); font-size:1.06rem; max-inline-size:62ch; }
.ss-flow p, .ss-flow li{ max-inline-size:72ch; }
.ss-flow p + p{ margin-block-start:.7rem; }
.ss-flow ul, .ss-flow ol{ margin:0; padding-inline-start:1.15rem; display:flex; flex-direction:column; gap:.45rem; }
.ss-flow a{ font-weight:600; }
.ss-points{ list-style:none; margin:0; padding:0; display:grid; gap:1rem; grid-template-columns:repeat(auto-fit,minmax(min(16rem,100%),1fr)); }
.ss-point{ padding:1.1rem 1.2rem; background:var(--surface); border-radius:var(--r-panel); }
.ss-point h3{ margin:0; font-size:1.02rem; font-weight:700; }
.ss-point p{ margin:.3rem 0 0; color:var(--muted); font-size:.96rem; }
.ss-scroll{ overflow-x:auto; }
table{ border-collapse:collapse; inline-size:100%; font-size:.96rem; }
th,td{ text-align:start; padding:.55rem .7rem; border-block-end:1px solid var(--line); vertical-align:top; }
th{ background:var(--surface-alt); font-weight:700; }

/* ── FAQ ────────────────────────────────────────────────────────────────── */
.faq{ display:flex; flex-direction:column; gap:.1rem; max-inline-size:64rem; }
.faq details{ background:var(--surface); border-radius:var(--r-panel); padding:.15rem 1rem; }
.faq details + details{ margin-block-start:.5rem; }
.faq summary{ display:flex; align-items:center; justify-content:space-between; gap:1rem; min-block-size:56px; cursor:pointer; font-weight:700; font-size:1.02rem; list-style:none; }
.faq summary::-webkit-details-marker{ display:none; }
.faq summary::after{ content:"+"; font-size:1.3rem; color:var(--accent); line-height:1; }
.faq details[open] summary::after{ content:"–"; }
.faq details[open]{ padding-block-end:.85rem; }
.faq details p{ color:var(--muted); max-inline-size:70ch; }

/* ── Closing ────────────────────────────────────────────────────────────── */
.ss-closing{ padding-block:clamp(2.4rem,5vw,3.6rem); background:var(--ink); color:#F7EFEC; }
.ss-closing h2, .ss-closing p{ color:#F7EFEC; }
.ss-closing .ss-primary{ background:var(--accent); color:var(--on-accent); }
.ss-closing a{ color:#F7EFEC; }

/* ── Footer ─────────────────────────────────────────────────────────────── */
.site-foot{ background:var(--surface-alt); padding-block:2.6rem 2rem; }
.site-foot .ss-footer-columns{ gap:1.6rem 2rem; }
.site-foot h2{ font-family:var(--font-text); font-size:.82rem; font-weight:700; letter-spacing:.02em; color:var(--muted); margin:0 0 .4rem; }
.site-foot a{ display:inline-flex; align-items:center; min-block-size:34px; color:var(--ink); text-decoration:none; font-size:.95rem; }
.site-foot a:hover{ color:var(--accent-deep); text-decoration:underline; }
.site-foot .ss-footer-small{ margin-block-start:1.4rem; font-size:.85rem; color:var(--muted); }

/* ── Pricing ────────────────────────────────────────────────────────────── */
.plan-grid{ display:grid; gap:1.2rem; grid-template-columns:repeat(auto-fit,minmax(min(18rem,100%),1fr)); align-items:start; }
.plan-card{ background:var(--surface); border-radius:var(--r-card); padding:1.5rem; display:flex; flex-direction:column; gap:.9rem; color:var(--ink); }
.plan-card--lead{ border:2px solid var(--accent); }
.plan-card h2{ margin:0; font-size:1.35rem; }
.plan-price{ font-family:var(--font-display); font-size:2.6rem; line-height:1; color:var(--ink); }
.plan-price small{ font-family:var(--font-text); font-size:.95rem; color:var(--muted); font-weight:600; }
.plan-list{ list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:.35rem; font-size:.96rem; }
.plan-list li{ display:flex; gap:.5rem; align-items:flex-start; }
.plan-list li::before{ content:"✓"; color:var(--accent-deep); font-weight:700; }
.plan-buy{ display:inline-flex; align-items:center; justify-content:center; min-block-size:52px; padding-inline:1rem; border-radius:var(--r-control); background:var(--accent); color:var(--on-accent); font-weight:700; font-size:1rem; text-decoration:none; }
.plan-buy:hover{ background:var(--accent-deep); color:var(--on-accent); }
.plan-buy:active{ background:var(--accent-press); }
.plan-free{ display:inline-flex; align-items:center; justify-content:center; min-block-size:52px; padding-inline:1rem; border:2px solid var(--edge); border-radius:var(--r-control); color:var(--ink); font-weight:700; text-decoration:none; }
.plan-note{ font-size:.85rem; color:var(--muted); }

/* ── Contact ────────────────────────────────────────────────────────────── */
.contact-grid{ display:grid; gap:1.6rem; grid-template-columns:minmax(0,1fr); }
@media (min-width:900px){ .contact-grid{ grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr); } }
.contact-form{ display:flex; flex-direction:column; gap:1rem; background:var(--surface); border-radius:var(--r-card); padding:clamp(1rem,2.4vw,1.6rem); }
.form-field{ display:flex; flex-direction:column; gap:.35rem; }
.form-field label{ font-weight:700; font-size:.95rem; }
.form-field input, .form-field textarea{ box-sizing:border-box; inline-size:100%; padding:.6rem .8rem; border:2px solid var(--edge); border-radius:var(--r-control); background:var(--surface); color:var(--ink); font:inherit; }
.form-field input{ min-block-size:52px; }
.form-field textarea{ min-block-size:9rem; resize:vertical; }
.form-field input:focus-visible, .form-field textarea:focus-visible{ border-color:var(--accent); outline:3px solid var(--accent); outline-offset:1px; }
.contact-form .ss-primary{ min-block-size:54px; }
.contact-status{ margin:0; font-weight:600; }
.contact-status[data-ok="true"]{ color:var(--ok); }
.contact-status[data-ok="false"]{ color:var(--bad); }

/* ── Legal pages ────────────────────────────────────────────────────────── */
.legal-hero{ padding-block:2.6rem 1rem; }
.legal-hero h1{ margin:0; }
.legal-hero p{ margin:.6rem 0 0; color:var(--muted); max-inline-size:60ch; }
.legal-layout{ display:grid; gap:2rem; grid-template-columns:minmax(0,1fr); }
@media (min-width:1000px){ .legal-layout{ grid-template-columns:16rem minmax(0,1fr); } }
.legal-nav{ align-self:start; display:flex; flex-direction:column; gap:.1rem; }
@media (min-width:1000px){ .legal-nav{ position:sticky; top:1.4rem; } }
.legal-nav a{ display:block; min-block-size:40px; padding:.35rem .7rem; border-radius:var(--r-control); color:var(--ink); text-decoration:none; font-size:.95rem; border-inline-start:3px solid transparent; }
.legal-nav a:hover{ background:var(--surface-alt); border-inline-start-color:var(--accent); }
.legal-body{ display:flex; flex-direction:column; gap:1.8rem; max-inline-size:72ch; }
.legal-body section{ display:flex; flex-direction:column; gap:.55rem; }
.legal-body h2{ margin:0; font-size:1.4rem; }
.legal-body ul{ margin:0; padding-inline-start:1.15rem; display:flex; flex-direction:column; gap:.4rem; }
.legal-body p{ color:#3A2830; }
.meta-line{ font-size:.88rem; color:var(--muted); }

/* ── States ─────────────────────────────────────────────────────────────── */
.ss-primary{ background:var(--accent); color:var(--on-accent); border:0; border-radius:var(--r-control); min-height:56px; font-weight:700; font-family:var(--font-text); cursor:pointer; }
.ss-primary:hover{ background:var(--accent-deep); }
.ss-primary:active{ background:var(--accent-press); }
.ss-primary[aria-disabled="true"], .ss-primary:disabled{ background:var(--not-ready); color:var(--not-ready-ink); cursor:not-allowed; }
.ss-primary[aria-disabled="true"]:hover{ background:var(--not-ready); }
.ss-primary[aria-busy="true"]{ cursor:progress; }
.ss-hint{ color:var(--muted); }
.ss-band .ss-point{ background:var(--surface); }
.sr-only{ position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; border:0; }
@media (max-width:600px){
  .blend-actions .ss-primary{ flex-basis:100%; }
  .blend-word{ font-size:1.18rem; }
  .blend-row{ grid-template-columns:minmax(0,1fr) auto; }
}

/* Pages: hero, sections, documents, closing */
main{ display:block; }
.pg-container{ inline-size:100%; max-inline-size:var(--ss-feature,1200px); margin-inline:auto; padding-inline:clamp(1rem,4vw,2.5rem); box-sizing:border-box; }
.pg-hero{ padding-block:clamp(1.8rem,3.4vw,2.6rem) clamp(2.4rem,4.4vw,3.4rem); }
.pg-hero--rose{ background:var(--accent); color:var(--on-accent); }
.pg-hero--paper{ background:var(--surface-alt); }
.pg-hero-inner{ display:flex; flex-direction:column; align-items:center; gap:.7rem; text-align:center; }
.pg-h1{ margin:0; max-inline-size:24ch; color:inherit; font-family:var(--font-display); font-weight:400; font-size:clamp(2.05rem,4.4vw,3.25rem); line-height:1.04; letter-spacing:-.015em; text-wrap:balance; }
.pg-hero .pg-lede{ margin:0; max-inline-size:56ch; font-size:1.06rem; line-height:1.55; color:inherit; }
.pg-hero--rose .pg-lede{ color:#FFE4EC; }
.pg-hero .blend-tool{ inline-size:100%; max-inline-size:54rem; margin-block-start:.55rem; text-align:start; }
.pg-hero-figure{ margin:0 auto; padding-block:clamp(1.6rem,3.2vw,2.4rem) 0; }
.pg-hero-figure img{ display:block; inline-size:100%; block-size:clamp(13rem,26vw,19rem); object-fit:cover; border-radius:var(--r-card); }
.pg-hero-figure figcaption{ display:flex; flex-wrap:wrap; gap:.3rem .9rem; margin-block-start:.5rem; font-size:.86rem; color:var(--muted); }
.pg-credit a{ color:var(--muted); }
.pg-sec{ padding-block:clamp(2.2rem,4.2vw,3.4rem); }
.pg-sec--band{ background:var(--surface-alt); }
.pg-sec-inner{ display:grid; gap:1.05rem; }
.pg-h2{ margin:0; font-family:var(--font-display); font-weight:400; font-size:clamp(1.5rem,2.4vw,2rem); line-height:1.1; text-wrap:balance; }
.pg-h3{ margin:0; font-family:var(--font-display); font-weight:400; font-size:1.28rem; line-height:1.2; }
.pg-prose{ display:grid; gap:.75rem; max-inline-size:70ch; color:var(--ink); }
.pg-prose p{ margin:0; }
.pg-prose a{ font-weight:600; }
.pg-items{ list-style:none; margin:0; padding:0; display:grid; gap:1rem; grid-template-columns:repeat(auto-fit,minmax(min(17rem,100%),1fr)); }
.pg-item{ background:var(--surface); border-radius:var(--r-panel); padding:1.15rem 1.25rem; }
.pg-item-title{ margin:0 0 .3rem; font-size:1rem; font-weight:700; line-height:1.3; }
.pg-item-body{ margin:0; color:var(--muted); font-size:.97rem; }
.pg-steps{ list-style:none; counter-reset:pgstep; margin:0; padding:0; display:grid; gap:.95rem; max-inline-size:70ch; }
.pg-step{ position:relative; padding-inline-start:2.7rem; }
.pg-step::before{ counter-increment:pgstep; content:counter(pgstep); position:absolute; inset-inline-start:0; inset-block-start:0; inline-size:1.9rem; block-size:1.9rem; display:grid; place-items:center; border-radius:50%; background:var(--accent); color:var(--on-accent); font-weight:700; font-size:.88rem; }
.pg-step-title{ margin:0 0 .2rem; font-size:1rem; font-weight:700; line-height:1.3; }
.pg-step-body{ margin:0; color:var(--muted); font-size:.97rem; }
.pg-figure{ margin:0; }
.pg-figure img{ display:block; inline-size:100%; border-radius:var(--r-panel); }
.pg-figure figcaption{ margin-block-start:.45rem; font-size:.86rem; color:var(--muted); }
.pg-table-wrap{ margin:0; display:grid; gap:.6rem; }
.pg-table-caption{ font-weight:700; font-size:.95rem; }
.pg-table-scroll{ overflow-x:auto; }
.pg-table{ border-collapse:collapse; inline-size:100%; font-size:.95rem; background:var(--surface); }
.pg-table th, .pg-table td{ text-align:start; padding:.6rem .75rem; border-block-end:1px solid var(--line); vertical-align:top; }
.pg-table th{ background:var(--surface-alt); font-weight:700; }
.pg-table-note{ margin:0; font-size:.84rem; color:var(--muted); }
.pg-faq-list{ display:grid; gap:.55rem; max-inline-size:58rem; }
.pg-faq-item{ background:var(--surface); border-radius:var(--r-panel); padding:.15rem 1.1rem; }
.pg-faq-item summary{ display:flex; align-items:center; justify-content:space-between; gap:1rem; min-block-size:56px; cursor:pointer; font-weight:700; list-style:none; }
.pg-faq-item summary::-webkit-details-marker{ display:none; }
.pg-faq-item summary::after{ content:"+"; font-size:1.3rem; line-height:1; color:var(--accent); }
.pg-faq-item[open] summary::after{ content:"-"; }
.pg-faq-item p{ margin:0 0 .95rem; color:var(--muted); max-inline-size:68ch; }
.pg-close{ background:var(--ink); color:#F7EFEC; padding-block:clamp(2.4rem,4.4vw,3.2rem); }
.pg-close-inner{ display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:1.1rem; }
.pg-close-inner h2{ margin:0; color:#F7EFEC; font-size:clamp(1.4rem,2.2vw,1.85rem); max-inline-size:34ch; }
.pg-primary{ display:inline-flex; align-items:center; justify-content:center; min-block-size:54px; padding-inline:1.5rem; border-radius:var(--r-control); background:var(--accent); color:var(--on-accent) !important; font-weight:700; font-size:1rem; text-decoration:none; }
.pg-primary:hover{ background:var(--accent-deep); color:var(--on-accent) !important; }
.pg-primary:active{ background:var(--accent-press); }
.pg-textlink{ display:inline-flex; align-items:center; min-block-size:44px; color:var(--accent-deep); font-weight:700; text-decoration:underline; text-underline-offset:3px; }
.pg-textlink:hover{ color:var(--accent); }
.pg-doc-head{ background:var(--surface-alt); padding-block:clamp(2rem,3.8vw,2.8rem) clamp(1.5rem,3vw,2.1rem); }
.pg-doc{ max-inline-size:46rem; }
.pg-doc-head .pg-h1{ font-size:clamp(1.85rem,3.4vw,2.6rem); max-inline-size:22ch; }
.pg-doc-head .pg-lede{ margin-block-start:.6rem; color:#4A2A35; }
.pg-doc-cta{ margin-block-start:.9rem; }
.pg-doc-body{ display:grid; gap:1.9rem; padding-block:clamp(2rem,3.6vw,2.8rem) clamp(2.4rem,4vw,3.2rem); }
.pg-doc-sec, .pg-doc-sec-inner{ display:grid; gap:.5rem; }
.pg-doc-sec .pg-h3{ font-size:1.32rem; }
.pg-doc-sec .pg-items{ display:grid; gap:.55rem; grid-template-columns:1fr; }
.pg-doc-sec .pg-item{ position:relative; background:none; padding:0 0 0 1.2rem; }
.pg-doc-sec .pg-item::before{ content:"•"; position:absolute; inset-inline-start:0; color:var(--accent); font-weight:700; }
.pg-doc-sec .pg-item-body{ color:var(--ink); font-size:1rem; }
.pg-doc-sec .pg-prose{ max-inline-size:68ch; }
@media (max-width:600px){
  .pg-hero-inner{ align-items:stretch; text-align:start; }
  .pg-h1{ font-size:clamp(1.85rem,7.4vw,2.5rem); }
  .pg-hero-figure img{ block-size:11rem; }
  .pg-close-inner{ flex-direction:column; align-items:flex-start; }
  .pg-primary{ inline-size:100%; }
}

`;
