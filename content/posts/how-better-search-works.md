---
title: "How Better Search Works: Building a Fast File Search for Windows"
date: "2026-10-30"
excerpt: "Press Alt+S. A small box appears. You type a few letters. Your file is right there. You press Enter and it opens. How we built a fast, lightweight Windows file search with Tauri, Go, and SQLite."
---

Press **Alt+S**. A small box appears. You type a few letters. Your file is right there. You press Enter and it opens.

That is all Better Search does. But making that feel *instant* turned out to be a surprisingly deep problem. This post explains how it works, in plain language, and the mistakes we made and fixed along the way.

You do not need to know Windows internals to follow this. If you can picture "a list of files" and "a program that reads it," you are good.

---

## Contents

1. Why build another file search?
2. The big picture
3. Why these tools (Tauri, Rust, Go, SQLite)
4. The index: how we list every file in seconds
5. How we store the list (the database)
6. How we find "any part of a name"
7. How we decide the order of results
8. The admin problem, and how we kept it safe
9. Staying up to date: the file watcher
10. Catching up on what happened while the app was closed
11. Using almost no memory
12. How the pieces talk to each other
13. The Rust shell: windows, shortcuts and previews
14. Searching inside files
15. Finding text in pictures (OCR)
16. Web search and AI answers with your own key
17. Small features: calculator, links and Snap mode
18. Security and privacy
19. Building, releasing and updating
20. Testing and speed
21. What we'd do differently

---

## 1. Why build another file search?

Windows already has search. Many people find it slow, unpredictable, or both. You type a name, wait, and sometimes the file you know exists never shows up.

We set ourselves a few clear goals:

- **Open fast.** Press the shortcut and the window should appear almost at once (about 30 milliseconds).
- **Answer while you type.** No "Search" button, no spinner.
- **Stay out of the way.** When you are not searching, the app should use almost no memory and no processor.
- **Keep your data on your computer.** No accounts, no tracking.

Everything in this post comes from those four goals.

![The search window](../screenshots/search.png)

*Screenshot: the search window (`docs/screenshots/search.png`). More screenshots appear in sections 13 and 16.*

---

## 2. The big picture

Better Search is not one program. It is a small team of programs, each with one job.

Here is the team:

| Piece | Language | Job |
|---|---|---|
| **The app** (the "shell") | Rust + React | Shows the window, listens for your shortcut, draws previews and icons. |
| **Search helper** | Go | Answers search questions using the database. |
| **Indexer** | Go | Reads every file name from your drives. Runs as administrator, briefly. |
| **File watcher** | Go | Notices when files change and updates the database. |
| **The index** | SQLite | One file on disk that holds every file name. |

Think of a library:

- The **index** is the card catalogue.
- The **indexer** is the person who walks through the whole library once and writes all the cards.
- The **watcher** is the person who adds or removes a card whenever a book is added or removed.
- The **search helper** is the librarian who flips through the cards when you ask for a book.
- The **app** is the front desk you talk to.

![Diagram 1: Two paths, slow once and fast always](/diagrams/diagram-01-two-paths.svg)

The most important idea: **a search never looks at your disk.** It only looks at the card catalogue. That is why it is fast.

---

## 3. Why these tools?

**Tauri (Rust + a web page).** Tauri lets us build the window with web technology (React) but run it with the browser that already comes with Windows (WebView2). Compared to Electron, there is no second copy of Chrome to ship, so the app is small. The Rust side talks to Windows directly: shortcuts, icons, window positions.

**Go for the heavy lifting.** Reading millions of records and answering searches is work for a fast, simple language. Go is good at this, and it makes it easy to run many small tasks at once (for example: "cancel the old search, start the new one").

**SQLite for the index.** It is one file, needs no server, and has a feature called **FTS5** that is built for text search. We use a pure-Go version of SQLite, so there is no extra C compiler step when we build.

**Separate programs, not one big one.** This is deliberate. The indexer needs administrator rights. We do not want the whole app running as administrator. So it is its own small program, started only when needed. Keeping the pieces apart also makes it easy to put the idle ones to sleep (more on that in section 11).

