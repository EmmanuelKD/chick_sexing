# Shape categories study: human experiment (Next.js + Google Sheet)

The human version of the AI experiment. Participants see **the exact same block images** the AI saw
(`public/blocks/`, copied from `protocol/blocks/`), with the same rules, 4 rounds of 10 shapes,
correct answers after each round, and the same final question ("state the rule").

Results go straight into a Google Sheet. Setup takes about 20 minutes and you only do it once.

---

## 1. Create the Google Sheet and the save script (about 5 min)

1. Create a new Google Sheet, e.g. **"Category study data"**.
2. Click **Extensions → Apps Script**. Delete what's there and paste in all of `google-apps-script/Code.gs`.
3. On the `const TOKEN = ...` line, replace `change-me-to-a-long-random-string` with your own long random text
   (e.g. `cogsci-7f3k29xq81mzp`). Keep it; you need it in step 3.
4. Click **Deploy → New deployment**, click the gear icon, and choose **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Click **Deploy**, then **Authorize access**. Google will warn that the app isn't verified, because it's your own script:
   click **Advanced → Go to (project name) → Allow**.
6. Copy the **Web app URL** (it ends in `/exec`).

The tabs `sessions`, `blocks`, `trials` and `statements` are created automatically when the first data arrives.

> If you change `Code.gs` later, use **Deploy → Manage deployments → Edit (pencil) → Version: New version**.
> Otherwise the old code keeps running.

## 2. Put the code on GitHub (about 5 min)

Create a new (private is fine) GitHub repository and upload this whole `category-experiment` folder,
without `node_modules` and `.next`.

## 3. Deploy on Vercel (free, about 5 min)

1. Go to vercel.com, sign in with GitHub, click **Add New → Project** and import the repository.
2. Under **Environment Variables**, add:
   - `SHEETS_WEBAPP_URL` = the Web app URL from step 1
   - `SHEETS_TOKEN` = the same token you put in `Code.gs`
3. Click **Deploy**. You get a link like `https://category-experiment-xyz.vercel.app`.

## 4. Test it yourself before real participants

Open `https://<your-app>.vercel.app/?p=E99`, do the whole study, and check that rows appear in the Sheet.
Then delete those test rows (keep row 1, the headers).

## 5. Send participants their link

Each person gets their own code in the link:

| Condition | Links |
|---|---|
| Examples only | `…/?p=E1`, `…/?p=E2`, … `…/?p=E8` |
| Rule given up front | `…/?p=R1`, `…/?p=R2`, … `…/?p=R8` |

- **Give each code to one person only**, and alternate (E1, R1, E2, R2, …) so the groups fill up evenly.
- The order of the 3 rules is counterbalanced by the code number (6 orders, repeating). E1 and R1 get the same order,
  E2 and R2 the same, and so on, so the two conditions stay matched. Codes 1–6 cover every order once.
- It works on a phone, but a laptop or tablet is easier because the shape numbers are bigger.
- If saving fails, the last screen offers a download (`participant_E3.json`). Ask the person to send it to you.

## What gets saved

| Tab | One row per | Key columns |
|---|---|---|
| `blocks` | round | participant, condition, rule, rulePosition (1–3), block (1–4), correct (0–10), rtMs (time for the round) |
| `trials` | shape | stimulusId, response, correctAnswer, isCorrect |
| `statements` | part | the rule the person wrote |
| `sessions` | start / finish | browser, rule order |

No names or emails are collected.

## Run it on your own computer (optional)

```bash
npm install
cp .env.example .env.local     # then fill in the two values
npm run dev                    # open http://localhost:3000/?p=E1
```

## Differences from the AI procedure (mention these when presenting)

- The AI did each rule in a **fresh session**. Humans do all 3 rules **in a row**, which is why the order is counterbalanced.
- After each round, humans see the correct answers next to their own (✓/✗). The AI got the correct answers as text,
  with its own answers still in its context.
- The app also records **time per round**, which the AI data doesn't have.
# chick_sexing
