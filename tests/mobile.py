"""Build with pnpm build without Supabase env vars, serve dist at 127.0.0.1:4151.
Run python tests/mobile.py with Playwright and Chromium installed. All external traffic is blocked.
"""
import os
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for width in [320, 390, 768, 1366]:
        page = browser.new_page(viewport={'width': width, 'height': 880}, has_touch=True)
        page.set_default_timeout(4000)
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith('http://127.0.0.1:4151/') else r.abort())
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto('http://127.0.0.1:4151/')
        expect(page.get_by_text('Productos destacados')).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.locator('main').get_by_role('link', name='Fundas', exact=True).tap()
        page.wait_for_selector('astro-island[component-export="CatalogExplorer"]:not([ssr])', state='attached')
        expect(page.locator('h1')).to_have_text('Fundas')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        card = page.locator('.shop-item').first
        card.get_by_label('Guardar en favoritos').tap()
        expect(card.get_by_label('Quitar de favoritos')).to_be_visible()
        card.get_by_label('Ver detalles', exact=False).tap()
        modal = page.get_by_role('dialog')
        modal.get_by_role('checkbox').check()
        expect(modal.locator('strong')).to_have_text('S/ 45')
        modal.get_by_role('button', name='Agregar').tap()
        cart = page.get_by_role('dialog', name='Carrito de compras')
        expect(cart).to_be_visible()
        cart.get_by_label('Aumentar cantidad').tap()
        expect(cart.get_by_text('S/ 90').first).to_be_visible()
        assert cart.evaluate('el => el.scrollWidth <= el.clientWidth')
        page.keyboard.press('Escape')
        expect(cart).not_to_be_visible()
        page.get_by_label('Vista en lista').tap()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.get_by_label('Ver favoritos', exact=False).tap()
        expect(page.locator('.shop-item')).to_have_count(1)
        page.get_by_role('button', name='Cables', exact=True).tap()
        page.get_by_label('Buscar productos').fill('Lightning')
        expect(page.locator('.shop-item')).to_have_count(2)
        expect(page.get_by_text('Foto pendiente').first).to_be_visible()
        assert not errors, errors
        print('OK', width)
        page.close()
    browser.close()