> **Problem → Fix: making a hidden window feel instant.**
> Our search window is invisible most of the time. If we destroyed it when hidden and rebuilt it when you pressed Alt+S, the first show took about half a second, and keys you typed in that moment were lost. We tested this. It saved only around 10 MB of memory, which was not worth the delay. So the window is *never* destroyed. It is only hidden, and the Go helper stays running too, just told to give its memory back. Result: about 30 ms to appear.

---

## 4. The index: how we list every file in seconds

The obvious way to list all files is to open each folder, list what is inside, open each sub-folder, and so on. On a drive with two million files, that takes minutes and hammers the disk.

There is a much faster way, but only on NTFS drives (the normal Windows format).

### The Master File Table

Every NTFS drive keeps a hidden file called the **Master File Table**, or **$MFT**. It is a giant list with one record for every file and folder on the drive. Each record says the file's name, its size, its date, and which folder it belongs to.

Instead of walking through folders, we read this one big list straight off the disk, from start to end. Reading one long stretch of disk is very fast.

**Result: about 10 seconds to index a drive with 2 million records.**

The catch: Windows only lets administrators read the drive that way. That is why the indexer needs a permission prompt (we cover how we keep that safe in section 8).

![Diagram 3: Walking folders vs reading the Master File Table](/diagrams/diagram-03-mft-vs-walking.svg)

### Keeping millions of records small

Two million records in memory adds up quickly. In Go, every text string has a small overhead of its own. Multiply that by millions and memory balloons.

![Diagram 4: How names are packed](/diagrams/diagram-04-names-packed.svg)

> **Problem → Fix: too much memory while scanning.**
> Instead of one string per file name, we copy *all* names, back to back, into one big block of bytes. Each record just remembers "my name starts here and is this long." When we need the name, we look at that spot without copying it. We also work out roughly how big the block will be before we start, so it never has to grow (growing means briefly holding the old copy and the new copy at the same time).

### Fragmented drives and the missing files

Sometimes the $MFT itself is so fragmented that its own description does not fit in one record. NTFS handles this with an "attribute list" that says "the rest is over there."

![Diagram 5: The attribute list](/diagrams/diagram-05-attribute-list.svg)

> **Problem → Fix (version 0.3.1): some files were missing.**
> Our first scanner did not follow those extra pointers, so on heavily fragmented drives some files never made it into the index. We fixed it to follow the attribute list, including the version that is stored elsewhere on disk ("non-resident"). We also added a size limit, so a damaged value cannot make us read gigabytes of nonsense, and wrote tests for it.

### Damaged data must not crash us

A scanner that reads raw disk structures will sometimes meet broken data. So:

- Every record is checked for the right marker and fixed up using NTFS's own error-check values before we trust it.
- Impossible dates (before 1970) are handled instead of crashing.
- A folder that claims to be inside itself (a loop) is detected and skipped.

### What we skip on purpose

A normal computer has huge amounts of files you never want to search: `node_modules`, `.git`, browser caches, `WinSxS`, Rust `target` folders. We skip these by default (and you can add your own exclusions, even whole drives). That makes the index smaller and the results cleaner.

---

## 5. How we store the list

The database has one main table, `files`, with one row per file or folder:

```
id, parent_id, name, is_dir, size, modified_at, open_count, last_opened
```

Three small decisions here matter a lot.

![Diagram 6: The files table](/diagrams/diagram-06-files-table.svg)

### Decision 1: we do not store full paths

A path like `C:\Users\Sam\Documents\Taxes\2024.pdf` is long, and many files share most of it. Instead, each row stores only its own **name** and its **parent's id**. To get the full path, we walk up the parents: 2024.pdf → Taxes → Documents → Sam → Users → C:.

That saves a lot of space. (A full index takes roughly **230 bytes per file**.)

![Diagram 7: Rebuilding a path](/diagrams/diagram-07-rebuilding-path.svg)

### Decision 2: a smart ID

Each file's id is made from two numbers glued together: *which drive it is on* and *its record number in the $MFT*.

```
id = (drive number << 32) | record number
```

