do $patch$
declare
  f text := pg_get_functiondef('public.save_fan_guess(uuid,text,jsonb)'::regprocedure);
  old_rule text := 'now()>=m.kickoff-interval ''1 hour''';
  new_rule text := 'clock_timestamp()>=m.kickoff-interval ''2 hours''';
begin
  if strpos(f,new_rule)>0 then return; end if;
  if strpos(f,old_rule)=0 or strpos(f,'Lineup predictions closed')=0 then
    raise exception 'Unexpected lineup deadline definition';
  end if;
  execute replace(f,old_rule,new_rule);
end $patch$;
select strpos(pg_get_functiondef('public.save_fan_guess(uuid,text,jsonb)'::regprocedure), 'clock_timestamp()>=m.kickoff-interval ''2 hours''')>0 as two_hours_active;