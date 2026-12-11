"""Resume ownership checks shared by resume service calls.

A missing row and a row owned by someone else are intentionally
indistinguishable: both raise `ResumeAccessError`, which routes map to 404.
"""

from uuid import UUID

from app.modules.resumes.models import Resume


def ensure_resume_owner(resume: Resume | None, user_id: UUID) -> Resume:
    """Return the resume when it belongs to the user, otherwise raise."""

    if resume is None or resume.user_id != user_id:
        raise ResumeAccessError(resume.id if resume is not None else user_id)

    return resume


class ResumeAccessError(Exception):
    """Raised when a user tries to access a resume they do not own."""

    def __init__(self, resume_id: UUID):
        self.resume_id = resume_id
        super().__init__(f"Access denied for resume with ID: {resume_id}")

    def ensure_user_owns_resume(self, user_id: UUID, resume: Resume):
        """Varify that the given user ID matches the owner of the resume."""

        if resume is None or resume.user_id != user_id:
            raise ResumeAccessError("Resume Not Found or Access Denied")

        return resume
