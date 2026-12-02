# 更新日志(Changelog)

本文件记录「问问大师」的所有重要变更。

格式参照 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。产品正式版本号以 `src/product-copy.js` 的 `PRODUCT.version` 为准；npm 包版本遵循[语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased] - 2026-11-12 · V6.1 引路人革新 / 首屏内容流 / 按钮元素化 / 卡片合并 / 结果页排版修正

### 修复（预告页「跳过」后看到报告页侧菜单栏）

- **现象**：从漏斗进入、预告页点「直接看报告」或右上角 ×，之后看到报告页侧边菜单栏。
- **根因**：`src/ui/funnel-teaser.js` 的 `close()` 只做了 `root.remove()`，没有交还焦点。覆盖层带 `aria-modal="true"`，移除后 `document.activeElement` 变成 `<body>`；`main.js` 里 `if(!teaserEl) focusSafely(p2MenuBtn)` 只在「预告没打开」时执行，走不到。于是键盘焦点停在文档根部，下一次 `Tab` 从开头遍历。
- **第二处缺陷**：结果页抽屉 `#p2MenuDrawer` 只靠 `transform: translateX(-100%)` 移出屏幕，**关闭态仍然在 Tab 序列里**（首页抽屉早就有 `inert`，结果页漏了）。两条叠加，用户往后 `Tab` 就会「跳进」看不见的侧菜单——看起来像侧栏自己弹了出来。
- **修复**：打开预告时记录原焦点、给 `#page2` 加 `inert`；关闭时先在 DOM 上移除覆盖层，再按 `returnFocus → #p2MenuBtn` 的顺序交还焦点，并解除 `inert`。结果页抽屉补 `aria-hidden="true" inert` 初始态，`toggleP2Menu()` 同步维护 `inert` / `aria-hidden` / `aria-expanded`，关闭时若焦点还在抽屉内则还给菜单键（与首页抽屉一致）。
- **回归为什么没拦住**：`tools/test-funnel-report-handoff.mjs` 里断言的 `.ft-cta` / `.ft-kicker` / `.ft-close` / `#traitSelection` 早就不存在了（现役是 `.funnel-teaser-cta` / `.ft-identity` / `.ft-skip-top`），这条 Puppeteer 用例从改名起就必然失败，而它不在 `test:unit` 里，一直静默。现在选择器改为现役结构，并补上「关闭后焦点必须是 `p2MenuBtn`、不得留在 body」「抽屉关闭态与打开态的 `inert`」等断言；`tools/test-entry-flow.mjs` 新增 7 条不依赖浏览器的静态断言，锁住焦点还原顺序、`inert` 维护与「回归脚本不得再引用已删除类名」。
- **验证**：`npm run build`（`main` 455.33 kB）、`test:unit`、24 个非 Puppeteer 回归、`test-build-integrity`、`audit:global`（15/0）、`audit:deep`（75 PASS / 5 INFO / 2 WARN / 0 FAIL）、`check:copy` 全绿；jsdom 实跑关闭流程，修复前焦点为 `<body>`、修复后为 `p2MenuBtn`，一次 `Tab` 落在 `#p2ShareBtn` 而非抽屉内按钮。
### 变更（工具接线：12 个沉睡工具真正接上 UI）

- **背景**：`src/tools2/` 下有 12 个完整实现的工具，但调度器只认三件套（星座 / 塔罗 / MBTI），其余模块被一份 800 余行的 `life-tools.js` 平行重写顶替——同名工具两套实现，且模块本体从未被加载。审计确认为「零引用资源」后，选择接线而非删除。
- **调度器改为按需加载**：`src/tools2/index.js` 用 `LAZY_TOOLS`（12 个 `() => import()`）承载模块本体，`TOOL_RENDERERS` 只保留三件套；`hasTool` / `mountTool` 统一入口，未命中回退 `src/tools/center.js`。首屏因此**不**静态引入这 12 个模块——静态引入会让 `main` 从 454 kB 涨到 864 kB，现在只多出约 137 kB 的按需 chunk。
- **竞态与占位**：`mountTool` 用自增 `loadSeq` 令牌丢弃过期结果，快速连点 A→B 只渲染 B；加载中先插 `.tw-loading` 骨架，期间被 `closeToolPage2()` 关闭则不再回填内容。`open()` 返回清理函数的工具（日历 / 风水 / 穿搭）在关闭或切换时逐个调用，避免监听器泄漏。
- **穿搭与工位补上真实入口**：它是唯一一个既不在 13 款工具目录、也没有菜单项的模块，只接调度器等于接了也用不到。现在工具目录新增第 14 张卡（`style`，日常决策分类），首页菜单加「今日穿搭与工位」，首页天气卡本身也变成入口（`role=button` + `Enter` / `Space` 可达，仅在首页那张绑定，报告抽屉里的读数卡不做跳转）。
- **删除平行实现**：`src/tools2/life-tools.js` 退场，工具页只剩模块本体一套实现，样式仍由 `src/tools2/tools2.css` 的 `tw-*` 单一来源提供。
- **回归**：新增 `tools/test-tools-wiring.mjs`（已进 `test:unit`），解析调度器表断言「目录 14 款 + 日历入口全覆盖、id 不重复、eager 恰为三件套、12 个按需工具逐个真实 `import` 并校验 `default.open / id / name / desc`、`life-tools.js` 不得回归」；`test-tools-ring`、`audit-global-data` 的工具数量断言同步到 14。
- **验证**：`npm run build`（`main` 454.99 kB / gzip 172.96 kB，`style` 独立 chunk 10.83 kB，无警告）、`test:unit`、24 个非 Puppeteer 回归、`test-build-integrity`、`audit:global`（15/0）、`audit:deep`（75 PASS / 5 INFO / 2 WARN / 0 FAIL）、`check:copy` 全绿；jsdom 实跑 14 款工具逐个 `open()` 均渲染出内容，竞态与加载中关闭均符合预期。

### 清理（无引用模块）

- **删除 `src/fx/armillary-western.js`**：西方浑天仪动效的旧实现，唯一引用者是它自己的测试；现役星盘场景已改用 `src/fx/` 下的其它模块，构建产物里也没有它对应的样式。
- **删除 `src/ui/guide-perspective.js`**：引路人视角卡的旧实现，只被测试引用；六位引路人的名字 / 头衔 / 专长已统一由 `GUIDE_V61`（`src/ui/entry-personas.js`）提供，路线文案由 `GUIDE_ROUTES`（`src/ui/guide-route.js`）提供。
- **连带退场**：`tools/test-armillary-western.mjs`、`tools/test-guide-perspective.mjs`、`tools/test-guide-perspective-browser.mjs`、`tools/preview-guide-companion-card.html` 一并删除，`package.json` 移除 `test:guide-perspective` / `test:guide-perspective:e2e`。
- **测试改走现役数据源**：`tools/test-guide-v61.mjs` 改用 `GUIDE_ROUTES` 断言六位引路人的标题 / 步骤 / CTA，`tools/test-first-entry-pwa.mjs` 改用 `GUIDE_V61[key].focus` 与 `.rep-guide-role` / `.rep-chapter-row` 结构断言，`shot-heroart.mjs` 等待选择器换到 `#s-ming .rep-cover`；README 与 `docs/v6.1-guides.md` 里对已删测试 / 预览页的引用同步去掉。
- **效果**：6 个文件退出仓库，测试基线与审计清单同步收敛，未新增任何跳过或注释掉的断言。
### 清理（无引用媒体资源）