Why? Because the same file gets the **same id every time we scan**. And when Windows later tells the watcher "record 12345 on drive C changed," we can find the matching row immediately, with no searching.

![Diagram 8: The ID is two numbers glued together](/diagrams/diagram-08-smart-id.svg)

### Decision 3: build the extras at the end

When we rebuild the whole index, we first *drop* the extra search indexes, load the two million rows in big batches, and then build the extra indexes **once** at the end. Adding rows to an index one at a time is far slower than building it once on a full table.

We also copy over your "how often did I open this file" counts, so a rebuild does not make the app forget your habits.

> **Problem → Fix: running out of disk space.**
> Rebuilding the index briefly needs room for the old index, the new one, and the search tables, about three times the current size (with a floor of 300 MB). If the drive is too full, the old version of the app would just fail with a confusing error. Now we check the free space first, give a clear "disk full" message, and let you **move the index to another drive**. The index still covers all your drives; only the one file moves. The uninstaller knows where to find a moved index so it can clean up.

---

## 6. How we find "any part of a name"

You type `voice` and expect to find `Q3 voicemail notes.docx` and `invoice_2024.pdf`. That is a **substring search**: the letters can be anywhere in the name.

Normal database search is good at "starts with" but bad at "contains." Scanning every name for the letters would take too long on millions of rows.

### Trigrams

The trick is the **trigram index**. A trigram is every group of three letters in a row. The name `invoice` becomes:

```
inv, nvo, voi, oic, ice
```

The database stores, for each trigram, the list of files that contain it. When you type `voice`, it breaks your search into `voi`, `oic`, `ice`, and finds files that contain all three. That is a fast lookup instead of a slow scan.

Several words work too: `invoice 2024` finds names that contain *both* words.

We also set it up so the search table does **not copy the names**. It just points back to the main table, so names are stored once.

![Diagram 9: Trigrams](/diagrams/diagram-09-trigrams.svg)

One small catch: a trigram needs three letters, so one- or two-letter searches (like `a` or `ab`) can't use it. For those we keep a simple second index that answers "starts with these letters" instantly. Scanning every name for a one-letter match on a million files took about half a second, which is too slow for search-as-you-type, so short searches match the start of a name.

---

## 7. How we decide the order of results

Finding the files is half the job. Showing the right one *first* is the other half. When you type `chrome`, you want the app, not a random PDF with "chrome" in its name.

Our order, from best to worst:

1. **Kind.** Exact matches and shortcuts that begin with your text, then apps, then other shortcuts and folders, then everything else.
2. **Exact name.** `resume` ranks `Resume.pdf` above `resume.tar.gz`.
3. **What you open.** Files you open most, and most recently, rise to the top.
4. **Where your text appears.** Starting the name beats starting a word inside it.
5. **Shorter names** beat longer ones.

![Diagram 10: The ranking ladder](/diagrams/diagram-10-ranking-ladder.svg)

### Why ranking lives in Go, not in the database

![Diagram 11: Keep only the best N](/diagrams/diagram-11-min-heap.svg)

> **Problem → Fix: the ranking was the slowest part of searching.**
> At first we asked SQLite to sort the results with `ORDER BY`. But to sort, SQLite ran about a dozen text comparisons on *every* match, even though we only needed the top few. For a common word that matches thousands of files, most of the search time was spent ranking things we were about to throw away.
>
> The fix: SQLite only *finds* matches, handing back the minimum information. Our Go code then ranks them using a small structure that keeps only the best N seen so far (a "heap"). A new match is compared with the worst one we're keeping. If it's not better, it's dropped immediately. We read the extra details (size, date) only for the final winners.

---

## 8. The admin problem, and how we kept it safe

Reading the $MFT needs **administrator rights**. That creates a real design question: how do you use admin power without making the whole app dangerous?

### The risky version

The index file lives in your own user folder. Anything running as *you* can change files there. Imagine this:

1. An admin-level indexer is about to write to `index.db`.
2. A program running as you (maybe malware) replaces `index.db` with a link pointing at an important system file.
3. The admin-level indexer writes into the system file. That is damage done with admin power.

