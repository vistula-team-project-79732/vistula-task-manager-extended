# Vistula Task Manager Extended

**Author:** Salih Efe Öztürk, student ID **79732**
**Teammate:** Sudenaz Çetinkaya, student ID 79730

**Live application:** https://vistula-team-project-79732.github.io/vistula-task-manager-extended/
**Statistics page:** https://vistula-team-project-79732.github.io/vistula-task-manager-extended/statistics.html
**Application info:** https://vistula-team-project-79732.github.io/vistula-task-manager-extended/info.json

A task manager written in plain HTML, CSS and JavaScript, hosted on GitHub Pages.
All data is stored in Supabase (PostgreSQL) and accessed directly from the browser
through the Supabase REST API. No separate backend server is used.

## Features

- Display, create, edit and delete tasks
- Mark tasks as completed or incomplete
- Display and create categories
- Assign a category to a new task and change the category of an existing task
- Category name displayed next to every task
- Filter tasks by category and by completion status (filters can be combined,
  e.g. only incomplete tasks in the *University* category)
- Statistics page (`statistics.html`), added by my teammate through a Pull Request
- Panel showing the last REST API requests sent by the application

## Files

| File | Purpose |
|------|---------|
| `index.html` | Main page of the application |
| `style.css` | Styles |
| `app.js` | Application logic and all REST API calls |
| `config.json` | Public Supabase configuration (project URL and public anon key) |
| `info.json` | Application information (studentId, applicationName, version) |
| `statistics.html` | Statistics page (teammate's Pull Request) |
| `database.sql` | SQL that creates the tables, the relationship, example data and RLS policies |

## Database structure

### Table `categories`

| Column | Type | Requirements |
|--------|------|--------------|
| `id` | BIGINT | Primary key, generated automatically (identity) |
| `name` | TEXT | Required (`NOT NULL`) |

### Table `tasks`

| Column | Type | Requirements |
|--------|------|--------------|
| `id` | BIGINT | Primary key, generated automatically (identity) |
| `title` | TEXT | Required (`NOT NULL`) |
| `description` | TEXT | Optional |
| `completed` | BOOLEAN | Default `false` |
| `category_id` | BIGINT | Foreign key referencing `categories.id` (`NOT NULL`) |

The full SQL is in [`database.sql`](database.sql).

## Relationship between tasks and categories

`categories` and `tasks` have a **one-to-many** relationship:

- one category can contain many tasks,
- each task belongs to exactly one category.

The relationship is created with the foreign key `tasks.category_id → categories.id`.
The database therefore does not accept a task whose `category_id` does not exist in
`categories`, and a category that still has tasks cannot be deleted (`ON DELETE RESTRICT`).

Because of this foreign key, Supabase can return a task together with its category in one
request: `select=*,categories(name)` embeds the related category row in every task.

## Row Level Security

RLS is enabled on both tables. This is a public demonstration application without login,
so the policies allow the `anon` role to:

- `categories`: read (`SELECT`) and create (`INSERT`),
- `tasks`: read, create, update and delete.

Only the public anon key is stored in `config.json`. The service role key and the
database password are not published anywhere in this repository.

## Example REST API requests

Base URL: `https://lfzlxithtkpqsariqdev.supabase.co/rest/v1`
Headers sent with every request: `apikey: <public key from config.json>` and `Content-Type: application/json`.

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/categories?select=*` | Retrieve all categories |
| POST | `/categories` | Create a category |
| GET | `/tasks?select=*,categories(name)` | Retrieve tasks together with category names |
| GET | `/tasks?category_id=eq.1` | Retrieve tasks from a selected category |
| GET | `/tasks?completed=eq.false` | Retrieve incomplete tasks |
| GET | `/tasks?select=*,categories(name)&category_id=eq.1&completed=eq.false` | Combined filter |
| POST | `/tasks` | Create a task |
| PATCH | `/tasks?id=eq.1` | Update a task, including its category |
| DELETE | `/tasks?id=eq.1` | Delete a task |

Example bodies:

```http
POST /rest/v1/categories
{ "name": "Hobby" }

POST /rest/v1/tasks
{ "title": "Read chapter 3", "description": "Databases", "category_id": 1 }

PATCH /rest/v1/tasks?id=eq.1
{ "completed": true, "category_id": 2 }
```

Example with curl:

```bash
curl "https://lfzlxithtkpqsariqdev.supabase.co/rest/v1/tasks?select=*,categories(name)&completed=eq.false" \
  -H "apikey: <public key from config.json>"
```

## Run locally

The page loads `config.json` with `fetch`, so it must be served over HTTP (opening
`index.html` directly as a file does not work):

```bash
python -m http.server 8000
```

Then open http://localhost:8000/.

## Pull Requests

- Statistics page added by my teammate (Sudenaz Çetinkaya, 79730) to this repository: https://github.com/vistula-team-project-79732/vistula-task-manager-extended/pull/1
- My statistics page in my teammate's repository: https://github.com/naz79730/vistula-task-manager-extended/pull/1
