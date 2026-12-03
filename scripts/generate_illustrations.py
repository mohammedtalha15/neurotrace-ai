"""Create original synthetic CT teaching assets and the brain illustration."""
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

PUBLIC = Path(__file__).resolve().parents[1] / "frontend" / "public"
N = 512
rng = np.random.default_rng(327)
y, x = np.mgrid[:N, :N]


def gaussian(cx, cy, sx, sy):
    return np.exp(-0.5 * (((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2))


def synthetic_scan(demo):
    angle = np.arctan2((y - 255) / 194, (x - 256) / 166)
    scale = 1 + 0.018 * np.cos(angle * 4) + 0.012 * np.sin(angle * 3)
    radius = np.sqrt(((x - 256) / 166) ** 2 + ((y - 255) / 194) ** 2) / scale
    noise_field = rng.normal(128, 23, (44, 44)).clip(0, 255).astype(np.uint8)
    field = np.asarray(Image.fromarray(noise_field).resize((N, N), Image.Resampling.BICUBIC), dtype=float) - 128
    canvas = np.full((N, N), 2.0)
    inside = radius < 0.86
    brain = 111 + 0.60 * field + 7 * np.cos(angle * 8 + radius * 26)
    brain -= 17 * np.exp(-((x - 255) / 4.1) ** 2)
    brain -= 47 * (gaussian(228, 238, 11, 33) + gaussian(283, 238, 11, 33))
    brain -= 30 * (gaussian(215, 220, 12, 16) + gaussian(296, 220, 12, 16))
    brain += 15 * (gaussian(189, 250, 45, 46) + gaussian(324, 250, 45, 46))
    canvas[inside] = brain[inside]
    canvas[(radius >= 0.86) & (radius < 0.891)] = 60
    canvas[(radius >= 0.891) & (radius < 0.932)] = 233
    canvas[(radius >= 0.932) & (radius < 0.95)] = 170
    canvas[(radius >= 0.95) & (radius < 0.985)] = 67
    canvas[(radius >= 0.985) & (radius < 1.012)] = 31
    if demo == 1:
        canvas += inside * (70 * gaussian(306, 265, 17, 15) + 47 * gaussian(281, 249, 7, 16))
    canvas += rng.normal(0, 3, (N, N)) * (radius < 1.03)
    scan = Image.fromarray(canvas.clip(0, 255).astype(np.uint8))
    scan.filter(ImageFilter.GaussianBlur(0.6)).save(PUBLIC / "demo" / f"slice-{demo}.png")


def overlay(label, cx, cy):
    heat = gaussian(cx, cy, 23, 24) + 0.25 * gaussian(cx - 18, cy - 8, 13, 13)
    heat = (heat / heat.max()).clip(0, 1)
    rgba = np.stack([np.minimum(1, heat * 2.1), np.minimum(0.93, heat * 1.22),
                     0.83 * (1 - heat), heat ** 1.25 * 0.85], axis=-1)
    Image.fromarray((rgba * 255).astype(np.uint8)).save(PUBLIC / "demo" / f"overlay-{label.lower()}.png")


def brain_figure():
    rng = random.Random(34)
    # The lateral silhouette follows the cerebral lobes, cerebellum and brainstem.
    outline = """M 104 252 C 74 222 82 188 103 170 C 107 137 132 120 159 116
    C 183 90 217 85 250 89 C 281 66 320 67 347 79 C 378 70 416 81 437 104
    C 476 101 508 126 522 151 C 551 169 564 198 561 227 C 580 245 580 271 562 289
    C 555 319 530 333 499 332 C 494 355 465 374 430 370 C 419 372 405 365 395 361
    L 395 412 C 390 423 373 421 364 411 L 352 369 C 334 368 322 353 316 332
    C 274 344 239 336 222 319 C 189 324 161 309 149 293 C 123 288 110 275 104 252 Z"""
    folds = [
        "M107 217 Q124 169 162 175 T225 142 Q251 112 285 127 T351 117 Q408 95 442 129 T514 166",
        "M97 241 Q139 229 149 210 T200 200 Q228 200 241 172 T297 148 Q334 155 351 136 T405 132 Q431 156 472 156 Q502 151 518 182",
        "M126 264 Q165 244 184 220 Q205 215 220 234 T276 220 Q289 183 324 174 Q372 176 386 152 Q415 144 432 175 T475 180 Q524 186 544 218",
        "M171 283 Q208 275 229 251 Q267 240 284 255 Q312 244 327 220 Q343 196 375 198 Q405 181 427 205 T466 212 Q515 194 543 238",
        "M207 299 Q247 287 274 280 Q296 291 327 272 T373 242 Q402 217 430 237 T468 246 Q506 226 557 255",
        "M269 310 Q311 305 343 290 T389 268 Q423 253 450 267 T506 266 Q542 259 563 276",
        "M322 325 Q359 308 390 299 Q408 290 439 300 Q487 297 513 282",
        "M382 323 Q419 309 454 317 T500 315 M386 336 Q447 338 485 324 M400 349 Q451 352 472 337",
        "M166 127 Q182 145 189 168 Q184 194 168 213 M231 112 Q223 139 214 164 M304 89 Q313 125 301 153 Q292 175 273 186",
        "M367 87 Q353 114 357 137 Q367 151 357 168 M444 113 Q451 132 448 151 Q441 168 449 190",
        "M266 212 Q246 190 245 168 M355 187 Q344 216 349 235 Q354 251 341 266",
        "M496 190 Q490 212 480 224 M403 240 Q386 261 388 276 M149 223 Q136 253 146 274",
        "M367 337 Q364 366 378 395 M380 333 Q380 364 388 395",
    ]
    mask_polygon = [(95,200),(118,145),(176,110),(235,91),(321,78),(410,90),(477,111),(529,163),
                    (558,218),(570,266),(545,303),(491,328),(469,356),(416,362),(391,350),(385,412),
                    (365,404),(351,365),(325,348),(314,325),(257,332),(222,312),(179,309),(135,284),(105,257)]
    mask = Image.new("L", (650, 510))
    ImageDraw.Draw(mask).polygon(mask_polygon, fill=255)
    nodes = []
    while len(nodes) < 425:
        x, y = rng.randrange(89, 573), rng.randrange(76, 413)
        if mask.getpixel((x, y)):
            nodes.append((x, y))
    links = set()
    lines = []
    for i, (x, y) in enumerate(nodes):
        closest = sorted(((x-u)**2+(y-v)**2, j) for j, (u, v) in enumerate(nodes) if i != j)[:5]
        for distance, j in closest:
            edge = tuple(sorted((i, j)))
            if edge in links or distance > 1225:
                continue
            links.add(edge)
            u, v = nodes[j]
            opacity = rng.uniform(0.12, 0.55)
            lines.append(f'<path d="M{x} {y}L{u} {v}" opacity="{opacity:.2f}"/>')
    stars = [
        f'<circle cx="{x}" cy="{y}" r="{rng.choice([0.55,0.65,0.85,1.15,1.5])}" opacity="{rng.uniform(.25,.93):.2f}"/>'
        for x, y in nodes
    ]
    particles = [
        f'<circle cx="{rng.randrange(22,630)}" cy="{rng.randrange(30,455)}" r="{rng.choice([.5,.65,.8,1])}" opacity="{rng.uniform(.10,.43):.2f}"/>'
        for _ in range(150)
    ]
    paths = "".join(f'<path d="{p}"/>' for p in folds)
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="650" height="510" viewBox="0 0 650 510">
    <defs>
      <linearGradient id="fill" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#1e6a7a"/><stop offset=".57" stop-color="#103a48"/><stop offset="1" stop-color="#081721"/></linearGradient>
      <linearGradient id="line" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#8ff7e1"/><stop offset=".56" stop-color="#4fabba"/><stop offset="1" stop-color="#355f7e"/></linearGradient>
      <radialGradient id="glow"><stop stop-color="#2f9da8" stop-opacity=".36"/><stop offset="1" stop-color="#258083" stop-opacity="0"/></radialGradient>
      <filter id="blur"><feGaussianBlur stdDeviation="6"/></filter>
      <clipPath id="cut"><path d="{outline}"/></clipPath>
      <pattern id="grid" width="27" height="27" patternUnits="userSpaceOnUse"><path d="M27 0H0V27" fill="none" stroke="#507a85" stroke-opacity=".30" stroke-width=".55"/></pattern>
      <mask id="gridfade"><ellipse cx="331" cy="237" rx="301" ry="227" fill="white" filter="url(#blur)"/></mask>
    </defs>
    <ellipse cx="323" cy="246" rx="308" ry="213" fill="url(#glow)"/>
    <path d="M30 23H624V465H30Z" fill="url(#grid)" mask="url(#gridfade)" opacity=".55"/>
    <g fill="none" stroke="#4b92a0" stroke-width=".8">
      <ellipse cx="325" cy="252" rx="290" ry="145" transform="rotate(-17 325 252)" opacity=".38"/>
      <ellipse cx="325" cy="250" rx="271" ry="180" transform="rotate(17 325 250)" opacity=".28" stroke-dasharray="3 6"/>
      <path d="M52 156V122H91 M544 72H588V105 M45 365V402H85 M559 399H599V364" opacity=".56"/>
      <path d="M325 28V452 M38 252H610" opacity=".20" stroke-dasharray="3 7"/>
    </g>
    <g fill="#79dcca">{"".join(particles)}</g>
    <path d="{outline}" fill="#37b9be" opacity=".40" filter="url(#blur)"/>
    <path d="{outline}" fill="url(#fill)" stroke="url(#line)" stroke-width="1.35"/>
    <g clip-path="url(#cut)">
      <g fill="none" stroke="url(#line)" stroke-width="1.1">{"".join(lines)}</g>
      <g fill="#9af9e5">{"".join(stars)}</g>
      <g fill="none" stroke="#06171f" stroke-width="5" opacity=".56">{paths}</g>
      <g fill="none" stroke="url(#line)" stroke-width="1.2" opacity=".75" transform="translate(0 -2)">{paths}</g>
    </g>
    <g fill="#a7eddb" stroke="#75d9c6" stroke-width=".65">
      <circle cx="107" cy="143" r="2"/><circle cx="559" cy="111" r="2.3"/><circle cx="529" cy="357" r="2"/>
      <path d="M107 143h-40v-13 M559 111h34v-15 M529 357h42v18" fill="none" opacity=".62"/>
      <circle cx="211" cy="180" r="11" fill="none" opacity=".6"/><circle cx="211" cy="180" r="2.8"/>
      <circle cx="414" cy="227" r="16" fill="none" opacity=".58"/><circle cx="414" cy="227" r="3"/>
      <path d="M403 238l-18 24h-26 M205 171l-16-19h-22" fill="none" opacity=".72"/>
    </g>
    </svg>'''
    (PUBLIC / "illustrations" / "neural-brain.svg").write_text(svg)


if __name__ == "__main__":
    for demo in [1, 2]:
        synthetic_scan(demo)
    overlay("IPH", 306, 265)
    overlay("IVH", 281, 249)
    brain_figure()
