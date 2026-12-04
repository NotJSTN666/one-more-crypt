"""Dips a showcase take to black at each cut, in place of the white flash.

    python3 scripts/tiktok/fade-cuts.py <take dir>

Reads <take dir>/frames/*.jpg and marks.json (the cuts, at 30 frames a second) and writes
<take dir>/faded/: the picture fades to black over the last frames of each clip and back up over
the first frames of the next, fades in at the very start and out at the very end. Frames away
from a cut are linked, not copied. Needs Pillow.
"""
import json
import os
import shutil
import sys

from PIL import Image, ImageEnhance

FPS = 30
OUT_FRAMES, IN_FRAMES = 7, 10

take = sys.argv[1]
marks = json.load(open(os.path.join(take, 'marks.json')))
src = os.path.join(take, 'frames')
dst = os.path.join(take, 'faded')
shutil.rmtree(dst, ignore_errors=True)
os.makedirs(dst)
names = sorted(f for f in os.listdir(src) if f.endswith('.jpg'))
total = len(names)

# how bright each frame is: 1 everywhere except around the cuts
light = [1.0] * total
for c in marks['cuts']:
    f = round(c * FPS)
    for i in range(OUT_FRAMES):
        j = f - OUT_FRAMES + i
        if 0 <= j < total:
            light[j] = min(light[j], 1 - (i + 1) / (OUT_FRAMES + 1))
    for i in range(IN_FRAMES):
        j = f + i
        if 0 <= j < total:
            light[j] = min(light[j], i / IN_FRAMES)
for i in range(int(1.2 * FPS)):
    j = total - 1 - i
    if j >= 0:
        light[j] = min(light[j], i / (1.2 * FPS))

for n, name in enumerate(names):
    a, b = os.path.join(src, name), os.path.join(dst, name)
    if light[n] >= 0.999:
        os.link(a, b)
    else:
        ImageEnhance.Brightness(Image.open(a)).enhance(max(0.0, light[n]) ** 1.6).save(b, quality=92)
print(f'faded {sum(1 for x in light if x < 0.999)} of {total} frames')
