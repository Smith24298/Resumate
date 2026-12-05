"""Process-wide SQLAlchemy engine and session factory.

Routes obtain sessions through `database.dependencies.get_db`, not this module,
so request scoping and cleanup stay in one place.
"""

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.config import settings

engine = create_engine(settings.DATABASE_URL, echo=settings.DEBUG, pool_pre_ping=True)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
