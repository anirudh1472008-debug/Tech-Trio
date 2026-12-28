"""Consistent API error codes and response payloads."""

from __future__ import annotations

from fastapi.responses import JSONResponse


ERROR_INVALID_IMAGE = "INVALID_IMAGE"
ERROR_IMAGE_TOO_LARGE = "IMAGE_TOO_LARGE"
ERROR_UNSUPPORTED_EXPERIMENT = "UNSUPPORTED_EXPERIMENT"
ERROR_MODEL_RATE_LIMIT = "MODEL_RATE_LIMIT"
ERROR_MODEL_TIMEOUT = "MODEL_TIMEOUT"
ERROR_MODEL_BAD_RESPONSE = "MODEL_BAD_RESPONSE"
ERROR_SERVER_ERROR = "SERVER_ERROR"


class AppError(Exception):
    """Domain error mapped cleanly to the shared JSON error contract."""

    def __init__(self, code: str, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


def error_response(code: str, message: str, status_code: int) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={
            "ok": False,
            "error": {
                "code": code,
                "message": message,
            },
        },
    )
