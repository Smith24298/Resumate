from app.modules.resumes.resume_import.normalization.affinda_adapter import (
    parse_date,
    parse_date_range,
    to_richtext,
)

print(to_richtext("Built APIs\n• Designed backend services\n• Improved performance"))

print(
    parse_date(
        {
            "date": "2024-05-01",
            "precision": "month",
        }
    )
)

print(
    parse_date_range(
        {
            "start": {"date": "2024-05-01", "precision": "month"},
            "end": {"current": True},
        }
    )
)
