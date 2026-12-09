# Start here: setup and how to use this course

Welcome! This course takes you from "what is an API?" to designing, building, securing, testing and shipping production-grade REST APIs. You learn by **doing**: every module has hands-on missions or a coding project, checked automatically on your own PC.

This first module gets your computer ready and shows you how everything fits together. It takes about 30 minutes.

## What you will build along the way

| Module | You will… | Real-world equivalent |
|---|---|---|
| 1–8 | Explore and master a real REST API (the **Bookshelf API**) | Using the GitHub, Stripe or Twitter/X API |
| 9 | Write a reusable **API client library** with retries and pagination | An SDK like Stripe's or Octokit |
| 10 | Build the **Book Finder** web app and its backend-for-frontend | Any web or mobile app that uses third-party APIs |
| 11–13 | Build your own **Tasks API** from scratch, then validate and secure it | The backend of a to-do or project-management app |
| 14 | Write a **test suite** good enough to catch 7 hidden bugs | API integration testing in a real team |
| 15–17 | Add **ETags, idempotency, OpenAPI docs and a v2** | What mature public APIs do |
| 18 | Build a **secure webhook receiver** | Receiving Stripe, GitHub or Shopify webhooks |
| 19 | Write **production middleware**: rate limiting, logging, health checks | Running APIs at scale |
| 20 | **Capstone:** a complete Library Lending API | A portfolio project |

## What you need to install

Everything runs **locally on one PC**. There is no cloud account, no database and no Docker, and you never run `npm install`. The course uses only what is built into Node.js.

### Required