- **删除 94 个零引用素材 / 4.5 MB**（`public/art/`）：全部是被 V6.1 换代淘汰的角色立绘及其眨眼 / 口型变体——`diyan-cinema3d*`、`earthfire-sovereign*`、`luye*`（含 `luye-3d*`、`luye-cinema3d*`、`luye.webp`）、`moonfox-cinema3d*`、`moon-fox-reimagined*`、`muse-cinema3d*`、`qinglan-renewed*`、`rongrong-{avatar,blink,speak}`、`suyan*`、`wenwen-reimagined*`、`xingling*` 旧版、`xingluo-cinema3d*`、`yuchen-cinema3d*`、`yuchen-empress*`、`zhiya*` 旧版，以及无人使用的 `group-{life,money,play}.svg`。现役立绘以 `src/character/characters.data.js` 为准；判据是「全仓（含源码 / 样式 / HTML / 工具 / 文档）零子串命中」，不是「测试没报错」。
- **`wenwen-reimagined.webp` 同步退场**：它只出现在 `public/sw.js` 的预缓存清单里，没有任何渲染用途。删掉文件与清单条目后，缓存升级回归（`tools/test-service-worker-upgrade.mjs`）改用它本来就该用的真实素材 `muse-lord.webp`，测试语义不变。
- **`APP_CACHE_VERSION` `v90 → v91`**：预缓存清单少了一项、素材也有删除，旧缓存需要换新（`src/ui/entry-personas.js` ↔ `public/sw.js` ↔ 三处测试断言）。
- **`tools/gen-tool-art.mjs` 不再 `rmSync` 整个 `public/art`**：它只生成 12 张工具底纹 SVG，却会把全部角色立绘与场景一起删掉，重新跑一次就等于毁站。改为逐文件比对后覆盖（`--force` 可强制重写），并去掉已无人引用的三张分组底纹。
- **`tools/test-portrait-edges.mjs` 跟上现役素材**：原本用模板拼 `art/${id}-cinema3d.webp`，命中被删的旧图。改为显式素材表（绒绒 / 纸鸢仍用 cinema3d，陆野改用 `luye-fullbody.webp`），区域换算成图片自身比例的分数坐标，绿幕边缘阈值按实测收紧；玉宸 / 月白的玉色与狐火取色点也换成新立绘上的实心像素（偏差 ≤ 6 才算通过）。
- **验证**：`npm run build`、`test:unit`、`test-build-integrity`、`audit:global`（15/0）、`audit:deep`（75 PASS / 5 INFO / 2 WARN / 0 FAIL）、`check:copy` 与 13 个非 Puppeteer 回归脚本全绿；源码 / 样式 / HTML / `sw.js` 里的 243 处 `art/` 引用对新文件逐一核对，缺失 0。
- **结果**：`public/art` 从 233 个文件 / 104 MB 降到 139 个 / 99 MB，留下的都是当前真在用的素材。

### 变更（结果页重构：DOCK 五入口 · 报告 / 命理 / WEN / 星相 / 工具）

### 变更（报告页推翻重做：一页只讲一件事）

### 变更（移动端体验优化）

- **工具页 3D 轮播在手机上撑爆**（最严重）：舞台写死 `528px`、卡片 `252×475`，而可视区只有约 500px（844 − 顶栏 63 − DOCK 66 − 间距），卡片底部被 DOCK 盖住；`updateRadius()` 又写死卡片宽 `229`，与 CSS 实际宽度不符，半径算小使中心卡被挤出屏幕。改为：舞台 `min(52vh, calc(100dvh - 260px))`、卡片 `min(78vw, 270px) × min(calc(100dvh - 300px), 420px)`；`updateRadius()` 读**真实布局宽度**，窄屏半径取「一屏放得下」的上限。
- **中心卡长期歪着**：`snapToNearest()` 只在拖拽时调用，`autoPlay` 默认开启且以 `0.08°/帧` 持续旋转，卡片长期停在 9° 这类角度，文字被圆角与 `overflow:hidden` 裁掉。现在松手/暂停后接近静止即吸附到整档；**窄屏默认暂停自动轮播**（想看动效可手动开）。判定用 `matchMedia` 而非 `innerWidth`，node 测试环境保持旧行为。
- **触控目标**：实测结果页有 22–33 个可点元素小于 44px。在 `@media (pointer: coarse)` 内统一抬到 44px，覆盖顶栏圆钮、命理/星相分段、报告出口、WEN 页图标钮与依据开关、工具页分类 chip、设置面板与回到顶部。多处需带 `!important` 并匹配原有特异性（`claude-refine.css`、`chat-master.css`、`ig-dock.css` 把尺寸锁死在 29–40px），`.ai-actions button` 用 `:is()` 提级才压得住。结果：`s-ming` 33 → 5、`s-report` 22 → 6、`s-astro` 22 → 5（剩余为横向窄按钮，高度已达标）。
- **可读性 / iOS**：窄屏关键小字抬到 11–12px 起步；输入框字号改为 `max(16px, 16px × var(--font-scale))`——既不触发 iOS 聚焦自动放大，也不违背用户自选的字号倍率。
- **验证**：`npm run build`、`npm run test:unit`、`npm run check:copy`；puppeteer 实跑 390×844 与 375×667，四页 + WEN，零页面报错、无横向溢出（首页 docW 与 viewport 一致）。

- **反馈**：用户指出「报告页面重新推翻重做页面都是重复」，要求重新梳理；同时「预告页应跳到报告页」。
- **重复点（实测）**：① 页头「报告」与顶栏身份行、卡内「月白 · 神秘人 · 同行」说了三遍；② 卡内「星盘一览：拖动星盘…」复读，但 3D 场景根本不在报告页，动不了；③ 三核数据条与引路人卡「星盘线索：太阳…月亮…上升」是同一组数据；④ 卡内命盘速读（日主/强弱/用神/格局）与「命盘线索：月柱·日柱」是同一批数据；⑤ 卡内路线四步与下方「完整报告」六张卡是两套导航；⑥「看一条提示」把页面已有的数值再说一遍。
- **根因**：`dropKnownFacts()` 去重函数写了却从未生效——`knownLabels` 永远是空 Set；而 `tileLabels` 的采集发生在其数据源（`.qr-card`）被搬走之后。
- **另一处缺陷**：速读卡是被 `append` **移动**到报告页的，导致命理 / 运势 / 关系三页各自丢失自己的速读卡。
- **重做**：报告页 = 「一张合并卡 + 一份出口清单」。合并卡内只留本页独有的东西：身份行、东西两栏锚点摘要（东方：日主/用神/当前大运/流年；西方：太阳/月亮/上升，带 `data-report-value` 既有键）、可点的引路人路线四步。删掉复读的「星盘一览」段、三核重复条、被搬来的速读卡。`#reportToc` 死容器移除（从未被写入）。下方目录改为 `report-exits`：只做合并卡做不到的事——分享海报 / 打印 / 复制文字，外加命理、星相两个直达入口。
- **速读卡归位**：不再跨分区搬动节点，命理 / 运势 / 关系各自保留 `.qr-card`；死代码 `makeChapter()` / `makeTheatre()` / `#reportToc` 一并删除。
- **预告页**：主按钮 `.ft-cta` 从「落第一站卡片」改为落**报告页**（`TJJumpReport('s-report')`），具体某站仍可从下面的路线 / 目录按钮直达。
- **配套**：`TJJumpReport` 支持不传 tab（停在该页默认分段）；`.report-lib` 样式整段替换为 `.report-summary` / `.report-exits`，摘要卡用合并卡同源的深色玻璃底；`tools/test-guide-companion-card.mjs` 的三条断言改为锁定「报告页只留一份摘要」「速读卡留在命理分区」。

- **本地预览修复**：`index.html` 原先无条件注册 `./sw.js`，开发服务器（5173/5174）也会被 Service Worker 接管——它按 network-first 取 HTML、缓存静态资源，旧 SW 会让预览页一直返回改动前的内容，表现为「点了跳不出结果页」。现在 dev 端口既不注册 SW，还会主动注销历史注册并清空 `caches`；生产构建的离线缓存策略不变。

