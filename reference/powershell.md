# Using the course from PowerShell

The lessons show commands in **bash** syntax, the syntax used by most API documentation in the world. On Windows, the easiest way to run them exactly as written is **Git Bash** (installed with Git for Windows). If you prefer PowerShell, this page translates the patterns you need.

> **Tip** Every Playground request has **Copy as PowerShell**: build a request visually, then copy the PowerShell version.

## Which PowerShell?

| | Windows PowerShell 5.1 (built in, blue icon) | PowerShell 7+ (`pwsh`, black icon) |
|---|---|---|
| `curl` means | An alias for `Invoke-WebRequest` ✘ | the real curl ✔ |
| JSON quoting for `curl.exe` | broken | works |
| Recommendation | Avoid for curl; `Invoke-RestMethod` is fine | ✔ Use this (install from the Microsoft Store or `winget install Microsoft.PowerShell`) |

In **any** PowerShell, call **`curl.exe`** (with `.exe`) to make sure you get the real curl.

## Translating the bash patterns

| Bash (lessons) | PowerShell 7 |
|---|---|
| `\` at the end of a line | `` ` `` (backtick), or put it all on one line |
| `TOKEN=abc123` | `$TOKEN = "abc123"` |
| `$TOKEN` inside a command | `$TOKEN` (the same) |
| `TOKEN=$(node trainer.js token editor)` | `$TOKEN = node trainer.js token editor` |
| `'{"a":1}'` (single-quoted JSON) | `'{"a":1}'` works with `curl.exe` in PowerShell 7.3+ |
| `for i in 1 2 3; do …; done` | `1..3 \| ForEach-Object { … }` |
| `-o /dev/null` | `-o NUL` |

### Examples

```powershell
curl.exe -i http://localhost:4000/api/v1/books/3

$TOKEN = node trainer.js token editor

curl.exe -i -X POST http://localhost:4000/api/v1/books `
  -H "Authorization: Bearer $TOKEN" `
  -H "Content-Type: application/json" `
  -d '{"title": "Kindred", "author": "Octavia E. Butler", "year": 1979, "genre": "sci-fi"}'
```

## The PowerShell-native way: Invoke-RestMethod

`Invoke-RestMethod` parses JSON responses into objects automatically:

```powershell
$book = Invoke-RestMethod http://localhost:4000/api/v1/books/3
$book.title

$login = Invoke-RestMethod -Method Post -Uri http://localhost:4000/api/v1/auth/token `
  -ContentType 'application/json' -Body '{"username":"editor","password":"editor123"}'
$TOKEN = $login.access_token

Invoke-RestMethod -Method Patch -Uri http://localhost:4000/api/v1/books/3 `
  -Headers @{ Authorization = "Bearer $TOKEN" } `
  -ContentType 'application/json' -Body '{"available": false}'
```

To see status codes and headers, use `Invoke-WebRequest` instead (PowerShell 7):

```powershell
$r = Invoke-WebRequest http://localhost:4000/api/v1/books/3 -SkipHttpErrorCheck
$r.StatusCode
$r.Headers['ETag']
$r.Content
```

> **Note** By default, `Invoke-RestMethod` and `Invoke-WebRequest` **throw** on 4xx/5xx responses. Add `-SkipHttpErrorCheck` (PowerShell 7) to inspect error responses, which you will want for the status-code missions.
