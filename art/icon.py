"""Ikona i animacja Nagrywania ekranu by Paker (rysowane wektorowo, przezroczyste tło).
Uruchom: python3 art/icon.py  ->  art/icon.png, art/icon-anim.webp, art/icon.ico, art/installer/*.bmp, art/ic_launcher.png, art/banner.png"""
import cairocffi as cairo, math, os
OUT = os.path.dirname(os.path.abspath(__file__))
S = 512
ORANGE = (0.94, 0.54, 0.14)


def rrect(c, x, y, w, h, r):
    c.new_sub_path(); c.arc(x+w-r, y+r, r, -math.pi/2, 0); c.arc(x+w-r, y+h-r, r, 0, math.pi/2)
    c.arc(x+r, y+h-r, r, math.pi/2, math.pi); c.arc(x+r, y+r, r, math.pi, 1.5*math.pi); c.close_path()


def glow(c, draw, color, width, layers=((14, .10), (8, .18), (4, .35))):
    for w, a in layers:
        c.set_source_rgba(*color, a); c.set_line_width(width + w); draw(); c.stroke()
    c.set_source_rgb(*color); c.set_line_width(width); draw(); c.stroke()


def bicep(c, x, y, s, color, a=1.0):
    """Znak Paker: napięty biceps (kontur)."""
    c.save(); c.translate(x, y); c.scale(s, s)
    def p():
        c.move_to(28, 30); c.curve_to(10, 34, -14, 34, -24, 26)
        c.curve_to(-36, 16, -40, -8, -34, -22)
        c.curve_to(-32, -32, -24, -38, -16, -36)
        c.curve_to(-6, -34, -4, -26, -10, -22)
        c.curve_to(-16, -18, -18, -10, -16, -2)
        c.curve_to(-8, -18, 18, -22, 30, -6)
        c.curve_to(38, 4, 38, 22, 28, 30)
        c.close_path()
        c.move_to(-26, -26); c.curve_to(-22, -24, -18, -26, -16, -30)
    c.set_line_join(cairo.LINE_JOIN_ROUND); c.set_line_cap(cairo.LINE_CAP_ROUND)
    glow(c, p, color, 4.2, ((10, .12*a), (5, .25*a)))
    c.restore()


def sparkle(c, x, y, r, a):
    if a <= 0.01: return
    g = cairo.RadialGradient(x, y, 0, x, y, r*1.6); g.add_color_stop_rgba(0, 1, .95, .8, .9*a); g.add_color_stop_rgba(1, *ORANGE, 0)
    c.set_source(g); c.arc(x, y, r*1.6, 0, 2*math.pi); c.fill()
    c.save(); c.translate(x, y); c.set_source_rgba(1, .97, .88, a)
    c.move_to(0, -r); c.curve_to(r*.12, -r*.12, r*.12, -r*.12, r, 0); c.curve_to(r*.12, r*.12, r*.12, r*.12, 0, r)
    c.curve_to(-r*.12, r*.12, -r*.12, r*.12, -r, 0); c.curve_to(-r*.12, -r*.12, -r*.12, -r*.12, 0, -r); c.close_path(); c.fill()
    c.restore()