- **入口**：底部 DOCK 从「东方 / 西方」两体系四标签改为五个并列入口——`报告`（`s-report`）、`命理`（`s-ming/s-yun/s-rel`）、`WEN`（`#aiFab[data-view="wen"]`）、`星相`（`s-astro`）、`工具`（`s-adv`）。顶部「东方 / 西方」体系开关移除，`src/styles/50-system-mode.css` 里的 `.sys-eastern/.sys-western` 显隐与 `ig-nav-icon-eastern/western` 图标切换一并清空（该文件保留占位以维持 `@import` 顺序）；`data-system-mode` 属性仍保留，因为 AI 依据与长报告还在读它。
- **报告页**：新增一级标题行 + 合并主卡 + 六项目录。合并卡不再把星相页的 3D 场景（`#w3d-astro`）搬进画面层——那会让「星相」页丢掉主角；改为在卡内渲染真实的星盘三核数值条（`guide-companion-trio`，太阳 / 月亮 / 上升，带 `data-report-value`），数值优先取 `western.astro`，未渲染过星相页时由 `getWesternProfile(ctx)` 现算。
- **命理页**：`命盘 / 运势 / 关系` 三个原 `section` 收成同页顶部切换（`#eastModeGroup`），DOCK 里只剩一个「命理」入口。
- **星相页**：`本命 / 运程 / 灵数` 三分域改由 `activateAstroTab()` 统一切换；3D 天象仪门禁改为 `#s-astro.sec.active && !body.wen-page`，`activeKey()` 跟随 `.astro-pane.active`。
- **WEN 页**：问问大师改为独立整页（`body.wen-page` + `#aiSheet.open`，`inset: 0 0 auto 0`，高度 `calc(100dvh - var(--ig-dock-height) - 24px - safe-area)`）。旧规则 `#s-report{display:flex}` / `#s-astro{display:flex}` 的 ID 优先级会压过 `.sec{display:none}`，已改为 `#s-report.active` / `#s-astro.active`。DOCK 中央入口与其余四项共用「图标 + 标签」结构（34px 实心圆 + 10px 文字），不再比胶囊还高。
- **顶栏**：`#p2Scroll` 移出 `.p2-top`，顶栏成为真正的吸顶行；新增 `#p2TopTitle` 身份行（报告 / 命理 / 星相 / 工具），由 `syncTopTitle()` 与 DOCK 高亮同步。
- **引路人路线**：`src/ui/guide-route.js` 的西方向导从 `card('s-ming','astro-core','western')` 改为 `card('s-astro', …)`，星罗的 `toc` 首项同步为 `s-astro`；文案「切到西方视图」改为「去『星相 · 本命』」。
- **缺字**：星盘文案里的 `☉ / ☽` 换成项目内的 `getWesternSvgIcon()` 线稿，避免字体子集缺字。
- **版本**：`APP_CACHE_VERSION` `v89 → v90`（`src/ui/entry-personas.js` ↔ `public/sw.js` ↔ 三处测试断言）；视频 `v76`、产品 `wen6.0` 不变。
- **验证**：`npm run build`、`npm run test:unit`（含引路人路线 / 合并卡契约）、`npm run check:copy`；puppeteer 390×844 实跑四页，确认星相页 3D `canvas: true`、WEN 整页 `390 × 754`、DOCK 五入口无溢出。

### 修复（结果页合并主卡排版回归）

- **反馈**：用户指出「结果页面的排版被搞得乱七八糟」，要求重新理清。定位到上一轮合并主卡在宽屏把内容层再拆成「数据 / 路线」两列：62% 内容层只剩约 420px，路线按钮被压到 66px 宽并逐字竖排；速读区仍沿用满幅画面时代的 57% 宽度，四张速读卡各约 50px；窄屏画面被压到 170px，人物裁切突兀。
- **重排**：`guide-companion-body` 恢复单列，速读在上、路线面板在下；合并卡内速读区改为 `width: 100%; max-width: none`；窄屏画面高度改为 `clamp(220px, 60vw, 280px)`；四步路线保持 2×2，≤380px 单列。
- **可读性**：全局 `h1 / h2 / h3` 的 `color !important` 曾把「专长标题」与「会带你这样读」压成近黑色；现分别用 `#fffaf4 !important` 与主题色 `!important` 覆盖，并把路线按钮 / 线索 / 边界说明的字号与行高回调到可读区间。
- **同步**：`tools/preview-guide-companion-card.html` 静态对照页、`docs/v6.1-guides.md` 布局说明、`tools/test-guide-companion-card.mjs` 与 `tools/test-guide-route.mjs` 的布局断言同步；合并卡结构、真实速读 DOM、四步动作、计算 / 评分 / 结论 / 输入数据边界均未改动。
- **验证**：`npm run build`、`npm run test:unit`、`npm run check:copy`；浏览器实跑 360 / 430 / 1280 宽度，东方与西方模式，确认路线按钮恢复横向可读、无横向溢出，标题对比度正常。

### 变更（首屏按钮改精致贴图，动效降到很轻）

- **反馈**：用户指出「首屏的按钮很丑」，方向选「精致的贴图」，动效选「降到很轻」。上一版六套 `polygon` 锯齿轮廓 + 粗金边 + 双层内描边 + 连续呼吸在 390px 首屏显得碎、硬、吵；本轮推翻轮廓实现，但不撤销「六位对应元素」与已合并的同行 / 引路人主卡。
- **贴图**：采用用户二选一选定的 `public/art/cta-foil.webp`（3840×640，132K）：近黑漆面、左右极细古金云水 / 星图箔纹、中央留白，无文字 / Logo / 人物。六位共用一张，`.cta::before` 以 `mix-blend-mode:screen` 叠在角色主题渐变上；各主题块只注入 `--cta-foil-hue` 旋相。统一 18px 圆角矩形、一圈极细金边；元素纹章收进 34px 小圆章，右侧补轻箭头。
- **人物差异**：`GUIDE_ELEMENTS` / `CTA_ELEMENTS` 增 `texture` 与 `foilHue`；月白 `157deg` 月牙水波、玉宸 `26deg` 玉圭、夕瑶 `-71deg` 四瓣桃花、焱绒 `-8deg` 元宝金锭、絮羽 `-3deg` 斜角塔罗牌、星罗 `180deg` 星芒。`fmApplyPersona()` 仍同步写入元素说明与 `title`，主题渐变与六枚 SVG 纹章保留。
- **动效**：删除 `ctaPulse` 与 `infinite alternate`，静止后不呼吸、不闪烁；入场沿用全局 `.rise`，只留 1px hover 位移、`.10` 阴影、active `scale(.99)` 与按钮自身 2px focus-visible 焦点环，全局 `prefers-reduced-motion` 回退不变。
- **离线**：贴图写入 `public/sw.js` 的 `OPTIONAL_ASSETS`，`APP_CACHE_VERSION` / `wenda-cache-*` 同步升 `v79`；`tools/test-guide-route.mjs` 与 `tools/test-guide-v61.mjs` 的版本断言、README / `docs/content-flow.md` / `docs/v6.1-guides.md` 同步。视频 `v76` / `?v=76`、产品 `wen6.0` / npm `6.0.0` 不变。
- **对照与回归**：重做 `tools/preview-cta-shapes.html`（六位贴图 + 改动前异形基准）；`tools/test-guide-cta-shape.mjs` 改为 25 项断言，校验共用贴图、六组色相、跨页小表、无旧 `clip-path` / 连续呼吸、纹章 / 换人 / 焦点环 / 离线缓存；`tools/test-guide-companion-card.mjs` 改查贴图色相。浏览器实跑覆盖 390×844 六位主题、键盘焦点、`prefers-reduced-motion`、贴图 200 与 `test:funnel-exit` / `test:home-offline`；旧浏览器回归里 5 处残留的 `?v=75` 视频断言同步到当前 `?v=76`。
- **未动**：`#btnStart`、文案「进入命盘厅」、点击行为、阅读路线、报告合并卡、排盘 / 评分 / 结论 / 输入数据边界；未新增人物贴图，也未改动视频素材。

### 变更（同行卡与引路人卡合并，推翻重做报告首屏布局）

