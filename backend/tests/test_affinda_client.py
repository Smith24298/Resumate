import asyncio
import json
from pathlib import Path

from app.modules.resumes.resume_import.affinda_client import (
    AffindaClient,
)


async def main():
    file_path = Path("/home/smith/Desktop/Resumate/backend/tests/__samples__/test/Smith_Resume.pdf")

    file_bytes = file_path.read_bytes()

    client = AffindaClient()

    result = await client.parse_resume(
        file_bytes=file_bytes,
        filename=file_path.name,
        content_type="application/pdf",
    )

    print("Successfully parsed resume!")

    print(
        json.dumps(
            result.get("meta", {}),
            indent=2,
        )
    )

    print("Available data fields:")

    for key in result["data"]:
        print(f"- {key}")


if __name__ == "__main__":
    asyncio.run(main())
