"""Base payment provider interface."""
from __future__ import annotations
from abc import ABC, abstractmethod
from typing import Dict, Any, Optional

class BasePaymentProvider(ABC):
    @property
    @abstractmethod
    def provider_name(self) -> str:
        """Name of the provider, e.g. 'stripe' or 'vipps'."""
        pass

    @abstractmethod
    def create_intent(self, amount: float, currency: str, metadata: Dict[str, Any]) -> Dict[str, Any]:
        """Creates a payment intent with the provider.
        Returns a dictionary containing:
        - client_secret
        - transaction_reference
        - status
        """
        pass

    @abstractmethod
    def verify_payment(self, transaction_reference: str, expected_amount: float, currency: str) -> Dict[str, Any]:
        """Confirms payment completion with the provider API.
        Returns a dictionary containing:
        - is_verified: bool
        - status: str ('paid', 'failed', 'processing')
        - raw_response: Dict[str, Any]
        """
        pass
