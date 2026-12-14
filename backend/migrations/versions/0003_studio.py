from alembic import op

revision = "0003"
down_revision = "0002"

def upgrade():
    op.execute("ALTER TABLE practices ADD COLUMN is_test BOOLEAN NOT NULL DEFAULT FALSE")

def downgrade():
    raise RuntimeError("Restore a backup to avoid merging test records into practice history.")
