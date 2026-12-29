"""Valida o mostrador sem aguardar um prazo de verdade."""

from datetime import datetime, timezone

from playwright.sync_api import expect

from viewport import api_response, button, fits, run


def deadline_clock(page, width, height):
    start = datetime(2026, 12, 28, 15, 0, tzinfo=timezone.utc)
    page.clock.install(time=start)
    page.add_init_script("""
      localStorage.setItem("daily:v1:" + JSON.stringify([location.origin,"mobile-test","atividade-mobile"]),
        JSON.stringify({ note:"", items:[{text:"Ler roteiro", done:true}, {text:"Separar dados", done:false}] }));
    """)
    activity = api_response("/api/activities")[0]
    activity.update(due_date="2026-12-28T15:01:30Z")
    tomorrow = dict(activity, id="outra", title="Outra entrega", due_date="2026-12-29T15:05:00Z")
    activities = [activity, tomorrow]
    page.route("**/api/activities?*", lambda route: route.fulfill(json=activities))
    page.route("**/api/dashboard", lambda r: r.fulfill(json=dict(latest_activity=activity)))
    page.reload()
    page.get_by_text("Agenda e prazos", exact=True).click()
    timer = page.get_by_role("timer")
    expect(timer).to_have_accessible_name("Tempo restante")
    expect(timer).to_contain_text("1 min")
    expect(page.locator(".due-label")).to_contain_text("Vence hoje")
    expect(page.locator(".next-step")).to_have_text("Próximo passo Separar dados")
    current = page.locator('.week-days [aria-current="date"]')
    today = current.inner_text()
    next_row = page.locator(".upcoming .entry", has_text="Outra entrega")
    expect(next_row.locator(".today")).to_have_count(0)
    page.clock.fast_forward(40_000)
    expect(timer).to_contain_text("<1 min")
    page.clock.fast_forward(60_000)
    expect(timer).to_have_accessible_name("Em atraso")
    expect(page.locator(".dial-progress")).to_have_count(0)
    expect(page.locator(".due-label")).to_contain_text("Venceu hoje")
    page.clock.fast_forward(24 * 60 * 60_000)
    expect(current).to_have_count(1)
    expect(current).not_to_have_text(today)
    expect(page.locator(".due-label")).not_to_contain_text("hoje")
    expect(next_row.locator(".today")).to_have_text("Hoje")
    fits(page)
    button(page, "Abrir atividade").click()
    page.get_by_role("checkbox", name="Separar dados").check()
    button(page, "Fechar atividade").click()
    expect(page.locator(".next-step")).to_have_count(0)
    activities.remove(tomorrow)
    for due, label in [(None, "Sem prazo"), ("erro", "Data indisponível")]:
        activity.update(due_date=due)
        page.reload()
        page.get_by_text("Agenda e prazos", exact=True).click()
        expect(page.locator(".lead")).to_contain_text(label)
        expect(timer).to_have_count(0)
        fits(page)


if __name__ == "__main__":
    run([(390, 844)], deadline_clock)
