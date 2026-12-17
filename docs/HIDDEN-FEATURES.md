# Features hidden from the interface

| Date | Feature | Why | Where it stays |
|---|---|---|---|
| 2026-12-17 | Data isolation page (`/admin/isolation`) and its tile on the command centre | Requested by the project owner: not needed for now | The row-level security in the database and the API `/admin/isolation` are unchanged and still tested. The old page is in the Git history. |
| 2026-12 (earlier) | Identity and sign-in page (`/admin/identity`) | Requested by the project owner: the project signs in with user names and passwords only | The single sign-on code in the API is unchanged and unused. |

Each hiding is also written to the audit log (action `ui.page_hidden`) the first time the server starts after it.