- **此前**：`#s-ming` 顶部是两张紧挨着的卡——`.result-character-hero`（满幅人物场景 + 速读 + 3D 星盘）和 `.guide-perspective`（白底小卡：身份 / 专长 / 线索 / 反思 / 四步路线）。同一位引路人的身份与「带你读」的说明出现两遍，前者暗底满幅、后者白底窄卡，视觉与信息都被切成两段。
- **定案**：按用户「把这两张卡片的内容合并在一起，推翻重做布局设计」改成**一张主卡** `#characterResultHero.is-guide-companion-merged`。右侧（宽屏）/ 顶部（窄屏）是独立的 `guide-companion-visual` 画面层，只放人物、场景与 3D 星盘；左侧是 `guide-companion-shell` 内容层，按「身份一行 → 真实速读 / 星盘 → 引路人视角 → 四步可点路线 → 边界说明」一条动线排下去。引路人卡不再另起一张白底卡，而是收进主卡的 `guide-companion-route` 面板。
- **重做布局**：宽屏 62% 内容 / 38% 画面分栏，内容层再分「数据 / 路线」两列；≤760px 改为画面在上、内容在下；四步路线改 2×2 紧凑网格，≤380px 单列并收起次要说明。卡片加主题色左轨、圆角与柔和阴影，发光与 3D 拖动区域分离；`prefers-reduced-motion` 与 `forced-colors` 都有对应回退。
- **不丢契约**：`#characterResultHero`、`.qr-card`、`.sys-eastern` / `.sys-western`、`#w3d-astro`、`.result-character-figure`、`.result-portrait-toggle`、`.guide-perspective-*`、`.guide-route-btn` 全部保留且仍在同一张卡内；四步按钮继续调 `runGuideAction()`，只改阅读顺序，不写输入、不重算、不碰评分 / 结论 / AI 改写。人物切换失败时原有速读与星盘仍按旧链路还原。
- **文案口径**：`src/product-copy.js` 的「阅读报告」与「引路人」术语改为「合并后的同行 / 引路人指引卡」，`npm run sync:copy` 同步到 README 与漏斗页；README 体验流程、`docs/content-flow.md` 流程表同步。
- **回归**：新增 `tools/test-guide-companion-card.mjs` 并纳入 `npm run test:unit`；`tools/test-guide-route.mjs` 增补合并结构断言。新增 `tools/preview-guide-companion-card.html` 静态对照页，不进构建产物。
- **未动**：产品版本 `wen6.0` / `6.0.0`、视频 `v76` / `?v=76`、当时的 SW `wenda-cache-v78`；三处生成区块由 `npm run check:copy` 校验一致。上一轮「按钮按引路人元素换形状」的改动当时保留（后续用户反馈已把异形轮廓换成精致贴图，见本节首条）。

### 变更（「进入命盘厅」按钮按引路人元素换形状）

- **此前**：漏斗首屏主按钮是六位共用的 `border-radius:8px` 矩形 + 双层内阴影，只随主题色变；选谁形状都一样。
- **元素映射**：`src/ui/entry-personas.js` 新增 `GUIDE_ELEMENTS` 单一数据源，按已过审的 2D 定妆道具 / 场景符号定六位元素与形状：月白 月与水 → 月牙水波（狐火 / 水面 / 狐面具）、玉宸 玉与木 → 玉圭（绿玉凤冠 / 玉印 / 竹影回廊）、夕瑶 桃花与红线 → 四瓣桃花（红线 / 桃花簪 / 同心结）、焱绒 金与铜钱 → 元宝金锭（算盘 / 铜钱串 / 元宝）、絮羽 羽与牌 → 斜角塔罗牌（悬浮牌弧 / 羽毛）、星罗 星与黄道 → 星芒（星图卷 / 黄道环 / 星座连线）。funnel.html 保留同值小表，由新回归校验不漂移。
- **形状实现**：六个 `html[data-funnel-persona]` 主题块各注入一条百分比 `--cta-clip: polygon(...)`（随按钮宽度缩放、无新增素材）；`.cta-edge` 与 `.cta` 叠用同一轮廓做金边，`clip-path` 会裁掉元素自身外阴影 / outline，因此呼吸发光改由外层 `.cta-wrap` 的 `drop-shadow` 承担，焦点环也放在外层 `:has(.cta:focus-visible)`；入场 `riseIn` 与呼吸 `ctaPulse` 改成并行，避免 `animation` 相互覆盖。按钮本体仍保留角色主题 `linear-gradient`（配色回归依赖 computedStyle）。
- **纹章**：按钮内新增 20px 描边 SVG，六位各一枚（月牙 / 玉圭 / 桃花 / 铜钱 / 塔罗牌 / 星芒），默认隐藏、按当前引路人显示一枚；`fmApplyPersona()` 同步写入 `data-guide-element` 与 `title`。文字「进入命盘厅」、入口动画、点击行为与全部计算 / 评分 / 结论边界不变。
- **对照页**：新增 `tools/preview-cta-shapes.html`，并排摊开六套形状 / 纹章 / 配色与改动前的矩形基准，供无浏览器环境下逐位比对；不进构建产物。
- **回归**：新增 `tools/test-guide-cta-shape.mjs`（当时 19 项断言）并纳入 `npm run test:unit`，校验元素 / 形状 / 依据六位互异、跨页小表逐值一致、六条轮廓互异且全为百分比、形状真的接到 CSS、纹章与换人接线、对照页同源；后续贴图重做已改为 25 项断言。
- **未动**：产品版本 `wen6.0` / `6.0.0`、视频 `v76` / `?v=76`、SW `wenda-cache-v78`（HTML network-first、静态资源带 hash，无需升缓存版本）；三处生成区块未改，`npm run check:copy` 保持一致。

### 变更（首屏内容流梳理）

- **问题**：漏斗首屏底部堆了 7 行小字（身份 / 作用说明 / 路线标题 / 四步 chips / 「哪里可点」/ 两行隐私与免责）并套一层边框卡片；预告页首屏允许 80–120 字开场白，下滑后四张卡片连成文字墙，「完整目录」与「四步路线」重复；同一句作用说明在三个页面出现。
- **漏斗首屏**：只留「身份一行 + 路线一行 + 进入按钮 + 隐私一行」。删掉重复的「引路人决定先看哪张卡…」「预告页与报告里可直接点开这四步」与免责行；四步路线从边框卡片改为紧凑可点条，点它打开已有的「使用指南」（支持 Esc 关闭并归还焦点）。六位专长仍在右上角切换菜单里。
- **预告页**：云端开场白 80–120 字 → 40–60 字并升 `wen_teaser_copy_v3`（旧长文案不再命中缓存），长度守卫同步收紧；本地兜底从四个分句压成 `route.opening` + 一句日主，删除 30 字日主性格表、与 `route.opening` 重复的 `lead` 和「下面三处」引导；`ft-open` 行距 2 → 1.85。
- **内容层**：「完整报告目录」改为 `<details>` 默认收起（仍可点、仍标路线起点），路线说明与信任行各压成一句；四柱 / 钩子 / 四步三张卡片保留。
- **单一文案源**：`FUNNEL_PERSONAS` 里已无人读取的 `lead / circle / hooksTitle` 全部删除，开场白与钩子标题统一由 `src/ui/guide-route.js` 提供。
- **文档**：新增 `docs/content-flow.md`，写明一屏一件事、一句只出现一次、解释按需展开三条原则、流程表与首屏文字预算；README 补入口说明。
- **回归**：`tools/test-guide-route.mjs` / `tools/test-entry-flow.mjs` 新增断言，锁定首屏不重复解释、路线条可点、目录默认收起、开场白字数与单一文案源。
- **未动**：引路人六条路线与四步动作、计算 / 评分 / 结论边界、产品版本 `wen6.0` / `6.0.0`、视频 `v76` / `?v=76`、SW `wenda-cache-v78`（HTML network-first、静态资源带 hash，无需升缓存版本）。

### 变更（头图冲击感）

- **人物放大压场**：合并主卡视觉区里立绘原本缩成小小一个居中站着（用户反馈「没有冲击感，就呆呆得站在那里」）。现立绘放大到视觉区高度的约 1.36 倍、底部沉入渐隐，呈压场式半身压近构图；身后加主题色光晕与投影聚焦，背景不透明度提高。
- **微动（仍不用视频）**：人物入场时升起淡入，待机有极轻的呼吸浮动；背景做 26 秒极缓推镜。遵循既定微动态口径——人物近乎静止、环境在动；系统开启「减少动态」时全部关闭。
- **离线缓存**：`APP_CACHE_VERSION` 升 `v82`（`wenda-cache-v82`），视频素材版本 `v76` 不变。

### 变更（合并主卡去重、头图改立绘）

- **合并主卡内去重**：同行主卡合并后，速读瓷砖与阅读路线仍有重复——路线卡线索行剔除速读瓷砖已展示的事实（日主 / 用神等；某侧事实被全覆盖时整行省略），速读自带的三个跳转 chips 与路线四步作用重复，一并移除，只留路线四步。
- **头图改静态立绘**：主卡视觉区原先放引路人的 invite 竖版视频，版式不搭（用户 2026-11-12 定）；改用每位角色的定妆立绘，视频只保留在漏斗入口 / 问卷 / 仪式场景。
- **离线缓存**：`APP_CACHE_VERSION` 升 `v80`（`wenda-cache-v80`），视频素材版本 `v76` 不变。

### 删除（雷兹与旧人物特质）

