"""Textos longos e recuperação da consulta de materiais com a API simulada."""

from datetime import datetime, timedelta

from viewport import api_response, fits, run


def long_titles(page, width, height):
    def respond(route):
        obj = api_response(route.request.url)
        for act in obj:
            act.update(
                title="Atividade de recuperação de fundamentos de engenharia e planejamento de sistemas "
                + "V" * 88,
                course_name="Fundamentos de engenharia de sistemas e processos de software",
                due_date=(datetime.now().astimezone() + timedelta(hours=4)).isoformat(),
            )
        route.fulfill(json=obj)

    page.route("**/api/activities?*", respond)
    page.add_init_script('localStorage.setItem("ifnmg:welcome:mobile-test","1")')
    page.reload()
    page.locator(".headline", has_text="Atividade de recuperação").wait_for()
    fits(page)
    page.keyboard.press("Control+k")
    page.locator(".entry").first.wait_for()
    fits(page)
    page.route(
        "**/api/courses/*/materials",
        lambda r: r.fulfill(status=503, json={"detail": "Falha temporária"}),
    )
    page.evaluate("location.hash='cursos'")
    page.get_by_text("Não foi possível carregar os materiais.", exact=False).wait_for()
    page.route(
        "**/api/courses/*/materials",
        lambda r: r.fulfill(json=api_response(r.request.url)),
    )
    page.get_by_role("button", name="Tentar novamente").click()
    page.get_by_text("Material de teste responsivo").wait_for()
    fits(page)


if __name__ == "__main__":
    run([(320, 568), (768, 1024), (1280, 800)], long_titles)
