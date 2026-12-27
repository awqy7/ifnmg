#!/usr/bin/env python3
"""Gera o par de chaves VAPID para Web Push do IFNMG Assistente.

O comando antigo documentado em .env.example (`python -m py_vapid --gen`)
NÃO existe — o py_vapid não tem CLI (`No module named py_vapid.__main__`).
Use este script.

Formato (validado contra pywebpush/py_vapid instalados):
  VAPID_PUBLIC_KEY  = ponto P-256 não comprimido (65 bytes) em base64url (87 chars)
                      → é o `applicationServerKey` que o navegador/Push API consome.
  VAPID_PRIVATE_KEY = escalar privado RAW (32 bytes) em base64url (43 chars)
                      → o pywebpush lê via `Vapid.from_string()` (caminho do backend).

Uso:
    cd backend && python3 scripts/gen_vapid.py

Saída: cole as duas linhas em backend/.env.local (e no painel da Upuai).
A chave privada é sensível: não versione, não compartilhe, não commite.
"""
import base64
import sys

from cryptography.hazmat.primitives import serialization
from py_vapid import Vapid


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _public_b64url(vapid: Vapid) -> str:
    return _b64url(
        vapid.public_key.public_bytes(
            serialization.Encoding.X962,
            serialization.PublicFormat.UncompressedPoint,
        )
    )


def main() -> int:
    vapid = Vapid()
    vapid.generate_keys()
    public = _public_b64url(vapid)
    private = _b64url(vapid.private_key.private_numbers().private_value.to_bytes(32, "big"))

    # Sanidade: o pywebpush fará Vapid.from_string(private); confira o round-trip
    # e a coerência público/privado antes de imprimir (falha cedo, sem vazar chave).
    try:
        roundtrip = Vapid.from_string(private)
    except Exception as exc:  # pragma: no cover - defesa
        print(f"ERRO: chave privada não reconstruída: {exc!r}", file=sys.stderr)
        return 1
    if _public_b64url(roundtrip) != public:
        print("ERRO: round-trip da chave privada não confere.", file=sys.stderr)
        return 1

    print("# Par VAPID gerado. Cole no backend/.env.local (e no painel da Upuai):")
    print(f"VAPID_PUBLIC_KEY={public}")
    print(f"VAPID_PRIVATE_KEY={private}")
    print("VAPID_CLAIMS_EMAIL=admin@ifnmg-assistente.app  # <- ajuste para um e-mail de contato seu")
    print("# A chave privada é sensível: não versione, não compartilhe, não commite.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())