-- Nights fall on time even when nobody is playing. Moves catch up by themselves, so a missed minute changes nothing.
select cron.schedule('turf-tick', '* * * * *', 'select turf.tick()');
