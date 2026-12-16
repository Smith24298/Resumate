from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

import app.modules.auth.models  # noqa: F401
import app.modules.resumes.models  # noqa: F401
import app.modules.templates.models  # noqa: F401
import app.modules.users.models  # noqa: F401
from app.core.config import settings
from app.core.database.base import Base

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def get_database_url() -> str:
    """Select the database URL using Alembic's -x target argument."""

    target = context.get_x_argument(as_dictionary=True).get("target", "dev")

    database_urls = {
        "dev": settings.DATABASE_URL,
        "test": settings.TEST_DATABASE_URL,
        "prod": settings.PROD_DATABASE_URL,
    }

    if target not in database_urls:
        raise ValueError(
            f"Unknown database target: {target}. Choose dev, test, or prod."
        )

    database_url = database_urls[target]

    if not database_url:
        raise ValueError(f"Database URL for '{target}' is not configured.")

    return database_url


def run_migrations_offline() -> None:
    context.configure(
        url=get_database_url(),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = engine_from_config(
        {"sqlalchemy.url": get_database_url()},
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
        )

        with context.begin_transaction():
            context.run_migrations()

    connectable.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
