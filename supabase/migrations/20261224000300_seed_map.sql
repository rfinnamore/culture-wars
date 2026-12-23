-- 40 hubs on the map. The first twelve already exist and keep their ids, slugs and prices.
-- Coordinates: Natural Earth 1:110m populated places (public domain).
-- Order and pairs are explicit; tests/db/map.test.ts checks the graph is connected.

-- Same lock order as the game, so live rent claims cannot deadlock with this.
select count(*) from (select 1 from public.assets where kind = 'hub' order by id for update) l;

update public.assets a set country_code = v.cc, lat = v.lat, lon = v.lon
from (values
  ('new-york', 'US', 40.7519, -73.982),
  ('tokyo', 'JP', 35.687, 139.7495),
  ('london', 'GB', 51.5019, -0.1187),
  ('los-angeles', 'US', 33.9919, -118.1819),
  ('seoul', 'KR', 37.5683, 126.9978),
  ('paris', 'FR', 48.8686, 2.3314),
  ('dubai', 'AE', 25.2319, 55.278),
  ('toronto', 'CA', 43.7019, -79.422),
  ('berlin', 'DE', 52.5238, 13.3996),
  ('mumbai', 'IN', 19.0189, 72.855),
  ('sao-paulo', 'BR', -23.5567, -46.627),
  ('lagos', 'NG', 6.4452, 3.3896)
) v (slug, cc, lat, lon) where a.slug = v.slug;

-- Rent is 10% of base price per day, as for the first twelve.
insert into public.assets (kind, slug, name, base_price, list_price, rent_per_day, country_code, lat, lon)
select 'hub', slug, name, price, price, price / 10, cc, lat, lon from (values
  ('chicago', 'Chicago', 250, 'US', 41.8319, -87.752),
  ('san-francisco', 'San Francisco', 350, 'US', 37.7692, -122.4172),
  ('vancouver', 'Vancouver', 150, 'CA', 49.2754, -123.1236),
  ('miami', 'Miami', 250, 'US', 25.7896, -80.2261),
  ('mexico-city', 'Mexico City', 200, 'MX', 19.4444, -99.1329),
  ('bogota', 'Bogota', 100, 'CO', 4.5984, -74.0853),
  ('lima', 'Lima', 100, 'PE', -12.0461, -77.052),
  ('buenos-aires', 'Buenos Aires', 150, 'AR', -34.6006, -58.3995),
  ('madrid', 'Madrid', 200, 'ES', 40.402, -3.6853),
  ('rome', 'Rome', 250, 'IT', 41.8979, 12.4813),
  ('moscow', 'Moscow', 250, 'RU', 55.7541, 37.6136),
  ('istanbul', 'Istanbul', 250, 'TR', 41.1069, 29.0081),
  ('cairo', 'Cairo', 200, 'EG', 30.0519, 31.248),
  ('nairobi', 'Nairobi', 100, 'KE', -1.2814, 36.8147),
  ('johannesburg', 'Johannesburg', 150, 'ZA', -26.1681, 28.0281),
  ('riyadh', 'Riyadh', 200, 'SA', 24.6428, 46.7708),
  ('delhi', 'New Delhi', 200, 'IN', 28.6, 77.2),
  ('bangkok', 'Bangkok', 200, 'TH', 13.7519, 100.5147),
  ('singapore', 'Singapore', 350, 'SG', 1.295, 103.8539),
  ('jakarta', 'Jakarta', 150, 'ID', -6.1725, 106.8275),
  ('manila', 'Manila', 100, 'PH', 14.6061, 120.9803),
  ('hong-kong', 'Hong Kong', 350, 'HK', 22.3069, 114.1831),
  ('beijing', 'Beijing', 350, 'CN', 39.9308, 116.3863),
  ('shanghai', 'Shanghai', 350, 'CN', 31.2184, 121.4346),
  ('sydney', 'Sydney', 250, 'AU', -33.9181, 151.1832),
  ('melbourne', 'Melbourne', 150, 'AU', -37.8181, 144.9731),
  ('auckland', 'Auckland', 100, 'NZ', -36.8481, 174.763),
  ('casablanca', 'Casablanca', 100, 'MA', 33.5731, -7.5898)
) v (slug, name, price, cc, lat, lon);

