from alembic import op

revision = "0004"
down_revision = "0003"


def upgrade():
    op.execute(
        "ALTER TABLE members ADD COLUMN email VARCHAR(254)"
    )

    op.execute(
        "CREATE UNIQUE INDEX members_email_lower "
        "ON members (lower(email))"
    )


def downgrade():
    op.execute(
        "ALTER TABLE members DROP COLUMN email"
    )