from datetime import datetime, timezone
from typing import Any
from uuid import uuid4
from pydantic import BaseModel, Field, ConfigDict
from fastapi.responses import JSONResponse

class BdocHeader(BaseModel):
    Request_ID: str
    Correlation_ID: str
    API_Name: str
    API_Version: str = "1.0"
    Request_DateTime: str | None = None
    Organization_ID: str = "BIZTAB"
    User_ID: str | None = None
    Filter: dict[str, Any] = Field(default_factory=dict)
    Pagination: dict[str, Any] | None = None
    Sorting: list[dict[str, Any]] = Field(default_factory=list)
    model_config = ConfigDict(extra="allow")

class BdocRequestBody(BaseModel):
    Header: BdocHeader
    Data: dict[str, Any] = Field(default_factory=lambda: {"Item": []})
    model_config = ConfigDict(extra="allow")

class BdocRequest(BaseModel):
    BDOC_Request: BdocRequestBody


def make_bdoc_response(request_header: BdocHeader, items: list[dict[str, Any]], message: str,
                       status_code: str = "200", status: str = "SUCCESS") -> dict[str, Any]:
    header = {
        "Request_ID": request_header.Request_ID,
        "Correlation_ID": request_header.Correlation_ID,
        "API_Name": request_header.API_Name,
        "API_Version": request_header.API_Version,
        "Response_DateTime": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "Organization_ID": request_header.Organization_ID,
        "User_ID": request_header.User_ID,
        "Status": status,
        "Status_Code": status_code,
        "Message": message,
    }
    return {"BDOC_Response": {"Header": header, "Data": {"Item": items}}}


def make_bdoc_header(api_name: str, user_id: str | None = None) -> BdocHeader:
    request_id = f"REQ-{uuid4()}"
    return BdocHeader(
        Request_ID=request_id,
        Correlation_ID=request_id.replace("REQ-", "CORR-", 1),
        API_Name=api_name,
        User_ID=user_id,
        Request_DateTime=datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
    )


def bdoc_http_response(request_header: BdocHeader, items: list[dict[str, Any]], message: str,
                       status_code: str = "200", status: str = "SUCCESS") -> JSONResponse:
    return JSONResponse(
        status_code=int(status_code),
        content=make_bdoc_response(request_header, items, message, status_code, status),
    )
