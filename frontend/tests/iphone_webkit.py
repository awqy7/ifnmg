"""WebKit com perfis móveis do Playwright e dados locais. Não substitui um aparelho."""

from datetime import datetime, timezone

from playwright.sync_api import expect, sync_playwright

from viewport import URL, api_response, button, fits


def respond(route):
    url = route.request.url.split("?")[0]
    data = api_response(url)
    if url.endswith("/api/activities"):
        data[0].update(
            due_date=datetime.now(timezone.utc).isoformat(), status="pending"
        )
    route.fulfill(json=data)


def verify(browser, device):
    context = browser.new_context(
        **device,
        locale="pt-BR",
        timezone_id="America/Sao_Paulo",
        color_scheme="dark",
        reduced_motion="reduce",
        service_workers="block",
    )
    page = context.new_page()
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.route("**/api/**", respond)
    page.route_web_socket("**/ws**", lambda ws: None)
    page.goto(URL)
    page.locator(".headline").wait_for()
    page.evaluate("document.fonts.ready")
    fits(page)
    nav = page.locator(".bottom-links")
    expect(nav).to_be_visible()
    assert (
        page.locator("main").bounding_box()["y"]
        + page.locator("main").bounding_box()["height"]
        <= nav.bounding_box()["y"] + 1
    )
    expect(page.locator(".study-brief")).to_contain_text("Ciclo da água")
    expect(page.locator(".week-days")).to_be_hidden()
    page.get_by_text("Agenda e prazos", exact=True).tap()
    controls = page.locator(".bottom-links button, .week-days button, .lead button, .study-actions button")
    for control in controls.all():
        box = control.bounding_box()
        assert box["width"] >= 44 and box["height"] >= 44, box
    page.locator(".week-days [aria-current=date]").tap()
    page.locator(".day-selection .entry").first.wait_for()
    fits(page)
    button(page, "Fechar dia").tap()
    button(page, "Abrir atividade").tap()
    page.get_by_role("dialog").first.wait_for()
    fits(page)
    button(page, "Fechar atividade").tap()
    button(nav, "Atividades").tap()
    page.locator("#activity-search").wait_for()
    fits(page)
    assert not errors, errors
    context.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.webkit.launch()
        for profile in (
            "iPhone SE",
            "iPhone 13",
            "iPhone 16 Pro Max",
            "iPhone 13 landscape",
        ):
            verify(browser, pw.devices[profile])
            print("OK", profile, flush=True)
        browser.close()
