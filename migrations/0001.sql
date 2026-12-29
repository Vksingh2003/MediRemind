CREATE TABLE user(id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,emailVerified INTEGER NOT NULL,image TEXT,createdAt INTEGER NOT NULL,updatedAt INTEGER NOT NULL);
CREATE TABLE session(id TEXT PRIMARY KEY,userId TEXT REFERENCES user ON DELETE CASCADE,token TEXT UNIQUE,expiresAt INTEGER,createdAt INTEGER,updatedAt INTEGER,ipAddress TEXT,userAgent TEXT);
CREATE TABLE account(id TEXT PRIMARY KEY,userId TEXT REFERENCES user ON DELETE CASCADE,accountId TEXT,providerId TEXT,accessToken TEXT,refreshToken TEXT,idToken TEXT,accessTokenExpiresAt INTEGER,refreshTokenExpiresAt INTEGER,scope TEXT,password TEXT,createdAt INTEGER,updatedAt INTEGER);
CREATE TABLE verification(id TEXT PRIMARY KEY,identifier TEXT,value TEXT,expiresAt INTEGER,createdAt INTEGER,updatedAt INTEGER);
CREATE INDEX ver ON verification(identifier);
CREATE INDEX accounts ON account(userId);
CREATE INDEX sessions ON session(userId);
CREATE TABLE profiles(id TEXT PRIMARY KEY,uid TEXT REFERENCES user ON DELETE CASCADE,role TEXT,phone TEXT,tz TEXT,lang TEXT,theme TEXT DEFAULT 'Light',large INTEGER DEFAULT 0,mute INTEGER DEFAULT 0,delay INTEGER DEFAULT 30,dob TEXT,gender TEXT,UNIQUE(uid,role));
CREATE TABLE invitations(code TEXT PRIMARY KEY,p TEXT REFERENCES profiles ON DELETE CASCADE,expires INTEGER);
CREATE TABLE connections(id TEXT PRIMARY KEY,p TEXT REFERENCES profiles ON DELETE CASCADE,c TEXT REFERENCES profiles ON DELETE CASCADE,relationship TEXT,status TEXT DEFAULT 'Pending',schedule INTEGER DEFAULT 0,history INTEGER DEFAULT 0,alerts INTEGER DEFAULT 0,refills INTEGER DEFAULT 0,manage INTEGER DEFAULT 0,UNIQUE(p,c));
CREATE INDEX carers ON connections(c);
CREATE TABLE medicines(id TEXT PRIMARY KEY,p TEXT REFERENCES profiles ON DELETE CASCADE,spec TEXT,stock REAL,threshold REAL,status TEXT,next INTEGER);
CREATE INDEX meds ON medicines(p);
CREATE INDEX rolling ON medicines(next);
CREATE TABLE doses(id TEXT PRIMARY KEY,p TEXT REFERENCES profiles ON DELETE CASCADE,mid TEXT REFERENCES medicines ON DELETE CASCADE,spec TEXT,due INTEGER,status TEXT DEFAULT 'Scheduled',until INTEGER DEFAULT 0,reason TEXT,confirmed INTEGER,prn INTEGER DEFAULT 0,UNIQUE(mid,due));
CREATE INDEX timeline ON doses(p,due);
CREATE TABLE inventory(id INTEGER PRIMARY KEY,mid TEXT REFERENCES medicines ON DELETE CASCADE,delta REAL,at INTEGER DEFAULT(unixepoch()*1000));
CREATE TABLE notification_jobs(id TEXT PRIMARY KEY,d TEXT REFERENCES doses ON DELETE CASCADE,kind TEXT,run INTEGER,expires INTEGER,status TEXT DEFAULT 'Pending',tries INTEGER DEFAULT 0,lease INTEGER DEFAULT 0,error TEXT);
CREATE INDEX duejobs ON notification_jobs(status,run);
CREATE INDEX dosejobs ON notification_jobs(d);
CREATE TABLE notes(id TEXT PRIMARY KEY,recipient TEXT REFERENCES profiles ON DELETE CASCADE,p TEXT REFERENCES profiles ON DELETE CASCADE,message TEXT,created INTEGER,delivery TEXT DEFAULT 'In-app');
CREATE INDEX inbox ON notes(recipient,created);
CREATE TABLE subscriptions(recipient TEXT REFERENCES profiles ON DELETE CASCADE,endpoint TEXT PRIMARY KEY,body TEXT);
CREATE TABLE audit_logs(id INTEGER PRIMARY KEY,actor TEXT REFERENCES profiles ON DELETE CASCADE,event TEXT,created INTEGER DEFAULT(unixepoch()*1000));
CREATE INDEX audit ON audit_logs(actor,created);
CREATE TRIGGER stock AFTER UPDATE OF stock ON medicines WHEN new.stock!=old.stock BEGIN
 INSERT INTO inventory(mid,delta) VALUES(new.id,new.stock-old.stock);
END;
CREATE TRIGGER taken AFTER UPDATE OF status ON doses WHEN new.status='Taken' AND old.status!='Taken' BEGIN
 UPDATE medicines SET stock=max(0,stock-json_extract(new.spec,'$.qty')) WHERE id=new.mid;
END;
CREATE TRIGGER stop AFTER UPDATE OF status ON doses WHEN new.status IN ('Taken','Cancelled','Skipped','Unable to Take') BEGIN
 UPDATE notification_jobs SET status='Cancelled' WHERE d=new.id AND status IN ('Pending','Processing');
 INSERT OR IGNORE INTO notification_jobs(id,d,kind,run,expires) SELECT new.id||'unable',new.id,'unable',unixepoch()*1000,unixepoch()*1000+86400000 WHERE new.status='Unable to Take';
END;
CREATE TRIGGER plan AFTER INSERT ON doses WHEN new.prn=0 BEGIN
 INSERT INTO notification_jobs(id,d,kind,run,expires) VALUES
 (new.id||'first',new.id,'first',new.due,new.due+86400000),
 (new.id||'second',new.id,'second',new.due+600000,new.due+86400000),
 (new.id||'last',new.id,'last',new.due+1200000,new.due+86400000),
 (new.id||'alert',new.id,'alert',new.due+(SELECT delay FROM profiles WHERE id=new.p)*60000,new.due+86400000);
END;
CREATE TRIGGER disconnect AFTER DELETE ON connections BEGIN DELETE FROM notes WHERE recipient=old.c AND p=old.p; END;
