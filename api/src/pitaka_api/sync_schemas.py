"""
What the phone sends and gets back when it syncs. The rules are the phone's own
(mobile/src/db/schema.ts), so a record it saved is a record the server accepts.
"""

from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StrictBool, model_validator

from .models import MAX_CENTAVOS

# One push or one page of a pull. Enough for months of entries, small enough to answer quickly.
MAX_RECORDS = 500


def _check_text(value: str) -> str:
    # PostgreSQL can't store a null character or half of an emoji.
    if "\x00" in value or any("\ud800" <= char <= "\udfff" for char in value):
        raise ValueError("Remove the characters that can't be saved.")
    return value


def _not_blank(value: str) -> str:
    if not value.strip(" "):
        raise ValueError("Enter a name.")
    return value


Text = Annotated[str, AfterValidator(_check_text)]
Code = Annotated[Text, Field(min_length=1, max_length=40)]
Name = Annotated[Text, AfterValidator(_not_blank)]
Int = Annotated[int, Field(strict=True)]
# Epoch milliseconds, up to the year 9999.
Millis = Annotated[Int, Field(ge=0, le=253_402_300_799_999)]
Amount = Annotated[Int, Field(ge=1, le=MAX_CENTAVOS)]
SortOrder = Annotated[Int, Field(ge=-1_000_000, le=1_000_000)]


class Record(BaseModel):
    # Unknown fields are refused, not dropped: a newer app would otherwise lose them silently.
    model_config = ConfigDict(extra="forbid", from_attributes=True)

    id: UUID
    created_at: Millis
    updated_at: Millis
    # Deleted records stay, so the delete reaches the other devices.
    deleted_at: Millis | None


class WalletRecord(Record):
    name: Annotated[Name, Field(max_length=40)]
    type: Literal["cash", "ewallet", "bank", "other", "credit"]
    color: Code
    icon: Code
    opening_balance_centavos: Annotated[Int, Field(ge=-MAX_CENTAVOS, le=MAX_CENTAVOS)]
    archived: StrictBool
    sort_order: SortOrder
    credit_limit_centavos: Amount | None
    preset_id: Code | None
    card_network: Literal["visa", "mastercard", "jcb", "amex"] | None
    last4: Annotated[str, Field(pattern=r"^[0-9]{4}$")] | None

    @model_validator(mode="after")
    def _fits_its_type(self) -> Self:
        credit = self.type == "credit"
        if (self.opening_balance_centavos > 0) if credit else (self.opening_balance_centavos < 0):
            raise ValueError("A credit card starts at zero or less; other wallets at zero or more.")
        if self.credit_limit_centavos is not None and not credit:
            raise ValueError("Only a credit card has a credit limit.")
        if (self.card_network or self.last4) and self.type not in ("bank", "credit"):
            raise ValueError("Only bank and credit wallets have card details.")
        return self


class CategoryRecord(Record):
    name: Annotated[Name, Field(max_length=30)]
    kind: Literal["expense", "income"]
    icon: Code
    is_default: StrictBool
    archived: StrictBool
    sort_order: SortOrder


class TransactionRecord(Record):
    type: Literal["expense", "income", "transfer"]
    amount_centavos: Amount
    wallet_id: UUID
    to_wallet_id: UUID | None
    category_id: UUID | None
    note: Annotated[Text, Field(max_length=200)] | None
    occurred_at: Millis
    source: Literal["manual", "bill", "receipt_scan"]
    bill_id: UUID | None

    @model_validator(mode="after")
    def _fits_its_type(self) -> Self:
        if self.type == "transfer":
            ok = self.category_id is None and self.to_wallet_id not in (None, self.wallet_id)
            if not ok:
                raise ValueError("A transfer needs two different wallets and no category.")
        elif self.category_id is None or self.to_wallet_id is not None:
            raise ValueError("Expenses and income need a category and one wallet.")
        return self


class BudgetRecord(Record):
    category_id: UUID
    amount_centavos: Amount


class BillRecord(Record):
    name: Annotated[Name, Field(max_length=60)]
    amount_centavos: Amount
    wallet_id: UUID
    category_id: UUID
    due_day: Annotated[Int, Field(ge=1, le=31)]
    remind_days_before: Annotated[Int, Field(ge=0, le=7)]
    last_paid_month: Annotated[str, Field(pattern=r"^[0-9]{4}-(0[1-9]|1[0-2])$")] | None
    active: StrictBool


class Changes(BaseModel):
    wallets: list[WalletRecord] = []
    categories: list[CategoryRecord] = []
    transactions: list[TransactionRecord] = []
    budgets: list[BudgetRecord] = []
    bills: list[BillRecord] = []


class PushRequest(Changes):
    model_config = ConfigDict(extra="forbid")

    # The `cursor` from the latest pull or push.
    since: Annotated[Int, Field(ge=0)]

    @model_validator(mode="after")
    def _one_batch(self) -> Self:
        lists = (self.wallets, self.categories, self.transactions, self.budgets, self.bills)
        if sum(map(len, lists)) > MAX_RECORDS:
            raise ValueError(f"Send at most {MAX_RECORDS} records at a time.")
        if any(len({record.id for record in records}) != len(records) for records in lists):
            raise ValueError("Send each record once.")
        return self


class PushOut(BaseModel):
    cursor: int


class PullOut(Changes):
    # Send it as `since` next time.
    cursor: int
    # More records are waiting: pull again from `cursor`.
    has_more: bool
