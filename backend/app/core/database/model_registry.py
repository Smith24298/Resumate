"""Discover and import SQLAlchemy model modules across domain packages.

Importing model modules registers their tables on `Base.metadata`. Using
package discovery keeps Alembic, pytest, and the E2E launcher in sync without
editing a shared import list for every new module.
"""

from __future__ import annotations

import importlib
import importlib.util
import pkgutil

import app.modules as modules_package

# Core model modules outside `app.modules` that register tables on Base.metadata.
_EXTRA_MODEL_MODULES = ("app.core.llm.models",)


def import_all_models() -> list[str]:
    """Import every known model module so `Base.metadata` is complete."""

    imported: list[str] = []
    for module_name in _EXTRA_MODEL_MODULES:
        if importlib.util.find_spec(module_name) is not None:
            importlib.import_module(module_name)
            imported.append(module_name)

    for module_info in pkgutil.iter_modules(modules_package.__path__):
        module_name = f"app.modules.{module_info.name}.models"
        if importlib.util.find_spec(module_name) is not None:
            importlib.import_module(module_name)
            imported.append(module_name)
    return sorted(imported)
