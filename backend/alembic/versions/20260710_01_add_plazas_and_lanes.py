"""add plazas and lanes operational fields

Revision ID: 20260710_01
Revises: None
Create Date: 2026-07-10 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa


revision = "20260710_01"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "plazas",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("plaza_uid", sa.String(length=64), nullable=True),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("state", sa.String(length=50), nullable=True),
        sa.Column("city", sa.String(length=100), nullable=True),
        sa.Column("highway_name", sa.String(length=120), nullable=True),
        sa.Column("latitude", sa.Numeric(9, 6), nullable=True),
        sa.Column("longitude", sa.Numeric(9, 6), nullable=True),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="Online"),
        sa.Column("manager", sa.String(length=120), nullable=True),
        sa.Column("contact_name", sa.String(length=120), nullable=True),
        sa.Column("contact_phone", sa.String(length=32), nullable=True),
        sa.Column("contact_email", sa.String(length=128), nullable=True),
        sa.Column("risk_score", sa.Integer(), nullable=True, server_default="0"),
        sa.Column("total_lanes", sa.Integer(), nullable=True, server_default="0"),
        sa.Column("active_lanes", sa.Integer(), nullable=True, server_default="0"),
        sa.Column("total_vehicles", sa.Integer(), nullable=True, server_default="0"),
        sa.Column("total_revenue", sa.Float(), nullable=True, server_default="0"),
        sa.Column("total_fraud_cases", sa.Integer(), nullable=True, server_default="0"),
        sa.Column("active_alerts", sa.Integer(), nullable=True, server_default="0"),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now()),
    )
    op.create_index(op.f("ix_plazas_name"), "plazas", ["name"], unique=True)
    op.create_index(op.f("ix_plazas_plaza_uid"), "plazas", ["plaza_uid"], unique=True)

    op.create_table(
        "lanes",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("lane_uid", sa.String(length=64), nullable=True),
        sa.Column("plaza_id", sa.Integer(), nullable=False),
        sa.Column("lane_number", sa.String(length=20), nullable=False),
        sa.Column("lane_type", sa.String(length=30), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="Open"),
        sa.Column("assigned_camera_id", sa.Integer(), nullable=True),
        sa.Column("operator", sa.String(length=120), nullable=True),
        sa.Column("queue_length", sa.Integer(), nullable=True, server_default="0"),
        sa.Column("average_waiting_time", sa.Float(), nullable=True, server_default="0"),
        sa.Column("is_active", sa.Boolean(), nullable=True, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["plaza_id"], ["plazas.id"]),
        sa.ForeignKeyConstraint(["assigned_camera_id"], ["cameras.id"]),
    )
    op.create_index(op.f("ix_lanes_lane_uid"), "lanes", ["lane_uid"], unique=True)
    op.create_index(op.f("ix_lanes_plaza_id"), "lanes", ["plaza_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_lanes_plaza_id"), table_name="lanes")
    op.drop_index(op.f("ix_lanes_lane_uid"), table_name="lanes")
    op.drop_table("lanes")

    op.drop_index(op.f("ix_plazas_plaza_uid"), table_name="plazas")
    op.drop_index(op.f("ix_plazas_name"), table_name="plazas")
    op.drop_table("plazas")
