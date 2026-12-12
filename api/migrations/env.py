from logging.config import fileConfig

from alembic import context
from sqlalchemy import create_engine, pool

from pitaka_api import models  # noqa: F401  (registers the tables)
from pitaka_api.config import get_settings
from pitaka_api.db import Base

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name, disable_existing_loggers=False)

# The URL comes from PITAKA_DATABASE_URL unless a caller (the tests) already set one.
url = config.get_main_option("sqlalchemy.url") or get_settings().database_url

if context.is_offline_mode():
    context.configure(url=url, target_metadata=Base.metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()
else:
    with create_engine(url, poolclass=pool.NullPool).connect() as connection:
        context.configure(connection=connection, target_metadata=Base.metadata)
        with context.begin_transaction():
            context.run_migrations()
