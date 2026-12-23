"""Run after npm run web. Needs Chromium and Python Playwright."""
import http.server, threading, json, tempfile, pathlib, functools, shutil
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parents[1]
handler = functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(root/'assets'))
httpd = http.server.ThreadingHTTPServer(('127.0.0.1',0), handler)
threading.Thread(target=httpd.serve_forever,daemon=True).start()
with sync_playwright() as p, tempfile.TemporaryDirectory() as temp:
    b=p.chromium.launch(executable_path=shutil.which('chromium'))
    page=b.new_page(viewport={'width':390,'height':810},has_touch=True)
    page.set_default_timeout(4000)
    errors=[]
    page.on('pageerror',lambda err: errors.append(str(err)))
    def wait_js(predicate):
        for i in range(60):
            if page.evaluate(predicate):return
            page.wait_for_timeout(50)
        raise AssertionError((predicate,errors,page.locator('#notice').text_content()))
    page.goto('http://localhost:'+str(httpd.server_port))
    def click(key):
        page.locator('[data-action="'+key+'"]:visible').first.click()
    def inside(key):
        page.locator('#inside [data-action="'+key+'"]').first.click()
    def pixel(x,y):
        return page.evaluate('Array.from(art.getContext("2d").getImageData(%s,%s,1,1).data)'%(x,y))
    def draw():
        box=page.locator('#art').bounding_box()
        y=box['y']+box['height']*.5
        page.mouse.move(box['x']+box['width']*.2,y)
        page.mouse.down()
        page.mouse.move(box['x']+box['width']*.8,y,steps=10)
        page.mouse.up()
    def export(fmt):
        click('export')
        with page.expect_download() as dl:
            click('save:'+fmt)
        path=pathlib.Path(temp)/dl.value.suggested_filename
        dl.value.save_as(path)
        return path
    page.wait_for_selector('#title button')
    click('brush');click('type:0');click('new')
    page.fill('#name','Prueba');page.fill('#width','512');page.fill('#height','512')
    click('white');wait_js('art.width===512')
    page.wait_for_timeout(90)
    draw()
    assert pixel(256,256)==[255,115,95,255],pixel(256,256)
    click('undo');wait_js('art.getContext("2d").getImageData(256,256,1,1).data[1]===255')
    click('redo');wait_js('art.getContext("2d").getImageData(256,256,1,1).data[1]===115')
    click('layers');inside('add');click('close')
    click('color');inside('pick:#247d88');click('fill')
    page.locator('#stage').tap()
    assert pixel(200,200)==[36,125,136,255]
    click('layers');inside('eye:1');click('close')
    assert pixel(256,256)==[255,115,95,255]
    page.evaluate('window.saveNow()');page.reload()
    wait_js('art.width===512')
    assert pixel(256,256)==[255,115,95,255]
    assert export('png').read_bytes().startswith(b'\x89PNG')
    assert export('jpeg').read_bytes().startswith(b'\xff\xd8')
    project=export('andcreate')
    assert len(json.loads(project.read_bytes())['layers'])==2
    click('gallery');page.wait_for_selector('.tiles');page.set_input_files('#file',project)
    wait_js('document.querySelector("#title").textContent.includes("copia")')
    assert pixel(256,256)==[255,115,95,255]
    click('more');inside('text');page.fill('#words','hola');click('addText')
    click('more');inside('filters');click('invert')
    click('more');inside('selection');inside('select:box');draw();inside('part:copy')
    click('more');inside('animate')
    with page.expect_download() as gif:
        inside('save:gif')
    assert gif.value.path().read_bytes().startswith(b'GIF')
    click('more');inside('guide');click('mirror:1')
    click('cloud');page.wait_for_selector('#mail');click('close')
    page.set_viewport_size({'width':1280,'height':880})
    click('options');inside('merge')
    click('gallery');page.wait_for_selector('.tiles img')
    assert page.locator('.tiles img').count()==3
    assert not errors,errors
    print('OK — editor, historial, capas, color, relleno, persistencia, galería, formatos e importación')
    b.close()
httpd.shutdown()
