# How to use this course

A quick guide to getting the most out of *REST API Development: From Beginner to Expert*.

## 1. Install (once)

| Required | Get it |
|---|---|
| **Node.js 20+ LTS** (includes npm) | [nodejs.org](https://nodejs.org) |
| A modern browser | Chrome, Edge, Firefox, Safari |
| A code editor | [VS Code](https://code.visualstudio.com) recommended |
| curl | Built into Windows 10/11, macOS and Linux |
| *Recommended on Windows:* **Git for Windows** (Git Bash) | [git-scm.com](https://git-scm.com) |

There is **no `npm install`** step: the course has zero dependencies. Check your PC with:

```bash
npm run doctor
```

## 2. Start (every session)

| Windows | macOS / Linux |
|---|---|
| Double-click **`START-COURSE.cmd`**, or run `npm start` in a terminal | Run `./start-course.sh`, or `npm start` |

This starts the **course app** (http://localhost:3000) and the **practice API** (http://localhost:4000) and opens your browser. **Keep the terminal window open**: closing it stops the course. Press <kbd>Ctrl</kbd>+<kbd>C</kbd> to stop.

## 3. Study a module

1. Open the next module from the **Dashboard** (the **Continue** button).
2. **📖 Lesson tab**: read, look at the diagrams, run the examples (**Copy** or **▶ Try in Playground**).
3. **🧪 Practice tab**: do the missions or the code project, then press **✅ Check my work**. Repeat until everything is ✓.
4. **🧠 Quiz tab**: answer every question and submit. You need 80%; retake as often as you like.
5. The module turns ✓ on the dashboard. You earn **XP** and climb the **ranks**.

## 4. Where to do the work

| Module type | Where |
|---|---|
| **Missions** (1–8, 15, 17–19) | Send requests with the **🧪 Playground**, **curl** in a terminal, or any tool such as Postman. The grader sees every request the practice API receives. |
| **Code projects** (9–20) | Edit the files in `exercises/` in your editor, then press **Check my work** (or `npm run check -- NN`). |

### Terminal commands

```bash
npm start                 # start the course
npm run doctor            # check your setup
npm run check -- 07       # grade module 7
npm run quiz -- 07        # take module 7's quiz in the terminal
npm run status            # your progress
npm run reset             # reset the practice API's data
node trainer.js token editor   # print a fresh token (reader | editor | admin)

npm run tasks-api         # run YOUR Tasks API on :5000   (modules 11-17)
npm run book-finder       # run YOUR Book Finder on :5100 (module 10)
npm run receiver          # run YOUR webhook receiver on :5050 (module 18)
npm run capstone          # run YOUR capstone on :5300    (module 20)
```

## 5. The tools in the app

| Tool | Tips |
|---|---|
| **🧪 API Playground** | <kbd>Ctrl</kbd>+<kbd>Enter</kbd> sends. The **🔑 Auth helper** logs you in with one click. **Explain headers** decodes the response. **Copy as curl / PowerShell / JavaScript** teaches you the syntax. **History** replays earlier requests. |
| **📚 Endpoint Explorer** | All practice API endpoints, with parameters, example bodies and responses. **Try it ➤** loads one into the Playground. |
| **📡 Live requests** | Everything the practice API receives, in real time, from any tool. Click a row to see the exact headers and body the server saw. |
| **📋 Cheat sheet / 🔤 Glossary** | Quick reference while you work |
| **🌓** (bottom left) | Dark mode |

## 6. When you are stuck

1. **Read the error.** The practice API and the test messages explain what is wrong.
2. Check **📡 Live requests**: did your request arrive as you intended (method, path, headers, body)?
3. Open the **💡 Hint** boxes in the lesson.
4. Re-read the relevant lesson section; the **Cheat sheet** may have the answer.
5. Ask your instructor or a colleague. Reference solutions are kept for instructors, not shipped with the course.

## 7. Progress, reset and certificate

- Progress is saved in `.progress.json` in the course folder. Copy that file to move your progress to another PC; delete it to start over.
- **Reset practice data** only resets the practice API's books and request log. Your completed checks stay completed.
- Finish every module (checks + quiz) to unlock the **🏆 Certificate**. Add your name on the Dashboard, then print it or save it as a PDF.

## 8. For instructors

- Reference solutions live in a private repository. Clone it into the course folder as `solutions/` (it is git-ignored), then run `npm run selftest` to verify that every solution passes its graders.
- `npm run diagrams` regenerates all lesson diagrams from `course/diagrams/build.js`.
- Lessons are plain Markdown in `lessons/`; quizzes are in `trainer/quizzes.js`; missions and graders are in `trainer/missions.js`. Edit them freely.
- Missions are graded from the practice API's request log, so learners may use any HTTP tool.
