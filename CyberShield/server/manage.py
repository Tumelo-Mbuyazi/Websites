"""Local operator commands. No credentials are shipped in the source."""

import argparse
import getpass
import re

import pyotp
from argon2 import PasswordHasher
from sqlalchemy import insert

from .store import accounts, connect, log, seed


def create_user(db, name, password, role):
    if (
        not re.fullmatch(r"[a-z][a-z0-9_.-]{2,31}", name)
        or len(password) < 12
        or len(password) > 128
    ):
        raise ValueError(
            "Use a lowercase username (3–32 characters) and a password of 12–128 characters"
        )
    secret = pyotp.random_base32()
    with db.begin() as c:
        c.execute(
            insert(accounts).values(
                name=name, digest=PasswordHasher().hash(password), role=role, otp=secret
            )
        )
        log(c, "Local operator", "Account created", name, role)
    return secret


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(required=True, dest="action")
    add = sub.add_parser("user")
    add.add_argument("name")
    add.add_argument("role", choices=["admin", "analyst", "viewer"])
    sub.add_parser("seed")
    args = parser.parse_args()
    db = connect()
    if args.action == "seed":
        seed(db)
        print("Loaded fictional campus records.")
    else:
        password = getpass.getpass("New password: ")
        if password != getpass.getpass("Confirm password: "):
            raise SystemExit("Passwords differ")
        secret = create_user(db, args.name, password, args.role)
        print(
            "Add this time-based key to your authenticator in private. Do not share it."
        )
        print(secret)
