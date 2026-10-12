from collections.abc import Generator
from pathlib import Path

from sqlmodel import Session, SQLModel, create_engine, text


PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATABASE_PATH = PROJECT_ROOT / "data" / "lifeos.db"
DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
CURRENT_SCHEMA_VERSION = 17

engine = create_engine(
    f"sqlite:///{DATABASE_PATH}",
    connect_args={"check_same_thread": False},
)


def init_db() -> None:
    SQLModel.metadata.create_all(engine)
    with engine.begin() as connection:
        connection.execute(
            text(
                """
                CREATE TABLE IF NOT EXISTS schema_version (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    version INTEGER NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
        )
        existing_version = connection.execute(
            text("SELECT version FROM schema_version WHERE id = 1")
        ).scalar_one_or_none()
        if existing_version is None:
            connection.execute(
                text(
                    """
                    INSERT INTO schema_version (id, version, updated_at)
                    VALUES (1, :version, CURRENT_TIMESTAMP)
                    """
                ),
                {"version": CURRENT_SCHEMA_VERSION},
            )
        elif existing_version in (1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16):
            # Version 2 adds shared tables; version 3 adds archiving; version 4
            # adds deterministic recurring-task metadata.
            columns = connection.execute(text("PRAGMA table_info(task)")).fetchall()
            if not any(column[1] == "archived" for column in columns):
                connection.execute(
                    text("ALTER TABLE task ADD COLUMN archived BOOLEAN NOT NULL DEFAULT 0")
                )
            if not any(column[1] == "recurrence_rule" for column in columns):
                connection.execute(text("ALTER TABLE task ADD COLUMN recurrence_rule VARCHAR"))
            if not any(column[1] == "recurrence_parent_id" for column in columns):
                connection.execute(text("ALTER TABLE task ADD COLUMN recurrence_parent_id INTEGER"))
            for table_name, column_name, column_type in (
                ("academicnote", "subject", "VARCHAR(120)"),
                ("academicnote", "topic", "VARCHAR(200)"),
                ("academicattachment", "subject", "VARCHAR(120)"),
                ("academicattachment", "topic", "VARCHAR(200)"),
            ):
                table_columns = connection.execute(
                    text(f"PRAGMA table_info({table_name})")
                ).fetchall()
                if not any(column[1] == column_name for column in table_columns):
                    connection.execute(
                        text(
                            f"ALTER TABLE {table_name} "
                            f"ADD COLUMN {column_name} {column_type}"
                        )
                    )
            connection.execute(
                text(
                    """
                    CREATE TABLE IF NOT EXISTS exampreparation (
                        id INTEGER PRIMARY KEY,
                        exam_name VARCHAR(200) NOT NULL,
                        subject VARCHAR(160) NOT NULL,
                        status VARCHAR(30) NOT NULL DEFAULT 'planned',
                        target_date DATETIME,
                        next_action VARCHAR(500),
                        syllabus_notes VARCHAR(5000),
                        created_at DATETIME NOT NULL,
                        updated_at DATETIME NOT NULL
                    )
                    """
                )
            )
            connection.execute(
                text(
                    """
                    CREATE TABLE IF NOT EXISTS researchrecord (
                        id INTEGER PRIMARY KEY,
                        title VARCHAR(200) NOT NULL,
                        area VARCHAR(160) NOT NULL,
                        status VARCHAR(30) NOT NULL DEFAULT 'idea',
                        target_date DATETIME,
                        next_action VARCHAR(500),
                        source_url VARCHAR(1000),
                        notes VARCHAR(5000),
                        created_at DATETIME NOT NULL,
                        updated_at DATETIME NOT NULL
                    )
                    """
                )
            )
            connection.execute(
                text(
                    """
                    CREATE TABLE IF NOT EXISTS opportunity (
                        id INTEGER PRIMARY KEY,
                        title VARCHAR(200) NOT NULL,
                        organization VARCHAR(200) NOT NULL,
                        opportunity_type VARCHAR(80) NOT NULL DEFAULT 'internship',
                        source_url VARCHAR(1000),
                        deadline_at DATETIME,
                        status VARCHAR(30) NOT NULL DEFAULT 'saved',
                        fit_notes VARCHAR(3000),
                        follow_up_at DATETIME,
                        created_at DATETIME NOT NULL,
                        updated_at DATETIME NOT NULL
                    )
                    """
                )
            )
            connection.execute(
                text(
                    """
                    CREATE TABLE IF NOT EXISTS agentrun (
                        id INTEGER PRIMARY KEY,
                        skill_id INTEGER NOT NULL,
                        input_text VARCHAR(50000) NOT NULL,
                        prompt_package VARCHAR(150000) NOT NULL,
                        status VARCHAR(30) NOT NULL DEFAULT 'review_required',
                        created_at DATETIME NOT NULL
                    )
                    """
                )
            )
            connection.execute(
                text(
                    """
                    CREATE TABLE IF NOT EXISTS agentskill (
                        id INTEGER PRIMARY KEY,
                        name VARCHAR(120) NOT NULL,
                        description VARCHAR(500) NOT NULL,
                        instructions VARCHAR(100000) NOT NULL,
                        version VARCHAR(30) NOT NULL DEFAULT '1.0',
                        scope VARCHAR(50) NOT NULL DEFAULT 'manual',
                        active BOOLEAN NOT NULL DEFAULT 0,
                        requires_review BOOLEAN NOT NULL DEFAULT 1,
                        created_at DATETIME NOT NULL,
                        updated_at DATETIME NOT NULL
                    )
                    """
                )
            )
            connection.execute(
                text(
                    """
                    CREATE TABLE IF NOT EXISTS academic_attachment (
                        id INTEGER PRIMARY KEY,
                        filename VARCHAR(255) NOT NULL,
                        media_type VARCHAR(150) NOT NULL,
                        size_bytes INTEGER NOT NULL,
                        data BLOB NOT NULL,
                        note_id INTEGER,
                        semester VARCHAR(100),
                        course_id INTEGER,
                        created_at DATETIME NOT NULL
                    )
                    """
                )
            )
            connection.execute(
                text(
                    """
                    CREATE TABLE IF NOT EXISTS reminder (
                        id INTEGER PRIMARY KEY,
                        title VARCHAR NOT NULL,
                        remind_at DATETIME NOT NULL,
                        status VARCHAR NOT NULL DEFAULT 'pending',
                        delivery VARCHAR NOT NULL DEFAULT 'in_app',
                        task_id INTEGER,
                        deadline_id INTEGER,
                        created_at DATETIME NOT NULL
                    )
                    """
                )
            )
            connection.execute(
                text(
                    """
                    CREATE TABLE IF NOT EXISTS academic_course (
                        id INTEGER PRIMARY KEY,
                        name VARCHAR NOT NULL,
                        code VARCHAR,
                        semester VARCHAR,
                        status VARCHAR NOT NULL DEFAULT 'active',
                        created_at DATETIME NOT NULL
                    )
                    """
                )
            )
            connection.execute(
                text(
                    """
                    CREATE TABLE IF NOT EXISTS study_item (
                        id INTEGER PRIMARY KEY,
                        title VARCHAR NOT NULL,
                        item_type VARCHAR NOT NULL DEFAULT 'topic',
                        status VARCHAR NOT NULL DEFAULT 'planned',
                        course_id INTEGER,
                        task_id INTEGER,
                        created_at DATETIME NOT NULL
                    )
                    """
                )
            )
            connection.execute(
                text(
                    """
                    CREATE TABLE IF NOT EXISTS academic_assessment (
                        id INTEGER PRIMARY KEY,
                        title VARCHAR NOT NULL,
                        assessment_type VARCHAR NOT NULL,
                        due_at DATETIME NOT NULL,
                        status VARCHAR NOT NULL DEFAULT 'planned',
                        course_id INTEGER,
                        description VARCHAR,
                        task_id INTEGER,
                        deadline_id INTEGER,
                        created_at DATETIME NOT NULL
                    )
                    """
                )
            )
            connection.execute(
                text(
                    """
                    CREATE TABLE IF NOT EXISTS extracurricularrecord (
                        id INTEGER PRIMARY KEY,
                        title VARCHAR(200) NOT NULL,
                        organization VARCHAR(200) NOT NULL,
                        category VARCHAR(100) NOT NULL DEFAULT 'club',
                        role VARCHAR(160),
                        status VARCHAR(30) NOT NULL DEFAULT 'planned',
                        start_date DATETIME,
                        end_date DATETIME,
                        notes VARCHAR(5000),
                        source_url VARCHAR(1000),
                        created_at DATETIME NOT NULL,
                        updated_at DATETIME NOT NULL
                    )
                    """
                )
            )
            connection.execute(
                text(
                    """
                    CREATE TABLE IF NOT EXISTS writingvoicesample (
                        id INTEGER PRIMARY KEY,
                        title VARCHAR(200) NOT NULL,
                        content VARCHAR(20000) NOT NULL,
                        created_at DATETIME NOT NULL
                    )
                    """
                )
            )
            connection.execute(
                text(
                    """
                    CREATE TABLE IF NOT EXISTS linkedindraft (
                        id INTEGER PRIMARY KEY,
                        title VARCHAR(200) NOT NULL,
                        body VARCHAR(10000) NOT NULL,
                        event_context VARCHAR(5000),
                        media_references VARCHAR(2000),
                        status VARCHAR(30) NOT NULL DEFAULT 'draft',
                        created_at DATETIME NOT NULL,
                        updated_at DATETIME NOT NULL
                    )
                    """
                )
            )
            connection.execute(
                text(
                    """
                    UPDATE schema_version
                    SET version = :version, updated_at = CURRENT_TIMESTAMP
                    WHERE id = 1
                    """
                ),
                {"version": CURRENT_SCHEMA_VERSION},
            )
        elif existing_version != CURRENT_SCHEMA_VERSION:
            raise RuntimeError(
                f"Unsupported database schema version {existing_version}; "
                f"expected {CURRENT_SCHEMA_VERSION}"
            )


def get_session() -> Generator[Session, None, None]:
    with Session(engine) as session:
        yield session
