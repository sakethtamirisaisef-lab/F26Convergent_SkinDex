"""onboarding skin profile on preferences

Revision ID: 0004
Revises: 0003
Create Date: 2026-12-06 10:00:00
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = '0004'
down_revision: Union[str, None] = '0003'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('preferences', sa.Column('skin_type', sa.String(length=20), nullable=True))
    op.add_column('preferences', sa.Column('concerns', sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), 'postgresql'),
                                           nullable=False, server_default='[]'))
    op.add_column('preferences', sa.Column('sensitivity', sa.String(length=20), nullable=True))
    op.add_column('preferences', sa.Column('main_goal', sa.String(length=30), nullable=True))


def downgrade() -> None:
    for c in ('main_goal', 'sensitivity', 'concerns', 'skin_type'):
        op.drop_column('preferences', c)
