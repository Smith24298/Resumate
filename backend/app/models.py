"""Convenience model registry module.

Importing `app.models` guarantees all SQLAlchemy models are registered on
`Base.metadata` (used by migration tooling and ad-hoc scripts).
"""

from app.core.database.model_registry import import_all_models

__all__ = ["import_all_models"]

import_all_models()
