-- The local inventory keeps the product and its edit revision together.
CREATE TABLE inventory (
  id INTEGER PRIMARY KEY,
  data TEXT NOT NULL,
  revision INTEGER NOT NULL
);
