from alembic import command


def test_migrations_match_the_models(engine, alembic_config):
    # Raises if a model changed without a migration.
    command.check(alembic_config)
