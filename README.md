# Intelligence Test Platform

A static, client-side platform with 10 self-assessment cognitive tests. Test answers stay in the browser; participants can optionally submit their name, device location, and completed result to the linked Google Sheet.

## Run it

Open `index.html` in a browser, or serve the folder:

```
npm start        # same as: npx serve -l 8080
```

`.vscode/launch.json` opens Chrome at `http://localhost:8080`, so start the server with the command above before using that launch configuration.

## Connect the results spreadsheet

The results page offers an optional submission form for the spreadsheet. The name field supports browser autofill, but participants can also type their name. Location is requested only after they click **Use my location** and allow the browser permission prompt; the sheet stores latitude, longitude, and reported accuracy (not a city name). The participant must check the consent box and submit. Test answers are never sent.

To connect it:

1. Open the spreadsheet and choose **Extensions → Apps Script**.
2. Replace the editor contents with [`integrations/google-sheets/Code.gs`](integrations/google-sheets/Code.gs), save, and run `setupSheet()` once. Approve the requested spreadsheet access. This creates a `Test Results` tab with the expected columns.
3. Choose **Deploy → New deployment → Web app**. Set **Execute as** to yourself and choose **Anyone** for access, then deploy and copy the web app URL ending in `/exec`.
4. Paste that URL into `SHEETS_WEB_APP_URL` near the top of `script.js`, then publish the updated site. This repository's spreadsheet deployment is already configured there.

The web app must be accessible to unauthenticated visitors for the static site to submit results. The endpoint validates fields and suppresses duplicate submission IDs, but it is public and can be targeted with fabricated rows; only deploy it if that tradeoff is acceptable. Google Apps Script does not provide this page a readable delivery receipt, so after submission the page asks participants to verify the row in the sheet. Precise location data is sensitive; share the spreadsheet only with people who should see it.

## The tests

| Test | Questions | Time | What it measures | Scoring |
| --- | --- | --- | --- | --- |
| **Intelligence (IQ)** | 30 | 20 min | Logical, numerical, verbal and spatial reasoning | Estimated IQ, with an *estimated* percentile |
| **Memory** | 15 | 8 min | Short-term, working and visual memory. Each item is shown for a few seconds, then hidden before the question | Percentage |
| **Critical Thinking** | 20 | 15 min | Analysing arguments, drawing inferences, evaluating evidence | Percentage |
| **Learning Ability** | 20 | 12 min | Learning a rule from the question, then applying it | Percentage |
| **Creativity** | 15 | 10 min | Word-association puzzles plus originality-graded questions | Percentage, partial credit on graded items |
| **Problem-Solving Ability** | 18 | 14 min | Diagnosing problems, generating solutions, checking them | Percentage |
| **Attention and Focus** | 20 | 10 min | Counting, scanning and filtering | Percentage; accuracy plus speed |
| **Emotional Intelligence** | 20 | 14 min | Scenario responses on self-awareness, empathy and relationships | Percentage, partial credit |
| **Decision-Making** | 20 | 13 min | Expected value, decision biases and judgment scenarios | Percentage, partial credit on judgment items |
| **Processing Speed** | 30 | 5 min | Quick comparisons and arithmetic, each answer timed | Percentage; accuracy plus speed |

Each run draws a random, category-balanced set from a larger bank (at least 1.5x the number asked), so repeat attempts differ.

### Scoring

- Questions are weighted by difficulty (1, 1.5 or 2).
- **Scenario items** (Emotional Intelligence, Decision-Making judgment, Creativity) give full credit for the best option and partial credit for defensible ones.
- **Speed tests** (Attention, Processing Speed) award 60% of an item's points for a correct answer and up to 40% for answering within a target time, which grows with difficulty.
- **Only the IQ test shows a percentile**, and it is an estimate that assumes scores follow a normal distribution with an invented mean and spread (`norm` in `tests.js`). There is no participant data behind it. The other tests report a percentage score only. The spread is set so that a perfect run reaches 160 and the assumed average (55% of the weighted points) is 100; each question moves the estimate by roughly 4 to 5 points.

### Taking a test

- There is no Next button: picking an answer (click, tap, or Enter/Space) moves to the next question after a short pause, and tapping a different option during the pause changes the answer. The pause is not counted in speed scoring.
- **Previous** works on every test, so you can go back and change an answer; tap any option there to move on again. **Skip** leaves an unanswered question blank and keeps an answer you already gave.
- IQ, Critical Thinking, Learning, Creativity, Problem-Solving, Emotional Intelligence and Decision-Making also show a question map: filled chips are answered, dashed ones were seen and skipped, plain ones are not reached yet. On phones the map is a single row you can swipe. Memory items are still shown only once, even if you go back.
- The last question never ends the test by itself: **Finish test** lights up once it's answered. Finishing with unanswered questions asks for confirmation.
- The browser's (or phone's) **Back** button moves between screens: from a test's intro back to home, from results back to the intro. Pressing Back during a test asks before leaving, like the on-screen arrow.
- Progress is saved in `localStorage`. After a refresh, or after leaving via the back button, **Resume** on the home screen restores the test. The clock keeps running while you are away; if it runs out, the button becomes **See result**. **Finish test** is disabled while a Memory item is being shown.
- The results screen has a **Review your answers** section showing what you chose and the correct answer.
- **Share link** creates a link to a read-only copy of the result, using the phone's share sheet where available and copying the link otherwise. The result is packed into the URL hash (`#r=...`), so it works on any static host and no server sees it. Anyone can edit a link, so shared scores are self-reported. The link carries the score, category breakdown and stats, but not the answers, so the review section isn't included.
- **Save image** draws a 1080x1350 result card (in the current theme) with the site address at the bottom. It downloads as a PNG; on phones it opens the share sheet so it can go straight to the photo gallery.
- The **Pass it on** tab on the right edge shares the plain site link. It hides during a test.
- Your last scores for each test are kept in this browser and shown on the test's start screen. Use **Clear history** to remove them.
- A toggle switches between a warm parchment light theme (default) and a deep ember dark theme.

## Project layout

- `index.html`: markup for the home, info, test and results screens.
- `tests.js`: test definitions (`TESTS`, keyed by id): question count, time limit, categories, scoring options.
- `questions.js`: the question banks, exposed as `QUESTION_BANKS[testId]`. The format is documented at the top of the file.
- `script.js`: test flow, timer, scoring, saved progress, history, theme.
- `style.css`: styling for both themes.
- `scripts/check.js`: validation script (below).

## Checking the content

```
npm run check    # or: node scripts/check.js
```

The script verifies that every test id matches its key and has a bank, that each bank is large enough (overall and per category), that categories match `tests.js`, that every answer index and score list is valid, that options are unique, that each element `script.js` looks up exists in `index.html`, and that this README mentions all tests. It cannot tell whether an answer is *correct*, so review keys by hand when you add questions.

### Adding questions

Add an entry to the right array in `questions.js`. Options are shuffled at run time, so the position of the correct option doesn't matter. Run the check afterwards.

## Disclaimer

This is an entertainment / self-assessment tool, not a clinically validated psychometric instrument. It should not be used for diagnosis, employment, education, or any official decision.