![Diagram 12: The risky version vs our version](/diagrams/diagram-12-admin-isolation.svg)

### Our version

We split the work:

- The **elevated indexer** can only open the *drives*. It opens no other file and writes nothing to disk.
- It sends everything it finds through a private **named pipe** to the normal (non-admin) search helper.
- The **search helper**, running as you, is the only one that writes the database.

So the powerful program has nothing dangerous to write to, and the program that writes files has no special power.

More details that make this safer:

- The pipe only accepts a connection from this machine, only one instance, and the elevated side connects in "identification only" mode: the helper can see *who* connected but cannot act *as* them.
- Messages going to the elevated side use JSON, not Go's "gob" format. Gob is not designed for input you cannot fully trust, and we don't want the admin side to parse anything risky.
- While a full index is running, the helper holds a lock file so the watcher knows to wait.
- If you say **No** to the permission prompt, you get a clear "administrator permission was declined" message, not a mysterious failure.

---

## 9. Staying up to date: the file watcher

After the first index, your files keep changing: downloads, saves, renames, deletes. We don't want to re-scan the drive. We also don't want to check the disk every few seconds, since that wastes power.

### Asking Windows to tell us

Windows has a feature for this: `ReadDirectoryChangesW`. We say "tell me when anything changes on this drive," then go to sleep. Windows wakes us when something happens. Between changes, the watcher uses **no processor at all**.

![Diagram 13: Events to dirty paths to the real disk](/diagrams/diagram-13-file-watcher.svg)

### The dirty-path idea

Here is a subtle problem. You rename a file, then delete another, then create a new one with the old name, all in half a second. The events can arrive in a confusing order. If we try to apply them one by one, we can end up wrong.

> **Problem → Fix: events arrive out of order.**
> We stopped trusting the *order* of events. An event now only does one thing: it marks a path as **"dirty"**. After a short pause (2 seconds), we go through the dirty paths and look at the **real disk** for each one:
> - It exists → add it or update it in the index.
> - It does not exist → remove it from the index.
>
> Rename, delete and re-create in any order all land on the right answer, because we look at the final truth instead of replaying history.

---

## 10. Catching up on what happened while the app was closed

The watcher only hears about changes while it is running. If your computer was off, or the app was closed, those changes never reach it.

So at start-up, the watcher compares the index to the disk. Doing this file by file would be as slow as a full scan. We use a shortcut:

> Whenever a file is added, deleted or renamed inside a folder, Windows updates that **folder's** "last modified" time.

So we only look at folders. If a folder's time matches what the index remembers, **nothing inside it changed, and we never list its files.** Only folders with a new time get a closer look. The check runs at low priority so it never slows down what you are doing.

![Diagram 14: Folder times for catching up](/diagrams/diagram-14-mtime-pruning.svg)

---

## 11. Using almost no memory

A background app that quietly uses hundreds of megabytes is a bad app. We treated memory as a feature.

![Diagram 15: What happens when the window hides](/diagrams/diagram-15-memory-trim.svg)

Here is what we measured on a release build with a 213,000-file index:

| Situation | Memory |
|---|---|
| Sitting in the background | about 9–17 MB |
| Searching with previews showing | about 105 MB |

How we got there:

1. **Give memory back when hidden.** When you close the search window, the app tells the Go helper to "trim." It forces Go to release its free memory to Windows, and tells Windows it can drop the pages it won't need until the next search. Touching them again later is cheap.
2. **Small database cache, big memory map.** SQLite normally keeps its own cache. Instead, we keep that cache small (4 MB) and read the index through a **memory-mapped file**. The pages Windows keeps for that are shared, are given back when other programs need the RAM, and are still warm the next time you search.
3. **Few connections.** Each database connection has its own cache, so we allow only two.
4. **Sleeping helpers.** The watcher closes the index after 30 quiet seconds.