- **雷兹整体删除**：角色数据（`characters.data.js`）、首页主题、推演仪式主题样式、离线缓存清单与全部 11 个素材文件（立绘/表情/头像/场景/四段视频）一并移除；引路人测试改为断言其不存在。
- **旧人物特质体系删除**：`HOME_THEMES` 的 `trait`（标签/说明/标记）整表移除，主题色改为顶层 `accent`；首页摘要、推演署名、报告署名与分享海报改以角色本名（引路人优先）示人，海报标题由「我的特质」改为「我的同行者」。
- **特质轮盘界面删除**：`index.html` 的 `#traitSelection` 整段、`src/trait-selection.css` 与 `home-theme.js` 内轮盘/抽选/遮罩逻辑全部移除；报告里从未接通的「换特质」按钮与 `onReselect` 管线一并删除。漏斗存储键 `trait` 为兼容旧档案保持不变。
- **离线缓存**：`APP_CACHE_VERSION` 升 `v78`（`wenda-cache-v78`），视频素材版本 `v76` 不变。

### 新增（引路人真正起作用：阅读路线）

- **单一功能契约** `src/ui/guide-route.js`：六位引路人各有 `role / opening / hookTitle / cta / chips / toc / entry / steps`。`steps` 是真实动作——跳报告卡片（`jumpTo`，可切东方 / 西方视图）、打开工具中心对应工具（`openToolPage`）、把问题预填进「问问」（不代发）。未知人物键回退月白；报告主题键 `xingling` 与漏斗人物键 `xiyao` 统一解析。
- **预告页按专长改写**：`src/ui/funnel-teaser.js` 不再六人共用「换柱 / 评分 / 明年流年」三句，改由 `buildGuideHooks()` 按专长从 `window._ctx` 与 `window.__w3dData` 只挑真数据（事业→大运 / 事业评分 / 流年，姻缘→日支 / 感情评分 / 金星月亮，占星→三核 / 年柱 / 大运……）；报告目录按路线重排并标「路线起点」，工具行改成这位引路人真正会打开的那一款。新增四步可点路线卡片与可点目录；主 CTA 直接落到第一站。
- **「引路人指引」不再只是反思问题**：`src/ui/character-report.js` 的视角卡追加同一张四步路线（可点按钮），说明文案改为「只决定先看哪张卡、用哪个体系、打开哪款工具与追问方向，不改变排盘或评分」；`src/character-report.css` 补按钮 / 高对比样式。
- **入口页先说清楚作用**：`public/funnel.html` 首屏新增「这位引路人会带你走」chips，随选人切换；与 `GUIDE_ROUTES.chips` 逐值一致，变更由 `tools/test-guide-route.mjs` 拦截。
- **跳转补全**：`src/ui/navigation.js::jumpTo()` 增加 `.wastro-pane / .whoro-pane / .wnum-pane / .sec-pane` 唤醒，西方卡片与分区标签页里的卡片跳转后真的可见。
- **文案口径**：`src/product-copy.js` 的使用指南 / 术语 / 常见问题与「关于」改为「引路人决定阅读路线，不参与计算」，三处生成区块由 `npm run sync:copy` 同步；云端开场白新增通用「具体作用 / 路线标签」提示并升缓存 `wen_teaser_copy_v2`，仍不上传姓名、生辰、四柱或评分。
- **离线缓存**：`public/sw.js` 升 `wenda-cache-v76`，`APP_CACHE_VERSION` 与视频素材版本 `GUIDE_VIDEO_VERSION=v75` 解耦，避免改文案时误改 `?v=75` 视频 URL。
- **回归**：新增 `tools/test-guide-route.mjs` 并纳入 `npm run test:unit`；校验六条路线、真实卡片 / 工具目标、跨页 chips、钩子纯函数与不改写输入。`npm run test:guide-v61` 改查 `APP_CACHE_VERSION`。

### 新增（引路人全面革新）

- **六位引路人定版**：月白（神秘人·全能推演，默认）、玉宸（事业推演）、夕瑶（姻缘推演）、焱绒（财富推演）、絮羽（卡罗大师·西方卡罗牌塔罗推演）、星罗（新增·西方占星师）。专长方向在 `src/ui/guide-perspective.js` 只读取已算出的结果，不改写排盘数据。
- **24 段人物视频接入漏斗四段**（入口 / 问卷 / 仪式 / 邀约）与交接预告；报告头图改用邀约视频，按视口、页面可见性与 `prefers-reduced-motion` 自动播放或暂停，poster 为定妆静帧，解码失败不黑屏（`src/ui/guide-video.js`）。
- **V6.1 回归套件** `tools/test-guide-v61.mjs`：校验六位引导方向、跨页配色逐值一致、2D 素材与 24 段视频齐备、旧 3D 立绘退场、版本与缓存版本；已纳入 `npm run test:unit`。

### 变更（形象与配色全面换新）

- **全站换用 2D 定妆**：六位主应用角色改用透明全身立绘（`*-v61.webp`）与同版头像（`*-v61-avatar.webp`），弃用旧 3D 电影渲染立绘、逐帧表情贴图与火焰王座 / 星扇等道具；报告、首页、推演过场、分享海报与对话头像同步换新。星罗场景改用自己的观星室，不再借絮羽大厅。
- **主题配色对齐定妆**：夕瑶调为更饱和的桃花粉 `#ff9ac6`；焱绒弃旧三文鱼红，改黑金掌柜 `#dfb36c` / `#0e0a07`；絮羽改梅子紫底 `#160d1a` ＋ 烛光金；玉宸强调色改翡翠金 `#d3dda6`。三处数据源（漏斗 CSS、预告页 PALETTES、主应用 trait.color）逐值一致。
- **入口选择器**逐条标注六位引导方向；交接遮罩静态默认回到月白。
- **版本口径**：产品版本与 npm 包版本维持 `wen6.0` / `6.0.0`（V6.1 是引路人革新规格，不是对外版本号）；Service Worker 缓存随本次路线功能升 `wenda-cache-v76`，`npm run check:copy` 继续校验原版本口径。

## [wen6.0] - 2026-11-10

### 文档（README 重写与产品定位统一）

- **README 重写**：按「项目简介 / 核心特性 / 体验流程 / 快速开始 / 新手入门 / 技术架构 / 质量保障 / 隐私与外部服务 / 版本 / 贡献」重新组织，补齐沉浸式体验分层、分层阅读、设计原则，以及本地开发、构建、部署与测试验证说明；在线体验、仓库与 CI 链接更新为 `kynessiscozy/wen6`。
- **产品定位统一为「沉浸式命理推演应用」**：README、应用内「关于问问大师」、`public/manifest.webmanifest`、页面 description 与复制报告水印统一口径，明确「计算与叙事分离、引路人不参与排盘、AI 不改写命盘数据」。
- **版本标识统一为 wen6.0**：`src/product-copy.js` 的 `PRODUCT.version` 与 `package.json` 的 `productVersion` 同步改为 `wen6.0`；`npm run check:copy` 增加旧标识 `wenV6` 的反向校验；2026-11-06 的发布条目保留为当时记录并加注说明。
- **新手入门重写**：使用指南 5 个标签统一更新，新增「速读与专业数值」说明与术语条目；常见问题补充分层阅读建议；关于与免责声明补充沉浸式体验、引路人叙事及 AI 内容的边界说明。
- **修正过时表述**：移除文档中已下线的「新手版 / 大师版」切换描述，统一为当前的分层阅读：「新手解读」速读 + 分区标签 + 默认收起的「查看专业数值」。
- 验证：`npm run sync:copy` 三份产物一致，`npm run check:copy` / `npm run build` / `npm run test:unit` 通过。

### 变更（历史品牌标识统一为 WEN）

- **包名**：`package.json` 与 `package-lock.json` 的 npm 包名由 `wendi` 改为 `wen`（npm 包名不允许大写）；产品名、版本号与私有发布配置不变。
- **分享海报**：海报底部水印由 `WENWEN` 改为 `WEN`，与统一品牌标识一致。
- **AI 请求标识**：OpenAI 兼容请求的 `X-Title` 由 `Wenwen Dashi` / `Wenwen Dashi Tool` 改为 `WEN` / `WEN Tool`；内置模型与 OpenRouter 的服务端点不变。
- **文档**：README 增加项目代号 WEN；历史更新日志中的 `wendi 时期` 标题改为 `WEN 时期`。
- **兼容范围**：本次仅调整品牌层。角色 id `wenwen`、`src/character/wenwen.js`、`public/art/wenwen-*.webp`、CSS 选择器与 Service Worker 缓存路径保持不变，旧档案与离线缓存不受影响。
- 验证：`npm run check:copy` / `npm run build` / `npm run test:unit` 通过。

