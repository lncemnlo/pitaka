"""Every error has the same shape: {"message": ..., "errors": {field: message}}."""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException


async def validation_error(_: Request, exc: Exception) -> JSONResponse:
    """One readable message overall plus one per field. Never echoes what was typed."""
    assert isinstance(exc, RequestValidationError)
    errors: dict[str, str] = {}
    for error in exc.errors():
        field = ".".join(str(part) for part in error.get("loc", ()) if part != "body")
        message = str(error.get("msg", "Invalid value")).removeprefix("Value error, ")
        errors.setdefault(field or "form", message)
    messages = list(errors.values())
    message = messages[0] if len(messages) == 1 else "Check the highlighted fields."
    return JSONResponse(status_code=422, content={"message": message, "errors": errors})


async def http_error(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, HTTPException)
    return JSONResponse(
        status_code=exc.status_code, content={"message": exc.detail}, headers=exc.headers
    )


def install(app: FastAPI) -> None:
    app.add_exception_handler(RequestValidationError, validation_error)
    # Starlette's class, so unknown paths (404) and methods (405) get the same shape too.
    app.add_exception_handler(HTTPException, http_error)
