# 图片 PPT 转可编辑 HTML

简体中文 · [English](README.en.md)

## 这个技能解决什么？

文生图模型擅长给出整页视觉设计，但生成的文字可能出现乱码、错字、漏字或数字错误。一旦文字和图形都变成同一张图片，哪怕只想改一个字或挪一个标题，也不能像编辑普通幻灯片那样操作，往往得重新生图。

**让文生图负责视觉，让 HTML 负责文字与编辑。** 把生成图当成版式参考，优先对照原稿核对并重建标题、正文和关键数字，避免把生图错误原样带过去。文字和拆分后的元素可在浏览器里修改、移动或删除；复杂插画、照片和图表可以作为独立图片保留，图内文字仍不能单独编辑。

结果是一个**可离线编辑的单文件 HTML**，不是原生可编辑 PPTX，也不是一键 OCR 或自动纠错工具。脚本负责提取、组装和截图，智能体或人工负责核对与复刻。

## 推荐流程：先生成图片 PPT，再复刻 HTML

1. **生成图片 PPT。** 在支持技能的工具里安装并调用独立的 [codex-ppt-skill](https://github.com/ningzimu/codex-ppt-skill)。从原始材料整理大纲，确认视觉风格、图片后端和一页样张，再按上游要求生成全册，保留 `.pptx` 和 `origin_image/slide_XX.png`。上游技能和模型配置不包含在本仓库。
2. **交接原稿。** 把 PPTX、按页编号的原图以及可选的正文大纲交给本技能；优先使用原始逐页图片。已有图片型 PPTX 或 PNG/JPG 的用户可直接从此步开始，无需生图。提取脚本只支持 16:9、每页一张满版且未裁切旋转的图片，不是通用 Office 渲染器。
3. **复刻样张。** 打开原图，保留原稿配色、分栏、字体层级和背景；用 HTML 真文本重建标题、正文与数字，用 CSS/SVG 重画简单图形。照片、地图、证书和复杂图表可裁为独立内嵌图片；图内细字不会因此变成可编辑文字。对照截图后请用户确认样张。
4. **逐页复刻与交付。** 组装全册并对照原图逐页检查；检查改字、移动、插图和保存。交付自包含 HTML，按需附总览和 PDF。

可给智能体的示例指令：

> 先用 codex-ppt-skill 把这份材料做成图片型 PPTX，按它的流程确认风格和样张；再使用 image-ppt-to-html 按定稿逐页复刻。先给一页 HTML 样张和并排对照，确认后继续。保持原版式，标题正文可编辑，复杂图表拆成独立图片。

## 安装与运行

在支持技能目录的工具中，按该工具文档放入**整个目录**。也可不装技能，直接照 `SKILL.md` 和以下命令操作。需要 Python 3.10+、Chrome/Chromium 或 Edge；没有现成库时，在自己的 Python 环境中运行 `python -m pip install -r requirements.txt`。以下命令从仓库根目录执行，Windows、macOS 或 Linux 上如 Python 命令不同，替换 `python` 即可。

```text
python scripts/init_project.py work
python scripts/extract_reference.py input.pptx work/reference
```

如果已有逐页图片，不用执行提取。将自行复刻的页面保存为 `work/slides/slide_01.html`、`slide_02.html` 等；样张可取非首页。仅试编辑器时，把 `examples/slide_01.html` 复制进 `work/slides/`，它是虚构的手写示例，不是上游模型生成结果。

```text
python scripts/assemble.py work --pages 1
python scripts/shot_all.py work --pages 1
python scripts/fit_report.py work --pages 1
python scripts/contact_sheet.py work
python scripts/compare_sheet.py work --ref work/reference
```

把 `1` 替换为实际页数。样张截图可用 `--only 5`；浏览器未自动找到时给截图和适配检查脚本传 `--chrome` 加可执行文件路径。对照命令需要编号对应的 PNG 原图；只跑手写样例时可以跳过它。组装输出 `work/deck.html`，截图在 `work/shots/`。

## 编辑、共享与导出

- 下载 HTML 后用桌面 Chrome 或 Edge 打开。按 `E` 改字、`Shift` 拖动原版块、`O` 总览。收起的工具条可用 `H` 展开；编辑态可从工具条插入基础对象，也可拖入图片。
- 改完按 `Ctrl+S` 或点保存；不主动保存就不会写回文件。浏览器不支持写回时，保存会降级为下载新版 HTML。分享时只需发保存后的 HTML，双方的副本不会自动同步。只打开可信来源的 HTML，因为文件包含编辑器脚本。
- 按 `P` 用浏览器打印为 PDF，开启背景图形并关闭页眉页脚。打印后核对页数、顺序和文字可选取性；内嵌照片和复杂图仍为位图。若需要按截图固定版式，运行 `python scripts/make_pdf.py work`，此方式不保留可选取文字。

## 发布前

此目录不包含真实项目、模型密钥或上游工具源码。公开前确认你有权发布所含代码及素材，再添加你选定的许可证；本目录没有替你授予许可证。实际项目、源 PPT、私有素材和 `.env` 不应提交到公开仓库。
