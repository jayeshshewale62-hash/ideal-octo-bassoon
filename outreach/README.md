# Creator outreach

Sends the personalized emails in `drafts.csv` from your own Gmail, 25–40 a day with a random 45–90 second gap,
and logs every attempt to `outreach_log.csv` so nobody is ever emailed twice.

`drafts.csv`, `outreach_log.csv` and `.env` hold people's email addresses and your password, so they are
git-ignored and stay on your computer.

## One-time setup

1. Turn on 2-Step Verification for your Google account, then create an **App password**
   (Google Account → Security → App passwords). Copy the 16 characters.
2. Put `drafts.csv` in this folder.
3. Create a file named `.env` in this folder:
   ```
   GMAIL_ADDRESS=you@gmail.com
   GMAIL_APP_PASSWORD=abcd efgh ijkl mnop
   SENDER_NAME=Your Name
   MAILING_ADDRESS=Your postal address or PO box
   ```

## Every day

```bash
cd outreach
python3 send.py --preview 5    # optional: check the next emails (sends nothing)
python3 send.py                # sends today's batch; leave the window open (about 30–60 minutes)
python3 send.py --bounces      # the next day: mark addresses that bounced
python3 send.py --status       # progress
```

When someone replies "no": `python3 send.py --opt-out their@email.com`.

Rows marked Wave 1 or Germany in `drafts.csv` are logged as `skipped` and never sent.

## Rebuilding the drafts

`python3 draft.py <spreadsheet.xlsx> drafts.csv` (needs `pip install openpyxl`). Addresses already in
`outreach_log.csv` are still never emailed again.
