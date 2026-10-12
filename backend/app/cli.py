"""Safe local persistence commands for LIFEOS."""

import argparse
from pathlib import Path

from .database import DATABASE_PATH
from .persistence import backup_database, export_json, restore_database


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Create or restore LIFEOS local data files safely."
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    backup_parser = subparsers.add_parser("backup", help="Create an integrity-checked SQLite copy.")
    backup_parser.add_argument("destination", type=Path)

    export_parser = subparsers.add_parser("export", help="Export records as portable JSON.")
    export_parser.add_argument("destination", type=Path)

    restore_parser = subparsers.add_parser(
        "restore",
        help="Restore a validated SQLite copy to a new destination.",
    )
    restore_parser.add_argument("source", type=Path)
    restore_parser.add_argument(
        "destination",
        type=Path,
        nargs="?",
        default=DATABASE_PATH,
    )
    return parser


def main() -> int:
    args = build_parser().parse_args()
    if args.command == "backup":
        path = backup_database(args.destination)
        print(f"Backup created: {path}")
    elif args.command == "export":
        path = export_json(args.destination)
        print(f"JSON export created: {path}")
    else:
        path = restore_database(args.source, args.destination)
        print(f"Restore created: {path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
