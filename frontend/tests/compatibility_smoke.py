"""Interface móvel durante a atualização da API. Usa apenas o build local."""

from playwright.sync_api import expect

from viewport import api_response, button, fits, run


def transition(page, width, height):
    page.route("**/api/auth/me", lambda r: r.fulfill(status=503, body="Ocupado"))
    page.reload()
    page.get_by_role("heading", name="Servidor ocupado").wait_for()
    expect(page.locator("input[type=password]")).to_have_count(0)
    fits(page)
    page.route("**/api/auth/me", lambda r: r.fulfill(status=401, json={}))
    page.route("**/api/auth/refresh", lambda r: r.fulfill(status=404, json={}))
    button(page, "Tentar novamente").click()
    page.get_by_role("heading", name="Entrar no Virtual2").wait_for()
    box = button(page, "Entrar").bounding_box()
    assert box["y"] + box["height"] <= height

    page.unroute("**/api/auth/me")
    page.route("**/api/risk/summary", lambda r: r.fulfill(status=404, json={}))
    snapshot = api_response("/api/dashboard")
    del snapshot["latest_activity"]
    page.route("**/api/dashboard", lambda r: r.fulfill(json=snapshot))
    page.reload()
    expect(page.locator(".release")).to_contain_text("Atividade em foco")
    page.get_by_text("Plano semanal e metas", exact=True).click()
    page.get_by_text("Planejamento automático indisponível", exact=False).wait_for()
    button(page, "Abrir atividade").click()
    page.get_by_role("dialog").first.wait_for()
    expect(button(page, "Entender este trabalho")).to_have_count(0)
    button(page, "Fechar atividade").click()
    button(page.locator(".bottom-links"), "Atividades").click()
    page.locator("#activity-search").wait_for()
    expect(button(page, "Exportar .ics")).to_have_count(0)
    fits(page)

    page.evaluate("location.hash='configuracoes'")
    toggle = page.get_by_role("checkbox", name="Novas atividades")
    toggle.uncheck()
    button(page, "Salvar preferências").click()
    page.get_by_text("Falha ao confirmar os avisos.", exact=False).wait_for()
    expect(toggle).not_to_be_checked()
    fits(page)


if __name__ == "__main__":
    run([(320, 568), (390, 664)], transition)
