"""store recruiter confirmation of interview recording consent

Revision ID: e8f10a12c4d7
Revises: d7b418cc9a21
Create Date: 2026-12-01
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "e8f10a12c4d7"
down_revision: Union[str, Sequence[str], None] = "d7b418cc9a21"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "interviews",
        sa.Column("recording_consent_confirmed", sa.Boolean(), nullable=False, server_default=sa.text("false")),
    )


def downgrade() -> None:
    op.drop_column("interviews", "recording_consent_confirmed")
