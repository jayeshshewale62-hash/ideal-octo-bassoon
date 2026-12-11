-- Savior referral links (?via=<savior id>): visitors a savior's shares brought to the site, and
-- how many of them went on to save the clock (the "Recruiter" badge). Counters only: no visitor
-- data is stored.
ALTER TABLE saviors ADD COLUMN referred_visits INTEGER NOT NULL DEFAULT 0;
ALTER TABLE saviors ADD COLUMN referred_saves INTEGER NOT NULL DEFAULT 0;