| Tool | Why | How to get it |
|---|---|---|
| **Node.js 20 or newer** (LTS) | Runs the course app, the practice API and your code | Download the **LTS** installer from [nodejs.org](https://nodejs.org) and accept the defaults. It includes **npm**. |
| **A modern web browser** | The course app, Playground and your web projects | Chrome, Edge, Firefox or Safari |
| **A code editor** | You will write JavaScript from module 9 on | [Visual Studio Code](https://code.visualstudio.com) (free) is recommended |
| **curl** | The classic command-line HTTP client every API developer uses | Already built into Windows 10/11, macOS and most Linux distributions |

### Recommended (Windows)

| Tool | Why |
|---|---|
| **Git for Windows**, which includes **Git Bash** | The curl examples in the lessons use the standard bash syntax that you will meet in every API's documentation. Git Bash runs them exactly as written. Get it at [git-scm.com](https://git-scm.com). |

> **Note** On Windows you can also use **PowerShell 7**, or simply click **▶ Try in Playground** on any example. See the [PowerShell guide](#/ref/powershell) for translations. Avoid the old *Windows PowerShell 5.1*: its `curl` is not the real curl.

### Optional

- **Postman**, **Insomnia** or **Bruno**: graphical API clients. The built-in Playground covers the same ground, but you will meet these tools at work.
- VS Code extension **REST Client**, for sending requests from `.http` files in your editor.

### Hardware

Any PC from the last 8 years: 4 GB RAM and 200 MB of disk space. The course works offline once downloaded.

## Step 1: install and check

1. Install Node.js (and Git for Windows, if you are on Windows).
2. Open a terminal:
   - **Windows:** Start menu → *Git Bash* (or *Terminal* / *PowerShell*)
   - **macOS:** Applications → Utilities → *Terminal*
   - **Linux:** your terminal app
3. Go to the course folder. `cd` means "change directory". Use your own path:

```bash
cd /c/GraemeBackups/ReastAPITrainer
```

> **Tip** Shortcut: in Windows Explorer, open the course folder, then right-click an empty area and choose **Open Git Bash here** (or **Open in Terminal**).

4. Run the **course doctor**, which checks everything for you:

```bash
npm run doctor
```

You should see something like this:

```text
Course doctor - checking this PC

  ✔ Node.js 20 or newer          found v22.11.0
  ✔ npm                          found 10.9.0
  ✔ curl                         curl 8.7.1
  ✔ Git (+ Git Bash on Windows)  git version 2.47.0
  ✔ Port 3000 (course app)       free
  ✔ Port 4000 (practice API)     free
  ...
  All set! Run "npm start" to begin.
```

Fix anything marked ✘ before you continue.

## Step 2: start the course

```bash
npm start
```

This one command starts two servers on your PC and opens your browser:

![How the course runs on a single PC](../course/public/diagrams/00-course-setup.svg)

| Address | What it is |
|---|---|
| `http://localhost:3000` | **The course app**: lessons, Playground, progress, quizzes |
| `http://localhost:4000/api/v1` | **The Bookshelf Practice API**: a realistic REST API you call in modules 1–8 and 15–19 |

**Keep that terminal window open** while you study. It is running the servers, and it prints every request the practice API receives, which is a great way to learn. Press <kbd>Ctrl</kbd>+<kbd>C</kbd> in it to stop everything.

> **Note** `localhost` always means "this computer". Nothing you do leaves your PC.

On Windows you can also double-click **`START-COURSE.cmd`** in the course folder.

## Step 3: tour the course app

| Screen | Use it to… |
|---|---|
| 🏠 **Dashboard** | See your progress, XP and rank, and continue where you left off |
| 🗺️ **Course map** | See every module and what you will be able to do after it |
| 🧪 **API Playground** | Build and send any HTTP request and inspect every part of the response. A built-in Postman. |
| 📚 **Endpoint Explorer** | Browse every endpoint of the practice API and try it with one click |
| 📡 **Live requests** | Watch requests arrive at the practice API in real time, from any tool |
| 📋 **Cheat sheet / 🔤 Glossary** | Quick reference for methods, status codes, headers and terms |
| 🏆 **Certificate** | Unlocks when you complete every module |

## How every module works

![The learning loop](../course/public/diagrams/00-learning-loop.svg)

Each module page has three tabs:

1. **📖 Lesson.** Concepts explained with diagrams, analogies and real examples. Code blocks have **Copy** buttons. curl commands that call the practice API have a **▶ Try in Playground** button.
2. **🧪 Practice & check.** Your missions or coding project. Press **✅ Check my work** whenever you like; it is never "used up".
3. **🧠 Quiz.** Five or six questions with explanations. 80% passes, and your best score counts.

A module is **complete** when all its checks pass and you have passed its quiz.

### Three kinds of graded work

| Kind | How it is graded |
|---|---|
| 🎯 **Missions** (modules 1–8, 15, 17–19) | The practice API records every request it receives. The grader checks that the right requests were made: the right method, path, headers and body. Use any tool you like. |
| 💻 **Code projects** (modules 9–20) | You edit files in the `exercises/` folder. Automated tests start your code and send it real HTTP requests. |
| 🧬 **Test-the-tests** (module 14) | You write tests. They must pass against a correct API and catch 7 deliberately buggy versions. |

You can also grade from the terminal at any time:

```bash
npm run check -- 03     # grade module 3
npm run quiz -- 03      # take module 3's quiz in the terminal
npm run status          # see all your progress
```

## The folder layout

```text
ReastAPITrainer/
├── START-COURSE.cmd       double-click to start (Windows)
├── lessons/               the lesson text (also shown in the app)
├── exercises/             ← YOUR code goes here (modules 9-20)
│   ├── 09-client/
│   ├── 10-integration/    the Book Finder app
│   ├── tasks-api/         your Tasks API (modules 11-17)
│   └── ...
├── practice-api/          the Bookshelf API (worth reading later)
├── reference/             cheat sheet, glossary, PowerShell guide
└── course/ + trainer/     the course app and grader
```

> **Note** There are no answer files in the course. Struggling a little is where the learning happens. If you are stuck for more than 20 minutes, open the lesson's **💡 Hint** boxes, re-read the failing test's message (they are written to teach), then ask your instructor or a colleague.

## Tips for success

- **Type the commands rather than pasting them**, at least for the first few modules. Your fingers learn too.
- **Read the error messages.** The practice API returns detailed, friendly errors on purpose. Real APIs do too, and reading them is a core skill.
- **Break things on purpose.** Change a header, misspell a field, send the wrong method. Predict the response first, then check.
- **Reset whenever you like.** The **↺ Reset practice data** button (or `npm run reset`) restores the original 24 books. Your completed checks stay completed.
- **Plan about 30 hours in total.** Little and often beats marathons.

## Ready?

You do not need to check anything for this module. Opening it marks it as visited. Head to [Module 1: The basics](01-the-basics.md).
