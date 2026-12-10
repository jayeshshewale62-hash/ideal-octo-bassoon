#!/usr/bin/env python3
"""
Creator outreach sender for Don't Let It Die. Sends the drafts in drafts.csv through your Gmail
account, a small batch a day, and records every attempt in outreach_log.csv so no address is
ever emailed twice, however often you run it. Needs only Python 3.9+ (no packages).

  python3 send.py --preview 5          show the next 5 emails exactly as they'd go out (sends nothing)
  python3 send.py                      send today's batch (25-40, 45-90 s apart)
  python3 send.py --bounces            find bounce notices in your inbox and mark those addresses bounced
  python3 send.py --opt-out a@b.com    someone replied "no": never email them (or follow up)
  python3 send.py --status             counts of sent / skipped / bounced / opted out / left to send

Settings come from environment variables (or a file named .env next to this script):
  GMAIL_ADDRESS        you@gmail.com
  GMAIL_APP_PASSWORD   16-character app password (Google Account > Security > App passwords)
  SENDER_NAME          your name, as it appears in the From line and the sign-off
  MAILING_ADDRESS      your postal address (required by anti-spam law; a PO box is fine)
"""
import argparse, csv, imaplib, os, random, re, smtplib, ssl, sys, time
from datetime import datetime, timezone
from email import message_from_bytes
from email.message import EmailMessage
from email.utils import formataddr, formatdate, make_msgid
from pathlib import Path

HERE = Path(__file__).resolve().parent
DRAFTS = HERE / "drafts.csv"
LOG = HERE / "outreach_log.csv"
LOG_FIELDS = ["Prospect ID", "Email Address", "Status", "Timestamp", "Message ID"]
# Statuses that mean "never send to this address again".
FINAL = {"sent", "skipped", "bounced", "opted-out", "failed"}
DAILY_MIN, DAILY_MAX = 25, 40
DELAY_MIN, DELAY_MAX = 45, 90


def load_env():
    f = HERE / ".env"
    if f.exists():
        for line in f.read_text(encoding="utf-8").splitlines():
            m = re.match(r"^\s*([A-Z_]+)\s*=\s*(.*?)\s*$", line)
            if m and m.group(1) not in os.environ:
                os.environ[m.group(1)] = m.group(2).strip('"').strip("'")


def setting(name, required=True):
    v = os.environ.get(name, "").strip()
    if required and (not v or v.startswith("[")):
        sys.exit(f"Missing setting {name}. Put it in {HERE / '.env'} (see the top of send.py).")
    return v


