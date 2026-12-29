"""Navegação móvel. A mudança de altura simula o espaço ocupado pelo teclado."""

import shutil

from playwright.sync_api import expect, sync_playwright

from viewport import URL, api_response, button, fits


def verify(page):
    page.route("**/api/**", lambda r: r.fulfill(json=api_response(r.request.url)))
    page.route_web_socket("**/ws**", lambda ws: None)
    page.goto(URL)
    page.locator(".study-brief").wait_for()
    main = page.locator("main")
    nav = page.locator(".bottom-links")
    bar = nav.bounding_box()
    assert main.bounding_box()["y"] + main.bounding_box()["height"] > bar["y"]
    assert nav.evaluate("n => getComputedStyle(n).backdropFilter.includes('blur')")
    page.mouse.move(160, 340)
    page.mouse.wheel(0, 120)
    expect(main).not_to_have_js_property("scrollTop", 0)
    assert nav.bounding_box() == bar
    button(page, "Abrir atividade").focus()
    for _ in range(4):
        page.keyboard.press("Tab")
        focused = main.locator(":focus")
        box = focused.bounding_box()
        assert box["y"] + box["height"] <= bar["y"] + 1
    page.emulate_media(contrast="more")
    expect(nav).to_have_css("backdrop-filter", "none")
    page.emulate_media(contrast="no-preference")
    button(nav, "Chat").tap()
    message = page.get_by_label("Mensagem")
    message.tap()
    page.set_viewport_size({"width": 390, "height": 390})
    expect(nav).to_be_hidden()
    expect(message).to_be_focused()
    box = message.bounding_box()
    assert box["y"] + box["height"] <= 390
    page.set_viewport_size({"width": 390, "height": 720})
    expect(nav).to_be_visible()
    expect(button(nav, "Chat")).to_have_attribute("aria-current", "page")
    fits(page)


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"), headless=True)
        page = browser.new_page(
            viewport={"width": 390, "height": 720}, has_touch=True, is_mobile=True,
            service_workers="block", locale="pt-BR", timezone_id="America/Sao_Paulo",
        )
        page.set_default_timeout(8000)
        verify(page)
        browser.close()
        print("OK rolagem, foco, contraste e teclado simulado")
