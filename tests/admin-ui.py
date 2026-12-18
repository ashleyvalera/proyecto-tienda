"""Run against the local build with the test variables in docs/admin.md."""
import os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

uid = '10000000-0000-4000-8000-000000000001'
stamp = '2026-12-18T10:00:00Z'
user = dict(id=uid, email='admin@example.test', app_metadata={}, user_metadata={})
product = dict(id='1', name='Cable USB', category='cables', brand='Mathi', subtype='USB',
               price=20, stock_quantity=4, image_url='/x.jpg', published=True, updated_at=stamp)
order = dict(id='2', customer_name='Prueba', customer_phone='900000000', total_amount=20,
             items=[dict(name='Cable USB', quantity=1)], status='pending_whatsapp', created_at=stamp)
tables = dict(store_admins=[], products=[product], orders=[order],
              inquiries=[dict(id='3', message='¿Tienen cables?', created_at=stamp)])
writes = []


def handle(route):
    req = route.request
    url = urlparse(req.url)
    if url.hostname == '127.0.0.1':
        return route.continue_()
    if url.hostname != 'mathi.invalid':
        return route.abort()
    if req.method == 'OPTIONS' or url.path.endswith('logout'):
        return route.fulfill(status=204)
    if url.path.endswith('token'):
        return route.fulfill(json=dict(access_token='mock', refresh_token='test',
                                       token_type='bearer', expires_in=3600, user=user))
    if url.path.endswith('user'):
        return route.fulfill(json=user)
    if url.path.startswith('/storage/') and req.method == 'GET':
        return route.abort()
    if url.path.startswith('/storage/'):
        writes.append('photo')
        return route.fulfill(json={'Key': 'test', 'Id': 'test'})
    table = url.path.split('/')[-1]
    rows = tables[table]
    if req.method == 'GET':
        return route.fulfill(json=rows, headers={'Content-Range': '0-0/' + str(len(rows))})
    writes.append(table)
    if req.method == 'PATCH':
        assert ('updated_at=eq.' if table == 'products' else 'status=eq.') in url.query
        rows[0].update(req.post_data_json)
    else:
        rows.append(dict(id='4', updated_at=stamp, **req.post_data_json))
    route.fulfill(json={'id': '1'})


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    page = browser.new_page(viewport={'width': 390, 'height': 844})
    page.set_default_timeout(5000)
    page.route('**/*', handle)
    page.on('dialog', lambda dialog: dialog.accept())
    page.on('pageerror', lambda err: print('ERROR', err))
    page.goto('http://127.0.0.1:4140/admin/')
    click = lambda name: page.get_by_role('button', name=name, exact=True).click()
    page.get_by_label('Correo electrónico').fill(user['email'])
    page.get_by_label('Contraseña').fill('test-login-only')
    click('Ingresar')
    expect(page.get_by_role('alert')).to_contain_text('no tiene acceso')
    expect(page.get_by_text('Resumen')).to_have_count(0)
    tables['store_admins'].append({'user_id': uid})
    click('Reintentar')
    expect(page.get_by_text('Ventas completadas')).to_be_visible()
    click('Productos')
    click('Editar')
    page.get_by_label('Unidades disponibles').fill('7')
    click('Guardar producto')
    expect(page.get_by_text('7 uds.')).to_be_visible()
    click('Nuevo producto')
    page.get_by_label('Nombre', exact=True).fill('Funda móvil')
    page.get_by_label('Tipo', exact=True).fill('Color')
    page.get_by_label('Unidades disponibles').fill('2')
    page.locator('[type=file]').set_input_files(dict(name='mock.png', mimeType='image/png', buffer=b'mock'))
    click('Guardar producto')
    expect(page.get_by_text('Funda móvil')).to_be_visible()
    click('Pedidos')
    click('Confirmar')
    expect(page.get_by_text('Confirmado', exact=True).last).to_be_visible()
    click('Completar')
    expect(page.get_by_text('Completado', exact=True).last).to_be_visible()
    click('Consultas')
    expect(page.get_by_text('¿Tienen cables?')).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    click('Salir')
    expect(page.get_by_text('Ingresar')).to_be_visible()
    assert writes == ['products', 'photo', 'products', 'orders', 'orders'], writes
    browser.close()
    print('OK: login, membership, inventory, photo, orders, inquiries and logout')
