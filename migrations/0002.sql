CREATE TABLE ai_usage(day TEXT PRIMARY KEY,n INTEGER);
CREATE TRIGGER low_stock AFTER UPDATE OF status ON doses WHEN new.status='Taken' AND old.status!='Taken' BEGIN
INSERT OR IGNORE INTO notification_jobs(id,d,kind,run,expires) SELECT new.id||'low',new.id,'low',unixepoch()*1000,unixepoch()*1000+86400000 FROM medicines WHERE id=new.mid AND stock-json_extract(new.spec,'$.qty')<=threshold;
END;
