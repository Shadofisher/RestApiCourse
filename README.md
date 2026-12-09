# REST API Development: From Beginner to Expert

A complete, hands-on course in building and using REST APIs, from your first HTTP request to designing, securing, testing, versioning and shipping production-grade APIs.

**Everything runs on a single PC.** No cloud account, no database, no Docker, and no `npm install`. You need only Node.js.

**[⬇ Download the latest release](https://github.com/Shadofisher/RestApiCourse/releases/latest)** (`REST-API-Course.zip`, about 320 KB) · **[📖 Read the course online](https://claude.ai/artifact/CSCa49x7JnwUfaweEDTs9A)** (every lesson, diagram and quiz, no install needed)

## Quick start

1. Download **REST-API-Course.zip** from the [latest release](https://github.com/Shadofisher/RestApiCourse/releases/latest) and unzip it anywhere. (Or clone this repository.)
2. Install **Node.js 20+ LTS** from [nodejs.org](https://nodejs.org). On Windows, **Git for Windows** ([git-scm.com](https://git-scm.com)) is also recommended, for Git Bash.
3. Start the course:
   - **Windows:** double-click `START-COURSE.cmd`
   - **macOS / Linux:** run `./start-course.sh`
   - **Any OS:** open a terminal in this folder and run `npm start`
4. Your browser opens the course app at **http://localhost:3000**. Begin with **Module 0: Start here**.

Check your setup at any time with `npm run doctor`. Full instructions: [reference/how-to-use.md](reference/how-to-use.md).

## What's inside

| | |
|---|---|
| 🎓 **21 modules in 4 levels** | Orientation → Foundations → Consuming APIs → Building APIs → Expert & Production, about 35 hours |
| 🖥️ **A rich local course app** | Dashboard, XP and ranks, a lesson reader, quizzes, an API Playground, an Endpoint Explorer, a live request feed and a certificate |
| 📚 **The Bookshelf Practice API** | A realistic REST API to explore: auth, validation, pagination, ETags, idempotency keys, rate limits, async jobs, webhooks and versioning |
| 🎯 **Auto-graded missions** | The grader inspects the requests you actually sent, so any tool works (Playground, curl, Postman, your code) |
| 💻 **9 graded coding projects** | Client SDK, Book Finder web app + BFF, Tasks API (7 levels), mutation-graded test suite, OpenAPI spec, webhook receiver, production middleware, capstone |
| 🧠 **20 quizzes** | 110+ questions, each with an explanation |
| 🖼️ **60 diagrams** | Sequence diagrams, architectures and annotated HTTP messages |

## Syllabus

| Level | Module | Hands-on |
|---|---|---|
| 🧭 Orientation | 00 Start here: setup and how to use this course | Install, launch, tour |
| 🌱 Foundations | 01 The basics: the web, clients, servers, JSON and APIs | Missions |
| | 02 Anatomy of an HTTP request and response | Missions |
| | 03 Endpoints: what they are and how they are used | Missions + Endpoint Explorer |
| | 04 Resources, URIs and methods (CRUD) | Missions |
| | 05 Status codes and error handling | Status-code bingo |
| | 06 Headers and content negotiation | Missions |
| 🔌 Consuming APIs | 07 Querying collections: filter, sort, paginate | Missions |
| | 08 Authentication and authorization | Missions |
| | 09 Consuming APIs from code | Project: client library |
| | 10 Using endpoints in your own applications | Project: Book Finder app + BFF |
| 🛠️ Building APIs | 11 Build your first REST API | Project: Tasks API levels 1–3 |
| | 12 Validation, querying and pagination | Tasks API level 4 |
| | 13 Securing your API | Tasks API level 5 |
| | 14 Testing APIs | Project: mutation-graded test suite |
| 🚀 Expert & Production | 15 Caching, concurrency and idempotency | Missions + Tasks API level 6 |
| | 16 API design and OpenAPI | Design review + OpenAPI spec |
| | 17 Versioning and evolving APIs | Missions + Tasks API level 7 |
| | 18 Async operations and webhooks | Missions + webhook receiver |
| | 19 Production readiness | Missions + middleware |
| | 20 Capstone: Library Lending API | Acceptance-tested capstone |

## Commands

```bash
npm start              # course app (:3000) + practice API (:4000)
npm run doctor         # check prerequisites
npm run check -- 05    # grade a module
npm run quiz -- 05     # take a quiz in the terminal
npm run status         # progress overview
npm run reset          # reset the practice API's data
npm run selftest       # instructors: verify the reference solutions (needs solutions/)
npm run diagrams       # rebuild the diagrams
```

## Folder layout

```text
lessons/        lesson content (Markdown)
exercises/      learner workspace: starters + graders
practice-api/   the Bookshelf Practice API
course/         the course app (server, UI, diagram generator)
trainer/        grading engine, missions, quizzes, progress
reference/      how-to-use, cheat sheet, glossary, PowerShell guide
```

## Reference solutions

Model solutions are kept in a separate **private** repository for instructors, so learners can't copy them. Instructors with access can clone it into this folder as `solutions/` (it is git-ignored here) and run `npm run selftest`:

```bash
git clone https://github.com/Shadofisher/RestApiCourse-Solutions.git solutions
```

## Ports used

| Port | Service |
|---|---|
| 3000 | Course app |
| 4000 | Bookshelf Practice API |
| 5000 | Your Tasks API |
| 5050 | Your webhook receiver |
| 5100 | Your Book Finder app |
| 5200 | Middleware demo |
| 5300 | Your capstone |

## License

[MIT](LICENSE) © 2026 Graeme Fisher. You may use, adapt and share this course freely, including commercially, as long as the copyright notice is kept.
