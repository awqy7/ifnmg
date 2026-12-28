"""Com o servidor local ativo, execute python tests/mobile_viewport_smoke.py."""

from viewport import navigation, run

if __name__ == "__main__":
    run([(320, 568), (375, 667), (430, 932), (844, 390)], navigation)
