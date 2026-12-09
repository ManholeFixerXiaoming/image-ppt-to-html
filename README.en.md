# Image-based PowerPoint to Editable HTML

[简体中文](README.md) · English

Rebuild image-based PowerPoint slides as a **standalone, offline-editable HTML deck**. The scripts extract slide images, assemble HTML, and render previews. An agent or a person reconstructs the layouts and checks the text and numbers against the source; this is not a one-click OCR converter.

## Recommended workflow

1. **Create the image-based deck.** Starting from a document or outline? Use the separate [codex-ppt-skill](https://github.com/ningzimu/codex-ppt-skill) to agree on an outline, visual style, image backend, and sample slide. Keep the final PPTX and ordered `origin_image/slide_XX.png` files. This repository does not bundle that skill or its image service.
2. **Choose reference images.** If you already have a PPTX made of full-slide images or a set of PNG/JPG images, skip image generation. Prefer the original per-slide images. The extraction script supports 16:9 PPTX decks with one full-slide image per page, without cropping or rotation; it is not a general PowerPoint renderer.
3. **Rebuild one slide first.** Match the source layout, colors, and typography. Make headings, body text, and key numbers real HTML text. Rebuild simple shapes in CSS or inline SVG and embed complex figures as separate images. Text inside an embedded image remains non-editable. Compare a screenshot with the original before continuing.
4. **Assemble and verify.** Check every slide for content, alignment, clipping, and overlap. Test editing, dragging, inserting images, and saving. Deliver the self-contained HTML; optionally include a contact sheet or PDF.

## Getting started

Install the entire repository as a skill according to your agent host's instructions, or follow [SKILL.md](SKILL.md) manually. The scripts require Python 3.10+ and a desktop Chromium-based browser for previews. Run these commands from the repository root:

```sh
python -m pip install -r requirements.txt
python scripts/init_project.py work
python scripts/extract_reference.py input.pptx work/reference
```

Skip extraction if you already have the original slide images. Save each reconstructed slide as `work/slides/slide_01.html`, `slide_02.html`, and so on. To try the editor without a PPTX, copy the [fictional sample slide](examples/slide_01.html) to `work/slides/slide_01.html`.

```sh
python scripts/assemble.py work --pages 1
python scripts/shot_all.py work --pages 1
python scripts/fit_report.py work --pages 1
python scripts/contact_sheet.py work
```

Replace `1` with the actual page count. If browser detection fails, use `--chrome` with its executable path. For a side-by-side review, run `python scripts/compare_sheet.py work --ref work/reference` with matching numbered PNG references.

## Edit and share

Open `work/deck.html` locally in Chrome or Edge. Press **E** to edit, hold **Shift** to drag existing elements, and press **O** for the slide overview. **H** toggles the toolbar. Press **Ctrl+S** to save; if direct writing is unavailable, the editor downloads an updated copy. Share only the saved HTML file. Copies do not stay in sync, and you should only open HTML files from sources you trust.

Press **P** to print to PDF with selectable text; enable background graphics and disable headers and footers. Check page count and order. Embedded photos and figures remain raster images. For a screenshot-based PDF, run `python scripts/make_pdf.py work`; text in that PDF is not selectable.
