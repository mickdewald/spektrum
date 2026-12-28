-- A fresh, isolated database per run. Role placeholders come from the runner.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
CREATE TABLE component (
  id integer PRIMARY KEY,
  lab text NOT NULL CHECK (lab IN ('Nord','Süd')),
  model text NOT NULL UNIQUE,
  kind text NOT NULL,
  nm integer NOT NULL CHECK (nm > 0),
  loss numeric(3,2) NOT NULL CHECK (loss >= 0),
  approved boolean NOT NULL DEFAULT false
);
INSERT INTO component VALUES
 (101,'Nord','NX-410','Koppler',1310,0.42,true),
 (102,'Nord','NX-420','Koppler',1550,0.28,false),
 (103,'Nord','FX-12','Filter',1550,0.56,true),
 (104,'Nord','FX-18','Filter',1310,0.75,false),
 (105,'Nord','IX-30','Isolator',1550,0.61,true),
 (106,'Nord','IX-36','Isolator',1310,0.89,false),
 (201,'Süd','SX-700','Koppler',850,0.33,true),
 (202,'Süd','SF-21','Filter',1310,0.91,false),
 (203,'Süd','SI-85','Isolator',1550,0.62,true);
ALTER TABLE component ENABLE ROW LEVEL SECURITY;
ALTER TABLE component FORCE ROW LEVEL SECURITY;
GRANT SELECT ON component TO :north, :editor, :south, :empty;
CREATE POLICY north_read ON component FOR SELECT TO :north, :editor
  USING (lab = 'Nord');
CREATE POLICY south_read ON component FOR SELECT TO :south
  USING (lab = 'Süd');
GRANT UPDATE (approved) ON component TO :editor;
CREATE POLICY north_write ON component FOR UPDATE TO :editor
  USING (lab = 'Nord') WITH CHECK (lab = 'Nord');
