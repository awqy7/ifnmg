"""Testes de interface com o build local e respostas simuladas."""

import os
import shutil
from datetime import datetime, timezone
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

URL = os.getenv("IFNMG_URL", "http://127.0.0.1:3000")
if urlsplit(URL).hostname not in {"localhost", "127.0.0.1", "::1"}:
    raise ValueError("Use um servidor de testes local")


def api_response(url: str):
    url = url.split("?")[0]
    if url.endswith("/api/risk/summary"):
        return dict(items=[])
    if url.endswith("/api/planner/week"):
        return dict(
            days=[],
            conflicts=[],
            backlog=[],
            summary=dict(scheduled=0, unscheduled_ids=[]),
        )
    if url.endswith("/api/notifications/push-public-key"):
        return dict(public_key=None)
    if url.endswith("/api/auth/me"):
        return {
            "id": "mobile-test",
            "name": "Estudante Teste",
            "email": "teste@virtual2.ifnmg.edu.br",
            "moodle_connected": True,
            "moodle_last_sync": datetime.now(timezone.utc).isoformat(),
            "ai_provider": "groq",
            "theme": "dark",
        }
    if "/api/briefing/today" in url:
        return {"content": "Tudo pronto para estudar hoje."}
    if url.endswith("/api/dashboard"):
        return {
            "latest_activity": dict(
                api_response("/api/activities")[0],
                opened_at="2026-12-27T16:00:00Z",
                topic="Ciclo da água",
                description="Compare as amostras da aula prática.",
                reading={"title": "Roteiro", "excerpt": "Revise as fases da água."},
            ),
            "briefing": {
                "content": "Priorize a atividade de teste e reserve um bloco de estudo focado.",
                "metrics": {"courses": 1, "pending": 1, "late": 0, "due_24h": 0},
                "top_priority": {
                    "id": "atividade-mobile",
                    "title": "Atividade de teste responsivo",
                    "course_name": "Disciplina de teste",
                    "status": "pending",
                    "due_date": "2030-12-31T23:59:00Z",
                },
                "study_plan": [
                    {
                        "id": "atividade-mobile",
                        "label": "Avançar em Atividade de teste responsivo",
                        "course_name": "Disciplina de teste",
                        "minutes": 40,
                    }
                ],
            },
            "pending_activities": [
                {
                    "id": "atividade-mobile",
                    "title": "Atividade de teste responsivo",
                    "type": "assignment",
                    "status": "pending",
                    "course_id": "curso-mobile",
                    "course_name": "Disciplina de teste",
                    "due_date": "2030-12-31T23:59:00Z",
                }
            ],
            "courses": [
                {
                    "id": "curso-mobile",
                    "name": "Disciplina de teste",
                    "teacher": "Prof. Teste",
                    "pending_activities": 1,
                }
            ],
        }
    if "/api/notifications/unread-count" in url:
        return {"count": 0}
    if "/api/notifications/settings" in url:
        return {
            "new_activity": True,
            "deadline_7d": True,
            "deadline_3d": True,
            "deadline_1d": True,
            "deadline_6h": True,
            "daily_briefing": True,
            "quiet_start": "22:00",
            "quiet_end": "07:00",
        }
    if "/api/notifications" in url:
        return []
    if "/api/activities/summary" in url:
        return {}
    if "/manual-completion" in url:
        return {
            "status": "manual_completed",
            "status_source": "manual",
            "manual_completed_at": "2026-09-01T12:00:00Z",
            "manual_completion_reason": "group_member_submitted",
            "is_group_activity": True,
        }
    if url.endswith("/api/activities"):
        return [
            {
                "id": "atividade-mobile",
                "title": "Atividade de teste responsivo",
                "type": "assignment",
                "status": "pending",
                "course_id": "curso-mobile",
                "course_name": "Disciplina de teste",
                "course_color": "#6366f1",
                "due_date": "2030-12-31T23:59:00Z",
            },
            {
                "id": "atividade-entregue",
                "title": "Atividade ja entregue",
                "type": "assignment",
                "status": "submitted",
                "course_id": "curso-mobile",
                "course_name": "Disciplina de teste",
                "course_color": "#6366f1",
                "due_date": "2030-11-30T23:59:00Z",
            },
            {
                "id": "atividade-atrasada",
                "title": "Atividade atrasada",
                "type": "assignment",
                "status": "late",
                "course_id": "curso-mobile",
                "course_name": "Disciplina de teste",
                "course_color": "#6366f1",
                "due_date": "2020-01-01T23:59:00Z",
            },
        ]
    if url.endswith("/api/activities/atividade-mobile/details"):
        return {
            "id": "atividade-mobile",
            "title": "Atividade de teste responsivo",
            "type": "assignment",
            "status": "pending",
            "status_text": "Pendente",
            "course_id": "curso-mobile",
            "course_name": "Disciplina de teste",
            "course_color": "#6366f1",
            "due_date": "2030-12-31T23:59:00Z",
            "description": "Leia as orientacoes e responda as questoes propostas.",
            "files": [],
        }
    if "/api/courses/curso-mobile/materials" in url:
        return [
            {
                "id": "material-mobile",
                "title": "Material de teste responsivo",
                "topic_name": "Tópico de teste",
                "has_text": False,
                "downloadable": False,
                "files": [],
            }
        ]
    if "/api/courses" in url:
        return [
            {
                "id": "curso-mobile",
                "name": "Disciplina de teste",
                "teacher": "Prof. Teste",
                "pending_activities": 1,
            }
        ]
    if "/api/chat/sessions/sessao-mobile/messages" in url:
        return []
    if "/api/chat/sessions" in url:
        return [
            {
                "id": "sessao-mobile",
                "title": "Conversa de teste",
                "created_at": "2026-10-28T12:00:00Z",
            }
        ]
    if "/api/moodle/sync/status" in url:
        return {"running": False}
    if "/api/moodle/sync" in url:
        return {"ok": True}
    if "/api/auth/websocket-ticket" in url:
        return {"ticket": "test-ticket", "expires_in": 60}
    return []


