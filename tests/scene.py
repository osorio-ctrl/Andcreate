"""Integration checks for Andcreate scene, viewport and exported media. Requires ffprobe."""

import functools
import http.server
import json
import math
import os
import shutil
import struct
import subprocess
import tempfile
import threading
import wave
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
server = http.server.ThreadingHTTPServer(
    ("127.0.0.1", 0),
    functools.partial(
        http.server.SimpleHTTPRequestHandler,
        directory=os.getenv("ASSET_DIR", str(root / "assets")),
    ),
)
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as runner, tempfile.TemporaryDirectory() as td:
    b = runner.chromium.launch(executable_path=shutil.which("chromium"))
    p = b.new_page(viewport={"width": 390, "height": 820}, device_scale_factor=2)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.set_default_timeout(5500)
    p.goto("http://localhost:" + str(server.server_port))

    def tap(k, modal=False):
        p.locator(
            ("#inside " if modal else "") + '[data-action="' + k + '"]:visible'
        ).first.click()

    def slider(key, n):
        p.locator("#" + key).evaluate(
            '(s,n)=>{s.value=n;s.dispatchEvent(new Event("input",{bubbles:true}))}', n
        )

    def save(k, extra=False):
        tap("export")
        if extra:
            tap("formats")
        with p.expect_download(timeout=18000) as d:
            tap("save:" + k, True)
        f = Path(td) / d.value.suggested_filename
        d.value.save_as(f)
        return f

    def new():
        tap("new")
        p.fill("#width", "240")
        p.fill("#height", "160")
        tap("white")
        p.wait_for_timeout(160)

    def line():
        r = p.locator("#art").bounding_box()
        p.mouse.move(r["x"] + r["width"] * 0.23, r["y"] + r["height"] * 0.32)
        p.mouse.down()
        p.mouse.move(r["x"] + r["width"] * 0.8, r["y"] + r["height"] * 0.71, steps=23)
        p.mouse.up()

    def pixels(sel="#art"):
        return p.locator(sel).evaluate("(el)=>el.toDataURL()")

    p.wait_for_selector("#art")
    assert p.locator("#tools [data-action=smudge]").count() == 0
    new()
    slider("size", 3)
    line()
    p.mouse.move(170, 400)
    for _ in range(44):
        p.mouse.wheel(0, -160)
        p.wait_for_timeout(40)
    p.wait_for_selector("#detail:visible")
    p.wait_for_function("""() => detail.width / parseFloat(detail.style.width) >= 127""")
    # A raster enlarged 64x would have a wide soft edge. At DPR 2, the
    # redrawn diagonal has just a few partially covered pixels per column.
    def edge():
        return p.locator("#detail").evaluate("""c => {
            const pixels = c.getContext('2d').getImageData(c.width>>1,0,1,c.height).data
            const green = Array.from(pixels).filter((_,i)=>i%4===1)
            return [Math.min(...green),Math.max(...green),green.filter(x=>x>115&&x<255).length]
        }""")
    low, high, mixed = edge()
    assert low == 115 and high == 255 and mixed < 10, (low, high, mixed)
    print("OK — borde de tinta al 6400 %", mixed, "píxeles intermedios", flush=True)
    tap("fit")
    svg = ElementTree.fromstring(save("svg", True).read_bytes())
    assert svg.find(".//{*}path") is not None and svg.find(".//{*}image") is None
    original = pixels()
    tap("scene")
    tap("paths")
    slider("thickness", 195)
    tap("applyScene")
    assert pixels() != original
    tap("undo")
    p.wait_for_timeout(130)
    assert pixels() == original
    tap("more")
    tap("tone", True)
    slider("gamma", 210)
    tap("applyScene")
    assert pixels() != original
    tap("undo")
    p.wait_for_timeout(140)
    assert pixels() == original
    tap("more")
    tap("guide", True)
    tap("perspective")
    assert p.locator("#guides").evaluate(
        'c=>c.getContext("2d").getImageData(0,0,c.width,c.height).data.some(v=>v)'
    )
    tap("more")
    tap("guide", True)
    tap("perspective")
    print("OK — barra, zoom, SVG, edición, guía, ajustes e historial", flush=True)
    new()
    slider("size", 16)
    for i in range(37):
        tap("brush")
        tap("catalog")
        tap("presetInk:" + str(i))
        line()
        p.wait_for_selector("#detail:visible")
        before = pixels("#detail")
        # Wait for an actual redraw, including on devices with slow frames.
        for attempt in range(12):
            p.wait_for_timeout(105)
            if pixels("#detail") != before:
                break
        else:
            raise AssertionError((i, errors))
        tap("undo")
        p.wait_for_selector("#detail", state="hidden")
    print("OK — 37 presets en movimiento", flush=True)
    tap("brush")
    tap("type:0", True)
    tap("brush")
    tap("inks", True)
    tap("effectPen:2")
    tap("applyScene")
    line()
    tap("scene")
    tap("world", True)
    slider("duration", 1)
    tap("applyScene")
    sound = Path(td) / "clip.wav"
    with wave.open(str(sound), "wb") as f:
        f.setparams((1, 2, 48000, 0, "NONE", ""))
        f.writeframes(
            b"".join(
                struct.pack("<h", int(1000 * math.sin(i * 0.05))) for i in range(48000)
            )
        )
    tap("scene")
    p.set_input_files("#sound", sound)
    p.wait_for_selector("#overlay", state="hidden")
    data = json.loads(save("andcreate").read_bytes())
    assert data["layers"][0]["nodes"][0]["fx"] == 2 and data["audio"].startswith(
        "data:audio/"
    )
    for k in ["png2", "bmp", "webp", "tiff", "psd", "apng", "gif"]:
        with Image.open(save(k, k != "gif")) as img:
            assert img.size == ((480, 320) if k == "png2" else (240, 160)), k
            img.load()
            if k in ["gif", "apng"]:
                assert img.n_frames == 12
                first = img.convert("RGB")
                img.seek(3)
                assert ImageChops.difference(first, img.convert("RGB")).getbbox()
    assert save("pdf", True).read_bytes().endswith(b"%%EOF\n")
    for k in ["ora", "zip"]:
        with ZipFile(save(k, True)) as z:
            assert z.testzip() is None
            if k == "ora":
                assert (
                    len(ElementTree.fromstring(z.read("stack.xml")).findall(".//layer"))
                    == 2
                )
            else:
                assert len(json.loads(z.read("tiempos.json"))) == 12
    for k in ["mp4", "webm", "mov", "mkv", "ts", "wav", "ogg", "aac", "flac", "mp3"]:
        path = save(k, True)
        probe = json.loads(
            subprocess.check_output(
                [
                    "ffprobe",
                    "-v",
                    "error",
                    "-count_frames",
                    "-show_streams",
                    "-of",
                    "json",
                    str(path),
                ]
            )
        )
        streams = {s["codec_type"]: s for s in probe["streams"]}
        assert int(streams["audio"]["nb_read_frames"]) > 0
        if k in ["mp4", "webm", "mov", "mkv", "ts"]:
            assert int(streams["video"]["nb_read_frames"]) == 12, k
    print(
        "OK — archivos editables, imagen, animación, cinco vídeos con audio y cinco formatos de sonido",
        flush=True,
    )
    tap("new")
    tap("cloudDemo")
    p.wait_for_selector("#detail:visible")
    tap("scene")
    tap("subject", True)
    slider("dx", 31)
    slider("metal", 66)
    tap("applyScene")
    tap("scene")
    tap("world", True)
    slider("light", 72)
    tap("applyScene")
    data = json.loads(save("andcreate").read_bytes())
    assert (
        data["layers"][2]["motion"]["dx"] == 31
        and data["layers"][1]["motion"]["dx"] == -12
        and data["scene"]["light"] == 72
    )
    p.evaluate("window.saveNow()")
    p.reload()
    p.wait_for_selector("#detail:visible")
    tap("animate")
    tap("play")
    p.wait_for_selector("#player:visible")
    tap("play")
    for i in range(8):
        tap("scene")
        tap("models", True)
        tap("model:" + str(i))
        p.wait_for_selector("#sceneView")
        tap("applyScene")
        tap("undo")
        p.wait_for_selector('[data-action="redo"]:enabled')
    tap("scene")
    tap("models", True)
    p.set_input_files(
        "#objfile",
        {
            "name": "piramide.obj",
            "mimeType": "model/obj",
            "buffer": b"v -1 0 1\nv 1 0 1\nv 0 0 -1\nv 0 2 0\nf 1 2 3\nf 1 4 2\nf 3 4 1\nf 2 4 3\n",
        },
    )
    p.wait_for_selector("#orbit")
    slider("orbit", 1)
    tap("applyScene")
    obj = save("obj", True)
    assert obj.read_text().count("\nf ") == 4
    assert not errors, errors
    print(
        "OK — escena guardada, luz, trayectorias independientes, reproducción y ocho modelos",
        flush=True,
    )
    b.close()
server.shutdown()
