"""Run after npm run web with Chromium, Pillow and Python Playwright installed."""

import functools
import http.server
import json
import shutil
import threading
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
server = http.server.ThreadingHTTPServer(
    ("127.0.0.1", 0),
    functools.partial(
        http.server.SimpleHTTPRequestHandler, directory=str(root / "assets")
    ),
)
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as runner:
    b = runner.chromium.launch(executable_path=shutil.which("chromium"))
    p = b.new_page(viewport={"width": 390, "height": 820}, has_touch=True)
    p.set_default_timeout(5000)
    errors = []
    p.on("pageerror", lambda err: errors.append(str(err)))
    p.goto("http://localhost:" + str(server.server_port))

    def click(action, inside=False):
        p.locator(
            ("#inside " if inside else "") + '[data-action="' + action + '"]:visible'
        ).first.click()

    def stroke(x=0.5, y=0.5, end=0.8):
        rect = p.locator("#art").bounding_box()
        px = rect["x"] + rect["width"] * x
        py = rect["y"] + rect["height"] * y
        p.mouse.move(px, py)
        p.mouse.down()
        p.mouse.move(rect["x"] + rect["width"] * end, py, steps=8)
        p.mouse.up()

    def pixel(x=128, y=128):
        return p.evaluate(
            f'Array.from(art.getContext("2d").getImageData({x},{y},1,1).data)'
        )

    def wait(expression):
        for _ in range(100):
            if p.evaluate(expression):
                return
            p.wait_for_timeout(40)
        raise AssertionError((expression, errors, p.locator("#notice").text_content()))

    def slider(name, value):
        p.locator("#" + name).evaluate(
            '(el,v)=>{el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}))}',
            value,
        )

    def make():
        click("new")
        p.fill("#width", "256")
        p.fill("#height", "256")
        click("white")
        wait("art.width===256")
        p.wait_for_timeout(80)

    def frame(n):
        p.wait_for_selector(f'.frame.current[data-action="frame:{n}"]')

    def export(fmt):
        click("export")
        with p.expect_download() as download:
            click("save:" + fmt, True)
        return download.value.path()

    p.wait_for_selector("#art")
    make()
    click("animate")
    frame(0)
    stroke(0.25, 0.5)
    assert pixel() == [255, 115, 95, 255]
    click("duplicateFrame")
    frame(1)
    click("layers")
    click("add", True)
    click("close")
    click("color")
    click("pick:#247d88", True)
    stroke(0.25, 0.25)
    assert pixel(128, 64) == [36, 125, 136, 255]
    click("blank")
    frame(2)
    assert pixel() == [255] * 4
    wait('!document.getElementById("ghost").hidden')
    click("onion")
    assert p.locator("#ghost").is_hidden()
    click("onion")
    stroke(0.25, 0.75)
    click("frame:1")
    frame(1)
    assert pixel() == [255, 115, 95, 255] and pixel(128, 64) == [36, 125, 136, 255]
    click("sequenceOptions")
    slider("fps", 10)
    slider("hold", 3)
    click("ping", True)
    click("earlier", True)
    frame(0)
    click("play")
    p.wait_for_selector("#player:visible")
    click("play")
    assert p.locator("#player").is_hidden()
    with Image.open(export("gif")) as gif:
        assert gif.n_frames == 4, (gif.n_frames, errors)
        assert gif.size == (256, 256)
        assert gif.info["duration"] == 300
        assert gif.convert("RGB").getpixel((128, 64))[0] < 70
        gif.seek(1)
        assert gif.info["duration"] == 100
        assert gif.convert("RGB").getpixel((128, 64)) == (255, 255, 255)
        gif.seek(2)
        assert gif.convert("RGB").getpixel((128, 128)) == (255, 255, 255)
    project = export("andcreate")
    data = json.loads(project.read_bytes())
    assert (
        data["version"] == 2 and len(data["frames"]) == 3 and len(data["layers"]) == 2
    )
    assert data["frames"][1]["layers"][0]["imageIndex"] == 0
    assert data["fps"] == 10 and data["ping"]
    p.evaluate("window.saveNow()")
    p.reload()
    frame(0)
    assert pixel(128, 64) == [36, 125, 136, 255]
    click("frame:2")
    frame(2)
    click("sequenceOptions")
    click("removeFrame", True)
    click("accept", True)
    frame(1)
    assert p.locator(".frame").count() == 2
    click("undo")
    frame(2)
    assert p.locator(".frame").count() == 3
    click("gallery")
    p.wait_for_selector(".tiles")
    p.set_input_files("#file", project)
    wait('document.querySelector("#title").textContent.includes("copia")')
    frame(0)
    assert pixel(128, 64) == [36, 125, 136, 255]
    print(
        "OK — capas independientes, guía, duración, ida y vuelta, orden, reproducción, GIF, historial, guardado e importación"
    )
    for w, h in [
        (320, 570),
        (360, 740),
        (393, 851),
        (760, 360),
        (820, 1180),
        (1081, 690),
        (1280, 800),
    ]:
        p.set_viewport_size({"width": w, "height": h})
        p.wait_for_timeout(100)
        for mode in ["timeline", "zen", "normal"]:
            if mode == "zen":
                click("focus")
            if mode == "normal":
                click("focus")
                click("animate")
            p.wait_for_timeout(90)
            assert p.evaluate("""() => {
     const a=document.getElementById('art').getBoundingClientRect()
     const s=document.getElementById('stage').getBoundingClientRect()
     return a.width>30&&a.left>=s.left-1&&a.right<=s.right+1&&a.top>=s.top-1&&a.bottom<=s.bottom+1&&
       document.documentElement.scrollWidth<=innerWidth&&
       [...document.querySelectorAll('button')].every(b=>{const r=b.getBoundingClientRect();return !r.width||r.left>=a.right||r.right<=a.left||r.bottom<=a.top||r.top>=a.bottom})
   }"""), (w, h, mode)
        click("animate")
    print("OK — lienzo sin controles superpuestos en siete tamaños y tres modos")
    make()
    for i in range(18):
        click("brush")
        click("type:" + str(i), True)
        before = p.evaluate("art.toDataURL()")
        stroke(0.1, 0.4)
        wait("document.querySelector('[data-action=undo]').disabled===false")
        assert p.evaluate("art.toDataURL()") != before, i
        if i != 17:
            click("undo")
            wait("document.querySelector('[data-action=undo]').disabled===true")
    click("brush")
    click("makeTip", True)
    click("accept", True)
    click("brush")
    click("type:18", True)
    before = p.evaluate("art.toDataURL()")
    stroke(0.1, 0.7)
    assert p.evaluate("art.toDataURL()") != before
    p.evaluate("window.saveNow()")
    p.reload()
    p.wait_for_selector("#home")
    click("brush")
    click("type:18", True)
    click("brush")
    click("favorite:11", True)
    click("precision", True)
    slider("spacing", 150)
    click("wrap", True)
    click("close")
    click("more")
    click("gradient", True)
    click("grad:line", True)
    stroke(0.1, 0.5)
    assert pixel(20, 128) != pixel(228, 128)
    click("more")
    click("extract", True)
    click("keepPalette", True)
    click("more")
    click("effects", True)
    previews = set()
    for effect in ["edge", "map", "grain", "poster", "pixel", "wave", "halftone"]:
        click("effect:" + effect, True)
        previews.add(p.locator("#preview").evaluate("c=>c.toDataURL()"))
    assert len(previews) == 7
    before = p.evaluate("art.toDataURL()")
    click("commitEffect", True)
    assert p.evaluate("art.toDataURL()") != before
    click("undo")
    p.wait_for_selector('[data-action="redo"]:enabled')
    assert p.evaluate("art.toDataURL()") == before
    assert not errors, errors
    print(
        "OK — 18 puntas, sello personalizado, favoritos, degradados, paleta y siete filtros"
    )

    def load_data(obj):
        click("gallery")
        p.wait_for_selector(".tiles")
        p.set_input_files(
            "#file",
            {
                "name": "test.andcreate",
                "mimeType": "application/json",
                "buffer": json.dumps(obj).encode(),
            },
        )

    single = json.loads(export("andcreate").read_bytes())
    for field in ("frame", "fps", "frames", "ping"):
        del single[field]
    single["name"] = "Proyecto 1.0"
    load_data(single)
    wait('document.querySelector("#title").textContent.includes("Proyecto 1.0")')
    assert p.evaluate("art.toDataURL()") == before
    single.update(
        version=2,
        name="Secuencia larga",
        frames=[{"hold": 1}]
        + [{"hold": 1, "index": 0, "layers": [{"imageIndex": 0, "visible": True}]}]
        * 119,
        images=[],
    )
    load_data(single)
    frame(0)
    click("frame:119")
    frame(119)
    assert p.evaluate("art.toDataURL()") == before
    click("duplicateFrame")
    wait('document.querySelector("#notice").textContent.includes("120")')
    assert p.locator(".frame").count() == 120
    single["frames"][1]["layers"][0]["imageIndex"] = 999
    load_data(single)
    wait('document.querySelector("#notice").textContent.includes("incompatible")')
    assert not errors, errors
    print("OK — proyecto anterior, 120 fotogramas y referencias de imagen inválidas")
    b.close()
server.shutdown()
