-- What the game measures about itself: which clues are hard or wrong, and how far newcomers get.
-- Nothing here reaches another player, and only the owner reads it (the two views at the end).

/** One device's way in: a random id made on the phone, tied to no account. */
create table krazy.funnel (
  device uuid primary key,
  -- Had already been playing when measuring began, so not a newcomer.
  veteran boolean not null default false,
  opened_at timestamptz not null default now(),
  played_at timestamptz,
  joined_at timestamptz,
  day2_at timestamptz,
  day7_at timestamptz
);
create index funnel_opened on krazy.funnel (opened_at);

/** Every clue as it was met: how often, how long, and how much help it took. */
create table krazy.clue_stats (
  answer text not null check (length(answer) between 2 and 16),
  clue text not null check (length(clue) between 1 and 60),
  tier smallint not null check (tier between 1 and 5),
  seen integer not null default 0,
  solved integer not null default 0,
  hints integer not null default 0,
  mistakes integer not null default 0,
  seconds integer not null default 0,
  primary key (answer, clue)
);

/** "This clue is wrong", once per player and clue. */
create table krazy.clue_reports (
  user_id uuid not null references krazy.profiles (id) on delete cascade,
  answer text not null check (length(answer) between 2 and 16),
  clue text not null check (length(clue) between 1 and 60),
  reason text not null check (reason in ('wrong', 'unclear', 'level', 'other')),
  at timestamptz not null default now(),
  primary key (user_id, answer, clue)
);

alter table krazy.funnel enable row level security;
alter table krazy.clue_stats enable row level security;
alter table krazy.clue_reports enable row level security;

/** A step on the way in. Works without an account: the first two steps come before there is one. */
create function public.kz_step(p_device uuid, p_step text, p_veteran boolean default false) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_step not in ('open', 'play', 'join') then raise exception 'bad_step'; end if;
  if not exists (select 1 from krazy.funnel where device = p_device) then
    -- Anyone can call this, so a day takes no more than so many new devices.
    if (select count(*) from krazy.funnel where opened_at > now() - interval '1 day') >= 1000 then return; end if;
    insert into krazy.funnel (device, veteran) values (p_device, coalesce(p_veteran, false)) on conflict do nothing;
  end if;
  update krazy.funnel f set
    played_at = case when p_step = 'play' then coalesce(f.played_at, now()) else f.played_at end,
    joined_at = case when p_step = 'join' then coalesce(f.joined_at, now()) else f.joined_at end,
    day2_at = case when x.days >= 1 then coalesce(f.day2_at, now()) else f.day2_at end,
    day7_at = case when x.days >= 6 then coalesce(f.day7_at, now()) else f.day7_at end
  from (select ((now() at time zone 'Asia/Jerusalem')::date - (g.opened_at at time zone 'Asia/Jerusalem')::date) as days from krazy.funnel g where g.device = p_device) x
  where f.device = p_device;
end $$;

/** Adds up the clues of one sitting: [{answer, clue, tier, solved, hints, mistakes, seconds}]. */
create function public.kz_clues(p_rows jsonb) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform krazy.me();
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 80 then raise exception 'too_many'; end if;
  insert into krazy.clue_stats as c (answer, clue, tier, seen, solved, hints, mistakes, seconds)
    select distinct on (r ->> 'answer', r ->> 'clue') r ->> 'answer', r ->> 'clue', (r ->> 'tier')::smallint, 1,
      case when (r ->> 'solved')::boolean then 1 else 0 end,
      greatest(0, least((r ->> 'hints')::int, 16)), greatest(0, least((r ->> 'mistakes')::int, 50)), greatest(0, least((r ->> 'seconds')::int, 600))
    from jsonb_array_elements(p_rows) r
    where r ->> 'answer' ~ '^[א-ת]{2,16}$' and length(r ->> 'clue') between 1 and 60 and (r ->> 'tier') ~ '^[1-5]$'
    order by r ->> 'answer', r ->> 'clue'
  on conflict (answer, clue) do update set tier = excluded.tier, seen = c.seen + 1, solved = c.solved + excluded.solved,
    hints = c.hints + excluded.hints, mistakes = c.mistakes + excluded.mistakes, seconds = c.seconds + excluded.seconds;
end $$;

create function public.kz_clue_report(p_answer text, p_clue text, p_reason text) returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v uuid := krazy.me();
begin
  if (select count(*) from krazy.clue_reports where user_id = v and at > now() - interval '1 day') >= 100 then raise exception 'too_many'; end if;
  insert into krazy.clue_reports (user_id, answer, clue, reason) values (v, p_answer, p_clue, p_reason)
    on conflict (user_id, answer, clue) do update set reason = excluded.reason, at = now();
end $$;

revoke execute on function public.kz_step(uuid, text, boolean), public.kz_clues(jsonb), public.kz_clue_report(text, text, text) from public, anon;
grant execute on function public.kz_step(uuid, text, boolean) to anon, authenticated;
grant execute on function public.kz_clues(jsonb), public.kz_clue_report(text, text, text) to authenticated;

/** Of the newcomers of each week: who played, who made an account, who came back. */
create view krazy.funnel_report with (security_invoker = true) as
  select date_trunc('week', opened_at at time zone 'Asia/Jerusalem')::date as week, count(*) as opened, count(played_at) as played,
    count(joined_at) as joined, count(day2_at) as back_next_day, count(day7_at) as back_after_a_week
  from krazy.funnel where not veteran group by 1 order by 1 desc;

/** Clues to look at: reported ones first, then those that took more help and time than their rating says. */
create view krazy.clue_report with (security_invoker = true) as
  with tiers as (
    select tier, avg(seconds::numeric / seen) as seconds, avg(hints::numeric / seen) as hints from krazy.clue_stats group by tier
  )
  select coalesce(s.answer, r.answer) as answer, coalesce(s.clue, r.clue) as clue, s.tier, coalesce(r.reports, 0) as reports, r.reasons,
    s.seen, round(s.seconds::numeric / s.seen) as seconds_each, round(s.hints::numeric / s.seen, 2) as hints_each, round(s.mistakes::numeric / s.seen, 2) as mistakes_each,
    round(s.seconds::numeric / s.seen / nullif(t.seconds, 0), 2) as time_against_tier
  from krazy.clue_stats s
  full join (select answer, clue, count(*) as reports, array_agg(distinct reason) as reasons from krazy.clue_reports group by answer, clue) r on r.answer = s.answer and r.clue = s.clue
  left join tiers t on t.tier = s.tier
  order by coalesce(r.reports, 0) desc, 10 desc nulls last;
