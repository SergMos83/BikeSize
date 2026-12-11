"""ORM models that do not belong to a single feature module.

Importing this package registers every model on ``Base.metadata`` so that
``Base.metadata.create_all`` (see ``app.db.session.init_db``) creates the table.
"""

from app.models.telemetry import TelemetryEvent

__all__ = ["TelemetryEvent"]
