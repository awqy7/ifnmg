"""Run against a local production build, with simulated API responses."""
from pathlib import Path
from urllib.parse import urlparse
import json
from playwright.sync_api import sync_playwright
from mobile_viewport_smoke import api_response


def respond(route):
    url = route.request.url
    data = api_response(url)
    if "/planner/week" in url:
        data = dict(days=[], conflicts=[], backlog=[], summary=dict(scheduled=0, unscheduled_ids=[]))
    if "/risk/summary" in url:
        data = dict(items=[])
    route.fulfill(content_type="application/json", body=json.dumps(data))


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    for width in [360, 1280]:
        page = browser.new_page(viewport=dict(width=width, height=800), reduced_motion="reduce")
        page.set_default_timeout(4500)
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        def static(route):
            path = urlparse(route.request.url).path
            file = Path(".next/server/app/index.html") if path == "/" else Path(".next" + path.removeprefix("/_next"))
            if file.is_file() and file.resolve().is_relative_to(Path(".next").resolve()):
                route.fulfill(path=file)
            else:
                route.fulfill(status=404)

        page.route("**/*", static)
        page.route("**/api/**", respond)
        page.goto("http://127.0.0.1:3000")
        page.get_by_text("Seu dia em 3 números").wait_for()
        page.get_by_role("button", name="Abrir atividade", exact=True).click()
        page.get_by_role("dialog").first.wait_for()
        page.keyboard.press("Escape")
        page.get_by_role("button", name="Concluir", exact=True).click()
        page.reload()
        page.get_by_text("O que você deve começar hoje?").wait_for()
        assert not page.get_by_text("Sua semana", exact=True).is_visible()
        page.locator("summary").first.click()
        page.get_by_text("Sua semana", exact=True).wait_for()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert not errors, errors
        print("OK", width)
        page.close()
    browser.close()
