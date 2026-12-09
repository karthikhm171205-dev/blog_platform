from sqlalchemy import inspect, text


def ensure_schema_columns(db):
    """Add any newly introduced columns to existing tables safely."""
    inspector = inspect(db.engine)
    dialect = db.engine.dialect.name
    datetime_type = "DATETIME" if dialect == "mysql" else "TIMESTAMP"
    bool_type = "TINYINT(1)" if dialect == "mysql" else "BOOLEAN"
    bool_default = "TRUE" if dialect == "postgresql" else "1"

    migrations = {
        "users": {
            "bio": "TEXT",
            "avatar_color": "VARCHAR(20) NOT NULL DEFAULT '#2563eb'",
            "created_at": f"{datetime_type} NOT NULL DEFAULT CURRENT_TIMESTAMP",
        },
        "posts": {
            "excerpt": "VARCHAR(320)",
            "category": "VARCHAR(60) NOT NULL DEFAULT 'General'",
            "tags": "VARCHAR(255) NOT NULL DEFAULT ''",
            "cover_image": "VARCHAR(500)",
            "is_published": f"{bool_type} NOT NULL DEFAULT {bool_default}",
            "views": "INTEGER NOT NULL DEFAULT 0",
            "created_at": f"{datetime_type} NOT NULL DEFAULT CURRENT_TIMESTAMP",
            "updated_at": f"{datetime_type} NOT NULL DEFAULT CURRENT_TIMESTAMP",
        },
        "comments": {
            "created_at": f"{datetime_type} NOT NULL DEFAULT CURRENT_TIMESTAMP",
            "updated_at": f"{datetime_type} NOT NULL DEFAULT CURRENT_TIMESTAMP",
        },
    }

    existing_tables = set(inspector.get_table_names())
    for table_name, columns in migrations.items():
        if table_name not in existing_tables:
            continue
        existing_cols = {col["name"] for col in inspector.get_columns(table_name)}
        for col_name, col_def in columns.items():
            if col_name not in existing_cols:
                db.session.execute(
                    text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_def}")
                )
    db.session.commit()
