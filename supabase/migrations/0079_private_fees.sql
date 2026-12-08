-- 0079: family fees are private to the Director, 2IC and Responsible Persons.
--
-- Before this any active staff member could read every family's invoices and
-- line items. Viewing now needs: Director or 2IC (still under the off-shift
-- lock for a 2IC who isn't a Responsible Person), or a ticked Responsible
-- Person. Creating, editing and deleting are unchanged (2IC+ / Director).

create or replace function public.can_view_fees(_owner_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_service_role(_owner_user_id, '2ic')
      or (public.has_service_role(_owner_user_id, 'staff') and public.rp_eligible(_owner_user_id, auth.uid()));
$$;

revoke execute on function public.can_view_fees(uuid) from public, anon;
grant execute on function public.can_view_fees(uuid) to authenticated;

drop policy if exists "Staff can view service invoices" on public.invoices;
create policy "Fee viewers can view invoices" on public.invoices
  for select using (public.can_view_fees(owner_user_id));

drop policy if exists "Staff can view invoice line items" on public.invoice_line_items;
create policy "Fee viewers can view invoice line items" on public.invoice_line_items
  for select using (
    exists (select 1 from public.invoices i where i.id = invoice_line_items.invoice_id and public.can_view_fees(i.owner_user_id))
  );