## [wenV6] - 2026-11-06（正式版）

> 本条目为 6.0 正式版的发布记录，当时对外标识为 wenV6；自 wen6.0 起统一写作 `wen6.0`，历史内容保留不改。

### 重构（清理 + 拆分成多个模块）

- **素材清理**：`public/art` 中 31 个无引用旧素材（`diyan-entry-live.mp4`、`*-blink.webp`、`*-avatar.webp` 等，共 7.1MB）移出仓库；浏览器实测首页与预告页零 404，角色立绘、头像、视频全部正常。素材总量 235 → 204 个，84.6MB → 77.5MB。
- **调试输出**：`main.js` 6 处 `console.log` 改为带模块前缀的 `console.warn`（`[profile]` / `[archive]`），保留 IndexedDB 失败诊断能力。
- **样式拆分**：`src/styles.css`（3342 行 / 232KB）按原有章节拆成 `src/styles/` 下 14 个文件（base、chat、连接状态、AI 设置、工具结果页、弹窗、横幅、体系模式、西方、工具卡片、长报告、新手引导、轮播），入口只保留 `@import` 顺序表。拆分前后样式内容逐行一致，构建产物 CSS 哈希不变（`index-vSg5eMxk.css` / 520.93KB）。
- **脚本拆分**：`main.js` 1937 → 1408 行。抽出 `src/app/glossary.js`（GLOSSARY 词表 + 右键/长按菜单 + 选区胶囊 + Dock 操作条）与 `src/app/profiles.js`（IndexedDB 档案库 + 存档读档 + 导入导出），排盘动作通过 `initProfiles(calc)` 注入，避免双向依赖。
- **测试适配**：新增 `tools/read-styles.mjs`，`test-tools-ring` 与 `test-theme-cascade` 改为按顺序拼读 `src/styles/`；新增 `tools/smoke-assets.mjs` 检查页面资源 404。
- 验证：`build` / `check:copy` / `test:unit` 全通过；`test-persist` 存档 → 刷新 → 读档全流程通过，`test-firstscreen` 通过；`test-theme-cascade` 的「选择之前不显示说明」断言在拆分前后同样失败，属既有环境问题，非本次改动引入。

### 变更（全局文案去除第三方平台品牌）

- 用户可见文案里不再出现「WorkBuddy 云服务」字样，默认 AI 提供方统一称为**内置模型**：AI 设置面板的下拉选项改为「内置模型（免密钥・默认）」，说明段改为「由应用内置的模型能力提供回复」，分节标题改为「内置模型状态」，可用状态徽标改为「内置」。
- 常见问题、隐私与数据说明、`index.html` / `funnel.html` 的内嵌条文、README 功能清单同步改口径（由 `src/product-copy.js` 统一生成，`npm run sync:copy` 落盘）。
- 运行时错误提示去掉品牌：`workbuddy-cloud.js` 的未授权 / 额度 / 请求 / 调用失败提示统一改为「内置模型…」；`ai-insight.js` 缺 Key 时的引导改为「切换为「内置模型」」。
- 内部标识保持不变（提供方 id `workbuddy`、模块名、SDK 依赖、接口地址），仅改对外文案，不影响鉴权与调用链路。
- 验证：`check:copy` 三份文件一致、`test:unit` 全通过；`dist` 全量检索无「WorkBuddy 云服务」残留，`index.html` / `funnel.html` 与主包内新文案已生效。

### 变更（预告页重构：整屏视频 + 下滑揭幕）

- **版式重做**：原来的「300px 视频缩略图 + 四张卡片纵向堆叠」改成沉浸式结构——引路人的邀请视频铺满整屏做底（宽屏时居中成一块银幕，两侧用同帧虚化铺底），首屏只留人物标识、一句开场白与下滑提示，向下滑才展开四柱、三句话与报告目录。
- **开场白改为云端流式**：新增 `src/ui/teaser-copy.js`，通过已接入的云服务流式生成开场白并逐字渲染，命中本地缓存（按人物 + 日主 + 关注点，最多 12 条）时不再发起调用；请求失败、被中止或离线时静默回退本地文案。只上传引路人称谓、日主天干与关注点标签，**不上传姓名 / 出生日期时辰 / 四柱 / 评分**；四柱、评分、大运流年等真实数据始终本地渲染，不交给模型改写。
- **信息层级细化**：四柱改为干支两行大字、日柱高亮；日主 / 格局 / 当前大运拆成标签+值三行；三句话改为带序号的条目；报告目录改为「分区 / 速读标题 / 评分」三列。
- **交互与可访问性**：新增顶部滚动进度线、内容块下滑浮现（`IntersectionObserver`）、常驻底部主按钮；`prefers-reduced-motion` 下不下载视频、只留海报静帧并取消全部动效；关闭 / 跳过 / Esc 立即暂停并释放视频、中止在途文案请求。
- 验证：390×844 首屏高度精确等于视口、无横向溢出、底部按钮与文案零重叠；桌面 1280×800 视频居中成银幕；浏览器实测外网请求被拦截（未触发任何模型调用）、纯本地回退正常；`build` / `check:copy` / `test:unit` 全通过。
- 新增 `tools/preview-teaser.html` + `tools/test-teaser-visual.mjs`：不经漏斗流程也能直接渲染预告页并做视觉/交互验收（默认拦截所有外网请求，不会产生计费调用）。

### 变更（首屏手机全屏适配加固）

- **动态视口高度**：`funnel.html` 的 `html,body` 与全屏层（`.bg` / `.screen` / `.fm-overlay` / `.fm-drawer`）改用 `100dvh`（旧浏览器回退 `height:100%` + `inset:0`），避免 iOS / Chrome 地址栏收放时底部被遮；`body` 加 `overscroll-behavior:none` 防止橡皮筋露白边。
- **安全区兜底**：4 处 `env(safe-area-inset-*)` 补 `, 0px` fallback，避免旧 WebView 整条 `padding` / `top` 声明失效。
- **PWA 全屏一致性**：`index.html` 补 `apple-mobile-web-app-capable=yes`，从主屏启动或页面跳转后不弹浏览器工具栏；不加 `black-translucent`，避免浅色主题下状态栏白字不可读。
- **安装提示避让**：`pwa-install.js` 在漏斗首屏（`html[data-funnel-persona]`）把「安装到桌面」胶囊移到右上角人物切换控件下方，不再压住「进入命盘厅」主按钮；其它页面位置不变。
- 验证：390×844 / 375×667 / 412×915 三种视口全屏层高度精确等于视口、无滚动溢出；CDP 模拟刘海（top 47 / bottom 34）下顶部按钮避让 47px、底部内容留 34px、安装按钮与主 CTA 零重叠；`build` / `check:copy` / `test:unit` 全通过。

### 变更（结果页 DOCK 栏显示功能文字）

- 放开 `ig-dock.css` 中 `.ig-nav-label` 的屏幕阅读器专用隐藏（1px + clip），改为图标下方常驻显示 10px 文字标签；`.tab-item` 由 grid 居中改为纵向 flex（图标 + 3px 间距 + 文字），选中项文字加粗提亮，窄屏（≤350px）降到 9px。
- 文案沿用 `main.js` 的 `setSystemMode()`：东方「命盘 / 运势 / 关系 / 工具」，西方「占星术 / 星座全览 / 生命灵术 / 工具」，切换体系时自动更新。
- 中央「问问大师」光球入口保持纯图标（`aria-label` 完整），不改变其强调视觉。
- 浏览器实测：4 个标签均可见（20–41px 宽 / 12px 高），东方 / 西方文案切换生效；构建与静态测试全通过。

### 变更（侧边菜单样式统一，以结果页为基准）

