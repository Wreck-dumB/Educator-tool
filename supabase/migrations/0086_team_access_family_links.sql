-- 0086: let the whole team (not only the Director) work with families.
--
-- Four tables still had the single-educator rules from before staff accounts
-- existed ("educator_user_id = auth.uid()", where educator_user_id is the
-- Director). Found by the 2026-12-09 form test: when Staff or 2IC signed a
-- child out, shared an observation, sent a notice or reported an incident,
-- the parent lookup returned nothing (RLS), so NO family was notified; staff
-- couldn't post to the Community Wall; the staff inbox was empty for everyone
-- but the Director.
--
-- Same model as the rest of the app (has_service_role includes the off-shift
-- lock from 0076; the RESTRICTIVE two-step policy from 0085 still applies):
--   * Staff on shift: see family links, family conversations and messages,
--     reply to families, read and post on the wall, delete their own posts.
--   * 2IC and Director: also invite families, remove family access, and
--     moderate the wall (approve, reject, delete any post).
-- A staff member who is also a parent never sees their OWN family thread in
-- the staff inbox (parent_user_id <> auth.uid()).
-- The existing Director/parent policies are left as they are.

-- parent_child_links --------------------------------------------------------
create policy "Team can view family links (on shift)" on public.parent_child_links
  for select using (public.has_service_role(educator_user_id, 'staff'));
create policy "2IC+ can remove family links" on public.parent_child_links
  for delete using (public.has_service_role(educator_user_id, '2ic'));

-- child_invites --------------------------------------------------------------
create policy "2IC+ can view family invites" on public.child_invites
  for select using (public.has_service_role(educator_user_id, '2ic'));
create policy "2IC+ can create family invites" on public.child_invites
  for insert with check (
    public.has_service_role(educator_user_id, '2ic')
    and exists (select 1 from public.children c
                where c.id = child_invites.child_id and c.owner_user_id = child_invites.educator_user_id)
  );
create policy "2IC+ can update family invites" on public.child_invites
  for update using (public.has_service_role(educator_user_id, '2ic'))
  with check (public.has_service_role(educator_user_id, '2ic'));

-- conversations --------------------------------------------------------------
create policy "Team can view family conversations (on shift)" on public.conversations
  for select using (public.has_service_role(educator_user_id, 'staff') and parent_user_id <> auth.uid());

-- messages -------------------------------------------------------------------
create policy "Team can view family messages (on shift)" on public.messages
  for select using (exists (
    select 1 from public.conversations c
    where c.id = messages.conversation_id
      and public.has_service_role(c.educator_user_id, 'staff')
      and c.parent_user_id <> auth.uid()));
create policy "Team can reply to families (on shift)" on public.messages
  for insert with check (
    sender_user_id = auth.uid()
    and exists (select 1 from public.conversations c
                where c.id = messages.conversation_id
                  and public.has_service_role(c.educator_user_id, 'staff')
                  and c.parent_user_id <> auth.uid()));
-- Mark a family's message read (only messages the parent sent).
create policy "Team can mark family messages read (on shift)" on public.messages
  for update using (exists (
    select 1 from public.conversations c
    where c.id = messages.conversation_id
      and messages.sender_user_id = c.parent_user_id
      and public.has_service_role(c.educator_user_id, 'staff')
      and c.parent_user_id <> auth.uid()))
  with check (exists (
    select 1 from public.conversations c
    where c.id = messages.conversation_id
      and messages.sender_user_id = c.parent_user_id));

-- wall_posts -----------------------------------------------------------------
create policy "Team can view wall posts" on public.wall_posts
  for select using (public.has_service_role(educator_user_id, 'staff'));
create policy "Team can post to the wall" on public.wall_posts
  for insert with check (
    author_user_id = auth.uid() and author_role = 'educator'
    and public.has_service_role(educator_user_id, 'staff'));
create policy "2IC+ can moderate wall posts" on public.wall_posts
  for update using (public.has_service_role(educator_user_id, '2ic'))
  with check (public.has_service_role(educator_user_id, '2ic'));
create policy "2IC+ can delete wall posts" on public.wall_posts
  for delete using (public.has_service_role(educator_user_id, '2ic'));
create policy "Staff can delete own wall posts" on public.wall_posts
  for delete using (author_user_id = auth.uid() and author_role = 'educator'
                    and public.has_service_role(educator_user_id, 'staff'));

-- messages can only ever be marked read ------------------------------------
-- The "mark read" UPDATE policies allowed changing any column, so the
-- recipient (a parent, before this migration too) could rewrite the text of a
-- message the centre sent them. Only read_at may change now.
create or replace function public.guard_message_update()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.body is distinct from old.body
     or new.sender_user_id is distinct from old.sender_user_id
     or new.conversation_id is distinct from old.conversation_id
     or new.created_at is distinct from old.created_at
     or new.id is distinct from old.id then
    raise exception 'Messages cannot be edited once sent.' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function public.guard_message_update() from public, anon, authenticated;
drop trigger if exists guard_message_update on public.messages;
create trigger guard_message_update before update on public.messages
  for each row execute function public.guard_message_update();
