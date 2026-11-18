# iTask FastAPI Backend — BDOC V1.0 API

All implemented backend endpoints return a `BDOC_Response`. Endpoints that accept a body (login, create user, assign role, and delete operations) require a `BDOC_Request`. GET endpoints use URL path parameters where applicable and return the BDOC response envelope; HTTP GET requests do not carry a JSON request body.

The backend supports email lookup and role management. Project, Task, Activity, Submission, and Review screens still use frontend mock data; the task-tracker JSON files are sample contracts, not implemented API routes.

## Database

Exactly two tables are used: `users` (email is `user_id`) and `user_itask_role` (composite key: `user_id`, `role`). Startup creates the tables and seeds these users:

| Email | Roles |
|---|---|
| someswar@biztab.ai | contributor, reviewer, owner |
| suchith@gmail.com | reviewer |
| vikas@gmail.com | contributor |
| sadhvika@gmail.com | owner |

## Setup

1. Create PostgreSQL database `itask_db`.
2. Copy `.env.example` to `.env` and set your PostgreSQL password in `DATABASE_URL`.
3. In CMD from this folder:

```cmd
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Swagger: http://127.0.0.1:8000/docs

## BDOC request and response

Every body-accepting endpoint requires this envelope structure. Set `Header.API_Name` to the operation shown below, and put the operation's fields in the first `Data.Item` object:

Example request:

```json
{
  "BDOC_Request": {
    "Header": {
      "Request_ID": "REQ-123",
      "Correlation_ID": "CORR-123",
      "API_Name": "ITASK_LOGIN",
      "API_Version": "1.0",
      "Request_DateTime": "2026-11-05T10:00:00Z",
      "Organization_ID": "BIZTAB",
      "User_ID": "suchith@gmail.com",
      "Filter": {},
      "Pagination": {"Page_Number": 1, "Page_Size": 1},
      "Sorting": []
    },
    "Data": {"Item": [{"User_ID": "suchith@gmail.com"}]}
  }
}
```

Successful and error responses use `BDOC_Response.Header` and `BDOC_Response.Data.Item`. Responses echo request IDs for body-accepting endpoints. GET endpoints generate request and correlation IDs because they have no BDOC request body.

## Implemented endpoints

| Method and route | `Header.API_Name` | `Data.Item[0]` fields | Result |
|---|---|---|---|
| `GET /` | — | No request body | Backend service information |
| `GET /api/health` | — | No request body | Database health status |
| `GET /api/users` | — | No request body | User list with roles |
| `GET /api/users/{email}/roles` | — | Email is a path parameter | Roles assigned to the user |
| `POST /api/auth/login` | `ITASK_LOGIN` | `User_ID` | Login lookup and assigned roles |
| `POST /api/users` | `CREATE_USER` | `User_ID` | Creates a user |
| `DELETE /api/users/{email}` | `DELETE_USER` | No fields required; send an empty `Item` array | Deletes a user |
| `GET /api/roles` | — | No request body | Supported roles |
| `POST /api/users/{email}/roles` | `ASSIGN_USER_ROLE` | `Role` | Assigns a role |
| `DELETE /api/users/{email}/roles/{role}` | `REMOVE_USER_ROLE` | No fields required; send an empty `Item` array | Removes a role |

Example role-assignment request for `POST /api/users/suchith@gmail.com/roles`:

```json
{
  "BDOC_Request": {
    "Header": {
      "Request_ID": "REQ-124",
      "Correlation_ID": "CORR-124",
      "API_Name": "ASSIGN_USER_ROLE",
      "API_Version": "1.0",
      "Organization_ID": "BIZTAB",
      "User_ID": "suchith@gmail.com"
    },
    "Data": {"Item": [{"Role": "contributor"}]}
  }
}
```

An example success response:

```json
{
  "BDOC_Response": {
    "Header": {
      "Request_ID": "REQ-124",
      "Correlation_ID": "CORR-124",
      "API_Name": "ASSIGN_USER_ROLE",
      "API_Version": "1.0",
      "Organization_ID": "BIZTAB",
      "User_ID": "suchith@gmail.com",
      "Status": "SUCCESS",
      "Status_Code": "200",
      "Message": "User role assigned successfully"
    },
    "Data": {
      "Item": [{"User_ID": "suchith@gmail.com", "Roles": ["contributor", "reviewer"]}]
    }
  }
}
```

To try these in Swagger, open each endpoint at `/docs`. For POST and DELETE operations, click **Try it out**, fill path parameters, and submit a BDOC request body. GET endpoints require no JSON input; their response body is still BDOC.

## Frontend

Set `VITE_API_BASE_URL=http://127.0.0.1:8000` in the frontend `.env` (or rely on the default). Run frontend separately with `npm install` and `npm run dev`.

## Scope and testing limitation

This is email-based test-user lookup only. It does not verify email ownership and does not implement passwords, JWT, cookies, or sessions. Use only in local development. Dashboard/project/task UI remains as provided; project/task operations are still mock/in-memory.
