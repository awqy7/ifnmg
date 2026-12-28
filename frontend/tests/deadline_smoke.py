"""Valida o mostrador sem aguardar um prazo de verdade."""

from datetime import datetime, timezone

from playwright.sync_api import expect

from viewport import api_response, fits, run


def deadline_clock(page, width, height):
    start = datetime(2026, 12, 28, 15, 0, tzinfo=timezone.utc)
    page.clock.install(time=start)
    page.add_init_script('localStorage.setItem("ifnmg:welcome:mobile-test","1")')
    activity = api_response("/api/activities")[0]
    activity.update(due_date="2026-12-28T15:01:30Z")
    page.route("**/api/activities?*", lambda route: route.fulfill(json=[activity]))
    page.reload()
    timer = page.get_by_role("timer")
    expect(timer).to_have_accessible_name("Tempo restante")
    expect(timer).to_contain_text("1 min")
    page.clock.fast_forward(40_000)
    expect(timer).to_contain_text("<1 min")
    page.clock.fast_forward(60_000)
    expect(timer).to_have_accessible_name("Em atraso")
    expect(page.locator(".dial-progress")).to_have_count(0)
    fits(page)
    for due, label in [(None, "Sem prazo"), ("erro", "Data indisponível")]:
        activity.update(due_date=due)
        page.reload()
        expect(page.locator(".lead")).to_contain_text(label)
        expect(timer).to_have_count(0)
        fits(page)


if __name__ == "__main__":
    run([(390, 844)], deadline_clock)
