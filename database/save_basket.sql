-- Apply after supabase.sql. Keep the caller's RLS policies in effect.
begin;
create or replace function public.save_basket(items jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Login required' using errcode = '42501';
  end if;
  if jsonb_typeof($1) is distinct from 'object' then
    raise exception 'Expected basket object' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_each($1) as entry
    where key !~ '^[1-9][0-9]{0,9}$' or key::numeric > 2147483647
       or jsonb_typeof(value) <> 'number' or value::text !~ '^[1-9][0-9]*$'
       or value::numeric > 9007199254740991
  ) then
    raise exception 'Invalid basket item' using errcode = '22023';
  end if;
  insert into public.baskets(user_id, items) values (auth.uid(), $1)
  on conflict (user_id) do update set items = excluded.items;
end;
$$;
revoke execute on function public.save_basket(jsonb) from public, anon;
grant execute on function public.save_basket(jsonb) to authenticated;
commit;