def fits(page):
    nodes = page.locator(
        "html,body,main,.bar,.journal,.activity-sheet,.entry,.cover,.theme-options"
    )
    overflowing = nodes.evaluate_all(
        "(els) => els.filter(e=>e.scrollWidth > e.clientWidth+1).map(e=>e.className || e.tagName)"
    )
    assert not overflowing, overflowing


def button(root, name):
    return root.get_by_role("button", name=name, exact=True)


def home(page, width, height):
    expect(page.locator(".headline")).to_have_text("Disciplina de teste")
    expect(page.locator(".study-assignment")).to_have_text("Atividade de teste responsivo")
    expect(page.locator(".study-brief")).to_contain_text("Ciclo da água")
    expect(page.locator(".study-reading")).to_contain_text("Revise as fases da água.")
    expect(page.locator(".week-days")).to_be_hidden()
    expect(page.get_by_text("Seu dia em 3 números")).to_have_count(0)
    button(page, "Abrir atividade").click()
    page.get_by_role("dialog").first.wait_for()
    page.keyboard.press("Escape")
    button(page, "Estudar agora").click()
    expect(page.get_by_role("combobox", name="Disciplina", exact=True)).to_have_value("curso-mobile")
    editor = page.get_by_label("Texto ou assunto")
    expect(editor).to_be_visible()
    assert "Compare as amostras" in editor.input_value()
    assert "Revise as fases" in editor.input_value()
    fits(page)
    page.go_back()
    button(page, "Perguntar ao tutor").click()
    message = page.get_by_label("Mensagem")
    expect(message).to_be_visible()
    assert "Ciclo da água" in message.input_value()
    assert "Atividade de teste responsivo" in message.input_value()
    page.go_back()
    page.reload()
    page.get_by_text("Agenda e prazos", exact=True).click()
    expect(page.locator(".upcoming .entry").first).to_contain_text("Atividade atrasada")
    days = page.locator(".week-days button")
    expect(days).to_have_count(7)
    expect(page.locator('.week-days [aria-current="date"]')).to_have_count(1)
    for day in days.all():
        box = day.bounding_box()
        assert box["width"] >= 44 and box["height"] >= 44, box
    days.first.click()
    expect(days.first).to_have_attribute("aria-pressed", "true")
    fits(page)
    button(page, "Fechar dia").click()
    expect(days.first).to_have_attribute("aria-pressed", "false")
    expect(days.first).to_be_focused()
    assert not page.get_by_text("Sua semana", exact=True).is_visible()
    page.get_by_text("Plano semanal e metas", exact=True).click()
    page.get_by_text("Sua semana", exact=True).wait_for()
    fits(page)
    page.evaluate("document.fonts.ready")
    loaded = page.evaluate(
        "[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family)"
    )
    assert "Inter" in loaded, loaded
    expect(page.get_by_role("timer")).to_be_visible()

    def failed_list(route):
        route.fulfill(status=503, json={"detail": "Lista indisponível"})

    page.route("**/api/activities?*", failed_list)
    page.reload()
    page.get_by_text("Agenda e prazos", exact=True).click()
    button(page, "Recarregar semana").wait_for()
    expect(page.locator(".week-days")).to_have_count(0)
    expect(page.locator(".week-progress")).to_have_count(0)
    fits(page)

    def empty(route):
        route.fulfill(json=[])

    page.route("**/api/activities?*", empty)
    button(page, "Recarregar semana").click()
    page.get_by_text("Nenhuma atividade em aberto.").wait_for()
    page.route("**/api/dashboard", lambda r: r.fulfill(json=dict(latest_activity=None, pending_activities=[])))
    page.reload()
    expect(page.locator(".headline")).to_have_text("Nenhuma atividade disponível.")
    assert not button(page, "Abrir atividade").count()
    fits(page)

    # A sincronização deve atualizar a matéria mesmo com a agenda vazia.
    snapshot = api_response("/api/dashboard")
    snapshot["latest_activity"].update(
        title="Leitura complementar", status="submitted", opened_at=None,
        first_seen="2026-12-28T14:00:00Z", description="", reading=None, topic="",
    )
    page.route("**/api/dashboard", lambda r: r.fulfill(json=snapshot))
    button(page, "Sincronizar com o Virtual2").click()
    expect(page.locator(".study-assignment")).to_have_text("Leitura complementar")
    expect(page.locator(".study-dates")).to_contain_text("Detectada")
    expect(page.locator(".study-dates")).to_contain_text("Entregue")
    expect(page.locator(".study-brief")).to_contain_text("Ainda não há enunciado")
    fits(page)


