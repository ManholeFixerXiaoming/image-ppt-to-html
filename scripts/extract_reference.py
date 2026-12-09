"""Extract embedded images from a 16:9, one-picture-per-slide PPTX."""
import argparse
from io import BytesIO
from pathlib import Path

from PIL import Image
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pptx', type=Path)
    parser.add_argument('out', type=Path)
    args = parser.parse_args()
    deck = Presentation(args.pptx)
    w, h = deck.slide_width, deck.slide_height
    if abs(w / h - 16 / 9) > .01 or not len(deck.slides):
        parser.error('Expected a nonempty 16:9 deck.')
    pictures = []
    for n, slide in enumerate(deck.slides, 1):
        if len(slide.shapes) != 1 or slide.shapes[0].shape_type != MSO_SHAPE_TYPE.PICTURE:
            parser.error(f'Slide {n}: expected exactly one picture.')
        pic = slide.shapes[0]
        if (max(abs(pic.left), abs(pic.top), abs(pic.width-w), abs(pic.height-h)) > 12700
                or pic.rotation or any((pic.crop_left, pic.crop_right, pic.crop_top, pic.crop_bottom))):
            parser.error(f'Slide {n}: picture must fill the canvas without cropping or rotation.')
        pictures.append(pic.image.blob)
    args.out.mkdir(parents=True, exist_ok=True)
    if any(args.out.glob('slide_*.png')):
        parser.error('Choose an empty output directory to avoid mixing page sets.')
    for n, blob in enumerate(pictures, 1):
        with Image.open(BytesIO(blob)) as im:
            im.save(args.out / f'slide_{n:02d}.png')
    print(f'Extracted {len(pictures)} slides to {args.out}')


if __name__ == '__main__':
    main()