> **Problem → Fix: PDF previews were the biggest single memory cost.**
> Measuring the installed app showed that drawing a PDF page pulled a graphics driver into our process and cost about 100 MB that only came back after a restart. Fix: we now draw PDF pages with Windows' **software** renderer (WARP), which avoids loading that driver. After previewing ten PDFs, the shell's own memory stayed tiny, and total memory with ten PDFs dropped from about 124 MB to 86 MB. We also made sure memory is trimmed again after the background text-in-images pass.

---

## 12. How the pieces talk to each other

The app (Rust) and the search helper (Go) are separate programs. They need a way to chat.

We chose the simplest thing that works: **one line of JSON per message**, over the helper's standard input and output.

```
→ {"id":"42","type":"search","query":"invoice 2024","limit":10}
← {"id":"42","type":"search","status":"ok","results":[ ... ]}
```

![Diagram 17: Request and reply with ids](/diagrams/diagram-17-ndjson-protocol.svg)

Each request has an `id`, and the answer repeats it. That way the app can have many questions open at once and match each reply to the right one.

Messages include `search`, `content` (search inside files), `open` (you opened something, so remember it), `status`, `reindex`, and `trim`. The helper can also send news without being asked, like "indexing is 40% done."

Errors have a machine-friendly **code** (like `admin_denied`, `disk_full`, `busy`) so the interface can show the right help instead of a raw error message.

![Diagram 18: Cancelling the old search](/diagrams/diagram-18-query-cancellation.svg)

> **Problem → Fix: old answers showing up late.**
> You type `inv`, pause, and a search starts. You keep typing and now it's `invoice`. The old search must not finish later and replace the newer results. Each new search **cancels the previous one in the middle of its query** (the helper tells the database to stop), and the old one answers with a `superseded` code which the app ignores. Search-as-you-type feels smooth because we never queue behind work nobody wants.

---

## 13. The Rust shell: windows, shortcuts and previews

The app you see is the shell. Its jobs:

- **A window that appears out of nowhere.** It has no title bar, a transparent background, always stays on top, doesn't show in the taskbar, and is created hidden. Alt+S just shows it.
- **Global shortcuts.** You can change Alt+S to any combination.
- **One copy only.** Starting the app a second time brings up the first.
- **Icons, thumbnails and previews.** It asks Windows for file icons and photo thumbnails, draws PDF pages, and even shows **Word documents without Office installed**. A `.docx` is just a zip of XML files, so we read enough of the text to show the first page.
- **Settings and first-run setup.** Each in its own window with its own limited permissions.

Some Windows surprises came up, and each taught us something.

![Diagram 19: The Job Object](/diagrams/diagram-19-job-object.svg)

> **Problem → Fix: helper programs outliving the app.**
> If the app is closed normally, it stops the helpers. But if it is killed (Task Manager, the uninstaller, a crash), the helpers kept running and kept their files **locked**. That blocked updates and uninstalls. We now put the helpers in a **Windows Job Object** set to "kill everything when the owner ends." Windows itself guarantees the cleanup, even when we crash.

![Preview](../screenshots/preview.png)

*Screenshot: previews (`docs/screenshots/preview.png`).*

---

## 14. Searching inside files

File *names* are in our index. What about words *inside* documents?

We could index every document ourselves. That would use a lot of disk space, take a long time, and copy your private text into yet another place. We chose not to.

