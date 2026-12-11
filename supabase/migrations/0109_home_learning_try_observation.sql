-- 0109: a family's "We tried it!" post can be saved to the child's learning
-- record in one tap. The post remembers the observation it became, so it is
-- only saved once. Staff may set this link; the stamping trigger from 0108
-- still stops the family's own words and photo from changing.
alter table public.home_learning_tries
  add column if not exists observation_id uuid references public.observations(id) on delete set null;
create index if not exists home_learning_tries_observation_idx on public.home_learning_tries (observation_id) where observation_id is not null;
