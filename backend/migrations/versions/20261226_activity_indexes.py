"""Support per-user deadlines and Moodle lookups."""
from alembic import op
import sqlalchemy as sa

revision = "20261226_activity_indexes"
down_revision = "20260902_material_files"
branch_labels = depends_on = None

INDEXES = {"ix_activities_user_due": "due_date", "ix_activities_user_moodle": "moodle_id"}


def upgrade():
    existing = sa.inspect(op.get_bind()).get_indexes("activities")
    for name, column in INDEXES.items():
        columns = ["user_id", column]
        if not any(index["column_names"][:2] == columns for index in existing):
            op.create_index(name, "activities", columns)


def downgrade():
    existing = {i["name"] for i in sa.inspect(op.get_bind()).get_indexes("activities")}
    for name in INDEXES.keys() & existing:
        op.drop_index(name, table_name="activities")