Windows already does this. It has its own **Windows Search** service, which indexes the contents of documents. So when you start your search with `\` (you can change the symbol), for example `\ tax notes`, we **ask Windows Search** and then merge the answer with what we know.

- Nothing extra is stored. Nothing leaves your computer.
- For each result, we add what our index knows (so your most-opened files still rank high).
- If a result isn't in our index yet, we check it on disk instead.
- You choose which folders Windows indexes, from our settings.

![Diagram 20: Content search](/diagrams/diagram-20-content-search.svg)

Smaller details:

- Windows Search is accessed through COM, and COM objects belong to the thread that made them. So we run these queries on **one dedicated thread** and keep the connection open for the next query.
- A search that is cancelled returns immediately, though a query already sent to Windows finishes and its answer is thrown away.
- Your words are cleaned before building the query, so odd characters can't break it.
- Results are read in a single call instead of row-by-row, which is much faster through COM.

---

## 15. Finding text in pictures (OCR)

Your screenshots and photos of notes are full of words your computer can't normally search. Windows includes its own text recognition (OCR). We can use it to read those words so that `\ elasticity` finds the screenshot of your physics notes.

![Diagram 21: The OCR pipeline](/diagrams/diagram-21-ocr-pipeline.svg)

Some design choices:

- **It's optional.** It's off until you turn it on, during setup or later in settings.
- **You choose the folders.** By default: Desktop, Documents, Pictures and Downloads.
- **Separate storage.** The words are saved in their own file, `images.db`, apart from the main index. If you decide you don't want it, **delete it from settings and all the space comes back at once.**
- **Gentle.** It waits 30 seconds after start-up so it doesn't compete with your first search, runs again every hour, reads each image only once, and hands text to the helper in small batches (every 16 images or 2 seconds) so a search finds new text soon and quitting midway loses little.
- **Uses Windows' own engine.** Everything stays local.

---

## 16. Web search and AI answers with your own key

Better Search can also search the web or ask an AI. It is built on one rule: **bring your own key.**

- Type `/` (changeable) to search the web. Without any key, it simply opens your chosen search engine (Google, Bing, DuckDuckGo, Brave, or a custom address) in your chosen browser. It can also jump straight to Google AI Mode, ChatGPT, Claude or Perplexity as a question.
- If you add your own API key for a search provider (Exa, Firecrawl, TinyFish or Context.dev), results appear **inside** the search window.
- You can connect AI providers, including models running on your own machine (Ollama, LM Studio), and watch the answer stream in word by word.

![Web results inside the search window](../screenshots/web-search.png)

*Screenshot: web results in the search window (`docs/screenshots/web-search.png`).*

![Diagram 22: Where keys live](/diagrams/diagram-22-credential-vault.svg)

We have no server. We never see your keys or questions.

> **Problem → Fix: where to keep secret keys.**
> Two obvious places were wrong: the settings file (it's plain text, and the indexer reads it too) and the web page (code running in a browser view is the wrong place for secrets). Instead, keys are stored in **Windows Credential Manager**. The settings page hands over a key *once* to be saved, and after that the page only ever learns "a key exists." Every request to a provider is made from the Rust side.

Settings are also written carefully: to a temporary file first, then swapped in, so the indexer (which reads the same file) never sees half of it.

---

## 17. Small features: calculator, links and Snap mode

### Calculator

Start or end with `=` and type math: `=12*4`, or `=0.1+0.2` (which correctly gives `0.3`, not `0.30000000000000004`). It also understands units and percentages, runs fully offline, and Enter copies the answer.

### Links

Type an address like `github.com` and Better Search offers to open it in your browser.

### Prefix symbols

`=`, `/` and `\` are the special starters. They are symbols on purpose, so they can't swallow ordinary file searches. You can change `/` and `\` in settings.

![Diagram 23: Snap layouts](/diagrams/diagram-23-snap-layouts.svg)

### Snap mode

Press **Alt+W** to arrange your open windows. Pick a layout (halves, a half and two quarters, two-thirds and a third, quarters). Choose a window for each spot, press Ctrl+Enter, and they snap into place. You can even type to pick an app or file for a spot: it's launched and its window goes there. Windows fill the screen the search opened on, without covering the taskbar.

Honest limitation: **elevated (admin) programs can't be moved** by a normal program, so those stay where they are. We say so instead of failing quietly. Windows that closed meanwhile, or apps that never showed a window within 15 seconds, are skipped.

---

## 18. Security and privacy

We tried to keep this simple:

- **Everything stays on your computer.** The only exception is web search and AI, and those only work after *you* add your own key.
- **The web page is locked down.** The window's content policy only allows its own files and the app's internal channel. It cannot load scripts from the internet.
- **Each window has only the permissions it needs.** The search window, settings and first-run setup each have their own small list.
- **The admin part is tiny.** It reads drives and nothing else (section 8).
- **Keys never reach the page.** They live in Credential Manager (section 16).
- **Updates are signed.** The app checks a signature before installing an update.
- **No tracking.** There is a plain-language [privacy policy](../../PRIVACY.md).

![Diagram 24: Security layers](/diagrams/diagram-24-security-layers.svg)

---

## 19. Building, releasing and updating

Shipping software is part of the architecture too.

- **Installer.** A standard Windows installer (NSIS). There is also a configuration for the Microsoft Store.
- **Automated releases.** We write commit messages in a set style (`feat:`, `fix:`). A tool called **release-please** reads them, works out the next version number, and writes the changelog. When we merge its pull request, a build runs on Windows, creates the installer, and attaches it to the release, along with a small file the app uses to find updates.
- **Automatic updates.** The app checks once a day, verifies the signature, and offers the update.
- **Pinned build steps.** The build uses exact, pinned versions of its tools, and Dependabot keeps them fresh.

![Diagram 25: The release pipeline](/diagrams/diagram-25-release-pipeline.svg)

> **Problem → Fix (version 0.4.1): updates failing because of antivirus.**
> The installer asks Windows "does anything have the app's files open?" and gives up if the answer is yes. Some antivirus programs (McAfee is one) keep a "scanning" handle open on our exe, and can't be closed. The update then failed with "Failed to kill."
> Those scanning handles still allow **deleting** a file. So now, before the installer's check, our install hook stops the helper programs, then deletes the old programs in a retry loop, waiting for killed ones to finish exiting (`taskkill` returns before they truly have). With no file left to ask about, the check passes, and the new version is put in place.

![Diagram 26: The antivirus install problem, step by step](/diagrams/diagram-26-antivirus-lock.svg)

---

## 20. Testing and speed

A lot of this is easy to get wrong, so much of it has tests:

- The MFT scanner, including the fragmented drive case that bit us.
- Ranking order, including tricky ones like `resume.tar.gz`.
- The database and its change rules (renames, moves, loops).
- The watcher's apply logic.
- The exclusion rules, the search and content queries, and the Windows Search query builder.
- Benchmarks for indexing and search, so a "faster" change is proven rather than guessed.

We also test the **installed** app, the real thing, not only the development build: press the shortcut, type, open results, and measure memory by adding up the app and all its WebView2 helper processes. That is how we found the PDF memory cost in section 11: no unit test would have shown it.



Final numbers on a release build with 213,000 files:

| | Result |
|---|---|
| Memory in the background | 9–17 MB |
| Memory while searching (with previews) | about 105 MB |
| Alt+S until the window shows | about 30 ms |
| Typing until results show | 120–170 ms (including a deliberate 100 ms pause while you type) |
| Full index of a drive (2 million records) | about 10 seconds |

That 100 ms pause is on purpose. If we searched on every single keystroke, most searches would be thrown away a moment later. Waiting a tiny bit means fewer wasted searches and smoother typing.

---

## 21. What we'd do differently

- **Test on messy real drives earlier.** The fragmented-$MFT bug only appears on drives in a particular state. Real, messy data finds bugs that tidy test data hides.
- **Measure memory from day one.** The biggest memory costs (a graphics driver, forgotten images) weren't in our own code, and we'd only found them by measuring the whole process tree.
- **Put powerful things in tiny programs.** Splitting the admin work into its own program cost a little complexity and bought a lot of safety.
- **Prefer "look at the truth" over "replay the history."** The watcher got simpler *and* more correct when it stopped trusting event order.
- **Windows-only for now.** NTFS and the $MFT are why it's fast, and also why it's Windows-only.

## Closing

The speed of Better Search comes from a few simple ideas, repeated everywhere:

1. **Do the slow work once, ahead of time**, and keep it in an index.
2. **Never touch the disk during a search.**
3. **Give each piece one small job**, and keep dangerous power in the smallest piece possible.
4. **Do nothing when nothing is happening.**
5. **Look at the real thing** instead of trusting a story about what happened (the watcher checks the disk, not the event order).

The code is open at [github.com/atharv-rem/better-search](https://github.com/atharv-rem/better-search). If you try it and something is slow, wrong, or missing from your results, we'd like to hear about it.
