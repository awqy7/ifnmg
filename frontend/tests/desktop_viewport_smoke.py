"""Com o servidor local ativo, execute python tests/desktop_viewport_smoke.py."""

from viewport import navigation, run

if __name__ == "__main__":
    run([(1024, 768), (1280, 800), (1440, 900)], navigation)
