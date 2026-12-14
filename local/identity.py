"""Generate a device-specific trust anchor and server identity, without OS changes."""

import datetime as dt
import os
from pathlib import Path
import re
import secrets
import tempfile

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import ExtendedKeyUsageOID, NameOID

TLS_NAME = "study.local"
STATE = Path(__file__).resolve().parent / "state"


def read_token(state: Path) -> str:
    token = (state / "token.txt").read_text(encoding="ascii").strip()
    if not re.fullmatch(r"[0-9a-f]{48}", token):
        raise ValueError("Неверный формат token.txt")
    return token


def issue(key, name, signer, issuer, is_ca):
    now = dt.datetime.now(dt.timezone.utc)
    public = key.public_key()
    cert = (
        x509.CertificateBuilder()
        .subject_name(x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, name)]))
        .issuer_name(issuer)
        .public_key(public)
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - dt.timedelta(days=1))
        .not_valid_after(now + dt.timedelta(days=3650 if is_ca else 1825))
        .add_extension(x509.BasicConstraints(ca=is_ca, path_length=0 if is_ca else None), True)
        .add_extension(x509.KeyUsage(
            digital_signature=not is_ca, content_commitment=False,
            key_encipherment=False, data_encipherment=False, key_agreement=False,
            key_cert_sign=is_ca, crl_sign=is_ca, encipher_only=False, decipher_only=False,
        ), True)
        .add_extension(x509.SubjectKeyIdentifier.from_public_key(public), False)
        .add_extension(x509.AuthorityKeyIdentifier.from_issuer_public_key(signer.public_key()), False)
    )
    if not is_ca:
        cert = cert.add_extension(x509.SubjectAlternativeName([x509.DNSName(name)]), False)
        cert = cert.add_extension(x509.ExtendedKeyUsage([ExtendedKeyUsageOID.SERVER_AUTH]), False)
    return cert.sign(signer, hashes.SHA256())


def initialize(state: Path) -> None:
    if state.exists():
        raise FileExistsError("Папка уже существует. Ключи не изменены.")
    ca_key = ec.generate_private_key(ec.SECP256R1())
    issuer = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "Study Camera CA")])
    ca = issue(ca_key, "Study Camera CA", ca_key, issuer, True)
    key = ec.generate_private_key(ec.SECP256R1())
    cert = issue(key, TLS_NAME, ca_key, ca.subject, False)
    # Do not persist the CA private key or install this CA system-wide.
    pem = serialization.Encoding.PEM
    files = {
        "ca.pem": ca.public_bytes(pem),
        "server.pem": cert.public_bytes(pem),
        "server.key": key.private_bytes(pem, serialization.PrivateFormat.PKCS8,
                                        serialization.NoEncryption()),
        "token.txt": secrets.token_hex(24).encode("ascii"),
    }
    state.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=state.parent) as temp:
        private = Path(temp) / "state"
        private.mkdir(mode=0o700)
        for name, data in files.items():
            file = private / name
            file.write_bytes(data)
            if os.name != "nt":
                file.chmod(0o600)
        private.rename(state)