insert into public.hub_edges (a_hub_id, b_hub_id)
select least(a.id, b.id), greatest(a.id, b.id) from (values
  ('san-francisco', 'los-angeles'),
  ('san-francisco', 'vancouver'),
  ('san-francisco', 'chicago'),
  ('los-angeles', 'mexico-city'),
  ('los-angeles', 'chicago'),
  ('vancouver', 'chicago'),
  ('vancouver', 'toronto'),
  ('chicago', 'toronto'),
  ('chicago', 'new-york'),
  ('chicago', 'miami'),
  ('toronto', 'new-york'),
  ('new-york', 'miami'),
  ('miami', 'mexico-city'),
  ('miami', 'bogota'),
  ('mexico-city', 'bogota'),
  ('bogota', 'lima'),
  ('bogota', 'sao-paulo'),
  ('lima', 'sao-paulo'),
  ('lima', 'buenos-aires'),
  ('buenos-aires', 'sao-paulo'),
  ('new-york', 'london'),
  ('toronto', 'london'),
  ('miami', 'casablanca'),
  ('sao-paulo', 'lagos'),
  ('buenos-aires', 'johannesburg'),
  ('london', 'paris'),
  ('london', 'berlin'),
  ('paris', 'madrid'),
  ('paris', 'berlin'),
  ('paris', 'rome'),
  ('madrid', 'rome'),
  ('berlin', 'rome'),
  ('berlin', 'moscow'),
  ('berlin', 'istanbul'),
  ('rome', 'istanbul'),
  ('moscow', 'istanbul'),
  ('madrid', 'casablanca'),
  ('casablanca', 'lagos'),
  ('casablanca', 'cairo'),
  ('rome', 'cairo'),
  ('istanbul', 'cairo'),
  ('istanbul', 'riyadh'),
  ('cairo', 'riyadh'),
  ('cairo', 'lagos'),
  ('cairo', 'nairobi'),
  ('lagos', 'nairobi'),
  ('lagos', 'johannesburg'),
  ('nairobi', 'johannesburg'),
  ('nairobi', 'dubai'),
  ('riyadh', 'dubai'),
  ('dubai', 'mumbai'),
  ('dubai', 'delhi'),
  ('moscow', 'delhi'),
  ('moscow', 'beijing'),
  ('delhi', 'mumbai'),
  ('delhi', 'bangkok'),
  ('delhi', 'beijing'),
  ('mumbai', 'bangkok'),
  ('mumbai', 'singapore'),
  ('beijing', 'shanghai'),
  ('beijing', 'seoul'),
  ('beijing', 'hong-kong'),
  ('seoul', 'shanghai'),
  ('seoul', 'tokyo'),
  ('tokyo', 'shanghai'),
  ('shanghai', 'hong-kong'),
  ('hong-kong', 'bangkok'),
  ('hong-kong', 'manila'),
  ('manila', 'tokyo'),
  ('manila', 'jakarta'),
  ('bangkok', 'singapore'),
  ('singapore', 'jakarta'),
  ('singapore', 'hong-kong'),
  ('jakarta', 'sydney'),
  ('jakarta', 'melbourne'),
  ('sydney', 'melbourne'),
  ('sydney', 'auckland'),
  ('melbourne', 'auckland'),
  ('tokyo', 'san-francisco'),
  ('tokyo', 'vancouver')
) v (a_slug, b_slug)
join public.assets a on a.slug = v.a_slug and a.kind = 'hub'
join public.assets b on b.slug = v.b_slug and b.kind = 'hub';

-- A renamed or missing hub would drop rows silently above, so refuse a partial map.
do $$ begin
  if (select count(*) from public.assets where kind = 'hub' and lat is not null) <> 40
    or (select count(*) from public.hub_edges) <> 80 then raise exception 'map_incomplete'; end if;
end $$;
