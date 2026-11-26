"""Advertisements domain public interface."""
from .models import init_advertisement_tables
from .router import router as advertisements_router

__all__ = ["init_advertisement_tables", "advertisements_router"]
