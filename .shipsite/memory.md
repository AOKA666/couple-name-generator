# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-07 · 设计定案「The Seam」：玫红色场（accent #B01E5B）+ 瓷白底 + Fraunces/Hanken Grotesk；签名元素是每个结果词中央的玫红拼缝记号；输入框/描边控件的 edge 用 #7A635B（对白底 ≥3:1），不能用浅棕 #C9B6AE（首检实测 1.9:1 被阻断）。 — why: check_design 通过 + 首页渲染实测：浅色边框对比不足是本轮被点名阻断项，改色后通过；下一轮改样式不得回退该色。 (from run_6091ebc0-99b-design)
- 2026-12-05 · Analytics events carry their environment: the Worker writes <meta name="shipsite-environment" content="SHIPSITE_ENVIRONMENT || 'production'"> into every HTML page, the browser posts that value as `environment` to /api/_s — why: The funnel showed zero page views because preview and live events were indistinguishable; any new /api/_site/events post must send the meta value, and any new HTML-serving path must keep the meta injection or the live count breaks again. (from run_86f0bc98-20e)
- 2026-12-05 · The home tool's example is fixed: the button "Try the example: Ben and Jennifer" (data-shipsite-example="true") with the credit beside it (data-shipsite-example-credit="true") naming the real Bennifer source (Ben Affleck — why: tool.blend-names.example blocked two QA rounds because the example was invented and unmarked; any future change to exampleTry/exampleCredit must keep both data-* markers in the server-rendered BlendTool markup so they reach the built HTML. (from run_267b1dc8-b8d)
- 2026-12-05 · Maker chose write_copy: The / page's copy is missing the one thing two build repairs then improvised twice. (1) THE EXAMPLE. The approved freeze for / has no example pair at all, so en — why: Two build repairs have already aimed at tool.blend-names.example and it came back both times, so the same layer cannot hold it. Reading the approved copy freeze shows why: the / page's approved copy contains no example pair whatsoever — the (from run_60f363d1-e04-infra-qa)
- 2026-12-05 · Sign-in stays off this version: /api/auth/google/start must 302 a browser to a real page of this site saying sign-in is not set up yet. This is route code, not the owner's missing GOOGLE_CLIENT_ID/_SECRET — never stop th — why: QA hard-floored the version on the 409 body while the keys only decide that sign-in is off; the missing keys are recorded as the owner's step S1, so the code shape is the only fixable layer. (from run_f0e193d5-4e2)
- 2026-12-05 · The blend list must stay at 40–60 title-cased names per ordinary pair across all four labelled methods (Samalex, Alexsam, Salex, Amlex, Xamles, Jordanriley, Anaana literally in the row text, aria-label, clipboard and .tx — why: QA measured 9–13 names all-lowercase twice (run_d92e1d8a and run_f0e193d5); the fix must come from the engine, not from weakening the copy or the plan. (from run_f0e193d5-4e2)
- 2026-12-05 · 站点照 owner 最新指令"保留收费，换实现方式"出方案：免费合成完全在浏览器内（最多 60 个名字、免登录、不限次），付费只卖云端 AI 写名字与授权；/pricing/ 与三档 + 两个一次性运行包照旧上线，不要再按 2026-12-04「完全免费、不做定价」的旧决定删掉定价页或支付入口。 — why: owner 在本轮反馈里明确要求保留收费；2026-12-04 的"全免费"决定是更早一轮的结论，与最新指令冲突，以最新指令为准。 (from run_3e88e401-9b3)
- 2026-12-03 · 竞品定价实情（2026-12-03 核查）：网页版情侣名工具全部免费——couplenamegenerator.com 五个工具完全免费、不限次数、免注册；namecombiner.com 自称 100% 免费、无使用限制、保存和下载也免费；shipname.net 免费、浏览器本地运行、无任何付费入口。手机 App 免费靠广告：NameMash 唯一付费项是去广告（Remove Ads Forever 买断 + 24 小时免弹窗通行证 — why: 本站定价应保持核心生成免费，变现靠广告或轻量增值（去广告、纪念卡片），与市场惯例一致。 (from dijiang:turn_166f205777e34f68af8c)

## Open issues
- 2026-12-07 · 首页渲染曾测出：手机 390 头部导航整体隐藏导致页面不可达、星标/复制按钮按压态只差发丝线、结果区无入场动效、chip 未就绪态未画、error 时刻未画。修法已写入设计文档的「Shell and phone behaviour」与「Components」（手机导航改为可横滑一行、按压=surface-2 填充+2px accent 边、result 时刻 keyframes 入场并带 reduced-motion 直显、error  — why: 首页只画一次不再重渲，工程师必须按文档里这些修法实现，QA 会按同口径复测。 (from run_6091ebc0-99b-design)
- 2026-12-05 · QA keeps finding [tool.blend-names.example]: qa-agent:/: The tool's only example is invented for the demo and nothing on the page is marked as a real, credited example (no data-shipsite-example or data-shipsite-example-c — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_60f363d1-e04-infra-qa)
- 2026-12-05 · QA keeps finding [tool.send-message.primary]: qa-agent:/: [launch tool] [done D02] The contact form's submit button is not marked as the tool's primary action: the tool runner reports "no primary action" and the platform — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_f0e193d5-4e2)
- 2026-12-05 · 图片只能两条渠道到站：开放图库按 fallback_query 撮合（CC0/公有领域/CC BY），配不上时用 ai-generated-original 的内联 SVG 光栅成 .png；本工作区没有画图模型，不要再写 ai-image-generated 的写实生成条目，那样只会退化成图库搜索。 — why: 本工作区两项实测约束：Asset generation capability 明确 image drawing 不可用，官方媒体目录为零；首屏那次实测图库返回的是蓝门前两人合影，与“凑在一个手机前”不符，只能改检索词或走代码图形。 (from run_3e88e401-9b3)

## Lessons
- 2026-12-07 · 首页只画一次：草稿里凡是与文档不同的旧值（如旧描边色 #C9B6AE）以文档为准，工程师按文档实现；修缺陷的正确位置是 check_design 的文档字段，不是重画。 — why: 本轮 render 后 8 项 measured_broken 全部通过改文档修复并通过复检，未消耗第二次渲染。 (from run_6091ebc0-99b-design)
- 2026-12-05 · The / page's example pair must be decided in the copy, not improvised by the builder: the approved copy freeze contains no example pair, so two build repairs invented one (an invented Sam/Alex demo, then Ben + Jennifer w — why: tool.blend-names.example came back after two build fixes; the copy freeze's / page has no example pair at all, so the missing decision was the copy's, and D22 requires a real credited example (public domain/CC0/CC BY, no NC/ND). (from run_60f363d1-e04-infra-qa)
- 2026-12-05 · A "no primary action" tool-run failure means the submit lacks the platform's extra primary token, not a broken form: both the blender button and the contact "Send message" must carry class "btn btn-primary primary". Veri — why: Recurred after a fix attempt (seen in two QA rounds: t2.12 and run_f0e193d5); the endpoint and the confirmation line are fine, only the marker was missing. (from run_f0e193d5-4e2)
- 2026-12-05 · lib/content.ts's section sanitizer flattens each `items` entry; a plain-string item (content/pricing.json "compare" has six) was silently dropped, so the pricing comparison rendered as blank boxes. Keep the sanitizer's s — why: Three renderers and the sanitizer all typed items as {title, body}; the fix had to widen Item to `{title?, body?} | string` in Blocks.tsx and lib/content.ts and branch in Blocks, DocPage, llms-full.txt route and PageRenderer — anything reading section.items mu (from run_6cb9d174-9ad)