- **合并两套重复样式**：`enhance.css` 里首页 / 结果页近乎逐行重复的汉堡按钮、遮罩、抽屉、头部、关闭按钮规则合并为一套逗号选择器，统一 42px 圆形按钮、`min(300px,82vw)` 抽屉、`16px` 内容内边距、实色背景与标准描边。
- **移除首页专属外观覆盖**：`liquid-glass.css` / `character-theme.css` 中只作用于首页菜单的玻璃化与人物主题规则（透明抽屉、28px 圆形关闭按钮、无边框头部、大写分区标题、44px 主题色按钮）全部去掉，仅保留首页按钮在 `character-header` 内所需的布局定位；补上两页共用的 `focus-visible` 描边，清掉从未使用的 `.p2-menu-title` 死选择器。
- **内容结构按功能保留**：首页仍是分区列表（每日建议 / 最近推演 / 命盘档案），结果页仍是双列图标卡片；天气卡与底部三项页脚按钮两页共用。
- 浏览器实测：按钮 / 抽屉 / 遮罩 / 头部 / 关闭按钮的计算样式逐项一致，内容区 padding 一致；唯一保留差异是首页浮动按钮的 `z-index:1100`（定位所需）。

### 变更（代码清理：合并重复实现）

- **AI 提供方去重**：`deepseek.js` / `openrouter.js` 原有 59 段完全相同的 8 行代码块（超时控制、SSE 解析、连接状态机、模型自动降级、工具解读提示词）。抽出 `src/ai/openai-compatible.js` 公共内核，两家服务只保留端点、模型表、请求头、token 上限与长度规则配置；导出签名、常量与 `modelLabel` 行为逐项比对无差异，约减 175 行。
- **引路人素材单一数据源**：11 个结构相同、不含逻辑的人物 js 合并为 `src/character/characters.data.js`，由 `defineCharacter()` 深度冻结保证不可变性；`home-theme.js` 与两个角色测试的 import 同步收敛，11 个角色对象逐字等值校验通过。
- **删除零引用遗留文件**：根目录 11 个一次性诊断脚本、3 个 demo 演示页、5 个 check/probe 脚本（全量引用扫描确认 0 引用）。`tools/archive/` 因被 `CLAUDE-STYLE.md` 明确引用而保留；旧 `src/tools/` 兼容层是 tools2 异步加载完成前及加载失败时的降级入口，保留。
- 全量扫描结论：`src/` 下 128 个模块均有 import 入边、5 个依赖全部在用、版本相关字符串均为有意保留的历史记录与生成器反向断言，故未做无关删改。构建与 `check:copy` / `test:unit` 全部通过。

### 变更（正式版发布：版本号与文案全局统一）

- **产品正式版本号定为 wenV6**：移除 Beta 标记，`package.json` 包版本升为 `6.0.0` 并新增 `productVersion / productName / release`；README 徽章、分享长报告海报水印、审计与算法验证工具标题同步。源码仓库名 `wenV5` 与历史 release 链接属于历史沿用。
- **建立唯一文案源** `src/product-copy.js`：使用指南（5 标签）、关于问问大师、免责声明三份文案由它生成，`npm run sync:copy` 同步到 `index.html` / `public/funnel.html` / `README.md`，`npm run check:copy` 校验不漂移。
- **口径对齐**：角色统一称「引路人」；AI 默认走 WorkBuddy 云服务（免密钥），第三方服务商需自填 API Key；西方星盘统一表述为按出生地时区及历史夏令时换算（原免责声明中的 UTC+8 为过时描述）；主应用与漏斗页指南由 4 步 / 3 步统一为同一份 4 步内容。
- **README 重写**：补齐与弹窗同颗粒度的使用指南、关于问问大师、免责声明三章。
- wenV6 期间其他改动：免密钥云服务接入、PWA 安装完善、字号异常修复、漏斗首屏入口修复、预告页人物主题、离线缓存升至 v71。

### 变更（交互逻辑梳理：全免费漏斗并入后）

- **漏斗成为唯一入口**：`funnel.html` 也是 PWA `start_url`；原首页与特质轮盘保留 DOM 但由唯一的 `html[data-entry="funnel"]` 开关隐藏，不再有双入口、特质轮盘或报告「重新选择特质」。四位引路人到主应用角色的映射集中到 `src/ui/entry-personas.js`，修复「夕瑶」静默回退成地炎君、「月白」素材与主题不一致的问题。
- **单一状态机取代轮询与强制跳转**：删除 `index.html` 尾部三段各自 `setInterval` 抢屏的内联脚本，改由 `src/ui/entry-plan.js`（纯决策）+ `src/ui/entry-flow.js`（界面状态）在 `tj:app-ready` 后一次性判定「深链意图 / 档案载入 / 问卷交接 / 待机入口卡」。新增可操作的待机入口卡；关闭表单不再 60ms 后静默跳回 `funnel.html`，报告「重新推演」→ 表单 → 关闭后回到报告，报告菜单另有明确「返回入口页」。
- **交接不再盲点推进**：问卷答案一次性消费（`applied` 标记），自由填写的城市由 `applyEntryPayload()` 解析，识别不了回退默认并提示，避免遮罩后隐藏的校验错误；演算场景只在漏斗交接时、且展示真实四柱结果后才自动确认一次，其他所有路径仍必须显式点「查看报告」。遮罩在报告就绪 / 失败 / 20 秒兜底时揭开。
- **预告页可退出**：保留 `applied && !teasered` 触发方式（含载入档案与重算），新增关闭按钮、跳过、Esc、焦点约束、背景 inert 与关闭后焦点归还；显示期间后台全局快捷键被隔离。
- **漏斗页细节**：`?stats` 统计页不再因替换 body 后绑定空元素而抛错；中段过场期间锁定上/下一题；最后一题双击只提交一次；提交时动态读取当前引路人（问卷途中可切换），并清除上一次残留的档案载入意图。
- **离线 / PWA**：`wenda-cache-v48` 把 `funnel.html` 作为独立导航页缓存，导航按自身 URL 缓存而非一律写回 `BASE`，预缓存四位引路人立绘；`manifest.start_url` 改为 `./funnel.html`。
- **测试**：新增 `tools/test-entry-flow.mjs`（`npm run test:flow`，51 项纯函数 + 静态不变量）；重写 `tools/test-home-offline.mjs` 与 `tools/test-service-worker-upgrade.mjs` 以覆盖漏斗单一入口的离线与升级链路；`tools/test-entry.mjs` / `tools/trait-picker-helper.mjs` 兼容隐藏轮盘，`test:e2e` 全绿。旧版逐一转动特质轮盘的 `test:character` / `test:trait-picker` 等脚本保留为历史套件，不随漏斗单一入口执行。

## [5.1.0-beta.1] - 2026-10-13

### 新增

- **真实朔望历引擎** `lunar.js` + `lunar-table.js`(1900–2100,含闰月与农历年干支):
  - 数据表由 `tools/gen-lunar-table.mjs` 生成(数据源 lunar-javascript,MIT;程序化提取,禁止手抄)
  - `tools/verify-lunar-v1.mjs`:1901–2099 **逐日全量比对 72,691 项一致**,含春节/闰月公开事实锚点
- **紫微斗数交叉验证** `tools/verify-ziwei-v1.mjs`:与 iztro(MIT)逐盘比对,1902–2098 广域 + 闰月专测 + 2026 逐日,**10,378 盘 × 16 字段 = 166,048 项零失败**
- `CHANGELOG.md` 与 GitHub Issue 模板(Bug 报告 / 功能请求)
- devDependencies:lunar-javascript、iztro(仅作验证 oracle 与数据生成源,不入产物包)
- **全局数据深度审计工具** `tools/audit-deep-v1.mjs`(`npm run audit:deep`,85 项检查):节气表三重交叉(仓库内互源/lunar-javascript 时刻 oracle/寿星公式)、农历表不变量+冬至锚定、干支/藏干/纳音/十神正典重推导、四柱 vs oracle(日柱穷举 72,684 天+年月时柱抽样)、城市时区合理性、西方星历天文锚点(J2000/二分二至/月亮日速)、亮星星表定点、塔罗/MBTI/占星/KB 结构、静态资源引用完整性、代码卫生(乱码/顶层 DOM/存储键盘点/AST 重复键);审计报告 `docs/audit-deep-2026-10-13.md`
- **全局算法验证工具** `tools/verify-algo-v1.mjs`(`npm run verify:algo`,61 项检查):真太阳时/EOT 历书锚点、神煞+刑冲合害破标签 vs 独立重实现、五行强弱/十神性质、大运/起运 vs lunar-javascript oracle(204 盘)、梅花卦象 64 全组合 vs 《周易》正典卦序+两组全链 KAT+全字段 fuzz、奇门结构不变量、十天体黄经 vs astronomy-engine(1940–2060)+ASC 双公式/MC 几何、相位/宫位/元素独立重算、生命灵数 KAT(含大师数)、MBTI 成熟度、占星工具与引擎一致性(月座 365 天)、合盘/流日 vs oracle(400 天);验证报告 `docs/algo-verification-2026-10-13.md` + 修复前基线 `docs/algo-baseline-2026-10-13.md`

