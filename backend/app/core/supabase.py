
from supabase import Client, create_client

from app.core.config import settings


def get_supabase_client() -> Client:
    if not settings.supabase_url or not settings.supabase_secret_key:
        raise RuntimeError(
            "Supabase URL or Secret Key is not configured."
        )

    return create_client(
        settings.supabase_url,
        settings.supabase_secret_key,
    )
