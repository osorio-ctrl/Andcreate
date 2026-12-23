"""Run after npm run web. Needs Chromium and Python Playwright."""

import functools
import http.server
import json
import pathlib
import shutil
import tempfile
import threading

from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parents[1]
handler = functools.partial(
    http.server.SimpleHTTPRequestHandler, directory=str(root / "assets")
)
httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
threading.Thread(target=httpd.serve_forever, daemon=True).start()
with sync_playwright() as p, tempfile.TemporaryDirectory() as temp:
    b = p.chromium.launch(executable_path=shutil.which("chromium"))
    page = b.new_page(viewport={"width": 390, "height": 810}, has_touch=True)
    page.set_default_timeout(4000)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))

    def wait_js(predicate):
        for i in range(60):
            if page.evaluate(predicate):
                return
            page.wait_for_timeout(50)
        raise AssertionError(
            (predicate, errors, page.locator("#notice").text_content())
        )

    page.goto("http://localhost:" + str(httpd.server_port))

    def click(key):
        page.locator('[data-action="' + key + '"]:visible').first.click()

    def inside(key):
        page.locator('#inside [data-action="' + key + '"]').first.click()

    def pixel(x, y):
        return page.evaluate(
            f'Array.from(art.getContext("2d").getImageData({x},{y},1,1).data)'
        )

    def draw():
        box = page.locator("#art").bounding_box()
        y = box["y"] + box["height"] * 0.5
        page.mouse.move(box["x"] + box["width"] * 0.2, y)
        page.mouse.down()
        page.mouse.move(box["x"] + box["width"] * 0.8, y, steps=10)
        page.mouse.up()

    def export(fmt):
        click("export")
        with page.expect_download() as dl:
            click("save:" + fmt)
        path = pathlib.Path(temp) / dl.value.suggested_filename
        dl.value.save_as(path)
        return path

    page.wait_for_selector("#home")
    click("brush")
    click("type:0")
    click("new")
    page.fill("#name", "Prueba")
    page.fill("#width", "512")
    page.fill("#height", "512")
    click("white")
    wait_js("art.width===512")
    page.wait_for_timeout(90)
    draw()
    assert pixel(256, 256) == [255, 115, 95, 255], pixel(256, 256)
    click("undo")
    wait_js('art.getContext("2d").getImageData(256,256,1,1).data[1]===255')
    click("redo")
    wait_js('art.getContext("2d").getImageData(256,256,1,1).data[1]===115')
    click("layers")
    inside("add")
    click("close")
    click("color")
    inside("pick:#247d88")
    click("fill")
    page.locator("#stage").tap()
    assert pixel(200, 200) == [36, 125, 136, 255]
    click("layers")
    inside("eye:1")
    click("close")
    assert pixel(256, 256) == [255, 115, 95, 255]
    page.evaluate("window.saveNow()")
    page.reload()
    wait_js("art.width===512")
    assert pixel(256, 256) == [255, 115, 95, 255]
    assert export("png").read_bytes().startswith(b"\x89PNG")
    assert export("jpeg").read_bytes().startswith(b"\xff\xd8")
    project = export("andcreate")
    assert len(json.loads(project.read_bytes())["layers"]) == 2
    click("gallery")
    page.wait_for_selector(".tiles")
    page.set_input_files("#file", project)
    wait_js('document.querySelector("#title").textContent.includes("copia")')
    assert pixel(256, 256) == [255, 115, 95, 255]
    click("more")
    inside("text")
    page.fill("#words", "hola")
    click("addText")
    click("more")
    inside("filters")
    click("invert")
    click("more")
    inside("selection")
    inside("select:box")
    draw()
    inside("part:copy")
    click("more")
    inside("animate")
    click("export")
    with page.expect_download() as gif:
        inside("save:layerGif")
    assert gif.value.path().read_bytes().startswith(b"GIF")
    click("more")
    inside("guide")
    click("mirror:1")
    click("cloud")
    page.wait_for_selector("#mail")
    click("close")
    page.set_viewport_size({"width": 1280, "height": 880})
    click("options")
    inside("merge")
    click("gallery")
    page.wait_for_selector(".tiles img")
    assert page.locator(".tiles img").count() == 3
    assert not errors, errors
    print(
        "OK — editor, historial, capas, color, relleno, persistencia, galería, formatos e importación"
    )

    def verify_gestures(w, h):
        ctx = b.new_context(viewport={"width": w, "height": h}, has_touch=True)
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto("http://localhost:" + str(httpd.server_port))
        page.wait_for_selector("#home")

        def click(k):
            page.locator('[data-action="' + k + '"]:visible').first.click(timeout=3000)

        click("new")
        click("white")
        page.wait_for_timeout(180)
        rect = page.locator("#art").bounding_box()
        px = rect["x"] + rect["width"] / 2
        py = rect["y"] + rect["height"] / 2
        cdp = ctx.new_cdp_session(page)

        def get():
            return page.evaluate(
                "art.getContext('2d').getImageData(540,675,1,1).data[1]"
            )

        cdp.send(
            "Input.dispatchMouseEvent",
            {
                "type": "mousePressed",
                "pointerType": "pen",
                "button": "left",
                "buttons": 1,
                "clickCount": 1,
                "force": 0.78,
                "tiltX": 50,
                "x": px,
                "y": py,
            },
        )
        cdp.send(
            "Input.dispatchMouseEvent",
            {
                "type": "mouseReleased",
                "pointerType": "pen",
                "button": "left",
                "buttons": 0,
                "clickCount": 1,
                "x": px,
                "y": py,
            },
        )
        assert get() == 115, (get(), errors)
        t = [{"x": px - 36, "y": py, "id": 1}, {"x": px + 36, "y": py, "id": 2}]

        def touch(k, t):
            cdp.send(
                "Input.dispatchTouchEvent", {"type": "touch" + k, "touchPoints": t}
            )

        # A fast twist with nearly stationary midpoint and radius is not Undo.
        touch("Start", t)
        touch("Move", [{"x": px - 36, "y": py - 6, "id": 1},
                       {"x": px + 36, "y": py + 6, "id": 2}])
        touch("End", [])
        page.wait_for_timeout(140)
        assert get() == 115
        assert "rotate(0rad)" not in page.locator("#paper").evaluate("el=>el.style.transform")
        touch("Start", t)
        touch("End", [])
        page.wait_for_timeout(200)
        assert get() == 255, (get(), errors)
        before = page.locator("#zoom span").text_content()
        touch("Start", t)
        t[1]["x"] += 52
        touch("Move", t)
        touch("End", [])
        page.wait_for_timeout(110)
        assert before != page.locator("#zoom span").text_content()
        for expected in [True, False]:
            four = [
                {"x": px + dx, "y": py + dy, "id": idx}
                for idx, (dx, dy) in enumerate(
                    [(-36, -36), (36, -36), (-36, 36), (36, 36)], 1
                )
            ]
            touch("Start", four)
            touch("End", [])
            page.wait_for_timeout(130)
            assert (
                page.evaluate("document.body.classList.contains('zen')") == expected
            ), (w, h, errors)
            assert get() == 255
        page.keyboard.press("f")
        page.wait_for_selector("#return:visible")
        page.keyboard.press("Escape")
        page.wait_for_selector("#return", state="hidden")
        assert page.evaluate(
            """() => [...document.querySelectorAll('button')].filter(b=>b.offsetWidth).every(b=>b.innerText.trim()||b.ariaLabel||b.getAttribute('aria-label'))"""
        )
        assert not errors
        print(
            "Gesto de cuatro dedos, teclado, etiquetas, presión, deshacer con dos dedos y pellizco",
            w,
            h,
            "OK",
        )
        ctx.close()

    for w, h in [(320, 615), (800, 1024), (1080, 630)]:
        verify_gestures(w, h)
    b.close()
httpd.shutdown()
