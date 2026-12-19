-- Only opaque hashes for the moderator, never public visitor records.
CREATE TABLE moderator_codes (
  browser_hash TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 5,
  expires INTEGER NOT NULL
);
CREATE TABLE moderator_sessions (
  token_hash TEXT PRIMARY KEY,
  expires INTEGER NOT NULL
);

-- Queue a notification in the same transaction as the submission.
CREATE TABLE notification_queue (
  tic_id INTEGER PRIMARY KEY REFERENCES tics(id) ON DELETE CASCADE,
  retry_after INTEGER NOT NULL DEFAULT 0
);
CREATE TRIGGER notify_new_tic AFTER INSERT ON tics WHEN NEW.published = 0
BEGIN
  INSERT INTO notification_queue(tic_id) VALUES(NEW.id);
END;
CREATE TRIGGER cancel_notification AFTER UPDATE OF published ON tics WHEN NEW.published = 1
BEGIN
  DELETE FROM notification_queue WHERE tic_id = NEW.id;
END;
