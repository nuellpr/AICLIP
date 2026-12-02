from PIL import Image

SRC = r"C:\Users\Nuel\AppData\Local\Temp\logo-cf-wide.png"
OUT = r"C:\Users\Nuel\Downloads\clip\AICLIP\apps\web\public\logo-cf-wide-light.png"
PREVIEW = r"C:\Users\Nuel\AppData\Local\Temp\logo-light-preview.png"

CREAM = (245, 243, 239)


def sat_of(r, g, b):
    mx, mn = max(r, g, b), min(r, g, b)
    return 0 if mx == 0 else (mx - mn) * 100 // mx


def lum_of(r, g, b):
    return (r * 299 + g * 587 + b * 114) // 1000


im = Image.open(SRC).convert("RGBA")
w, h = im.size
px = im.load()

# 1. Buang rim putih di tepi mark (logo aslinya dibuat untuk background putih).
for _ in range(2):
    kill = []
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if lum_of(r, g, b) < 190 or sat_of(r, g, b) > 30:
                continue
            edge = False
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] == 0:
                    edge = True
                    break
            if edge:
                kill.append((x, y))
    for x, y in kill:
        px[x, y] = (0, 0, 0, 0)

# 2. Wordmark gelap (x > 320) -> cream, rasio tetap dari luminance aslinya.
for y in range(h):
    for x in range(320, w):
        r, g, b, a = px[x, y]
        if a == 0 or sat_of(r, g, b) >= 60:
            continue
        lum = lum_of(r, g, b)
        if lum >= 130:
            continue
        k = max(0.0, min(1.0, (130 - lum) / 90))
        nr = int(r + (CREAM[0] - r) * k)
        ng = int(g + (CREAM[1] - g) * k)
        nb = int(b + (CREAM[2] - b) * k)
        px[x, y] = (nr, ng, nb, a)

im.save(OUT)

bg = Image.new("RGBA", (w + 80, h + 80), (15, 14, 22, 255))
bg.alpha_composite(im, (40, 40))
bg.convert("RGB").save(PREVIEW)
print("saved", OUT, im.size)
