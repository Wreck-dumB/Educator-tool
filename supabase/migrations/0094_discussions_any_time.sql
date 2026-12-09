-- 0094: staff can raise and comment on discussions when they're not on shift.
-- Discussions hold no child records (policy wording, QIP points), staff could
-- already READ them any time, and staff meetings are often after hours. The
-- off-shift lock still applies to everything with children's information.
drop policy if exists "Staff can raise proposals" on public.change_proposals;
create policy "Staff can raise proposals" on public.change_proposals
  for insert to authenticated
  with check (owner_user_id in (select public.service_owner_ids_any_time('staff'))
              and created_by = (select auth.uid())
              and status = 'open' and decided_by is null and decided_at is null
              and (policy_id is null or exists (select 1 from public.policies p where p.id = policy_id and p.owner_user_id = change_proposals.owner_user_id))
              and (qip_item_id is null or exists (select 1 from public.qip_items q where q.id = qip_item_id and q.owner_user_id = change_proposals.owner_user_id)));

drop policy if exists "Staff can comment on proposals" on public.change_proposal_comments;
create policy "Staff can comment on proposals" on public.change_proposal_comments
  for insert to authenticated
  with check (owner_user_id in (select public.service_owner_ids_any_time('staff'))
              and author_user_id = (select auth.uid())
              and exists (select 1 from public.change_proposals cp
                          where cp.id = proposal_id and cp.owner_user_id = change_proposal_comments.owner_user_id));
