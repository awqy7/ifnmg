"""Ensaio descartável com Next, Chromium, FastAPI e SQLite. Execute como script."""

import argparse
import json
import os
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from contextlib import contextmanager
from datetime import timedelta
from pathlib import Path
from unittest.mock import patch

import httpx
from cryptography.fernet import Fernet
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
HOST = "127.0.0.1"


def port():
    with socket.socket() as sock:
        sock.bind((HOST, 0))
        return sock.getsockname()[1]


@contextmanager
def server(command, directory, env, check):
    process = subprocess.Popen(
        command,
        cwd=directory,
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        with httpx.Client(trust_env=False, timeout=1) as client:
            for _ in range(150):
                if process.poll() is not None:
                    raise RuntimeError(
                        f"Servidor {directory.name} encerrou durante o início."
                    )
                try:
                    if client.get(check).status_code == 200:
                        break
                except httpx.TransportError:
                    pass
                time.sleep(0.2)
            else:
                raise TimeoutError(f"Falha ao iniciar {directory.name}")
        yield
    finally:
        process.terminate()
        try:
            process.wait(8)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


def demo_session(directory):
    # Importe o mesmo código em uma cópia sem .env e sem dados do usuário.
    from app.database import SessionLocal, engine
    from app.models import Activity, Course, Material, Notification, User
    from app.routers.auth import create_access_token
    from app.services.datetime_utils import utc_now_naive

    if engine.url.get_backend_name() != "sqlite" or engine.url.database != str(
        directory / "test.sqlite"
    ):
        raise RuntimeError("Esperado apenas o SQLite temporário")
    with SessionLocal.begin() as db:
        db.add(
            User(
                id="aluna",
                name="Marina Silva",
                email="aluna@example.invalid",
                hashed_password="fixture",
                theme="light",
                session_version=0,
            )
        )
        db.flush()
        db.add(
            Course(id="quimica", user_id="aluna", name="Química ambiental", moodle_id=1)
        )
        db.flush()
        db.add(Material(
            user_id="aluna", course_id="quimica", moodle_id="mod_47", topic_name="Química da água",
            title="Leitura de apoio", content_text="Estude a escala de pH das amostras.", is_active=True,
        ))
        for index, title in enumerate(
            ["Análise da água", "Relatório de campo", "Prática de laboratório"]
        ):
            db.add(
                Activity(
                    id=f"atividade-{index}",
                    user_id="aluna",
                    course_id="quimica",
                    moodle_id=str(index + 1),
                    title=title,
                    activity_type="assign",
                    description="Compare os resultados das amostras.",
                    raw_data={
                        "opened_at": f"2025-11-{[10, 21, 9][index]:02d}T12:00:00Z",
                        "topic_name": "Química da água",
                    },
                    status="pending",
                    due_date=utc_now_naive() + timedelta(hours=[3, 48, 216][index]),
                )
            )
        db.add(
            Notification(
                user_id="aluna",
                title="Prazo de laboratório",
                message="Confira a agenda.",
            )
        )
    engine.dispose()
    return create_access_token("aluna")


def exercise(url, token, captures):
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=shutil.which("chromium"), headless=True
        )
        context = browser.new_context(
            viewport={"width": 390, "height": 844}, timezone_id="America/Sao_Paulo"
        )
        page = context.new_page()

        def capture(name):
            if captures:
                page.evaluate("document.fonts.ready")
                page.screenshot(path=captures / f"{name}.png", animations="disabled")

        page.set_default_timeout(9000)
        connections = []
        failed = []
        errors = []

        def record(socket):
            def message(data):
                if json.loads(data).get("type") == "connected":
                    connections.append(True)

            socket.on("framereceived", message)

        def response(r):
            if r.status >= 400 and "/api/" in r.url:
                failed.append((r.status, r.url.split("?")[0].split("/api/")[-1]))

        page.on("websocket", record)
        page.on("pageerror", lambda exc: errors.append(type(exc).__name__))
        page.goto(url)
        page.get_by_role("heading", name="Entrar no Virtual2").wait_for()
        assert context.request.get(url + "/api/auth/me").status == 401
        print("OK • sessão anônima recusada", flush=True)
        context.add_cookies(
            [
                dict(
                    name="ifnmg_token",
                    value=token,
                    url=url,
                    httpOnly=True,
                    sameSite="Lax",
                )
            ]
        )
        page.on("response", response)
        page.reload()
        expect(page.locator(".headline")).to_have_text("Química ambiental")
        expect(page.locator(".study-assignment")).to_have_text("Relatório de campo")
        expect(page.locator(".study-brief")).to_contain_text("Estude a escala de pH das amostras.")
        expect(page.locator(".week-days")).to_be_hidden()
        page.wait_for_function("navigator.serviceWorker.controller !== null")
        print("OK • sessão local, agenda e service worker", flush=True)
        if captures:
            capture("materia-celular")
            page.set_viewport_size({"width": 1440, "height": 960})
            capture("materia-desktop")
            page.set_viewport_size({"width": 390, "height": 844})
        page.get_by_role("button", name="Estudar agora").click()
        expect(page.get_by_role("combobox", name="Disciplina", exact=True)).to_have_value("quimica")
        assert "Relatório de campo" in page.get_by_label("Texto ou assunto").input_value()
        page.go_back()
        page.get_by_text("Agenda e prazos", exact=True).click()
        expect(page.locator(".upcoming .entry").first).to_contain_text("Análise da água")
        print("OK • matéria e material da última abertura, editor e agenda por urgência", flush=True)
        page.keyboard.press("Control+k")
        search = page.locator("#activity-search")
        expect(search).to_be_focused()
        search.fill("analise")
        row = page.locator(".entry")
        expect(row).to_have_count(1)
        expect(row).to_contain_text("Análise da água")
        row.click()
        page.get_by_text("Compare os resultados das amostras.").wait_for()
        page.get_by_label("Minhas notas").fill("Levar o caderno")
        page.get_by_label("Novo item").fill("Verificar unidades")
        page.get_by_role("button", name="Adicionar", exact=True).click()
        page.get_by_role("button", name="Marcar como concluída").click()
        page.get_by_role("button", name="Confirmar", exact=True).click()
        page.get_by_role("button", name="Reabrir atividade").wait_for()
        page.get_by_role("button", name="Fechar atividade").click()
        page.reload()
        saved = page.locator(".entry").filter(has_text="Análise da água")
        expect(saved).to_contain_text("Concluída manualmente")
        saved.click()
        expect(page.get_by_label("Minhas notas")).to_have_value("Levar o caderno")
        page.get_by_text("Verificar unidades", exact=True).wait_for()
        capture("atividade-concluida")
        page.keyboard.press("Escape")
        with page.expect_download() as export:
            page.get_by_role("button", name="Exportar .ics").click()
        calendar = export.value.path().read_text()
        assert "BEGIN:VCALENDAR" in calendar and "BEGIN:VEVENT" in calendar
        print(
            "OK • busca, notas, checklist, conclusão persistida e calendário",
            flush=True,
        )
        page.get_by_role("button", name="Avisos 1 não lido", exact=True).click()
        page.get_by_role("button", name="Marcar todos como lidos").click()
        page.get_by_text("Todos os avisos marcados como lidos.").wait_for()
        page.keyboard.press("Escape")
        page.get_by_role("button", name="Abrir menu").click()
        page.get_by_role("button", name="Ajustes", exact=True).click()
        page.get_by_text("Escuro", exact=True).click()
        page.get_by_text("Tema sincronizado.", exact=True).wait_for()
        activity = page.get_by_role("checkbox", name="Novas atividades")
        start = page.get_by_label("Início", exact=True)
        end = page.get_by_label("Fim", exact=True)

        def save_and_reload():
            page.get_by_role("button", name="Salvar preferências").click()
            page.get_by_text("Preferências salvas.", exact=True).wait_for()
            page.reload()
            expect(activity).not_to_be_checked()

        activity.uncheck()
        start.fill("21:30")
        end.fill("08:15")
        save_and_reload()
        expect(start).to_have_value("21:30")
        expect(end).to_have_value("08:15")
        page.get_by_role("button", name="Restaurar início (22:00)").click()
        end.fill("")
        save_and_reload()
        expect(start).to_have_value("22:00")
        expect(end).to_have_value("07:00")
        print(
            "OK • preferências persistentes e restauração dos horários de silêncio",
            flush=True,
        )
        expect(page.locator("html")).to_have_attribute("data-theme", "dark")
        expect(page.get_by_role("button", name="Avisos 0 não lidos")).to_be_visible()
        assert connections, "O WebSocket não confirmou a conexão"
        assert not errors and not failed, (errors, failed)
        print("OK • WebSocket autenticado, avisos lidos e tema salvo", flush=True)
        expect(page.get_by_role("radio", name="Escuro")).to_be_checked()
        page.get_by_role("checkbox", name="Novas atividades").wait_for()
        page.get_by_text("Verificando disponibilidade…", exact=False).wait_for(
            state="hidden"
        )
        capture("ajustes-escuro")
        page.get_by_role("button", name="Abrir menu").click()
        page.get_by_role("button", name="Sair", exact=True).click()
        page.get_by_role("heading", name="Entrar no Virtual2").wait_for()
        assert context.request.get(url + "/api/auth/me").status == 401
        assert not any(c["name"] == "ifnmg_token" for c in context.cookies())
        print("OK • saída e encerramento da sessão de demonstração", flush=True)
        browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--capturas", type=Path, help="Pasta nova para as imagens com dados fictícios"
    )
    captures = parser.parse_args().capturas
    if captures:
        captures.mkdir(mode=0o700, parents=True, exist_ok=False)
    web = ROOT / "frontend"
    if not (web / "node_modules/next/dist/bin/next").is_file():
        raise SystemExit("Execute npm ci na pasta frontend.")
    with tempfile.TemporaryDirectory(prefix="ifnmg-web-") as tmp:
        root = Path(tmp)
        api, site = root / "api", root / "site"
        for name in ("app", "migrations"):
            shutil.copytree(
                ROOT / "backend" / name,
                api / name,
                ignore=shutil.ignore_patterns("__pycache__", ".env*"),
            )
        shutil.copy(ROOT / "backend/alembic.ini", api)
        for name in ("public", "src"):
            shutil.copytree(web / name, site / name)
        for name in (
            "next.config.js",
            "package.json",
            "package-lock.json",
            "tsconfig.json",
            "tailwind.config.js",
            "postcss.config.js",
        ):
            shutil.copy(web / name, site)
        (site / "node_modules").symlink_to(
            web / "node_modules", target_is_directory=True
        )
        web_port, api_port = port(), port()
        while api_port == web_port:
            api_port = port()
        url, base = f"http://{HOST}:{web_port}", f"http://{HOST}:{api_port}"
        clean = dict(PATH=os.environ["PATH"], HOME=tmp, LANG="C.UTF-8")
        web_env = dict(clean, NEXT_TELEMETRY_DISABLED="1", NEXT_PUBLIC_API_URL=base)
        api_env = dict(
            clean,
            APP_ENV="test",
            SECRET_KEY=secrets.token_urlsafe(48),
            ENCRYPTION_KEY=Fernet.generate_key().decode(),
            ALLOWED_ORIGINS=url,
            DATABASE_URL="sqlite:///" + str(api / "test.sqlite"),
            LITELLM_LOCAL_MODEL_COST_MAP="True",
        )
        next_cmd = ["node", "node_modules/next/dist/bin/next"]
        subprocess.run(
            [*next_cmd, "build", "--webpack"],
            cwd=site,
            env=web_env,
            timeout=180,
            check=True,
        )
        with (
            server(
                [
                    sys.executable,
                    "-m",
                    "uvicorn",
                    "app.main:app",
                    "--host",
                    HOST,
                    "--port",
                    str(api_port),
                    "--no-access-log",
                ],
                api,
                api_env,
                base + "/api/health",
            ),
            server(
                [*next_cmd, "start", "-H", HOST, "-p", str(web_port)],
                site,
                web_env,
                url,
            ),
        ):
            with (
                patch.dict(os.environ, api_env, clear=True),
                patch.object(sys, "path", [str(api), *sys.path]),
            ):
                token = demo_session(api)
            with patch.dict(os.environ, clean, clear=True):
                exercise(url, token, captures)


if __name__ == "__main__":
    main()
