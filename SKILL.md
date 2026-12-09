---
name: image-ppt-to-html
description: Convert image-based PowerPoint or slide images into a faithful, editable, offline HTML deck. Use with codex-ppt as an upstream image producer when there is no source deck.
---

# 图片 PPT → 可编辑 HTML

## 1. 取得原稿

- 从文档或大纲起步：先调用独立的 [codex-ppt-skill](https://github.com/ningzimu/codex-ppt-skill)，按其自身流程确认大纲、视觉、图片后端和样张，再生成整册图片并装配图片型 PPTX。保留确认后的 `origin_image/slide_XX.png`、PPTX 和可选的原文大纲。
- 已有图片 PPTX 或逐页 PNG/JPG：跳过生图。优先复用逐页原图，否则运行 `scripts/extract_reference.py`。要求 16:9；其他比例先确认调整方案，不拉伸。原生 PPTX 不在本技能的自动提取范围。
- 整页图片只作参考。不要拿 HTML 截图冒充上游生图结果，也不要把原图直接铺满可编辑 HTML 后再叠同样的文字。

## 2. 独立复刻一页样张

初始化项目，再挑信息最密的一页。对照原图量出标题、色块、分栏、图文间距，采用原稿的配色和视觉层级，不统一套用模板。每页一个 `slides/slide_NN.html`，外层使用 `<section class="slide" data-no="NN">`；画布 1600×900，按比例换算坐标。需要按原稿绝对定位时可在 section 上设 `padding:0`，不用强套 `.body-wrap`。

重要文案和数字用真实 HTML 文本；简单图形用 CSS/内联 SVG；照片、地图、证书或复杂图表可按区裁成独立的 `img` 并内嵌 data URI。不能辨认的小字保留在图内或注明，不猜写。保留复杂背景时先去掉准备重建的文字，避免编辑后露出底下的旧字。保持运行时独立，页片段不写脚本、不联网。

组装、截图，与原稿并排看。请用户确认样张的版式和可编辑范围，再处理整册。

## 3. 批量复刻与交付

逐页处理；支持并行时每个执行者只写自己负责的页，不并发覆盖共享产物。整册组装后用截图与原稿逐页核对文字、数字、比例、裁切和重叠；核对页数及顺序。编辑态抽查改字、拖动、删除、插图、保存并重开，确认未保存的修改不会写回。

交付一个可离线打开的自包含 HTML，按需附 PDF 和总览 PNG。优先浏览器打印保留文本，检查 PDF 页数、顺序及文字是否可选；已内嵌的照片、证书和图表仍是位图。需要固定截图版时才用 `scripts/make_pdf.py`。命令和共享方式见 [README](README.md)。
