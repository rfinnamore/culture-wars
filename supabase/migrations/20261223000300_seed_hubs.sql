-- Twelve starting hubs. Rent is 10% of base price per day. The world map and adjacency come later.
insert into public.assets (kind, slug, name, base_price, list_price, rent_per_day) values
  ('hub', 'new-york',    'New York',    500, 500, 50),
  ('hub', 'tokyo',       'Tokyo',       450, 450, 45),
  ('hub', 'london',      'London',      400, 400, 40),
  ('hub', 'los-angeles', 'Los Angeles', 350, 350, 35),
  ('hub', 'seoul',       'Seoul',       300, 300, 30),
  ('hub', 'paris',       'Paris',       300, 300, 30),
  ('hub', 'dubai',       'Dubai',       250, 250, 25),
  ('hub', 'toronto',     'Toronto',     200, 200, 20),
  ('hub', 'berlin',      'Berlin',      200, 200, 20),
  ('hub', 'mumbai',      'Mumbai',      150, 150, 15),
  ('hub', 'sao-paulo',   'Sao Paulo',   150, 150, 15),
  ('hub', 'lagos',       'Lagos',       100, 100, 10);
