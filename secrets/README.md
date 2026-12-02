\# Podman Secrets



This project uses Podman secrets so no database credentials are stored in code, environment variables, or container images.



\## Secrets List



| Secret Name   | Purpose                                      | Mount Path Inside Container |

| ------------- | -------------------------------------------- | --------------------------- |

| `db\_user`     | MySQL application username (`tracker`)       | `/run/secrets/db\_user`      |

| `db\_password` | MySQL application and root password          | `/run/secrets/db\_password`  |



\## How to Create the Secrets



\### Linux / macOS / Git Bash

```bash

printf 'tracker' | podman secret create db\_user -

printf 'ChangeMe\_Strong\_123' | podman secret create db\_password -

podman secret ls

```



\### Windows PowerShell

```powershell

cmd /c "<nul set /p=tracker" | podman secret create db\_user -

cmd /c "<nul set /p=ChangeMe\_Strong\_123" | podman secret create db\_password -

podman secret ls

```



\## How Containers Consume Secrets



Podman mounts each attached secret as a read-only file at `/run/secrets/<secret\_name>`.



\- \*\*Manual deployment (`podman run`):\*\*

&#x20; ```bash

&#x20; --secret db\_user --secret db\_password

&#x20; ```

\- \*\*Podman Compose (`compose.yaml`):\*\*

&#x20; ```yaml

&#x20; services:

&#x20;   db:

&#x20;     secrets: \[db\_user, db\_password]



&#x20; secrets:

&#x20;   db\_user:

&#x20;     external: true

&#x20;   db\_password:

&#x20;     external: true

&#x20; ```



The MySQL database container reads these files via `MYSQL\_USER\_FILE`, `MYSQL\_PASSWORD\_FILE`, and `MYSQL\_ROOT\_PASSWORD\_FILE`. Never commit real secret values to Git.

