"""Com o servidor local ativo, execute python tests/home_smoke.py."""

from viewport import home, run

if __name__ == "__main__":
    run([(360, 800), (1280, 800)], home)
