from alembic import op

revision = "0002"
down_revision = "0001"

def upgrade():
    op.execute("""CREATE TABLE members (
        id SERIAL PRIMARY KEY, username VARCHAR(40) UNIQUE NOT NULL,
        password_hash TEXT NOT NULL, nickname VARCHAR(40) NOT NULL,
        voice BOOLEAN NOT NULL DEFAULT TRUE, sound BOOLEAN NOT NULL DEFAULT TRUE,
        minutes INTEGER NOT NULL DEFAULT 15)""")
    op.execute("""CREATE TABLE logins (
        digest TEXT PRIMARY KEY, owner INTEGER NOT NULL REFERENCES members(id),
        expires TIMESTAMPTZ NOT NULL)""")
    # Keep pre-account records unassigned.
    op.execute("""ALTER TABLE practices
        ADD COLUMN owner INTEGER REFERENCES members(id),
        ADD COLUMN entry_key UUID,
        ADD COLUMN mood VARCHAR(16) NOT NULL DEFAULT '',
        ADD COLUMN practiced_on DATE,
        ADD UNIQUE(owner, entry_key)""")

def downgrade():
    raise RuntimeError("Downgrade would discard account ownership. Restore a backup instead.")