def now_iso():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def read_log():
    if not LOG.exists():
        return []
    with LOG.open(newline="", encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


def log(pid, email, status, message_id=""):
    """Appends one line and flushes it to disk straight away."""
    new = not LOG.exists()
    with LOG.open("a", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=LOG_FIELDS)
        if new:
            w.writeheader()
        w.writerow({"Prospect ID": pid, "Email Address": email.lower(), "Status": status,
                    "Timestamp": now_iso(), "Message ID": message_id})
        fh.flush()
        os.fsync(fh.fileno())


def done_addresses():
    return {r["Email Address"].lower() for r in read_log() if r["Status"] in FINAL}


def read_drafts():
    if not DRAFTS.exists():
        sys.exit(f"Can't find {DRAFTS}. Put drafts.csv in the same folder as send.py.")
    with DRAFTS.open(newline="", encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


def render(body, name, address):
    return body.replace("[YOUR_NAME]", name).replace("[YOUR_MAILING_ADDRESS]", address)


def log_skips(drafts):
    """Rows marked to skip (Wave 1, Germany) are logged once as skipped."""
    done = done_addresses()
    for d in drafts:
        if d["Skip"] and d["Email Address"].lower() not in done:
            log(d["Prospect ID"], d["Email Address"], "skipped")


def queue(drafts):
    done = done_addresses()
    seen, out = set(), []
    for d in drafts:
        e = d["Email Address"].strip().lower()
        if d["Skip"] or e in done or e in seen:
            continue
        seen.add(e)
        out.append(d)
    return out


def sent_today():
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    return sum(1 for r in read_log() if r["Status"] == "sent" and r["Timestamp"].startswith(today))


def build(d, sender, name, address):
    msg = EmailMessage()
    msg["From"] = formataddr((name, sender))
    msg["To"] = d["Email Address"]
    msg["Subject"] = d["Subject"]
    msg["Date"] = formatdate(localtime=True)
    msg["Message-ID"] = make_msgid(domain=sender.split("@")[-1])
    msg["List-Unsubscribe"] = f"<mailto:{sender}?subject=unsubscribe>"
    msg.set_content(render(d["Body"], name, address))  # plain text, UTF-8
    return msg


def send_one(msg, sender, password, host, port, use_ssl):
    if use_ssl:
        with smtplib.SMTP_SSL(host, port, context=ssl.create_default_context(), timeout=60) as s:
            s.login(sender, password)
            s.send_message(msg)
    else:  # only for local testing
        with smtplib.SMTP(host, port, timeout=60) as s:
            s.send_message(msg)


def cmd_send(args):
    sender, password = setting("GMAIL_ADDRESS"), setting("GMAIL_APP_PASSWORD", required=not args.test_smtp)
    name, address = setting("SENDER_NAME"), setting("MAILING_ADDRESS")
    drafts = read_drafts()
    log_skips(drafts)
    todo = queue(drafts)
    if not todo:
        print("Everyone has been emailed. Nothing left to send.")
        return
    target = args.batch or random.randint(DAILY_MIN, DAILY_MAX)
    already = sent_today()
    allowed = max(0, min(target, DAILY_MAX) - already)
    if allowed == 0:
        print(f"Already sent {already} today. Daily limit reached; run again tomorrow.")
        return
    batch = todo[:allowed]
    host, port, use_ssl = ("smtp.gmail.com", 465, True)
    if args.test_smtp:
        h, p = args.test_smtp.split(":")
        host, port, use_ssl = h, int(p), False
    print(f"Sending {len(batch)} today ({already} already sent today, {len(todo)} left in total).")
    for i, d in enumerate(batch, 1):
        msg = build(d, sender, name, address)
        try:
            send_one(msg, sender, password, host, port, use_ssl)
        except smtplib.SMTPAuthenticationError:
            sys.exit("Gmail refused the login. Check GMAIL_ADDRESS and GMAIL_APP_PASSWORD. Nothing was logged as sent.")
        except smtplib.SMTPRecipientsRefused as e:
            log(d["Prospect ID"], d["Email Address"], "failed")
            print(f"  [{i}/{len(batch)}] FAILED (address refused) {d['Email Address']}: {e.recipients}")
            continue
        except (smtplib.SMTPException, OSError) as e:
            # Network or server trouble: stop, log it, and try this address again next run.
            log(d["Prospect ID"], d["Email Address"], "error-will-retry")
            sys.exit(f"  [{i}/{len(batch)}] Stopped: {e}. Run again later; this address will be retried.")
        log(d["Prospect ID"], d["Email Address"], "sent", msg["Message-ID"])
        print(f"  [{i}/{len(batch)}] sent to {d['Email Address']}")
        if i < len(batch):
            wait = random.uniform(args.delay_min, args.delay_max)
            print(f"      waiting {wait:.0f} s…")
            time.sleep(wait)
    print("Done for today.")


def cmd_preview(args):
    name = os.environ.get("SENDER_NAME") or "[YOUR_NAME]"
    address = os.environ.get("MAILING_ADDRESS") or "[YOUR_MAILING_ADDRESS]"
    for d in queue(read_drafts())[: args.preview]:
        print("=" * 70)
        print(f"To: {d['Email Address']}\nSubject: {d['Subject']}\n")
        print(render(d["Body"], name, address))
    print("=" * 70)


def cmd_bounces(args):
    sender, password = setting("GMAIL_ADDRESS"), setting("GMAIL_APP_PASSWORD")
    sent = {r["Email Address"].lower(): r["Prospect ID"] for r in read_log() if r["Status"] == "sent"}
    already = {r["Email Address"].lower() for r in read_log() if r["Status"] == "bounced"}
    imap = imaplib.IMAP4_SSL("imap.gmail.com")
    imap.login(sender, password)
    imap.select("INBOX", readonly=True)
    _, ids = imap.search(None, '(FROM "mailer-daemon")')
    found = 0
    for mid in ids[0].split():
        _, data = imap.fetch(mid, "(RFC822)")
        m = message_from_bytes(data[0][1])
        addrs = set(re.findall(r"[\w.+-]+@[\w-]+\.[\w.-]+", m.get("X-Failed-Recipients", "")))
        if not addrs:  # fall back to scanning the bounce text for addresses we emailed
            text = m.as_string().lower()
            addrs = {a for a in sent if a in text}
        for a in {x.lower() for x in addrs}:
            if a in sent and a not in already:
                log(sent[a], a, "bounced")
                already.add(a)
                found += 1
                print(f"  bounced: {a}")
    imap.logout()
    print(f"{found} new bounce(s) marked.")


def cmd_opt_out(args):
    e = args.opt_out.strip().lower()
    pid = next((d["Prospect ID"] for d in read_drafts() if d["Email Address"].lower() == e), "")
    log(pid, e, "opted-out")
    print(f"{e} will never be emailed again.")


def cmd_status(args):
    drafts = read_drafts()
    latest = {}
    for r in read_log():
        latest[r["Email Address"].lower()] = r["Status"]
    counts = {}
    for s in latest.values():
        counts[s] = counts.get(s, 0) + 1
    print("Log:", ", ".join(f"{k}: {v}" for k, v in sorted(counts.items())) or "empty")
    print(f"Left to send: {len(queue(drafts))}  ·  sent today: {sent_today()}")


def main():
    load_env()
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--preview", type=int, metavar="N", help="show the next N emails; send nothing")
    ap.add_argument("--bounces", action="store_true", help="mark bounced addresses from Gmail bounce notices")
    ap.add_argument("--opt-out", metavar="EMAIL", help="never email this address")
    ap.add_argument("--status", action="store_true", help="show progress")
    ap.add_argument("--batch", type=int, help=f"emails to send today (default: random {DAILY_MIN}-{DAILY_MAX}, never above {DAILY_MAX}/day)")
    ap.add_argument("--delay-min", type=float, default=DELAY_MIN, help=argparse.SUPPRESS)
    ap.add_argument("--delay-max", type=float, default=DELAY_MAX, help=argparse.SUPPRESS)
    ap.add_argument("--test-smtp", metavar="HOST:PORT", help=argparse.SUPPRESS)  # local testing only
    args = ap.parse_args()
    if args.preview:
        cmd_preview(args)
    elif args.bounces:
        cmd_bounces(args)
    elif args.opt_out:
        cmd_opt_out(args)
    elif args.status:
        cmd_status(args)
    else:
        cmd_send(args)


if __name__ == "__main__":
    main()