def navigation(page, width, height):
    mobile = width < 1024
    main = page.locator("main")
    menu = page.locator("aside.rail")

    def navigate(name):
        if mobile and name in ("Atividades", "Hoje", "Chat", "Estudos"):
            button(page.locator(".bottom-links"), name).click()
        else:
            if mobile:
                button(page, "Abrir menu").click()
                menu.wait_for()
                assert menu.bounding_box()["x"] >= 0
            button(menu, name).click()
        main.get_by_role("heading", level=1).first.wait_for()
        fits(page)

    page.locator(".headline").wait_for()
    assert button(page, "Abrir menu").is_visible() == mobile
    assert main.bounding_box()["width"] >= width - (1 if mobile else 320)
    assert button(page, "Sincronizar com o Virtual2").is_visible()
    if not mobile:
        button(menu, "Recolher menu").click()
        button(menu, "Expandir menu").wait_for()
        expect(menu).to_have_css("width", "80px")
        button(menu, "Expandir menu").click()
        button(menu, "Recolher menu").wait_for()
        expect(menu).to_have_css("width", "240px")

    page.keyboard.press("Control+k")
    search = page.locator("#activity-search")
    expect(search).to_be_focused()
    entries = main.locator(".entry")
    expect(entries).to_have_count(3)
    assert [
        x.inner_text()
        for x in main.locator(".entry > span:nth-child(2) > strong").all()
    ] == [
        "Atividade atrasada",
        "Atividade de teste responsivo",
        "Atividade ja entregue",
    ]
    search.fill("responsivo")
    expect(entries).to_have_count(1)
    button(main, "Limpar filtros").click()
    main.get_by_label("Situação").select_option("late")
    expect(entries).to_have_count(1)
    expect(entries).to_contain_text("Atividade atrasada")
    main.get_by_label("Situação").select_option("all")
    pending = entries.filter(has_text="Atividade de teste responsivo")
    pending.click()
    dialog = page.get_by_role("dialog").first
    dialog.wait_for()
    box = dialog.bounding_box()
    assert (
        0 <= box["x"] <= width - box["width"] + 1
        and 0 <= box["y"] <= height - box["height"] + 1
    )
    fits(page)
    for _ in range(14):
        page.keyboard.press("Tab")
        assert dialog.evaluate("e=>e.contains(document.activeElement)")
    page.keyboard.press("Escape")
    dialog.wait_for(state="hidden")
    pending.click()
    button(page, "Marcar como concluída").click()
    group = page.get_by_role("dialog", name="Informar entrega pelo grupo")
    group.wait_for()
    page.keyboard.press("Escape")
    group.wait_for(state="hidden")
    button(page, "Marcar como concluída").click()
    button(group, "Confirmar").click()
    button(page, "Reabrir atividade").wait_for()
    button(page, "Fechar atividade").click()
    navigate("Disciplinas")
    course = page.locator(".course-toggle").first
    page.get_by_text("Material de teste responsivo").wait_for()
    course.press("Enter")
    expect(course).to_have_attribute("aria-expanded", "false")
    course.press("Space")
    expect(course).to_have_attribute("aria-expanded", "true")
    fits(page)
    navigate("Chat")
    main.get_by_label("Mensagem").wait_for()
    navigate("Estudos")
    main.get_by_text("Preparar material").wait_for()
    navigate("Ajustes")
    toggle = main.get_by_role("checkbox", name="Novas atividades")
    before = toggle.is_checked()
    toggle.press("Space")
    assert toggle.is_checked() != before
    main.get_by_text("Claro", exact=True).click()
    expect(page.locator("html")).to_have_attribute("data-theme", "light")
    fits(page)
    navigate("Hoje")
    page.get_by_role("button", name="Avisos 0 não lidos").click()
    page.get_by_text("Nenhum aviso por enquanto.").wait_for()
    fits(page)
    page.keyboard.press("Escape")
    assert not page.locator("#notifications-panel").count()
    navigate("Atividades")
    expect(entries).to_have_count(3)


def run(viewports, test):
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=shutil.which("chromium"), headless=True
        )
        for width, height in viewports:
            print(test.__name__, width, height, flush=True)
            page = browser.new_page(
                viewport=dict(width=width, height=height),
                reduced_motion="reduce",
                service_workers="block",
            )
            page.set_default_timeout(6000)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.route(
                "**/api/**", lambda r: r.fulfill(json=api_response(r.request.url))
            )
            page.route_web_socket("**/ws**", lambda ws: None)
            page.goto(URL, wait_until="domcontentloaded")
            test(page, width, height)
            assert not errors, errors
            page.close()
        browser.close()
        print("OK", test.__name__, len(viewports))
