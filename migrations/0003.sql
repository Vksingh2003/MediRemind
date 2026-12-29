DROP TRIGGER stop;
DROP TRIGGER low_stock;
DROP TRIGGER taken;
CREATE TRIGGER complete AFTER UPDATE OF status ON doses WHEN new.status IN ('Taken','Cancelled','Skipped','Unable to Take') AND old.status!=new.status BEGIN
 UPDATE notification_jobs SET status='Cancelled' WHERE d=new.id AND kind NOT IN ('unable','low') AND status IN ('Pending','Processing');
 INSERT OR IGNORE INTO notification_jobs(id,d,kind,run,expires) SELECT new.id||'unable',new.id,'unable',unixepoch()*1000,unixepoch()*1000+86400000 WHERE new.status='Unable to Take';
 UPDATE medicines SET stock=max(0,stock-json_extract(new.spec,'$.qty')) WHERE id=new.mid AND new.status='Taken';
 INSERT OR IGNORE INTO notification_jobs(id,d,kind,run,expires) SELECT new.id||'low',new.id,'low',unixepoch()*1000,unixepoch()*1000+86400000 FROM medicines WHERE id=new.mid AND new.status='Taken' AND stock<=threshold;
END;
CREATE TRIGGER delay_change AFTER UPDATE OF delay ON profiles BEGIN
 UPDATE notification_jobs SET run=(SELECT due FROM doses WHERE id=d)+new.delay*60000 WHERE kind='alert' AND status='Pending' AND d IN (SELECT id FROM doses WHERE p=new.id);
END;
