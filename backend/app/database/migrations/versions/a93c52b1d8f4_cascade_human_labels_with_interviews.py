"""purge human answer labels when their source interview is deleted

Revision ID: a93c52b1d8f4
Revises: e8f10a12c4d7
Create Date: 2026-12-04
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a93c52b1d8f4"
down_revision: Union[str, Sequence[str], None] = "e8f10a12c4d7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Older SET NULL behavior left copied questions/answers behind after the
    # source record had been removed. These orphan rows have no valid source.
    op.execute(
        "DELETE FROM human_evaluation_labels "
        "WHERE interview_id IS NULL OR interview_question_id IS NULL"
    )

    op.drop_constraint(
        "human_evaluation_labels_interview_id_fkey",
        "human_evaluation_labels",
        type_="foreignkey",
    )
    op.drop_constraint(
        "human_evaluation_labels_interview_question_id_fkey",
        "human_evaluation_labels",
        type_="foreignkey",
    )
    op.alter_column("human_evaluation_labels", "interview_id", existing_type=sa.Integer(), nullable=False)
    op.alter_column("human_evaluation_labels", "interview_question_id", existing_type=sa.Integer(), nullable=False)
    op.create_foreign_key(
        "human_evaluation_labels_interview_id_fkey",
        "human_evaluation_labels",
        "interviews",
        ["interview_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.create_foreign_key(
        "human_evaluation_labels_interview_question_id_fkey",
        "human_evaluation_labels",
        "interview_questions",
        ["interview_question_id"],
        ["id"],
        ondelete="CASCADE",
    )


def downgrade() -> None:
    op.drop_constraint(
        "human_evaluation_labels_interview_question_id_fkey",
        "human_evaluation_labels",
        type_="foreignkey",
    )
    op.drop_constraint(
        "human_evaluation_labels_interview_id_fkey",
        "human_evaluation_labels",
        type_="foreignkey",
    )
    op.alter_column("human_evaluation_labels", "interview_question_id", existing_type=sa.Integer(), nullable=True)
    op.alter_column("human_evaluation_labels", "interview_id", existing_type=sa.Integer(), nullable=True)
    op.create_foreign_key(
        "human_evaluation_labels_interview_question_id_fkey",
        "human_evaluation_labels",
        "interview_questions",
        ["interview_question_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_foreign_key(
        "human_evaluation_labels_interview_id_fkey",
        "human_evaluation_labels",
        "interviews",
        ["interview_id"],
        ["id"],
        ondelete="SET NULL",
    )