### 变更

- **紫微斗数升级为标准安星**(输出行为有意变更,经 iztro 全量验证):
  - 真实朔望历农历月/日取代「日柱甲子序 % 30」近似;农历正月初一年界(与八字立春年界并存)
  - 紫微定位改商数-借数法(奇借减偶借加,寅宫起数);天府寅申轴对称不变
  - 宫名改为自命宫按地支逆布(旧版按数组槽位,盘面宫名与地支错位);新增宫干、五行局名、命宫干支字段
  - 新增禄存、天马;擎羊/陀罗改禄位法;火星/铃星改年支分组双起点;天魁天钺庚干顺序修正
  - 生年四化扩展至文昌/文曲/左辅/右弼;己干四化对齐 iztro 学派(文曲忌)
  - 闰月按「上半月归前月、下半月归后月」修正;农历表范围外自动降级旧近似并标记 `approximate`
- README:紫微移出「简化排盘」标注(附验证数字与未含项),奇门保留简化标注;新增农历引擎行与 verify:lunar / verify:ziwei / gen:lunar 命令
- **引擎可读化重构第二弹**(方法同 bazi.js:展开 → 新旧实现模糊等价对比 → 验证套件全绿):
  - `calendar.js` — 节气三级回退链、真太阳时/均时差、晚子时进日、日柱戊午锚点全注释;27,289 项模糊对比零差异(1895–2105 节气穷举、5 时区含夏令时)
  - `ziwei.js` / `qimen.js` — 具名常量表 + 口诀出处注释(后随标准安星升级);12,824 项模糊对比零差异
  - `solar-terms.js` — 55KB 单行数据表重排为一年一行(228 行),新增数据格式/约定/维护文档;2,424 个时刻字符串逐字节一致
  - `sizhi.js` — 四时旺衰表驱动化;12 月支 × 10 日干全组合 120 项零差异

### 修复(2026-10-13 深度审计发现)

- **节气 base64 回退表时区错位**(`calendar.js` JQ_STR):旧表按 UTC 日期生成,凡时刻在中国标准时间 0–8 点的节气,日精度回退值整体偏早一天(1,224 项中 640 项错位)。已由 `solar-terms.js` 时刻表的 CST 日期程序化重生成(覆盖范围与字节数不变);因精确时刻表优先级更高,线上行为此前未受影响,属回退链隐患
- **纳音正名**(`shared.js` NY):甲午/乙未「砂石金」→「沙中金」(《三命通会》正典,与 lunar-javascript oracle 一致;仓库内 `long-report.js` 自带字典本就用正典名,两表自此统一,审计新增 C5f 双表一致性回归)
- **西方星相十二宫格星图空白**(`zodiac-art.js` + `western-view.js`):星表键为缩写(`ari`)而调用方传 `SIGNS` 全名 id(`aries`),查表失败致 12 张星图 SVG 全部为空串——新增 SIGN_ALIAS 双约定兼容 + 审计 G4 回归;星图渐变背景由 SVG 非法 `fill`(CSS gradient 字符串)移至外层容器 style;`opts.star/line` 颜色别名生效
- **Node 环境导入崩溃**(`western3d.js`):模块顶层 `window._w3d` / `window._w3dReset` 未守护,任何经 import 链触及该文件的 Node 工具(如塔罗数据测试)直接 ReferenceError——已加 `typeof window` 守护
- 同步更新 `verify-bazi-v2/v3` 纳音期望值(v3 为 unicode 转义存储)

### 修复(2026-10-13 全局算法验证发现)

- **梅花易数卦名系统性错误**:`_hexName` 查表索引上下卦次序颠倒(HEX_NAME 表按下卦主序排列,旧代码按上卦主序查询),除八个纯卦外全部 56 卦返回镜像卦名(如「天地否」查成「地天泰」)。已按《周易》通行本卦序正典 64/64 全组合验证修复
- **西方星历行星黄经大偏差**:`calcPlanetLongitude` 把平黄经直接当平近点角使用(缺 J2000 近日点黄经 ϖ),且中心差仅一阶截断。实测(vs astronomy-engine,1940–2060 48 样本):冥王星平均偏差 36.4°、星座一致率仅 8.3%,水星 6.3°/89.6%,天王星 7.1°/72.9%,土星 5.6°/79.2%,火星 5.1°/83.3%。已增补 ϖ 并将中心差升级为三阶截断,修复后十天体星座一致率 95.8–100%(冥王星残余 1–2° 为共面近似固有,已文档化)
- **月运工具月亮星座与星盘矛盾**:`getMoonSign` 为 2000-01-01 基准的匀速线性估算(偏差 ±6°),2026 全年 345/365 天与本命盘引擎月座不一致。已委托 `calcMoonLongitude` 同源计算,365/365 一致
- **加固** `tools/verify-western-v1.mjs` 月亮周期测试:旧断言「27 天后回到同星座」依赖具体日期巧合(27 天=355.8° 非整周期),改为全年换座间隔统计断言(≈160 次/年、平均 2.28 天、最大 ≤4 天)+ 引擎同源一致性断言

## [5.0.0-beta.1] - 2026-08-30

首个公开版本,MIT 开源。

### 新增

- **西方星象体系**:天体力学星历计算、本命星盘(十大星曜落座落宫)、十二宫位、几何相位、毕达哥拉斯生命灵数九宫
- **Three.js 3D 星象剧场**:命盘·金色罗盘 / 运势·黄道天球 / 关系·灵数粒子云(懒加载独立 chunk,`prefers-reduced-motion` 自动降级)
- 十二星座**真实星图**配图(`zodiac-art.js`,含主要恒星赤经/赤纬/星等与连线)
- 全景长报告重做:十神/藏干/纳音表/五行占比/三维评分/五维画像真实数据映射,夜空报头与星座星图带
- 新手指引 / 关于 / 免责声明 / README 全面重写
- 开源基础设施:MIT LICENSE、CONTRIBUTING.md、README 徽章(CI/License/版本)与在线演示链接

### 变更

- `bazi.js` 压缩风格展开为可读源码(引擎可读化重构第一弹;45,049 项新旧实现模糊对比零差异)

### 质量

- 验证矩阵全绿:八字 123 + 118 项交叉验证、西方星历 59 项、全局数据审计 15 项、流日/合盘/塔罗/MBTI/长报告/工具轮播单测
- CI(GitHub Actions)「构建 + 单测」门禁,合并 `main` 自动部署 GitHub Pages

## [4.3.x] - 2026-08(内部迭代)

- **4.3.1** — 三分区统一标签排版、今日建议卡重设计、Dock 纯光球入口、暗色可读性与背景光球优化
- **4.3.0** — 工具环形导航(`tools-ring`)、西方星盘 3D 浑仪(`armillary-western`)、长报告分享卡、新手引导流程、西方占星引擎升级、星座运势工具增强、能量穿搭工具;Claude 风格 CSS 体系(claude-refine / claude-ui / enhance)

## [V2.x–V4.x] - WEN 时期(内部版本)

- 东方命理核心:四柱八字、节气历法(真太阳时)、紫微、奇门、梅花、双人合盘、流日流周
- AI 智能问答(DeepSeek / OpenRouter 双提供方、结构化命盘上下文、意图识别与工具路由)
- 自进化系统(`evolve`:基因组、经历记忆、个人知识蒸馏,本地反馈调参)
- 工具中心 V1/V2(塔罗、MBTI、择日、合盘、起名、摇签、答案之书等 13 款)
- Claude 风格 UI(纸质/暗夜双主题、WCAG AA)、PWA(manifest + Service Worker)

[5.1.0-beta.1]: https://github.com/kynessiscozy/wenV5/compare/v5.0.0-beta.1...v5.1.0-beta.1
[5.0.0-beta.1]: https://github.com/kynessiscozy/wenV5/releases/tag/v5.0.0-beta.1

> 历史版本条目、compare / release 链接与 `docs/` 下的 wenV5 时期验证报告均为当时的记录，保留不改；当前产品正式版本号为 wen6.0（原发布标识 wenV6）。
