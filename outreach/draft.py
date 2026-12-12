"""Builds a personalized plain-text email for every row of 'Small Creators Master'."""
import csv, re, sys, openpyxl

XLSX = sys.argv[1]
OUT = sys.argv[2]
SENDER = sys.argv[3] if len(sys.argv) > 3 else "[YOUR_NAME]"
ADDRESS = sys.argv[4] if len(sys.argv) > 4 else "[YOUR_MAILING_ADDRESS]"
URL = "https://dontletitdie.online/"

def greet_name(raw):
    raw = str(raw).strip()
    m = re.match(r"^(.*?)\s*\((.*?)\)\s*$", raw)
    main, paren = (m.group(1), m.group(2)) if m else (raw, "")
    # "frosty nz (Jacob)" -> Jacob; "ALBA (bonjouralba)" -> Alba
    if paren and re.match(r"^[A-Z][a-zà-ÿ]+(\s[A-Z][a-zà-ÿ.]+)*$", paren):
        return paren.split()[0]
    name = re.sub(r"(?i)[_.]?official[_.]?", "", main).strip("_ .@")
    name = re.sub(r"_+", " ", name).strip()
    if name.isupper() and len(name) > 3:
        name = name.title()
    return name or raw

def fmt(platform):
    p = str(platform).split("/")[0].split(",")[0].strip().lower()
    if "twitch" in p or "kick" in p:
        return {"thing": "a stream", "crowd": "your chat", "es": "un stream", "es_crowd": "tu chat"}
    if "youtube" in p:
        return {"thing": "a video", "crowd": "your viewers", "es": "un video", "es_crowd": "tus suscriptores"}
    return {"thing": "a short", "crowd": "your followers", "es": "un short", "es_crowd": "tus seguidores"}

def pitch(angle, f):
    a = angle.lower()
    if a.startswith("un reloj"):
        return None
    if "rally your chat" in a or "live audience challenge" in a:
        return (f"Picture {f['crowd']} deciding live whether to save it or sabotage it. Could be a fun bit for {f['thing']}.")
    if "can your community keep" in a:
        return (f"Could {f['crowd']} keep it alive, or would someone sabotage it the second you look away? Feels like a good challenge for {f['thing']}.")
    if "viral challenge" in a or "sixty minutes" in a:
        return (f"The internet has sixty minutes. I think a reaction to it would land well in {f['thing']}.")
    if "what happens when everyone joins" in a:
        return (f"One clock, one internet: what happens when everyone joins at once? Felt like a perfect fit for {f['thing']}.")
    if "unusual interactive web experiment" in a:
        return (f"It's a weird little web experiment, and I think {f['crowd']} would have opinions about it.")
    return (f"Would {f['crowd']} save it or sabotage it? Felt like a fun idea for {f['thing']}.")

def clean_angle(raw):
    """Drops trailing research notes like "(Short-form challenge / reaction)"; keeps "(or sabotage it)"."""
    a = str(raw or "").strip()
    m = re.search(r"\s*\(([^()]*)\)\s*$", a)
    if m and not m.group(1).lower().startswith("or "):
        a = a[: m.start()].rstrip()
    if a and a[-1] not in ".?!":
        a += "."
    return a

def skip_reason(row):
    if "[Also in Wave 1 DB]" in str(row["Notes"]):
        return "wave 1"
    if re.search(r"germany|\bgerman\b", f"{row['Country']} {row['Notes']}", re.I):
        return "germany"
    return ""

def email(row):
    name = greet_name(row["Prospect Name"])
    plat = str(row["Platform"]).split("/")[0].split(",")[0].strip()
    angle = clean_angle(row["Suggested Outreach Angle"])
    subject = f"60-minute clock idea for {name}"
    body = (f"Hey {name},\n\n"
            f"I built a weird live internet experiment called Don't Let It Die \u2014 a single 60-minute countdown shared by "
            f"the entire world. Anyone can pay $2 to save the clock or $1 to sabotage it, and if it hits 00:00, the season dies.\n\n"
            f"Saw your {plat} stuff and thought it'd fit a quick video or stream bit: {angle}\n\n"
            f"No sponsor script, no strings \u2014 just wanted to see if your community can keep it alive (or kill it faster):\n"
            f"{URL}\n\n"
            f"\u2014 {SENDER}\n{ADDRESS}\n"
            f"Not your thing? Just reply \"no\" and I won't follow up.")
    if len(subject) > 44:  # long names: use the first word instead of cutting mid-word
        short = name.split()[0]
        subject = subject.replace(name, short)
        body = body.replace(f"Hey {name},", f"Hey {short},", 1)
        if len(subject) > 44:
            subject = "60-minute clock idea for you"
    return subject, body

wb = openpyxl.load_workbook(XLSX, read_only=True, data_only=True)
rows = list(wb["Small Creators Master"].iter_rows(values_only=True))
head = rows[3]
data = [dict(zip(head, r)) for r in rows[4:] if any(r)]
with open(OUT, "w", newline="", encoding="utf-8") as fh:
    w = csv.writer(fh)
    w.writerow(["Prospect ID", "Prospect Name", "Email Address", "Platform", "Country", "Skip", "Subject", "Body", "Words"])
    for r in data:
        s, b = email(r)
        w.writerow([r["Prospect ID"], r["Prospect Name"], str(r["Email Address"]).strip().lower(), r["Platform"], r["Country"],
                    skip_reason(r), s, b, len(b.split())])
print(len(data), "drafts")