def frame(t=None):
    """t=None: ikona statyczna; t w [0,1): klatka animacji (pulsuje kropka REC, biegnie fala dźwięku, porusza się kursor)."""
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, S, S); c = cairo.Context(surf)
    ph = 0.0 if t is None else t
    RED = (0.93, 0.20, 0.22)
    # cień
    c.save(); c.translate(256, 478); c.scale(1, .10); c.arc(0, 0, 200, 0, 2*math.pi); c.restore()
    g = cairo.RadialGradient(256, 478, 0, 256, 478, 200); g.add_color_stop_rgba(0, 0, 0, 0, .35); g.add_color_stop_rgba(1, 0, 0, 0, 0); c.set_source(g); c.fill()
    # podstawka monitora
    c.move_to(214, 392); c.line_to(298, 392); c.line_to(318, 448); c.line_to(194, 448); c.close_path()
    g = cairo.LinearGradient(0, 392, 0, 448); g.add_color_stop_rgb(0, .22, .24, .29); g.add_color_stop_rgb(1, .12, .13, .16); c.set_source(g); c.fill()
    rrect(c, 160, 440, 192, 18, 9); c.set_source_rgb(.18, .19, .23); c.fill()
    # obudowa monitora
    mx, my, mw, mh = 40, 70, 432, 326
    rrect(c, mx, my+8, mw, mh, 30); c.set_source_rgba(0, 0, 0, .35); c.fill()
    rrect(c, mx, my, mw, mh, 30)
    g = cairo.LinearGradient(0, my, 0, my+mh); g.add_color_stop_rgb(0, .29, .31, .37); g.add_color_stop_rgb(1, .11, .12, .15); c.set_source(g); c.fill()
    rrect(c, mx+2, my+2, mw-4, mh-4, 28); c.set_source_rgba(1, 1, 1, .10); c.set_line_width(2); c.stroke()
    # ekran
    sx, sy, sw, sh = mx+22, my+22, mw-44, mh-58
    c.save(); rrect(c, sx, sy, sw, sh, 16); c.clip()
    g = cairo.LinearGradient(0, sy, 0, sy+sh); g.add_color_stop_rgb(0, .05, .12, .26); g.add_color_stop_rgb(1, .10, .26, .48); c.set_source(g); c.paint()
    # okienka na ekranie
    rrect(c, sx+26, sy+60, 170, 112, 10); c.set_source_rgba(1, 1, 1, .10); c.fill()
    rrect(c, sx+26, sy+60, 170, 22, 10); c.set_source_rgba(1, 1, 1, .16); c.fill()
    for i in range(3):
        c.set_source_rgba(1, 1, 1, .22); rrect(c, sx+40, sy+96+i*22, 120 - i*28, 9, 4.5); c.fill()
    # fala dźwięku (słupki)
    bx, by = sx+222, sy+sh-46
    for i in range(9):
        k = 0.5 + 0.5*math.sin(i*1.3 + (0 if t is None else 2*math.pi*ph*2))
        hgt = 14 + 52*k
        c.set_source_rgba(*ORANGE, .95); rrect(c, bx + i*16, by - hgt, 9, hgt, 4.5); c.fill()
    c.restore()
    # ramka nagrywania (narożniki) – świeci na pomarańczowo
    def corners():
        L = 38; inset = 10
        x0, y0, x1, y1 = sx+inset, sy+inset, sx+sw-inset, sy+sh-inset
        for (x, y, dx, dy) in ((x0, y0, 1, 1), (x1, y0, -1, 1), (x0, y1, 1, -1), (x1, y1, -1, -1)):
            c.move_to(x, y+dy*L); c.line_to(x, y); c.line_to(x+dx*L, y)
    c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
    glow(c, corners, ORANGE, 7, ((12, .10), (6, .22)))
    # kropka REC (pulsuje)
    pulse = 1.0 if t is None else 0.5 + 0.5*math.cos(2*math.pi*ph)
    rx, ry, rr = sx+sw-62, sy+54, 26
    g = cairo.RadialGradient(rx, ry, 0, rx, ry, rr*2.6); g.add_color_stop_rgba(0, *RED, .55*pulse + .15); g.add_color_stop_rgba(1, *RED, 0)
    c.set_source(g); c.arc(rx, ry, rr*2.6, 0, 2*math.pi); c.fill()
    g = cairo.RadialGradient(rx-8, ry-8, 2, rx, ry, rr); g.add_color_stop_rgb(0, 1, .55, .55); g.add_color_stop_rgb(1, *RED)
    c.set_source(g); c.arc(rx, ry, rr*(0.92 + 0.08*pulse), 0, 2*math.pi); c.fill()
    # kursor (porusza się)
    cx = 300 + (0 if t is None else 40*math.sin(2*math.pi*ph))
    cy = 230 + (0 if t is None else 22*math.sin(4*math.pi*ph))
    c.save(); c.translate(cx, cy)
    g = cairo.RadialGradient(0, 0, 0, 0, 0, 34); g.add_color_stop_rgba(0, 1, .85, .3, .45); g.add_color_stop_rgba(1, 1, .85, .3, 0)
    c.set_source(g); c.arc(0, 0, 34, 0, 2*math.pi); c.fill()
    c.move_to(0, 0); c.line_to(0, 44); c.line_to(11, 34); c.line_to(19, 52); c.line_to(27, 48); c.line_to(19, 31); c.line_to(33, 31); c.close_path()
    c.set_source_rgb(1, 1, 1); c.fill_preserve(); c.set_source_rgb(.08, .10, .14); c.set_line_width(3); c.stroke()
    c.restore()
    # znak Paker na obudowie
    bicep(c, mx+mw/2, my+mh-18, .30, ORANGE)
    # iskry
    for i, (x, y, r) in enumerate(((60, 52, 20), (470, 70, 15), (478, 330, 13))):
        a = 1.0 if t is None else max(0.0, math.sin(math.pi*((ph*2 + i*0.33) % 1.0)))
        sparkle(c, x, y, r, a)
    return surf


if __name__ == '__main__':
    from PIL import Image
    import io
    def pil(s):
        b = io.BytesIO(); s.write_to_png(b); b.seek(0); return Image.open(b).convert('RGBA')
    icon = pil(frame()); icon.save(os.path.join(OUT, 'icon.png'))
    N = 24
    fr = [pil(frame(i / N)).resize((256, 256), Image.LANCZOS) for i in range(N)]
    fr[0].save(os.path.join(OUT, 'icon-anim.webp'), save_all=True, append_images=fr[1:], duration=70, loop=0, lossless=False, quality=88, method=4)
    icon.save(os.path.join(OUT, 'icon.ico'), sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    def panel(im, w, h, size, y):
        bg = Image.new('RGBA', (w, h), (15, 20, 32, 255)); ic = im.resize((size, size), Image.LANCZOS)
        bg.alpha_composite(ic, ((w-size)//2, y)); return bg.convert('RGB')
    INS = os.path.join(OUT, 'installer'); os.makedirs(INS, exist_ok=True)
    panel(icon, 328, 628, 280, 150).save(os.path.join(INS, 'welcome.bmp'))
    for i, k in enumerate((0, 4, 8, 12)): panel(pil(frame(k / N)), 328, 628, 280, 150).save(os.path.join(INS, f'welcome-{i+1}.bmp'))
    hb = Image.new('RGBA', (150, 57), (255, 255, 255, 255)); hb.alpha_composite(icon.resize((52, 52), Image.LANCZOS), (94, 2)); hb.convert('RGB').save(os.path.join(INS, 'header.bmp'))
    icon.resize((192, 192), Image.LANCZOS).save(os.path.join(OUT, 'ic_launcher.png'))
    bn = Image.new('RGBA', (320, 180), (13, 21, 38, 255)); bn.alpha_composite(icon.resize((150, 150), Image.LANCZOS), (85, 15)); bn.convert('RGB').save(os.path.join(OUT, 'banner.png'))
    print('ok')
