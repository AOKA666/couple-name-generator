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
- 2026-12-05 · 站点照 owner 最新指令"保留收费，换实现方式"出方案：免费合成完全在浏览器内（最多 60 个名字、免登录、不限次），付费只卖云端 AI 写名字与授权；/pricing/ 与三档 + 两个一次性运行包照旧上线，不要再按 2026-12-04「完全免费、不做定价」的旧决定删掉定价页或支付入口。 — why: owner 在本轮反馈里明确要求保留收费；2026-12-04 的"全免费"决定是更早一轮的结论，与最新指令冲突，以最新指令为准。 (from run_3e88e401-9b3)
- 2026-12-04 · Couple Name Generator 定位为完全免费工具，不做定价：单一免费、无付费档、无支付入口；日后若变现，只用不动“工具本身免费”的方式（如广告），且先经 owner 确认 — why: 2026-12-03 核实：网页竞品（couplenamegenerator.com、namecombiner、shipname.net）全部免费，App 免费靠广告，仅见一次性去广告。定价环节曾因撑不起一份如实的收费方案停住，owner 的这个决定是继续规划的依据。 (from dijiang:turn_55ce9d9cf2ad4b9c96b4)
- 2026-12-03 · 竞品定价实情（2026-12-03 核查）：网页版情侣名工具全部免费——couplenamegenerator.com 五个工具完全免费、不限次数、免注册；namecombiner.com 自称 100% 免费、无使用限制、保存和下载也免费；shipname.net 免费、浏览器本地运行、无任何付费入口。手机 App 免费靠广告：NameMash 唯一付费项是去广告（Remove Ads Forever 买断 + 24 小时免弹窗通行证 — why: 本站定价应保持核心生成免费，变现靠广告或轻量增值（去广告、纪念卡片），与市场惯例一致。 (from dijiang:turn_166f205777e34f68af8c)

## Open issues
- 2026-12-05 · 图片只能两条渠道到站：开放图库按 fallback_query 撮合（CC0/公有领域/CC BY），配不上时用 ai-generated-original 的内联 SVG 光栅成 .png；本工作区没有画图模型，不要再写 ai-image-generated 的写实生成条目，那样只会退化成图库搜索。 — why: 本工作区两项实测约束：Asset generation capability 明确 image drawing 不可用，官方媒体目录为零；首屏那次实测图库返回的是蓝门前两人合影，与“凑在一个手机前”不符，只能改检索词或走代码图形。 (from run_3e88e401-9b3)

## Lessons
- 2026-12-05 · lib/content.ts's section sanitizer flattens each `items` entry; a plain-string item (content/pricing.json "compare" has six) was silently dropped, so the pricing comparison rendered as blank boxes. Keep the sanitizer's s — why: Three renderers and the sanitizer all typed items as {title, body}; the fix had to widen Item to `{title?, body?} | string` in Blocks.tsx and lib/content.ts and branch in Blocks, DocPage, llms-full.txt route and PageRenderer — anything reading section.items mu (from run_6cb9d174-9ad)
