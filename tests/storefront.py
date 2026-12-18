"""Smoke test: python -m pip install playwright && python -m playwright install chromium
Build with PUBLIC_SUPABASE_URL=https://mathi.invalid and
PUBLIC_SUPABASE_ANON_KEY=test-public-key-for-browser-only using pnpm build.
Serve with python -m http.server 4139 --bind 127.0.0.1 -d dist
Run python tests/storefront.py in another shell. No live purchases or messages.
"""
import os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

product = dict(id='p1', name='Cable Mathi', slug='cable-mathi', category='cables',
               subtype='USB', image_url='/images/cable-usbc.jpg', price=20, in_stock=True)
mode = 'offline'
writes = []


def respond(route):
    req = route.request
    url = urlparse(req.url)
    if url.hostname == '127.0.0.1':
        return route.continue_()
    if url.hostname != 'mathi.invalid':
        return route.abort()
    if req.method == 'OPTIONS':
        return route.fulfill(status=204)
    if req.method == 'GET':
        assert 'in_stock=eq.true' in url.query
        if mode == 'offline':
            return route.fulfill(status=403, json={'message': 'unavailable'})
        return route.fulfill(json=[] if mode == 'empty' else [product])
    assert req.method == 'POST' and 'select=' not in url.query
    assert 'return=representation' not in req.headers.get('prefer', '')
    writes.append((url.path, req.post_data_json))
    if mode == 'reject':
        return route.fulfill(status=403, json={'message': 'denied'})
    route.fulfill(status=201, body='')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    page = browser.new_page()
    page.set_default_timeout(5000)
    page.route('**/*', respond)
    page.add_init_script('window.open = url => { window.lastOpened = url; return null }')
    page.goto('http://127.0.0.1:4139/catalogo/')
    retry = page.get_by_text('Reintentar')
    expect(retry).to_be_visible()
    expect(page.locator('article')).to_have_count(0)
    mode = 'empty'
    retry.click()
    expect(page.get_by_text('No hay productos disponibles')).to_be_visible()
    expect(page.locator('article')).to_have_count(0)
    mode = 'ready'
    page.reload()
    page.get_by_role('button', name='Agregar', exact=True).click()
    name = page.get_by_placeholder('Ej. María Pérez')
    name.fill('Cliente Prueba')
    page.get_by_placeholder('Ej. 987 654 321').fill('900000000')
    send = page.get_by_text('Enviar pedido por WhatsApp')
    product['price'] = 25
    send.click()
    expect(page.get_by_role('alert')).to_contain_text('Cambió el precio')
    assert not writes
    product['price'] = 20
    mode = 'empty'
    send.click()
    expect(page.get_by_role('alert')).to_contain_text('disponibilidad')
    assert not writes
    mode = 'reject'
    send.click()
    expect(page.get_by_role('alert')).to_contain_text('Conservamos tu carrito')
    expect(name).to_have_value('Cliente Prueba')
    assert not page.evaluate('window.lastOpened')
    assert page.evaluate('JSON.parse(localStorage.lacasitademathi_cart_v1).length') == 1
    mode = 'ready'
    send.click()
    expect(page.get_by_text('¡Pedido listo para coordinar!')).to_be_visible()
    assert writes[-1][0] == '/rest/v1/orders' and writes[-1][1]['total_amount'] == 20
    assert page.evaluate('window.lastOpened').startswith('https://wa.me/')
    assert page.evaluate('localStorage.lacasitademathi_cart_v1') == '[]'
    page.goto('http://127.0.0.1:4139/')
    expect(page.get_by_text('Cable Mathi').first).to_be_visible()
    question = page.get_by_label('Escribe tu consulta')
    question.scroll_into_view_if_needed()
    page.wait_for_selector('astro-island[component-export="HomeFooter"]:not([ssr])', state='attached')
    question.fill('¿Tienen cables?')
    submit = page.get_by_label('Enviar consulta por WhatsApp')
    mode = 'reject'
    submit.click()
    expect(page.get_by_text('Conservamos tu mensaje', exact=False)).to_be_visible()
    expect(question).to_have_value('¿Tienen cables?')
    assert not page.evaluate('window.lastOpened')
    mode = 'ready'
    submit.click()
    expect(page.get_by_text('Consulta registrada.', exact=False)).to_be_visible()
    assert writes[-1][0] == '/rest/v1/inquiries' and len(writes) == 4
    assert page.evaluate('window.lastOpened').startswith('https://wa.me/')
    browser.close()
    print('OK: catálogo, reintento, stock, precio, pedidos y consultas')
